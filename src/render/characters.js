// Personnages en pixel art (24x40, pieds en (12, 37)), style « fiche de personnages fantasy » :
// pas de contour noir, chaque matière a sa rampe de 4 tons décalés en teinte, l'ombrage
// (lumière en haut à gauche) et le contour coloré sont calculés automatiquement.
import { makeCanvas, outline } from './pixel.js';
import { shade, mix } from '../core/util.js';
import { HAIR_COL, EYE_COL, CLOTH, SHOES, raceOf, skinOf } from '../data/appearance.js';

const cache = new Map();
export const CHAR_W = 24, CHAR_H = 40, CHAR_AX = 12, CHAR_AY = 37;
const W = CHAR_W, H = CHAR_H, FOOT = 36;

// ---- Rampes de couleurs -------------------------------------------------------------
const rampCache = new Map();
function ramp(c) {
  let r = rampCache.get(c);
  if (r) return r;
  r = [mix(shade(c, 0.56), '#2a1838', 0.28), mix(shade(c, 0.78), '#3a2448', 0.12), c, mix(shade(c, 1.2), '#fff2d0', 0.16)];
  r.ol = mix(shade(c, 0.36), '#140a1c', 0.5);
  rampCache.set(c, r);
  return r;
}
const C = {
  cream: ramp('#ece2cc'), belt: ramp('#5e3c26'), gold: ramp('#e6be4a'), steel: ramp('#9ca4b2'), bone: ramp('#ece0c4'),
  horn: ramp('#5a3a4e'), wood: ramp('#9a7a52'), leaf: ramp('#5aa84a'), red: ramp('#c8463a'), white: ramp('#f4f0ea'),
  pink: ramp('#e87a8a'), yellow: ramp('#f0d040'), straw: ramp('#e0c068'), leather: ramp('#7a5232'), lens: ramp('#bfe0ec'),
};

// ---- Gabarits ---------------------------------------------------------------------------
const RIG = { normal: { hy: 12, th: 9 }, tall: { hy: 9, th: 10 }, short: { hy: 18, th: 5 } };
export function rigOf(a) {
  const race = raceOf(a), r = RIG[race.h] || RIG.normal;
  const hy = r.hy, ty = hy + 8, th = r.th, ly = ty + th;
  const robust = a.body === 1;
  const tw = (robust ? 8 : 6) + (race.big ? 2 : 0);
  const tx0 = 12 - tw / 2, tx1 = tx0 + tw - 1;
  const bovine = race.head === 'bovine';
  return { hy, ty, th, ly, tx0, tx1, tw, robust, race, hx0: bovine ? 7 : 8, hx1: bovine ? 16 : 15, sl: th - 2 };
}
// Zone de la tête (pour le lit et les portraits)
export function headBox(a) { return { x: 4, y: rigOf(a).hy - 4, w: 16, h: 12 }; }
// Position de la main droite (vue de face, non retournée)
export function handPos(a, pose) {
  const r = rigOf(a);
  if (pose === 'workA') return { x: r.tx1 + 1, y: r.ty - 6 };
  if (pose === 'workB') return { x: r.tx1 + 2, y: r.ty + 6 };
  return { x: r.tx1 + 1, y: r.ty + r.sl + 1 };
}

export function appKey(a) {
  return [a.race | 0, a.body, a.skin, a.hair, a.hairColor, a.eyes, a.beard, a.top, a.topColor, a.bottomColor, a.shoes, a.hat, a.hatColor, a.acc, a.accColor].join(',');
}

// ---- Grille de dessin ----------------------------------------------------------------
// f : 1 = détail (pas d'ombrage auto), 2 = projette une ombre sur le pixel du dessous
function grid() {
  const G = { r: new Array(W * H).fill(null), t: new Uint8Array(W * H), f: new Uint8Array(W * H) };
  G.R = (x, y, w, h, rp, t = 2, f = 0) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const k = j * W + i; G.r[k] = rp; G.t[k] = t; G.f[k] = f;
    }
  };
  G.P = (x, y, rp, t = 2, f = 0) => G.R(x, y, 1, 1, rp, t, f);
  G.X = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) G.r[y * W + x] = null; };
  return G;
}

function bake(G) {
  const m = makeCanvas(W, H);
  const img = m.g.createImageData(W, H), d = img.data;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : G.r[y * W + x]);
  const put = (k, hex) => { const n = parseInt(hex.slice(1), 16); d[k * 4] = n >> 16; d[k * 4 + 1] = (n >> 8) & 255; d[k * 4 + 2] = n & 255; d[k * 4 + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x, rp = G.r[k];
    if (!rp) {
      // Contour coloré : teinte la plus sombre de la matière voisine
      const n = at(x, y + 1) || at(x - 1, y) || at(x + 1, y) || at(x, y - 1);
      if (n) put(k, n.ol);
      continue;
    }
    let t = G.t[k];
    if (!(G.f[k] & 1)) {
      const right = at(x + 1, y), below = at(x, y + 1), up = at(x, y - 1);
      if (!right || !below) t = Math.max(0, t - 1);
      else if (up && up !== rp && (G.f[k - W] & 2)) t = Math.max(1, t - 1);
      else if (!up && t === 2) t = 3;
    }
    put(k, rp[t]);
  }
  m.g.putImageData(img, 0, 0);
  return m.c;
}

// view : 'front' | 'back' ; pose : stand | walkA | walkB | workA | workB
export function charSprite(a, view, pose, flip) {
  const key = appKey(a) + '|' + view + pose + (flip ? 1 : 0);
  let c = cache.get(key);
  if (c) return c;
  const G = grid();
  drawChar(G, a, view, pose);
  c = bake(G);
  if (flip) {
    const f = makeCanvas(W, H);
    f.g.translate(W, 0); f.g.scale(-1, 1); f.g.drawImage(c, 0, 0);
    c = f.c;
  }
  if (cache.size > 4000) cache.clear();
  cache.set(key, c);
  return c;
}

function drawChar(G, a, view, pose) {
  const { R, P, X } = G;
  const back = view === 'back';
  const rg = rigOf(a);
  const { hy, ty, th, ly, tx0, tx1, tw, race, hx0, hx1, sl } = rg;
  const SK = ramp(skinOf(a));
  const HC = ramp(HAIR_COL[a.hairColor] || HAIR_COL[0]);
  const TOP = ramp(CLOTH[a.topColor] || CLOTH[0]);
  const PANTS = ramp(CLOTH[a.bottomColor] || CLOTH[10]);
  const SHOE = ramp(SHOES[a.shoes] || SHOES[0]);
  const HAT = ramp(CLOTH[a.hatColor] || CLOTH[0]);
  const ACC = ramp(CLOTH[a.accColor] || CLOTH[0]);
  const EYE = ramp(EYE_COL[a.eyes] || EYE_COL[0]);
  const top = a.top | 0;

  // Queue (derrière le corps en vue de face)
  const tail = (x0, y0) => {
    switch (race.tail) {
      case 'tuft': P(x0, y0 + 1, SK); P(x0 + 1, y0 + 2, SK); P(x0 + 2, y0 + 3, SK); P(x0 + 2, y0 + 4, SK); R(x0 + 2, y0 + 5, 2, 2, HC, 1); break;
      case 'cat': P(x0, y0 + 1, SK); P(x0 + 1, y0 + 1, SK); P(x0 + 2, y0, SK); P(x0 + 2, y0 - 1, SK); P(x0 + 2, y0 - 2, SK); P(x0 + 3, y0 - 3, SK); P(x0 + 3, y0 - 4, SK, 3); break;
      case 'thick': R(x0 - 2, y0 + 1, 3, 3, SK); R(x0, y0 + 3, 3, 2, SK); R(x0 + 2, y0 + 4, 2, 2, SK); P(x0 + 4, y0 + 5, SK); break;
      case 'spade': P(x0, y0, SK); P(x0 + 1, y0 + 1, SK); P(x0 + 2, y0 + 2, SK); P(x0 + 2, y0 + 3, SK); P(x0 + 3, y0 + 4, SK); R(x0 + 2, y0 + 5, 3, 1, SK); P(x0 + 3, y0 + 6, SK); P(x0 + 3, y0 + 4, SK, 3); break;
    }
  };
  const capeBottom = Math.min(FOOT - 1, ly + 5);
  if (!back) {
    if (a.acc === 4) R(tx0 - 2, ty + 1, tw + 4, capeBottom - ty, ACC, 1);
    if (race.tail) tail(tx1 + 1, ly);
  }

  // Jambes et chaussures
  const lw = rg.robust || race.big ? 3 : 2, lxL = 11 - lw, lxR = 13;
  const lL = pose === 'walkA' ? 1 : 0, rL = pose === 'walkB' ? 1 : 0;
  R(lxL, ly, lw, FOOT - lL - ly, PANTS);
  R(lxR, ly, lw, FOOT - rL - ly, PANTS);
  R(11, ly, 2, 1, PANTS, 1);
  R(lxL, FOOT - lL, lw, 2, SHOE); R(lxR, FOOT - rL, lw, 2, SHOE);
  if (!back) { P(lxL - 1, FOOT + 1 - lL, SHOE); P(lxR + lw, FOOT + 1 - rL, SHOE); }

  // Bas des vêtements
  if (top === 2) { R(tx0 - 1, ly - 1, tw + 2, FOOT - ly + 1, TOP); R(tx0 - 1, FOOT - 1, tw + 2, 1, TOP, 1); if (!back) R(11, ly, 2, FOOT - ly - 1, TOP, 1); }
  else if (top === 5) { if (back) R(tx0, ly, tw, 4, TOP); else { R(tx0, ly, 2, 4, TOP); R(tx1 - 1, ly, 2, 4, TOP); } }
  else if (top === 0 || top === 3) R(tx0, ly, tw, th > 6 ? 2 : 1, top === 3 ? C.cream : TOP);
  if (top === 3 && back) R(tx0, ly, tw, th > 6 ? 2 : 1, TOP);

  // Torse
  const body = top === 1 || (top === 3 && false) ? C.cream : top === 4 ? C.steel : TOP;
  R(tx0, ty, tw, th, body);
  if (top !== 4) R(tx0, ty, 1, th, body, 3);
  switch (top) {
    case 0:
      R(tx0, ly - 2, tw, 1, C.belt); if (!back) { P(11, ly - 2, C.gold, 2, 1); P(11, ty, SK, 2, 1); P(12, ty, SK, 2, 1); P(12, ty + 1, SK, 1, 1); }
      break;
    case 1:
      if (back) R(tx0, ty, tw, th, TOP); else { R(tx0, ty, 2, th, TOP); R(tx1 - 1, ty, 2, th, TOP); P(12, ty + 2, C.belt, 1, 1); P(12, ty + 4, C.belt, 1, 1); }
      R(tx0, ly - 1, tw, 1, C.belt);
      break;
    case 2:
      R(tx0, ty + Math.min(4, th - 2), tw, 1, TOP, 1);
      if (!back) { P(11, ty, SK, 2, 1); P(12, ty, SK, 2, 1); }
      break;
    case 3:
      if (back) R(tx0, ly - 3, tw, 1, C.cream);
      else { R(tx0 + 1, ty + 2, tw - 2, th, C.cream); P(tx0 + 1, ty, C.cream); P(tx0 + 1, ty + 1, C.cream); P(tx1 - 1, ty, C.cream); P(tx1 - 1, ty + 1, C.cream); R(tx0 + 2, ty + 4, tw - 4, 2, C.cream, 1); }
      break;
    case 4:
      R(tx0, ty, tw, 1, C.steel, 3);
      if (!back) { R(10, ty + 1, 4, th - 1, TOP); R(10, ty + 1, 1, th - 1, TOP, 3); }
      R(tx0, ly - 1, tw, 1, C.belt);
      if (!back) P(12, ly - 1, C.gold, 2, 1);
      break;
    case 5:
      R(tx0, ty, tw, 1, TOP, 3);
      if (!back) { R(12, ty + 1, 1, th - 1, TOP, 1, 1); for (let y = ty + 2; y < ly; y += 2) P(11, y, C.gold, 2, 1); }
      break;
  }

  // Bras
  const SLV = top === 1 ? C.cream : top === 4 ? C.steel : TOP;
  const sw = pose === 'walkA' ? -1 : pose === 'walkB' ? 1 : 0;
  R(tx0 - 2, ty, 2, sl + sw, SLV); R(tx0 - 2, ty + sl + sw, 2, 2, SK);
  const raised = pose === 'workA';
  const rightArm = () => {
    if (raised) { R(tx1 + 1, ty - 5, 2, 6, SLV); R(tx1 + 1, ty - 7, 2, 2, SK); }
    else if (pose === 'workB') { R(tx1 + 1, ty, 2, 3, SLV); R(tx1 + 2, ty + 3, 2, 2, SLV); R(tx1 + 2, ty + 5, 2, 2, SK); }
    else { R(tx1 + 1, ty, 2, sl - sw, SLV); R(tx1 + 1, ty + sl - sw, 2, 2, SK); }
  };
  if (!raised) rightArm();
  if (top === 4) { R(tx0 - 2, ty, 3, 2, C.steel); R(tx1, ty, 3, 2, C.steel); P(tx0 - 1, ty, C.steel, 3); }

  // Cape (vue de dos)
  if (back && a.acc === 4) { R(tx0 - 2, ty, tw + 4, capeBottom - ty + 1, ACC); R(tx0 - 2, capeBottom, tw + 4, 1, ACC, 1); R(tx0, ty + 2, 1, capeBottom - ty - 3, ACC, 1, 1); }

  // Tête
  const head = race.head;
  R(hx0, hy, hx1 - hx0 + 1, 8, SK, 2, 2);
  X(hx0, hy); X(hx1, hy); X(hx0, hy + 7); X(hx1, hy + 7);
  if (head === 'bovine') { X(hx0 + 1, hy + 7); X(hx1 - 1, hy + 7); }
  if (!back) {
    R(hx0 + 1, hy + 2, 1, 4, SK, 3, 2);
    if (head === 'bovine') {
      const MUZ = ramp(mix(skinOf(a), '#e8b8a8', 0.55));
      R(9, hy + 5, 6, 3, MUZ, 2, 2); X(9, hy + 7); X(14, hy + 7);
      P(10, hy + 6, MUZ, 0, 1); P(13, hy + 6, MUZ, 0, 1);
      P(9, hy + 3, EYE, 0, 1); P(14, hy + 3, EYE, 0, 1); P(9, hy + 2, SK, 1, 1); P(14, hy + 2, SK, 1, 1);
    } else if (head === 'lizard') {
      const BEL = ramp(mix(skinOf(a), '#f0e0b0', 0.45));
      R(9, hy + 6, 6, 2, BEL, 2, 2); X(9, hy + 7); X(14, hy + 7);
      R(9, hy + 5, 6, 1, SK, 1, 1);
      P(11, hy + 4, SK, 0, 1); P(12, hy + 4, SK, 0, 1);
      P(9, hy + 3, EYE, 3, 1); P(14, hy + 3, EYE, 3, 1); P(10, hy + 3, SK, 0, 1); P(13, hy + 3, SK, 0, 1);
    } else {
      P(10, hy + 3, EYE, 0, 1); P(10, hy + 4, EYE, 2, 1); P(13, hy + 3, EYE, 0, 1); P(13, hy + 4, EYE, 2, 1);
      if (head === 'cat') {
        const MUZ = ramp(mix(skinOf(a), '#fff0e0', 0.6));
        R(10, hy + 5, 4, 2, MUZ, 2, 1); P(11, hy + 5, C.pink, 2, 1); P(12, hy + 5, C.pink, 2, 1); P(11, hy + 6, MUZ, 1, 1); P(12, hy + 6, MUZ, 1, 1);
      } else {
        P(11, hy + 6, SK, 1, 1); P(12, hy + 6, SK, 1, 1);
        P(9, hy + 5, ramp(mix(skinOf(a), '#e07070', 0.25)), 2, 1);
      }
      if (race.tusks) { P(10, hy + 6, C.bone, 3, 1); P(13, hy + 6, C.bone, 3, 1); P(10, hy + 5, C.bone, 2, 1); P(13, hy + 5, C.bone, 2, 1); }
    }
    if (race.scales) { P(9, hy + 1, SK, 1, 1); P(12, hy + 2, SK, 1, 1); P(14, hy + 1, SK, 1, 1); }
    if (race.leaves) { P(14, hy + 2, SK, 1, 1); P(9, hy + 6, SK, 1, 1); }
  }
  if (!race.ears && !head) { P(hx0 - 1, hy + 4, SK); P(hx1 + 1, hy + 4, SK); }

  // Cheveux
  const hs = a.hair | 0;
  if (head === 'lizard') {
    if (hs) { P(11, hy - 3, HC, 3); R(11, hy - 2, 2, 2, HC); R(10, hy, 4, 1, HC, 2, 2); if (back) R(11, hy + 1, 2, 7, HC); }
  } else if (head === 'bovine') {
    if (hs) { R(10, hy - 1, 4, 2, HC, 2, 2); P(11, hy - 1, HC, 3); if (back) R(9, hy, 6, 5, HC); }
  } else if (back) hairBack(G, hs, hy, HC);
  else hairFront(G, hs, hy, HC);

  // Oreilles
  const ear = (pts, t = 2) => { for (const [x, y] of pts) { P(x, hy + y, SK, t); P(23 - x, hy + y, SK, t); } };
  if (race.ears === 'elf') ear([[7, 3], [7, 4], [6, 2], [5, 1]]);
  if (race.ears === 'orc') ear([[7, 3], [7, 4], [6, 2]]);
  if (race.ears === 'gob') { ear([[7, 3], [7, 4], [6, 3], [6, 4], [5, 3], [4, 2], [3, 2]]); if (!back) { P(6, hy + 4, SK, 1, 1); P(17, hy + 4, SK, 1, 1); } }
  if (head === 'bovine') ear([[5, 3], [6, 3], [6, 4], [4, 3]]);

  // Pilosité faciale
  if (!back && a.beard && !head) {
    const b = a.beard;
    if (b === 1) { R(10, hy + 6, 4, 1, HC); }
    if (b >= 2) {
      R(8, hy + 4, 1, 3, HC); R(15, hy + 4, 1, 3, HC); R(9, hy + 6, 6, 2, HC, 2, 2);
      if (b === 2) R(10, hy + 8, 4, 1, HC);
      else { R(8, hy + 7, 8, 4, HC, 2, 2); R(9, hy + 11, 6, 1, HC); R(10, hy + 12, 4, 1, HC); for (let y = hy + 8; y < hy + 12; y += 2) P(11, y, HC, 1, 1); P(9, hy + 7, HC, 3); }
      P(11, hy + 6, SK, 1, 1); P(12, hy + 6, SK, 1, 1); R(10, hy + 5, 4, 1, HC);
    }
  }

  // Couvre-chef
  switch (a.hat | 0) {
    case 1: R(8, hy - 2, 8, 3, C.straw, 2, 2); R(8, hy, 8, 1, C.red, 2, 2); R(5, hy + 1, 14, 1, C.straw, 2, 2); P(9, hy - 2, C.straw, 3); break;
    case 2: R(8, hy - 2, 8, 4, HAT, 2, 2); X(8, hy - 2); X(15, hy - 2); R(8, hy + 1, 8, 1, HAT, 1, 3); R(11, hy - 4, 2, 2, C.white); break;
    case 3:
      R(7, hy - 2, 10, 4, HAT, 2, 2); X(7, hy - 2); X(16, hy - 2);
      if (back) { R(7, hy + 2, 10, 6, HAT); R(11, ty, 2, 3, HAT); }
      else { R(7, hy + 2, 2, 6, HAT); R(15, hy + 2, 2, 6, HAT); R(9, hy + 2, 6, 1, HAT, 1, 3); }
      R(tx0 - 1, ty, tw + 2, 2, HAT); break;
    case 4:
      R(7, hy - 2, 10, 5, C.steel, 2, 2); X(7, hy - 2); X(16, hy - 2); R(7, hy + 2, 10, 1, C.steel, 1, 3); P(9, hy - 1, C.steel, 3);
      if (back) R(7, hy + 3, 10, 3, C.steel); else R(11, hy + 3, 2, 2, C.steel, 1, 1);
      break;
    case 5: R(8, hy, 8, 1, C.leaf, 2, 2); P(8, hy - 1, C.red, 2, 1); P(10, hy - 1, C.yellow, 2, 1); P(12, hy - 1, C.white, 2, 1); P(14, hy - 1, C.pink, 2, 1); break;
    case 6: R(7, hy - 2, 9, 2, HAT, 2, 2); R(8, hy, 8, 1, HAT, 1, 2); P(6, hy - 1, HAT); P(12, hy - 3, HAT); break;
    case 7:
      R(8, hy - 1, 8, 3, HAT, 2, 2); X(8, hy - 1); X(15, hy - 1); P(10, hy, C.white, 2, 1); P(13, hy + 1, C.white, 2, 1);
      if (back) R(11, hy + 2, 2, 3, HAT); else { P(16, hy + 1, HAT); P(17, hy + 2, HAT); P(17, hy + 1, HAT); }
      break;
    case 8: {
      const rows = [[8, 8], [8, 8], [9, 6], [9, 6], [10, 4], [10, 4], [11, 2], [11, 2], [13, 1], [14, 1]];
      rows.forEach(([x, w], i) => R(x, hy - i, w, 1, HAT, 2, 2));
      R(8, hy, 8, 1, C.gold, 2, 2); R(5, hy + 1, 14, 1, HAT, 1, 2);
      P(10, hy - 3, C.gold, 3, 1); P(12, hy - 6, C.gold, 3, 1); break;
    }
  }

  // Cornes, oreilles de chat, feuillage
  const sym = (pts, rp, t = 2) => { for (const [x, y, tt] of pts) { P(x, hy + y, rp, tt ?? t); P(23 - x, hy + y, rp, tt ?? t); } };
  if (race.horns === 'bull') sym([[6, 1], [5, 1], [4, 0], [4, -1], [4, -2, 3]], C.bone);
  if (race.horns === 'small') sym([[9, -1], [9, -2], [8, -3, 3]], C.horn);
  if (race.horns === 'antler') sym([[9, -1], [9, -2], [9, -3], [9, -4], [8, -3], [7, -4], [7, -5, 3], [10, -5, 3]], C.wood);
  if (race.ears === 'cat') {
    sym([[9, -3], [9, -2], [10, -2], [9, -1], [10, -1], [11, -1]], SK);
    if (!back) { P(10, hy - 1, C.pink, 2, 1); P(13, hy - 1, C.pink, 2, 1); }
  }
  if (race.leaves) { P(8, hy - 5, C.leaf, 3); P(15, hy - 5, C.leaf); P(10, hy, C.leaf, 2, 1); P(14, hy - 1, C.leaf, 2, 1); }

  if (raised) rightArm();

  // Accessoires
  switch (a.acc | 0) {
    case 1: if (!back && head !== 'bovine') { for (const x of [9, 11, 12, 14]) P(x, hy + 3, C.belt, 1, 1); P(10, hy + 3, C.lens, 3, 1); P(13, hy + 3, C.lens, 3, 1); } break;
    case 2: R(tx0 - 1, ty, tw + 2, 2, ACC, 2, 2); R(tx0 - 1, ty + 1, tw + 2, 1, ACC, 1); if (back) R(tx1 - 2, ty + 2, 2, 3, ACC); else R(tx0 + 1, ty + 2, 2, 3, ACC); break;
    case 3: {
      for (let k = 0; k < th; k++) { const x = back ? tx0 + Math.round((k * (tw - 1)) / (th - 1)) : tx1 - Math.round((k * (tw - 1)) / (th - 1)); P(x, ty + k, C.leather, 1, 1); }
      const bx = back ? tx1 + 1 : tx0 - 3;
      R(bx, ly - 2, 3, 3, C.leather); P(bx + 1, ly - 2, C.gold, 2, 1); break;
    }
    case 4: if (!back) { R(tx0, ty, tw, 1, ACC); P(12, ty, C.gold, 3, 1); } break;
    case 5: if (!back) { P(hx0 - 1, hy + 5, C.gold, 3, 1); P(hx1 + 1, hy + 5, C.gold, 3, 1); } break;
  }

  if (back && race.tail) tail(12, ly - 1);
}

function hairFront(G, s, hy, HC) {
  const { R, P } = G;
  if (!s) return;
  if (s === 6) { R(11, hy - 3, 2, 5, HC, 2, 2); P(11, hy - 3, HC, 3); return; }
  if (s === 5) {
    R(7, hy - 2, 10, 4, HC, 2, 2); G.X(7, hy - 2); G.X(16, hy - 2);
    R(7, hy + 2, 2, 4, HC); R(15, hy + 2, 2, 3, HC); R(9, hy + 2, 2, 1, HC, 2, 2);
    for (const [x, y] of [[8, -1], [10, 0], [12, -1], [14, 0], [9, 1], [13, 1], [7, 3], [16, 3]]) P(x, hy + y, HC, 1, 1);
    P(9, hy - 2, HC, 3); P(10, hy - 2, HC, 3);
    return;
  }
  R(9, hy - 1, 6, 1, HC, 2, 2); R(8, hy, 8, 2, HC, 2, 2);
  if (s === 7) R(8, hy + 2, 8, 1, HC, 2, 2);
  else { R(8, hy + 2, 3, 1, HC, 2, 2); P(15, hy + 2, HC, 2, 2); P(9, hy + 3, HC, 2, 2); }
  P(8, hy + 3, HC); P(15, hy + 3, HC);
  P(10, hy - 1, HC, 3); P(10, hy, HC, 3); P(11, hy, HC, 3);
  switch (s) {
    case 2: R(7, hy + 1, 2, 10, HC); R(15, hy + 1, 2, 10, HC); P(7, hy + 10, HC, 1); P(16, hy + 10, HC, 1); break;
    case 3: R(16, hy + 1, 2, 7, HC); P(16, hy + 2, ramp('#c84a4a'), 2, 1); P(17, hy + 7, HC, 1); break;
    case 4: R(10, hy - 3, 4, 2, HC, 2, 2); P(11, hy - 3, HC, 3); break;
    case 7: R(7, hy, 1, 7, HC); R(16, hy, 1, 7, HC); R(8, hy + 3, 1, 4, HC); R(15, hy + 3, 1, 4, HC); break;
    case 8: for (let k = 0; k < 10; k++) { P(7, hy + 2 + k, HC, k % 2 ? 1 : 2); P(16, hy + 2 + k, HC, k % 2 ? 1 : 2); } break;
  }
}

function hairBack(G, s, hy, HC) {
  const { R, P } = G;
  if (!s) return;
  if (s === 6) { R(11, hy - 3, 2, 10, HC); P(11, hy - 3, HC, 3); return; }
  R(9, hy - 1, 6, 1, HC); R(8, hy, 8, 7, HC);
  P(10, hy - 1, HC, 3); P(11, hy, HC, 3);
  switch (s) {
    case 2: R(7, hy + 1, 10, 10, HC); R(8, hy + 10, 8, 1, HC, 1); break;
    case 3: R(11, hy + 5, 2, 7, HC); P(11, hy + 5, ramp('#c84a4a'), 2, 1); P(12, hy + 5, ramp('#c84a4a'), 2, 1); break;
    case 4: R(10, hy - 3, 4, 2, HC); break;
    case 5: R(7, hy - 2, 10, 8, HC); G.X(7, hy - 2); G.X(16, hy - 2); for (let i = 0; i < 5; i++) P(8 + i * 2, hy + (i % 2) * 3, HC, 1, 1); break;
    case 7: R(7, hy, 10, 7, HC); R(7, hy + 6, 10, 1, HC, 1); break;
    case 8: for (let k = 0; k < 7; k++) { P(9, hy + 7 + k, HC, k % 2 ? 1 : 2); P(14, hy + 7 + k, HC, k % 2 ? 1 : 2); } break;
  }
}

// Portrait : le personnage entier, agrandi
export function drawPortrait(canvas, a, view = 'front', pose = 'stand', flip = false) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const spr = charSprite(a, view, pose, flip);
  const s = Math.floor(Math.min(canvas.width / CHAR_W, canvas.height / CHAR_H));
  g.drawImage(spr, Math.floor((canvas.width - CHAR_W * s) / 2), Math.floor((canvas.height - CHAR_H * s) / 2), CHAR_W * s, CHAR_H * s);
}

// Buste : tête et épaules
export function drawBust(canvas, a) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const spr = charSprite(a, 'front', 'stand', false);
  const y0 = Math.max(0, rigOf(a).hy - 6), w = 18, h = 18;
  const s = Math.max(1, Math.floor(Math.min(canvas.width / w, canvas.height / h)));
  g.drawImage(spr, 3, y0, w, h, Math.floor((canvas.width - w * s) / 2), canvas.height - h * s, w * s, h * s);
}

// Loup (vue de profil, tourné vers la droite)
export function wolfSprite(frame, flip) {
  const key = 'wolf' + frame + (flip ? 1 : 0);
  let c = cache.get(key);
  if (c) return c;
  const b = makeCanvas(20, 14);
  const g = b.g;
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  R(4, 5, 10, 4, '#6e6e78'); R(5, 8, 8, 1, '#9a9aa4'); R(4, 5, 10, 1, '#5a5a64');
  R(13, 3, 4, 4, '#6e6e78'); R(16, 5, 2, 2, '#8a8a94'); R(17, 5, 1, 1, '#1a1a1a');
  R(14, 2, 1, 1, '#4a4a54'); R(15, 2, 1, 1, '#4a4a54'); R(15, 4, 1, 1, '#f0d040');
  R(1, 4, 3, 2, '#5e5e68'); R(0, 3, 1, 1, '#5e5e68');
  const legs = frame ? [[5, 0], [7, 1], [11, 1], [13, 0]] : [[5, 1], [7, 0], [11, 0], [13, 1]];
  for (const [x, o] of legs) R(x, 9, 1, 3 - o, '#5a5a64');
  outline(b.c, '#262230');
  if (flip) {
    const f = makeCanvas(20, 14);
    f.g.translate(20, 0); f.g.scale(-1, 1); f.g.drawImage(b.c, 0, 0);
    c = f.c;
  } else c = b.c;
  cache.set(key, c);
  return c;
}

// Outils tenus en main
export function drawTool(g, tool, hx, hy, flip, up) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(flip ? hx - (x - hx) - w + 1 : x, y, w, h); };
  if (tool === 'spear') { R(hx, hy - 22, 1, 25, '#6b4a2e'); R(hx, hy - 26, 1, 4, '#d0d4dc'); R(hx - 1, hy - 23, 3, 1, '#9aa0a8'); return; }
  if (up) {
    R(hx, hy - 9, 1, 10, '#6b4a2e');
    if (tool === 'axe') { R(hx + 1, hy - 10, 3, 4, '#b0b4bc'); R(hx + 3, hy - 10, 1, 4, '#dfe2e8'); }
    else if (tool === 'pick') { R(hx - 3, hy - 10, 7, 1, '#9aa0a8'); R(hx - 3, hy - 9, 1, 1, '#9aa0a8'); R(hx + 3, hy - 9, 1, 1, '#9aa0a8'); }
    else if (tool === 'hoe') R(hx + 1, hy - 10, 3, 1, '#9aa0a8');
  } else {
    R(hx, hy, 8, 1, '#6b4a2e');
    if (tool === 'axe') { R(hx + 7, hy - 2, 2, 4, '#b0b4bc'); }
    else if (tool === 'pick') R(hx + 8, hy - 3, 1, 7, '#9aa0a8');
    else if (tool === 'hoe') R(hx + 8, hy, 1, 4, '#9aa0a8');
  }
}
