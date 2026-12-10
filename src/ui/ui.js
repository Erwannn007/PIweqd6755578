// Interface HTML : HUD, barre d'outils, palettes de construction, inspecteur, menus.
import { BUILDINGS, OBJECTS, FLOORS, TERRAIN_TOOLS, JOBS, TRAITS, RES_INFO } from '../data/catalog.js';
import { objSprite } from '../render/objects.js';
import { tileSprite } from '../render/tiles.js';
import { buildingPreview } from '../render/buildings.js';
import { drawBust } from '../render/characters.js';
import { raceOf } from '../data/appearance.js';
import { Creator } from './creator.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export const fmtCost = (c = {}) => {
  const parts = Object.entries(c).filter(([, n]) => n > 0).map(([k, n]) => `${RES_INFO[k].icon}${n}`);
  return parts.length ? parts.join(' ') : 'Gratuit';
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const TABS = [
  ['observe', '👁️', 'Observer'], ['build', '🏠', 'Bâtir'], ['nature', '🌳', 'Nature'], ['deco', '🏮', 'Déco'],
  ['furniture', '🪑', 'Meubles'], ['floor', '🧱', 'Sols'], ['terrain', '🏝️', 'Terrain'], ['people', '🧑', 'Habitants'], ['demolish', '🔨', 'Démolir'],
];

export class UI {
  constructor(game) {
    this.g = game;
    this.tab = 'observe';
    this.creator = new Creator(game, this);
    this.buildToolbar();
    this.bindHud();
    this.bindMenu();
    setInterval(() => this.refresh(), 250);
    this.refresh();
  }

  // ---------------- HUD ----------------
  bindHud() {
    document.querySelectorAll('#speed button').forEach((b) => b.addEventListener('click', () => this.setSpeed(+b.dataset.speed)));
    $('btn-interior').addEventListener('click', () => this.toggleInterior());
    $('btn-center').addEventListener('click', () => { this.g.follow = null; this.g.centerCamera(); });
    $('btn-confirm').addEventListener('click', () => this.g.confirmPlacement());
    $('btn-cancel').addEventListener('click', () => { this.g.setTool(null); this.closeTabs(); });
    $('btn-brush').addEventListener('click', () => { this.g.brush = !this.g.brush; this.updatePlacebar(); });
  }
  setSpeed(s) {
    this.g.sim.speed = s;
    document.querySelectorAll('#speed button').forEach((b) => b.classList.toggle('on', +b.dataset.speed === s));
  }
  toggleInterior() {
    const r = this.g.renderer;
    r.showInterior = !r.showInterior;
    $('btn-interior').textContent = r.showInterior ? '🏚️' : '🏠';
    $('btn-interior').classList.toggle('on', r.showInterior);
    this.toast(r.showInterior ? 'Vue des intérieurs activée' : 'Toits affichés');
  }

  refresh() {
    const s = this.g.sim;
    const r = s.res;
    $('res').innerHTML = ['wood', 'stone', 'food', 'gold'].map((k) => `<span class="chip" title="${RES_INFO[k].name}">${RES_INFO[k].icon} ${Math.floor(r[k])}</span>`).join('') +
      `<span class="chip" title="Habitants">👥 ${s.villagers.length}</span>`;
    const h = s.time.hour, hh = String(Math.floor(h)).padStart(2, '0'), mm = String(Math.floor((h % 1) * 6) * 10).padStart(2, '0');
    const icon = h >= 6 && h < 19 ? '☀️' : h < 21 && h >= 19 ? '🌇' : '🌙';
    $('clock').textContent = `${icon} Jour ${s.time.day} · ${hh}:${mm}`;
    if (this.tab !== 'observe' && this.tab !== 'demolish') {
      document.querySelectorAll('#palette .card[data-cost]').forEach((c) => c.classList.toggle('no', !this.g.canAfford(JSON.parse(c.dataset.cost))));
    }
    if (this.tab === 'people') this.refreshPeople();
    if (this.g.sel) this.renderInspector();
  }

  toast(msg, kind = '') {
    const t = el('div', 'toast ' + kind, esc(msg));
    $('toasts').prepend(t);
    while ($('toasts').children.length > 4) $('toasts').lastChild.remove();
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3800);
  }

  // ---------------- Barre d'outils & palettes ----------------
  buildToolbar() {
    const bar = $('toolbar');
    for (const [id, icon, label] of TABS) {
      const b = el('button', '', `<span class="i">${icon}</span><span>${label}</span>`);
      b.dataset.tab = id;
      b.addEventListener('click', () => this.selectTab(id));
      bar.appendChild(b);
    }
    this.markTab();
  }
  markTab() { document.querySelectorAll('#toolbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab)); }
  closeTabs() { this.tab = 'observe'; $('palette').hidden = true; this.markTab(); }

  selectTab(id) {
    if (id === this.tab && id !== 'observe') { this.g.setTool(null); this.closeTabs(); return; }
    this.tab = id;
    this.markTab();
    const pal = $('palette');
    pal.innerHTML = '';
    if (id === 'observe') { this.g.setTool(null); pal.hidden = true; return; }
    if (id === 'demolish') { this.g.setTool({ kind: 'demolish' }); pal.hidden = true; return; }
    this.g.setTool(null);
    pal.hidden = false;
    if (id === 'build') for (const [k, d] of Object.entries(BUILDINGS)) this.card(pal, buildingPreview(k), d.name, d.cost, { kind: 'building', type: k }, d.desc);
    if (['nature', 'deco', 'furniture'].includes(id)) {
      for (const [k, d] of Object.entries(OBJECTS)) {
        if (d.hidden || d.cat !== id) continue;
        this.card(pal, this.objPreview(k), d.name, d.cost, { kind: 'object', type: k });
      }
    }
    if (id === 'floor') for (const [k, d] of Object.entries(FLOORS)) if (!d.hidden) this.card(pal, this.floorPreview(k), d.name, d.cost, { kind: 'floor', type: k });
    if (id === 'terrain') {
      for (const [k, d] of Object.entries(TERRAIN_TOOLS)) {
        const c = this.card(pal, null, d.name, d.action ? null : d.cost, d.action ? null : { kind: 'terrain', type: k }, d.desc, d.icon);
        if (d.action) {
          c.querySelector('.cost').textContent = fmtCost(this.g.expandCost());
          c.addEventListener('click', () => { this.g.expandIsland(); c.querySelector('.cost').textContent = fmtCost(this.g.expandCost()); });
        }
      }
    }
    if (id === 'people') this.refreshPeople(true);
    pal.scrollLeft = 0;
  }

  card(pal, canvas, name, cost, tool, desc, emoji) {
    const c = el('button', 'card');
    if (canvas) {
      const cv = document.createElement('canvas');
      const s = Math.max(1, Math.floor(Math.min(64 / canvas.width, 64 / canvas.height) * 2) / 2);
      cv.width = 64; cv.height = 64;
      const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
      const w = canvas.width * s, h = canvas.height * s;
      g.drawImage(canvas, Math.round((64 - w) / 2), Math.round(64 - h - (64 - h) / 4), w, h);
      c.appendChild(cv);
    } else c.appendChild(el('div', 'emo', emoji || '❔'));
    c.appendChild(el('div', 'nm', esc(name)));
    c.appendChild(el('div', 'cost', cost ? fmtCost(cost) : ''));
    if (desc) c.title = desc;
    if (cost) c.dataset.cost = JSON.stringify(cost);
    if (tool) {
      c.addEventListener('click', () => {
        pal.querySelectorAll('.card').forEach((x) => x.classList.remove('on'));
        c.classList.add('on');
        this.g.setTool(tool);
        if (desc) this.toast(desc);
      });
    }
    pal.appendChild(c);
    return c;
  }

  objPreview(k) {
    const s = objSprite(k === 'fence' ? 'fence_x' : k);
    const cv = document.createElement('canvas');
    cv.width = Math.max(34, s.c.width + 2); cv.height = Math.max(s.c.height + 4, 24);
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const cx = cv.width / 2, cy = cv.height - 9;
    g.drawImage(tileSprite('grass', 0), cx - 16, cy - 8);
    g.drawImage(s.c, Math.round(cx - s.ax), Math.round(cy - s.ay));
    return cv;
  }
  floorPreview(k) {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 32;
    const g = cv.getContext('2d');
    for (const [x, y] of [[16, 0], [0, 8], [32, 8], [16, 16]]) g.drawImage(tileSprite(k, (x + y) % 2), x, y);
    return cv;
  }

  refreshPeople(force) {
    const pal = $('palette');
    const vs = this.g.sim.villagers;
    const sig = vs.map((v) => v.id + v.name + v.job).join('|');
    if (!force && sig === this.peopleSig) {
      vs.forEach((v) => { const a = pal.querySelector(`[data-vid="${v.id}"] .act`); if (a) a.textContent = v.act; });
      return;
    }
    this.peopleSig = sig;
    pal.innerHTML = '';
    const add = el('button', 'card add', '<div class="emo">➕</div><div class="nm">Nouvel habitant</div><div class="cost">Créateur</div>');
    add.addEventListener('click', () => this.openCreator(null));
    pal.appendChild(add);
    for (const v of vs) {
      const c = el('button', 'card person');
      c.dataset.vid = v.id;
      const cv = document.createElement('canvas'); cv.width = 56; cv.height = 64;
      drawBust(cv, v.app);
      c.appendChild(cv);
      c.appendChild(el('div', 'nm', esc(v.name.split(' ')[0])));
      c.appendChild(el('div', 'cost', JOBS[v.job].icon + ' ' + JOBS[v.job].name));
      c.appendChild(el('div', 'act', esc(v.act)));
      c.addEventListener('click', () => { this.g.select({ type: 'villager', id: v.id }); this.g.follow = v.id; });
      pal.appendChild(c);
    }
  }

  updatePlacebar() {
    const t = this.g.tool, bar = $('placebar');
    if (!t) { bar.hidden = true; return; }
    bar.hidden = false;
    let msg;
    const touch = matchMedia('(pointer: coarse)').matches;
    if (t.kind === 'building') {
      const d = BUILDINGS[t.type];
      msg = this.g.ghost ? `${d.name} : touchez ✓ pour construire` : `${d.name} : ${touch ? 'touchez' : 'cliquez'} un emplacement`;
    } else if (t.kind === 'demolish') msg = 'Démolir : touchez un objet, un sol ou un bâtiment';
    else {
      const n = t.kind === 'object' ? OBJECTS[t.type].name : t.kind === 'floor' ? FLOORS[t.type].name : TERRAIN_TOOLS[t.type].name;
      msg = `${n} : touchez une case${touch ? (this.g.brush ? ' · glissez pour peindre' : '') : ' · glissez pour peindre'}`;
    }
    $('place-msg').textContent = msg;
    $('btn-confirm').hidden = !(t.kind === 'building' && this.g.ghost);
    $('btn-brush').hidden = !touch || t.kind === 'building';
    $('btn-brush').classList.toggle('on', this.g.brush);
  }

  // ---------------- Inspecteur ----------------
  openInspector(sel) {
    const sh = $('sheet');
    if (!sel) { sh.hidden = true; this.inspSig = null; return; }
    sh.hidden = false;
    this.inspSig = null;
    this.renderInspector();
  }

  renderInspector() {
    const sel = this.g.sel, sh = $('sheet');
    if (!sel) return;
    if (sel.type === 'villager') {
      const v = this.g.selectedVillager();
      if (!v) { this.g.select(null); return; }
      const sig = 'v' + v.id + v.name + v.job + JSON.stringify(v.app) + v.traits.join();
      if (sig !== this.inspSig) { this.inspSig = sig; this.buildVillagerSheet(sh, v); }
      this.updateVillagerSheet(sh, v);
    } else {
      const b = this.g.sim.world.buildings.get(sel.id);
      if (!b) { this.g.select(null); return; }
      this.buildBuildingSheet(sh, b);
    }
  }

  buildVillagerSheet(sh, v) {
    const jobOpts = Object.entries(JOBS).map(([k, j]) => `<option value="${k}" ${k === v.job ? 'selected' : ''}>${j.icon} ${j.name}</option>`).join('');
    sh.innerHTML = `
      <div class="sh-head">
        <canvas id="sh-portrait" width="64" height="72"></canvas>
        <div class="sh-title"><b>${esc(v.name)}</b><span>${raceOf(v.app).name} · ${v.age} ans · <span id="sh-mood"></span></span>
        <span class="sh-act" id="sh-act"></span></div>
        <button class="x" id="sh-close">✕</button>
      </div>
      <div class="bars">
        ${['hunger:Faim:#e0a040', 'energy:Énergie:#5a9ae0', 'social:Social:#d070c0', 'hp:Santé:#6ad04a'].map((s) => { const [k, l, c] = s.split(':'); return `<div class="bar"><span>${l}</span><div><i id="bar-${k}" style="background:${c}"></i></div></div>`; }).join('')}
      </div>
      <div class="traits">${v.traits.map((t) => `<span class="tag" title="${esc(TRAITS[t].desc)}">${TRAITS[t].name}</span>`).join('')}</div>
      <div class="row2"><label>Métier <select id="sh-job">${jobOpts}</select></label></div>
      <div class="info" id="sh-info"></div>
      <div class="actions"><button id="sh-follow">🎥 Suivre</button><button id="sh-edit">✏️ Modifier</button></div>`;
    drawBust($('sh-portrait'), v.app);
    $('sh-close').onclick = () => this.g.select(null);
    $('sh-follow').onclick = () => { this.g.follow = this.g.follow === v.id ? null : v.id; };
    $('sh-edit').onclick = () => this.openCreator(v);
    $('sh-job').onchange = (e) => { this.g.setJob(v, e.target.value); this.toast(`${v.name.split(' ')[0]} devient ${JOBS[v.job].name.toLowerCase()}`); };
  }

  updateVillagerSheet(sh, v) {
    const set = (k, val) => { const e = $('bar-' + k); if (e) e.style.width = Math.max(0, Math.min(100, val)) + '%'; };
    set('hunger', v.hunger); set('energy', v.energy); set('social', v.social); set('hp', (v.hp / v.maxHp) * 100);
    const mood = (v.hunger + v.energy + v.social + (v.hp / v.maxHp) * 100) / 4;
    $('sh-mood').textContent = mood > 75 ? '😄 Heureux' : mood > 55 ? '🙂 Content' : mood > 35 ? '😐 Mitigé' : '☹️ Malheureux';
    $('sh-act').textContent = '› ' + v.act;
    const W = this.g.sim.world;
    const home = v.home && W.buildings.get(v.home), work = v.work && W.buildings.get(v.work);
    const needB = JOBS[v.job].building;
    const friends = Object.entries(v.rel).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([id, n]) => { const o = this.g.sim.villagers.find((x) => x.id === +id); return o ? `${esc(o.name.split(' ')[0])} (${n >= 30 ? '❤️' : n >= 12 ? '😊' : '🙂'})` : null; }).filter(Boolean);
    const html = `<div>🏠 ${home ? BUILDINGS[home.type].name : '<em>Sans lit</em>'}</div>
      <div>⚒️ ${work ? BUILDINGS[work.type].name : needB ? `<em>Il manque : ${BUILDINGS[needB].name.toLowerCase()}</em>` : '—'}</div>
      ${v.carry ? `<div>🎒 Porte ${v.carry.n} ${RES_INFO[v.carry.res].icon}</div>` : ''}
      <div>🤝 ${friends.length ? friends.join(', ') : 'Pas encore d’amis'}</div>`;
    const info = $('sh-info');
    if (info && info.innerHTML !== html) info.innerHTML = html;
    const f = $('sh-follow');
    if (f) f.classList.toggle('on', this.g.follow === v.id);
  }

  buildBuildingSheet(sh, b) {
    const d = BUILDINGS[b.type];
    const W = this.g.sim.world, vs = this.g.sim.villagers;
    const residents = vs.filter((v) => v.home === b.id).map((v) => esc(v.name.split(' ')[0]));
    const workers = vs.filter((v) => v.work === b.id).map((v) => esc(v.name.split(' ')[0]));
    let extra = '';
    if (d.crops) {
      const c = b.data.crops, n = (s) => c.filter((x) => x.s === s).length;
      extra = `<div>🌱 Vide ${n(0)} · semé ${n(1)} · pousse ${n(2)} · mûr ${n(3)}</div>`;
    }
    if (d.storage) { const r = this.g.sim.res; extra = `<div>📦 ${['wood', 'stone', 'food', 'gold'].map((k) => RES_INFO[k].icon + Math.floor(r[k])).join(' ')}</div>`; }
    let beds = 0;
    for (const o of W.objects.values()) if (o.type === 'bed' && W.bldAt[W.idx(o.x, o.y)] === b.id) beds++;
    const html = `
      <div class="sh-head"><div class="sh-title"><b>${d.name}</b><span>${esc(d.desc)}</span></div><button class="x" id="sh-close">✕</button></div>
      <div class="info">
        ${beds ? `<div>🛏️ ${beds} lit(s) · ${residents.length ? residents.join(', ') : 'inoccupé'}</div>` : ''}
        ${d.job ? `<div>⚒️ ${JOBS[d.job].name}s : ${workers.length ? workers.join(', ') : 'aucun'} (${workers.length}/${d.slots})</div>` : ''}
        ${extra}
        ${d.walls ? '<div class="hint">L’intérieur est visible tant que le bâtiment est sélectionné. Ajoutez des meubles via l’onglet 🪑.</div>' : ''}
      </div>
      <div class="actions"><button id="sh-demo" class="danger">🔨 Démolir</button></div>`;
    if (html === this.inspSig) return;
    this.inspSig = html;
    sh.innerHTML = html;
    $('sh-close').onclick = () => this.g.select(null);
    $('sh-demo').onclick = (e) => {
      if (e.target.dataset.sure) this.g.demolishBuilding(b.id);
      else { e.target.dataset.sure = 1; e.target.textContent = 'Confirmer la démolition ?'; }
    };
  }

  openCreator(v, intro) { this.creator.open(v, intro); }

  // ---------------- Menu ----------------
  bindMenu() {
    $('btn-menu').addEventListener('click', () => { $('modal-menu').hidden = false; this.prepInstall(); });
    $('menu-close').addEventListener('click', () => { $('modal-menu').hidden = true; });
    $('menu-save').addEventListener('click', () => { this.g.save(); this.toast('💾 Partie sauvegardée', 'good'); $('modal-menu').hidden = true; });
    $('menu-help').addEventListener('click', () => { $('modal-menu').hidden = true; $('modal-help').hidden = false; });
    $('help-close').addEventListener('click', () => { $('modal-help').hidden = true; localStorage.setItem('hameau-help', '1'); });
    $('menu-new').addEventListener('click', (e) => {
      if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = '⚠️ Effacer et recommencer ?'; return; }
      $('modal-menu').hidden = true;
      e.target.dataset.sure = ''; e.target.textContent = '🌱 Nouvelle île';
      this.g.newGame();
    });
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.installEvt = e; });
    $('menu-install').addEventListener('click', async () => {
      if (this.installEvt) { this.installEvt.prompt(); this.installEvt = null; }
    });
  }
  prepInstall() {
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    $('menu-install').hidden = !this.installEvt || standalone;
    $('install-hint').innerHTML = standalone ? '✅ Le jeu est installé sur votre écran d’accueil.'
      : ios ? 'Sur iPhone/iPad : touchez <b>Partager</b> <span class="ios">⎋</span> puis <b>« Sur l’écran d’accueil »</b>.'
        : 'Sur Android/PC : menu du navigateur → <b>« Installer l’application »</b> ou <b>« Ajouter à l’écran d’accueil »</b>.';
  }
}
