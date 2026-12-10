// Options d'apparence des habitants et générateurs aléatoires.
import { ri, chance, pick } from '../core/util.js';
import { JOBS, TRAITS } from './catalog.js';

export const SKIN = ['#f9dfc4', '#f0c8a0', '#dcaa7e', '#c08656', '#94603e', '#6a4430'];

// Races jouables. skins : teintes de peau / fourrure / écailles propres à la race.
// h : gabarit (normal | tall | short), big : carrure plus large, hp : multiplicateur de santé,
// bonus : multiplicateur de vitesse de travail par métier.
export const RACES = [
  { name: 'Humain', skins: SKIN, h: 'normal', hp: 1, bonus: { merchant: 1.15 }, desc: 'Polyvalents et bons négociants.' },
  { name: 'Elfe', skins: ['#fbe6d2', '#f2d2b4', '#d8b08a', '#b8c8d8', '#8a7aa0', '#5a4a6a'], h: 'tall', ears: 'elf', hp: 0.95, bonus: { woodcutter: 1.1, farmer: 1.1 }, desc: 'Élancés, proches de la nature.' },
  { name: 'Nain', skins: ['#f4d2b0', '#e8b890', '#d09a72', '#b07a52', '#8a5a3a', '#c89a8a'], h: 'short', hp: 1.15, bonus: { miner: 1.3 }, desc: 'Trapus, endurants, mineurs hors pair.' },
  { name: 'Orque', skins: ['#7a9a4a', '#6a8a5a', '#5a7a3a', '#8a9a6a', '#7a7a6a', '#4a6a4a'], h: 'normal', big: true, tusks: true, ears: 'orc', hp: 1.2, bonus: { guard: 1.2, woodcutter: 1.1 }, desc: 'Massifs et redoutables au combat.' },
  { name: 'Gobelin', skins: ['#9ab84a', '#7aa04a', '#b8b85a', '#6a9a6a', '#a0a070', '#8a8a4a'], h: 'short', ears: 'gob', hp: 0.85, bonus: { merchant: 1.25 }, desc: 'Petits, malins, marchands rusés.' },
  { name: 'Taurin', skins: ['#8a5a3a', '#6a4430', '#3a2c2a', '#c8a070', '#e8dccc', '#a07050'], h: 'tall', big: true, head: 'bovine', horns: 'bull', tail: 'tuft', fur: true, hp: 1.3, bonus: { farmer: 1.2 }, desc: 'Colosses paisibles, infatigables aux champs.' },
  { name: 'Drakéide', skins: ['#b84a3a', '#4a7ab0', '#4a9a5a', '#b8903a', '#7a5aa0', '#d0d0c0'], h: 'normal', head: 'lizard', tail: 'thick', scales: true, hp: 1.1, bonus: { guard: 1.1, miner: 1.1 }, desc: 'Écailleux et fiers. La crête suit la couleur des cheveux.' },
  { name: 'Tieffelin', skins: ['#c0504a', '#a04060', '#8a4a8a', '#5a5aa0', '#d08a7a', '#6a3a4a'], h: 'normal', horns: 'small', tail: 'spade', hp: 1, bonus: { merchant: 1.1 }, desc: 'Descendants infernaux, charmeurs.' },
  { name: 'Sylvain', skins: ['#8a6a4a', '#6a7a4a', '#a08a5a', '#5a6a5a', '#7a5a42', '#9aa070'], h: 'tall', horns: 'antler', leaves: true, ears: 'elf', hp: 1.05, bonus: { farmer: 1.3 }, desc: 'Êtres d’écorce. Les fermes prospèrent avec eux.' },
  { name: 'Félin', skins: ['#d8904a', '#a8a8a8', '#e8d8c0', '#3a3438', '#c8a060', '#8a6a5a'], h: 'normal', head: 'cat', ears: 'cat', tail: 'cat', fur: true, hp: 1, bonus: { guard: 1.1 }, desc: 'Agiles et curieux.' },
];
export const raceOf = (a) => RACES[a.race | 0] || RACES[0];
export const skinOf = (a) => { const r = raceOf(a); return r.skins[(a.skin | 0) % r.skins.length]; };
export const raceHp = (a, traits) => Math.round(100 * raceOf(a).hp * (traits.includes('sturdy') ? 1.3 : 1));
export const HAIR_COL = ['#2a1c16', '#5a3422', '#8c5628', '#c98c3c', '#e8ca70', '#e4e0d6', '#ac3c2a', '#d6668a', '#4c5c94', '#3a3a42'];
export const EYE_COL = ['#2a2438', '#3a64b0', '#3a8a4a', '#7a4a2a', '#7a7a92'];
export const CLOTH = ['#b8423a', '#d8783a', '#d8b040', '#5a9a44', '#3a8a7a', '#3a62a8', '#6a4aa0', '#a83a7a', '#e8e0cc', '#8a6040', '#4e4a52', '#2e3a5a'];
export const SHOES = ['#4a3020', '#2a2a2e', '#7a5030', '#8a7a60'];

export const OPT = {
  race: RACES.map((r) => r.name),
  body: ['Fine', 'Robuste'],
  hair: ['Chauve', 'Court', 'Long', 'Queue de cheval', 'Chignon', 'Bouclé', 'Crête', 'Carré', 'Tresses'],
  beard: ['Aucune', 'Moustache', 'Barbe courte', 'Grande barbe'],
  top: ['Tunique', 'Chemise & gilet', 'Robe', 'Tablier', 'Armure', 'Manteau'],
  hat: ['Aucun', 'Chapeau de paille', 'Bonnet', 'Capuche', 'Casque', 'Couronne de fleurs', 'Béret', 'Bandana', 'Chapeau de mage'],
  acc: ['Aucun', 'Lunettes', 'Écharpe', 'Sacoche', 'Cape', 'Boucle d’oreille'],
};

export const FIELDS = [
  { k: 'race', label: 'Race', type: 'cycle', opts: OPT.race },
  { k: 'body', label: 'Silhouette', type: 'cycle', opts: OPT.body },
  { k: 'skin', label: 'Peau', type: 'swatch', pal: (a) => raceOf(a).skins },
  { k: 'hair', label: 'Coiffure', type: 'cycle', opts: OPT.hair },
  { k: 'hairColor', label: 'Cheveux', type: 'swatch', pal: HAIR_COL },
  { k: 'eyes', label: 'Yeux', type: 'swatch', pal: EYE_COL },
  { k: 'beard', label: 'Pilosité', type: 'cycle', opts: OPT.beard },
  { k: 'top', label: 'Vêtement', type: 'cycle', opts: OPT.top },
  { k: 'topColor', label: 'Couleur', type: 'swatch', pal: CLOTH },
  { k: 'bottomColor', label: 'Pantalon', type: 'swatch', pal: CLOTH },
  { k: 'shoes', label: 'Chaussures', type: 'swatch', pal: SHOES },
  { k: 'hat', label: 'Couvre-chef', type: 'cycle', opts: OPT.hat },
  { k: 'hatColor', label: 'Couleur', type: 'swatch', pal: CLOTH },
  { k: 'acc', label: 'Accessoire', type: 'cycle', opts: OPT.acc },
  { k: 'accColor', label: 'Couleur', type: 'swatch', pal: CLOTH },
];

export function randomAppearance(race = ri(0, RACES.length - 1)) {
  const R = RACES[race];
  return {
    race,
    body: R.big || R.h === 'short' ? (chance(0.7) ? 1 : 0) : ri(0, 1),
    skin: ri(0, SKIN.length - 1),
    hair: chance(0.08) ? 0 : ri(1, OPT.hair.length - 1),
    hairColor: ri(0, HAIR_COL.length - 1),
    eyes: ri(0, EYE_COL.length - 1),
    beard: race === 2 ? (chance(0.85) ? ri(2, 3) : 0) : R.head ? 0 : chance(0.3) ? ri(1, 3) : 0,
    top: ri(0, OPT.top.length - 1),
    topColor: ri(0, CLOTH.length - 1),
    bottomColor: pick([9, 10, 11, 5, 3, 8, 0]),
    shoes: ri(0, SHOES.length - 1),
    hat: chance(0.45) ? ri(1, OPT.hat.length - 1) : 0,
    hatColor: ri(0, CLOTH.length - 1),
    acc: chance(0.4) ? ri(1, OPT.acc.length - 1) : 0,
    accColor: ri(0, CLOTH.length - 1),
  };
}

const FIRST = ['Aubin', 'Bérénice', 'Clovis', 'Daphné', 'Édouard', 'Fleur', 'Gaspard', 'Héloïse', 'Isidore', 'Jeanne',
  'Léon', 'Margot', 'Nestor', 'Odile', 'Perrine', 'Quentin', 'Rosalie', 'Sixtine', 'Théo', 'Ursule', 'Victor', 'Yvette',
  'Anselme', 'Blanche', 'Corentin', 'Mahaut', 'Gauvain', 'Iseult', 'Tristan', 'Enguerrand', 'Aliénor', 'Bertille', 'Hugo',
  'Lison', 'Mathis', 'Pernelle', 'Renaud', 'Solène', 'Thibault', 'Garance', 'Armand', 'Capucine', 'Firmin', 'Gilberte',
  'Ninon', 'Ombeline', 'Philibert', 'Sidonie', 'Barnabé', 'Clémence', 'Eudes', 'Agathe', 'Basile', 'Apolline'];
const LAST = ['du Moulin', 'Lebrun', 'Fournier', 'de la Rive', 'Boisvert', 'Pierrefeu', 'Marchal', 'Lefèvre', 'Courtil',
  'Beaupré', 'Rochebrune', 'Vasseur', 'Fontaine', 'Laforge', 'Granger', 'Sablon', 'Brisevent', 'Valmont', 'Lecoq', 'Marais'];

export const randomName = () => `${pick(FIRST)} ${pick(LAST)}`;

export function randomTraits() {
  const keys = Object.keys(TRAITS);
  const out = [];
  while (out.length < 2) {
    const k = pick(keys);
    if (out.includes(k) || out.some((o) => TRAITS[o].opp === k)) continue;
    out.push(k);
  }
  return out;
}

export function randomCitizen() {
  const jobs = Object.keys(JOBS);
  return { name: randomName(), age: ri(17, 62), job: pick(jobs), traits: randomTraits(), app: randomAppearance() };
}
