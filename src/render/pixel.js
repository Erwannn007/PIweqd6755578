// Primitives de dessin pixel art (sans anticrénelage).
import { hexRgb } from '../core/util.js';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  return { c, g };
}

export function rect(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
export function px(g, x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }

export function disc(g, cx, cy, r, col) {
  g.fillStyle = col;
  for (let dy = -r; dy <= r; dy++) {
    const hw = Math.round(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
  }
}

export function ellipse(g, cx, cy, rx, ry, col) {
  g.fillStyle = col;
  for (let dy = -ry; dy <= ry; dy++) {
    const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
    g.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
  }
}

// Remplissage de polygone par balayage. col : couleur ou fonction (x, y) -> couleur|null
export function fillPoly(g, pts, col) {
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
  const n = pts.length;
  const isFn = typeof col === 'function';
  if (!isFn) g.fillStyle = col;
  for (let y = Math.floor(minY); y < Math.ceil(maxY); y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < n; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
      if ((y1 <= yc && y2 > yc) || (y2 <= yc && y1 > yc)) xs.push(x1 + ((yc - y1) * (x2 - x1)) / (y2 - y1));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.round(xs[k]), x1 = Math.round(xs[k + 1]);
      if (x1 <= x0) continue;
      if (isFn) {
        for (let x = x0; x < x1; x++) {
          const cc = col(x + 0.5, yc);
          if (cc) { g.fillStyle = cc; g.fillRect(x, y, 1, 1); }
        }
      } else g.fillRect(x0, y, x1 - x0, 1);
    }
  }
}

// Boîte isométrique : (cx, cy) centre au sol, ax/by demi-tailles en tuiles, h hauteur en px
export function isoBox(g, cx, cy, ax, by, h, top, left, right) {
  const C = (sx, sy, z) => [cx + (sx * ax - sy * by) * 16, cy + (sx * ax + sy * by) * 8 - z];
  if (left) fillPoly(g, [C(-1, 1, 0), C(1, 1, 0), C(1, 1, h), C(-1, 1, h)], left);
  if (right) fillPoly(g, [C(1, -1, 0), C(1, 1, 0), C(1, 1, h), C(1, -1, h)], right);
  if (top) fillPoly(g, [C(-1, -1, h), C(1, -1, h), C(1, 1, h), C(-1, 1, h)], top);
}

// Contour sombre de 1 px autour des pixels opaques
export function outline(c, col = '#24182a') {
  const g = c.getContext('2d', { willReadFrequently: true });
  const w = c.width, h = c.height;
  const im = g.getImageData(0, 0, w, h);
  const d = im.data;
  const out = new Uint8ClampedArray(d);
  const [r, gg, b] = hexRgb(col);
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 180;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] > 0) continue;
      if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1)) {
        out[i] = r; out[i + 1] = gg; out[i + 2] = b; out[i + 3] = 255;
      }
    }
  }
  im.data.set(out);
  g.putImageData(im, 0, 0);
}

// Transformation affine écran -> (u, v) à partir de 3 points [X, Y, u, v]
export function affine(p0, p1, p2) {
  const [x0, y0] = p0, [x1, y1] = p1, [x2, y2] = p2;
  const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  const f = (i) => {
    const q0 = p0[i], q1 = p1[i], q2 = p2[i];
    const a = ((q1 - q0) * (y2 - y0) - (q2 - q0) * (y1 - y0)) / det;
    const b = ((x1 - x0) * (q2 - q0) - (x2 - x0) * (q1 - q0)) / det;
    return [a, b, q0 - a * x0 - b * y0];
  };
  const U = f(2), V = f(3);
  return (X, Y) => [U[0] * X + U[1] * Y + U[2], V[0] * X + V[1] * Y + V[2]];
}
