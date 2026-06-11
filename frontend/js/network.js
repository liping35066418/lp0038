// 网络通信模块
const BACKEND_URL = 'ws://localhost:9678/ws';

class NetworkManager {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.reconnectAttempts = 0;
    this.maxReconnect = 10;
    this.reconnectDelay = 2000;
    this.listeners = {};
    this.online = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(BACKEND_URL);
        
        this.ws.onopen = () => {
          console.log('✅ WebSocket 连接成功');
          this.connected = true;
          this.online = true;
          this.reconnectAttempts = 0;
          resolve();
        };

        this.ws.onclose = () => {
          console.log('⚠️ WebSocket 连接断开');
          this.connected = false;
          this.online = false;
          this._emit('disconnect');
          this._tryReconnect();
        };

        this.ws.onerror = (err) => {
          console.error('❌ WebSocket 错误:', err);
          reject(err);
        };

        this.ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            this._handleMessage(msg);
          } catch (e) {
            console.error('消息解析错误:', e, event.data);
          }
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  _tryReconnect() {
    if (this.reconnectAttempts >= this.maxReconnect) {
      console.error('重连次数过多，停止重连');
      this._emit('connection-failed');
      return;
    }
    this.reconnectAttempts++;
    console.log(`尝试重连 (${this.reconnectAttempts}/${this.maxReconnect})...`);
    setTimeout(() => {
      this.connect().catch(() => {});
    }, this.reconnectDelay * this.reconnectAttempts);
  }

  _handleMessage(msg) {
    this._emit(msg.type, msg);
    
    switch (msg.type) {
      case 'connected':
        this._emit('game-data', msg);
        break;
      case 'game-state':
        this._emit('game-state', msg);
        break;
      case 'player-update':
        this._emit('player-update', msg.player);
        break;
      case 'player-move':
        this._emit('player-move', msg);
        break;
      case 'move-result':
        this._emit('move-result', msg);
        break;
      case 'collect-result':
        this._emit('collect-result', msg);
        break;
      case 'build-result':
        this._emit('build-result', msg);
        break;
      case 'craft-result':
        this._emit('craft-result', msg);
        break;
      case 'consume-result':
        this._emit('consume-result', msg);
        break;
      case 'combat-result':
        this._emit('combat-result', msg);
        break;
      case 'flee-result':
        this._emit('flee-result', msg);
        break;
      case 'storage-result':
        this._emit('storage-result', msg);
        break;
      case 'world-events':
        this._emit('world-events', msg.events);
        if (msg.worldState) this._emit('world-state', msg.worldState);
        break;
      case 'resource-updated':
        this._emit('resources', msg.resources);
        break;
      case 'monster-updated':
        this._emit('monsters', msg.monsters);
        break;
      case 'building-updated':
        this._emit('buildings', msg.buildings);
        break;
      case 'world-state':
        this._emit('world-state', msg.worldState);
        break;
      case 'player-join':
        this._emit('player-join', msg.player);
        break;
      case 'save-result':
        this._emit('save-result', msg);
        break;
      case 'load-result':
        this._emit('load-result', msg);
        break;
      case 'saves-list':
        this._emit('saves-list', msg.saves);
        break;
      default:
        break;
    }
  }

  send(type, data = {}) {
    if (!this.connected || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('WebSocket 未连接，无法发送:', type);
      return false;
    }
    const msg = JSON.stringify({ type, ...data });
    this.ws.send(msg);
    return true;
  }

  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  off(event, callback) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
  }

  _emit(event, data) {
    if (!this.listeners[event]) return;
    for (const cb of this.listeners[event]) {
      try { cb(data); } catch (e) { console.error(`事件处理器错误 [${event}]:`, e); }
    }
  }

  connectGame(playerId, sessionId, nickname) {
    this.send('connect', { playerId, sessionId, nickname });
  }

  move(direction) {
    this.send('move', { direction });
  }

  collect(resourceId) {
    this.send('collect', { resourceId });
  }

  build(buildingType, position) {
    this.send('build', { buildingType, position });
  }

  craft(recipeId) {
    this.send('craft', { recipeId });
  }

  eat(itemId) {
    this.send('eat', { itemId });
  }

  attackMonster(monsterId) {
    this.send('attack-monster', { monsterId });
  }

  flee() {
    this.send('flee', {});
  }

  useStorage(buildingId, action, items) {
    this.send('use-storage', { buildingId, action, items });
  }

  save(saveName) {
    this.send('save', { saveName });
  }

  load(saveId) {
    this.send('load', { saveId });
  }

  listSaves(playerId) {
    this.send('list-saves', { playerId });
  }

  getState() {
    this.send('get-state', {});
  }
}

window.network = new NetworkManager();
