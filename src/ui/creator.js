// Créateur de personnages : apparence, identité, métier, traits + bouton Aléatoire.
import { FIELDS, RACES, randomCitizen, randomName, randomAppearance, randomTraits } from '../data/appearance.js';
import { JOBS, TRAITS } from '../data/catalog.js';
import { charSprite, CHAR_W, CHAR_H } from '../render/characters.js';

const $ = (id) => document.getElementById(id);

export class Creator {
  constructor(game, ui) {
    this.g = game;
    this.ui = ui;
    this.view = 'front';
    this.flip = false;
    $('cr-turn').addEventListener('click', () => this.turn());
    $('cr-canvas').addEventListener('click', () => this.turn());
    $('cr-random').addEventListener('click', () => { this.st = randomCitizen(); this.render(); });
    $('cr-rlook').addEventListener('click', () => { this.st.app = randomAppearance(); this.render(); });
    $('cr-rname').addEventListener('click', () => { this.st.name = randomName(); $('cr-name').value = this.st.name; });
    $('cr-name').addEventListener('input', (e) => { this.st.name = e.target.value; });
    $('cr-age').addEventListener('input', (e) => { this.st.age = +e.target.value; $('cr-agev').textContent = e.target.value + ' ans'; });
    $('cr-cancel').addEventListener('click', () => this.close());
    $('cr-ok').addEventListener('click', () => this.submit());
  }

  turn() {
    const seq = [['front', false], ['front', true], ['back', true], ['back', false]];
    const i = seq.findIndex(([v, f]) => v === this.view && f === this.flip);
    [this.view, this.flip] = seq[(i + 1) % 4];
  }

  open(v, intro) {
    this.editing = v || null;
    this.intro = !!intro;
    this.st = v ? { name: v.name, age: v.age, job: v.job, traits: [...v.traits], app: { ...v.app } } : randomCitizen();
    $('cr-title').textContent = v ? `Modifier ${v.name.split(' ')[0]}` : 'Nouvel habitant';
    $('cr-ok').textContent = v ? '✓ Enregistrer' : '✓ Créer';
    $('cr-intro').hidden = !intro;
    $('cr-cancel').hidden = !!intro && !this.g.sim.villagers.length;
    $('modal-creator').hidden = false;
    this.render();
    this.animate();
  }

  close() {
    $('modal-creator').hidden = true;
    cancelAnimationFrame(this.raf);
  }

  submit() {
    const st = this.st;
    st.name = (st.name || '').trim() || randomName();
    if (this.editing) {
      this.g.updateVillager(this.editing, st);
      this.ui.toast(`✏️ ${st.name} a été modifié(e)`);
      this.close();
      this.ui.inspSig = null;
      return;
    }
    const v = this.g.createVillager(st);
    if (this.intro && this.g.sim.villagers.length < 3) {
      this.ui.toast(`Encore ${3 - this.g.sim.villagers.length} habitant(s) conseillé(s) pour démarrer`);
      this.st = randomCitizen();
      this.render();
      $('cr-cancel').hidden = false;
      $('cr-cancel').textContent = 'Terminer';
      return;
    }
    this.close();
    $('cr-cancel').textContent = 'Annuler';
    if (this.intro && !localStorage.getItem('hameau-help')) $('modal-help').hidden = false;
    this.g.select({ type: 'villager', id: v.id });
  }

  render() {
    const st = this.st;
    $('cr-name').value = st.name;
    $('cr-age').value = st.age;
    $('cr-agev').textContent = st.age + ' ans';

    const jobs = $('cr-jobs');
    jobs.innerHTML = '';
    for (const [k, j] of Object.entries(JOBS)) {
      const b = document.createElement('button');
      b.className = 'chipsel' + (st.job === k ? ' on' : '');
      b.textContent = `${j.icon} ${j.name}`;
      b.title = j.desc;
      b.onclick = () => { st.job = k; this.render(); };
      jobs.appendChild(b);
    }
    const tr = $('cr-traits');
    tr.innerHTML = '';
    for (const [k, t] of Object.entries(TRAITS)) {
      const b = document.createElement('button');
      const on = st.traits.includes(k);
      const blocked = !on && (st.traits.length >= 2 || st.traits.some((o) => TRAITS[o].opp === k));
      b.className = 'chipsel' + (on ? ' on' : '') + (blocked ? ' dim' : '');
      b.textContent = t.name;
      b.title = t.desc;
      b.onclick = () => {
        if (on) st.traits = st.traits.filter((x) => x !== k);
        else if (!blocked) st.traits.push(k);
        else { st.traits = st.traits.filter((o) => TRAITS[o].opp !== k).slice(-1); st.traits.push(k); }
        this.render();
      };
      tr.appendChild(b);
    }
    $('cr-tdesc').textContent = st.traits.map((t) => `${TRAITS[t].name} : ${TRAITS[t].desc}`).join(' · ') || 'Choisissez jusqu’à 2 traits.';

    const box = $('cr-fields');
    box.innerHTML = '';
    for (const f of FIELDS) {
      const row = document.createElement('div');
      row.className = 'cr-row';
      const lab = document.createElement('span');
      lab.className = 'lbl';
      lab.textContent = f.label;
      row.appendChild(lab);
      if (f.type === 'cycle') {
        const ctl = document.createElement('div');
        ctl.className = 'cycle';
        const prev = document.createElement('button'), next = document.createElement('button'), val = document.createElement('span');
        prev.textContent = '◀'; next.textContent = '▶';
        val.textContent = f.opts[st.app[f.k]];
        const n = f.opts.length;
        prev.onclick = () => { st.app[f.k] = (st.app[f.k] + n - 1) % n; this.render(); };
        next.onclick = () => { st.app[f.k] = (st.app[f.k] + 1) % n; this.render(); };
        ctl.append(prev, val, next);
        row.appendChild(ctl);
        if (f.k === 'race') {
          row.style.gridColumn = '1 / -1';
          const r = RACES[st.app.race | 0];
          const JN = { farmer: 'fermier', woodcutter: 'bûcheron', miner: 'mineur', merchant: 'marchand', guard: 'garde' };
          const bon = Object.entries(r.bonus).map(([j, m]) => `${JN[j]} +${Math.round((m - 1) * 100)} %`).join(', ');
          const hp = r.hp === 1 ? '' : ` · santé ${r.hp > 1 ? '+' : ''}${Math.round((r.hp - 1) * 100)} %`;
          const hint = document.createElement('div');
          hint.className = 'cr-hint';
          hint.textContent = `${r.desc} (${bon}${hp})`;
          box.appendChild(row);
          box.appendChild(hint);
          continue;
        }
      } else {
        const sw = document.createElement('div');
        sw.className = 'swatches';
        (typeof f.pal === 'function' ? f.pal(st.app) : f.pal).forEach((c, i) => {
          const b = document.createElement('button');
          b.className = 'sw' + (st.app[f.k] === i ? ' on' : '');
          b.style.background = c;
          b.setAttribute('aria-label', f.label + ' ' + (i + 1));
          b.onclick = () => { st.app[f.k] = i; this.render(); };
          sw.appendChild(b);
        });
        row.appendChild(sw);
      }
      box.appendChild(row);
    }
  }

  animate() {
    cancelAnimationFrame(this.raf);
    const cv = $('cr-canvas'), g = cv.getContext('2d');
    const loop = (t) => {
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cv.width, cv.height);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath(); g.ellipse(cv.width / 2, cv.height - 18, 34, 9, 0, 0, Math.PI * 2); g.fill();
      const f = Math.floor(t / 160) % 4;
      const pose = ['walkA', 'stand', 'walkB', 'stand'][f];
      const s = Math.floor(Math.min(cv.width / CHAR_W, (cv.height - 8) / CHAR_H));
      const spr = charSprite(this.st.app, this.view, pose, this.flip);
      g.drawImage(spr, Math.floor((cv.width - CHAR_W * s) / 2), cv.height - 8 - CHAR_H * s + (f % 2 ? 0 : -s), CHAR_W * s, CHAR_H * s);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
}

export { randomTraits };
