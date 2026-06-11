// UI管理模块
class UIManager {
  constructor() {
    this.dom = {};
    this.selectedBuilding = null;
    this.initDOM();
  }

  initDOM() {
    this.dom = {
      loginScreen: document.getElementById('login-screen'),
      gameScreen: document.getElementById('game-screen'),
      nicknameInput: document.getElementById('nickname-input'),
      startBtn: document.getElementById('start-btn'),
      reconnectBtn: document.getElementById('reconnect-btn'),
      
      topBar: {
        weather: document.getElementById('weather-display'),
        time: document.getElementById('time-display'),
        day: document.getElementById('day-display'),
        playerName: document.getElementById('player-name'),
        score: document.getElementById('score-display'),
        saveBtn: document.getElementById('save-btn'),
        loadBtn: document.getElementById('load-btn'),
        helpBtn: document.getElementById('help-btn')
      },
      
      stats: {
        healthBar: document.getElementById('health-bar'),
        healthText: document.getElementById('health-text'),
        hungerBar: document.getElementById('hunger-bar'),
        hungerText: document.getElementById('hunger-text'),
        thirstBar: document.getElementById('thirst-bar'),
        thirstText: document.getElementById('thirst-text'),
        staminaBar: document.getElementById('stamina-bar'),
        staminaText: document.getElementById('stamina-text'),
        effects: document.getElementById('status-effects')
      },
      
      inventoryGrid: document.getElementById('inventory-grid'),
      inventoryCount: document.getElementById('inventory-count'),
      recipeList: document.getElementById('recipe-list'),
      buildingList: document.getElementById('building-list'),
      buildHint: document.getElementById('build-hint'),
      
      combatOverlay: document.getElementById('combat-overlay'),
      enemyInfo: document.getElementById('enemy-info'),
      attackBtn: document.getElementById('attack-btn'),
      fleeBtn: document.getElementById('flee-btn'),
      combatLog: document.getElementById('combat-log'),
      
      collectOverlay: document.getElementById('collect-progress'),
      collectBar: document.getElementById('collect-bar'),
      collectText: document.getElementById('collect-text'),
      
      eventLog: document.getElementById('event-log'),
      minimap: document.getElementById('minimap-canvas'),
      
      modal: document.getElementById('modal'),
      modalTitle: document.getElementById('modal-title'),
      modalBody: document.getElementById('modal-body'),
      modalClose: document.getElementById('modal-close'),
      helpModal: document.getElementById('help-modal'),
      helpClose: document.getElementById('help-close')
    };

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this._switchTab(btn.dataset.tab));
    });

    this.dom.modalClose.addEventListener('click', () => this.closeModal());
    this.dom.helpClose.addEventListener('click', () => this.dom.helpModal.style.display = 'none');
    this.dom.topBar.helpBtn.addEventListener('click', () => this.dom.helpModal.style.display = 'flex');

    this.dom.topBar.saveBtn.addEventListener('click', () => window.game?.showSaveModal());
    this.dom.topBar.loadBtn.addEventListener('click', () => window.game?.showLoadModal());
  }

  showGame() {
    this.dom.loginScreen.classList.remove('active');
    this.dom.gameScreen.classList.add('active');
  }

  showLogin() {
    this.dom.loginScreen.classList.add('active');
    this.dom.gameScreen.classList.remove('active');
  }

  _switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === `tab-${tab}`));
  }

  updateWorldState(world) {
    if (!world) return;
    this.dom.topBar.weather.textContent = `${world.weatherIcon || '☀️'} ${world.weatherName || '晴天'}`;
    this.dom.topBar.time.textContent = `🕐 ${world.timeLabel || '12:00'}`;
    this.dom.topBar.day.textContent = `第 ${world.dayCount || 1} 天`;
  }

  updatePlayerStats(player) {
    if (!player) return;
    const s = player.stats;
    this._updateBar(this.dom.stats.healthBar, this.dom.stats.healthText, s.health, 100);
    this._updateBar(this.dom.stats.hungerBar, this.dom.stats.hungerText, s.hunger, 100);
    this._updateBar(this.dom.stats.thirstBar, this.dom.stats.thirstText, s.thirst, 100);
    this._updateBar(this.dom.stats.staminaBar, this.dom.stats.staminaText, s.stamina, 100);
    
    this.dom.topBar.playerName.textContent = player.nickname || '幸存者';
    this.dom.topBar.score.textContent = `分数: ${player.score || 0} | 击杀: ${player.killCount || 0} | ${Math.floor(player.survivedSeconds || 0)}秒`;
    
    // 更新状态效果
    this.dom.stats.effects.innerHTML = '';
    (player.statusEffects || []).forEach(e => {
      const chip = document.createElement('span');
      chip.className = 'status-chip';
      chip.textContent = `${e.name || e.id} ${Math.ceil(e.duration)}s`;
      this.dom.stats.effects.appendChild(chip);
    });
  }

  _updateBar(bar, text, val, max) {
    const pct = Math.max(0, Math.min(100, (val / max) * 100));
    bar.style.width = pct + '%';
    text.textContent = `${Math.round(val)}/${max}`;
  }

  _normalizeInventory(inv) {
    if (!inv) return [];
    if (Array.isArray(inv)) return inv.filter(i => i && i.count > 0);
    if (typeof inv === 'object') {
      const result = [];
      const ITEM_MAP = window.ITEM_DATA || {};
      for (const [itemId, count] of Object.entries(inv)) {
        if (count > 0) {
          result.push({ itemId, count, ...(ITEM_MAP[itemId] || { name: itemId, icon: '📦' }) });
        }
      }
      return result;
    }
    return [];
  }

  updateInventory(inventory, recipes, buildings) {
    // 更新背包
    this.dom.inventoryGrid.innerHTML = '';
    const inv = this._normalizeInventory(inventory);
    const total = inv.reduce((a, b) => a + b.count, 0);
    this.dom.inventoryCount.textContent = `${total} / 2970`;
    
    for (let i = 0; i < 30; i++) {
      const slot = document.createElement('div');
      slot.className = 'item-slot' + (i >= inv.length ? ' empty' : '');
      
      if (i < inv.length) {
        const item = inv[i];
        slot.textContent = item.icon || '📦';
        slot.title = `${item.name}${item.description ? '\n' + item.description : ''}\n点击使用`;
        slot.addEventListener('click', () => window.game?.useItem(item.itemId));
        if (item.count > 1) {
          const count = document.createElement('span');
          count.className = 'item-count';
          count.textContent = item.count;
          slot.appendChild(count);
        }
      }
      this.dom.inventoryGrid.appendChild(slot);
    }
    
    // 更新制作列表
    this.updateRecipes(recipes, inventory);
    // 更新建造列表
    this.updateBuildings(buildings, inventory);
  }

  updateRecipes(recipes, inventory) {
    this.dom.recipeList.innerHTML = '';
    const invMap = {};
    this._normalizeInventory(inventory).forEach(i => invMap[i.itemId] = i.count);
    
    (recipes || []).forEach(recipe => {
      const enough = Object.entries(recipe.cost).every(([id, count]) => (invMap[id] || 0) >= count);
      const div = document.createElement('div');
      div.className = 'recipe-item' + (enough ? '' : ' disabled');
      div.innerHTML = `
        <div class="item-header">
          <span class="item-icon">${window.ITEM_DATA?.[recipe.result]?.icon || '🔨'}</span>
          <span class="item-name">${recipe.name} ×${recipe.count}</span>
          <span class="item-build-time">⚙️ 合成</span>
        </div>
        <div class="item-cost">
          ${Object.entries(recipe.cost).map(([id, count]) => {
            const have = invMap[id] || 0;
            const cls = have >= count ? 'enough' : 'lack';
            const ic = window.ITEM_DATA?.[id]?.icon || '❓';
            return `<span class="cost-tag ${cls}">${ic} ${have}/${count}</span>`;
          }).join('')}
        </div>
        ${recipe.needFire ? '<div class="item-desc">🔥 需要靠近篝火</div>' : ''}
      `;
      if (enough) {
        div.addEventListener('click', () => window.game?.craftItem(recipe.id));
      }
      this.dom.recipeList.appendChild(div);
    });
  }

  updateBuildings(buildings, inventory) {
    this.dom.buildingList.innerHTML = '';
    const invMap = {};
    this._normalizeInventory(inventory).forEach(i => invMap[i.itemId] = i.count);
    
    const categories = {
      structure: '🧱 基础',
      shelter: '🏠 住所',
      utility: '⚙️ 设施',
      storage: '📦 存储',
      defense: '🛡️ 防御'
    };
    
    const grouped = {};
    Object.values(buildings || {}).forEach(b => {
      const cat = b.category || 'structure';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(b);
    });
    
    for (const [cat, list] of Object.entries(grouped)) {
      const header = document.createElement('div');
      header.style.cssText = 'padding:8px 4px;color:#8ec5e8;font-weight:600;font-size:13px;margin-top:8px;';
      header.textContent = categories[cat] || cat;
      this.dom.buildingList.appendChild(header);
      
      list.forEach(b => {
        const enough = Object.entries(b.cost).every(([id, count]) => (invMap[id] || 0) >= count);
        const div = document.createElement('div');
        div.className = 'building-item' + (enough ? '' : ' disabled') + (this.selectedBuilding === b.id ? ' selected' : '');
        div.innerHTML = `
          <div class="item-header">
            <span class="item-icon">${b.icon}</span>
            <span class="item-name">${b.name}</span>
            <span class="item-build-time">⏱️ ${b.buildTime}s</span>
          </div>
          <div class="item-cost">
            ${Object.entries(b.cost).map(([id, count]) => {
              const have = invMap[id] || 0;
              const cls = have >= count ? 'enough' : 'lack';
              const ic = window.ITEM_DATA?.[id]?.icon || '❓';
              return `<span class="cost-tag ${cls}">${ic} ${have}/${count}</span>`;
            }).join('')}
          </div>
          <div class="item-desc">${b.description || ''}</div>
        `;
        if (enough) {
          div.addEventListener('click', () => this._selectBuilding(b.id));
        }
        this.dom.buildingList.appendChild(div);
      });
    }
  }

  _selectBuilding(id) {
    if (this.selectedBuilding === id) {
      this.selectedBuilding = null;
      this.dom.buildHint.classList.remove('active');
      this.dom.buildHint.textContent = '选择下方建筑，再点击地图放置位置';
    } else {
      this.selectedBuilding = id;
      this.dom.buildHint.classList.add('active');
      this.dom.buildHint.textContent = `🏗️ 点击地图上的空地放置建筑（点击当前选项取消）`;
    }
    window.game?.inventory && this.updateBuildings(window.BUILDING_DATA, window.game.inventory);
  }

  showCombat(monster, player) {
    this.dom.combatOverlay.style.display = 'block';
    this.updateCombatEnemy(monster);
    this.dom.combatLog.innerHTML = '';
    this.addCombatLog(`遭遇 ${monster.name}，战斗开始！`, 'info');
  }

  hideCombat() {
    this.dom.combatOverlay.style.display = 'none';
  }

  updateCombatEnemy(monster) {
    if (!monster) return;
    const pct = Math.max(0, (monster.hp / monster.maxHp) * 100);
    this.dom.enemyInfo.innerHTML = `
      <div class="enemy-name">
        <span style="font-size:22px">${monster.icon}</span>
        ${monster.name}
      </div>
      <div>生命值: <b style="color:#ff6b6b">${Math.round(monster.hp)}/${monster.maxHp}</b></div>
      <div class="enemy-hp-bar">
        <div class="enemy-hp-fill" style="width:${pct}%"></div>
      </div>
      ${(monster.statusEffects || []).length ? 
        `<div style="margin-top:6px">${monster.statusEffects.map(e => 
          `<span class="status-chip" style="margin:0 4px 0 0">${e.id} ${Math.ceil(e.duration)}s</span>`
        ).join('')}</div>` : ''
      }
    `;
  }

  addCombatLog(text, type = 'info') {
    const entry = document.createElement('div');
    entry.className = `log-${type}`;
    entry.textContent = text;
    this.dom.combatLog.appendChild(entry);
    this.dom.combatLog.scrollTop = this.dom.combatLog.scrollHeight;
  }

  showCollect(message, progress = 0) {
    this.dom.collectOverlay.style.display = 'block';
    this.dom.collectText.textContent = message;
    this.updateCollectProgress(progress);
  }

  updateCollectProgress(progress) {
    this.dom.collectBar.style.setProperty('--progress', (progress * 100) + '%');
  }

  hideCollect() {
    this.dom.collectOverlay.style.display = 'none';
  }

  addLog(message, type = 'info') {
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.textContent = message;
    this.dom.eventLog.appendChild(entry);
    
    while (this.dom.eventLog.children.length > 30) {
      this.dom.eventLog.removeChild(this.dom.eventLog.firstChild);
    }
    this.dom.eventLog.scrollTop = this.dom.eventLog.scrollHeight;
  }

  openModal(title, html) {
    this.dom.modalTitle.textContent = title;
    this.dom.modalBody.innerHTML = html;
    this.dom.modal.style.display = 'flex';
  }

  closeModal() {
    this.dom.modal.style.display = 'none';
  }
}

window.ui = new UIManager();
