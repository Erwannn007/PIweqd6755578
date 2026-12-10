// A* sur la grille (4 directions), en respectant murs et portes. Les chemins sont moins coûteux.
import { FAST_FLOORS } from '../data/catalog.js';

const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function findPath(world, sx, sy, tx, ty, o = {}) {
  const W = world.w, N = W * world.h;
  if (!world.inb(sx, sy) || !world.inb(tx, ty)) return null;
  const goal = new Uint8Array(N);
  let any = false;
  if (o.adjacent) {
    for (const [dx, dy] of D4) {
      const x = tx + dx, y = ty + dy;
      if (world.inb(x, y) && world.walkable(x, y) && !(o.noIndoor && world.isIndoor(x, y))) { goal[y * W + x] = 1; any = true; }
    }
  } else if (world.isLand(tx, ty)) { goal[ty * W + tx] = 1; any = true; }
  if (!any) return null;
  const s = sy * W + sx;
  if (goal[s]) return [];

  const g = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  // tas binaire (f, idx)
  const hf = [], hi = [];
  const push = (i, f) => {
    let k = hf.length; hf.push(f); hi.push(i);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hf[p] <= hf[k]) break;
      [hf[p], hf[k]] = [hf[k], hf[p]]; [hi[p], hi[k]] = [hi[k], hi[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = hi[0];
    const lf = hf.pop(), li = hi.pop();
    if (hf.length) {
      hf[0] = lf; hi[0] = li;
      let k = 0;
      for (;;) {
        const l = k * 2 + 1, r = l + 1;
        let m = k;
        if (l < hf.length && hf[l] < hf[m]) m = l;
        if (r < hf.length && hf[r] < hf[m]) m = r;
        if (m === k) break;
        [hf[m], hf[k]] = [hf[k], hf[m]]; [hi[m], hi[k]] = [hi[k], hi[m]];
        k = m;
      }
    }
    return top;
  };
  const h = (i) => (Math.abs((i % W) - tx) + Math.abs(((i / W) | 0) - ty)) * 0.7;

  g[s] = 0; push(s, h(s));
  let it = 0;
  const max = o.max || 6000;
  while (hf.length && it++ < max) {
    const c = pop();
    if (closed[c]) continue;
    closed[c] = 1;
    if (goal[c]) {
      const out = [];
      let k = c;
      while (k !== s) { out.push({ x: k % W, y: (k / W) | 0 }); k = came[k]; }
      return out.reverse();
    }
    const cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of D4) {
      const nx = cx + dx, ny = cy + dy;
      if (!world.inb(nx, ny)) continue;
      const ni = ny * W + nx;
      if (closed[ni]) continue;
      if (!goal[ni] && !world.walkable(nx, ny)) continue;
      if (!world.canStep(cx, cy, nx, ny, o.noIndoor)) continue;
      const cost = FAST_FLOORS.has(world.floor[ni]) ? 0.7 : 1;
      const ng = g[c] + cost;
      if (ng < g[ni]) { g[ni] = ng; came[ni] = c; push(ni, ng + h(ni)); }
    }
  }
  return null;
}

export function setDir(e, dx, dy) {
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return;
  if (Math.abs(dx) >= Math.abs(dy)) {
    if (dx > 0) { e.view = 'front'; e.flip = false; } else { e.view = 'back'; e.flip = true; }
  } else if (dy > 0) { e.view = 'front'; e.flip = true; } else { e.view = 'back'; e.flip = false; }
}

export function faceTo(e, x, y) { setDir(e, x - e.x, y - e.y); }

// Avance le long de e.path. Renvoie 'done' | 'moving' | 'blocked'
export function followPath(world, e, dt, speed) {
  let step = speed * dt;
  while (step > 0) {
    if (!e.path || e.path.length === 0) { e.moving = false; e.path = null; return 'done'; }
    const n = e.path[0];
    const cx = Math.floor(e.x), cy = Math.floor(e.y);
    if (cx !== n.x || cy !== n.y) {
      const last = e.path.length === 1;
      if ((!last && !world.walkable(n.x, n.y)) || !world.isLand(n.x, n.y) ||
          (Math.abs(cx - n.x) + Math.abs(cy - n.y) === 1 && !world.canStep(cx, cy, n.x, n.y, e.noIndoor))) {
        e.path = null; e.moving = false; return 'blocked';
      }
    }
    const tx = n.x + 0.5, ty = n.y + 0.5, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    setDir(e, dx, dy);
    if (d <= step) { e.x = tx; e.y = ty; e.path.shift(); step -= d; }
    else { e.x += (dx / d) * step; e.y += (dy / d) * step; step = 0; }
  }
  e.moving = true;
  return 'moving';
}
