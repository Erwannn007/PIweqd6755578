// Rendu : le monde est dessiné à 1x dans un petit tampon, puis agrandi en pixels nets.
import { BUILDINGS, OBJECTS, TERRAIN_TOOLS } from '../data/catalog.js';
import { clamp, mix } from '../core/util.js';
import { renderTerrain, waterPattern, tileSprite } from './tiles.js';
import { objSprite, iconSprite, carrySprite, shadowSprite, glowSprite, flameDraw } from './objects.js';
import { buildingOps, drawBuildingStatic, wallH, roofRise } from './buildings.js';
import { charSprite, wolfSprite, drawTool, headBox, handPos, rigOf, CHAR_W, CHAR_AX, CHAR_AY } from './characters.js';

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.buf = document.createElement('canvas');
    this.bg = this.buf.getContext('2d');
    this.cam = { x: 0, y: 0 };
    this.scale = 2;
    this.terrain = null;
    this.terrainVer = -1;
    this.showInterior = false;
    this.time = 0;
    this.floats = [];
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  get W() { return this.game.sim.world; }
  get OX() { return this.W.h * 16; }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.dpr = dpr;
    this.canvas.width = Math.round(innerWidth * dpr);
    this.canvas.height = Math.round(innerHeight * dpr);
    this.minScale = Math.max(1, Math.round(dpr));
    this.maxScale = Math.round(7 * dpr);
    if (!this.scaleSet) { this.scale = clamp(Math.round((innerWidth < 700 ? 1.7 : 2.4) * dpr), this.minScale, this.maxScale); this.scaleSet = true; }
    this.updateBuf();
  }
  updateBuf() {
    this.bw = Math.ceil(this.canvas.width / this.scale);
    this.bh = Math.ceil(this.canvas.height / this.scale);
    this.buf.width = this.bw; this.buf.height = this.bh;
    this.bg.imageSmoothingEnabled = false;
  }
  setScale(s, cx, cy) {
    s = clamp(Math.round(s), this.minScale, this.maxScale);
    if (s === this.scale) return;
    const before = this.clientToWorld(cx, cy);
    this.scale = s;
    this.updateBuf();
    const after = this.clientToWorld(cx, cy);
    this.cam.x += before.x - after.x;
    this.cam.y += before.y - after.y;
  }
  viewLeft() { return Math.round(this.cam.x - this.bw / 2); }
  viewTop() { return Math.round(this.cam.y - this.bh / 2); }
  clientToWorld(cx, cy) { return { x: this.viewLeft() + (cx * this.dpr) / this.scale, y: this.viewTop() + (cy * this.dpr) / this.scale }; }
  worldToClient(wx, wy) { return { x: ((wx - this.viewLeft()) * this.scale) / this.dpr, y: ((wy - this.viewTop()) * this.scale) / this.dpr }; }
  worldToTile(wx, wy) { const a = (wx - this.OX) / 16, b = wy / 8; return { x: Math.floor((a + b) / 2), y: Math.floor((b - a) / 2) }; }
  tileTop(tx, ty) { return { x: this.OX + (tx - ty) * 16, y: (tx + ty) * 8 }; }
  entPos(x, y) { return { x: Math.round(this.OX + (x - y) * 16), y: Math.round((x + y) * 8) }; }
  centerOn(tx, ty) { const p = this.entPos(tx, ty); this.cam.x = p.x; this.cam.y = p.y; }
  clampCam() {
    const W = this.W;
    this.cam.x = clamp(this.cam.x, 0, (W.w + W.h) * 16);
    this.cam.y = clamp(this.cam.y, 0, (W.w + W.h) * 8);
  }
  addFloat(x, y, text, color) { this.floats.push({ x, y, text, color: color || '#fff', t: 0 }); }

  nightFactor(h) {
    if (h >= 8 && h < 18) return 0;
    if (h >= 18 && h < 21) return (h - 18) / 3;
    if (h >= 6 && h < 8) return 1 - (h - 6) / 2;
    return 1;
  }

  isOpen(b) {
    const g = this.game;
    if (this.showInterior) return true;
    if (g.sel && g.sel.type === 'building' && g.sel.id === b.id) return true;
    const v = g.selectedVillager();
    if (v && this.W.bldAt[this.W.idx(Math.floor(v.x), Math.floor(v.y))] === b.id) return true;
    return false;
  }

  render(dt) {
    this.time += dt;
    this.clampCam();
    const g = this.bg, W = this.W, sim = this.game.sim;
    const L = this.viewLeft(), Tp = this.viewTop(), bw = this.bw, bh = this.bh;
    const hour = sim.time.hour, night = this.nightFactor(hour);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.setTransform(1, 0, 0, 1, -L, -Tp);
    g.fillStyle = g.createPattern(waterPattern(Math.floor(this.time * 1.4) % 3), 'repeat');
    g.fillRect(L, Tp, bw, bh);
    if (this.terrainVer !== W.version) { this.terrain = renderTerrain(W); this.terrainVer = W.version; }
    g.drawImage(this.terrain, 0, 0);

    const sel = this.game.sel;
    if (sel && sel.type === 'building') {
      const b = W.buildings.get(sel.id);
      if (b) this.footprint(g, b.x, b.y, BUILDINGS[b.type].w, BUILDINGS[b.type].h, 'rgba(255,230,120,0.35)');
    }

    const list = [];
    const lights = [];
    const inView = (x, y, m = 64) => x > L - m && x < L + bw + m && y > Tp - m && y < Tp + bh + m * 1.5;
    for (const o of W.objects.values()) {
      const p = this.tileTop(o.x, o.y);
      if (!inView(p.x, p.y)) continue;
      const def = OBJECTS[o.type];
      if (def.light && night > 0) lights.push({ x: p.x, y: p.y + 8 - (o.type === 'lantern' ? 22 : 6), a: def.light });
      list.push({ d: o.x + o.y + 1 - (def.flat ? 0.9 : 0), f: () => this.drawObject(g, o, p) });
    }
    const T = (x, y) => this.tileTop(x, y);
    for (const b of W.buildings.values()) {
      const d = BUILDINGS[b.type];
      const p = this.tileTop(b.x, b.y);
      if (!inView(p.x, p.y, 160)) continue;
      if (d.crops) {
        b.data.crops.forEach((c, i) => {
          if (!c.s) return;
          const x = b.x + (i % d.w), y = b.y + Math.floor(i / d.w), tp = this.tileTop(x, y);
          list.push({ d: x + y + 1 - 0.5, f: () => { const s = objSprite('crop' + c.s); g.drawImage(s.c, tp.x - s.ax, tp.y + 8 - s.ay); } });
        });
      }
      if (!d.walls) continue;
      const lit = night > 0.3 && this.buildingLit(b, hour);
      if (lit) { const dp = W.doorOf(b), q = this.tileTop(dp.x, dp.y); lights.push({ x: q.x, y: q.y + 4, a: 0.9 }); }
      for (const op of buildingOps(b.type, b.x, b.y, T, this.isOpen(b), lit)) list.push({ d: op.d, f: () => op.f(g) });
    }
    for (const v of sim.villagers) {
      const p = this.entPos(v.x, v.y);
      if (!inView(p.x, p.y)) continue;
      list.push({ d: v.x + v.y, f: () => this.drawVillager(g, v, p) });
    }
    for (const w of sim.wolves) {
      const p = this.entPos(w.x, w.y);
      if (!inView(p.x, p.y)) continue;
      list.push({ d: w.x + w.y, f: () => this.drawWolf(g, w, p) });
    }
    list.sort((a, b) => a.d - b.d);
    for (const it of list) it.f();

    // Jour / nuit
    if (night > 0.01 || (hour > 16.5 && hour < 19.5)) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'multiply';
      let col = mix('#ffffff', '#3a4a8c', night * 0.82);
      if (hour > 16.5 && hour < 19.5) col = mix(col, '#ffc890', Math.sin(((hour - 16.5) / 3) * Math.PI) * 0.35);
      g.fillStyle = col;
      g.fillRect(0, 0, bw, bh);
      if (night > 0.05) {
        g.globalCompositeOperation = 'lighter';
        const gl = glowSprite();
        const flick = 0.92 + Math.sin(this.time * 9) * 0.04;
        for (const l of lights) {
          g.globalAlpha = Math.min(1, night * l.a * flick);
          g.drawImage(gl.c, l.x - L - gl.ax, l.y - Tp - gl.ay);
        }
        g.globalAlpha = 1;
      }
      g.globalCompositeOperation = 'source-over';
      g.setTransform(1, 0, 0, 1, -L, -Tp);
    }

    this.drawGhost(g);

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.buf, 0, 0, bw * this.scale, bh * this.scale);
    this.drawOverlayText(ctx, dt);
  }

  buildingLit(b, hour) {
    if (BUILDINGS[b.type].eatery) return hour >= 17 || hour < 1;
    const W = this.W;
    return this.game.sim.villagers.some((v) => !v.sleeping && W.bldAt[W.idx(Math.floor(v.x), Math.floor(v.y))] === b.id);
  }

  footprint(g, x, y, w, h, col) {
    g.fillStyle = col;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = this.tileTop(x + i, y + j);
      for (let r = 0; r < 16; r++) {
        const hw = r < 8 ? (r + 1) * 2 : (16 - r) * 2;
        g.fillRect(p.x - hw, p.y + r, hw * 2, 1);
      }
    }
  }

  drawObject(g, o, p) {
    const def = OBJECTS[o.type];
    const cx = p.x, cy = p.y + 8;
    if (def.shadow) { const s = shadowSprite(def.shadow); g.drawImage(s.c, cx - s.ax, cy - s.ay + 1); }
    let key = o.type;
    if (o.type === 'bush' && !o.data.b) key = 'bush_e';
    if (o.type === 'fence') {
      const W = this.W;
      const f = (x, y) => { const q = W.objectAt(x, y); return q && q.type === 'fence'; };
      const ax = f(o.x - 1, o.y) || f(o.x + 1, o.y), ay = f(o.x, o.y - 1) || f(o.x, o.y + 1);
      key = ax && ay ? 'fence_xy' : ax ? 'fence_x' : ay ? 'fence_y' : 'fence_p';
    }
    const s = objSprite(key);
    let ox = 0;
    if (o.data.r && OBJECTS[o.type].res) {
      const v = this.game.sim.villagers.find((vv) => vv.id === o.data.r);
      if (v && v.pose === 'work') ox = Math.round(Math.sin(this.time * 30) * 0.6);
    }
    g.drawImage(s.c, cx - s.ax + ox, cy - s.ay);
    if (def.fire) flameDraw(g, cx - 1, cy - 2, this.time);
    if (o.type === 'stove') { g.fillStyle = Math.sin(this.time * 12) > 0 ? '#ffb040' : '#ff7a2a'; g.fillRect(cx - 4, cy - 5, 2, 1); }
  }

  drawVillager(g, v, p) {
    const sel = this.game.selectedVillager() === v;
    if (sel) {
      g.fillStyle = '#ffe070';
      for (let a = 0; a < 16; a++) { const t = (a / 16) * Math.PI * 2 + this.time * 2; g.fillRect(Math.round(p.x + Math.cos(t) * 8), Math.round(p.y + Math.sin(t) * 4), 1, 1); }
    }
    if (v.sleeping && v.pose === 'bed') {
      const spr = charSprite(v.app, 'front', 'stand', true), hb = headBox(v.app);
      g.drawImage(spr, hb.x, hb.y, hb.w, hb.h, p.x - 13, p.y - 16, hb.w, hb.h);
      this.drawIcon(g, v, p.x - 4, p.y - 16);
      return;
    }
    const sh = shadowSprite(5);
    g.drawImage(sh.c, p.x - sh.ax, p.y - sh.ay);
    if (v.sleeping) {
      const spr = charSprite(v.app, 'front', 'stand', false);
      g.save(); g.translate(p.x, p.y - 3); g.rotate(-Math.PI / 2); g.drawImage(spr, -CHAR_AY + 2, -CHAR_AX); g.restore();
      this.drawIcon(g, v, p.x, p.y - 10);
      return;
    }
    let pose = 'stand', bob = 0;
    if (v.moving) { const f = Math.floor(v.animT * 7) % 4; pose = ['walkA', 'stand', 'walkB', 'stand'][f]; bob = f % 2 ? 0 : -1; }
    else if (v.pose === 'work') pose = Math.floor(v.animT * 3) % 2 ? 'workA' : 'workB';
    const spr = charSprite(v.app, v.view, pose, v.flip);
    const sit = v.pose === 'sit' ? 2 : 0;
    const x = p.x - CHAR_AX, y = p.y - CHAR_AY + bob + sit;
    if (v.hurt > 0) g.globalAlpha = 0.6;
    g.drawImage(spr, x, y);
    g.globalAlpha = 1;
    const tool = v.job === 'guard' ? 'spear' : v.tool;
    if (tool && v.view === 'front') {
      const hp = handPos(v.app, pose);
      const hx = v.flip ? x + CHAR_W - 1 - hp.x : x + hp.x;
      drawTool(g, tool, hx, y + hp.y, v.flip, pose === 'workA');
    }
    const rg = rigOf(v.app);
    if (v.carry) { const c = carrySprite(v.carry.res); g.drawImage(c.c, p.x - c.ax + (v.flip ? -8 : 8), y + rg.ty + 4 - c.ay); }
    const top = y + rg.hy - 4;
    this.drawIcon(g, v, p.x, top);
    if (v.hp < v.maxHp * 0.99 && (v.hurt > 0 || v.hp < v.maxHp * 0.6)) {
      g.fillStyle = '#3a1a1a'; g.fillRect(p.x - 6, top - 3, 12, 2);
      g.fillStyle = v.hp > v.maxHp / 2 ? '#6ad04a' : '#e05040'; g.fillRect(p.x - 6, top - 3, Math.max(1, Math.round((12 * v.hp) / v.maxHp)), 2);
    }
  }

  drawIcon(g, v, x, y) {
    const name = (v.fx && v.fx.icon) || v.icon;
    if (!name) return;
    const s = iconSprite(name);
    const bob = Math.round(Math.sin(this.time * 4 + v.id) * 1);
    g.drawImage(s.c, x - s.ax, y - s.ay + bob);
  }

  drawWolf(g, w, p) {
    const sh = shadowSprite(7);
    g.drawImage(sh.c, p.x - sh.ax, p.y - sh.ay);
    const right = (w.view === 'front' && !w.flip) || (w.view === 'back' && !w.flip);
    const spr = wolfSprite(w.moving ? Math.floor(w.animT * 8) % 2 : 0, !right);
    g.globalAlpha = w.leaving ? 0.85 : 1;
    g.drawImage(spr, p.x - 10, p.y - 13);
    g.globalAlpha = 1;
  }

  drawGhost(g) {
    const game = this.game, tool = game.tool;
    if (!tool) return;
    const W = this.W;
    const pulse = 0.25 + Math.sin(this.time * 6) * 0.08;
    if (tool.kind === 'building') {
      const a = game.ghostAnchor();
      if (!a) return;
      const d = BUILDINGS[tool.type];
      const err = W.canPlaceBuilding(tool.type, a.x, a.y) || (game.canAfford(d.cost) ? null : 'cost');
      this.footprint(g, a.x, a.y, d.w, d.h, err ? `rgba(255,70,60,${pulse + 0.15})` : `rgba(120,255,120,${pulse})`);
      g.globalAlpha = 0.72;
      const p = this.tileTop(a.x, a.y);
      drawBuildingStatic(g, tool.type, p.x, p.y);
      g.globalAlpha = 1;
      return;
    }
    const t = game.hoverTile || game.lastTile;
    if (!t || !W.inb(t.x, t.y)) return;
    const err = game.toolError(t.x, t.y);
    this.footprint(g, t.x, t.y, 1, 1, err ? `rgba(255,70,60,${pulse + 0.1})` : `rgba(120,255,120,${pulse})`);
    if (tool.kind === 'object' && !err) {
      const s = objSprite(tool.type === 'fence' ? 'fence_p' : tool.type === 'bush' ? 'bush' : tool.type);
      const p = this.tileTop(t.x, t.y);
      g.globalAlpha = 0.7; g.drawImage(s.c, p.x - s.ax, p.y + 8 - s.ay); g.globalAlpha = 1;
    } else if (tool.kind === 'floor' && !err) {
      const p = this.tileTop(t.x, t.y);
      g.globalAlpha = 0.75; g.drawImage(tileSprite(tool.type, 0), p.x - 16, p.y); g.globalAlpha = 1;
    }
  }

  drawOverlayText(ctx, dt) {
    const dpr = this.dpr;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    const v = this.game.selectedVillager();
    if (v) {
      const p = this.entPos(v.x, v.y);
      const c = this.worldToClient(p.x, p.y - CHAR_AY + rigOf(v.app).hy - 10);
      ctx.font = `700 ${12 * dpr}px system-ui, sans-serif`;
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(20,14,10,0.85)'; ctx.fillStyle = '#ffe9a8';
      ctx.strokeText(v.name, c.x * dpr, c.y * dpr); ctx.fillText(v.name, c.x * dpr, c.y * dpr);
    }
    ctx.font = `800 ${13 * dpr}px system-ui, sans-serif`;
    this.floats = this.floats.filter((f) => (f.t += dt) < 1.6);
    for (const f of this.floats) {
      const p = this.entPos(f.x, f.y);
      const c = this.worldToClient(p.x, p.y - 30);
      ctx.globalAlpha = Math.min(1, (1.6 - f.t) * 2);
      const y = (c.y - f.t * 22) * dpr;
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(20,14,10,0.85)'; ctx.fillStyle = f.color;
      ctx.strokeText(f.text, c.x * dpr, y); ctx.fillText(f.text, c.x * dpr, y);
    }
    ctx.globalAlpha = 1;
  }
}

export { TERRAIN_TOOLS, wallH, roofRise };
