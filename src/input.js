// Contrôles : glisser = déplacer la caméra, pincer/molette = zoom, toucher = action.
// Avec un outil 1 case et le pinceau actif (ou clic gauche souris), glisser peint.
export class Input {
  constructor(canvas, game) {
    this.c = canvas;
    this.game = game;
    this.ptrs = new Map();
    this.keys = new Set();
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => this.cancel(e));
    canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') game.hoverTile = null; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = game.renderer;
      r.setScale(r.scale + (e.deltaY < 0 ? 1 : -1) * Math.max(1, Math.round(r.dpr / 2)), e.clientX, e.clientY);
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      this.keys.add(e.key.toLowerCase());
      game.onKey(e);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
  }

  update(dt) {
    const k = this.keys, r = this.game.renderer;
    const sp = (600 * dt * r.dpr) / r.scale;
    let dx = 0, dy = 0;
    if (k.has('arrowleft') || k.has('a') || k.has('q')) dx -= sp;
    if (k.has('arrowright') || k.has('d')) dx += sp;
    if (k.has('arrowup') || k.has('w') || k.has('z')) dy -= sp;
    if (k.has('arrowdown') || k.has('s')) dy += sp;
    if (dx || dy) { r.cam.x += dx; r.cam.y += dy; this.game.follow = null; }
  }

  down(e) {
    this.c.setPointerCapture(e.pointerId);
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = this.game.renderer;
    if (this.ptrs.size === 1) {
      const paint = this.game.canPaint() && ((e.pointerType === 'mouse' && e.button === 0) || (e.pointerType !== 'mouse' && this.game.brush));
      this.drag = { sx: e.clientX, sy: e.clientY, cx: r.cam.x, cy: r.cam.y, moved: false, type: e.pointerType, paint, last: null };
      if (paint) this.paintAt(e.clientX, e.clientY);
    } else if (this.ptrs.size === 2) {
      const [a, b] = [...this.ptrs.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: r.scale };
      this.drag = null;
    }
  }

  move(e) {
    const g = this.game, r = g.renderer;
    if (!this.ptrs.has(e.pointerId)) {
      if (e.pointerType === 'mouse') {
        const w = r.clientToWorld(e.clientX, e.clientY);
        g.hoverTile = r.worldToTile(w.x, w.y);
      }
      return;
    }
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.ptrs.size >= 2) {
      const [a, b] = [...this.ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      r.setScale(this.pinch.s * (d / this.pinch.d), (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    const dr = this.drag;
    if (!dr) return;
    if (e.pointerType === 'mouse') { const w = r.clientToWorld(e.clientX, e.clientY); g.hoverTile = r.worldToTile(w.x, w.y); }
    const dist = Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy);
    if (dist > 8) dr.moved = true;
    if (dr.paint) { this.paintAt(e.clientX, e.clientY); return; }
    if (dr.moved) {
      r.cam.x = dr.cx - ((e.clientX - dr.sx) * r.dpr) / r.scale;
      r.cam.y = dr.cy - ((e.clientY - dr.sy) * r.dpr) / r.scale;
      g.follow = null;
    }
  }

  paintAt(cx, cy) {
    const r = this.game.renderer;
    const w = r.clientToWorld(cx, cy);
    const t = r.worldToTile(w.x, w.y);
    const dr = this.drag;
    if (dr.last && dr.last.x === t.x && dr.last.y === t.y) return;
    dr.last = t;
    this.game.lastTile = t;
    this.game.applyAt(t.x, t.y, true);
  }

  up(e) {
    const dr = this.drag;
    this.ptrs.delete(e.pointerId);
    if (this.ptrs.size < 2) this.pinch = null;
    if (dr && !dr.moved && !dr.paint && this.ptrs.size === 0) {
      const w = this.game.renderer.clientToWorld(e.clientX, e.clientY);
      this.game.tap(w.x, w.y, dr.type);
    }
    if (this.ptrs.size === 0) this.drag = null;
  }
  cancel(e) { this.ptrs.delete(e.pointerId); this.drag = null; this.pinch = null; }
}
