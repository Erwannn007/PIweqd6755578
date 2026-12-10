// Monde : grille de terrain, sols, objets (1 par case) et bâtiments (multi-cases).
import { MAP_W, MAP_H, T, BUILDINGS, OBJECTS, FLOORS } from '../data/catalog.js';
import { mulberry32, hash2 } from '../core/util.js';
import { doorDx } from '../render/buildings.js';

export class World {
  constructor(w = MAP_W, h = MAP_H) {
    this.w = w; this.h = h;
    this.terrain = new Uint8Array(w * h);
    this.floor = new Array(w * h).fill(null);
    this.objAt = new Int32Array(w * h);
    this.bldAt = new Int32Array(w * h);
    this.objects = new Map();
    this.buildings = new Map();
    this.nextId = 1;
    this.version = 0; // change quand le rendu du terrain doit être refait
  }

  idx(x, y) { return y * this.w + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  isLand(x, y) { return this.inb(x, y) && this.terrain[y * this.w + x] !== T.WATER; }
  objectAt(x, y) { if (!this.inb(x, y)) return null; const id = this.objAt[y * this.w + x]; return id ? this.objects.get(id) : null; }
  buildingAt(x, y) { if (!this.inb(x, y)) return null; const id = this.bldAt[y * this.w + x]; return id ? this.buildings.get(id) : null; }
  walkable(x, y) {
    if (!this.isLand(x, y)) return false;
    const o = this.objectAt(x, y);
    return !(o && OBJECTS[o.type].block);
  }
  isIndoor(x, y) {
    const b = this.buildingAt(x, y);
    return !!(b && BUILDINGS[b.type].walls);
  }
  doorOf(b) { const d = BUILDINGS[b.type]; return { x: b.x + doorDx(d), y: b.y + d.h - 1 }; }

  // Les murs bloquent tout passage sauf par la porte (bord +y de la case porte)
  canStep(ax, ay, bx, by, noIndoor) {
    const A = this.bldAt[ay * this.w + ax], B = this.bldAt[by * this.w + bx];
    if (A === B) return true;
    if (A) {
      const b = this.buildings.get(A);
      if (BUILDINGS[b.type].walls) {
        const d = this.doorOf(b);
        if (!(ax === d.x && ay === d.y && bx === d.x && by === d.y + 1)) return false;
      }
    }
    if (B) {
      const b = this.buildings.get(B);
      if (BUILDINGS[b.type].walls) {
        if (noIndoor) return false;
        const d = this.doorOf(b);
        if (!(bx === d.x && by === d.y && ax === d.x && ay === d.y + 1)) return false;
      }
    }
    return true;
  }

  // ---------- Bâtiments ----------
  canPlaceBuilding(type, x, y) {
    const d = BUILDINGS[type];
    for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
      const tx = x + i, ty = y + j;
      if (!this.isLand(tx, ty)) return 'Il faut de la terre ferme';
      if (this.bldAt[this.idx(tx, ty)]) return 'Emplacement déjà occupé';
      const o = this.objectAt(tx, ty);
      if (o && !OBJECTS[o.type].soft) return `Dégagez d’abord : ${OBJECTS[o.type].name.toLowerCase()}`;
    }
    if (d.walls) {
      const dx = x + doorDx(d), dy = y + d.h;
      if (!this.walkable(dx, dy) || this.bldAt[this.idx(dx, dy)]) return 'La porte doit donner sur une case libre';
    }
    return null;
  }

  placeBuilding(type, x, y, withFurniture = true) {
    const d = BUILDINGS[type];
    const b = { id: this.nextId++, type, x, y, data: {} };
    for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
      const k = this.idx(x + i, y + j);
      const o = this.objectAt(x + i, y + j);
      if (o) this.removeObject(o.id);
      this.bldAt[k] = b.id;
      this.floor[k] = d.floor;
    }
    if (d.crops) b.data.crops = Array.from({ length: d.w * d.h }, () => ({ s: 0, g: 0, t: false, r: 0 }));
    this.buildings.set(b.id, b);
    if (withFurniture) for (const [ft, fx, fy] of d.furniture || []) this.placeObject(ft, x + fx, y + fy);
    this.version++;
    return b;
  }

  removeBuilding(id) {
    const b = this.buildings.get(id);
    if (!b) return;
    const d = BUILDINGS[b.type];
    for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) {
      const k = this.idx(b.x + i, b.y + j);
      const o = this.objectAt(b.x + i, b.y + j);
      if (o) this.removeObject(o.id);
      this.bldAt[k] = 0;
      this.floor[k] = null;
    }
    this.buildings.delete(id);
    this.version++;
  }

  // ---------- Objets ----------
  canPlaceObject(type, x, y) {
    const d = OBJECTS[type];
    if (!this.isLand(x, y)) return 'Il faut de la terre ferme';
    if (this.objAt[this.idx(x, y)]) return 'Case déjà occupée';
    const b = this.buildingAt(x, y);
    if (d.cat === 'furniture' && !d.anywhere) {
      if (!b || !BUILDINGS[b.type].walls) return 'Les meubles se placent dans un bâtiment';
    } else if (b && !d.anywhere) return 'Impossible dans un bâtiment';
    if (b && BUILDINGS[b.type].crops) return 'Pas dans un champ';
    if (b && BUILDINGS[b.type].walls) {
      const dr = this.doorOf(b);
      if (dr.x === x && dr.y === y) return 'Laissez la porte libre';
    }
    if (d.block && b) return 'Cet objet bloquerait le passage';
    return null;
  }

  placeObject(type, x, y) {
    const o = { id: this.nextId++, type, x, y, data: {} };
    if (type === 'rock') o.data.n = 3;
    if (type === 'bush') o.data.b = 1;
    this.objects.set(o.id, o);
    this.objAt[this.idx(x, y)] = o.id;
    return o;
  }

  replaceObject(o, type) {
    o.type = type;
    o.data = {};
    if (type === 'rock') o.data.n = 3;
    if (type === 'bush') o.data.b = 1;
  }

  removeObject(id) {
    const o = this.objects.get(id);
    if (!o) return;
    this.objects.delete(id);
    const k = this.idx(o.x, o.y);
    if (this.objAt[k] === id) this.objAt[k] = 0;
  }

  // ---------- Sols et terrain ----------
  canFloor(type, x, y) {
    if (!this.isLand(x, y)) return 'Il faut de la terre ferme';
    const b = this.buildingAt(x, y);
    if (b && !BUILDINGS[b.type].walls) return 'Impossible ici';
    if (this.floor[this.idx(x, y)] === type) return 'Déjà posé';
    const o = this.objectAt(x, y);
    if (o && OBJECTS[o.type].block && !b) return 'Case occupée';
    return null;
  }
  setFloor(x, y, type) {
    const k = this.idx(x, y);
    this.floor[k] = type;
    const o = this.objectAt(x, y);
    if (type && o && OBJECTS[o.type].soft) this.removeObject(o.id);
    this.version++;
  }
  landNeighbor(x, y) {
    return this.isLand(x + 1, y) || this.isLand(x - 1, y) || this.isLand(x, y + 1) || this.isLand(x, y - 1);
  }
  setTerrain(x, y, t) {
    const k = this.idx(x, y);
    this.terrain[k] = t;
    if (t === T.WATER) {
      const o = this.objectAt(x, y);
      if (o) this.removeObject(o.id);
      this.floor[k] = null;
    }
    this.version++;
  }
  // Cases d'eau bordant la côte (pour agrandir l'île)
  coastRing() {
    const out = [];
    for (let y = 2; y < this.h - 2; y++) for (let x = 2; x < this.w - 2; x++) {
      if (!this.isLand(x, y) && this.landNeighbor(x, y)) out.push({ x, y });
    }
    return out;
  }

  // ---------- Génération ----------
  generate(seed) {
    const rnd = mulberry32(seed);
    const cx = this.w / 2, cy = this.h / 2, R = 9;
    const p1 = rnd() * 6.28, p2 = rnd() * 6.28, p3 = rnd() * 6.28;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      const n = Math.sin(ang * 3 + p1) * 1.3 + Math.sin(ang * 5 + p2) * 0.7 + Math.sin(ang * 2 + p3) * 0.8 + (hash2(x, y, seed) - 0.5) * 0.6;
      const r = R + n;
      this.terrain[this.idx(x, y)] = dist < r - 1.4 ? T.GRASS : dist < r ? T.SAND : T.WATER;
    }
    this.version++;
    return rnd;
  }

  toJSON() {
    const floor = [];
    this.floor.forEach((f, i) => { if (f) floor.push([i, f]); });
    return {
      w: this.w, h: this.h, terrain: Array.from(this.terrain), floor,
      objects: [...this.objects.values()], buildings: [...this.buildings.values()], nextId: this.nextId,
    };
  }

  static fromJSON(d) {
    const W = new World(d.w, d.h);
    W.terrain.set(d.terrain);
    for (const [i, f] of d.floor) W.floor[i] = f;
    for (const o of d.objects) {
      if (!OBJECTS[o.type]) continue;
      if (o.data) delete o.data.r;
      W.objects.set(o.id, o);
      W.objAt[W.idx(o.x, o.y)] = o.id;
    }
    for (const b of d.buildings) {
      if (!BUILDINGS[b.type]) continue;
      W.buildings.set(b.id, b);
      const bd = BUILDINGS[b.type];
      for (let j = 0; j < bd.h; j++) for (let i = 0; i < bd.w; i++) W.bldAt[W.idx(b.x + i, b.y + j)] = b.id;
      if (b.data.crops) b.data.crops.forEach((c) => { c.r = 0; });
    }
    W.nextId = d.nextId;
    return W;
  }
}

export { FLOORS };
