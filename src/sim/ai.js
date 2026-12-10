// IA des habitants : un planificateur choisit une tâche selon les besoins et l'heure,
// chaque tâche est une suite d'étapes simples (aller, attendre, agir, combattre).
import { BUILDINGS, OBJECTS, JOB_RES, RES_INFO, TREE_TYPES } from '../data/catalog.js';
import { findPath, followPath, faceTo } from '../world/path.js';
import { pick, chance } from '../core/util.js';
import { raceOf } from '../data/appearance.js';

export const has = (v, t) => v.traits.includes(t);

export function isSleepTime(v, h) {
  const [s, e] = has(v, 'early') ? [21, 5] : has(v, 'nightowl') ? [1, 9] : [22, 6];
  return s < e ? h >= s && h < e : h >= s || h < e;
}
export function isWorkTime(v, h) {
  let s = 8, e = 17;
  if (has(v, 'early')) { s = 7; e = 16; }
  if (has(v, 'nightowl')) { s = 11; e = 20; }
  if (has(v, 'lazy')) e -= 1;
  return h >= s && h < e;
}
export const workSpeed = (v) => (has(v, 'hardworking') ? 1.3 : has(v, 'lazy') ? 0.75 : 1) * (raceOf(v.app).bonus[v.job] || 1);

const go = (to, opts = {}) => ({ k: 'go', to, opts });
const wait = (hours, o = {}) => ({ k: 'wait', hours, ...o });
const act = (fn) => ({ k: 'do', fn });
const mk = (name, label, steps, extra = {}) => ({ name, label, steps, i: 0, t: 0, kind: 'normal', ...extra });

export function endTask(v, ok) {
  const T = v.task;
  if (!T) return;
  v.task = null; v.path = null; v.icon = null; v.pose = 'stand'; v.sleeping = false; v.tool = null; v.moving = false;
  if (!ok) { v.cool = 0.5; v.fails = (v.fails || 0) + 1; } else v.fails = 0;
  if (T.onEnd) T.onEnd(v, ok);
}

function addCarry(v, res, n) {
  if (v.carry && v.carry.res === res) v.carry.n += n;
  else v.carry = { res, n };
}

export function runTask(sim, v, dt) {
  const T = v.task;
  if (T.i >= T.steps.length) { endTask(v, true); return; }
  const s = T.steps[T.i];
  v.act = s.label || T.label;
  if (s.k === 'go') {
    if (!T.moving) {
      const tgt = typeof s.to === 'function' ? s.to(v) : s.to;
      if (!tgt) { endTask(v, false); return; }
      const p = findPath(sim.world, Math.floor(v.x), Math.floor(v.y), tgt.x, tgt.y, { adjacent: tgt.adj || s.opts.adjacent });
      if (!p) { endTask(v, false); return; }
      v.path = p; T.moving = true;
    }
    const speed = (s.opts.run ? 3.2 : 2.1) * (v.hp < 30 ? 0.7 : 1);
    const r = followPath(sim.world, v, dt, speed);
    if (r === 'blocked') { T.moving = false; T.blocked = (T.blocked || 0) + 1; if (T.blocked > 4) endTask(v, false); return; }
    if (r === 'done') { T.moving = false; T.i++; T.t = 0; }
    return;
  }
  v.moving = false;
  if (s.k === 'wait') {
    v.pose = s.pose || 'stand'; v.icon = s.icon || null; v.tool = s.tool || null; v.sleeping = !!s.sleep;
    if (s.face) faceTo(v, s.face.x, s.face.y);
    const dh = dt / sim.SPH;
    if (s.tick) s.tick(v, dh);
    T.t += dh;
    const need = s.hours == null ? Infinity : s.work ? s.hours / workSpeed(v) : s.hours;
    if (T.t >= need || (s.until && s.until(v))) {
      T.i++; T.t = 0; v.icon = null; v.pose = 'stand'; v.tool = null; v.sleeping = false;
    }
    return;
  }
  if (s.k === 'do') {
    const r = s.fn(v);
    if (v.task !== T) return;
    if (r === false) { endTask(v, false); return; }
    T.i++;
    return;
  }
  if (s.k === 'fight') fightStep(sim, v, T, s, dt);
}

// ---------------- Planification ----------------
export function plan(sim, v) {
  const h = sim.time.hour;
  const wt = isWorkTime(v, h);
  if (v.fails >= 3) { v.fails = 0; return leisureTask(sim, v); }
  if (v.carry && (v.carry.n >= 6 || !wt || JOB_RES[v.job] !== v.carry.res)) return deliverTask(sim, v);
  if (v.hunger < 35) {
    if (sim.res.food >= 1) return eatTask(sim, v);
    const f = forageTask(sim, v);
    if (f) return f;
  }
  if (v.energy < 15 || isSleepTime(v, h)) return sleepTask(sim, v);
  if (wt) {
    const t = workTask(sim, v);
    if (t) return t;
  }
  return leisureTask(sim, v);
}

function deliverTask(sim, v) {
  const st = sim.nearestBuilding(v, (b) => BUILDINGS[b.type].storage);
  const dep = () => { if (v.carry) { sim.addRes(v.carry.res, v.carry.n, v); v.carry = null; } };
  if (!st) return mk('deliver', 'Dépose ses ressources en tas', [act(dep), wait(0.1)]);
  const res = RES_INFO[v.carry.res].name.toLowerCase();
  return mk('deliver', `Apporte du ${res} à l’entrepôt`, [go(() => sim.interiorTile(st)), wait(0.15), act(dep)]);
}

function eatTask(sim, v) {
  const tav = sim.nearestBuilding(v, (b) => BUILDINGS[b.type].eatery);
  const place = tav || sim.nearestBuilding(v, (b) => BUILDINGS[b.type].storage) || sim.home(v);
  const steps = [];
  if (place) steps.push(go(() => sim.interiorTile(place)));
  steps.push(wait(0.35, { pose: 'sit', icon: 'food' }));
  steps.push(act(() => {
    if (sim.res.food < 1) return false;
    sim.res.food -= 1;
    v.hunger = Math.min(100, v.hunger + (tav ? 75 : 60));
    if (tav) v.social = Math.min(100, v.social + 10);
  }));
  return mk('eat', tav ? 'Mange à la taverne' : 'Mange un morceau', steps);
}

function forageTask(sim, v) {
  const b = sim.nearestObject(v, (o) => o.type === 'bush' && o.data.b, 40);
  if (!b) return null;
  return mk('forage', 'Cueille des baies', [
    go({ x: b.x, y: b.y, adj: true }), act(() => faceTo(v, b.x + 0.5, b.y + 0.5)),
    wait(0.4, { pose: 'work', icon: 'berry' }),
    act(() => { if (!b.data.b) return false; b.data.b = 0; b.data.t = 0; v.hunger = Math.min(100, v.hunger + 35); }),
  ]);
}

function sleepTask(sim, v) {
  const bed = v.bed && sim.world.objects.get(v.bed);
  const tick = (rate) => (vv, dh) => { vv.energy = Math.min(100, vv.energy + rate * dh); vv.hp = Math.min(vv.maxHp, vv.hp + 3 * dh); };
  const until = (vv) => (vv.energy >= 99 && !isSleepTime(vv, sim.time.hour)) || vv.hunger < 12;
  if (bed) return mk('sleep', 'Dort', [go({ x: bed.x, y: bed.y }), wait(null, { pose: 'bed', sleep: true, icon: 'zzz', tick: tick(13), until })]);
  const fire = sim.nearestObject(v, (o) => o.type === 'campfire', 30);
  const steps = [];
  if (fire) steps.push(go({ x: fire.x, y: fire.y, adj: true }));
  steps.push(wait(null, { pose: 'ground', sleep: true, icon: 'zzz', tick: tick(9), until }));
  return mk('sleep', 'Dort à la belle étoile (sans lit)', steps);
}

function workTask(sim, v) {
  switch (v.job) {
    case 'farmer': return farmTask(sim, v);
    case 'woodcutter': return chopTask(sim, v);
    case 'miner': return mineTask(sim, v);
    case 'merchant': return tradeTask(sim, v);
    case 'guard': return patrolTask(sim, v);
    default: return null;
  }
}

function farmTask(sim, v) {
  const f = v.work && sim.world.buildings.get(v.work);
  if (!f || f.type !== 'farm') return null;
  const d = BUILDINGS.farm, crops = f.data.crops;
  const free = (i) => !crops[i].r || crops[i].r === v.id;
  const find = (pred) => crops.map((c, i) => i).filter((i) => free(i) && pred(crops[i]));
  let mode = 'harvest', cand = find((c) => c.s === 3);
  if (!cand.length) { mode = 'plant'; cand = find((c) => c.s === 0); }
  if (!cand.length) { mode = 'tend'; cand = find((c) => (c.s === 1 || c.s === 2) && !c.t); }
  if (!cand.length) return mk('farmidle', 'Surveille les cultures', [go(() => sim.interiorTile(f)), wait(0.5)]);
  const i = pick(cand), c = crops[i];
  c.r = v.id;
  const x = f.x + (i % d.w), y = f.y + Math.floor(i / d.w);
  const label = { harvest: 'Récolte le blé', plant: 'Sème des graines', tend: 'Arrose les cultures' }[mode];
  return mk('farm', label, [
    go({ x, y }),
    wait(mode === 'harvest' ? 0.5 : 0.4, { pose: 'work', tool: 'hoe', work: true }),
    act(() => {
      if (!sim.world.buildings.has(f.id)) return false;
      if (mode === 'harvest' && c.s === 3) { c.s = 0; c.g = 0; c.t = false; addCarry(v, 'food', 2); sim.float(v, '+2 🌾', '#f4dc84'); }
      else if (mode === 'plant' && c.s === 0) { c.s = 1; c.g = 0; }
      else if (mode === 'tend' && c.s > 0 && c.s < 3) c.t = true;
    }),
  ], { onEnd: () => { if (c.r === v.id) c.r = 0; } });
}

function plantTask(sim, v) {
  const W = sim.world;
  const base = (v.work && W.buildings.get(v.work)) || { x: Math.floor(v.x), y: Math.floor(v.y) };
  for (let k = 0; k < 20; k++) {
    const x = base.x + Math.floor(Math.random() * 13) - 6, y = base.y + Math.floor(Math.random() * 13) - 6;
    if (!W.isLand(x, y) || W.terrain[W.idx(x, y)] !== 2 || W.objAt[W.idx(x, y)] || W.bldAt[W.idx(x, y)] || W.floor[W.idx(x, y)]) continue;
    return mk('plant', 'Plante un jeune arbre', [go({ x, y }), wait(0.3, { pose: 'work', tool: 'hoe', work: true }),
      act(() => { if (W.canPlaceObject('sapling', x, y)) W.placeObject('sapling', x, y); else return false; })]);
  }
  return null;
}

function chopTask(sim, v) {
  const W = sim.world;
  let trees = 0;
  for (const o of W.objects.values()) if (OBJECTS[o.type].res === 'wood') trees++;
  if (trees < 14 && chance(0.2)) { const p = plantTask(sim, v); if (p) return p; }
  const t = sim.nearestObject(v, (o) => OBJECTS[o.type].res === 'wood' && !o.data.r, 40);
  if (!t) return plantTask(sim, v);
  t.data.r = v.id;
  return mk('chop', 'Abat un arbre', [
    go({ x: t.x, y: t.y, adj: true }), act(() => faceTo(v, t.x + 0.5, t.y + 0.5)),
    wait(1.0, { pose: 'work', tool: 'axe', work: true, until: () => !W.objects.has(t.id) }),
    act(() => {
      if (!W.objects.has(t.id) || !OBJECTS[t.type].res) return false;
      W.replaceObject(t, 'stump');
      addCarry(v, 'wood', 5); sim.float(v, '+5 🪵', '#e0b080');
    }),
  ], { onEnd: () => { if (t.data && t.data.r === v.id) delete t.data.r; } });
}

function mineTask(sim, v) {
  const W = sim.world;
  const r = sim.nearestObject(v, (o) => o.type === 'rock' && !o.data.r, 40);
  if (!r) {
    const q = v.work && W.buildings.get(v.work);
    if (!q) return null;
    return mk('cut', 'Taille la pierre à l’atelier', [go(() => sim.interiorTile(q)), wait(1.5, { pose: 'work', tool: 'pick', work: true }),
      act(() => { addCarry(v, 'stone', 2); sim.float(v, '+2 🪨', '#d0d0d8'); })]);
  }
  r.data.r = v.id;
  return mk('mine', 'Extrait de la pierre', [
    go({ x: r.x, y: r.y, adj: true }), act(() => faceTo(v, r.x + 0.5, r.y + 0.5)),
    wait(1.2, { pose: 'work', tool: 'pick', work: true, until: () => !W.objects.has(r.id) }),
    act(() => {
      if (!W.objects.has(r.id)) return false;
      r.data.n = (r.data.n || 1) - 1;
      if (r.data.n <= 0) W.removeObject(r.id);
      addCarry(v, 'stone', 4); sim.float(v, '+4 🪨', '#d0d0d8');
    }),
  ], { onEnd: () => { if (r.data && r.data.r === v.id) delete r.data.r; } });
}

function tradeTask(sim, v) {
  const m = v.work && sim.world.buildings.get(v.work);
  if (!m) return null;
  return mk('trade', 'Tient l’étal du marché', [go(() => sim.interiorTile(m)), wait(1, { icon: 'coin' }), act(() => sim.trade(v))]);
}

function patrolTask(sim, v) {
  const b = v.work && sim.world.buildings.get(v.work);
  const c = b ? { x: b.x + 1, y: b.y + 2 } : { x: Math.floor(v.x), y: Math.floor(v.y) };
  const t = sim.randomLandNear(c.x, c.y, 9, true);
  if (!t) return null;
  return mk('patrol', 'Patrouille', [go(t), wait(0.25)]);
}

// ---------------- Loisirs ----------------
function leisureTask(sim, v) {
  const h = sim.time.hour;
  const pSoc = has(v, 'sociable') ? 0.8 : has(v, 'loner') ? 0.25 : 0.55;
  if (v.social < 70 && chance(pSoc)) {
    const p = findPartner(sim, v);
    if (p) return chatTask(sim, v, p);
  }
  const r = Math.random();
  if (h >= 17 && h < 23 && r < 0.35) {
    const tav = sim.nearestBuilding(v, (b) => BUILDINGS[b.type].eatery);
    if (tav) return mk('tavern', 'Se détend à la taverne', [go(() => sim.interiorTile(tav)),
      wait(0.8 + Math.random(), { pose: 'sit', icon: 'mug', tick: (vv, dh) => { vv.social = Math.min(100, vv.social + 10 * dh); } })], { kind: 'leisure' });
  }
  if (r < 0.5) {
    const seat = sim.nearestObject(v, (o) => OBJECTS[o.type].seat && !sim.seatTaken(o, v), 25);
    if (seat) return mk('sit', 'Se repose', [go({ x: seat.x, y: seat.y }), wait(0.6 + Math.random() * 0.6, { pose: 'sit' })], { kind: 'leisure', seat: seat.id });
  }
  if ((h >= 19 || h < 6) && r < 0.75) {
    const fire = sim.nearestObject(v, (o) => o.type === 'campfire', 25);
    if (fire) return mk('fire', 'Se réchauffe près du feu', [go({ x: fire.x, y: fire.y, adj: true }), act(() => faceTo(v, fire.x + 0.5, fire.y + 0.5)), wait(0.7, { pose: 'sit' })], { kind: 'leisure' });
  }
  const t = sim.randomLandNear(Math.floor(v.x), Math.floor(v.y), 7, true);
  const steps = [];
  if (t) steps.push(go(t));
  steps.push(wait(0.2 + Math.random() * 0.5));
  return mk('wander', pick(['Flâne', 'Se promène', 'Admire le paysage', 'Rêvasse']), steps, { kind: 'leisure' });
}

function findPartner(sim, v) {
  let best = null, bd = 18;
  for (const o of sim.villagers) {
    if (o === v || o.dead || o.sleeping) continue;
    const T = o.task;
    if (T && (T.kind !== 'leisure' || T.name === 'chat' || T.name === 'listen')) continue;
    const d = Math.abs(o.x - v.x) + Math.abs(o.y - v.y) - (v.rel[o.id] || 0) * 0.05;
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function bond(sim, a, b) {
  a.social = Math.min(100, a.social + 30);
  a.rel[b.id] = (a.rel[b.id] || 0) + (has(a, 'sociable') ? 6 : 4);
  if (a.rel[b.id] >= 30) a.fx = { icon: 'heart', t: 2 };
}

function chatTask(sim, v, p) {
  endTask(p, true);
  const T = mk('chat', 'Discute avec ' + p.name.split(' ')[0], [
    go(() => ({ x: Math.floor(p.x), y: Math.floor(p.y), adj: true })),
    act(() => { T.ready = true; }),
    wait(0.6, { icon: 'talk', face: p }),
    act(() => bond(sim, v, p)),
  ], { kind: 'leisure' });
  p.task = mk('listen', 'Discute avec ' + v.name.split(' ')[0], [
    wait(1.5, { icon: 'dots', face: v, until: () => v.task !== T || T.ready }),
    wait(0.6, { icon: 'talk', face: v, until: () => v.task !== T }),
    act(() => { if (Math.hypot(p.x - v.x, p.y - v.y) < 2.2) bond(sim, p, v); }),
  ], { kind: 'leisure' });
  return T;
}

// ---------------- Danger ----------------
export function dangerCheck(sim, v) {
  if (v.task && (v.task.name === 'fight' || v.task.name === 'flee')) return;
  if (sim.isIndoors(v)) return;
  const guard = v.job === 'guard';
  const R = guard ? 14 : has(v, 'coward') ? 9 : 6;
  const w = sim.nearestWolf(v, R);
  if (!w) return;
  endTask(v, true);
  const brave = guard || has(v, 'brave') || (!has(v, 'coward') && v.hp > 50 && sim.allyFighting(w));
  v.task = brave ? mk('fight', 'Combat un loup !', [{ k: 'fight', w }]) : fleeTask(sim, v, w);
}

function fleeTask(sim, v, w) {
  const refuge = sim.nearestBuilding(v, (b) => !!BUILDINGS[b.type].walls);
  if (refuge) return mk('flee', 'Se réfugie à l’intérieur !', [go(() => sim.interiorTile(refuge), { run: true }),
    wait(2, { icon: 'fear', until: () => !sim.nearestWolf(v, 10) })]);
  const t = sim.fleeTile(v, w);
  return mk('flee', 'Fuit le loup !', [go(t, { run: true }), wait(0.3, { icon: 'fear' })]);
}

function fightStep(sim, v, T, s, dt) {
  const w = s.w;
  v.icon = 'angry';
  v.tool = v.job === 'guard' ? 'spear' : null;
  if (w.dead || w.gone) { T.i++; v.icon = null; v.pose = 'stand'; return; }
  const d = Math.hypot(w.x - v.x, w.y - v.y);
  if (d > 18) { T.i++; return; }
  if (d > 1.15) {
    v.pose = 'stand';
    T.rp = (T.rp || 0) - dt;
    if (T.rp <= 0 || !v.path) {
      T.rp = 0.5;
      v.path = findPath(sim.world, Math.floor(v.x), Math.floor(v.y), Math.floor(w.x), Math.floor(w.y), { adjacent: true });
    }
    if (v.path) followPath(sim.world, v, dt, 3.0);
  } else {
    v.path = null; v.moving = false;
    faceTo(v, w.x, w.y);
    v.pose = 'work';
    v.atk = (v.atk || 0) - dt;
    if (v.atk <= 0) {
      v.atk = 1.0;
      const dmg = (v.job === 'guard' ? 13 : 7) + (has(v, 'brave') ? 3 : 0);
      w.hp -= dmg;
      sim.float(w, '-' + dmg, '#ffd080');
      if (w.hp <= 0) sim.killWolf(w, v);
    }
  }
}

export { TREE_TYPES };
