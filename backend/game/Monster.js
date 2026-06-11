// 怪物系统 - AI、战斗、状态效果
const { v4: uuidv4 } = require('uuid');

const MONSTER_TYPES = {
  wild_boar: {
    id: 'wild_boar',
    name: '野猪',
    icon: '🐗',
    hp: 50,
    maxHp: 50,
    attack: 12,
    defense: 4,
    evasion: 5,
    critRate: 5,
    moveSpeed: 1.5,
    aggroRange: 4,
    attackRange: 1.5,
    exp: 20,
    dayActive: true,
    nightActive: true,
    weatherPenalty: { rain: 0.7, storm: 0.5 },
    drops: [
      { itemId: 'raw_meat', min: 2, max: 4, chance: 1 },
      { itemId: 'fur', min: 1, max: 2, chance: 0.6 },
      { itemId: 'bone', min: 1, max: 2, chance: 0.4 }
    ]
  },
  wolf: {
    id: 'wolf',
    name: '野狼',
    icon: '🐺',
    hp: 65,
    maxHp: 65,
    attack: 18,
    defense: 6,
    evasion: 12,
    critRate: 10,
    moveSpeed: 2.2,
    aggroRange: 6,
    attackRange: 1.5,
    exp: 35,
    dayActive: false,
    nightActive: true,
    weatherPenalty: { rain: 0.8 },
    weatherBonus: { storm: 1.2 },
    drops: [
      { itemId: 'raw_meat', min: 2, max: 3, chance: 1 },
      { itemId: 'fur', min: 2, max: 3, chance: 0.8 },
      { itemId: 'bone', min: 1, max: 2, chance: 0.6 },
      { itemId: 'fang', min: 0, max: 1, chance: 0.2 }
    ],
    onHit: { applyEffect: 'bleeding', duration: 8, chance: 0.3 }
  },
  giant_spider: {
    id: 'giant_spider',
    name: '巨型蜘蛛',
    icon: '🕷️',
    hp: 45,
    maxHp: 45,
    attack: 14,
    defense: 3,
    evasion: 15,
    critRate: 8,
    moveSpeed: 1.8,
    aggroRange: 5,
    attackRange: 1.8,
    exp: 28,
    dayActive: false,
    nightActive: true,
    weatherPenalty: { rain: 0.6 },
    drops: [
      { itemId: 'fiber', min: 2, max: 4, chance: 1 },
      { itemId: 'bone', min: 0, max: 1, chance: 0.3 }
    ],
    onHit: { applyEffect: 'poisoned', duration: 15, chance: 0.4 }
  },
  crab: {
    id: 'crab',
    name: '巨蟹',
    icon: '🦀',
    hp: 35,
    maxHp: 35,
    attack: 10,
    defense: 10,
    evasion: 3,
    critRate: 3,
    moveSpeed: 0.8,
    aggroRange: 3,
    attackRange: 1.2,
    exp: 15,
    dayActive: true,
    nightActive: true,
    weatherBonus: { rain: 1.3, storm: 1.5 },
    drops: [
      { itemId: 'raw_meat', min: 1, max: 2, chance: 1 },
      { itemId: 'shell', min: 2, max: 4, chance: 1 },
      { itemId: 'salt', min: 0, max: 1, chance: 0.3 }
    ]
  },
  giant_snake: {
    id: 'giant_snake',
    name: '巨蛇',
    icon: '🐍',
    hp: 80,
    maxHp: 80,
    attack: 22,
    defense: 5,
    evasion: 18,
    critRate: 12,
    moveSpeed: 2.0,
    aggroRange: 5,
    attackRange: 2.0,
    exp: 45,
    dayActive: true,
    nightActive: true,
    weatherBonus: { rain: 1.2 },
    drops: [
      { itemId: 'raw_meat', min: 2, max: 5, chance: 1 },
      { itemId: 'bone', min: 2, max: 4, chance: 0.7 },
      { itemId: 'fur', min: 0, max: 1, chance: 0.2 }
    ],
    onHit: { applyEffect: 'poisoned', duration: 20, chance: 0.5 }
  },
  corrupted_deer: {
    id: 'corrupted_deer',
    name: '腐化鹿',
    icon: '🦌',
    hp: 55,
    maxHp: 55,
    attack: 15,
    defense: 5,
    evasion: 20,
    critRate: 6,
    moveSpeed: 2.5,
    aggroRange: 5,
    attackRange: 1.5,
    exp: 25,
    dayActive: true,
    nightActive: false,
    weatherPenalty: { rain: 0.7, storm: 0.4 },
    drops: [
      { itemId: 'raw_meat', min: 3, max: 5, chance: 1 },
      { itemId: 'fur', min: 2, max: 3, chance: 1 },
      { itemId: 'bone', min: 1, max: 3, chance: 0.5 }
    ]
  }
};

const WEATHER_PENALTY_DEFAULT = 1;

class Monster {
  constructor(typeId, position, mapGenerator) {
    const template = MONSTER_TYPES[typeId];
    if (!template) throw new Error(`未知怪物类型: ${typeId}`);
    
    this.id = uuidv4();
    this.typeId = typeId;
    this.template = template;
    this.name = template.name;
    this.icon = template.icon;
    this.hp = template.hp;
    this.maxHp = template.maxHp;
    this.attack = template.attack;
    this.defense = template.defense;
    this.evasion = template.evasion;
    this.critRate = template.critRate;
    this.moveSpeed = template.moveSpeed;
    
    this.position = { ...position };
    this.target = null;
    this.state = 'idle';
    this.stateTimer = 0;
    this.moveCooldown = 0;
    this.attackCooldown = 0;
    this.patrolTarget = null;
    this.spawnTile = null;
    this.stayRange = 8;
    
    this.mapGenerator = mapGenerator;
    
    this.statusEffects = [];
  }

  getData() {
    return {
      id: this.id,
      typeId: this.typeId,
      name: this.name,
      icon: this.icon,
      hp: this.hp,
      maxHp: this.maxHp,
      position: { ...this.position },
      state: this.state,
      statusEffects: this.statusEffects.map(e => ({ ...e }))
    };
  }

  isActive(timeOfDay, weather) {
    const t = this.template;
    const isDay = timeOfDay >= 0.25 && timeOfDay < 0.75;
    
    if (isDay && !t.dayActive) return false;
    if (!isDay && !t.nightActive) return false;
    
    return true;
  }

  getActivityMultiplier(weather) {
    const t = this.template;
    let mult = WEATHER_PENALTY_DEFAULT;
    
    if (t.weatherPenalty && t.weatherPenalty[weather]) {
      mult *= t.weatherPenalty[weather];
    }
    if (t.weatherBonus && t.weatherBonus[weather]) {
      mult *= t.weatherBonus[weather];
    }
    
    return mult;
  }

  distanceTo(pos) {
    const dx = this.position.x - pos.x;
    const dy = this.position.y - pos.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  findNearbyPlayers(players, range) {
    const result = [];
    for (const player of players) {
      if (!player || player.stats.health <= 0) continue;
      const d = this.distanceTo(player.position);
      if (d <= range) {
        result.push({ player, distance: d });
      }
    }
    result.sort((a, b) => a.distance - b.distance);
    return result;
  }

  tick(deltaSeconds, worldState, players, buildings) {
    const events = [];
    this.stateTimer -= deltaSeconds;
    this.moveCooldown -= deltaSeconds;
    this.attackCooldown -= deltaSeconds;
    
    this.statusEffects = this.statusEffects.filter(effect => {
      effect.duration -= deltaSeconds;
      if (effect.damagePerSec) {
        const dmg = effect.damagePerSec * deltaSeconds;
        this.hp = Math.max(0, this.hp - dmg);
        events.push({ type: 'monster-effect-damage', monsterId: this.id, amount: dmg, effect: effect.id });
      }
      return effect.duration > 0;
    });
    
    if (this.hp <= 0) {
      return { dead: true, events };
    }
    
    const active = this.isActive(worldState.timeOfDay, worldState.weather);
    const actMult = this.getActivityMultiplier(worldState.weather);
    
    if (!active) {
      this.state = 'hidden';
      return { dead: false, events };
    }
    
    const aggroRange = this.template.aggroRange * actMult;
    const nearby = this.findNearbyPlayers(Object.values(players), aggroRange);
    
    if (nearby.length > 0) {
      this.target = nearby[0].player.id;
      this.state = 'chase';
    } else {
      this.target = null;
    }
    
    if (this.state === 'chase' && this.target) {
      const target = players[this.target];
      if (!target || target.stats.health <= 0) {
        this.state = 'patrol';
        this.target = null;
      } else {
        const dist = this.distanceTo(target.position);
        if (dist <= this.template.attackRange) {
          if (this.attackCooldown <= 0) {
            const result = this.performAttack(target);
            events.push(result);
            this.attackCooldown = 1.5 / actMult;
          }
        } else {
          if (this.moveCooldown <= 0) {
            this.moveToward(target.position, actMult, buildings);
            this.moveCooldown = 0.5 / (this.moveSpeed * actMult);
          }
        }
      }
    } else if (this.state === 'patrol' || this.state === 'idle') {
      if (this.stateTimer <= 0 || !this.patrolTarget) {
        this.patrolTarget = this.getRandomPatrolPoint();
        this.stateTimer = 5 + Math.random() * 10;
        this.state = 'patrol';
      }
      if (this.patrolTarget && this.moveCooldown <= 0) {
        const dist = this.distanceTo(this.patrolTarget);
        if (dist < 1) {
          this.stateTimer = 0;
        } else {
          this.moveToward(this.patrolTarget, actMult * 0.5, buildings);
        }
        this.moveCooldown = 0.8 / (this.moveSpeed * actMult);
      }
    }
    
    return { dead: false, events, positionChanged: true };
  }

  getRandomPatrolPoint() {
    if (!this.spawnTile) this.spawnTile = { ...this.position };
    
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 2 + Math.random() * this.stayRange;
      const x = Math.round(this.spawnTile.x + Math.cos(angle) * dist);
      const y = Math.round(this.spawnTile.y + Math.sin(angle) * dist);
      const tile = this.mapGenerator.getTile(x, y);
      if (tile && tile.walkable) {
        return { x, y };
      }
    }
    return null;
  }

  moveToward(target, speedMult, buildings) {
    const dx = target.x - this.position.x;
    const dy = target.y - this.position.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist < 0.1) return;
    
    const stepX = (dx / dist) * this.moveSpeed * speedMult * 0.5;
    const stepY = (dy / dist) * this.moveSpeed * speedMult * 0.5;
    
    let newX = this.position.x + stepX;
    let newY = this.position.y + stepY;
    
    newX = Math.max(0, Math.min(59, newX));
    newY = Math.max(0, Math.min(59, newY));
    
    const tileX = Math.round(newX);
    const tileY = Math.round(newY);
    const tile = this.mapGenerator.getTile(tileX, tileY);
    if (tile && tile.walkable) {
      const blocked = buildings?.some(b => {
        if (b.blocksMovement && b.state === 'complete') {
          const bx = b.position.x;
          const by = b.position.y;
          return Math.abs(tileX - bx) < 1 && Math.abs(tileY - by) < 1;
        }
        return false;
      });
      if (!blocked) {
        this.position.x = newX;
        this.position.y = newY;
      }
    }
  }

  performAttack(player) {
    const evaded = Math.random() * 100 < player.attributes.evasion;
    if (evaded) {
      return {
        type: 'monster-attack',
        monsterId: this.id,
        monsterName: this.name,
        targetId: player.id,
        result: 'evade',
        damage: 0
      };
    }
    
    const isCrit = Math.random() * 100 < this.critRate;
    let damage = Math.max(1, this.attack - player.attributes.defense * 0.3);
    if (isCrit) damage *= 1.5;
    
    damage = Math.round(damage);
    const result = player.damage(damage, this.id);
    
    if (this.template.onHit && Math.random() < this.template.onHit.chance) {
      player.addEffect(this.template.onHit.applyEffect, this.template.onHit.duration);
    }
    
    return {
      type: 'monster-attack',
      monsterId: this.id,
      monsterName: this.name,
      targetId: player.id,
      result: isCrit ? 'critical' : 'hit',
      damage: result.damage,
      newHealth: result.health,
      effect: this.template.onHit?.applyEffect
    };
  }

  damage(amount, sourceId) {
    const finalDamage = Math.max(1, amount - this.defense * 0.3);
    this.hp = Math.max(0, this.hp - finalDamage);
    if (sourceId) {
      this.target = sourceId;
      this.state = 'chase';
    }
    return { damage: finalDamage, newHp: this.hp, dead: this.hp <= 0 };
  }

  addEffect(effectId, duration) {
    const existing = this.statusEffects.find(e => e.id === effectId);
    if (existing) {
      existing.duration = Math.max(existing.duration, duration);
    } else {
      this.statusEffects.push({ id: effectId, duration, name: effectId });
    }
  }

  getDrops() {
    const drops = {};
    for (const drop of this.template.drops) {
      if (Math.random() <= drop.chance) {
        const count = Math.floor(drop.min + Math.random() * (drop.max - drop.min + 1));
        if (count > 0) drops[drop.itemId] = count;
      }
    }
    return drops;
  }
}

module.exports = { Monster, MONSTER_TYPES };
