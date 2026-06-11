// 前端主游戏逻辑 - Canvas渲染 + 交互
const TILE_COLORS = {
  deep_water: '#1e3a5f',
  shallow_water: '#4a90c4',
  beach: '#e8d5a3',
  sand: '#d4b896',
  grass: '#5b8c5a',
  forest: '#2d5a3d',
  rock: '#7a7a7a',
  mountain: '#555555'
};

const TILE_SIZE = 32;

// 物品数据（前端展示用，与后端保持一致）
window.ITEM_DATA = {
  wood: { id: 'wood', name: '木材', icon: '🪵', type: 'material' },
  stone: { id: 'stone', name: '石头', icon: '🪨', type: 'material' },
  iron_ore: { id: 'iron_ore', name: '铁矿石', icon: '⛏️', type: 'material' },
  fiber: { id: 'fiber', name: '纤维', icon: '🌾', type: 'material' },
  berry: { id: 'berry', name: '野果', icon: '🫐', type: 'food', edible: true },
  coconut: { id: 'coconut', name: '椰子', icon: '🥥', type: 'food', edible: true },
  mushroom: { id: 'mushroom', name: '蘑菇', icon: '🍄', type: 'food', edible: true },
  raw_meat: { id: 'raw_meat', name: '生肉', icon: '🥩', type: 'food', edible: true },
  cooked_meat: { id: 'cooked_meat', name: '烤肉', icon: '🍖', type: 'food', edible: true },
  fish: { id: 'fish', name: '鱼', icon: '🐟', type: 'food', edible: true },
  clean_water: { id: 'clean_water', name: '净水', icon: '💧', type: 'food', edible: true },
  salt: { id: 'salt', name: '盐', icon: '🧂', type: 'material' },
  shell: { id: 'shell', name: '贝壳', icon: '🐚', type: 'material' },
  vine: { id: 'vine', name: '藤蔓', icon: '🌿', type: 'material' },
  fur: { id: 'fur', name: '毛皮', icon: '🦊', type: 'material' },
  bone: { id: 'bone', name: '骨头', icon: '🦴', type: 'material' },
  rope: { id: 'rope', name: '绳索', icon: '🪢', type: 'material' },
  plank: { id: 'plank', name: '木板', icon: '🪓', type: 'material' },
  weapon_stone: { id: 'weapon_stone', name: '石制武器', icon: '🗡️', type: 'weapon' },
  armor_leather: { id: 'armor_leather', name: '皮甲', icon: '🥋', type: 'armor' },
  bandage: { id: 'bandage', name: '绷带', icon: '🩹', type: 'medicine', edible: true },
  medicine_herb: { id: 'medicine_herb', name: '草药', icon: '🌱', type: 'medicine', edible: true }
};

window.BUILDING_DATA = {
  foundation: { id: 'foundation', name: '地基', icon: '🧱', cost: { stone: 5, wood: 2 }, buildTime: 15, size: { w: 1, h: 1 }, category: 'structure', description: '建筑基础，解锁上层建造' },
  hut: { id: 'hut', name: '木屋', icon: '🏠', cost: { wood: 20, plank: 5, rope: 2 }, buildTime: 60, size: { w: 2, h: 2 }, category: 'shelter', description: '庇护所，雨天可恢复体力，提供休息点' },
  campfire: { id: 'campfire', name: '篝火', icon: '🔥', cost: { wood: 8, stone: 3 }, buildTime: 10, size: { w: 1, h: 1 }, category: 'utility', description: '提供光源和热量，可烹饪食物' },
  storage: { id: 'storage', name: '储物箱', icon: '📦', cost: { wood: 15, plank: 3, rope: 1 }, buildTime: 25, size: { w: 1, h: 1 }, category: 'storage', description: '存储物资，额外50格容量' },
  wall: { id: 'wall', name: '木墙', icon: '🟫', cost: { wood: 10, plank: 2 }, buildTime: 20, size: { w: 1, h: 1 }, category: 'defense', description: '基础防御工事，阻挡怪物' },
  stone_wall: { id: 'stone_wall', name: '石墙', icon: '⬜', cost: { stone: 20, wood: 3 }, buildTime: 35, size: { w: 1, h: 1 }, category: 'defense', description: '坚固的石质防御墙' },
  watchtower: { id: 'watchtower', name: '瞭望塔', icon: '🗼', cost: { wood: 30, stone: 10, plank: 10, rope: 5 }, buildTime: 90, size: { w: 2, h: 2 }, category: 'defense', description: '扩大视野范围，提前发现怪物' },
  well: { id: 'well', name: '水井', icon: '⛲', cost: { stone: 25, wood: 5, rope: 3 }, buildTime: 45, size: { w: 1, h: 1 }, category: 'utility', description: '提供稳定的饮用水源' },
  drying_rack: { id: 'drying_rack', name: '晾晒架', icon: '🪢', cost: { wood: 10, rope: 4 }, buildTime: 20, size: { w: 1, h: 1 }, category: 'utility', description: '晾晒食物，延长保质期' }
};

window.RECIPE_DATA = [
  { id: 'rope', result: 'rope', count: 1, cost: { fiber: 3 }, name: '绳索' },
  { id: 'plank', result: 'plank', count: 1, cost: { wood: 2 }, name: '木板' },
  { id: 'cooked_meat', result: 'cooked_meat', count: 1, cost: { raw_meat: 1, wood: 1 }, name: '烤肉', needFire: true },
  { id: 'weapon_stone', result: 'weapon_stone', count: 1, cost: { wood: 2, stone: 3, fiber: 1 }, name: '石制武器' },
  { id: 'armor_leather', result: 'armor_leather', count: 1, cost: { fur: 4, rope: 2 }, name: '皮甲' },
  { id: 'bandage', result: 'bandage', count: 1, cost: { fiber: 5, vine: 2 }, name: '绷带' },
  { id: 'clean_water', result: 'clean_water', count: 1, cost: { vine: 1 }, name: '净水', needFire: true }
];

class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.miniCanvas = document.getElementById('minimap-canvas');
    this.miniCtx = this.miniCanvas.getContext('2d');
    
    this.player = null;
    this.mapData = null;
    this.worldState = null;
    this.resources = [];
    this.monsters = [];
    this.buildings = [];
    this.otherPlayers = {};
    
    this.camera = { x: 0, y: 0 };
    this.tileSize = TILE_SIZE;
    this.hoverTile = null;
    
    this.currentMonster = null;
    this.collectingResource = null;
    this.collectingStart = 0;
    this.collectingDuration = 1;
    
    this.autoMovePath = [];
    this.moveCooldown = 0;
    this.lastFrameTime = performance.now();
    
    this.setupNetworkHandlers();
    this.setupInputHandlers();
    this.resizeCanvas();
    this.renderLoop();
  }

  setupNetworkHandlers() {
    const net = window.network;
    
    net.on('connected', (msg) => {
      window.ui.addLog('🌊 欢迎来到海岛！开始你的生存之旅吧', 'success');
      this.initGameData(msg);
      window.ui.showGame();
    });
    
    net.on('game-data', (msg) => this.initGameData(msg));
    net.on('game-state', (msg) => this.initGameData(msg));
    
    net.on('player-update', (player) => {
      this.player = { ...this.player, ...player };
      this.inventory = player.inventory || this.inventory;
      this.updateCamera();
      window.ui.updatePlayerStats(this.player);
      window.ui.updateInventory(this.inventory, window.RECIPE_DATA, window.BUILDING_DATA);
      
      // 战斗状态检测
      if (this.player.inCombat && !this.currentMonster) {
        const m = this.monsters.find(m => m.id === this.player.combatTarget);
        if (m) {
          this.currentMonster = m;
          window.ui.showCombat(m, this.player);
        }
      }
      if (!this.player.inCombat && this.currentMonster) {
        this.currentMonster = null;
        window.ui.hideCombat();
      }
    });
    
    net.on('player-move', (msg) => {
      if (msg.playerId !== this.player?.id) {
        this.otherPlayers[msg.playerId] = {
          ...this.otherPlayers[msg.playerId],
          position: msg.position
        };
      }
    });
    
    net.on('player-join', (msg) => {
      if (msg.player && msg.player.id) {
        this.otherPlayers[msg.player.id] = msg.player;
        if (msg.player.id !== this.player?.id) {
          window.ui.addLog(`👋 ${msg.player.nickname || '玩家'} 加入了游戏`, 'info');
        }
      }
    });
    
    net.on('move-result', (msg) => {
      if (msg.success) {
        this.player = { ...this.player, ...msg.player };
        this.updateCamera();
      }
    });
    
    net.on('collect-result', (msg) => {
      if (msg.success) {
        this.collectingResource = msg.resource;
        this.collectingStart = performance.now();
        this.collectingDuration = msg.timeCost || 3;
        window.ui.showCollect(`${msg.resource?.name ? '采集' + msg.resource.name : '采集中'}...`, 0);
      } else {
        window.ui.addLog(`❌ ${msg.reason || '采集失败'}`, 'danger');
      }
    });
    
    net.on('world-events', (events) => this.handleWorldEvents(events));
    net.on('world-state', (ws) => {
      this.worldState = ws;
      window.ui.updateWorldState(ws);
    });
    net.on('resources', (r) => { this.resources = r || []; this.updateCollectProgress(); });
    net.on('monsters', (m) => {
      this.monsters = m || [];
      if (this.currentMonster) {
        const updated = this.monsters.find(x => x.id === this.currentMonster.id);
        if (updated) {
          this.currentMonster = updated;
          window.ui.updateCombatEnemy(updated);
          if (updated.hp <= 0) {
            this.currentMonster = null;
            window.ui.hideCombat();
          }
        } else {
          this.currentMonster = null;
          window.ui.hideCombat();
        }
      }
    });
    net.on('buildings', (b) => { this.buildings = b || []; });
    
    net.on('build-result', (msg) => {
      if (msg.success) {
        window.ui.addLog(`🏗️ ${msg.message || '建造开始'}`, 'success');
        window.ui.selectedBuilding = null;
        window.ui._selectBuilding && window.ui._selectBuilding('');
        window.ui.dom.buildHint.classList.remove('active');
        window.ui.dom.buildHint.textContent = '选择下方建筑，再点击地图放置位置';
      } else {
        window.ui.addLog(`❌ ${msg.reason || '建造失败'}`, 'danger');
      }
    });
    
    net.on('craft-result', (msg) => {
      if (msg.success) {
        window.ui.addLog(`⚒️ ${msg.message || '合成成功'}`, 'success');
      } else {
        window.ui.addLog(`❌ ${msg.reason || '合成失败'}`, 'warning');
      }
    });
    
    net.on('consume-result', (msg) => {
      if (msg.success) {
        window.ui.addLog(`🍽️ ${msg.message || '使用成功'}`, 'success');
      } else {
        window.ui.addLog(`❌ ${msg.reason || '使用失败'}`, 'warning');
      }
    });
    
    net.on('combat-result', (msg) => {
      if (msg.success) {
        window.ui.addCombatLog(msg.message || `造成 ${msg.damage || 0} 伤害`, msg.result === 'critical' ? 'crit' : (msg.result === 'evade' ? 'evade' : 'hit'));
        if (msg.drops) {
          msg.drops.forEach(d => {
            if (d.added > 0) window.ui.addCombatLog(`获得 ${d.name || d.itemId} ×${d.added}`, 'info');
          });
        }
        if (msg.monsterDead) {
          window.ui.addLog(`⚔️ 击败了 ${msg.monsterName}！`, 'success');
          this.currentMonster = null;
          window.ui.hideCombat();
        }
      } else {
        window.ui.addLog(`⚠️ ${msg.reason || '攻击失败'}`, 'warning');
      }
    });
    
    net.on('flee-result', (msg) => {
      window.ui.addCombatLog(msg.message, msg.success ? 'info' : 'danger');
      if (msg.success) {
        this.currentMonster = null;
        window.ui.hideCombat();
      }
    });
    
    net.on('save-result', (msg) => {
      if (msg.success) {
        window.ui.addLog(`💾 存档成功: ${msg.saveName || '自动存档'}`, 'success');
      }
    });
    net.on('load-result', (msg) => {
      if (msg.success) {
        window.ui.addLog(`📂 ${msg.message || '读档成功'}`, 'success');
      } else {
        window.ui.addLog(`❌ ${msg.reason || '读档失败'}`, 'danger');
      }
    });
    net.on('saves-list', (saves) => this.renderSavesList(saves));
    
    net.on('disconnect', () => {
      window.ui.addLog('⚠️ 与服务器断开连接，尝试重连中...', 'warning');
    });
  }

  initGameData(msg) {
    if (msg.player) {
      this.player = msg.player;
      const inv = msg.player.inventory;
      this.inventory = Array.isArray(inv) 
        ? inv 
        : (typeof inv === 'object' && inv
            ? Object.entries(inv).filter(([_,c]) => c>0).map(([id,c]) => ({itemId:id,count:c,...(window.ITEM_DATA[id]||{})}))
            : []);
      window.ui.updatePlayerStats(this.player);
      window.ui.updateInventory(this.inventory, window.RECIPE_DATA, window.BUILDING_DATA);
      this.updateCamera();
    }
    if (msg.map) this.mapData = msg.map;
    if (msg.worldState) {
      this.worldState = msg.worldState;
      window.ui.updateWorldState(this.worldState);
    }
    if (msg.buildings) this.buildings = msg.buildings;
    if (msg.monsters) this.monsters = msg.monsters;
    if (msg.resources) this.resources = msg.resources;
  }

  handleWorldEvents(events) {
    if (!Array.isArray(events)) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'monster-attack':
          if (ev.targetId === this.player?.id) {
            const cls = ev.result === 'critical' ? 'crit' : (ev.result === 'evade' ? 'evade' : 'hit');
            window.ui.addCombatLog(`${ev.monsterName} 攻击你${ev.result === 'evade' ? '，你闪避了！' : `，受到 ${ev.damage} 点伤害`}`, cls);
            if (ev.effect) window.ui.addCombatLog(`⚠️ 你陷入了 ${ev.effect} 状态`, 'danger');
          }
          break;
        case 'monster-killed':
          if (ev.playerId === this.player?.id) {
            window.ui.addLog(`🏆 击败 ${ev.monsterName}，获得经验 ${ev.exp}！`, 'success');
          }
          break;
        case 'player-death':
          if (ev.playerId === this.player?.id) {
            window.ui.addLog(`💀 你死亡了，在第 ${ev.day} 天……已在海滩重生`, 'danger');
          }
          break;
        case 'collect-complete':
          if (ev.playerId === this.player?.id) {
            this.collectingResource = null;
            window.ui.hideCollect();
            ev.drops.forEach(d => {
              window.ui.addLog(`🌿 获得 ${d.name || d.itemId} ×${d.added || d.count}`, 'success');
            });
          }
          break;
        case 'resource-respawn':
          break;
        case 'building-complete':
          if (ev.ownerId === this.player?.id) {
            window.ui.addLog(`✅ 建造完成: ${ev.building.name}`, 'success');
          }
          break;
        case 'new-day':
          window.ui.addLog(`🌅 第 ${ev.day} 天来临了！`, 'info');
          break;
        case 'weather-change':
          window.ui.addLog(`${ev.name === '暴风雨' ? '⛈️' : ev.name === '小雨' ? '🌧️' : ev.name === '大雾' ? '🌫️' : ev.name === '多云' ? '⛅' : '☀️'} 天气变为: ${ev.name}`, 'info');
          break;
        case 'effect-damage':
          if (ev.playerId === this.player?.id) {
            window.ui.addLog(`⚠️ ${ev.effect} 造成伤害: ${ev.amount.toFixed(1)}`, 'warning');
          }
          break;
      }
    }
  }

  updateCamera() {
    if (!this.player) return;
    const cx = this.player.position.x + 0.5;
    const cy = this.player.position.y + 0.5;
    this.camera.x = cx * this.tileSize - this.canvas.width / 2;
    this.camera.y = cy * this.tileSize - this.canvas.height / 2;
  }

  setupInputHandlers() {
    window.addEventListener('resize', () => this.resizeCanvas());
    
    this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
    this.canvas.addEventListener('mousemove', (e) => this.handleCanvasHover(e));
    
    document.addEventListener('keydown', (e) => {
      if (!this.player) return;
      if (window.ui.dom.modal.style.display === 'flex') return;
      if (window.ui.dom.helpModal.style.display === 'flex') return;
      
      const keyMap = {
        'w': 'up', 'W': 'up', 'ArrowUp': 'up',
        's': 'down', 'S': 'down', 'ArrowDown': 'down',
        'a': 'left', 'A': 'left', 'ArrowLeft': 'left',
        'd': 'right', 'D': 'right', 'ArrowRight': 'right'
      };
      
      if (keyMap[e.key]) {
        e.preventDefault();
        window.network.move(keyMap[e.key]);
      }
      if (e.key === ' ') {
        e.preventDefault();
        this.collectNearestResource();
      }
      if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key) - 1;
        if (this.inventory && this.inventory[idx]) {
          this.useItem(this.inventory[idx].itemId);
        }
      }
      if (e.key === 'Escape') {
        window.ui.selectedBuilding = null;
      }
    });
    
    // D-Pad buttons
    document.querySelectorAll('.dpad-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.dir === 'wait') return;
        window.network.move(btn.dataset.dir);
      });
    });
    
    document.getElementById('attack-btn')?.addEventListener('click', () => {
      if (this.currentMonster) window.network.attackMonster(this.currentMonster.id);
    });
    document.getElementById('flee-btn')?.addEventListener('click', () => window.network.flee());
    document.getElementById('collect-nearby')?.addEventListener('click', () => this.collectNearestResource());
    document.getElementById('use-building')?.addEventListener('click', () => this.useNearbyBuilding());
    
    document.getElementById('start-btn').addEventListener('click', () => this.startGame());
    document.getElementById('reconnect-btn').addEventListener('click', () => this.reconnectGame());
  }

  startGame() {
    const nickname = document.getElementById('nickname-input').value.trim() || '幸存者';
    const playerId = localStorage.getItem('island_player_id');
    let sessionId = localStorage.getItem('island_session_id');
    if (!sessionId) {
      sessionId = 'sess_' + Math.random().toString(36).slice(2);
      localStorage.setItem('island_session_id', sessionId);
    }
    
    window.network.connect()
      .then(() => {
        window.network.connectGame(playerId || null, sessionId, nickname);
      })
      .catch(err => {
        window.ui.addLog('连接服务器失败，请确认后端已启动', 'danger');
      });
  }

  reconnectGame() {
    const nickname = document.getElementById('nickname-input').value.trim() || '幸存者';
    const playerId = localStorage.getItem('island_player_id');
    const sessionId = localStorage.getItem('island_session_id');
    
    window.network.connect()
      .then(() => {
        window.network.connectGame(playerId, sessionId, nickname);
      })
      .catch(() => {});
  }

  resizeCanvas() {
    const container = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = container.clientWidth * dpr;
    this.canvas.height = container.clientHeight * dpr;
    this.canvas.style.width = container.clientWidth + 'px';
    this.canvas.style.height = container.clientHeight + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._size = { w: container.clientWidth, h: container.clientHeight };
    this.updateCamera();
  }

  handleCanvasClick(e) {
    if (!this.mapData || !this.player) return;
    
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const worldX = (x + this.camera.x) / this.tileSize;
    const worldY = (y + this.camera.y) / this.tileSize;
    const tileX = Math.floor(worldX);
    const tileY = Math.floor(worldY);
    
    // 建造模式
    if (window.ui.selectedBuilding) {
      const bType = window.ui.selectedBuilding;
      window.network.build(bType, { x: tileX, y: tileY });
      return;
    }
    
    // 点击怪物（战斗）
    const clickedMonster = this.findEntityAt(worldX, worldY, this.monsters, 0.6);
    if (clickedMonster) {
      const dist = this.distance(this.player.position, clickedMonster.position);
      if (dist <= 5) {
        if (!this.player.inCombat) {
          window.ui.addLog(`⚠️ 靠近 ${clickedMonster.name} 会触发战斗！`, 'warning');
        }
        window.network.attackMonster(clickedMonster.id);
        return;
      }
    }
    
    // 点击资源（采集）
    const clickedResource = this.findEntityAt(worldX, worldY, this.resources.filter(r => !r.depleted), 0.5);
    if (clickedResource) {
      const dist = this.distance(this.player.position, clickedResource.position);
      if (dist <= 2.5) {
        window.network.collect(clickedResource.id);
        return;
      } else {
        window.ui.addLog(`📍 距离 ${clickedResource.name} 太远，先移动过去`, 'info');
      }
    }
    
    // 点击建筑
    const clickedBuilding = this.findBuildingAt(tileX, tileY);
    if (clickedBuilding && clickedBuilding.state === 'complete') {
      const dist = this.distance(this.player.position, clickedBuilding.position);
      if (dist <= 2) {
        if (clickedBuilding.maxStorage > 0) {
          window.game = this;
          window.network.useStorage(clickedBuilding.id, 'list', []);
          this.openStorageModal(clickedBuilding);
        }
        return;
      }
    }
    
    // 普通移动：逐格点击
    this.tryStepTo(tileX, tileY);
  }

  handleCanvasHover(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const worldX = (x + this.camera.x) / this.tileSize;
    const worldY = (y + this.camera.y) / this.tileSize;
    this.hoverTile = { x: Math.floor(worldX), y: Math.floor(worldY) };
  }

  tryStepTo(tx, ty) {
    if (!this.player) return;
    const px = Math.round(this.player.position.x);
    const py = Math.round(this.player.position.y);
    const dx = tx - px;
    const dy = ty - py;
    
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      // 单步朝向目标方向走一格
      const stepX = dx === 0 ? 0 : (dx > 0 ? 1 : -1);
      const stepY = dy === 0 ? 0 : (dy > 0 ? 1 : -1);
      const dirMap = {
        '0,-1': 'up', '0,1': 'down', '-1,0': 'left', '1,0': 'right',
        '-1,-1': 'up-left', '1,-1': 'up-right', '-1,1': 'down-left', '1,1': 'down-right'
      };
      const dir = dirMap[`${stepX},${stepY}`];
      if (dir) { window.network.move(dir); return; }
    }
    
    if (dx === 0 && dy === 0) return;
    
    const dirMap = {
      '0,-1': 'up', '0,1': 'down', '-1,0': 'left', '1,0': 'right',
      '-1,-1': 'up-left', '1,-1': 'up-right', '-1,1': 'down-left', '1,1': 'down-right'
    };
    const dir = dirMap[`${dx},${dy}`];
    if (dir) window.network.move(dir);
  }

  collectNearestResource() {
    if (!this.player || !this.resources) return;
    let nearest = null;
    let minDist = 3;
    for (const r of this.resources) {
      if (r.depleted) continue;
      const d = this.distance(this.player.position, r.position);
      if (d < minDist) { minDist = d; nearest = r; }
    }
    if (nearest) {
      window.network.collect(nearest.id);
    } else {
      window.ui.addLog('附近没有可采集的资源', 'info');
    }
  }

  useNearbyBuilding() {
    if (!this.player || !this.buildings) return;
    for (const b of this.buildings) {
      if (b.state !== 'complete') continue;
      const d = this.distance(this.player.position, b.position);
      if (d <= 2) {
        if (b.maxStorage > 0) {
          window.network.useStorage(b.id, 'list', []);
          this.openStorageModal(b);
          return;
        }
        window.ui.addLog(`靠近 ${b.name}`, 'info');
        return;
      }
    }
    window.ui.addLog('附近没有可用的建筑', 'info');
  }

  findEntityAt(wx, wy, list, range) {
    for (const e of list) {
      const dx = (e.position.x + 0.5) - wx;
      const dy = (e.position.y + 0.5) - wy;
      if (Math.sqrt(dx * dx + dy * dy) <= range) return e;
    }
    return null;
  }

  findBuildingAt(tx, ty) {
    for (const b of this.buildings) {
      if (b.position.x === tx && b.position.y === ty) return b;
    }
    return null;
  }

  distance(a, b) {
    return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
  }

  useItem(itemId) {
    window.network.eat(itemId);
  }

  craftItem(recipeId) {
    window.network.craft(recipeId);
  }

  updateCollectProgress() {
    if (this.collectingResource) {
      const elapsed = (performance.now() - this.collectingStart) / 1000;
      const pct = Math.min(1, elapsed / this.collectingDuration);
      const res = this.resources.find(r => r.id === this.collectingResource.id);
      if (res && res.collectProgress) {
        window.ui.updateCollectProgress(res.collectProgress);
      } else {
        window.ui.updateCollectProgress(pct);
      }
    }
  }

  // ========== 渲染循环 ==========
  renderLoop() {
    const now = performance.now();
    const dt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    this.updateCollectProgress();
    this.render();
    this.renderMinimap();
    requestAnimationFrame(() => this.renderLoop());
  }

  render() {
    const ctx = this.ctx;
    const { w, h } = this._size;
    if (!w) return;
    
    // 背景
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, w, h);
    
    if (!this.mapData || !this.player) return;
    
    const startX = Math.max(0, Math.floor(this.camera.x / this.tileSize));
    const startY = Math.max(0, Math.floor(this.camera.y / this.tileSize));
    const endX = Math.min(this.mapData.width, Math.ceil((this.camera.x + w) / this.tileSize));
    const endY = Math.min(this.mapData.height, Math.ceil((this.camera.y + h) / this.tileSize));
    
    // 绘制地形
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const tile = this.mapData.tiles[y]?.[x];
        if (!tile) continue;
        
        const sx = x * this.tileSize - this.camera.x;
        const sy = y * this.tileSize - this.camera.y;
        const color = TILE_COLORS[tile.type] || '#333';
        
        ctx.fillStyle = color;
        ctx.fillRect(sx, sy, this.tileSize + 1, this.tileSize + 1);
        
        // 添加纹理
        this.drawTileTexture(ctx, tile.type, sx, sy);
        
        // 网格
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx, sy, this.tileSize, this.tileSize);
      }
    }
    
    // 悬停高亮
    if (this.hoverTile && window.ui.selectedBuilding) {
      const sx = this.hoverTile.x * this.tileSize - this.camera.x;
      const sy = this.hoverTile.y * this.tileSize - this.camera.y;
      ctx.fillStyle = 'rgba(64, 223, 128, 0.35)';
      ctx.fillRect(sx, sy, this.tileSize, this.tileSize);
      ctx.strokeStyle = '#43e97b';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, this.tileSize - 2, this.tileSize - 2);
    }
    
    // 绘制建筑
    for (const b of this.buildings) {
      const sx = b.position.x * this.tileSize - this.camera.x;
      const sy = b.position.y * this.tileSize - this.camera.y;
      const size = (b.size?.w || 1) * this.tileSize;
      
      if (sx + size < 0 || sx > w || sy + size < 0 || sy > h) continue;
      
      // 建筑地基
      if (b.state !== 'complete') {
        ctx.fillStyle = 'rgba(255, 167, 81, 0.2)';
        ctx.fillRect(sx + 2, sy + 2, size - 4, size - 4);
        ctx.strokeStyle = 'rgba(255, 167, 81, 0.7)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.strokeRect(sx + 2, sy + 2, size - 4, size - 4);
        ctx.setLineDash([]);
        
        // 建造进度
        const pct = b.buildProgress || 0;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(sx + 4, sy - 6, size - 8, 4);
        ctx.fillStyle = '#ffa751';
        ctx.fillRect(sx + 4, sy - 6, (size - 8) * pct, 4);
      }
      
      // 建筑图标
      ctx.font = `${Math.floor(size * 0.7)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const alpha = b.state === 'complete' ? 1 : 0.6;
      ctx.globalAlpha = alpha;
      ctx.fillText(b.icon, sx + size / 2, sy + size / 2);
      ctx.globalAlpha = 1;
      
      // 完成标记
      if (b.state === 'destroyed') {
        ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
        ctx.fillRect(sx, sy, size, size);
      }
    }
    
    // 绘制资源
    for (const r of this.resources) {
      if (r.depleted) continue;
      const sx = r.position.x * this.tileSize - this.camera.x + this.tileSize / 2;
      const sy = r.position.y * this.tileSize - this.camera.y + this.tileSize / 2;
      
      if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) continue;
      
      ctx.font = `${Math.floor(this.tileSize * 0.8)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.icon, sx, sy);
    }
    
    // 绘制怪物
    for (const m of this.monsters) {
      const sx = m.position.x * this.tileSize - this.camera.x + this.tileSize / 2;
      const sy = m.position.y * this.tileSize - this.camera.y + this.tileSize / 2;
      
      if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) continue;
      
      // 夜间隐藏（非活跃）
      if (m.state === 'hidden') continue;
      
      // 怪物血条
      if (m.hp < m.maxHp) {
        const bw = 28;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(sx - bw / 2, sy - this.tileSize * 0.55, bw, 5);
        ctx.fillStyle = '#ff4e50';
        ctx.fillRect(sx - bw / 2, sy - this.tileSize * 0.55, bw * (m.hp / m.maxHp), 5);
      }
      
      // 怪物图标（带抖动）
      const wobble = Math.sin(performance.now() / 200 + m.position.x) * 1.5;
      ctx.font = `${Math.floor(this.tileSize * 0.85)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.icon, sx, sy + wobble);
      
      // 战斗状态：红色光晕
      if (this.currentMonster?.id === m.id) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 80, 80, 0.8)';
        ctx.lineWidth = 3;
        ctx.arc(sx, sy, this.tileSize * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    
    // 绘制其他玩家
    for (const pid in this.otherPlayers) {
      const p = this.otherPlayers[pid];
      const sx = p.position.x * this.tileSize - this.camera.x + this.tileSize / 2;
      const sy = p.position.y * this.tileSize - this.camera.y + this.tileSize / 2;
      
      ctx.font = `${this.tileSize * 0.7}px serif`;
      ctx.textAlign = 'center';
      ctx.fillText('🧑', sx, sy);
      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#ffd700';
      ctx.fillText(p.nickname || '玩家', sx, sy - this.tileSize * 0.6);
    }
    
    // 绘制玩家
    const psx = this.player.position.x * this.tileSize - this.camera.x + this.tileSize / 2;
    const psy = this.player.position.y * this.tileSize - this.camera.y + this.tileSize / 2;
    
    // 玩家阴影
    ctx.beginPath();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.ellipse(psx, psy + this.tileSize * 0.35, this.tileSize * 0.35, this.tileSize * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // 玩家图标
    const bounce = Math.abs(Math.sin(performance.now() / 250)) * 3;
    ctx.font = `${this.tileSize * 0.85}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🧔', psx, psy - bounce);
    
    // 玩家名字
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#5cd6c0';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(this.player.nickname || '玩家', psx, psy - this.tileSize * 0.65);
    ctx.fillText(this.player.nickname || '玩家', psx, psy - this.tileSize * 0.65);
    
    // 视野光圈（夜晚）
    if (this.worldState && !this.worldState.isDay) {
      const nightAlpha = Math.min(0.7, this.getNightAlpha());
      if (nightAlpha > 0) {
        const grad = ctx.createRadialGradient(psx, psy, this.tileSize * 1.5, psx, psy, this.tileSize * 10);
        grad.addColorStop(0, `rgba(0, 10, 30, 0)`);
        grad.addColorStop(1, `rgba(0, 10, 30, ${nightAlpha})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
    }
    
    // 天气效果
    this.drawWeather(ctx, w, h);
  }

  drawTileTexture(ctx, type, sx, sy) {
    const ts = this.tileSize;
    ctx.globalAlpha = 0.08;
    
    if (type === 'grass' || type === 'forest') {
      ctx.fillStyle = '#000';
      for (let i = 0; i < 4; i++) {
        const rx = sx + ((i * 7 + sx * 3) % ts);
        const ry = sy + ((i * 11 + sy * 5) % ts);
        ctx.fillRect(rx, ry, 2, 2);
      }
    } else if (type === 'sand' || type === 'beach') {
      ctx.fillStyle = '#000';
      for (let i = 0; i < 3; i++) {
        const rx = sx + ((i * 13 + sx) % ts);
        const ry = sy + ((i * 17 + sy) % ts);
        ctx.fillRect(rx, ry, 1, 1);
      }
    } else if (type === 'shallow_water' || type === 'deep_water') {
      ctx.fillStyle = '#fff';
      const wave = Math.sin((performance.now() / 800) + sx * 0.1 + sy * 0.08) * 3;
      ctx.fillRect(sx + 5 + wave, sy + 10, 10, 1);
      ctx.fillRect(sx + 18 - wave, sy + 20, 8, 1);
    } else if (type === 'rock' || type === 'mountain') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(sx + 8, sy + 8, 2, 2);
      ctx.fillRect(sx + 22, sy + 18, 2, 2);
    }
    
    ctx.globalAlpha = 1;
  }

  drawWeather(ctx, w, h) {
    if (!this.worldState) return;
    const wtype = this.worldState.weather;
    
    if (wtype === 'rain' || wtype === 'storm') {
      const intensity = wtype === 'storm' ? 2 : 1;
      ctx.strokeStyle = `rgba(120, 160, 220, ${0.35 * intensity})`;
      ctx.lineWidth = 1;
      const t = performance.now();
      for (let i = 0; i < 80 * intensity; i++) {
        const x = ((i * 97 + t * 0.2) % (w + 100)) - 50;
        const y = ((i * 53 + t * (1.2 + intensity * 0.3)) % (h + 60)) - 30;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4 * intensity, y + 16 * intensity);
        ctx.stroke();
      }
    } else if (wtype === 'fog') {
      ctx.fillStyle = 'rgba(200, 210, 230, 0.25)';
      ctx.fillRect(0, 0, w, h);
    }
  }

  getNightAlpha() {
    if (!this.worldState) return 0;
    const t = this.worldState.timeOfDay;
    // 0:00深夜 - 0.25日出 - 0.5中午 - 0.75日落 - 1深夜
    if (t >= 0.28 && t <= 0.72) return 0;
    if (t < 0.2 || t > 0.8) return 0.65;
    if (t < 0.28) return 0.65 * (0.28 - t) / 0.08;
    return 0.65 * (t - 0.72) / 0.08;
  }

  renderMinimap() {
    const ctx = this.miniCtx;
    const W = 120, H = 120;
    if (!this.mapData) return;
    
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, W, H);
    
    const sx = W / this.mapData.width;
    const sy = H / this.mapData.height;
    
    for (let y = 0; y < this.mapData.height; y++) {
      for (let x = 0; x < this.mapData.width; x++) {
        const tile = this.mapData.tiles[y]?.[x];
        ctx.fillStyle = TILE_COLORS[tile?.type] || '#333';
        ctx.fillRect(x * sx, y * sy, sx + 0.5, sy + 0.5);
      }
    }
    
    // 建筑
    ctx.fillStyle = '#ffa751';
    for (const b of this.buildings) {
      ctx.fillRect(b.position.x * sx, b.position.y * sy, Math.max(2, sx), Math.max(2, sy));
    }
    
    // 怪物
    ctx.fillStyle = '#ff4e50';
    for (const m of this.monsters) {
      if (m.state !== 'hidden') {
        ctx.fillRect(m.position.x * sx - 1, m.position.y * sy - 1, 3, 3);
      }
    }
    
    // 玩家
    if (this.player) {
      ctx.fillStyle = '#5cd6c0';
      ctx.beginPath();
      ctx.arc(this.player.position.x * sx, this.player.position.y * sy, 3, 0, Math.PI * 2);
      ctx.fill();
      
      // 视野范围
      ctx.strokeStyle = 'rgba(92, 214, 192, 0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        this.player.position.x * sx - 12,
        this.player.position.y * sy - 12,
        24, 24
      );
    }
    
    // 边框
    ctx.strokeStyle = 'rgba(100, 180, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, W, H);
  }

  // ========== 存档系统 ==========
  showSaveModal() {
    window.ui.openModal('💾 保存游戏', `
      <input type="text" id="save-name-input" class="new-save-input" placeholder="输入存档名称..." value="存档 - 第${this.worldState?.dayCount || 1}天">
      <button class="create-save-btn" id="create-save-btn">➕ 创建新存档</button>
      <h3 style="font-size:14px;color:#8ec5e8;margin-bottom:10px">已有存档</h3>
      <div id="saves-list-container"><div style="color:#6c89a8;text-align:center;padding:20px">加载中...</div></div>
    `);
    setTimeout(() => {
      document.getElementById('create-save-btn')?.addEventListener('click', () => {
        const name = document.getElementById('save-name-input').value.trim();
        window.network.save(name);
        setTimeout(() => window.network.listSaves(this.player?.id), 300);
      });
      window.network.listSaves(this.player?.id);
    }, 50);
  }

  showLoadModal() {
    window.ui.openModal('📂 读取存档', `
      <h3 style="font-size:14px;color:#8ec5e8;margin-bottom:14px">选择存档恢复</h3>
      <div id="saves-list-container"><div style="color:#6c89a8;text-align:center;padding:20px">加载中...</div></div>
    `);
    setTimeout(() => window.network.listSaves(this.player?.id), 50);
  }

  renderSavesList(saves) {
    const container = document.getElementById('saves-list-container');
    if (!container) return;
    if (!saves || saves.length === 0) {
      container.innerHTML = '<div style="color:#6c89a8;text-align:center;padding:20px">暂无存档</div>';
      return;
    }
    container.innerHTML = saves.map(s => {
      const date = new Date(s.timestamp);
      const dateStr = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      const isSaveModal = document.getElementById('modal-title')?.textContent.includes('保存');
      return `
        <div class="save-item">
          <div class="save-info">
            <div class="save-name">${s.saveName}</div>
            <div class="save-meta">第${s.dayCount}天 · ${dateStr}</div>
          </div>
          ${!isSaveModal ? `<button class="save-btn load" data-saveid="${s.saveId}">加载</button>` : ''}
        </div>
      `;
    }).join('');
    
    if (!isSaveModalForSave()) {
      container.querySelectorAll('.save-btn.load').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const sid = btn.dataset.saveid;
          window.network.load(sid);
          setTimeout(() => window.ui.closeModal(), 300);
        });
      });
    }
  }

  // ========== 储物箱 ==========
  openStorageModal(building) {
    const storageListHandler = (msg) => {
      if (msg.action === 'list') return;
      if (msg.storage) {
        const invMap = {};
        (this.inventory || []).forEach(i => invMap[i.itemId] = i.count);
        
        const renderItems = (items, action, clsBtn, btnLabel) => {
          if (!items || items.length === 0) return '<div style="color:#6c89a8;padding:14px;text-align:center">空</div>';
          return items.map(it => `
            <div style="padding:10px 12px;background:rgba(0,0,0,0.25);border-radius:8px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center">
              <div>
                <span style="font-size:18px">${it.icon || '📦'}</span>
                <b style="margin-left:6px">${it.name}</b>
                <span style="color:#ffa751;margin-left:8px">×${it.count}</span>
              </div>
              <button class="save-btn ${clsBtn}" data-itemid="${it.itemId}" data-count="${Math.min(it.count, 10)}">${btnLabel}</button>
            </div>
          `).join('');
        };
        
        const storageItems = msg.storage;
        const playerItems = (this.inventory || []).filter(i => i.count > 0);
        
        window.ui.openModal(`📦 ${building.name}（${msg.used || 0}/${msg.max || 0}）`, `
          <h3 style="font-size:14px;color:#8ec5e8;margin:4px 0 10px">存入物品</h3>
          <div id="deposit-area" style="max-height:180px;overflow-y:auto;margin-bottom:16px">
            ${renderItems(playerItems, 'deposit', 'load', '存入×10')}
          </div>
          <h3 style="font-size:14px;color:#8ec5e8;margin:4px 0 10px">取出物品</h3>
          <div id="withdraw-area" style="max-height:180px;overflow-y:auto">
            ${renderItems(storageItems, 'withdraw', 'load', '取出×10')}
          </div>
        `);
        
        setTimeout(() => {
          document.querySelectorAll('#deposit-area .save-btn').forEach(btn => {
            btn.addEventListener('click', () => {
              const items = [{ itemId: btn.dataset.itemid, count: parseInt(btn.dataset.count) }];
              window.network.useStorage(building.id, 'deposit', items);
              setTimeout(() => window.network.useStorage(building.id, 'list', []), 200);
            });
          });
          document.querySelectorAll('#withdraw-area .save-btn').forEach(btn => {
            btn.addEventListener('click', () => {
              const items = [{ itemId: btn.dataset.itemid, count: parseInt(btn.dataset.count) }];
              window.network.useStorage(building.id, 'withdraw', items);
              setTimeout(() => window.network.useStorage(building.id, 'list', []), 200);
            });
          });
          window.network.off('storage-result', storageListHandler);
        }, 50);
      }
    };
    window.network.on('storage-result', storageListHandler);
  }
}

function isSaveModalForSave() {
  return document.getElementById('modal-title')?.textContent.includes('保存');
}

// 保存玩家ID
window.network.on('connected', (msg) => {
  if (msg.player?.id) {
    localStorage.setItem('island_player_id', msg.player.id);
    document.getElementById('reconnect-btn').style.display = 'block';
    document.getElementById('session-display').textContent = 
      `对局ID: ${msg.player.sessionId?.slice(-8) || '新对局'} · 玩家: ${msg.player.nickname}`;
  }
});

window.addEventListener('load', () => {
  window.game = new Game();
  const stored = localStorage.getItem('island_player_id');
  if (stored) {
    document.getElementById('reconnect-btn').style.display = 'block';
    document.getElementById('session-display').textContent = '检测到上次对局记录';
  }
});
