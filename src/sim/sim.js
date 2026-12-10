// Simulation : temps, besoins, tâches des habitants, loups, croissance, économie.
import { SEC_PER_HOUR, BUILDINGS, OBJECTS, JOBS, T, TREE_TYPES } from '../data/catalog.js';
import { plan, runTask, endTask, dangerCheck, has } from './ai.js';
import { findPath, followPath, faceTo } from '../world/path.js';
import { chance, pick } from '../core/util.js';

export class Sim {
  constructor(game, state) {
    this.game = game;
    this.world = state.world;
    this.res = state.res;
    this.time = state.time;
    this.villagers = state.villagers;
    this.stats = state.stats || { deaths: 0, wolves: 0 };
    this.wolves = [];
    this.speed = 1;
    this.SPH = SEC_PER_HOUR;
    this.lastHour = Math.floor(this.time.hour);
    this.assign();
  }

  update(realDt) {
    if (this.speed === 0) return;
    const dt = realDt * this.speed;
    const n = Math.ceil(dt / 0.1);
    for (let i = 0; i < n; i++) this.step(dt / n);
  }

  step(dt) {
    const dh = dt / this.SPH;
    this.time.hour += dh;
    if (this.time.hour >= 24) { this.time.hour -= 24; this.time.day++; this.onNewDay(); }
    const hr = Math.floor(this.time.hour);
    if (hr !== this.lastHour) { this.lastHour = hr; this.onHour(hr); }
    for (const v of this.villagers) this.updateVillager(v, dt, dh);
    for (const w of this.wolves) this.updateWolf(w, dt);
    for (const v of [...this.villagers]) if (v.hp <= 0) this.kill(v);
    this.wolves = this.wolves.filter((w) => !w.gone && !w.dead);
  }

  updateVillager(v, dt, dh) {
    v.animT += dt;
    if (v.hurt > 0) v.hurt -= dt;
    if (v.fx) { v.fx.t -= dt; if (v.fx.t <= 0) v.fx = null; }
    v.hunger = Math.max(0, v.hunger - 4 * dh * (has(v, 'glutton') ? 1.4 : 1));
    if (!v.sleeping) v.energy = Math.max(0, v.energy - 5 * dh * (has(v, 'lazy') ? 0.85 : 1));
    v.social = Math.max(0, v.social - 2.5 * dh * (has(v, 'sociable') ? 1.5 : has(v, 'loner') ? 0.5 : 1));
    if (v.hunger <= 0) { v.hp -= 5 * dh; v.lastHurt = 'de faim'; }
    else if (v.hunger > 40 && v.energy > 20) v.hp = Math.min(v.maxHp, v.hp + 1.5 * dh);
    if (this.wolves.length) dangerCheck(this, v);
    if (!v.task) {
      if (v.cool > 0) { v.cool -= dt; v.moving = false; return; }
      v.task = plan(this, v);
    }
    if (v.task) runTask(this, v, dt);
    else v.moving = false;
  }

  // ---------------- Horloge ----------------
  onHour(h) {
    const W = this.world;
    for (const b of W.buildings.values()) {
      if (!b.data.crops) continue;
      for (const c of b.data.crops) {
        if (c.s !== 1 && c.s !== 2) continue;
        c.g += c.t ? 1.8 : 1;
        if (c.s === 1 && c.g >= 4) { c.s = 2; c.t = false; }
        else if (c.s === 2 && c.g >= 10) { c.s = 3; c.t = false; }
      }
    }
    for (const o of [...W.objects.values()]) {
      if (o.type === 'stump') { o.data.t = (o.data.t || 0) + 1; if (o.data.t >= 24) W.replaceObject(o, 'sapling'); }
      else if (o.type === 'sapling') { o.data.t = (o.data.t || 0) + 1; if (o.data.t >= 30) W.replaceObject(o, pick(TREE_TYPES)); }
      else if (o.type === 'bush' && !o.data.b) { o.data.t = (o.data.t || 0) + 1; if (o.data.t >= 14) o.data.b = 1; }
    }
    this.assign();
    const pop = this.villagers.length;
    if ((h >= 21 || h < 4) && this.time.day >= 2 && pop >= 2 && this.wolves.length < 1 + Math.floor(pop / 4) && chance(0.1)) this.spawnWolf();
  }

  onNewDay() {
    this.game.toast(`☀️ Jour ${this.time.day} sur l’île`);
    let rocks = 0;
    for (const o of this.world.objects.values()) if (o.type === 'rock') rocks++;
    if (rocks < 6 && chance(0.6)) {
      const t = this.randomFreeGrass();
      if (t) this.world.placeObject('rock', t.x, t.y);
    }
  }

  // Attribue lits (logement) et postes de travail
  assign() {
    const W = this.world;
    const beds = [...W.objects.values()].filter((o) => o.type === 'bed' && W.bldAt[W.idx(o.x, o.y)]);
    const taken = new Set();
    for (const v of this.villagers) {
      if (!v.bed) continue;
      const b = W.objects.get(v.bed);
      if (!b || b.type !== 'bed' || taken.has(v.bed) || !W.bldAt[W.idx(b.x, b.y)]) { v.bed = 0; v.home = 0; }
      else { taken.add(v.bed); v.home = W.bldAt[W.idx(b.x, b.y)]; }
    }
    for (const v of this.villagers) {
      if (v.bed) continue;
      const free = beds.find((b) => !taken.has(b.id));
      if (free) { v.bed = free.id; v.home = W.bldAt[W.idx(free.x, free.y)]; taken.add(free.id); }
    }
    const count = {};
    for (const v of this.villagers) {
      if (!v.work) continue;
      const b = W.buildings.get(v.work);
      const need = JOBS[v.job].building;
      if (!b || b.type !== need || (count[b.id] || 0) >= BUILDINGS[b.type].slots) v.work = 0;
      else count[b.id] = (count[b.id] || 0) + 1;
    }
    for (const v of this.villagers) {
      const need = JOBS[v.job].building;
      if (!need || v.work) continue;
      const b = [...W.buildings.values()].find((bb) => bb.type === need && (count[bb.id] || 0) < BUILDINGS[bb.type].slots);
      if (b) { v.work = b.id; count[b.id] = (count[b.id] || 0) + 1; }
    }
  }

  // ---------------- Économie ----------------
  addRes(res, n, ent) {
    this.res[res] += n;
    if (ent) this.float(ent, `+${n} ${({ wood: '🪵', stone: '🪨', food: '🌾', gold: '🪙' })[res]}`, '#ffffff');
  }

  trade(v) {
    const r = this.res;
    let gold = 1;
    if (r.food > 25) { r.food -= 4; gold += 5; }
    if (r.wood > 40) { r.wood -= 5; gold += 4; }
    if (r.stone > 40) { r.stone -= 5; gold += 5; }
    if (r.food < 8 && r.gold >= 6) { r.gold -= 6; r.food += 5; this.float(v, 'Achat +5 🌾', '#f4dc84'); }
    r.gold += gold;
    this.float(v, `+${gold} 🪙`, '#ffe070');
  }

  // ---------------- Requêtes spatiales ----------------
  nearestBuilding(v, pred) {
    let best = null, bd = Infinity;
    for (const b of this.world.buildings.values()) {
      if (!pred(b)) continue;
      const d = BUILDINGS[b.type];
      const dist = Math.abs(b.x + d.w / 2 - v.x) + Math.abs(b.y + d.h / 2 - v.y);
      if (dist < bd) { bd = dist; best = b; }
    }
    return best;
  }
  nearestObject(v, pred, maxD = 999) {
    let best = null, bd = maxD;
    for (const o of this.world.objects.values()) {
      if (!pred(o)) continue;
      const dist = Math.abs(o.x + 0.5 - v.x) + Math.abs(o.y + 0.5 - v.y);
      if (dist < bd) { bd = dist; best = o; }
    }
    return best;
  }
  home(v) { return v.home ? this.world.buildings.get(v.home) : null; }
  interiorTile(b) {
    const W = this.world;
    if (!W.buildings.has(b.id)) return null;
    const d = BUILDINGS[b.type];
    const door = W.doorOf(b);
    const tiles = [];
    for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
      const x = b.x + i, y = b.y + j;
      if (!W.walkable(x, y)) continue;
      const o = W.objectAt(x, y);
      if (o && (o.type === 'bed' || o.type === 'stall')) continue;
      if (d.walls && x === door.x && y === door.y && d.w * d.h > 4) continue;
      tiles.push({ x, y });
    }
    return tiles.length ? pick(tiles) : (d.walls ? door : null);
  }
  seatTaken(o, self) { return this.villagers.some((v) => v !== self && v.task && v.task.seat === o.id); }
  isIndoors(e) { return this.world.isIndoor(Math.floor(e.x), Math.floor(e.y)); }
  randomLandNear(x, y, r, outdoor) {
    const W = this.world;
    for (let k = 0; k < 25; k++) {
      const tx = x + Math.floor(Math.random() * (2 * r + 1)) - r, ty = y + Math.floor(Math.random() * (2 * r + 1)) - r;
      if (!W.walkable(tx, ty)) continue;
      if (outdoor && W.isIndoor(tx, ty)) continue;
      return { x: tx, y: ty };
    }
    return null;
  }
  randomFreeGrass() {
    const W = this.world;
    for (let k = 0; k < 60; k++) {
      const x = Math.floor(Math.random() * W.w), y = Math.floor(Math.random() * W.h);
      const i = W.idx(x, y);
      if (W.terrain[i] === T.GRASS && !W.objAt[i] && !W.bldAt[i] && !W.floor[i] &&
          !this.villagers.some((v) => Math.floor(v.x) === x && Math.floor(v.y) === y)) return { x, y };
    }
    return null;
  }
  nearestWolf(v, R) {
    let best = null, bd = R;
    for (const w of this.wolves) {
      if (w.dead || w.gone || w.leaving) continue;
      const d = Math.hypot(w.x - v.x, w.y - v.y);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }
  allyFighting(w) { return this.villagers.some((v) => v.task && v.task.name === 'fight' && v.task.steps[0].w === w); }
  fleeTile(v, w) {
    let best = null, bd = -1;
    for (let k = 0; k < 16; k++) {
      const t = this.randomLandNear(Math.floor(v.x), Math.floor(v.y), 10, true);
      if (!t) continue;
      const d = Math.hypot(t.x - w.x, t.y - w.y);
      if (d > bd) { bd = d; best = t; }
    }
    return best;
  }
  spawnPoint() {
    const W = this.world;
    for (const b of W.buildings.values()) {
      if (!BUILDINGS[b.type].beds && b.type !== 'house' && b.type !== 'manor') continue;
      const d = W.doorOf(b);
      if (W.walkable(d.x, d.y + 1)) return { x: d.x, y: d.y + 1 };
    }
    const cx = Math.floor(W.w / 2), cy = Math.floor(W.h / 2);
    for (let r = 0; r < 20; r++) for (let k = 0; k < 30; k++) {
      const x = cx + Math.floor(Math.random() * (2 * r + 1)) - r, y = cy + Math.floor(Math.random() * (2 * r + 1)) - r;
      if (W.walkable(x, y) && !W.isIndoor(x, y)) return { x, y };
    }
    return { x: cx, y: cy };
  }

  // ---------------- Mort ----------------
  kill(v) {
    v.dead = true;
    endTask(v, true);
    this.villagers.splice(this.villagers.indexOf(v), 1);
    this.stats.deaths++;
    const W = this.world;
    const cx = Math.floor(v.x), cy = Math.floor(v.y);
    outer: for (let r = 0; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (!W.canPlaceObject('grave', cx + dx, cy + dy)) { W.placeObject('grave', cx + dx, cy + dy); break outer; }
    }
    const cause = v.lastHurt || 'de ses blessures';
    this.game.toast(`☠️ ${v.name} est mort(e) ${cause}.`, 'bad');
    this.game.onVillagerGone(v);
    this.assign();
  }

  // ---------------- Loups ----------------
  shoreTiles() {
    const W = this.world, out = [];
    for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
      if (W.walkable(x, y) && !W.bldAt[W.idx(x, y)] && W.landNeighbor(x, y) &&
          (!W.isLand(x + 1, y) || !W.isLand(x - 1, y) || !W.isLand(x, y + 1) || !W.isLand(x, y - 1))) out.push({ x, y });
    }
    return out;
  }
  spawnWolf() {
    const shore = this.shoreTiles().filter((t) => this.villagers.every((v) => Math.hypot(v.x - t.x, v.y - t.y) > 8));
    if (!shore.length) return;
    const t = pick(shore);
    this.wolves.push({ id: this.world.nextId++, x: t.x + 0.5, y: t.y + 0.5, hp: 45, path: null, rp: 0, atk: 0, view: 'front', flip: false, moving: false, animT: 0, noIndoor: true });
    this.game.toast('🐺 Un loup a accosté sur l’île !', 'bad');
  }
  killWolf(w, by) {
    w.dead = true;
    this.res.food += 3;
    this.stats.wolves++;
    this.game.toast(`🛡️ ${by.name.split(' ')[0]} a abattu un loup ! (+3 🌾)`, 'good');
  }
  updateWolf(w, dt) {
    const W = this.world, h = this.time.hour;
    w.animT += dt;
    if (h >= 6 && h < 20 && !w.leaving) { w.leaving = true; w.path = null; }
    if (w.leaving) {
      if (!w.path) {
        let best = null, bd = Infinity;
        for (const t of this.shoreTiles()) { const d = Math.abs(t.x - w.x) + Math.abs(t.y - w.y); if (d < bd) { bd = d; best = t; } }
        w.path = best ? findPath(W, Math.floor(w.x), Math.floor(w.y), best.x, best.y, { noIndoor: true }) : null;
        if (!w.path) { w.gone = true; return; }
      }
      const r = followPath(W, w, dt, 2.6);
      if (r === 'done') w.gone = true;
      if (r === 'blocked') w.path = null;
      return;
    }
    let tgt = w.tgt && !w.tgt.dead && !this.isIndoors(w.tgt) ? w.tgt : null;
    w.rp -= dt;
    if (w.rp <= 0) {
      w.rp = 0.7;
      tgt = null;
      let bd = 30;
      for (const v of this.villagers) {
        if (this.isIndoors(v)) continue;
        const d = Math.hypot(v.x - w.x, v.y - w.y);
        if (d < bd) { bd = d; tgt = v; }
      }
      w.tgt = tgt;
      if (tgt) w.path = findPath(W, Math.floor(w.x), Math.floor(w.y), Math.floor(tgt.x), Math.floor(tgt.y), { adjacent: true, noIndoor: true });
      else if (!w.path || !w.path.length) {
        const t = this.randomLandNear(Math.floor(w.x), Math.floor(w.y), 6, true);
        if (t) w.path = findPath(W, Math.floor(w.x), Math.floor(w.y), t.x, t.y, { noIndoor: true });
      }
    }
    if (tgt && Math.hypot(tgt.x - w.x, tgt.y - w.y) < 1.2) {
      w.moving = false;
      faceTo(w, tgt.x, tgt.y);
      w.atk -= dt;
      if (w.atk <= 0) {
        w.atk = 1.3;
        const dmg = has(tgt, 'sturdy') ? 6 : 9;
        tgt.hp -= dmg; tgt.hurt = 0.3; tgt.lastHurt = 'sous les crocs d’un loup';
        this.float(tgt, '-' + dmg, '#ff6050');
      }
      return;
    }
    if (w.path) { if (followPath(W, w, dt, tgt ? 2.7 : 1.4) === 'blocked') w.path = null; }
    else w.moving = false;
  }

  float(ent, text, color) { this.game.renderer.addFloat(ent.x, ent.y, text, color); }
}
