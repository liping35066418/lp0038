// 海岛生存游戏 - 后端核心服务器
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');
const GameManager = require('./game/GameManager');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server, path: '/ws' });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'data')));

const gameManager = new GameManager();

function broadcast(message) {
  const data = JSON.stringify(message);
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

function sendTo(client, message) {
  if (client.readyState === WebSocket.OPEN) {
    client.send(JSON.stringify(message));
  }
}

wss.on('connection', (ws, req) => {
  console.log('新玩家连接');

  ws.on('message', async (data) => {
    try {
      const msg = JSON.parse(data);
      handleClientMessage(ws, msg);
    } catch (e) {
      console.error('消息解析错误:', e);
    }
  });

  ws.on('close', () => {
    if (ws.playerId) {
      console.log(`玩家 ${ws.playerId} 断开连接`);
      gameManager.savePlayer(ws.playerId);
    }
  });

  ws.on('error', (err) => {
    console.error('WebSocket错误:', err);
  });
});

function handleClientMessage(ws, msg) {
  switch (msg.type) {
    case 'connect': {
      const player = gameManager.getOrCreatePlayer(msg.playerId, msg.sessionId, msg.nickname);
      ws.playerId = player.id;
      sendTo(ws, {
        type: 'connected',
        player,
        map: gameManager.getMapData(),
        worldState: gameManager.getWorldState(),
        buildings: gameManager.getBuildings(),
        monsters: gameManager.getMonstersData(),
        resources: gameManager.getResourcesData()
      });
      broadcast({ type: 'player-join', player: player.getPublicData() });
      break;
    }
    case 'move': {
      if (!ws.playerId) return;
      const result = gameManager.movePlayer(ws.playerId, msg.direction);
      if (result.success) {
        sendTo(ws, { type: 'move-result', success: true, player: result.player });
        broadcast({ type: 'player-move', playerId: ws.playerId, position: result.player.position, tile: result.player.currentTile });
      } else {
        sendTo(ws, { type: 'move-result', success: false, reason: result.reason });
      }
      break;
    }
    case 'collect': {
      if (!ws.playerId) return;
      const result = gameManager.collectResource(ws.playerId, msg.resourceId);
      sendTo(ws, { type: 'collect-result', ...result });
      if (result.success) {
        broadcast({ type: 'resource-updated', resources: gameManager.getResourcesData() });
      }
      break;
    }
    case 'build': {
      if (!ws.playerId) return;
      const result = gameManager.startBuilding(ws.playerId, msg.buildingType, msg.position);
      sendTo(ws, { type: 'build-result', ...result });
      if (result.success) {
        broadcast({ type: 'building-updated', buildings: gameManager.getBuildings() });
      }
      break;
    }
    case 'craft': {
      if (!ws.playerId) return;
      const result = gameManager.craftItem(ws.playerId, msg.recipeId);
      sendTo(ws, { type: 'craft-result', ...result });
      break;
    }
    case 'eat': {
      if (!ws.playerId) return;
      const result = gameManager.consumeItem(ws.playerId, msg.itemId);
      sendTo(ws, { type: 'consume-result', ...result });
      break;
    }
    case 'attack-monster': {
      if (!ws.playerId) return;
      const result = gameManager.attackMonster(ws.playerId, msg.monsterId);
      sendTo(ws, { type: 'combat-result', ...result });
      if (result.success) {
        broadcast({ type: 'monster-updated', monsters: gameManager.getMonstersData() });
      }
      break;
    }
    case 'flee': {
      if (!ws.playerId) return;
      const result = gameManager.fleeCombat(ws.playerId);
      sendTo(ws, { type: 'flee-result', ...result });
      break;
    }
    case 'use-storage': {
      if (!ws.playerId) return;
      const result = gameManager.useStorage(ws.playerId, msg.buildingId, msg.action, msg.items);
      sendTo(ws, { type: 'storage-result', ...result });
      break;
    }
    case 'save': {
      if (!ws.playerId) return;
      const saveId = gameManager.savePlayer(ws.playerId, msg.saveName);
      sendTo(ws, { type: 'save-result', success: true, saveId, saveName: msg.saveName, timestamp: Date.now() });
      break;
    }
    case 'load': {
      if (!ws.playerId) return;
      const result = gameManager.loadPlayer(ws.playerId, msg.saveId);
      sendTo(ws, { type: 'load-result', ...result });
      if (result.success) {
        sendTo(ws, {
          type: 'game-state',
          player: result.player,
          map: gameManager.getMapData(),
          worldState: gameManager.getWorldState(),
          buildings: gameManager.getBuildings(),
          monsters: gameManager.getMonstersData(),
          resources: gameManager.getResourcesData()
        });
      }
      break;
    }
    case 'list-saves': {
      const saves = gameManager.listSaves(msg.playerId);
      sendTo(ws, { type: 'saves-list', saves });
      break;
    }
    case 'get-state': {
      if (!ws.playerId) return;
      const player = gameManager.getPlayer(ws.playerId);
      if (player) {
        sendTo(ws, {
          type: 'game-state',
          player: player.getFullData(),
          map: gameManager.getMapData(),
          worldState: gameManager.getWorldState(),
          buildings: gameManager.getBuildings(),
          monsters: gameManager.getMonstersData(),
          resources: gameManager.getResourcesData()
        });
      }
      break;
    }
    default:
      console.log('未知消息类型:', msg.type);
  }
}

setInterval(() => {
  const events = gameManager.tick();
  if (events.length > 0) {
    broadcast({ type: 'world-events', events, worldState: gameManager.getWorldState() });
  }
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN && client.playerId) {
      const player = gameManager.getPlayer(client.playerId);
      if (player) {
        sendTo(client, { type: 'player-update', player: player.getFullData() });
      }
    }
  });
}, 1000);

setInterval(() => {
  broadcast({ type: 'resource-updated', resources: gameManager.getResourcesData() });
  broadcast({ type: 'monster-updated', monsters: gameManager.getMonstersData() });
  broadcast({ type: 'building-updated', buildings: gameManager.getBuildings() });
}, 5000);

const PORT = 9678;
server.listen(PORT, () => {
  console.log(`海岛生存后端服务启动: http://localhost:${PORT}`);
  console.log(`WebSocket服务: ws://localhost:${PORT}/ws`);
  gameManager.start();
});
