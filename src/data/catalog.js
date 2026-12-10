// Catalogue de toutes les données du jeu : terrain, sols, bâtiments, objets, métiers, traits.
// Ajouter un élément ici suffit en général à le rendre disponible dans les menus.

export const MAP_W = 56, MAP_H = 56;
export const SEC_PER_HOUR = 10; // secondes réelles par heure de jeu (vitesse x1)
export const T = { WATER: 0, SAND: 1, GRASS: 2 };

export const RES_INFO = {
  wood: { name: 'Bois', icon: '🪵' },
  stone: { name: 'Pierre', icon: '🪨' },
  food: { name: 'Nourriture', icon: '🌾' },
  gold: { name: 'Or', icon: '🪙' },
};

export const FLOORS = {
  path_dirt: { name: 'Chemin de terre', cost: {} },
  path_stone: { name: 'Pavés', cost: { stone: 1 } },
  path_brick: { name: 'Briques', cost: { stone: 2 } },
  path_plank: { name: 'Planches', cost: { wood: 1 } },
  wood: { name: 'Parquet', cost: { wood: 1 } },
  stone: { name: 'Dallage', cost: { stone: 1 } },
  soil: { name: 'Terre labourée', hidden: true },
};
// Sols sur lesquels on marche plus vite (les habitants les préfèrent)
export const FAST_FLOORS = new Set(['path_dirt', 'path_stone', 'path_brick', 'path_plank', 'wood', 'stone']);

// furniture : [type, dx, dy] placés automatiquement à la construction
export const BUILDINGS = {
  house: {
    name: 'Maison', desc: 'Deux lits : loge deux habitants.', w: 3, h: 3, walls: 'timber', roof: '#a8493a',
    floor: 'wood', cost: { wood: 30, stone: 8 },
    furniture: [['bed', 0, 0], ['bed', 2, 0], ['table', 0, 2], ['chest', 2, 2]],
  },
  manor: {
    name: 'Grande maison', desc: 'Quatre lits pour une grande famille.', w: 4, h: 3, walls: 'timber', roof: '#3f6a8a',
    floor: 'wood', cost: { wood: 55, stone: 20, gold: 10 },
    furniture: [['bed', 0, 0], ['bed', 1, 0], ['bed', 3, 0], ['bed', 3, 1], ['table', 0, 2], ['rug', 1, 1], ['bookshelf', 3, 2]],
  },
  storage: {
    name: 'Entrepôt', desc: 'Les ressources récoltées y sont déposées.', w: 3, h: 2, walls: 'plank', roof: '#7a5636',
    floor: 'wood', cost: { wood: 20 }, storage: true,
    furniture: [['crate', 0, 0], ['barrel', 2, 0], ['crate', 2, 1], ['barrel', 0, 1]],
  },
  farm: {
    name: 'Champ', desc: 'Les fermiers y cultivent du blé.', w: 3, h: 3, walls: null, floor: 'soil',
    cost: { wood: 5 }, job: 'farmer', slots: 2, crops: true,
  },
  lumber: {
    name: 'Cabane du bûcheron', desc: 'Poste de travail des bûcherons.', w: 2, h: 2, walls: 'plank', roof: '#5d7a3a',
    floor: 'wood', cost: { wood: 15 }, job: 'woodcutter', slots: 2, furniture: [['logpile', 0, 0]],
  },
  quarry: {
    name: 'Atelier du carrier', desc: 'Poste de travail des carriers.', w: 2, h: 2, walls: 'stone', roof: '#5a6478',
    floor: 'stone', cost: { wood: 20 }, job: 'miner', slots: 2, furniture: [['stoneblock', 0, 0]],
  },
  tavern: {
    name: 'Taverne', desc: 'On y mange mieux et on y fait la fête le soir.', w: 4, h: 3, walls: 'timber', roof: '#7a2f3a',
    floor: 'wood', cost: { wood: 40, stone: 15 }, eatery: true,
    furniture: [['stove', 0, 0], ['barrel', 3, 0], ['table', 1, 1], ['table', 3, 1], ['chair', 0, 1], ['chair', 3, 2]],
  },
  market: {
    name: 'Étal du marché', desc: 'Le marchand y vend les surplus contre de l’or.', w: 2, h: 2, walls: null,
    floor: 'path_stone', cost: { wood: 15, gold: 10 }, job: 'merchant', slots: 1,
    furniture: [['stall', 0, 0], ['crate', 1, 0]],
  },
  tower: {
    name: 'Tour de garde', desc: 'Les gardes y prennent leur poste.', w: 2, h: 2, walls: 'stone', wallH: 38, slits: true,
    roof: '#4a5a7a', floor: 'stone', cost: { wood: 20, stone: 25 }, job: 'guard', slots: 2,
    furniture: [['weaponrack', 0, 0]],
  },
};

// cat : nature | deco | furniture (à l'intérieur) ; anywhere : dedans ou dehors
// block : bloque le passage ; soft : supprimé automatiquement si on construit dessus
export const OBJECTS = {
  tree_oak: { name: 'Chêne', cat: 'nature', block: true, res: 'wood', cost: { gold: 2 }, shadow: 9 },
  tree_pine: { name: 'Sapin', cat: 'nature', block: true, res: 'wood', cost: { gold: 2 }, shadow: 8 },
  tree_birch: { name: 'Bouleau', cat: 'nature', block: true, res: 'wood', cost: { gold: 2 }, shadow: 7 },
  tree_maple: { name: 'Érable roux', cat: 'nature', block: true, res: 'wood', cost: { gold: 3 }, shadow: 9 },
  tree_fruit: { name: 'Pommier', cat: 'nature', block: true, res: 'wood', cost: { gold: 4 }, shadow: 9 },
  sapling: { name: 'Jeune arbre', cat: 'nature', cost: { gold: 1 } },
  stump: { name: 'Souche', hidden: true },
  bush: { name: 'Buisson à baies', cat: 'nature', block: true, cost: { gold: 1 }, shadow: 6 },
  rock: { name: 'Rocher', cat: 'nature', block: true, res: 'stone', cost: { gold: 3 }, shadow: 8 },
  flowers_red: { name: 'Coquelicots', cat: 'nature', soft: true, cost: {} },
  flowers_yellow: { name: 'Boutons d’or', cat: 'nature', soft: true, cost: {} },
  flowers_blue: { name: 'Bleuets', cat: 'nature', soft: true, cost: {} },
  flowers_mix: { name: 'Prairie fleurie', cat: 'nature', soft: true, cost: {} },
  tallgrass: { name: 'Hautes herbes', cat: 'nature', soft: true, cost: {} },
  mushrooms: { name: 'Champignons', cat: 'nature', soft: true, cost: {} },

  lantern: { name: 'Lanterne', cat: 'deco', block: true, light: 1, cost: { wood: 2, gold: 2 } },
  campfire: { name: 'Feu de camp', cat: 'deco', block: true, light: 1.4, fire: true, cost: { wood: 3 } },
  fence: { name: 'Clôture', cat: 'deco', block: true, cost: { wood: 1 } },
  bench: { name: 'Banc', cat: 'deco', seat: true, cost: { wood: 3 } },
  well: { name: 'Puits', cat: 'deco', block: true, cost: { stone: 10 }, shadow: 9 },
  statue: { name: 'Statue', cat: 'deco', block: true, cost: { stone: 15, gold: 20 } },
  banner: { name: 'Bannière', cat: 'deco', block: true, cost: { wood: 2, gold: 3 } },
  signpost: { name: 'Panneau', cat: 'deco', block: true, cost: { wood: 2 } },
  flowerpot: { name: 'Pot de fleurs', cat: 'deco', anywhere: true, cost: { gold: 1 } },
  barrel: { name: 'Tonneau', cat: 'deco', anywhere: true, cost: { wood: 2 } },
  crate: { name: 'Caisse', cat: 'deco', anywhere: true, cost: { wood: 2 } },
  grave: { name: 'Tombe', cat: 'deco', block: true, cost: { stone: 2 } },

  bed: { name: 'Lit', cat: 'furniture', bed: true, cost: { wood: 6 } },
  table: { name: 'Table', cat: 'furniture', cost: { wood: 4 } },
  chair: { name: 'Chaise', cat: 'furniture', seat: true, cost: { wood: 2 } },
  chest: { name: 'Coffre', cat: 'furniture', cost: { wood: 4 } },
  stove: { name: 'Fourneau', cat: 'furniture', light: 0.8, cost: { stone: 6 } },
  rug: { name: 'Tapis', cat: 'furniture', flat: true, cost: { gold: 3 } },
  bookshelf: { name: 'Bibliothèque', cat: 'furniture', cost: { wood: 6 } },
  plant: { name: 'Plante verte', cat: 'furniture', anywhere: true, cost: { gold: 2 } },

  logpile: { name: 'Tas de bûches', hidden: true },
  stoneblock: { name: 'Blocs de pierre', hidden: true },
  stall: { name: 'Comptoir', hidden: true },
  weaponrack: { name: 'Râtelier', hidden: true },
};

export const TREE_TYPES = ['tree_oak', 'tree_pine', 'tree_birch', 'tree_maple', 'tree_fruit'];

export const TERRAIN_TOOLS = {
  fill: { name: 'Remblayer', desc: 'Gagne une case sur la mer (à côté de la côte).', cost: { stone: 2 }, icon: '🏝️' },
  grass: { name: 'Semer de l’herbe', desc: 'Le sable devient de l’herbe.', cost: {}, icon: '🌱' },
  sand: { name: 'Ensabler', desc: 'L’herbe devient du sable.', cost: {}, icon: '🏖️' },
  dig: { name: 'Creuser', desc: 'Crée un bassin d’eau.', cost: {}, icon: '💧' },
  expand: { name: 'Agrandir l’île', desc: 'Ajoute tout un anneau de terre autour de l’île.', action: true, icon: '🌊' },
};

export const JOBS = {
  none: { name: 'Sans métier', icon: '🧺', desc: 'Flâne, discute et profite de la vie.' },
  farmer: { name: 'Fermier', icon: '🌾', building: 'farm', tool: 'hoe', desc: 'Sème et récolte le blé.' },
  woodcutter: { name: 'Bûcheron', icon: '🪓', building: 'lumber', tool: 'axe', desc: 'Abat et replante les arbres.' },
  miner: { name: 'Carrier', icon: '⛏️', building: 'quarry', tool: 'pick', desc: 'Extrait la pierre des rochers.' },
  merchant: { name: 'Marchand', icon: '🪙', building: 'market', desc: 'Vend les surplus contre de l’or.' },
  guard: { name: 'Garde', icon: '🛡️', building: 'tower', tool: 'spear', desc: 'Patrouille et chasse les loups.' },
};
// Ressource produite par métier (pour savoir quand livrer)
export const JOB_RES = { farmer: 'food', woodcutter: 'wood', miner: 'stone' };

export const TRAITS = {
  hardworking: { name: 'Travailleur', desc: 'Travaille 30 % plus vite.', opp: 'lazy' },
  lazy: { name: 'Paresseux', desc: 'Travaille moins vite et finit plus tôt.', opp: 'hardworking' },
  sociable: { name: 'Sociable', desc: 'Aime discuter, se fait vite des amis.', opp: 'loner' },
  loner: { name: 'Solitaire', desc: 'A peu besoin des autres.', opp: 'sociable' },
  brave: { name: 'Courageux', desc: 'Affronte les loups au lieu de fuir.', opp: 'coward' },
  coward: { name: 'Peureux', desc: 'Fuit le danger de très loin.', opp: 'brave' },
  glutton: { name: 'Gourmand', desc: 'A faim plus souvent.' },
  sturdy: { name: 'Robuste', desc: '+30 % de santé, encaisse mieux.' },
  early: { name: 'Lève-tôt', desc: 'Se couche et se lève tôt.', opp: 'nightowl' },
  nightowl: { name: 'Noctambule', desc: 'Vit la nuit, dort le matin.', opp: 'early' },
};
