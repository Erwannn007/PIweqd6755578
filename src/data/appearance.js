// Options d'apparence des habitants et générateurs aléatoires.
import { ri, chance, pick } from '../core/util.js';
import { JOBS, TRAITS } from './catalog.js';

export const SKIN = ['#f9dfc4', '#f0c8a0', '#dcaa7e', '#c08656', '#94603e', '#6a4430'];
export const HAIR_COL = ['#2a1c16', '#5a3422', '#8c5628', '#c98c3c', '#e8ca70', '#e4e0d6', '#ac3c2a', '#d6668a', '#4c5c94', '#3a3a42'];
export const EYE_COL = ['#2a2438', '#3a64b0', '#3a8a4a', '#7a4a2a', '#7a7a92'];
export const CLOTH = ['#b8423a', '#d8783a', '#d8b040', '#5a9a44', '#3a8a7a', '#3a62a8', '#6a4aa0', '#a83a7a', '#e8e0cc', '#8a6040', '#4e4a52', '#2e3a5a'];
export const SHOES = ['#4a3020', '#2a2a2e', '#7a5030', '#8a7a60'];

export const OPT = {
  body: ['Fine', 'Robuste'],
  hair: ['Chauve', 'Court', 'Long', 'Queue de cheval', 'Chignon', 'Bouclé', 'Crête', 'Carré', 'Tresses'],
  beard: ['Aucune', 'Moustache', 'Barbe courte', 'Grande barbe'],
  top: ['Tunique', 'Chemise & gilet', 'Robe', 'Tablier', 'Armure', 'Manteau'],
  hat: ['Aucun', 'Chapeau de paille', 'Bonnet', 'Capuche', 'Casque', 'Couronne de fleurs', 'Béret', 'Bandana'],
  acc: ['Aucun', 'Lunettes', 'Écharpe', 'Sacoche', 'Cape', 'Boucle d’oreille'],
};

export const FIELDS = [
  { k: 'body', label: 'Silhouette', type: 'cycle', opts: OPT.body },
  { k: 'skin', label: 'Peau', type: 'swatch', pal: SKIN },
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

export function randomAppearance() {
  return {
    body: ri(0, 1),
    skin: ri(0, SKIN.length - 1),
    hair: chance(0.08) ? 0 : ri(1, OPT.hair.length - 1),
    hairColor: ri(0, HAIR_COL.length - 1),
    eyes: ri(0, EYE_COL.length - 1),
    beard: chance(0.3) ? ri(1, 3) : 0,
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
