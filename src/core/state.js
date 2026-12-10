// Nouvelle partie, création d'habitants, sauvegarde/chargement (localStorage).
import { World } from '../world/world.js';
import { T, OBJECTS } from '../data/catalog.js';
import { hash2 } from './util.js';
import { raceHp } from '../data/appearance.js';

const KEY = 'hameau-save-v1';

export function newGameState(seed = (Math.random() * 1e9) | 0) {
  const W = new World();
  const rnd = W.generate(seed);
  const cx = Math.floor(W.w / 2), cy = Math.floor(W.h / 2);
  const tryB = (type, x, y) => (W.canPlaceBuilding(type, x, y) ? null : W.placeBuilding(type, x, y));
  tryB('house', cx - 4, cy - 4);
  tryB('storage', cx + 1, cy - 3);
  tryB('farm', cx - 4, cy + 1);
  // Chemin principal
  for (let y = cy - 1; y <= cy + 4; y++) if (W.isLand(cx - 3, y) && !W.bldAt[W.idx(cx - 3, y)]) W.setFloor(cx - 3, y, 'path_dirt');
  for (let x = cx - 3; x <= cx + 3; x++) if (W.isLand(x, cy) && !W.bldAt[W.idx(x, cy)]) W.setFloor(x, cy, 'path_dirt');
  for (let y = cy - 1; y <= cy; y++) if (!W.bldAt[W.idx(cx + 2, y)]) W.setFloor(cx + 2, y, 'path_dirt');
  const place = (t, x, y) => { if (!W.canPlaceObject(t, x, y)) W.placeObject(t, x, y); };
  place('campfire', cx + 1, cy + 2);
  place('bench', cx + 2, cy + 3);
  place('lantern', cx - 2, cy - 1);
  place('well', cx + 4, cy + 1);
  // Nature
  for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
    const i = W.idx(x, y);
    if (W.terrain[i] === T.WATER || W.bldAt[i] || W.objAt[i] || W.floor[i]) continue;
    const d = Math.hypot(x - cx, y - cy);
    if (d < 4.5) continue;
    const r = rnd();
    const grass = W.terrain[i] === T.GRASS;
    if (grass && r < 0.17) {
      const k = hash2(x, y, seed);
      W.placeObject(k < 0.45 ? 'tree_oak' : k < 0.7 ? 'tree_pine' : k < 0.85 ? 'tree_birch' : k < 0.95 ? 'tree_maple' : 'tree_fruit', x, y);
    } else if (r < (grass ? 0.21 : 0.185)) W.placeObject('rock', x, y);
    else if (grass && r < 0.25) W.placeObject('bush', x, y);
    else if (grass && r < 0.31) W.placeObject(['flowers_red', 'flowers_yellow', 'flowers_blue', 'flowers_mix'][Math.floor(rnd() * 4)], x, y);
    else if (grass && r < 0.37) W.placeObject('tallgrass', x, y);
    else if (grass && r < 0.38) W.placeObject('mushrooms', x, y);
  }
  // Le champ commence semé
  for (const b of W.buildings.values()) if (b.data.crops) b.data.crops.forEach((c, i) => { c.s = i % 3 === 0 ? 2 : 1; c.g = 2; });
  return {
    world: W,
    res: { wood: 60, stone: 30, food: 40, gold: 50 },
    time: { day: 1, hour: 7.5 },
    villagers: [],
    stats: { deaths: 0, wolves: 0 },
    seed,
  };
}

export function makeVillager(id, data, pos) {
  return hydrate({
    id, name: data.name, age: data.age, app: { ...data.app }, job: data.job, traits: [...data.traits],
    hp: raceHp(data.app, data.traits), maxHp: raceHp(data.app, data.traits),
    hunger: 85, energy: 90, social: 70, x: pos.x + 0.5, y: pos.y + 0.5, rel: {}, carry: null, home: 0, bed: 0, work: 0,
  });
}

function hydrate(v) {
  return Object.assign(v, {
    task: null, path: null, act: 'Découvre l’île', icon: null, view: 'front', flip: false, moving: false,
    animT: Math.random() * 5, pose: 'stand', atk: 0, cool: 0, fails: 0, sleeping: false, tool: null, hurt: 0, fx: null,
  });
}

const SAVE_FIELDS = ['id', 'name', 'age', 'app', 'job', 'traits', 'hp', 'maxHp', 'hunger', 'energy', 'social', 'x', 'y', 'rel', 'carry', 'home', 'bed', 'work', 'lastHurt'];

export function saveGame(sim) {
  try {
    const data = {
      v: 1,
      world: sim.world.toJSON(),
      res: sim.res, time: sim.time, stats: sim.stats,
      villagers: sim.villagers.map((v) => Object.fromEntries(SAVE_FIELDS.map((k) => [k, v[k]]))),
    };
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.warn('Sauvegarde impossible', e);
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (d.v !== 1) return null;
    const world = World.fromJSON(d.world);
    return { world, res: d.res, time: d.time, stats: d.stats, villagers: d.villagers.map(hydrate) };
  } catch (e) {
    console.warn('Sauvegarde illisible', e);
    return null;
  }
}

export function clearSave() { localStorage.removeItem(KEY); }
export { OBJECTS };
