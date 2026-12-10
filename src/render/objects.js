// Sprites des objets (nature, décoration, mobilier, cultures, icônes), générés en pixel art.
// Chaque sprite : { c: canvas, ax, ay } où (ax, ay) est le point posé au centre de la tuile.
import { makeCanvas, rect, px, disc, ellipse, fillPoly, isoBox, outline } from './pixel.js';
import { hash2 } from '../core/util.js';

const cache = new Map();

function S(w, h, ax, ay, draw, ol = true) {
  const { c, g } = makeCanvas(w, h);
  draw(g);
  if (ol) outline(c);
  return { c, ax, ay };
}

function leafyTree(cols, fruit) {
  const [d, m, l, hl] = cols;
  return S(32, 42, 16, 38, (g) => {
    rect(g, 14, 26, 4, 12, '#6b4a2e'); rect(g, 14, 26, 1, 12, '#563a22'); rect(g, 17, 26, 1, 12, '#80603c');
    px(g, 13, 37, '#6b4a2e'); px(g, 18, 37, '#6b4a2e');
    disc(g, 16, 17, 10, d); disc(g, 8, 21, 6, d); disc(g, 24, 21, 6, d);
    disc(g, 15, 15, 8, m); disc(g, 9, 19, 4, m); disc(g, 22, 18, 5, m);
    disc(g, 12, 12, 5, l); disc(g, 19, 12, 3, l);
    for (const [x, y] of [[10, 9], [11, 9], [12, 8], [17, 10], [18, 9], [8, 15], [21, 15]]) px(g, x, y, hl);
    if (fruit) for (const [x, y] of [[9, 18], [14, 20], [20, 16], [23, 21], [12, 14], [17, 23], [6, 22]]) { px(g, x, y, '#d8402e'); px(g, x, y - 1, '#f07050'); }
  });
}

const BUILD = {
  tree_oak: () => leafyTree(['#2f6128', '#3f7d33', '#56993f', '#78b856']),
  tree_maple: () => leafyTree(['#8a3a1e', '#bc5628', '#de7e36', '#f4ac52']),
  tree_fruit: () => leafyTree(['#2f6128', '#3f7d33', '#56993f', '#78b856'], true),
  tree_birch: () => S(26, 42, 13, 38, (g) => {
    rect(g, 12, 18, 3, 20, '#ece8de'); rect(g, 14, 18, 1, 20, '#cfc9bc');
    for (const [x, y] of [[12, 22], [14, 27], [13, 31], [12, 35], [13, 24]]) px(g, x, y, '#3a3a3a');
    disc(g, 13, 14, 8, '#5d8f2e'); disc(g, 7, 18, 5, '#5d8f2e'); disc(g, 19, 18, 5, '#5d8f2e');
    disc(g, 12, 12, 6, '#79ad3c'); disc(g, 10, 10, 3, '#9ccb52'); px(g, 16, 9, '#b4dc6a');
  }),
  tree_pine: () => S(28, 44, 14, 40, (g) => {
    rect(g, 13, 33, 3, 7, '#5a3c24');
    for (let k = 0; k < 4; k++) {
      const top = 3 + k * 7, hgt = 11, maxHw = 5 + Math.round(k * 2.3);
      for (let r = 0; r < hgt; r++) {
        const hw = Math.round(1 + ((maxHw - 1) * r) / (hgt - 1));
        rect(g, 14 - hw, top + r, hw * 2 + 1, 1, '#2a5a3c');
        rect(g, 14 - hw, top + r, hw, 1, '#357049');
        if (r % 2 === 0) px(g, 14 - hw + 1, top + r, '#4a8a5a');
      }
    }
  }),
  sapling: () => S(12, 14, 6, 12, (g) => {
    rect(g, 6, 4, 1, 8, '#5a7a2e');
    for (const [x, y] of [[4, 4], [5, 3], [7, 5], [8, 4], [5, 7], [7, 8], [6, 2]]) px(g, x, y, '#6ab04a');
  }),
  stump: () => S(16, 10, 8, 7, (g) => {
    rect(g, 3, 3, 10, 4, '#6b4a2e'); ellipse(g, 8, 3, 5, 2, '#b8875a'); px(g, 8, 3, '#8a6440'); px(g, 7, 3, '#9a7048');
  }),
  bush: () => bush(true),
  bush_e: () => bush(false),
  rock: () => S(24, 17, 12, 12, (g) => {
    fillPoly(g, [[3, 13], [2, 8], [6, 4], [12, 3], [18, 5], [21, 9], [20, 14], [10, 15]], '#7a7a84');
    fillPoly(g, [[4, 8], [7, 5], [12, 4], [17, 6], [15, 9], [8, 10]], '#9a9aa4');
    rect(g, 8, 5, 4, 1, '#babac4');
    for (const [x, y] of [[14, 11], [15, 12], [13, 12], [6, 12]]) px(g, x, y, '#5e5e68');
  }),
  flowers_red: () => flowers(['#e0403a', '#f05a4a']),
  flowers_yellow: () => flowers(['#f0c830', '#f8e060']),
  flowers_blue: () => flowers(['#4a70e0', '#7a9af0']),
  flowers_mix: () => flowers(['#e0403a', '#f0c830', '#f4f0f8', '#c060d0', '#4a70e0']),
  tallgrass: () => S(32, 20, 16, 12, (g) => {
    for (const [dx, dy] of [[-8, 0], [-2, -3], [5, -1], [9, 2], [0, 3], [-5, 3], [4, -4]]) {
      for (let k = 0; k < 4; k++) {
        const x = 16 + dx + k - 1, len = 3 + ((k * 7 + dx) & 3);
        rect(g, x, 12 + dy - len, 1, len, k % 2 ? '#4a8a30' : '#6ab04a');
      }
    }
  }, false),
  mushrooms: () => S(32, 18, 16, 10, (g) => {
    for (const [dx, dy] of [[-5, 0], [2, -2], [5, 2], [-1, 3]]) {
      const x = 16 + dx, y = 10 + dy;
      rect(g, x, y - 2, 1, 2, '#eee8dc'); rect(g, x - 1, y - 4, 3, 2, '#c83a3a'); px(g, x, y - 4, '#f4f0f0');
    }
  }),
  lantern: () => S(13, 30, 6, 27, (g) => {
    rect(g, 6, 8, 1, 19, '#4a3424'); rect(g, 5, 25, 3, 2, '#3a2a1e');
    rect(g, 4, 3, 5, 6, '#3a2a22'); rect(g, 5, 4, 3, 4, '#ffd86a'); px(g, 6, 5, '#fff4c0');
    rect(g, 4, 2, 5, 1, '#2a1e18'); px(g, 6, 1, '#2a1e18');
  }),
  campfire: () => S(22, 14, 11, 8, (g) => {
    for (let a = 0; a < 10; a++) {
      const t = (a / 10) * Math.PI * 2;
      const x = Math.round(11 + Math.cos(t) * 7), y = Math.round(8 + Math.sin(t) * 3.5);
      rect(g, x, y, 2, 2, a % 2 ? '#8a8680' : '#a8a49c');
    }
    rect(g, 6, 7, 10, 2, '#6b4a2e'); rect(g, 9, 5, 2, 6, '#80603c'); rect(g, 13, 6, 2, 4, '#5a3c24');
  }),
  fence_x: () => fence([[8, 10], [24, 18]]),
  fence_y: () => fence([[24, 10], [8, 18]]),
  fence_xy: () => fence([[8, 10], [24, 18]], [[24, 10], [8, 18]]),
  fence_p: () => S(32, 22, 16, 14, (g) => post(g, 16, 14)),
  bench: () => S(26, 18, 13, 12, (g) => {
    isoBox(g, 16.5, 10, 0.55, 0.06, 9, '#a8723f', '#8a5a32', '#704826');
    isoBox(g, 13, 12, 0.55, 0.18, 4, '#b8824e', '#8a5a32', '#704826');
  }),
  well: () => S(28, 32, 14, 24, (g) => {
    ellipse(g, 14, 22, 9, 4, '#77736c'); rect(g, 5, 16, 19, 6, '#8e8a82');
    for (const x of [7, 12, 17, 21]) rect(g, x, 17, 1, 4, '#77736c');
    ellipse(g, 14, 16, 9, 4, '#aaa69c'); ellipse(g, 14, 16, 6, 2, '#2a4a6a');
    rect(g, 5, 4, 2, 12, '#6b4a2e'); rect(g, 21, 4, 2, 12, '#6b4a2e'); rect(g, 6, 7, 16, 1, '#5a3c24');
    rect(g, 13, 8, 3, 3, '#7a5232');
    fillPoly(g, [[2, 6], [14, 0], [26, 6]], '#9a4234'); rect(g, 3, 5, 22, 1, '#7a3228');
  }),
  statue: () => S(20, 38, 10, 33, (g) => {
    isoBox(g, 10, 33, 0.36, 0.36, 7, '#b8b4a8', '#9a968a', '#86827a');
    rect(g, 8, 12, 5, 15, '#a8a49a'); rect(g, 8, 12, 1, 15, '#c8c4b8');
    disc(g, 10, 8, 3, '#b8b4a8'); px(g, 9, 7, '#d0ccc0');
    rect(g, 13, 4, 1, 9, '#a8a49a'); rect(g, 12, 2, 3, 2, '#c8c4b8');
  }),
  banner: () => S(17, 39, 4, 36, (g) => {
    rect(g, 3, 2, 2, 34, '#5a3c24'); px(g, 3, 1, '#d8b048'); px(g, 4, 1, '#d8b048');
    fillPoly(g, [[5, 4], [15, 4], [15, 19], [10, 15], [5, 19]], '#3a62a8');
    rect(g, 5, 4, 10, 2, '#2e4e88'); rect(g, 9, 8, 2, 5, '#e8c64a'); rect(g, 8, 9, 4, 1, '#e8c64a');
  }),
  signpost: () => S(20, 26, 10, 23, (g) => {
    rect(g, 9, 8, 2, 16, '#5a3c24'); rect(g, 3, 5, 14, 7, '#a8723f'); rect(g, 3, 5, 14, 1, '#c08a52');
    rect(g, 5, 7, 8, 1, '#5a3c24'); rect(g, 5, 9, 6, 1, '#5a3c24');
  }),
  flowerpot: () => S(14, 18, 7, 14, (g) => {
    fillPoly(g, [[3, 9], [11, 9], [10, 15], [4, 15]], '#c0603a'); rect(g, 3, 9, 8, 1, '#d8784a');
    for (const [x, y, c] of [[5, 6, '#e0403a'], [8, 5, '#f0c830'], [10, 7, '#c060d0'], [7, 3, '#f4f0f8']]) { rect(g, x, y + 1, 1, 3, '#3e7a2e'); px(g, x, y, c); px(g, x - 1, y, c); }
  }),
  plant: () => S(16, 22, 8, 18, (g) => {
    fillPoly(g, [[4, 13], [12, 13], [11, 19], [5, 19]], '#8a5a3a'); rect(g, 4, 13, 8, 1, '#a8723f');
    for (const [x, y, w] of [[2, 6, 4], [9, 4, 4], [5, 2, 3], [7, 8, 5], [1, 10, 4], [10, 9, 4]]) rect(g, x, y, w, 2, '#4a9a3a');
    rect(g, 7, 4, 1, 9, '#3a7a2a');
  }),
  barrel: () => S(14, 19, 7, 15, (g) => {
    rect(g, 2, 4, 10, 11, '#8a5a32'); rect(g, 2, 4, 1, 11, '#704826'); rect(g, 10, 4, 1, 11, '#a87444');
    rect(g, 2, 6, 10, 1, '#4a4a52'); rect(g, 2, 12, 10, 1, '#4a4a52');
    ellipse(g, 7, 4, 5, 2, '#a87444'); px(g, 7, 4, '#704826');
  }),
  crate: () => S(22, 22, 11, 16, (g) => {
    isoBox(g, 11, 16, 0.32, 0.32, 9, '#c08a52', '#9a6a3a', '#86582e');
    fillPoly(g, [[6, 14], [11, 16], [11, 17], [6, 15]], '#7a5030');
  }),
  grave: () => S(16, 19, 8, 15, (g) => {
    ellipse(g, 8, 15, 6, 2, '#5a8a3a');
    rect(g, 4, 4, 8, 11, '#9a968c'); px(g, 4, 4, 'rgba(0,0,0,0)');
    g.clearRect(4, 4, 1, 1); g.clearRect(11, 4, 1, 1);
    rect(g, 4, 4, 8, 1, '#b4b0a6'); rect(g, 7, 6, 2, 6, '#6e6a62'); rect(g, 6, 7, 4, 1, '#6e6a62');
  }),
  bed: () => bed('#4a72b8'),
  table: () => S(28, 24, 14, 16, (g) => {
    for (const [x, y] of [[8, 13], [14, 16], [20, 13], [14, 10]]) rect(g, x, y - 6, 1, 6, '#5a3c24');
    isoBox(g, 14, 9, 0.34, 0.34, 3, '#c08a52', '#9a6a3a', '#86582e');
    px(g, 13, 5, '#e8e0d0'); px(g, 14, 5, '#e8e0d0'); px(g, 16, 6, '#c83a3a');
  }),
  chair: () => S(18, 22, 9, 15, (g) => {
    isoBox(g, 7.5, 12, 0.06, 0.22, 14, '#a8723f', '#8a5a32', '#704826');
    for (const [x, y] of [[6, 16], [12, 16], [9, 14], [9, 18]]) rect(g, x, y - 5, 1, 5, '#5a3c24');
    isoBox(g, 9, 11, 0.22, 0.22, 2, '#b8824e', '#8a5a32', '#704826');
  }),
  chest: () => S(22, 18, 11, 12, (g) => {
    isoBox(g, 11, 12, 0.32, 0.2, 8, '#a8723f', '#7a5232', '#6a4428');
    rect(g, 5, 7, 7, 1, '#4a3020'); px(g, 8, 9, '#e8c64a'); px(g, 8, 10, '#e8c64a');
  }),
  stove: () => S(26, 34, 13, 18, (g) => {
    rect(g, 15, 2, 3, 10, '#5e5a54'); rect(g, 15, 2, 1, 10, '#77736c');
    isoBox(g, 13, 18, 0.36, 0.3, 13, '#9a968e', '#7a766e', '#66625c');
    rect(g, 7, 11, 5, 4, '#2a1a14'); rect(g, 8, 13, 3, 2, '#ff9a3a'); px(g, 9, 12, '#ffd060');
  }),
  rug: () => S(32, 16, 16, 8, (g) => {
    for (let r = 0; r < 16; r++) {
      const hw = r < 8 ? (r + 1) * 2 : (16 - r) * 2;
      for (let x = 16 - hw; x < 16 + hw; x++) {
        const m = Math.abs(x - 15.5) / 16 + Math.abs(r - 7.5) / 8;
        if (m > 0.78) continue;
        g.fillStyle = m > 0.66 ? '#8a2a2a' : m > 0.52 ? '#d8b048' : m > 0.2 ? '#a83a3a' : '#d8b048';
        g.fillRect(x, r, 1, 1);
      }
    }
  }, false),
  bookshelf: () => S(22, 30, 11, 22, (g) => {
    isoBox(g, 11, 22, 0.32, 0.14, 20, '#8a5a32', '#6a4428', '#5a3a22');
    const cols = ['#a83a3a', '#3a62a8', '#d8b040', '#3a8a4a', '#6a4aa0', '#e8e0cc'];
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4; i++) {
        const x = 7 + i * 2, y = 9 + row * 6 + Math.floor(i / 2);
        rect(g, x, y - 1, 1, 4, cols[(row * 4 + i) % cols.length]);
      }
    }
  }),
  logpile: () => S(26, 20, 13, 14, (g) => {
    for (const [x, y] of [[7, 13], [12, 15], [17, 13], [9, 9], [14, 11], [12, 6]]) {
      disc(g, x, y, 3, '#8a5a32'); disc(g, x, y, 2, '#c89868'); px(g, x, y, '#8a6440');
    }
  }),
  stoneblock: () => S(26, 22, 13, 15, (g) => {
    isoBox(g, 9, 15, 0.22, 0.22, 7, '#b0aca2', '#8e8a82', '#7a766e');
    isoBox(g, 17, 15, 0.22, 0.22, 7, '#a8a49a', '#8e8a82', '#7a766e');
    isoBox(g, 13, 11, 0.22, 0.22, 7, '#b8b4aa', '#8e8a82', '#7a766e');
  }),
  stall: () => S(32, 38, 16, 24, (g) => {
    rect(g, 6, 6, 2, 18, '#5a3c24'); rect(g, 24, 6, 2, 18, '#5a3c24');
    isoBox(g, 16, 26, 0.42, 0.2, 10, '#b8824e', '#8a5a32', '#704826');
    for (const [x, y, c] of [[11, 14, '#e0403a'], [14, 15, '#f0c830'], [18, 15, '#5a9a44'], [21, 14, '#d8783a']]) disc(g, x, y, 1, c);
    fillPoly(g, [[3, 8], [16, 1], [29, 8], [29, 11], [16, 4], [3, 11]], (x) => (Math.floor(x / 3) % 2 ? '#e8e0cc' : '#c83a3a'));
  }),
  weaponrack: () => S(24, 32, 12, 22, (g) => {
    isoBox(g, 12, 22, 0.34, 0.08, 3, '#8a5a32', '#6a4428', '#5a3a22');
    for (const x of [7, 11, 15]) { rect(g, x, 4, 1, 16, '#6b4a2e'); rect(g, x, 2, 1, 3, '#c8ccd4'); }
    rect(g, 5, 9, 14, 1, '#5a3c24');
  }),
  crop1: () => S(32, 24, 16, 16, (g) => cropDraw(g, 1), false),
  crop2: () => S(32, 24, 16, 16, (g) => cropDraw(g, 2), false),
  crop3: () => S(32, 24, 16, 16, (g) => cropDraw(g, 3), false),
};

function bush(berries) {
  return S(20, 15, 10, 12, (g) => {
    disc(g, 6, 9, 4, '#2f6a2a'); disc(g, 14, 9, 4, '#2f6a2a'); disc(g, 10, 7, 5, '#2f6a2a');
    disc(g, 9, 6, 3, '#46923a'); disc(g, 14, 8, 2, '#46923a'); px(g, 8, 4, '#64b04e');
    if (berries) for (const [x, y] of [[5, 9], [9, 10], [13, 7], [15, 10], [11, 5], [7, 6]]) px(g, x, y, '#d83a5a');
  });
}

function flowers(colors) {
  return S(32, 18, 16, 10, (g) => {
    const pts = [[-9, 0], [-4, -3], [1, -1], [6, -4], [9, 1], [-2, 3], [4, 3], [-6, -1]];
    pts.forEach(([dx, dy], i) => {
      const x = 16 + dx, y = 10 + dy, c = colors[i % colors.length];
      px(g, x, y + 1, '#3e7a2e'); px(g, x, y + 2, '#3e7a2e');
      px(g, x - 1, y, c); px(g, x + 1, y, c); px(g, x, y - 1, c); px(g, x, y, '#f8e070');
    });
  }, false);
}

function post(g, x, y) { rect(g, x - 1, y - 9, 2, 9, '#7a5232'); px(g, x - 1, y - 9, '#9a6a40'); }
function fence(...lines) {
  return S(32, 22, 16, 14, (g) => {
    for (const [[x0, y0], [x1, y1]] of lines) {
      for (let t = 0; t <= 16; t++) {
        const x = Math.round(x0 + ((x1 - x0) * t) / 16), y = Math.round(y0 + ((y1 - y0) * t) / 16);
        px(g, x, y - 3, '#9a6a40'); px(g, x, y - 7, '#a87444');
      }
      post(g, x0, y0); post(g, x1, y1);
    }
  });
}

function bed(blanket) {
  return S(34, 26, 17, 17, (g) => {
    isoBox(g, 10.3, 13.6, 0.04, 0.3, 11, '#8a5a32', '#704826', '#5e3c22');
    isoBox(g, 17, 17, 0.42, 0.28, 5, '#efe8da', '#8a5a32', '#704826');
    isoBox(g, 19, 18, 0.3, 0.29, 6, blanket, '#36589a', '#2c4a84');
    isoBox(g, 12.5, 14.4, 0.1, 0.2, 7, '#ffffff', '#dcd4c4', '#c8c0b0');
  });
}

function cropDraw(g, stage) {
  const pos = [[-9, 0], [0, -4], [9, 0], [0, 4], [-4, -2], [4, 2], [4, -2], [-4, 2], [0, 0]];
  for (const [dx, dy] of pos) {
    const x = 16 + dx, y = 16 + dy;
    if (stage === 1) { px(g, x, y, '#4a7a2a'); px(g, x + 1, y, '#5a3a22'); }
    else if (stage === 2) { rect(g, x, y - 3, 1, 3, '#5aa040'); px(g, x - 1, y - 2, '#7cc456'); px(g, x + 1, y - 3, '#7cc456'); }
    else {
      rect(g, x, y - 7, 1, 7, '#b8943a'); rect(g, x - 1, y - 9, 2, 3, '#e8c860'); px(g, x, y - 10, '#f4dc84');
      px(g, x + 1, y - 5, '#c8a040');
    }
  }
}

export function objSprite(key) {
  let s = cache.get(key);
  if (!s) { s = BUILD[key](); cache.set(key, s); }
  return s;
}
export const hasSprite = (key) => !!BUILD[key];

// --- Icônes au-dessus des têtes ---
const ICONS = {
  zzz: (g) => { rect(g, 3, 2, 4, 1, '#3a5aa8'); px(g, 5, 3, '#3a5aa8'); px(g, 4, 4, '#3a5aa8'); rect(g, 3, 5, 4, 1, '#3a5aa8'); },
  talk: (g) => { rect(g, 2, 3, 6, 1, '#6a6a7a'); rect(g, 2, 5, 4, 1, '#6a6a7a'); },
  dots: (g) => { px(g, 2, 4, '#6a6a7a'); px(g, 4, 4, '#6a6a7a'); px(g, 6, 4, '#6a6a7a'); },
  heart: (g) => { rect(g, 2, 3, 2, 1, '#e0405a'); rect(g, 5, 3, 2, 1, '#e0405a'); rect(g, 2, 4, 5, 1, '#e0405a'); rect(g, 3, 5, 3, 1, '#e0405a'); px(g, 4, 6, '#e0405a'); },
  food: (g) => { rect(g, 4, 2, 1, 5, '#b8943a'); rect(g, 3, 2, 3, 2, '#e8c860'); px(g, 2, 5, '#b8943a'); px(g, 6, 5, '#b8943a'); },
  coin: (g) => { disc(g, 4, 4, 2, '#e8c64a'); px(g, 4, 4, '#b89428'); },
  mug: (g) => { rect(g, 2, 3, 4, 4, '#b8824e'); rect(g, 2, 2, 4, 1, '#f4f0e8'); px(g, 6, 4, '#b8824e'); px(g, 6, 5, '#b8824e'); },
  fear: (g) => { rect(g, 4, 1, 1, 4, '#e04030'); px(g, 4, 6, '#e04030'); },
  angry: (g) => { px(g, 2, 2, '#e04030'); px(g, 6, 2, '#e04030'); px(g, 3, 3, '#e04030'); px(g, 5, 3, '#e04030'); px(g, 3, 5, '#e04030'); px(g, 5, 5, '#e04030'); px(g, 2, 6, '#e04030'); px(g, 6, 6, '#e04030'); },
  berry: (g) => { disc(g, 4, 4, 2, '#d83a5a'); px(g, 4, 1, '#4a9a3a'); },
};
export function iconSprite(name) {
  const key = 'icon:' + name;
  let s = cache.get(key);
  if (!s) {
    const { c, g } = makeCanvas(11, 12);
    rect(g, 1, 1, 9, 8, '#fbf6ea'); px(g, 4, 9, '#fbf6ea'); px(g, 5, 9, '#fbf6ea'); px(g, 5, 10, '#fbf6ea');
    g.save(); g.translate(1, 1); ICONS[name](g); g.restore();
    outline(c, '#3a2c24');
    s = { c, ax: 5, ay: 11 };
    cache.set(key, s);
  }
  return s;
}

export function carrySprite(res) {
  const key = 'carry:' + res;
  let s = cache.get(key);
  if (!s) {
    s = S(10, 9, 5, 8, (g) => {
      if (res === 'wood') { rect(g, 1, 3, 8, 3, '#8a5a32'); px(g, 1, 4, '#c89868'); rect(g, 2, 1, 6, 2, '#a8723f'); }
      else if (res === 'stone') { disc(g, 5, 5, 3, '#9a9aa4'); px(g, 4, 3, '#c4c4cc'); }
      else { rect(g, 2, 2, 6, 6, '#d8c08a'); rect(g, 3, 1, 4, 1, '#b8943a'); px(g, 5, 4, '#a07a3a'); }
    });
    cache.set(key, s);
  }
  return s;
}

export function shadowSprite(r) {
  const key = 'shadow:' + r;
  let s = cache.get(key);
  if (!s) {
    const { c, g } = makeCanvas(r * 2 + 3, r + 3);
    ellipse(g, r + 1, Math.floor(r / 2) + 1, r, Math.max(1, Math.floor(r / 2)), 'rgba(20,30,20,0.28)');
    s = { c, ax: r + 1, ay: Math.floor(r / 2) + 1 };
    cache.set(key, s);
  }
  return s;
}

// Lueur en anneaux (style pixel) pour l'éclairage nocturne
export function glowSprite() {
  let s = cache.get('glow');
  if (!s) {
    const { c, g } = makeCanvas(81, 49);
    for (const [r, a] of [[40, 0.08], [30, 0.1], [20, 0.13], [11, 0.18]]) ellipse(g, 40, 24, r, Math.round(r * 0.6), `rgba(255,170,80,${a})`);
    s = { c, ax: 40, ay: 24 };
    cache.set('glow', s);
  }
  return s;
}

export function flameDraw(g, x, y, t) {
  const f = Math.floor(t * 8);
  for (let i = 0; i < 6; i++) {
    const r = hash2(i, f, 3);
    const dx = Math.round((r - 0.5) * 6), h = 2 + Math.floor(hash2(i, f, 4) * 5);
    g.fillStyle = '#e0401a'; g.fillRect(x + dx, y - h, 2, h);
    g.fillStyle = '#ff9a2a'; g.fillRect(x + dx, y - h + 1, 1, h - 1);
    if (h > 4) { g.fillStyle = '#ffe070'; g.fillRect(x + dx, y - 2, 1, 2); }
  }
}
