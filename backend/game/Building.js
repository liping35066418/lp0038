// 建造系统
const { v4: uuidv4 } = require('uuid');

class Building {
  constructor(buildingType, position, ownerId, template) {
    this.id = uuidv4();
    this.type = buildingType;
    this.template = template;
    this.name = template.name;
    this.icon = template.icon;
    this.position = { ...position };
    this.ownerId = ownerId;
    
    this.hp = 1;
    this.maxHp = template.maxHp;
    this.state = 'building';
    this.buildProgress = 0;
    this.buildTime = template.buildTime;
    this.remainingBuildTime = template.buildTime;
    
    this.size = template.size || { w: 1, h: 1 };
    this.blocksMovement = template.blocksMovement || false;
    this.walkable = template.walkable || false;
    
    this.storage = {};
    this.maxStorage = template.effect?.storage || 0;
    
    this.createdAt = Date.now();
  }

  getData() {
    return {
      id: this.id,
      type: this.type,
      name: this.name,
      icon: this.icon,
      position: { ...this.position },
      ownerId: this.ownerId,
      hp: this.hp,
      maxHp: this.maxHp,
      state: this.state,
      buildProgress: this.buildProgress,
      buildTime: this.buildTime,
      remainingBuildTime: this.remainingBuildTime,
      size: this.size,
      blocksMovement: this.blocksMovement,
      walkable: this.walkable,
      storageUsed: this.getStorageUsed(),
      maxStorage: this.maxStorage
    };
  }

  getStorageUsed() {
    return Object.values(this.storage).reduce((a, b) => a + b, 0);
  }

  addToStorage(itemId, count, maxStackSize = 99) {
    const currentUsed = this.getStorageUsed();
    const currentStack = this.storage[itemId] || 0;
    const spaceLeft = this.maxStorage - currentUsed;
    const canAddToStack = maxStackSize - currentStack;
    const actualCount = Math.min(count, spaceLeft, canAddToStack > 0 ? count : 0);
    
    if (actualCount <= 0) return { success: false, reason: this.maxStorage === 0 ? '此建筑无储物功能' : '储物空间不足' };
    
    if (!this.storage[itemId]) this.storage[itemId] = 0;
    this.storage[itemId] += actualCount;
    return { success: true, added: actualCount, newCount: this.storage[itemId] };
  }

  removeFromStorage(itemId, count) {
    if (!this.storage[itemId] || this.storage[itemId] < count) {
      return { success: false, reason: '物品数量不足' };
    }
    this.storage[itemId] -= count;
    if (this.storage[itemId] <= 0) delete this.storage[itemId];
    return { success: true, removed: count };
  }

  buildTick(deltaSeconds) {
    if (this.state === 'complete') return null;
    
    this.remainingBuildTime = Math.max(0, this.remainingBuildTime - deltaSeconds);
    this.buildProgress = 1 - (this.remainingBuildTime / this.buildTime);
    this.hp = Math.max(1, Math.floor(this.maxHp * this.buildProgress));
    
    if (this.remainingBuildTime <= 0) {
      this.state = 'complete';
      this.buildProgress = 1;
      this.hp = this.maxHp;
      return { completed: true, building: this.getData() };
    }
    return { progress: this.buildProgress, building: this.getData() };
  }

  damage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.state = 'destroyed';
      return { destroyed: true, hp: 0 };
    }
    return { destroyed: false, hp: this.hp };
  }

  isNearPlayer(playerPosition, range = 2) {
    const dx = this.position.x - playerPosition.x;
    const dy = this.position.y - playerPosition.y;
    return Math.abs(dx) <= range && Math.abs(dy) <= range;
  }
}

module.exports = Building;
