// 随机地图生成器 - 海岛地形
const crypto = require('crypto');

const MAP_WIDTH = 60;
const MAP_HEIGHT = 60;

const TILE = {
  DEEP_WATER: 'deep_water',
  SHALLOW_WATER: 'shallow_water',
  SAND: 'sand',
  GRASS: 'grass',
  FOREST: 'forest',
  ROCK: 'rock',
  MOUNTAIN: 'mountain',
  BEACH: 'beach'
};

const TILE_NAMES = {
  deep_water: '深海',
  shallow_water: '浅海',
  sand: '沙地',
  grass: '草地',
  forest: '森林',
  rock: '岩石地',
  mountain: '山地',
  beach: '海滩'
};

class MapGenerator {
  constructor(seed = Date.now()) {
    this.seed = seed;
    this.rng = this.createRNG(seed);
    this.map = [];
    this.generate();
  }

  createRNG(seed) {
    let s = seed;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  noise2D(x, y, scale = 8) {
    const sx = x / scale;
    const sy = y / scale;
    const x0 = Math.floor(sx);
    const y0 = Math.floor(sy);
    const fx = sx - x0;
    const fy = sy - y0;
    
    const hash = (ix, iy) => {
      const h = crypto.createHash('md5')
        .update(`${this.seed}-${ix}-${iy}`)
        .digest('hex');
      return parseInt(h.substr(0, 8), 16) / 0xFFFFFFFF;
    };
    
    const lerp = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
    const v00 = hash(x0, y0);
    const v10 = hash(x0 + 1, y0);
    const v01 = hash(x0, y0 + 1);
    const v11 = hash(x0 + 1, y0 + 1);
    
    return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
  }

  generate() {
    const cx = MAP_WIDTH / 2;
    const cy = MAP_HEIGHT / 2;
    const maxDist = Math.sqrt(cx * cx + cy * cy);
    
    for (let y = 0; y < MAP_HEIGHT; y++) {
      this.map[y] = [];
      for (let x = 0; x < MAP_WIDTH; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        const elevation = this.noise2D(x, y, 12) * 0.7 + this.noise2D(x, y, 4) * 0.3;
        const distFactor = 1 - (dist / maxDist) * 0.8;
        const height = elevation * distFactor * 1.2;
        
        let tile;
        if (height < 0.15) tile = TILE.DEEP_WATER;
        else if (height < 0.25) tile = TILE.SHALLOW_WATER;
        else if (height < 0.32) tile = TILE.BEACH;
        else if (height < 0.38) tile = TILE.SAND;
        else if (height < 0.55) tile = TILE.GRASS;
        else if (height < 0.75) tile = TILE.FOREST;
        else if (height < 0.88) tile = TILE.ROCK;
        else tile = TILE.MOUNTAIN;
        
        this.map[y][x] = {
          type: tile,
          x,
          y,
          walkable: tile !== TILE.DEEP_WATER && tile !== TILE.MOUNTAIN,
          passable: tile !== TILE.DEEP_WATER,
          resourceId: null
        };
      }
    }
    
    return this.map;
  }

  getTile(x, y) {
    if (x < 0 || x >= MAP_WIDTH || y < 0 || y >= MAP_HEIGHT) return null;
    return this.map[y][x];
  }

  findSpawnPoint() {
    const cx = Math.floor(MAP_WIDTH / 2);
    const cy = Math.floor(MAP_HEIGHT / 2);
    let best = { x: cx, y: cy, dist: 999 };
    
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const tile = this.map[y][x];
        if (tile.type === TILE.BEACH || tile.type === TILE.SAND) {
          const d = Math.abs(x - cx) + Math.abs(y - cy);
          if (d < best.dist) {
            best = { x, y, dist: d };
          }
        }
      }
    }
    
    return { x: best.x, y: best.y };
  }

  findNearbyWalkable(x, y) {
    const dirs = [[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
    for (const [dx, dy] of dirs) {
      const tx = x + dx;
      const ty = y + dy;
      const t = this.getTile(tx, ty);
      if (t && t.walkable) return { x: tx, y: ty };
    }
    return null;
  }

  getTileByType(types) {
    const result = [];
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (types.includes(this.map[y][x].type)) {
          result.push({ x, y });
        }
      }
    }
    return result;
  }

  static get TILE() { return TILE; }
  static get MAP_WIDTH() { return MAP_WIDTH; }
  static get MAP_HEIGHT() { return MAP_HEIGHT; }
  static get TILE_NAMES() { return TILE_NAMES; }
}

module.exports = MapGenerator;
