// 游戏管理器 - 核心调度
const MapGenerator = require('./MapGenerator');
const { Player, ITEMS, RECIPES, BUILDINGS, RESOURCE_TYPES, STATUS_EFFECTS, MAX_STAT } = require('./Player');
const { ResourceManager } = require('./ResourceManager');
const { Monster, MONSTER_TYPES } = require('./Monster');
const Building = require('./Building');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DAY_DURATION_SECONDS = 300;

const WEATHER_TYPES = ['sunny', 'cloudy', 'rain', 'storm', 'fog'];
const WEATHER_NAMES = {
  sunny: '晴天',
  cloudy: '多云',
  rain: '小雨',
  storm: '暴风雨',
  fog: '大雾'
};
const WEATHER_ICONS = {
  sunny: '☀️',
  cloudy: '⛅',
  rain: '🌧️',
  storm: '⛈️',
  fog: '🌫️'
};

const WEATHER_EFFECTS = {
  sunny: { resourceMultiplier: 1.0, monsterMultiplier: 1.0, staminaDrain: 1.2 },
  cloudy: { resourceMultiplier: 1.0, monsterMultiplier: 1.0, staminaDrain: 1.0 },
  rain: { resourceMultiplier: 0.8, monsterMultiplier: 1.1, staminaDrain: 1.1, raining: true },
  storm: { resourceMultiplier: 0.5, monsterMultiplier: 1.5, staminaDrain: 1.5, raining: true },
  fog: { resourceMultiplier: 1.2, monsterMultiplier: 0.7, staminaDrain: 1.0 }
};

class GameManager {
  constructor() {
    this.mapGenerator = new MapGenerator();
    this.resourceManager = new ResourceManager(this.mapGenerator);
    
    this.players = new Map();
    this.monsters = new Map();
    this.buildings = [];
    
    this.timeOfDay = 0.3;
    this.weather = 'sunny';
    this.weatherTimer = 60;
    this.dayCount = 1;
    
    this.running = false;
    this.lastTickTime = Date.now();
    
    this.activeCollections = new Map();
    this.activeCombats = new Map();
    
    this.savesDir = path.join(__dirname, '..', 'data', 'saves');
    this.ensureSavesDir();
    
    this.spawnInitialMonsters();
  }

  ensureSavesDir() {
    if (!fs.existsSync(this.savesDir)) {
      fs.mkdirSync(this.savesDir, { recursive: true });
    }
  }

  start() {
    this.running = true;
    this.lastTickTime = Date.now();
    console.log('游戏世界已启动');
  }

  tick() {
    const now = Date.now();
    const deltaSeconds = Math.min(2, (now - this.lastTickTime) / 1000);
    this.lastTickTime = now;
    
    if (!this.running) return [];
    
    const allEvents = [];
    
    this.updateTimeAndWeather(deltaSeconds, allEvents);
    
    const resourceEvents = this.resourceManager.tick(deltaSeconds);
    allEvents.push(...resourceEvents);
    
    for (const player of this.players.values()) {
      if (player.stats.health <= 0) continue;
      
      const weatherData = WEATHER_EFFECTS[this.weather];
      const result = player.tick(deltaSeconds, weatherData);
      
      if (result.events) {
        for (const ev of result.events) {
          allEvents.push({ ...ev, playerId: player.id });
        }
      }
      
      if (result.dead) {
        allEvents.push({ type: 'player-death', playerId: player.id, playerName: player.nickname, day: this.dayCount });
        this.respawnPlayer(player);
      }
      
      this.tickPlayerCombat(player, deltaSeconds, allEvents);
      this.tickPlayerCollection(player, deltaSeconds, allEvents);
    }
    
    this.tickBuildings(deltaSeconds, allEvents);
    this.tickMonsters(deltaSeconds, allEvents);
    this.trySpawnMonsters();
    
    return allEvents;
  }

  updateTimeAndWeather(deltaSeconds, events) {
    this.timeOfDay = (this.timeOfDay + deltaSeconds / DAY_DURATION_SECONDS) % 1;
    
    const newDay = Math.floor(this.timeOfDay * 1) === 0 && this.timeOfDay < 0.01;
    const fullDay = Math.floor(this.timeOfDay * 1000) === 0;
    if (Math.floor(this.timeOfDay * 1000) < 1) {
      this.dayCount++;
      events.push({ type: 'new-day', day: this.dayCount });
    }
    
    this.weatherTimer -= deltaSeconds;
    if (this.weatherTimer <= 0) {
      const weights = [0.35, 0.25, 0.2, 0.08, 0.12];
      const roll = Math.random();
      let cumulative = 0;
      let idx = 0;
      for (let i = 0; i < weights.length; i++) {
        cumulative += weights[i];
        if (roll <= cumulative) { idx = i; break; }
      }
      const newWeather = WEATHER_TYPES[idx];
      if (newWeather !== this.weather) {
        this.weather = newWeather;
        events.push({ type: 'weather-change', weather: this.weather, name: WEATHER_NAMES[this.weather] });
      }
      this.weatherTimer = 60 + Math.random() * 120;
    }
  }

  tickPlayerCombat(player, deltaSeconds, events) {
    const combat = this.activeCombats.get(player.id);
    if (!combat) return;
    
    const monster = this.monsters.get(combat.monsterId);
    if (!monster || monster.hp <= 0) {
      this.endCombat(player.id);
      return;
    }
    
    combat.playerAttackTimer -= deltaSeconds;
    combat.monsterAttackTimer -= deltaSeconds;
    
    if (combat.monsterAttackTimer <= 0) {
      const result = monster.performAttack(player);
      events.push(result);
      combat.monsterAttackTimer = 1.5 / monster.getActivityMultiplier(WEATHER_EFFECTS[this.weather]);
      
      if (player.stats.health <= 0) {
        this.endCombat(player.id);
        return;
      }
    }
  }

  tickPlayerCollection(player, deltaSeconds, events) {
    const collection = this.activeCollections.get(player.id);
    if (!collection) return;
    
    const resource = this.resourceManager.getResource(collection.resourceId);
    if (!resource) {
      this.endCollection(player.id);
      return;
    }
    
    const result = resource.collectTick(deltaSeconds, player.stats.stamina);
    
    if (result.cancel) {
      events.push({ type: 'collect-cancel', playerId: player.id, resourceId: resource.id, reason: result.reason });
      this.endCollection(player.id);
      return;
    }
    
    if (result.done) {
      const staminaCost = result.staminaCost || 0;
      player.consumeStamina(staminaCost);
      
      const dropResults = [];
      for (const [itemId, count] of Object.entries(result.drops)) {
        const addResult = player.addItem(itemId, count);
        dropResults.push({ itemId, count, ...ITEMS[itemId], added: addResult.success ? count : 0 });
      }
      
      events.push({
        type: 'collect-complete',
        playerId: player.id,
        resourceId: resource.id,
        resourceName: resource.name,
        drops: dropResults,
        depleted: result.depleted
      });
      
      if (result.depleted) {
        const tile = this.mapGenerator.getTile(resource.position.x, resource.position.y);
        if (tile) tile.resourceId = null;
      }
      
      this.endCollection(player.id);
    }
  }

  tickBuildings(deltaSeconds, events) {
    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const building = this.buildings[i];
      if (building.state === 'destroyed') {
        this.buildings.splice(i, 1);
        continue;
      }
      
      const result = building.buildTick(deltaSeconds);
      if (result?.completed) {
        events.push({ type: 'building-complete', building: building.getData(), ownerId: building.ownerId });
      }
      
      if (building.state === 'complete' && building.type === 'campfire') {
        for (const player of this.players.values()) {
          if (building.isNearPlayer(player.position, 3)) {
            player.addEffect('warming', 5);
          }
        }
      }
      
      if (building.state === 'complete' && building.type === 'well') {
        building._waterTimer = (building._waterTimer || 0) + deltaSeconds;
        const waterPerTick = (building.template.effect?.waterPerMinute || 0) / 60;
        if (building._waterTimer >= 1) {
          building._waterTimer = 0;
          for (const player of this.players.values()) {
            if (building.isNearPlayer(player.position, 2)) {
              player.stats.thirst = Math.min(MAX_STAT, player.stats.thirst + waterPerTick * 60);
            }
          }
        }
      }
    }
  }

  tickMonsters(deltaSeconds, events) {
    const worldState = this.getWorldState();
    
    for (const monster of this.monsters.values()) {
      const result = monster.tick(deltaSeconds, worldState, Object.fromEntries(this.players.entries()), this.buildings);
      
      if (result.events) {
        for (const ev of result.events) {
          events.push(ev);
          if (ev.type === 'monster-attack' && ev.targetId) {
            const player = this.players.get(ev.targetId);
            if (player && !player.inCombat) {
              this.startCombat(player, monster);
            }
          }
        }
      }
      
      if (result.dead) {
        this.monsters.delete(monster.id);
        for (const combat of this.activeCombats.values()) {
          if (combat.monsterId === monster.id) {
            const player = this.players.get(combat.playerId);
            if (player) {
              const drops = monster.getDrops();
              const dropResults = [];
              for (const [itemId, count] of Object.entries(drops)) {
                const addResult = player.addItem(itemId, count);
                dropResults.push({ itemId, count, ...ITEMS[itemId], added: addResult.success ? count : 0 });
              }
              player.score += monster.template.exp;
              player.killCount++;
              events.push({
                type: 'monster-killed',
                monsterId: monster.id,
                monsterName: monster.name,
                playerId: player.id,
                drops: dropResults,
                exp: monster.template.exp
              });
              this.endCombat(player.id);
            }
          }
        }
        events.push({ type: 'monster-death', monsterId: monster.id, name: monster.name });
      }
    }
  }

  trySpawnMonsters() {
    const maxMonsters = 25;
    if (this.monsters.size >= maxMonsters) return;
    
    const spawnChance = 0.005;
    if (Math.random() > spawnChance) return;
    
    const monsterTypes = ['wild_boar', 'wolf', 'giant_spider', 'crab', 'giant_snake', 'corrupted_deer'];
    const typeId = monsterTypes[Math.floor(Math.random() * monsterTypes.length)];
    const template = MONSTER_TYPES[typeId];
    
    const worldState = this.getWorldState();
    if (this.timeOfDay > 0.25 && this.timeOfDay < 0.75) {
      if (!template.dayActive) return;
    } else {
      if (!template.nightActive) return;
    }
    
    const tiles = this.mapGenerator.getTileByType(['grass', 'forest', 'beach', 'sand', 'rock']);
    const shuffled = tiles.sort(() => Math.random() - 0.5);
    
    for (const tile of shuffled.slice(0, 50)) {
      let tooClose = false;
      for (const player of this.players.values()) {
        const dx = tile.x - player.position.x;
        const dy = tile.y - player.position.y;
        if (Math.sqrt(dx * dx + dy * dy) < 12) { tooClose = true; break; }
      }
      if (tooClose) continue;
      
      const tileData = this.mapGenerator.getTile(tile.x, tile.y);
      if (tileData && tileData.walkable) {
        const monster = new Monster(typeId, { x: tile.x, y: tile.y }, this.mapGenerator);
        this.monsters.set(monster.id, monster);
        break;
      }
    }
  }

  spawnInitialMonsters() {
    const count = 12;
    const monsterTypes = ['wild_boar', 'corrupted_deer', 'crab', 'giant_spider'];
    
    for (let i = 0; i < count; i++) {
      const typeId = monsterTypes[Math.floor(Math.random() * monsterTypes.length)];
      const template = MONSTER_TYPES[typeId];
      const validTiles = this.mapGenerator.getTileByType(template.validTiles || ['grass', 'forest', 'beach', 'sand', 'rock']);
      const shuffled = validTiles.sort(() => Math.random() - 0.5);
      
      for (const tile of shuffled.slice(0, 20)) {
        const tileData = this.mapGenerator.getTile(tile.x, tile.y);
        if (tileData && tileData.walkable) {
          const monster = new Monster(typeId, { x: tile.x, y: tile.y }, this.mapGenerator);
          this.monsters.set(monster.id, monster);
          break;
        }
      }
    }
  }

  getOrCreatePlayer(playerId, sessionId, nickname) {
    if (playerId && this.players.has(playerId)) {
      return this.players.get(playerId);
    }
    
    const spawn = this.mapGenerator.findSpawnPoint();
    const player = new Player(playerId, nickname, sessionId, spawn);
    
    const walkable = this.mapGenerator.findNearbyWalkable(spawn.x, spawn.y);
    if (walkable) {
      player.position = { x: walkable.x, y: walkable.y };
    }
    
    player.addItem('berry', 5);
    player.addItem('clean_water', 2);
    player.addItem('fiber', 3);
    
    const tile = this.mapGenerator.getTile(player.position.x, player.position.y);
    player.currentTile = tile?.type;
    
    this.players.set(player.id, player);
    return player;
  }

  respawnPlayer(player) {
    const spawn = this.mapGenerator.findSpawnPoint();
    const walkable = this.mapGenerator.findNearbyWalkable(spawn.x, spawn.y);
    if (walkable) {
      player.position = { x: walkable.x, y: walkable.y };
    }
    player.stats.health = MAX_STAT * 0.5;
    player.stats.hunger = MAX_STAT * 0.3;
    player.stats.thirst = MAX_STAT * 0.3;
    player.stats.stamina = MAX_STAT;
    player.inventory = {};
    player.statusEffects = [];
    this.endCombat(player.id);
    this.endCollection(player.id);
    const tile = this.mapGenerator.getTile(player.position.x, player.position.y);
    player.currentTile = tile?.type;
  }

  getPlayer(playerId) {
    return this.players.get(playerId);
  }

  movePlayer(playerId, direction) {
    const player = this.players.get(playerId);
    if (!player) return { success: false, reason: '玩家不存在' };
    
    const moveCheck = player.canMove();
    if (!moveCheck) return { success: false, reason: '体力耗尽，无法移动' };
    
    if (player.inCombat) return { success: false, reason: '战斗中无法移动' };
    if (this.activeCollections.has(playerId)) return { success: false, reason: '正在采集，无法移动' };
    
    let dx = 0, dy = 0;
    switch (direction) {
      case 'up': dy = -1; break;
      case 'down': dy = 1; break;
      case 'left': dx = -1; break;
      case 'right': dx = 1; break;
      case 'up-left': dx = -1; dy = -1; break;
      case 'up-right': dx = 1; dy = -1; break;
      case 'down-left': dx = -1; dy = 1; break;
      case 'down-right': dx = 1; dy = 1; break;
      default: return { success: false, reason: '无效方向' };
    }
    
    const newX = Math.round(player.position.x + dx);
    const newY = Math.round(player.position.y + dy);
    
    const tile = this.mapGenerator.getTile(newX, newY);
    if (!tile) return { success: false, reason: '超出地图边界' };
    if (!tile.walkable) return { success: false, reason: '此处无法通行' };
    
    for (const building of this.buildings) {
      if (building.blocksMovement && building.state === 'complete') {
        if (building.position.x === newX && building.position.y === newY) {
          return { success: false, reason: '被建筑阻挡' };
        }
      }
    }
    
    const stepMult = typeof moveCheck === 'number' ? moveCheck : 1;
    player.consumeStamina(0.3 * stepMult * (dx !== 0 && dy !== 0 ? 1.4 : 1));
    player.position.x = newX;
    player.position.y = newY;
    player.currentTile = tile.type;
    
    for (const monster of this.monsters.values()) {
      const dist = Math.sqrt(Math.pow(monster.position.x - player.position.x, 2) + Math.pow(monster.position.y - player.position.y, 2));
      if (dist <= monster.template.aggroRange * 0.5 && monster.isActive(this.timeOfDay, this.weather)) {
        this.startCombat(player, monster);
        break;
      }
    }
    
    return { success: true, player: player.getFullData() };
  }

  collectResource(playerId, resourceId) {
    const player = this.players.get(playerId);
    const resource = this.resourceManager.getResource(resourceId);
    
    if (!player) return { success: false, reason: '玩家不存在' };
    if (!resource) return { success: false, reason: '资源不存在' };
    if (resource.depleted) return { success: false, reason: '资源已耗尽' };
    if (player.inCombat) return { success: false, reason: '战斗中无法采集' };
    
    const dist = Math.sqrt(
      Math.pow(resource.position.x - player.position.x, 2) +
      Math.pow(resource.position.y - player.position.y, 2)
    );
    if (dist > 2) return { success: false, reason: '距离资源太远' };
    
    if (player.stats.stamina < resource.template.staminaCost) {
      return { success: false, reason: `体力不足，需要${resource.template.staminaCost}点` };
    }
    
    if (this.activeCollections.has(playerId)) {
      return { success: false, reason: '已经在采集其他资源' };
    }
    
    const startResult = resource.startCollect();
    if (!startResult.success) return startResult;
    
    this.activeCollections.set(playerId, {
      resourceId: resource.id,
      startTime: Date.now()
    });
    
    return {
      success: true,
      message: `开始${resource.template.actionName}${resource.name}`,
      resource: resource.getData(),
      timeCost: startResult.timeCost,
      staminaCost: startResult.staminaCost
    };
  }

  endCollection(playerId) {
    this.activeCollections.delete(playerId);
  }

  startCombat(player, monster) {
    if (player.inCombat) return;
    player.inCombat = true;
    player.combatTarget = monster.id;
    this.activeCombats.set(player.id, {
      playerId: player.id,
      monsterId: monster.id,
      startTime: Date.now(),
      playerAttackTimer: 0,
      monsterAttackTimer: 1
    });
  }

  endCombat(playerId) {
    this.activeCombats.delete(playerId);
    const player = this.players.get(playerId);
    if (player) {
      player.inCombat = false;
      player.combatTarget = null;
    }
  }

  attackMonster(playerId, monsterId) {
    const player = this.players.get(playerId);
    const monster = this.monsters.get(monsterId);
    
    if (!player) return { success: false, reason: '玩家不存在' };
    if (!monster) return { success: false, reason: '怪物不存在' };
    if (monster.hp <= 0) return { success: false, reason: '怪物已死亡' };
    if (!player.inCombat) this.startCombat(player, monster);
    
    const combat = this.activeCombats.get(playerId);
    if (!combat) return { success: false, reason: '战斗状态异常' };
    if (combat.playerAttackTimer > 0) {
      return { success: false, reason: `攻击冷却中: ${combat.playerAttackTimer.toFixed(1)}秒` };
    }
    
    const dist = Math.sqrt(
      Math.pow(monster.position.x - player.position.x, 2) +
      Math.pow(monster.position.y - player.position.y, 2)
    );
    if (dist > 3) return { success: false, reason: '距离目标太远' };
    
    if (player.stats.stamina < 3) {
      return { success: false, reason: '体力不足' };
    }
    player.consumeStamina(3);
    
    let attack = player.attributes.attack;
    for (const item of player.getInventoryArray()) {
      if (item.type === 'weapon') attack += item.attack || 0;
    }
    
    const evaded = Math.random() * 100 < monster.evasion;
    if (evaded) {
      combat.playerAttackTimer = 0.8;
      return {
        success: true,
        result: 'evade',
        damage: 0,
        monsterName: monster.name,
        message: `攻击${monster.name}，但被闪避了！`
      };
    }
    
    const isCrit = Math.random() * 100 < player.attributes.critRate;
    if (isCrit) attack *= 1.5;
    
    const dmgResult = monster.damage(attack, player.id);
    combat.playerAttackTimer = 1.0;
    
    if (Math.random() < 0.15) {
      monster.addEffect('bleeding', 5);
    }
    
    const monsterData = monster.getData();
    if (dmgResult.dead) {
      this.endCombat(player.id);
      const drops = monster.getDrops();
      const dropResults = [];
      for (const [itemId, count] of Object.entries(drops)) {
        const addResult = player.addItem(itemId, count);
        dropResults.push({ itemId, count, ...ITEMS[itemId], added: addResult.success ? count : 0 });
      }
      player.score += monster.template.exp;
      player.killCount++;
      this.monsters.delete(monster.id);
    }
    
    return {
      success: true,
      result: isCrit ? 'critical' : 'hit',
      damage: dmgResult.damage,
      newMonsterHp: dmgResult.newHp,
      monsterName: monster.name,
      monsterDead: dmgResult.dead,
      drops: dmgResult.dead ? (() => {
        const drops = monster.getDrops();
        const r = [];
        for (const [itemId, count] of Object.entries(drops)) {
          const addResult = player.addItem(itemId, count);
          r.push({ itemId, count, ...ITEMS[itemId], added: addResult.success ? count : 0 });
        }
        return r;
      })() : undefined,
      message: isCrit
        ? `暴击！对${monster.name}造成${Math.round(dmgResult.damage)}点伤害！`
        : `对${monster.name}造成${Math.round(dmgResult.damage)}点伤害`
    };
  }

  fleeCombat(playerId) {
    const player = this.players.get(playerId);
    if (!player) return { success: false, reason: '玩家不存在' };
    if (!player.inCombat) return { success: false, reason: '不在战斗中' };
    
    const success = Math.random() < 0.5 + (player.attributes.evasion / 200);
    
    if (success) {
      player.consumeStamina(10);
      this.endCombat(playerId);
      return { success: true, message: '成功逃离战斗！' };
    } else {
      player.consumeStamina(5);
      return { success: false, message: '逃跑失败，继续战斗！' };
    }
  }

  startBuilding(playerId, buildingType, position) {
    const player = this.players.get(playerId);
    const template = BUILDINGS[buildingType];
    
    if (!player) return { success: false, reason: '玩家不存在' };
    if (!template) return { success: false, reason: '未知建筑类型' };
    
    const dist = Math.sqrt(
      Math.pow(position.x - player.position.x, 2) +
      Math.pow(position.y - player.position.y, 2)
    );
    if (dist > 3) return { success: false, reason: '距离建造位置太远' };
    
    const tile = this.mapGenerator.getTile(position.x, position.y);
    if (!tile) return { success: false, reason: '位置超出地图' };
    if (!tile.walkable && buildingType !== 'campfire') {
      return { success: false, reason: '此地形无法建造' };
    }
    
    for (const building of this.buildings) {
      if (building.position.x === position.x && building.position.y === position.y) {
        return { success: false, reason: '此位置已有建筑' };
      }
    }
    
    if (template.needFoundation) {
      const hasFoundation = this.buildings.some(b =>
        b.type === 'foundation' &&
        b.state === 'complete' &&
        b.position.x === position.x && b.position.y === position.y
      );
      if (!hasFoundation) return { success: false, reason: '需要先在下方建造地基' };
    }
    
    const consumeResult = player.consumeMaterials(template.cost);
    if (!consumeResult.success) {
      return { success: false, reason: '材料不足', missing: consumeResult.missing };
    }
    
    const building = new Building(buildingType, position, playerId, template);
    this.buildings.push(building);
    
    return {
      success: true,
      message: `开始建造${template.name}，预计需要${template.buildTime}秒`,
      building: building.getData(),
      timeCost: template.buildTime
    };
  }

  craftItem(playerId, recipeId) {
    const player = this.players.get(playerId);
    const recipe = RECIPES.find(r => r.id === recipeId);
    
    if (!player) return { success: false, reason: '玩家不存在' };
    if (!recipe) return { success: false, reason: '未知配方' };
    
    if (recipe.needFire) {
      const hasFire = this.buildings.some(b =>
        b.type === 'campfire' &&
        b.state === 'complete' &&
        Math.abs(b.position.x - player.position.x) <= 2 &&
        Math.abs(b.position.y - player.position.y) <= 2
      );
      if (!hasFire) return { success: false, reason: '需要靠近篝火' };
    }
    
    const consumeResult = player.consumeMaterials(recipe.cost);
    if (!consumeResult.success) {
      return { success: false, reason: '材料不足', missing: consumeResult.missing };
    }
    
    const addResult = player.addItem(recipe.result, recipe.count);
    
    return {
      success: addResult.success,
      message: `合成了${recipe.count}个${ITEMS[recipe.result].name}`,
      crafted: {
        itemId: recipe.result,
        count: recipe.count,
        ...ITEMS[recipe.result]
      }
    };
  }

  consumeItem(playerId, itemId) {
    const player = this.players.get(playerId);
    if (!player) return { success: false, reason: '玩家不存在' };
    
    const result = player.consumeItem(itemId);
    if (!result.success) return result;
    
    let msg = `使用了${result.item.name}`;
    const effectDescs = [];
    for (const eff of result.effects) {
      const names = { hunger: '饱食', thirst: '口渴', stamina: '体力', health: '生命' };
      effectDescs.push(`${names[eff.type] || eff.type}+${eff.value}`);
    }
    if (effectDescs.length) msg += `（${effectDescs.join(', ')}）`;
    result.message = msg;
    
    return result;
  }

  useStorage(playerId, buildingId, action, items) {
    const player = this.players.get(playerId);
    const building = this.buildings.find(b => b.id === buildingId);
    
    if (!player) return { success: false, reason: '玩家不存在' };
    if (!building) return { success: false, reason: '建筑不存在' };
    if (building.state !== 'complete') return { success: false, reason: '建筑尚未完成' };
    if (!building.isNearPlayer(player.position, 2)) return { success: false, reason: '距离建筑太远' };
    
    if (action === 'list') {
      const inv = Object.entries(building.storage).map(([itemId, count]) => ({
        itemId, count, ...ITEMS[itemId]
      }));
      return { success: true, storage: inv, used: building.getStorageUsed(), max: building.maxStorage };
    }
    
    if (action === 'deposit') {
      const results = [];
      for (const { itemId, count } of items) {
        if (!player.inventory[itemId] || player.inventory[itemId] < count) {
          results.push({ itemId, success: false, reason: '物品不足' });
          continue;
        }
        const storeResult = building.addToStorage(itemId, count);
        if (storeResult.success) {
          player.removeItem(itemId, storeResult.added);
          results.push({ itemId, success: true, added: storeResult.added });
        } else {
          results.push({ itemId, success: false, reason: storeResult.reason });
        }
      }
      return { success: true, results };
    }
    
    if (action === 'withdraw') {
      const results = [];
      for (const { itemId, count } of items) {
        const removeResult = building.removeFromStorage(itemId, count);
        if (removeResult.success) {
          const addResult = player.addItem(itemId, removeResult.removed);
          if (!addResult.success) {
            building.addToStorage(itemId, removeResult.removed);
            results.push({ itemId, success: false, reason: '背包已满' });
          } else {
            results.push({ itemId, success: true, removed: removeResult.removed });
          }
        } else {
          results.push({ itemId, success: false, reason: removeResult.reason });
        }
      }
      return { success: true, results };
    }
    
    return { success: false, reason: '未知操作' };
  }

  getWorldState() {
    const isDay = this.timeOfDay >= 0.25 && this.timeOfDay < 0.75;
    return {
      timeOfDay: this.timeOfDay,
      dayCount: this.dayCount,
      weather: this.weather,
      weatherName: WEATHER_NAMES[this.weather],
      weatherIcon: WEATHER_ICONS[this.weather],
      isDay: isDay,
      isNight: !isDay,
      timeLabel: this.getTimeLabel(),
      effects: WEATHER_EFFECTS[this.weather]
    };
  }

  getTimeLabel() {
    const hour = Math.floor(this.timeOfDay * 24);
    const minute = Math.floor((this.timeOfDay * 24 - hour) * 60);
    return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
  }

  getMapData() {
    return {
      width: MapGenerator.MAP_WIDTH,
      height: MapGenerator.MAP_HEIGHT,
      tiles: this.mapGenerator.map,
      spawnPoint: this.mapGenerator.findSpawnPoint(),
      tileNames: MapGenerator.TILE_NAMES
    };
  }

  getBuildings() {
    return this.buildings.map(b => b.getData());
  }

  getMonstersData() {
    return Array.from(this.monsters.values()).map(m => m.getData());
  }

  getResourcesData() {
    return this.resourceManager.getResourcesData();
  }

  savePlayer(playerId, saveName) {
    const player = this.players.get(playerId);
    if (!player) return null;
    
    const saveId = uuidv4();
    const saveData = {
      saveId,
      saveName: saveName || '自动存档',
      playerId: player.id,
      timestamp: Date.now(),
      dayCount: this.dayCount,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      player: {
        ...player.getFullData(),
        inventory: player.inventory
      },
      buildings: this.buildings.map(b => ({
        id: b.id,
        type: b.type,
        position: b.position,
        hp: b.hp,
        state: b.state,
        buildProgress: b.buildProgress,
        storage: b.storage
      }))
    };
    
    const savePath = path.join(this.savesDir, `${playerId}_${saveId}.json`);
    fs.writeFileSync(savePath, JSON.stringify(saveData, null, 2));
    
    const indexPath = path.join(this.savesDir, `${playerId}_index.json`);
    let index = [];
    if (fs.existsSync(indexPath)) {
      try { index = JSON.parse(fs.readFileSync(indexPath, 'utf8')); } catch(e) {}
    }
    index.unshift({
      saveId,
      saveName: saveData.saveName,
      timestamp: saveData.timestamp,
      dayCount: this.dayCount
    });
    if (index.length > 20) index = index.slice(0, 20);
    fs.writeFileSync(indexPath, JSON.stringify(index, null, 2));
    
    return saveId;
  }

  loadPlayer(playerId, saveId) {
    const player = this.players.get(playerId);
    if (!player) return { success: false, reason: '玩家不存在' };
    
    const savePath = path.join(this.savesDir, `${playerId}_${saveId}.json`);
    if (!fs.existsSync(savePath)) {
      return { success: false, reason: '存档不存在' };
    }
    
    try {
      const saveData = JSON.parse(fs.readFileSync(savePath, 'utf8'));
      const sp = saveData.player;
      
      player.position = { ...sp.position };
      player.stats = { ...sp.stats };
      player.attributes = { ...sp.attributes };
      player.inventory = { ...sp.inventory };
      player.statusEffects = sp.statusEffects.map(e => ({ ...e }));
      player.score = sp.score || 0;
      player.killCount = sp.killCount || 0;
      
      const tile = this.mapGenerator.getTile(player.position.x, player.position.y);
      player.currentTile = tile?.type;
      
      if (saveData.buildings) {
        for (const savedBuilding of saveData.buildings) {
          const existing = this.buildings.find(b => b.id === savedBuilding.id);
          if (!existing) {
            const template = BUILDINGS[savedBuilding.type];
            if (template) {
              const b = new Building(savedBuilding.type, savedBuilding.position, playerId, template);
              b.id = savedBuilding.id;
              b.hp = savedBuilding.hp;
              b.state = savedBuilding.state;
              b.buildProgress = savedBuilding.buildProgress;
              if (savedBuilding.buildProgress >= 1) {
                b.remainingBuildTime = 0;
              } else {
                b.remainingBuildTime = b.buildTime * (1 - savedBuilding.buildProgress);
              }
              b.storage = savedBuilding.storage || {};
              this.buildings.push(b);
            }
          }
        }
      }
      
      this.endCombat(playerId);
      this.endCollection(playerId);
      
      return {
        success: true,
        player: player.getFullData(),
        message: `已载入存档: ${saveData.saveName}`
      };
    } catch (e) {
      return { success: false, reason: '存档数据损坏: ' + e.message };
    }
  }

  listSaves(playerId) {
    if (!playerId) return [];
    const indexPath = path.join(this.savesDir, `${playerId}_index.json`);
    if (!fs.existsSync(indexPath)) return [];
    try {
      return JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    } catch(e) {
      return [];
    }
  }
}

module.exports = GameManager;
module.exports.GameManager = GameManager;
module.exports.WEATHER_NAMES = WEATHER_NAMES;
module.exports.WEATHER_ICONS = WEATHER_ICONS;
module.exports.RECIPES = RECIPES;
module.exports.BUILDINGS = BUILDINGS;
module.exports.ITEMS = ITEMS;
module.exports.RESOURCE_TYPES = RESOURCE_TYPES;
module.exports.STATUS_EFFECTS = STATUS_EFFECTS;
module.exports.MAX_STAT = MAX_STAT;
