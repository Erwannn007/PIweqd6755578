// Point d'entrée : relie simulation, rendu, interface et contrôles.
import { BUILDINGS, OBJECTS, FLOORS, TERRAIN_TOOLS, T } from './data/catalog.js';
import { newGameState, loadGame, saveGame, clearSave, makeVillager } from './core/state.js';
import { Sim } from './sim/sim.js';
import { endTask } from './sim/ai.js';
import { Renderer } from './render/renderer.js';
import { Input } from './input.js';
import { UI } from './ui/ui.js';
import { CHAR_AY } from './render/characters.js';
import { raceHp } from './data/appearance.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.tool = null;      // { kind: building|object|floor|terrain|demolish, type }
    this.sel = null;       // { type: villager|building, id }
    this.follow = null;
    this.hoverTile = null;
    this.lastTile = null;
    this.ghost = null;
    this.brush = false;
    const saved = loadGame();
    this.sim = new Sim(this, saved || newGameState());
    this.renderer = new Renderer(this.canvas, this);
    this.ui = new UI(this);
    this.input = new Input(this.canvas, this);
    this.centerCamera();
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
    setInterval(() => this.save(), 20000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    addEventListener('pagehide', () => this.save());
    if (!this.sim.villagers.length) this.ui.openCreator(null, true);
    else this.toast('Bon retour sur l’île !');
  }

  centerCamera() {
    const W = this.sim.world;
    const b = [...W.buildings.values()][0];
    if (b) this.renderer.centerOn(b.x + 3, b.y + 3);
    else this.renderer.centerOn(W.w / 2, W.h / 2);
  }

  loop(t) {
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    this.sim.update(dt);
    this.input.update(dt);
    const v = this.follow && this.sim.villagers.find((x) => x.id === this.follow);
    if (v) {
      const p = this.renderer.entPos(v.x, v.y);
      this.renderer.cam.x += (p.x - this.renderer.cam.x) * Math.min(1, dt * 5);
      this.renderer.cam.y += (p.y - 12 - this.renderer.cam.y) * Math.min(1, dt * 5);
    }
    this.renderer.render(dt);
    requestAnimationFrame((tt) => this.loop(tt));
  }

  save() { if (this.sim.villagers.length || this.sim.time.day > 1) saveGame(this.sim); }
  newGame() {
    clearSave();
    this.sim = new Sim(this, newGameState());
    this.renderer.terrainVer = -1;
    this.select(null);
    this.setTool(null);
    this.centerCamera();
    this.ui.openCreator(null, true);
  }

  toast(msg, kind) { this.ui.toast(msg, kind); }

  // ---------------- Ressources ----------------
  canAfford(cost = {}) { return Object.entries(cost).every(([k, n]) => this.sim.res[k] >= n); }
  pay(cost = {}) { for (const [k, n] of Object.entries(cost)) this.sim.res[k] -= n; }
  refund(cost = {}, f = 0.5) { for (const [k, n] of Object.entries(cost)) this.sim.res[k] += Math.floor(n * f); }

  // ---------------- Habitants ----------------
  createVillager(data) {
    const pos = this.sim.spawnPoint();
    const v = makeVillager(this.sim.world.nextId++, data, pos);
    this.sim.villagers.push(v);
    this.sim.assign();
    this.toast(`🎉 ${v.name} rejoint la colonie !`, 'good');
    if (!v.bed) this.toast(`${v.name.split(' ')[0]} n’a pas de lit : construisez une maison.`);
    return v;
  }
  updateVillager(v, data) {
    v.name = data.name; v.age = data.age; v.app = { ...data.app };
    if (v.job !== data.job) { v.job = data.job; v.work = 0; endTask(v, true); }
    v.traits = [...data.traits];
    const ratio = v.hp / v.maxHp;
    v.maxHp = raceHp(v.app, v.traits);
    v.hp = Math.min(v.maxHp, Math.round(ratio * v.maxHp));
    this.sim.assign();
  }
  setJob(v, job) { v.job = job; v.work = 0; endTask(v, true); this.sim.assign(); }
  onVillagerGone(v) {
    if (this.sel && this.sel.type === 'villager' && this.sel.id === v.id) this.select(null);
    if (this.follow === v.id) this.follow = null;
  }
  selectedVillager() {
    if (!this.sel || this.sel.type !== 'villager') return null;
    return this.sim.villagers.find((v) => v.id === this.sel.id) || null;
  }

  // ---------------- Sélection & outils ----------------
  select(sel) { this.sel = sel; this.ui.openInspector(sel); }
  setTool(t) {
    this.tool = t;
    this.ghost = null;
    if (t) { this.select(null); this.follow = null; }
    this.ui.updatePlacebar();
  }
  canPaint() { return this.tool && this.tool.kind !== 'building'; }
  ghostAnchor() {
    if (this.ghost) return this.ghost;
    if (this.hoverTile && this.tool && this.tool.kind === 'building') {
      const d = BUILDINGS[this.tool.type];
      return { x: this.hoverTile.x - Math.floor(d.w / 2), y: this.hoverTile.y - Math.floor(d.h / 2) };
    }
    return null;
  }

  pickVillager(wx, wy) {
    let best = null, bd = Infinity;
    for (const v of this.sim.villagers) {
      const p = this.renderer.entPos(v.x, v.y);
      if (wx < p.x - 10 || wx > p.x + 10 || wy < p.y - CHAR_AY + 6 || wy > p.y + 2) continue;
      const d = Math.abs(wy - (p.y - 14)) + Math.abs(wx - p.x);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  tap(wx, wy, ptype) {
    const r = this.renderer, W = this.sim.world;
    const t = r.worldToTile(wx, wy);
    this.lastTile = t;
    if (!this.tool) {
      const v = this.pickVillager(wx, wy);
      if (v) { this.select({ type: 'villager', id: v.id }); return; }
      const b = W.inb(t.x, t.y) && W.buildingAt(t.x, t.y);
      if (b) { this.select({ type: 'building', id: b.id }); return; }
      const o = W.inb(t.x, t.y) && W.objectAt(t.x, t.y);
      if (o && !OBJECTS[o.type].hidden) this.toast(OBJECTS[o.type].name);
      this.select(null);
      return;
    }
    if (this.tool.kind === 'building') {
      const d = BUILDINGS[this.tool.type];
      const a = { x: t.x - Math.floor(d.w / 2), y: t.y - Math.floor(d.h / 2) };
      if (ptype === 'mouse' || (this.ghost && this.ghost.x === a.x && this.ghost.y === a.y)) this.placeBuilding(this.tool.type, a.x, a.y);
      else this.ghost = a;
      this.ui.updatePlacebar();
      return;
    }
    this.applyAt(t.x, t.y, false);
  }

  confirmPlacement() {
    if (this.tool && this.tool.kind === 'building' && this.ghost) this.placeBuilding(this.tool.type, this.ghost.x, this.ghost.y);
  }

  placeBuilding(type, x, y) {
    const W = this.sim.world, d = BUILDINGS[type];
    const err = W.canPlaceBuilding(type, x, y);
    if (err) { this.toast(err, 'bad'); return; }
    if (!this.canAfford(d.cost)) { this.toast('Ressources insuffisantes', 'bad'); return; }
    this.pay(d.cost);
    W.placeBuilding(type, x, y);
    this.sim.assign();
    this.ghost = null;
    this.toast(`🏗️ ${d.name} construit(e) !`, 'good');
    this.ui.updatePlacebar();
  }

  // Erreur éventuelle de l'outil courant sur une case (null = possible)
  toolError(x, y) {
    const W = this.sim.world, t = this.tool;
    if (!t || !W.inb(x, y)) return 'Hors carte';
    if (t.kind === 'object') return W.canPlaceObject(t.type, x, y) || (this.canAfford(OBJECTS[t.type].cost) ? null : 'Ressources insuffisantes');
    if (t.kind === 'floor') return W.canFloor(t.type, x, y) || (this.canAfford(FLOORS[t.type].cost) ? null : 'Ressources insuffisantes');
    if (t.kind === 'demolish') return W.buildingAt(x, y) || W.objectAt(x, y) || W.floor[W.idx(x, y)] ? null : 'Rien à démolir';
    if (t.kind === 'terrain') {
      const i = W.idx(x, y), ter = W.terrain[i];
      const occupied = W.bldAt[i] || this.sim.villagers.some((v) => Math.floor(v.x) === x && Math.floor(v.y) === y);
      if (t.type === 'fill') {
        if (ter !== T.WATER) return 'Déjà de la terre';
        if (x < 2 || y < 2 || x >= W.w - 2 || y >= W.h - 2) return 'Trop loin';
        if (!W.landNeighbor(x, y)) return 'Doit toucher la côte';
        return this.canAfford(TERRAIN_TOOLS.fill.cost) ? null : 'Ressources insuffisantes';
      }
      if (t.type === 'grass') return ter === T.SAND && !W.bldAt[i] ? null : 'Uniquement sur le sable';
      if (t.type === 'sand') return ter === T.GRASS && !W.bldAt[i] ? null : 'Uniquement sur l’herbe';
      if (t.type === 'dig') {
        if (ter === T.WATER) return 'Déjà de l’eau';
        if (occupied || W.objAt[i]) return 'Case occupée';
        return null;
      }
    }
    return 'Impossible';
  }

  applyAt(x, y, painting) {
    const W = this.sim.world, t = this.tool;
    if (!t) return;
    const err = this.toolError(x, y);
    if (err) { if (!painting) this.toast(err, 'bad'); return; }
    if (t.kind === 'object') {
      this.pay(OBJECTS[t.type].cost);
      W.placeObject(t.type, x, y);
      if (OBJECTS[t.type].bed) this.sim.assign();
    } else if (t.kind === 'floor') {
      this.pay(FLOORS[t.type].cost);
      W.setFloor(x, y, t.type);
    } else if (t.kind === 'terrain') {
      if (t.type === 'fill') { this.pay(TERRAIN_TOOLS.fill.cost); W.setTerrain(x, y, T.SAND); }
      if (t.type === 'grass') W.setTerrain(x, y, T.GRASS);
      if (t.type === 'sand') W.setTerrain(x, y, T.SAND);
      if (t.type === 'dig') W.setTerrain(x, y, T.WATER);
    } else if (t.kind === 'demolish') {
      this.demolishAt(x, y);
    }
  }

  demolishAt(x, y) {
    const W = this.sim.world;
    const o = W.objectAt(x, y);
    const b = W.buildingAt(x, y);
    if (o && !(b && OBJECTS[o.type].hidden)) {
      const def = OBJECTS[o.type];
      if (def.res === 'wood') this.sim.res.wood += 2;
      else if (def.res === 'stone') this.sim.res.stone += 2;
      else this.refund(def.cost);
      W.removeObject(o.id);
      this.sim.assign();
      return;
    }
    if (b) { this.demolishBuilding(b.id); return; }
    if (W.floor[W.idx(x, y)]) W.setFloor(x, y, null);
  }

  demolishBuilding(id) {
    const W = this.sim.world, b = W.buildings.get(id);
    if (!b) return;
    this.refund(BUILDINGS[b.type].cost);
    W.removeBuilding(id);
    this.sim.assign();
    if (this.sel && this.sel.id === id) this.select(null);
    this.toast(`${BUILDINGS[b.type].name} démoli(e) — la moitié des matériaux récupérée.`);
  }

  expandIsland() {
    const W = this.sim.world;
    const ring = W.coastRing();
    if (!ring.length) { this.toast('L’île a atteint la taille maximale !'); return; }
    const cost = { stone: ring.length, gold: Math.ceil(ring.length / 4) };
    if (!this.canAfford(cost)) { this.toast(`Il faut ${cost.stone} 🪨 et ${cost.gold} 🪙`, 'bad'); return; }
    this.pay(cost);
    for (const t of ring) W.setTerrain(t.x, t.y, T.SAND);
    this.toast(`🌊 L’île s’agrandit de ${ring.length} cases !`, 'good');
  }
  expandCost() {
    const n = this.sim.world.coastRing().length;
    return { stone: n, gold: Math.ceil(n / 4) };
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (this.tool) this.setTool(null); else this.select(null); this.ui.closeTabs(); }
    if (k === ' ') { e.preventDefault(); this.ui.setSpeed(this.sim.speed ? 0 : 1); }
    if (k === 'i') this.ui.toggleInterior();
    if (k === '+' || k === '=') this.renderer.setScale(this.renderer.scale + 1, innerWidth / 2, innerHeight / 2);
    if (k === '-') this.renderer.setScale(this.renderer.scale - 1, innerWidth / 2, innerHeight / 2);
  }
}

window.game = new Game();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
