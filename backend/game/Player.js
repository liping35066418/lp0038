// 玩家系统 - 生存属性、背包、状态
const { v4: uuidv4 } = require('uuid');

const MAX_STAT = 100;

const STATS_DECAY = {
  hunger: 0.08,
  thirst: 0.12,
  stamina: 0.05,
  health: 0.02
};

const STATUS_EFFECTS = {
  bleeding: { duration: 30, damagePerSec: 0.5, name: '流血' },
  poisoned: { duration: 45, damagePerSec: 0.3, name: '中毒' },
  wet: { duration: 60, staminaMultiplier: 0.7, name: '湿润' },
  hungry: { duration: 999, healthDecay: 0.1, name: '饥饿' },
  thirsty: { duration: 999, healthDecay: 0.15, name: '口渴' },
  exhausted: { duration: 999, moveSpeed: 0.5, name: '疲劳' },
  warming: { duration: 30, healthRegen: 0.3, name: '温暖' },
  energized: { duration: 30, staminaRegen: 0.5, name: '精力充沛' }
};

class Player {
  constructor(id, nickname, sessionId, spawnPoint) {
    this.id = id || uuidv4();
    this.sessionId = sessionId || uuidv4();
    this.nickname = nickname || '幸存者';
    this.position = { ...spawnPoint };
    this.currentTile = null;
    
    this.stats = {
      hunger: MAX_STAT,
      thirst: MAX_STAT,
      stamina: MAX_STAT,
      health: MAX_STAT
    };
    
    this.attributes = {
      attack: 10,
      defense: 5,
      evasion: 10,
      critRate: 5,
      moveSpeed: 1
    };
    
    this.inventory = {};
    this.maxInventorySlots = 30;
    this.maxStackSize = 99;
    
    this.statusEffects = [];
    this.inCombat = false;
    this.combatTarget = null;
    this.score = 0;
    this.killCount = 0;
    this.survivedTicks = 0;
    this.lastActionTime = Date.now();
    
    this.damagedBy = null;
  }

  getFullData() {
    return {
      id: this.id,
      nickname: this.nickname,
      position: this.position,
      currentTile: this.currentTile,
      stats: { ...this.stats },
      attributes: { ...this.attributes },
      inventory: this.getInventoryArray(),
      statusEffects: this.statusEffects.map(e => ({ ...e })),
      inCombat: this.inCombat,
      combatTarget: this.combatTarget,
      score: this.score,
      killCount: this.killCount,
      survivedSeconds: Math.floor(this.survivedTicks),
      canMove: this.canMove()
    };
  }

  getPublicData() {
    return {
      id: this.id,
      nickname: this.nickname,
      position: this.position
    };
  }

  getInventoryArray() {
    return Object.entries(this.inventory).map(([itemId, count]) => ({
      itemId,
      count,
      ...ITEMS[itemId]
    })).filter(i => i.count > 0);
  }

  addItem(itemId, count = 1) {
    const totalCount = this.getTotalInventoryCount();
    if (totalCount >= this.maxInventorySlots * this.maxStackSize && !this.inventory[itemId]) {
      return { success: false, reason: '背包已满' };
    }
    if (!this.inventory[itemId]) this.inventory[itemId] = 0;
    this.inventory[itemId] = Math.min(this.inventory[itemId] + count, this.maxStackSize);
    this.score += (ITEMS[itemId]?.value || 0) * count;
    return { success: true, newCount: this.inventory[itemId] };
  }

  removeItem(itemId, count = 1) {
    if (!this.inventory[itemId] || this.inventory[itemId] < count) {
      return { success: false, reason: '物品不足' };
    }
    this.inventory[itemId] -= count;
    if (this.inventory[itemId] <= 0) delete this.inventory[itemId];
    return { success: true, newCount: this.inventory[itemId] || 0 };
  }

  hasItems(requirements) {
    for (const [itemId, count] of Object.entries(requirements)) {
      if (!this.inventory[itemId] || this.inventory[itemId] < count) {
        return false;
      }
    }
    return true;
  }

  consumeMaterials(requirements) {
    const missing = [];
    for (const [itemId, count] of Object.entries(requirements)) {
      if (!this.inventory[itemId] || this.inventory[itemId] < count) {
        missing.push({ itemId, need: count, have: this.inventory[itemId] || 0 });
      }
    }
    if (missing.length > 0) return { success: false, missing };
    
    for (const [itemId, count] of Object.entries(requirements)) {
      this.inventory[itemId] -= count;
      if (this.inventory[itemId] <= 0) delete this.inventory[itemId];
    }
    return { success: true };
  }

  getTotalInventoryCount() {
    return Object.values(this.inventory).reduce((a, b) => a + b, 0);
  }

  canMove() {
    if (this.stats.stamina <= 0) return false;
    if (this.hasEffect('exhausted')) return this.attributes.moveSpeed * 0.5;
    return this.attributes.moveSpeed;
  }

  consumeStamina(amount) {
    this.stats.stamina = Math.max(0, this.stats.stamina - amount);
    if (this.stats.stamina <= 0) {
      this.addEffect('exhausted', 30);
    }
  }

  damage(amount, sourceId = null) {
    const defense = this.attributes.defense;
    const finalDamage = Math.max(1, amount - defense * 0.3);
    this.stats.health = Math.max(0, this.stats.health - finalDamage);
    this.damagedBy = sourceId;
    return { damage: finalDamage, health: this.stats.health };
  }

  heal(amount) {
    this.stats.health = Math.min(MAX_STAT, this.stats.health + amount);
    return this.stats.health;
  }

  addEffect(effectId, duration) {
    const template = STATUS_EFFECTS[effectId];
    if (!template) return;
    const existing = this.statusEffects.find(e => e.id === effectId);
    if (existing) {
      existing.duration = Math.max(existing.duration, duration);
    } else {
      this.statusEffects.push({ id: effectId, duration, ...template });
    }
  }

  removeEffect(effectId) {
    this.statusEffects = this.statusEffects.filter(e => e.id !== effectId);
  }

  hasEffect(effectId) {
    return this.statusEffects.some(e => e.id === effectId);
  }

  tick(deltaSeconds, weatherData) {
    this.survivedTicks += deltaSeconds;
    
    this.stats.hunger = Math.max(0, this.stats.hunger - STATS_DECAY.hunger * deltaSeconds);
    this.stats.thirst = Math.max(0, this.stats.thirst - STATS_DECAY.thirst * deltaSeconds);
    
    if (this.stats.stamina < MAX_STAT) {
      let regen = STATS_DECAY.stamina * deltaSeconds * 2;
      if (this.hasEffect('energized')) regen *= 1.5;
      this.stats.stamina = Math.min(MAX_STAT, this.stats.stamina + regen);
    }
    
    if (this.stats.hunger <= 0) this.addEffect('hungry', 999);
    else this.removeEffect('hungry');
    
    if (this.stats.thirst <= 0) this.addEffect('thirsty', 999);
    else this.removeEffect('thirsty');
    
    if (weatherData?.raining) this.addEffect('wet', 30);
    
    if (this.stats.health <= 0) {
      return { dead: true };
    }
    
    const eventResults = [];
    this.statusEffects = this.statusEffects.filter(effect => {
      effect.duration -= deltaSeconds;
      if (effect.damagePerSec) {
        const dmg = effect.damagePerSec * deltaSeconds;
        this.stats.health = Math.max(0, this.stats.health - dmg);
        eventResults.push({ type: 'effect-damage', effect: effect.id, amount: dmg, health: this.stats.health });
      }
      if (effect.healthDecay && this.stats.health > 10) {
        const dmg = effect.healthDecay * deltaSeconds;
        this.stats.health = Math.max(10, this.stats.health - dmg);
      }
      if (effect.healthRegen && this.stats.health < MAX_STAT) {
        const heal = effect.healthRegen * deltaSeconds;
        this.stats.health = Math.min(MAX_STAT, this.stats.health + heal);
      }
      return effect.duration > 0;
    });
    
    return { dead: this.stats.health <= 0, events: eventResults };
  }

  consumeItem(itemId) {
    if (!this.inventory[itemId] || this.inventory[itemId] <= 0) {
      return { success: false, reason: '物品不存在' };
    }
    const item = ITEMS[itemId];
    if (!item || !item.edible) {
      return { success: false, reason: '该物品不可食用' };
    }
    
    this.removeItem(itemId, 1);
    const effects = [];
    
    if (item.nutrition) {
      this.stats.hunger = Math.min(MAX_STAT, this.stats.hunger + item.nutrition);
      effects.push({ type: 'hunger', value: item.nutrition });
    }
    if (item.hydration) {
      this.stats.thirst = Math.min(MAX_STAT, this.stats.thirst + item.hydration);
      effects.push({ type: 'thirst', value: item.hydration });
    }
    if (item.stamina) {
      this.stats.stamina = Math.min(MAX_STAT, this.stats.stamina + item.stamina);
      effects.push({ type: 'stamina', value: item.stamina });
    }
    if (item.heal) {
      this.stats.health = Math.min(MAX_STAT, this.stats.health + item.heal);
      effects.push({ type: 'health', value: item.heal });
    }
    if (item.statusEffects) {
      for (const [effId, dur] of Object.entries(item.statusEffects)) {
        this.addEffect(effId, dur);
      }
    }
    
    return { success: true, effects, item };
  }
}

const ITEMS = {
  wood: { id: 'wood', name: '木材', icon: '🪵', type: 'material', value: 1, description: '基础建筑材料' },
  stone: { id: 'stone', name: '石头', icon: '🪨', type: 'material', value: 2, description: '建筑材料' },
  iron_ore: { id: 'iron_ore', name: '铁矿石', icon: '⛏️', type: 'material', value: 5, description: '可冶炼的矿石' },
  fiber: { id: 'fiber', name: '纤维', icon: '🌾', type: 'material', value: 1, description: '制作绳索' },
  berry: { id: 'berry', name: '野果', icon: '🫐', type: 'food', edible: true, nutrition: 12, hydration: 8, value: 3, description: '可食用的野果' },
  coconut: { id: 'coconut', name: '椰子', icon: '🥥', type: 'food', edible: true, nutrition: 20, hydration: 30, value: 5, description: '热带水果' },
  mushroom: { id: 'mushroom', name: '蘑菇', icon: '🍄', type: 'food', edible: true, nutrition: 10, value: 3, description: '森林中的蘑菇' },
  raw_meat: { id: 'raw_meat', name: '生肉', icon: '🥩', type: 'food', edible: true, nutrition: 25, value: 8, description: '生的兽肉' },
  cooked_meat: { id: 'cooked_meat', name: '烤肉', icon: '🍖', type: 'food', edible: true, nutrition: 45, stamina: 10, value: 15, description: '美味的烤肉' },
  fish: { id: 'fish', name: '鱼', icon: '🐟', type: 'food', edible: true, nutrition: 18, hydration: 5, value: 6, description: '新鲜的鱼' },
  clean_water: { id: 'clean_water', name: '净水', icon: '💧', type: 'food', edible: true, hydration: 50, value: 5, description: '干净的饮用水' },
  salt: { id: 'salt', name: '盐', icon: '🧂', type: 'material', value: 4, description: '调味品和防腐剂' },
  shell: { id: 'shell', name: '贝壳', icon: '🐚', type: 'material', value: 2, description: '海边收集的贝壳' },
  vine: { id: 'vine', name: '藤蔓', icon: '🌿', type: 'material', value: 2, description: '可用于捆绑的藤蔓' },
  fur: { id: 'fur', name: '毛皮', icon: '🦊', type: 'material', value: 10, description: '保暖的兽皮' },
  bone: { id: 'bone', name: '骨头', icon: '🦴', type: 'material', value: 4, description: '动物骨头' },
  rope: { id: 'rope', name: '绳索', icon: '🪢', type: 'material', value: 8, crafted: true, description: '用纤维制成的绳索' },
  plank: { id: 'plank', name: '木板', icon: '🪓', type: 'material', value: 6, crafted: true, description: '加工过的木板' },
  weapon_stone: { id: 'weapon_stone', name: '石制武器', icon: '🗡️', type: 'weapon', attack: 8, value: 20, crafted: true, description: '攻击力+8' },
  armor_leather: { id: 'armor_leather', name: '皮甲', icon: '🥋', type: 'armor', defense: 6, value: 25, crafted: true, description: '防御力+6' },
  bandage: { id: 'bandage', name: '绷带', icon: '🩹', type: 'medicine', edible: true, heal: 25, statusEffects: { bleeding: -100 }, value: 10, crafted: true, description: '恢复25HP，止血' },
  medicine_herb: { id: 'medicine_herb', name: '草药', icon: '🌱', type: 'medicine', edible: true, heal: 15, value: 8, description: '天然草药' }
};

const RECIPES = [
  { id: 'rope', result: 'rope', count: 1, cost: { fiber: 3 }, name: '绳索' },
  { id: 'plank', result: 'plank', count: 1, cost: { wood: 2 }, name: '木板' },
  { id: 'cooked_meat', result: 'cooked_meat', count: 1, cost: { raw_meat: 1, wood: 1 }, name: '烤肉', needFire: true },
  { id: 'weapon_stone', result: 'weapon_stone', count: 1, cost: { wood: 2, stone: 3, fiber: 1 }, name: '石制武器' },
  { id: 'armor_leather', result: 'armor_leather', count: 1, cost: { fur: 4, rope: 2 }, name: '皮甲' },
  { id: 'bandage', result: 'bandage', count: 1, cost: { fiber: 5, vine: 2 }, name: '绷带' },
  { id: 'clean_water', result: 'clean_water', count: 1, cost: { vine: 1 }, name: '净水', needFire: true }
];

const BUILDINGS = {
  foundation: {
    id: 'foundation',
    name: '地基',
    icon: '🧱',
    cost: { stone: 5, wood: 2 },
    buildTime: 15,
    maxHp: 200,
    size: { w: 1, h: 1 },
    walkable: true,
    description: '建筑基础，解锁上层建造',
    category: 'structure'
  },
  hut: {
    id: 'hut',
    name: '木屋',
    icon: '🏠',
    cost: { wood: 20, plank: 5, rope: 2 },
    buildTime: 60,
    maxHp: 300,
    size: { w: 2, h: 2 },
    walkable: false,
    needFoundation: true,
    description: '庇护所，雨天可恢复体力，提供休息点',
    category: 'shelter',
    effect: { shelter: true, staminaRegenBonus: 0.5 }
  },
  campfire: {
    id: 'campfire',
    name: '篝火',
    icon: '🔥',
    cost: { wood: 8, stone: 3 },
    buildTime: 10,
    maxHp: 100,
    size: { w: 1, h: 1 },
    walkable: false,
    description: '提供光源和热量，可烹饪食物',
    category: 'utility',
    effect: { fire: true, lightRadius: 4, cook: true }
  },
  storage: {
    id: 'storage',
    name: '储物箱',
    icon: '📦',
    cost: { wood: 15, plank: 3, rope: 1 },
    buildTime: 25,
    maxHp: 150,
    size: { w: 1, h: 1 },
    walkable: false,
    needFoundation: false,
    description: '存储物资，额外50格容量',
    category: 'storage',
    effect: { storage: 50 }
  },
  wall: {
    id: 'wall',
    name: '木墙',
    icon: '🟫',
    cost: { wood: 10, plank: 2 },
    buildTime: 20,
    maxHp: 250,
    size: { w: 1, h: 1 },
    walkable: false,
    blocksMovement: true,
    description: '基础防御工事，阻挡怪物',
    category: 'defense',
    effect: { defense: 20 }
  },
  stone_wall: {
    id: 'stone_wall',
    name: '石墙',
    icon: '⬜',
    cost: { stone: 20, wood: 3 },
    buildTime: 35,
    maxHp: 500,
    size: { w: 1, h: 1 },
    walkable: false,
    blocksMovement: true,
    description: '坚固的石质防御墙',
    category: 'defense',
    effect: { defense: 50 }
  },
  watchtower: {
    id: 'watchtower',
    name: '瞭望塔',
    icon: '🗼',
    cost: { wood: 30, stone: 10, plank: 10, rope: 5 },
    buildTime: 90,
    maxHp: 400,
    size: { w: 2, h: 2 },
    walkable: false,
    needFoundation: true,
    description: '扩大视野范围，提前发现怪物',
    category: 'defense',
    effect: { visionBonus: 8, detectMonsters: true }
  },
  well: {
    id: 'well',
    name: '水井',
    icon: '⛲',
    cost: { stone: 25, wood: 5, rope: 3 },
    buildTime: 45,
    maxHp: 200,
    size: { w: 1, h: 1 },
    walkable: false,
    description: '提供稳定的饮用水源',
    category: 'utility',
    effect: { waterSource: true, waterPerMinute: 1 }
  },
  drying_rack: {
    id: 'drying_rack',
    name: '晾晒架',
    icon: '🪢',
    cost: { wood: 10, rope: 4 },
    buildTime: 20,
    maxHp: 100,
    size: { w: 1, h: 1 },
    walkable: false,
    description: '晾晒食物，延长保质期',
    category: 'utility',
    effect: { foodPreservation: true }
  }
};

const RESOURCE_TYPES = {
  tree: {
    id: 'tree',
    name: '大树',
    icon: '🌳',
    hp: 30,
    action: 'chop',
    actionName: '砍伐',
    staminaCost: 15,
    timeCost: 3,
    drops: [{ itemId: 'wood', min: 3, max: 6, chance: 1 }, { itemId: 'fiber', min: 1, max: 2, chance: 0.4 }],
    respawnTime: 120,
    validTiles: ['forest', 'grass']
  },
  small_tree: {
    id: 'small_tree',
    name: '小树',
    icon: '🌲',
    hp: 15,
    action: 'chop',
    actionName: '砍伐',
    staminaCost: 8,
    timeCost: 2,
    drops: [{ itemId: 'wood', min: 1, max: 3, chance: 1 }, { itemId: 'vine', min: 1, max: 1, chance: 0.3 }],
    respawnTime: 90,
    validTiles: ['forest', 'grass']
  },
  rock_deposit: {
    id: 'rock_deposit',
    name: '岩石矿',
    icon: '⛰️',
    hp: 50,
    action: 'mine',
    actionName: '采掘',
    staminaCost: 20,
    timeCost: 4,
    drops: [{ itemId: 'stone', min: 3, max: 7, chance: 1 }, { itemId: 'iron_ore', min: 1, max: 2, chance: 0.2 }],
    respawnTime: 180,
    validTiles: ['rock', 'mountain']
  },
  berry_bush: {
    id: 'berry_bush',
    name: '浆果丛',
    icon: '🌳',
    hp: 5,
    action: 'gather',
    actionName: '采摘',
    staminaCost: 3,
    timeCost: 1,
    drops: [{ itemId: 'berry', min: 2, max: 5, chance: 1 }],
    respawnTime: 60,
    validTiles: ['grass', 'forest']
  },
  coconut_tree: {
    id: 'coconut_tree',
    name: '椰子树',
    icon: '🌴',
    hp: 20,
    action: 'harvest',
    actionName: '采集',
    staminaCost: 10,
    timeCost: 2,
    drops: [{ itemId: 'coconut', min: 1, max: 3, chance: 1 }, { itemId: 'fiber', min: 1, max: 2, chance: 0.5 }],
    respawnTime: 150,
    validTiles: ['sand', 'beach', 'grass']
  },
  mushroom_patch: {
    id: 'mushroom_patch',
    name: '蘑菇群',
    icon: '🍄',
    hp: 3,
    action: 'gather',
    actionName: '采摘',
    staminaCost: 2,
    timeCost: 1,
    drops: [{ itemId: 'mushroom', min: 1, max: 4, chance: 1 }, { itemId: 'medicine_herb', min: 0, max: 1, chance: 0.3 }],
    respawnTime: 80,
    validTiles: ['forest']
  },
  herb_patch: {
    id: 'herb_patch',
    name: '草药丛',
    icon: '🌱',
    hp: 2,
    action: 'gather',
    actionName: '采集',
    staminaCost: 2,
    timeCost: 1,
    drops: [{ itemId: 'medicine_herb', min: 1, max: 2, chance: 1 }, { itemId: 'fiber', min: 1, max: 2, chance: 0.6 }],
    respawnTime: 100,
    validTiles: ['grass', 'forest']
  },
  salt_deposit: {
    id: 'salt_deposit',
    name: '盐矿',
    icon: '🧂',
    hp: 40,
    action: 'mine',
    actionName: '采掘',
    staminaCost: 18,
    timeCost: 3,
    drops: [{ itemId: 'salt', min: 2, max: 5, chance: 1 }],
    respawnTime: 200,
    validTiles: ['rock', 'sand']
  },
  shell_pile: {
    id: 'shell_pile',
    name: '贝壳堆',
    icon: '🐚',
    hp: 3,
    action: 'gather',
    actionName: '拾取',
    staminaCost: 1,
    timeCost: 1,
    drops: [{ itemId: 'shell', min: 1, max: 3, chance: 1 }, { itemId: 'fiber', min: 0, max: 1, chance: 0.2 }],
    respawnTime: 90,
    validTiles: ['beach', 'sand']
  },
  fishing_spot: {
    id: 'fishing_spot',
    name: '钓鱼点',
    icon: '🎣',
    hp: 5,
    action: 'fish',
    actionName: '捕捞',
    staminaCost: 12,
    timeCost: 5,
    drops: [{ itemId: 'fish', min: 1, max: 3, chance: 1 }, { itemId: 'shell', min: 0, max: 1, chance: 0.3 }],
    respawnTime: 70,
    validTiles: ['shallow_water']
  }
};

module.exports = { Player, ITEMS, RECIPES, BUILDINGS, RESOURCE_TYPES, STATUS_EFFECTS, MAX_STAT };
