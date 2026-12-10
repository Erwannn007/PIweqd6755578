// Personnages en pixel art (toile 24x40, pieds en (12, 37)), style « fiche de personnages fantasy » :
// aucun contour, aplats de 2-3 tons, petites têtes, vue de 3/4 tournée vers la droite,
// plis du tissu en traînées sombres. Les races changent silhouette, tête, cornes et queue.
import { makeCanvas, outline } from './pixel.js';
import { shade, mix } from '../core/util.js';
import { HAIR_COL, EYE_COL, CLOTH, SHOES, raceOf, skinOf } from '../data/appearance.js';

const cache = new Map();
export const CHAR_W = 24, CHAR_H = 40, CHAR_AX = 12, CHAR_AY = 37;
const W = CHAR_W, H = CHAR_H, FOOT = 37;

// ---- Couleurs : 4 tons par matière (0 pli profond, 1 ombre, 2 base, 3 lumière) ----------
const rampCache = new Map();
function ramp(c) {
  let r = rampCache.get(c);
  if (!r) {
    r = [mix(shade(c, 0.5), '#1c1424', 0.3), mix(shade(c, 0.74), '#2c1c30', 0.12), c, mix(shade(c, 1.16), '#fff0d0', 0.1)];
    rampCache.set(c, r);
  }
  return r;
}
const C = {
  cream: ramp('#e4d8c0'), belt: ramp('#5a3624'), gold: ramp('#e8a43a'), steel: ramp('#9a9896'), bone: ramp('#d8b47a'),
  horn: ramp('#4a3038'), wood: ramp('#6e3e26'), leaf: ramp('#6ab83a'), red: ramp('#b8402e'), white: ramp('#ece6dc'),
  pink: ramp('#e07a9a'), straw: ramp('#d8b060'), leather: ramp('#7a4a2a'), lens: ramp('#a8dce8'), dark: ramp('#2a2228'),
};

// ---- Gabarits ---------------------------------------------------------------------------
// lg : longueur des jambes (bottes comprises), th : hauteur du torse
const RIG = { normal: { lg: 8, th: 8 }, tall: { lg: 9, th: 9 }, short: { lg: 5, th: 6 } };
export function rigOf(a) {
  const race = raceOf(a), r = RIG[race.h] || RIG.normal;
  const bovine = race.head === 'bovine';
  const ly = FOOT + 1 - r.lg, th = r.th, ty = ly - th, hh = bovine ? 6 : 5, hy = ty - hh;
  const robust = a.body === 1;
  const tw = (robust ? 7 : 5) + (race.big ? 2 : 0);
  const tx0 = 12 - Math.floor(tw / 2), tx1 = tx0 + tw - 1;
  return { hy, hh, ty, th, ly, tx0, tx1, tw, robust, race, hx0: 10, hx1: bovine ? 15 : 14 };
}
// Zone de la tête (lit, portraits)
export function headBox(a) { return { x: 4, y: rigOf(a).hy - 5, w: 16, h: 12 }; }
// Main avant (vue non retournée)
export function handPos(a, pose) {
  const r = rigOf(a);
  if (pose === 'workA') return { x: r.tx1 + 1, y: r.ty - 3 };
  if (pose === 'workB') return { x: r.tx1 + 3, y: r.ty + 2 };
  return { x: r.tx1 + 1, y: r.ty + r.th - 1 };
}

export function appKey(a) {
  return [a.race | 0, a.body, a.skin, a.hair, a.hairColor, a.eyes, a.beard, a.top, a.topColor, a.bottomColor, a.shoes, a.hat, a.hatColor, a.acc, a.accColor].join(',');
}

// ---- Grille --------------------------------------------------------------------------
// f : 1 = détail (ton fixe), 4 = tissu (reçoit des plis)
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
const hsh = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function bake(G, seed) {
  const m = makeCanvas(W, H);
  const img = m.g.createImageData(W, H), d = img.data;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : G.r[y * W + x]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x, rp = G.r[k];
    if (!rp) continue;
    let t = G.t[k];
    if (!(G.f[k] & 1)) {
      if (!at(x - 1, y) && t > 1) t = 1;                                  // côté dos dans l'ombre
      else if (!at(x, y - 1) && t === 2 && at(x + 1, y)) t = 3;          // dessus éclairé
      if ((G.f[k] & 4) && t === 2 && at(x, y - 1) === rp && hsh(x, y >> 2, seed) < 0.22) t = 1; // plis
    }
    const n = parseInt(rp[t].slice(1), 16);
    d[k * 4] = n >> 16; d[k * 4 + 1] = (n >> 8) & 255; d[k * 4 + 2] = n & 255; d[k * 4 + 3] = 255;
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
  let seed = 0; for (const ch of appKey(a)) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  c = bake(G, seed);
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
  const { hy, hh, ty, th, ly, tx0, tx1, tw, race } = rg;
  const SK = ramp(skinOf(a));
  const HC = ramp(HAIR_COL[a.hairColor] || HAIR_COL[0]);
  const TOP = ramp(CLOTH[a.topColor] || CLOTH[0]);
  const PANTS = ramp(CLOTH[a.bottomColor] || CLOTH[10]);
  const SHOE = ramp(SHOES[a.shoes] || SHOES[0]);
  const HAT = ramp(CLOTH[a.hatColor] || CLOTH[0]);
  const ACC = ramp(CLOTH[a.accColor] || CLOTH[0]);
  const EYE = ramp(EYE_COL[a.eyes] || EYE_COL[0]);
  const top = a.top | 0, head = race.head;
  const CL = 4; // drapeau tissu

  // Queue (derrière, côté dos = gauche)
  const tail = () => {
    const x = tx0 - 1, y = ly - 1;
    switch (race.tail) {
      case 'tuft': P(x, y, SK, 1); P(x - 1, y + 1, SK, 1); P(x - 2, y + 2, SK, 1); P(x - 2, y + 3, SK, 1); R(x - 3, y + 4, 2, 2, HC, 1); break;
      case 'cat': P(x, y, SK, 1); P(x - 1, y, SK, 1); P(x - 2, y - 1, SK, 1); P(x - 3, y - 2, SK, 1); P(x - 3, y - 3, SK, 2); P(x - 2, y - 4, SK, 2); break;
      case 'thick': R(x - 1, y - 1, 2, 3, SK, 1); R(x - 2, y + 1, 2, 3, SK, 1); R(x - 4, y + 3, 3, 2, SK, 1); R(x - 6, y + 5, 3, 1, SK, 1); P(x - 7, y + 6, SK, 1); R(x - 3, y + 5, 2, 1, SK, 2); break;
      case 'spade': P(x, y, SK, 1); P(x - 1, y + 1, SK, 1); P(x - 2, y + 2, SK, 1); P(x - 3, y + 3, SK, 1); P(x - 3, y + 4, SK, 1); R(x - 5, y + 5, 3, 1, SK, 2); P(x - 4, y + 6, SK, 2); P(x - 4, y + 4, SK, 2); break;
    }
  };
  if (race.tail) tail();

  // Cape : pan derrière le dos
  if (a.acc === 4) R(tx0 - 2, ty + 1, back ? tw + 3 : 3, Math.min(FOOT - 1, ly + 4) - ty, ACC, 1, CL);

  // Jambes (jambe arrière dans l'ombre)
  const lw = tw >= 7 ? 3 : 2;
  let bx = tx0, fx = tx1 - lw + 1;
  if (pose === 'walkA') { bx -= 1; fx += 1; }
  if (pose === 'walkB') { bx += 1; fx -= 1; }
  const leg = (x, t) => {
    R(x, ly, lw, FOOT - 1 - ly, PANTS, t, CL);
    R(x, FOOT - 1, lw, 2, SHOE, t); P(x + lw, FOOT, SHOE, t);
  };
  leg(bx, 1); leg(fx, 2);

  // Torse
  const body = top === 1 ? C.cream : top === 4 ? C.steel : TOP;
  R(tx0, ty, tw, th, body, 2, CL);
  switch (top) {
    case 0: // tunique : jupe + ceinture
      R(tx0, ly, tw, th > 6 ? 2 : 1, TOP, 2, CL); R(tx0, ly - 2, tw, 1, C.belt); if (!back) P(tx1 - 1, ly - 2, C.gold, 2, 1);
      break;
    case 1: // chemise + gilet
      if (back) R(tx0, ty, tw, th, TOP, 2, CL); else { R(tx0, ty, 2, th, TOP, 2, CL); P(tx1, ty + 1, TOP); R(tx1, ty + 2, 1, th - 2, TOP); }
      R(tx0, ly - 1, tw, 1, C.belt);
      break;
    case 2: { // robe longue
      for (let y = ly - 1; y < FOOT - 1; y++) { const k = Math.floor((y - ly + 1) / 3); R(tx0 - k, y, tw + k * 2, 1, TOP, 2, CL); }
      R(tx0 - 2, FOOT - 2, tw + 4, 1, TOP, 1);
      R(tx0, ty + Math.min(3, th - 3), tw, 1, ACC, 1);
      if (!back) P(12, ty, SK);
      break;
    }
    case 3: // tablier
      R(tx0, ly, tw, th > 6 ? 2 : 1, TOP, 2, CL);
      if (back) R(tx0, ly - 3, tw, 1, C.cream);
      else { R(tx0 + 1, ty + 2, tw - 1, th + 1, C.cream, 2, CL); P(tx0 + 2, ty, C.cream); P(tx0 + 2, ty + 1, C.cream); }
      break;
    case 4: // armure
      R(tx0, ly - 1, tw, 1, C.belt);
      if (!back) { R(tx0 + 2, ty + 1, tw - 3, th + 2, TOP, 2, CL); P(tx0 + 2, ly - 1, C.belt); }
      break;
    case 5: // long manteau
      R(tx0, ly, tw, Math.min(5, FOOT - 2 - ly), TOP, 2, CL);
      if (!back) { R(tx1 - 1, ty + 1, 1, th + 4, TOP, 0); for (let y = ty + 2; y < ly; y += 2) P(tx1, y, C.gold, 3, 1); }
      R(tx0, ty, tw, 1, TOP, 3);
      break;
  }

  // Bras arrière
  const SLV = top === 1 ? C.cream : top === 4 ? C.steel : TOP;
  const aw = tw >= 7 ? 2 : 1;
  const sw = pose === 'walkA' ? 1 : pose === 'walkB' ? -1 : 0;
  R(tx0 - aw, ty + 1, aw, th - 2 - sw, SLV, 1, CL); R(tx0 - aw, ty + th - 1 - sw, aw, 1, SK, 1);

  // Tête
  const hx0 = 10, hx1 = head === 'bovine' ? 15 : 14;
  R(hx0, hy, hx1 - hx0 + 1, hh, SK);
  X(hx0, hy + hh - 1);
  if (head === 'bovine') {
    X(hx1, hy);
    R(15, hy + 2, 2, 3, ramp(mix(skinOf(a), '#e8b890', 0.5))); P(16, hy + 3, SK, 0, 1);
    if (!back) { P(13, hy + 1, ramp('#d8e060'), 2, 1); P(14, hy + 2, SK, 1, 1); }
  } else if (head === 'lizard') {
    R(15, hy + 2, 2, 2, SK); P(16, hy + 3, ramp(mix(skinOf(a), '#f0e0b0', 0.4))); R(13, hy + 4, 3, 1, ramp(mix(skinOf(a), '#f0e0b0', 0.4)));
    if (!back) { P(13, hy + 1, ramp('#f0d040'), 3, 1); P(16, hy + 2, SK, 0, 1); }
  } else if (!back) {
    P(12, hy + 2, EYE, 0, 1); P(14, hy + 2, EYE, 0, 1);
    if (head === 'cat') { R(14, hy + 3, 2, 1, ramp(mix(skinOf(a), '#fff0e0', 0.55))); P(15, hy + 3, C.pink, 2, 1); }
    else P(15, hy + 2, SK, 2, 1);
    if (race.tusks) { P(14, hy + 4, C.white, 3, 1); P(12, hy + 4, C.white, 2, 1); }
  }
  if (race.scales || race.leaves) { P(11, hy + 1, SK, 1, 1); P(13, hy + 3, SK, 1, 1); }

  // Oreilles (côté dos)
  if (race.ears === 'elf') { P(10, hy + 2, SK); P(9, hy + 1, SK, 1); P(8, hy, SK, 1); }
  if (race.ears === 'orc') { P(10, hy + 2, SK); P(9, hy + 1, SK, 1); }
  if (race.ears === 'gob') { P(9, hy + 2, SK, 1); P(8, hy + 1, SK, 1); P(7, hy + 1, SK, 1); P(6, hy, SK, 1); P(15, hy + 1, SK); P(16, hy, SK); }

  // Cheveux
  const hs = a.hair | 0;
  if (head === 'lizard') { if (hs) { P(11, hy - 1, HC); P(10, hy - 2, HC); P(9, hy - 1, HC, 1); P(9, hy, HC, 1); P(9, hy + 1, HC, 1); } }
  else if (head === 'bovine') { if (hs) { R(11, hy - 1, 3, 1, HC); P(12, hy, HC); } }
  else hair(G, hs, hy, HC, back);

  // Barbe
  if (!back && a.beard && !head) {
    const b = a.beard;
    if (b === 1) R(13, hy + 3, 2, 1, HC);
    if (b === 2) { R(11, hy + 3, 4, 2, HC); P(13, hy + 3, SK, 1, 1); P(13, hy + 5, HC); P(14, hy + 5, HC); }
    if (b === 3) { R(11, hy + 3, 5, 3, HC); R(12, hy + 6, 4, 2, HC); R(13, hy + 8, 2, 2, HC); P(14, hy + 10, HC, 1); P(14, hy + 3, SK, 1, 1); }
  }

  // Couvre-chef
  switch (a.hat | 0) {
    case 1: R(8, hy, 9, 1, C.straw); R(10, hy - 2, 5, 2, C.straw); R(10, hy - 1, 5, 1, C.red, 2, 1); break;
    case 2: R(10, hy - 2, 5, 3, HAT); R(10, hy, 5, 1, HAT, 1); P(10, hy - 3, C.white); break;
    case 3:
      R(9, hy - 1, 6, hh + 1, HAT, 2, CL); P(15, hy, HAT); R(9, hy + hh, tw - 1, 2, HAT, 2, CL);
      if (!back) { R(12, hy + 1, 3, hh - 1, SK); P(12, hy + 2, EYE, 0, 1); P(14, hy + 2, EYE, 0, 1); R(12, hy + 1, 3, 1, HAT, 1); }
      break;
    case 4: R(10, hy - 2, 5, 3, C.steel); R(9, hy, 7, 1, C.steel, 1); P(10, hy - 3, C.steel, 3); if (!back) P(15, hy + 1, C.steel, 2, 1); break;
    case 5: R(10, hy - 1, 5, 1, C.leaf, 1); P(10, hy - 1, C.red, 2, 1); P(12, hy - 1, C.white, 2, 1); P(14, hy - 1, C.pink, 2, 1); break;
    case 6: R(10, hy - 2, 6, 2, HAT); P(16, hy - 1, HAT); P(13, hy - 3, HAT, 1); break;
    case 7: R(10, hy - 1, 5, 2, HAT); P(12, hy - 1, C.white, 2, 1); P(9, hy, HAT, 1); P(8, hy + 1, HAT, 1); break;
    case 8: {
      R(7, hy, 10, 1, HAT, 1);
      const cone = [[9, 7], [10, 5], [10, 5], [10, 4], [10, 3], [9, 3], [9, 2], [8, 2], [7, 2], [6, 1]];
      cone.forEach(([x, w], i) => R(x, hy - 1 - i, w, 1, HAT, 2, CL));
      P(11, hy - 4, C.gold, 3, 1); P(13, hy - 2, C.gold, 3, 1); P(9, hy - 7, C.gold, 3, 1);
      break;
    }
  }

  // Cornes, oreilles félines, bois, feuilles
  if (race.horns === 'bull') {
    for (const [x, y] of [[9, 1], [8, 1], [8, 0], [7, 0], [6, -1], [6, -2], [6, -3], [7, -4]]) P(x, hy + y, C.bone, 1);
    for (const [x, y] of [[16, 1], [17, 1], [17, 0], [18, 0], [19, -1], [19, -2], [19, -3], [18, -4]]) P(x, hy + y, C.bone, 2);
    P(9, hy + 2, SK, 1); P(8, hy + 2, SK, 1); P(16, hy + 2, SK); P(17, hy + 2, SK);
  }
  if (race.horns === 'small') { P(11, hy - 1, C.horn, 1); P(10, hy - 2, C.horn, 1); P(13, hy - 1, C.horn); P(13, hy - 2, C.horn); P(12, hy - 3, C.horn); }
  if (race.horns === 'antler') {
    for (const [x, y] of [[11, -1], [11, -2], [10, -3], [10, -4], [9, -5], [11, -5], [9, -3], [8, -4]]) P(x, hy + y, C.wood, 1);
    for (const [x, y] of [[13, -1], [13, -2], [14, -3], [14, -4], [15, -5], [13, -5], [15, -3], [16, -4], [16, -6]]) P(x, hy + y, C.wood, 2);
  }
  if (race.ears === 'cat') { P(10, hy - 1, SK, 1); P(10, hy - 2, SK, 1); P(13, hy - 1, SK); P(14, hy - 1, SK); P(14, hy - 2, SK); if (!back) P(14, hy - 1, C.pink, 1, 1); }
  if (race.leaves) { P(12, hy - 1, C.leaf, 3, 1); P(10, hy, C.leaf, 2, 1); P(16, hy - 5, C.leaf, 2, 1); P(8, hy - 5, C.leaf, 2, 1); }

  // Épaulières de l'armure
  if (top === 4) { R(tx0 - 1, ty, 2, 2, C.steel, 3); R(tx1, ty, 2, 2, C.steel, 3); }

  // Bras avant
  if (pose === 'workA') { R(tx1 + 1, ty - 2, 1, 3, SLV); P(tx1 + 1, ty - 3, SK); }
  else if (pose === 'workB') { R(tx1 + 1, ty + 1, 1, 2, SLV); R(tx1 + 2, ty + 2, 1, 1, SLV); P(tx1 + 3, ty + 2, SK); }
  else { R(tx1 + 1, ty + 1, aw, th - 2 + sw, SLV, 2, CL); R(tx1 + 1, ty + th - 1 + sw, aw, 1, SK); }

  // Accessoires
  switch (a.acc | 0) {
    case 1: if (!back && !head) { P(11, hy + 2, C.dark, 2, 1); P(12, hy + 2, C.lens, 3, 1); P(13, hy + 2, C.dark, 2, 1); P(14, hy + 2, C.lens, 3, 1); } break;
    case 2: R(tx0, ty, tw, 2, ACC, 2, CL); R(tx0 - 1, ty + 2, 1, 3, ACC, 1); break;
    case 3:
      for (let k = 0; k < th - 1; k++) P(tx1 - Math.round((k * (tw - 1)) / (th - 2)), ty + k, C.leather, 1, 1);
      R(tx0 - 2, ly - 2, 2, 3, C.leather, 1); break;
    case 4: if (!back) R(tx0, ty, tw, 1, ACC, 2); break;
    case 5: if (!back && !head) P(11, hy + 3, C.gold, 3, 1); break;
  }
  if (back && a.acc === 4) R(tx0 - 1, ty, tw + 1, Math.min(FOOT - 2, ly + 4) - ty, ACC, 2, CL);
}

function hair(G, s, hy, HC, back) {
  const { R, P } = G;
  if (!s) return;
  if (s === 6) { R(11, hy - 2, 2, 3, HC); P(12, hy - 3, HC); return; }
  if (back) R(10, hy - 1, 5, 5, HC);
  else {
    R(11, hy - 1, 4, 1, HC); R(10, hy, 5, 1, HC); R(10, hy + 1, 2, 2, HC); P(13, hy + 1, HC);
    if (s === 7) R(11, hy + 1, 4, 1, HC);
  }
  switch (s) {
    case 2: R(9, hy, 2, 8, HC); P(9, hy + 7, HC, 1); if (back) R(10, hy + 4, 5, 3, HC); break;
    case 3: R(8, hy + 1, 2, 2, HC); R(8, hy + 3, 1, 4, HC); P(9, hy + 1, ramp('#c84a4a'), 2, 1); break;
    case 4: R(9, hy - 2, 3, 2, HC); break;
    case 5: R(9, hy - 2, 6, 2, HC); R(9, hy, 2, 4, HC); P(15, hy - 1, HC); P(15, hy, HC); P(14, hy - 2, HC, 1); if (back) R(9, hy, 7, 5, HC); break;
    case 7: R(9, hy, 1, 5, HC); if (!back) R(10, hy + 3, 1, 2, HC); else R(10, hy + 4, 5, 1, HC); break;
    case 8: for (let k = 0; k < 8; k++) P(9 - (k > 5 ? 0 : 0), hy + 2 + k, HC, k % 2 ? 1 : 2); break;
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

// Buste : tête et haut du corps
export function drawBust(canvas, a) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const spr = charSprite(a, 'front', 'stand', false);
  const w = 16, h = 18, y0 = Math.max(0, rigOf(a).hy - 6);
  const s = Math.max(1, Math.floor(Math.min(canvas.width / w, canvas.height / h)));
  g.drawImage(spr, 4, y0, w, h, Math.floor((canvas.width - w * s) / 2), canvas.height - h * s, w * s, h * s);
}

// Loup (vue de profil, tourné vers la droite) : aplats sans contour
export function wolfSprite(frame, flip) {
  const key = 'wolf' + frame + (flip ? 1 : 0);
  let c = cache.get(key);
  if (c) return c;
  const b = makeCanvas(20, 14);
  const g = b.g;
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  R(4, 5, 10, 4, '#6a6670'); R(5, 8, 8, 1, '#8e8a92'); R(4, 5, 10, 1, '#56525c');
  R(13, 3, 4, 4, '#6a6670'); R(16, 5, 2, 2, '#8e8a92'); R(17, 5, 1, 1, '#1a1a1a');
  R(14, 2, 1, 1, '#4a4650'); R(15, 2, 1, 1, '#4a4650'); R(15, 4, 1, 1, '#f0d040');
  R(1, 4, 3, 2, '#5a5660'); R(0, 3, 1, 1, '#5a5660');
  const legs = frame ? [[5, 0], [7, 1], [11, 1], [13, 0]] : [[5, 1], [7, 0], [11, 0], [13, 1]];
  for (const [x, o] of legs) R(x, 9, 1, 3 - o, '#4a4650');
  if (flip) {
    const f = makeCanvas(20, 14);
    f.g.translate(20, 0); f.g.scale(-1, 1); f.g.drawImage(b.c, 0, 0);
    c = f.c;
  } else c = b.c;
  cache.set(key, c);
  return c;
}
void outline;

// Outils tenus en main
export function drawTool(g, tool, hx, hy, flip, up) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(flip ? hx - (x - hx) - w + 1 : x, y, w, h); };
  if (tool === 'spear') { R(hx, hy - 18, 1, 21, '#6e3e26'); R(hx, hy - 21, 1, 3, '#c8c4bc'); return; }
  if (up) {
    R(hx, hy - 7, 1, 8, '#6e3e26');
    if (tool === 'axe') R(hx + 1, hy - 8, 2, 3, '#b0aca6');
    else if (tool === 'pick') { R(hx - 2, hy - 8, 5, 1, '#9a9896'); }
    else if (tool === 'hoe') R(hx + 1, hy - 8, 2, 1, '#9a9896');
  } else {
    R(hx, hy, 6, 1, '#6e3e26');
    if (tool === 'axe') R(hx + 5, hy - 1, 2, 3, '#b0aca6');
    else if (tool === 'pick') R(hx + 6, hy - 2, 1, 5, '#9a9896');
    else if (tool === 'hoe') R(hx + 6, hy, 1, 3, '#9a9896');
  }
}
