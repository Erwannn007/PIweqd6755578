// Tuiles isométriques (32x16) : terrain, sols, falaises, eau, et rendu du cache de terrain.
import { makeCanvas } from './pixel.js';
import { hash2, shade } from '../core/util.js';
import { T } from '../data/catalog.js';

const cache = new Map();
const COLFIRST = [], COLLAST = [];
for (let x = 0; x < 32; x++) {
  let first = -1, last = -1;
  for (let r = 0; r < 16; r++) {
    const hw = r < 8 ? (r + 1) * 2 : (16 - r) * 2;
    if (x >= 16 - hw && x < 16 + hw) { if (first < 0) first = r; last = r; }
  }
  COLFIRST[x] = first; COLLAST[x] = last;
}

function make(key, fn) {
  if (cache.has(key)) return cache.get(key);
  const { c, g } = makeCanvas(32, 16);
  for (let r = 0; r < 16; r++) {
    const hw = r < 8 ? (r + 1) * 2 : (16 - r) * 2;
    for (let x = 16 - hw; x < 16 + hw; x++) {
      const col = fn(x, r);
      if (col) { g.fillStyle = col; g.fillRect(x, r, 1, 1); }
    }
  }
  cache.set(key, c);
  return c;
}

const PAINT = {
  grass: (v) => (x, r) => {
    if (v === 3 && x === 11 && r === 6) return '#f0e070';
    if (v === 2 && x === 20 && r === 9) return '#f4f0f8';
    const n = hash2(x, r, v * 13 + 1);
    if (n < 0.07) return '#4a8530';
    if (n < 0.22) return '#5a983a';
    if (n > 0.93) return '#7cbc52';
    return '#64a543';
  },
  sand: (v) => (x, r) => {
    const n = hash2(x, r, v * 7 + 3);
    if (n < 0.04) return '#bba274';
    if (n < 0.18) return '#d9c286';
    if (n > 0.9) return '#f0e0b0';
    return '#e5d098';
  },
  water: (v) => (x, r) => {
    const n = hash2(x, r, v * 5 + 9);
    const s = (x + r * 2 + v * 6) % 14;
    if (s === 0 && n < 0.6) return '#6aa8de';
    if (s === 1 && n < 0.4) return '#5596d2';
    if (n < 0.18) return '#3574b4';
    return '#3b7fc0';
  },
  path_dirt: (v) => (x, r) => {
    const n = hash2(x, r, v + 21);
    if (n < 0.05) return '#7a5c3c';
    if (n < 0.25) return '#977142';
    if (n > 0.9) return '#b88f5c';
    return '#a67e4e';
  },
  path_stone: (v) => (x, r) => {
    const a = (x + 2 * r) % 8, b = (x - 2 * r + 64) % 8;
    if (a === 0 || b === 0) return '#6e6a62';
    const cell = Math.floor((x + 2 * r) / 8) * 7 + Math.floor((x - 2 * r + 64) / 8);
    const n = hash2(cell, 0, v + 31);
    const base = n < 0.33 ? '#a9a59b' : n < 0.66 ? '#9b978d' : '#b5b1a7';
    return a === 1 || b === 1 ? shade(base, 1.12) : base;
  },
  path_brick: (v) => (x, r) => {
    const a = (x + 2 * r) % 4;
    const row = Math.floor((x + 2 * r) / 4);
    const bb = x - 2 * r + 64 + (row % 2) * 4;
    if (a === 0 || bb % 8 === 0) return '#7c4a36';
    return hash2(row, Math.floor(bb / 8), v) < 0.5 ? '#b4623f' : '#a65838';
  },
  path_plank: (v) => (x, r) => {
    const b = x - 2 * r + 64;
    if (b % 6 === 0) return '#6c4426';
    const n = hash2(Math.floor(b / 6), 0, v + 5);
    const base = n < 0.33 ? '#b27c48' : n < 0.66 ? '#a8723f' : '#bb8650';
    return hash2(x, r, v + 77) < 0.04 ? shade(base, 0.85) : base;
  },
  wood: (v) => (x, r) => {
    const b = x + 2 * r;
    if (b % 5 === 0) return '#7a5030';
    const n = hash2(Math.floor(b / 5), 1, v + 15);
    const base = n < 0.33 ? '#c48c54' : n < 0.66 ? '#b8804a' : '#cc965e';
    return hash2(x, r, v + 7) < 0.05 ? shade(base, 0.88) : base;
  },
  stone: (v) => (x, r) => {
    const a = (x + 2 * r) % 12, b = (x - 2 * r + 64) % 12;
    if (a === 0 || b === 0) return '#7e7a70';
    const n = hash2(x, r, v + 41);
    return n < 0.15 ? '#aeaa9e' : n > 0.92 ? '#c8c4b8' : '#bbb7ab';
  },
  soil: (v) => (x, r) => {
    if ((x + 2 * r) % 6 < 2) return '#5e3d24';
    return hash2(x, r, v + 51) < 0.1 ? '#8c6440' : '#7a5233';
  },
};

export function tileSprite(kind, v = 0) {
  return make(kind + ':' + v, PAINT[kind](v));
}

// Falaise sous le bord avant d'une tuile de terre (côté 'r' = +x, 'l' = +y)
const CL = 7;
export function cliffSprite(kind, side) {
  const key = 'cliff:' + kind + side;
  if (cache.has(key)) return cache.get(key);
  const { c, g } = makeCanvas(32, 16 + CL + 1);
  const grass = kind === T.GRASS;
  const top = grass ? '#3f7a2e' : '#c2a66c';
  const dirt = side === 'r' ? (grass ? '#7d5c3a' : '#b8995e') : (grass ? '#8f6c46' : '#c9ab6e');
  const x0 = side === 'r' ? 16 : 0, x1 = side === 'r' ? 32 : 16;
  for (let x = x0; x < x1; x++) {
    const s = COLLAST[x] + 1;
    for (let k = 0; k < CL; k++) {
      let col = k === 0 ? top : k === 3 ? shade(dirt, 0.88) : k === CL - 1 ? shade(dirt, 0.78) : dirt;
      if (k > 0 && hash2(x, k, side === 'r' ? 1 : 2) < 0.12) col = shade(col, 0.9);
      g.fillStyle = col; g.fillRect(x, s + k, 1, 1);
    }
    g.fillStyle = hash2(x, 9, 3) < 0.6 ? '#d8ecf4' : '#a8d0e8';
    g.fillRect(x, s + CL, 1, 1);
  }
  cache.set(key, c);
  return c;
}

// Motif d'eau répétable (4x8 tuiles) pour remplir le fond
export function waterPattern(frame) {
  const key = 'wp' + frame;
  if (cache.has(key)) return cache.get(key);
  const { c, g } = makeCanvas(128, 64);
  for (let j = -1; j <= 8; j++) {
    for (let i = -1; i <= 4; i++) {
      const x = i * 32 + (j & 1 ? 16 : 0) - 16, y = j * 8;
      const v = (Math.floor(hash2(i & 3, j & 7, 7) * 3) + frame) % 3;
      g.drawImage(tileSprite('water', v), x, y);
    }
  }
  cache.set(key, c);
  return c;
}

function foam(g, sx, sy, side, seed) {
  // side : 'ny' (haut-droit), 'nx' (haut-gauche), 'px' (bas-droit), 'py' (bas-gauche)
  const right = side === 'ny' || side === 'px';
  const top = side === 'ny' || side === 'nx';
  for (let x = right ? 16 : 0; x < (right ? 32 : 16); x++) {
    if (hash2(x, seed, 11) < 0.3) continue;
    const r = top ? COLFIRST[x] : COLLAST[x];
    g.fillStyle = hash2(x, seed, 12) < 0.5 ? '#e4f2f8' : '#b4d8ec';
    g.fillRect(sx + x, sy + r, 1, 1);
    if (hash2(x, seed, 13) < 0.35) { g.fillStyle = '#8cc0e4'; g.fillRect(sx + x, sy + r + (top ? 1 : -1), 1, 1); }
  }
}

// Rend tout le terrain (terre, sols, falaises, écume) dans un grand canvas.
export function renderTerrain(world) {
  const W = world.w, H = world.h, OX = H * 16;
  const { c, g } = makeCanvas((W + H) * 16, (W + H) * 8 + 16);
  const land = (x, y) => world.isLand(x, y);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (land(x, y)) continue;
      const sx = OX + (x - y) * 16 - 16, sy = (x + y) * 8;
      const seed = x * 131 + y;
      if (land(x, y - 1)) foam(g, sx, sy, 'ny', seed);
      if (land(x - 1, y)) foam(g, sx, sy, 'nx', seed + 1);
      if (land(x + 1, y)) foam(g, sx, sy, 'px', seed + 2);
      if (land(x, y + 1)) foam(g, sx, sy, 'py', seed + 3);
    }
  }
  for (let s = 0; s <= W + H - 2; s++) {
    for (let x = Math.max(0, s - H + 1); x <= Math.min(W - 1, s); x++) {
      const y = s - x;
      const i = world.idx(x, y);
      const t = world.terrain[i];
      if (t === T.WATER) continue;
      const sx = OX + (x - y) * 16 - 16, sy = (x + y) * 8;
      const v = Math.floor(hash2(x, y, 99) * 4);
      g.drawImage(t === T.GRASS ? tileSprite('grass', v) : tileSprite('sand', v % 3), sx, sy);
      const f = world.floor[i];
      if (f) g.drawImage(tileSprite(f, v % 2), sx, sy);
      if (!land(x + 1, y)) g.drawImage(cliffSprite(t, 'r'), sx, sy);
      if (!land(x, y + 1)) g.drawImage(cliffSprite(t, 'l'), sx, sy);
    }
  }
  return c;
}
