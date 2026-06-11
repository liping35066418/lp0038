// 资源系统 - 资源实体、刷新、采集
const { v4: uuidv4 } = require('uuid');
const { RESOURCE_TYPES } = require('./Player');

class ResourceNode {
  constructor(resourceType, position, tileType) {
    const template = RESOURCE_TYPES[resourceType];
    if (!template) throw new Error(`未知资源类型: ${resourceType}`);
    
    this.id = uuidv4();
    this.type = resourceType;
    this.template = template;
    this.name = template.name;
    this.icon = template.icon;
    this.hp = template.hp;
    this.maxHp = template.hp;
    this.position = { ...position };
    this.tileType = tileType;
    
    this.respawnTimer = 0;
    this.depleted = false;
    this.beingCollectedBy = null;
    this.collectProgress = 0;
  }

  getData() {
    return {
      id: this.id,
      type: this.type,
      name: this.name,
      icon: this.icon,
      hp: this.hp,
      maxHp: this.maxHp,
      position: { ...this.position },
      depleted: this.depleted,
      respawnTimer: Math.ceil(this.respawnTimer),
      collectProgress: this.collectProgress
    };
  }

  tick(deltaSeconds) {
    if (this.depleted) {
      this.respawnTimer -= deltaSeconds;
      if (this.respawnTimer <= 0) {
        this.respawn();
        return { respawned: true };
      }
    }
    return null;
  }

  respawn() {
    this.depleted = false;
    this.hp = this.maxHp;
    this.respawnTimer = 0;
    this.collectProgress = 0;
  }

  startCollect() {
    if (this.depleted) return { success: false, reason: '资源已耗尽' };
    this.collectProgress = 0;
    return { success: true, timeCost: this.template.timeCost, staminaCost: this.template.staminaCost };
  }

  collectTick(deltaSeconds, playerStamina) {
    if (this.depleted) return { done: false, reason: '资源已耗尽' };
    
    const timeCost = this.template.timeCost;
    this.collectProgress += deltaSeconds / timeCost;
    
    if (playerStamina < this.template.staminaCost * 0.1) {
      return { done: false, cancel: true, reason: '体力不足' };
    }
    
    if (this.collectProgress >= 1) {
      return this.completeCollect();
    }
    
    return { done: false, progress: this.collectProgress };
  }

  completeCollect() {
    const drops = {};
    for (const drop of this.template.drops) {
      if (Math.random() <= drop.chance) {
        const count = Math.floor(drop.min + Math.random() * (drop.max - drop.min + 1));
        if (count > 0) drops[drop.itemId] = count;
      }
    }
    
    this.hp = Math.max(0, this.hp - Math.ceil(this.maxHp * 0.5));
    if (this.hp <= 0) {
      this.depleted = true;
      this.respawnTimer = this.template.respawnTime;
    }
    this.collectProgress = 0;
    
    return {
      done: true,
      drops,
      depleted: this.depleted,
      staminaCost: this.template.staminaCost
    };
  }

  cancelCollect() {
    this.collectProgress = 0;
  }
}

class ResourceManager {
  constructor(mapGenerator) {
    this.mapGenerator = mapGenerator;
    this.resources = new Map();
    this.initialSpawn();
  }

  initialSpawn() {
    const spawnConfigs = [
      { type: 'tree', count: 80, tileTypes: ['forest'] },
      { type: 'small_tree', count: 50, tileTypes: ['forest', 'grass'] },
      { type: 'rock_deposit', count: 35, tileTypes: ['rock', 'mountain'] },
      { type: 'berry_bush', count: 45, tileTypes: ['grass', 'forest'] },
      { type: 'coconut_tree', count: 25, tileTypes: ['sand', 'beach', 'grass'] },
      { type: 'mushroom_patch', count: 25, tileTypes: ['forest'] },
      { type: 'herb_patch', count: 30, tileTypes: ['grass', 'forest'] },
      { type: 'salt_deposit', count: 15, tileTypes: ['rock', 'sand'] },
      { type: 'shell_pile', count: 25, tileTypes: ['beach', 'sand'] },
      { type: 'fishing_spot', count: 30, tileTypes: ['shallow_water'] }
    ];

    for (const config of spawnConfigs) {
      this.spawnResourceType(config.type, config.count, config.tileTypes);
    }
  }

  spawnResourceType(resourceType, count, tileTypes) {
    const template = RESOURCE_TYPES[resourceType];
    if (!template) return;
    
    const validTiles = this.mapGenerator.getTileByType(tileTypes);
    const occupied = new Set();
    for (const res of this.resources.values()) {
      occupied.add(`${res.position.x},${res.position.y}`);
    }
    
    const available = validTiles.filter(t => !occupied.has(`${t.x},${t.y}`));
    const shuffled = available.sort(() => Math.random() - 0.5);
    const toSpawn = shuffled.slice(0, Math.min(count, shuffled.length));
    
    for (const tile of toSpawn) {
      const tileData = this.mapGenerator.getTile(tile.x, tile.y);
      const resource = new ResourceNode(resourceType, { x: tile.x, y: tile.y }, tileData?.type);
      this.resources.set(resource.id, resource);
      tileData.resourceId = resource.id;
    }
  }

  tick(deltaSeconds) {
    const events = [];
    for (const resource of this.resources.values()) {
      const result = resource.tick(deltaSeconds);
      if (result?.respawned) {
        events.push({ type: 'resource-respawn', resourceId: resource.id });
        const tile = this.mapGenerator.getTile(resource.position.x, resource.position.y);
        if (tile) tile.resourceId = resource.id;
      }
    }
    
    if (Math.random() < 0.01) {
      this.trySpawnRandom();
    }
    
    return events;
  }

  trySpawnRandom() {
    const candidates = [
      { type: 'berry_bush', tileTypes: ['grass', 'forest'] },
      { type: 'mushroom_patch', tileTypes: ['forest'] },
      { type: 'herb_patch', tileTypes: ['grass', 'forest'] },
      { type: 'shell_pile', tileTypes: ['beach', 'sand'] }
    ];
    const config = candidates[Math.floor(Math.random() * candidates.length)];
    this.spawnResourceType(config.type, 1, config.tileTypes);
  }

  getResource(resourceId) {
    return this.resources.get(resourceId);
  }

  getResourcesData() {
    return Array.from(this.resources.values()).map(r => r.getData());
  }

  getResourceAt(x, y) {
    for (const resource of this.resources.values()) {
      if (resource.position.x === x && resource.position.y === y) {
        return resource;
      }
    }
    return null;
  }

  removeResource(resourceId) {
    const resource = this.resources.get(resourceId);
    if (resource) {
      const tile = this.mapGenerator.getTile(resource.position.x, resource.position.y);
      if (tile) tile.resourceId = null;
      this.resources.delete(resourceId);
      return true;
    }
    return false;
  }
}

module.exports = { ResourceNode, ResourceManager };
