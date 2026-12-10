// Murs et toits des bâtiments. Les murs sont découpés en segments (un par bord de tuile)
// pour être triés en profondeur avec les habitants : on peut ainsi voir l'intérieur en coupe.
import { makeCanvas, fillPoly, affine } from './pixel.js';
import { shade } from '../core/util.js';
import { BUILDINGS } from '../data/catalog.js';
import { tileSprite } from './tiles.js';
import { objSprite } from './objects.js';

const STYLES = {
  timber: { light: '#ecdfbd', dark: '#d3c39c', beam: '#6e4a2c', beamD: '#5a3a22', base: '#8c867a', baseD: '#77716a' },
  plank: { light: '#b07e4c', dark: '#97683c', beam: '#6a4426', beamD: '#563620', base: '#7e786c', baseD: '#6a645a' },
  stone: { light: '#b0ab9e', dark: '#959083', beam: '#6f6a60', beamD: '#5e5a52', base: '#86817a', baseD: '#726e66' },
};

export const wallH = (d) => d.wallH || 30;
export const roofRise = (d) => Math.round(Math.min(d.w, d.h) * 5.5 + 4);
export const doorDx = (d) => Math.floor(d.w / 2);

function wallPix(st, orient, i, k, H, kind, lit) {
  const S = STYLES[st];
  const L = orient === 'p';
  const main = L ? S.light : S.dark, beam = L ? S.beam : S.beamD, base = L ? S.base : S.baseD;
  if (k === H - 1) return beam;
  if (kind === 'door' && i >= 5 && i <= 10 && k < 22) {
    if (i === 5 || i === 10 || k === 21) return beam;
    if (k === 10 && i === 9) return '#d8b048';
    return i === 7 || i === 8 ? '#4e3220' : '#5c3c26';
  }
  if (kind === 'window' && i >= 5 && i <= 10 && k >= 12 && k <= 22) {
    if (i === 5 || i === 10 || k === 12 || k === 22 || i === 7 || k === 17) return beam;
    return lit ? (k > 17 ? '#ffe08a' : '#ffd060') : (k > 17 ? '#4a6a96' : '#2c4468');
  }
  if (kind === 'slit' && (i === 7 || i === 8) && k >= H - 16 && k <= H - 9) return lit ? '#ffd060' : '#20263a';
  if (st === 'timber') {
    if (k < 3) return (i + (k % 2) * 3) % 5 === 0 ? shade(base, 0.85) : base;
    if (i === 0) return beam;
    if (k === Math.floor(H / 2) + 1 && kind !== 'window') return beam;
    return main;
  }
  if (st === 'plank') {
    if (k < 2) return base;
    if (i % 4 === 0) return beam;
    return (i >> 2) & 1 ? main : shade(main, 0.93);
  }
  const row = Math.floor(k / 4), off = (row % 2) * 3;
  if (k % 4 === 0 || (i + off) % 6 === 0) return beam;
  return (row * 7 + Math.floor((i + off) / 6) * 3) % 5 === 0 ? shade(main, 0.92) : main;
}

const wallCache = new Map();
// orient 'p' : bord qui descend vers la droite ; 'm' : bord qui monte vers la droite
export function wallSprite(st, orient, H, kind, lit) {
  const key = st + orient + H + kind + (lit ? 1 : 0);
  let c = wallCache.get(key);
  if (c) return c;
  const m = makeCanvas(16, H + 9);
  for (let i = 0; i < 16; i++) {
    const base = orient === 'p' ? H + Math.floor(i / 2) : H + 8 - Math.floor((i + 1) / 2);
    for (let k = 0; k < H; k++) {
      const col = wallPix(st, orient, i, k, H, kind, lit);
      if (col) { m.g.fillStyle = col; m.g.fillRect(i, base - 1 - k, 1, 1); }
    }
  }
  c = m.c;
  wallCache.set(key, c);
  return c;
}

const roofCache = new Map();
export function roofSprite(type) {
  let r = roofCache.get(type);
  if (r) return r;
  const d = BUILDINGS[type];
  const w = d.w, h = d.h, H = wallH(d), R = roofRise(d), o = 0.25;
  const P = (cx, cy, z) => [(cx - cy) * 16, (cx + cy) * 8 - z];
  const alongX = w >= h;
  let back, front, gable;
  if (alongX) {
    back = [[-o, -o, H, 0, 0], [w + o, -o, H, w, 0], [w + o, h / 2, H + R, w, 1], [-o, h / 2, H + R, 0, 1]];
    front = [[-o, h / 2, H + R, 0, 1], [w + o, h / 2, H + R, w, 1], [w + o, h + o, H, w, 0], [-o, h + o, H, 0, 0]];
    gable = [[w, 0, H], [w, h, H], [w, h / 2, H + R]];
  } else {
    back = [[-o, -o, H, 0, 0], [-o, h + o, H, h, 0], [w / 2, h + o, H + R, h, 1], [w / 2, -o, H + R, 0, 1]];
    front = [[w / 2, -o, H + R, 0, 1], [w / 2, h + o, H + R, h, 1], [w + o, h + o, H, h, 0], [w + o, -o, H, 0, 0]];
    gable = [[0, h, H], [w, h, H], [w / 2, h, H + R]];
  }
  const all = [...back, ...front].map((p) => P(p[0], p[1], p[2]));
  const minX = Math.floor(Math.min(...all.map((p) => p[0]))) - 1, minY = Math.floor(Math.min(...all.map((p) => p[1]))) - 1;
  const maxX = Math.ceil(Math.max(...all.map((p) => p[0]))) + 1, maxY = Math.ceil(Math.max(...all.map((p) => p[1]))) + 1;
  const { c, g } = makeCanvas(maxX - minX, maxY - minY);
  const toC = (p) => { const q = P(p[0], p[1], p[2]); return [q[0] - minX, q[1] - minY, p[3], p[4]]; };
  const rows = Math.max(3, Math.round(((alongX ? h : w) / 2 + o) * 3));
  const plane = (pts, f) => {
    const cp = pts.map(toC);
    const m = affine(cp[0], cp[1], cp[2]);
    const base = shade(d.roof, f), dark = shade(d.roof, f * 0.78), seam = shade(d.roof, f * 0.88), ridge = shade(d.roof, f * 0.62);
    fillPoly(g, cp.map((p) => [p[0], p[1]]), (X, Y) => {
      const [u, v] = m(X, Y);
      if (v > 0.95) return ridge;
      if (v < 0.05) return dark;
      const rv = v * rows, row = Math.floor(rv), fr = rv - row;
      const uu = u * 3 + (row % 2) * 0.5, fu = uu - Math.floor(uu);
      if (fr < 0.26) return dark;
      if (fu < 0.1) return seam;
      return base;
    });
  };
  plane(back, 0.82);
  plane(front, 1.04);
  const S = STYLES[d.walls] || STYLES.timber;
  const gp = gable.map((p) => { const q = P(p[0], p[1], p[2]); return [q[0] - minX, q[1] - minY]; });
  fillPoly(g, gp, (X) => {
    if (d.walls === 'plank') return Math.floor(X) % 4 === 0 ? S.beamD : S.dark;
    if (d.walls === 'stone') return S.dark;
    return Math.abs(X - (gp[2][0])) < 1 ? S.beamD : S.dark;
  });
  r = { c, ax: -minX, ay: -minY };
  roofCache.set(type, r);
  return r;
}

// Liste des segments de murs + toit à dessiner : [{ d: profondeur, f: (g) => void }]
// T(x, y) donne le sommet haut de la tuile à l'écran.
export function buildingOps(type, bx, by, T, open, lit) {
  const d = BUILDINGS[type];
  const ops = [];
  if (!d.walls) return ops;
  const H = wallH(d), st = d.walls;
  const dx = bx + doorDx(d);
  for (let i = 0; i < d.w; i++) {
    const x = bx + i;
    const p = T(x, by);
    ops.push({ d: x + by + 1 - 0.6, f: (g) => g.drawImage(wallSprite(st, 'p', H, 'plain', lit), p.x, p.y - H) });
    const y2 = by + d.h - 1, p2 = T(x, y2);
    const isDoor = x === dx;
    const kind = isDoor ? 'door' : d.slits ? 'slit' : i % 2 === 0 ? 'window' : 'plain';
    const hh = open ? (isDoor ? 0 : 5) : H;
    if (hh > 0) ops.push({ d: x + y2 + 1 + 0.6, f: (g) => g.drawImage(wallSprite(st, 'p', hh, open ? 'plain' : kind, lit), p2.x - 16, p2.y + 8 - hh) });
  }
  for (let j = 0; j < d.h; j++) {
    const y = by + j;
    const p = T(bx, y);
    ops.push({ d: bx + y + 1 - 0.6, f: (g) => g.drawImage(wallSprite(st, 'm', H, 'plain', lit), p.x - 16, p.y - H) });
    const x2 = bx + d.w - 1, p2 = T(x2, y);
    const kind = d.slits ? 'slit' : j % 2 === 1 ? 'window' : 'plain';
    const hh = open ? 5 : H;
    ops.push({ d: x2 + y + 1 + 0.6, f: (g) => g.drawImage(wallSprite(st, 'm', hh, open ? 'plain' : kind, lit), p2.x, p2.y + 8 - hh) });
  }
  if (!open) {
    const rs = roofSprite(type), p = T(bx, by);
    ops.push({ d: bx + d.w - 1 + by + d.h - 1 + 1 + 0.7, f: (g) => g.drawImage(rs.c, p.x - rs.ax, p.y - rs.ay) });
  }
  return ops;
}

// Aperçu complet d'un bâtiment (menus, fantôme de placement)
export function drawBuildingStatic(g, type, ox, oy) {
  const d = BUILDINGS[type];
  const T = (i, j) => ({ x: ox + (i - j) * 16, y: oy + (i + j) * 8 });
  for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
    const p = T(i, j);
    g.drawImage(tileSprite(d.floor, (i + j) % 2), p.x - 16, p.y);
  }
  const ops = buildingOps(type, 0, 0, T, false, false);
  if (!d.walls) {
    for (const [ft, fx, fy] of d.furniture || []) {
      const s = objSprite(ft), p = T(fx, fy);
      ops.push({ d: fx + fy + 1, f: (gg) => gg.drawImage(s.c, p.x - s.ax, p.y + 8 - s.ay) });
    }
    if (d.crops) for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
      const s = objSprite('crop3'), p = T(i, j);
      ops.push({ d: i + j + 1, f: (gg) => gg.drawImage(s.c, p.x - s.ax, p.y + 8 - s.ay) });
    }
  }
  ops.sort((a, b) => a.d - b.d).forEach((o) => o.f(g));
}

const prevCache = new Map();
export function buildingPreview(type) {
  let c = prevCache.get(type);
  if (c) return c;
  const d = BUILDINGS[type];
  const top = d.walls ? wallH(d) + roofRise(d) + 6 : 26;
  const m = makeCanvas((d.w + d.h) * 16 + 4, (d.w + d.h) * 8 + top + 4);
  drawBuildingStatic(m.g, type, d.h * 16 + 2, top);
  c = m.c;
  prevCache.set(type, c);
  return c;
}
