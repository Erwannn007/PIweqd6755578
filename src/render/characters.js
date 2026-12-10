// Personnages en pixel art construits à partir de leur apparence (16x26, pieds en (8, 24)).
import { makeCanvas, outline } from './pixel.js';
import { shade } from '../core/util.js';
import { SKIN, HAIR_COL, EYE_COL, CLOTH, SHOES } from '../data/appearance.js';

const cache = new Map();
export const CHAR_W = 16, CHAR_H = 26, CHAR_AX = 8, CHAR_AY = 24;

export function appKey(a) {
  return [a.body, a.skin, a.hair, a.hairColor, a.eyes, a.beard, a.top, a.topColor, a.bottomColor, a.shoes, a.hat, a.hatColor, a.acc, a.accColor].join(',');
}

// view : 'front' | 'back' ; pose : stand | walkA | walkB | workA | workB
export function charSprite(a, view, pose, flip) {
  const key = appKey(a) + '|' + view + pose + (flip ? 1 : 0);
  let c = cache.get(key);
  if (c) return c;
  const base = makeCanvas(CHAR_W, CHAR_H);
  base.g.translate(0, 1);
  drawChar(base.g, a, view, pose);
  outline(base.c);
  if (flip) {
    const f = makeCanvas(CHAR_W, CHAR_H);
    f.g.translate(CHAR_W, 0); f.g.scale(-1, 1); f.g.drawImage(base.c, 0, 0);
    c = f.c;
  } else c = base.c;
  if (cache.size > 4000) cache.clear();
  cache.set(key, c);
  return c;
}

function drawChar(g, a, view, pose) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const P = (x, y, c) => R(x, y, 1, 1, c);
  const back = view === 'back';
  const skin = SKIN[a.skin] || SKIN[0], skD = shade(skin, 0.82);
  const hc = HAIR_COL[a.hairColor] || HAIR_COL[0], hd = shade(hc, 0.72), hl = shade(hc, 1.3);
  const top = CLOTH[a.topColor] || CLOTH[0], topD = shade(top, 0.76), topL = shade(top, 1.2);
  const pants = CLOTH[a.bottomColor] || CLOTH[10], pantsD = shade(pants, 0.78);
  const shoe = SHOES[a.shoes] || SHOES[0];
  const hatC = CLOTH[a.hatColor] || CLOTH[0], hatD = shade(hatC, 0.75);
  const accC = CLOTH[a.accColor] || CLOTH[0];
  const robust = a.body === 1;
  const tx0 = robust ? 4 : 5, tx1 = robust ? 11 : 10, tw = tx1 - tx0 + 1;
  const robe = a.top === 2, coat = a.top === 5;
  let lL = 0, rL = 0;
  if (pose === 'walkA') lL = 1;
  if (pose === 'walkB') rL = 1;

  // Cape (derrière le corps en vue de face)
  if (a.acc === 4 && !back) { R(tx0 - 2, 11, 1, 9, shade(accC, 0.8)); R(tx1 + 2, 11, 1, 9, shade(accC, 0.8)); }

  // Jambes et chaussures
  if (!robe) {
    R(5, 18, 2, 4 - lL, lL ? pantsD : pants);
    R(9, 18, 2, 4 - rL, rL ? pantsD : pants);
    R(7, 18, 2, 1, pantsD);
  }
  R(5, 22 - lL, 2, 2, shoe); R(9, 22 - rL, 2, 2, shoe);
  if (!back) { P(7, 23 - lL, shoe); P(11, 23 - rL, shoe); }
  if (robe) { R(4, 17, 8, 5, top); R(4, 21, 8, 1, topD); R(4, 17, 1, 5, topD); }

  // Torse
  const shirt = a.top === 1 ? '#ece4d2' : a.top === 4 ? '#a0a6b0' : top;
  R(tx0, 11, tw, 7, shirt);
  R(tx0, 11, 1, 7, shade(shirt, 0.82));
  if (coat) { R(tx0, 11, tw, 9, top); R(tx0, 11, 1, 9, topD); R(tx0, 11, tw, 1, topL); }
  switch (a.top) {
    case 0: R(tx0, 16, tw, 1, '#5a3a22'); if (!back) { P(8, 16, '#e0c050'); P(7, 11, topD); P(8, 11, topD); } break;
    case 1: if (back) R(tx0, 11, tw, 6, top); else { R(tx0, 11, 2, 6, top); R(tx1 - 1, 11, 2, 6, top); } R(tx0, 17, tw, 1, '#5a3a22'); break;
    case 2: R(tx0, 15, tw, 1, topD); break;
    case 3: if (!back) { R(6, 12, 4, 8, '#eee6d6'); P(6, 11, '#eee6d6'); P(9, 11, '#eee6d6'); R(6, 12, 1, 8, '#d6cebe'); } else R(tx0, 15, tw, 1, '#eee6d6'); break;
    case 4: R(tx0, 11, tw, 1, '#c8ccd4'); if (!back) { R(7, 12, 2, 6, top); P(tx0 + 1, 13, '#6e747e'); P(tx1 - 1, 13, '#6e747e'); } break;
    case 5: if (!back) { P(8, 13, '#e0c050'); P(8, 15, '#e0c050'); P(8, 17, '#e0c050'); } break;
  }

  // Bras (balancement à la marche, bras levé au travail)
  const sleeve = a.top === 1 ? '#ece4d2' : a.top === 4 ? '#8a909a' : top;
  const la = tx0 - 1, ra = tx1 + 1;
  const lSw = pose === 'walkB' ? -1 : pose === 'walkA' ? 1 : 0;
  R(la, 11, 1, 5 + lSw, shade(sleeve, 0.85)); P(la, 16 + lSw, skin);
  if (pose === 'workA') { R(ra, 7, 1, 5, sleeve); P(ra, 6, skin); }
  else if (pose === 'workB') { R(ra, 11, 2, 3, sleeve); P(ra + 1, 14, skin); }
  else { R(ra, 11, 1, 5 - lSw, sleeve); P(ra, 16 - lSw, skin); }

  // Tête
  R(4, 3, 8, 8, skin);
  g.clearRect(4, 3, 1, 1); g.clearRect(11, 3, 1, 1); g.clearRect(4, 10, 1, 1); g.clearRect(11, 10, 1, 1);
  R(4, 9, 8, 1, skD); g.clearRect(4, 9, 1, 1); g.clearRect(11, 9, 1, 1);
  if (!back) {
    const eye = EYE_COL[a.eyes] || EYE_COL[0];
    R(7, 6, 1, 2, eye); R(10, 6, 1, 2, eye);
    P(7, 6, shade(eye, 1.6)); P(10, 6, shade(eye, 1.6));
    P(9, 9, shade(skin, 0.65));
    P(5, 8, shade(skin, 0.92));
  }

  // Cheveux
  drawHair(g, R, P, a.hair, back, hc, hd, hl, skin);

  // Pilosité faciale
  if (!back && a.beard) {
    if (a.beard === 1) R(8, 8, 3, 1, hc);
    if (a.beard === 2) { R(6, 8, 6, 3, hc); P(9, 9, hd); }
    if (a.beard === 3) { R(5, 8, 7, 5, hc); R(6, 12, 5, 1, hd); P(9, 9, hd); }
  }

  // Couvre-chef
  switch (a.hat) {
    case 1: R(2, 4, 12, 1, '#e2c46a'); R(5, 1, 6, 3, '#d4b058'); R(5, 3, 6, 1, '#b8402e'); P(6, 1, '#ecd68a'); break;
    case 2: R(4, 1, 8, 4, hatC); R(4, 4, 8, 1, hatD); R(7, 0, 2, 1, '#f0ece0'); break;
    case 3: R(3, 2, 10, 3, hatC); R(3, 2, 10, 1, shade(hatC, 1.15));
      if (back) R(3, 5, 10, 7, hatC); else { R(3, 5, 2, 7, hatC); P(12, 5, hatC); R(3, 10, 2, 2, hatD); } break;
    case 4: R(4, 1, 8, 5, '#9aa0a8'); R(4, 1, 8, 1, '#c4c8d0'); R(4, 5, 8, 1, '#7a8088'); if (!back) R(9, 6, 1, 2, '#8a9098'); break;
    case 5: R(4, 3, 8, 1, '#4a8a3a'); P(5, 2, '#e8505a'); P(7, 2, '#f0d040'); P(9, 2, '#f4f0f8'); P(11, 2, '#e070b0'); break;
    case 6: R(3, 1, 8, 3, hatC); R(3, 3, 8, 1, hatD); P(6, 0, hatC); break;
    case 7: R(4, 2, 8, 3, hatC); P(6, 3, '#f0ece0'); P(9, 3, '#f0ece0'); R(2, 4, 2, 2, hatC); break;
  }

  // Accessoires
  switch (a.acc) {
    case 1: if (!back) { for (const x of [6, 8, 9, 11]) P(x, 6, '#2a2a30'); P(7, 6, '#bfe0ec'); P(10, 6, '#bfe0ec'); } break;
    case 2: R(tx0, 11, tw, 2, accC); R(tx0, 12, tw, 1, shade(accC, 0.8)); if (!back) R(tx0 + 1, 13, 1, 3, accC); break;
    case 3: for (let k = 0; k < 6; k++) P(back ? tx0 + k : tx1 - k, 11 + k, '#6a4a2a'); R(back ? tx1 : tx0 - 2, 15, 3, 3, '#7a5232'); break;
    case 4: if (back) { R(tx0 - 1, 11, tw + 2, 9, accC); R(tx0 - 1, 19, tw + 2, 1, shade(accC, 0.75)); } else R(tx0, 11, tw, 1, accC); break;
    case 5: if (!back) P(4, 8, '#f0d040'); break;
  }
}

function drawHair(g, R, P, style, back, hc, hd, hl, skin) {
  if (style === 0) return;
  if (back) {
    if (style === 6) { R(7, 0, 3, 10, hc); return; }
    if (style === 5) { R(3, 1, 10, 10, hc); for (let i = 0; i < 5; i++) P(4 + i * 2, 3 + (i % 2) * 3, hd); return; }
    if (style === 7) { R(3, 2, 10, 9, hc); R(3, 10, 10, 1, hd); return; }
    R(4, 2, 8, 9, hc); R(5, 1, 6, 1, hc); R(4, 9, 8, 1, hd);
    if (style === 2) { R(4, 11, 8, 3, hc); R(4, 13, 8, 1, hd); }
    if (style === 3) { R(7, 11, 2, 4, hc); P(7, 11, '#c84a4a'); P(8, 11, '#c84a4a'); }
    if (style === 4) { R(6, 0, 4, 2, hc); P(7, 0, hl); }
    if (style === 8) { for (let k = 0; k < 5; k++) { P(5, 11 + k, k % 2 ? hd : hc); P(10, 11 + k, k % 2 ? hd : hc); } }
    return;
  }
  if (style === 6) { R(7, 0, 3, 4, hc); P(8, 0, hl); return; }
  if (style === 5) {
    R(3, 1, 10, 4, hc); R(3, 5, 2, 4, hc); R(11, 5, 2, 2, hc);
    for (const x of [3, 6, 9, 12]) g.clearRect(x, 1, 1, 1);
    for (let i = 0; i < 5; i++) P(4 + i * 2, 2 + (i % 2), hd);
    return;
  }
  R(5, 2, 6, 1, hc); R(4, 3, 8, 2, hc); R(4, 5, 1, 2, hc); P(11, 5, hc); R(5, 5, 3, 1, hc);
  P(6, 3, hl); P(7, 3, hl);
  if (style === 2) { R(3, 4, 2, 10, hc); R(3, 13, 2, 1, hd); P(12, 5, hc); R(12, 6, 1, 4, hd); }
  if (style === 3) { R(2, 5, 2, 5, hc); P(3, 5, '#c84a4a'); P(2, 9, hd); }
  if (style === 4) { R(6, 0, 4, 2, hc); P(7, 0, hl); }
  if (style === 7) { R(3, 4, 2, 7, hc); R(11, 4, 2, 6, hc); R(3, 10, 2, 1, hd); }
  if (style === 8) { for (let k = 0; k < 9; k++) { P(3, 5 + k, k % 2 ? hd : hc); P(12, 5 + k, k % 2 ? hd : hc); } }
}

// Portrait : la tête et le buste, agrandis
export function drawPortrait(canvas, a, view = 'front', pose = 'stand', flip = false) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const spr = charSprite(a, view, pose, flip);
  const s = Math.floor(Math.min(canvas.width / CHAR_W, canvas.height / CHAR_H));
  g.drawImage(spr, Math.floor((canvas.width - CHAR_W * s) / 2), Math.floor((canvas.height - CHAR_H * s) / 2), CHAR_W * s, CHAR_H * s);
}

export function drawBust(canvas, a) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const spr = charSprite(a, 'front', 'stand', false);
  const s = Math.floor(canvas.width / 14);
  g.drawImage(spr, 1, 0, 14, 16, 0, Math.floor(canvas.height - 16 * s), 14 * s, 16 * s);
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
  outline(b.c);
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
  if (tool === 'spear') { R(hx, hy - 16, 1, 18, '#6b4a2e'); R(hx, hy - 19, 1, 3, '#d0d4dc'); return; }
  if (up) {
    R(hx, hy - 7, 1, 7, '#6b4a2e');
    if (tool === 'axe') R(hx + 1, hy - 8, 2, 3, '#b0b4bc');
    else if (tool === 'pick') { R(hx - 2, hy - 8, 5, 1, '#9aa0a8'); }
    else if (tool === 'hoe') R(hx + 1, hy - 8, 2, 1, '#9aa0a8');
  } else {
    R(hx, hy, 6, 1, '#6b4a2e');
    if (tool === 'axe') R(hx + 5, hy - 1, 2, 3, '#b0b4bc');
    else if (tool === 'pick') R(hx + 6, hy - 2, 1, 5, '#9aa0a8');
    else if (tool === 'hoe') R(hx + 6, hy, 1, 3, '#9aa0a8');
  }
}
