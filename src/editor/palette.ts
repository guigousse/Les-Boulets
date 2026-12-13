/**
 * Catalogue de l'éditeur de niveaux : les blocs qu'on peut poser, rangés par
 * catégorie. Chaque bloc dit dans quelles ères il est « chez lui » et fabrique
 * sa définition pour l'ère choisie (une cible est un glyphe chez les Aztèques,
 * une jauge à la Cité Vapeur…).
 *
 * Pour enrichir le jeu : ajouter une entrée ici (et, si c'est une nouvelle
 * mécanique, son type dans `data/types.ts`).
 */
import type { ElementDef, TargetVariant } from '../data/types';

export type Era = 'aztec' | 'egypt' | 'medieval' | 'steam' | 'future';
export const ERAS: { id: Era; name: string }[] = [
  { id: 'aztec', name: 'Aztèques' },
  { id: 'egypt', name: 'Égypte' },
  { id: 'medieval', name: 'Médiéval' },
  { id: 'steam', name: 'Cité Vapeur' },
  { id: 'future', name: 'Néo-Orbite' },
];

export const AMBIENCES: Record<Era, string[]> = {
  aztec: ['dawn', 'jungle', 'dusk', 'blaze', 'lagoon', 'obsidian', 'market'],
  egypt: ['desert', 'tomb', 'nile', 'sunset'],
  medieval: ['rampart', 'forge', 'joust', 'dungeon', 'lair'],
  steam: ['station', 'pipes', 'factory', 'airship', 'boiler'],
  future: ['orbit', 'greenhouse', 'quantum', 'neon', 'core'],
};

export type Category = 'static' | 'dynamic' | 'enemy' | 'target' | 'warp' | 'zone' | 'bonus';
export const CATEGORIES: { id: Category; name: string }[] = [
  { id: 'static', name: 'Blocs statiques' },
  { id: 'dynamic', name: 'Blocs dynamiques' },
  { id: 'enemy', name: 'Ennemis' },
  { id: 'target', name: 'Cibles et énigmes' },
  { id: 'warp', name: 'Téléporteurs et propulseurs' },
  { id: 'zone', name: 'Zones' },
  { id: 'bonus', name: 'Bonus et objectifs' },
];

/** Fabrique d'identifiants uniques dans la salle (`cible-1`, `cible-2`…). */
export type IdMaker = (prefix: string) => string;

export interface PaletteItem {
  key: string;
  cat: Category;
  /** Nom affiché, éventuellement propre à l'ère. */
  label: (era: Era) => string;
  /** Ères où le bloc est chez lui ; `all` = toutes. */
  eras: Era[] | 'all';
  /** Définition(s) posée(s) au point (x, y) de la salle. */
  make: (era: Era, x: number, y: number, id: IdMaker) => ElementDef[];
}

const ALL = 'all' as const;
const same = (s: string) => () => s;

export const TARGET_VARIANTS: Record<Era, TargetVariant[]> = {
  aztec: ['glyph', 'flame', 'crystal', 'eclipse'],
  egypt: ['ankh', 'eye', 'lotus'],
  medieval: ['crest', 'bell', 'brazier', 'switch', 'lever'],
  steam: ['gauge', 'switch'],
  future: ['node', 'crystal'],
};

const TARGET_NAME: Record<Era, string> = {
  aztec: 'Cible glyphe',
  egypt: 'Cible ânkh',
  medieval: 'Cible blason',
  steam: 'Cible jauge',
  future: 'Cible nœud',
};

const JAR_NAME: Record<Era, string> = {
  aztec: 'Jarre à pièces',
  egypt: 'Urne à pièces',
  medieval: 'Coffre à pièces',
  steam: 'Panier à pièces',
  future: 'Caisson à pièces',
};

const WARP_NAME: Record<Era, string> = {
  aztec: 'Miroirs jumeaux',
  egypt: 'Miroirs jumeaux',
  medieval: 'Miroirs jumeaux',
  steam: 'Miroirs jumeaux',
  future: 'Portails jumeaux',
};

const PHASE_NAME: Record<Era, string> = {
  aztec: 'Bloc de jade à éclipse',
  egypt: 'Dalle de pierre à éclipse',
  medieval: 'Bloc de pierre à éclipse',
  steam: 'Bloc de fonte escamotable',
  future: 'Bloc holographique',
};

export const PALETTE: PaletteItem[] = [
  // ——— Blocs statiques
  {
    key: 'wall',
    cat: 'static',
    label: same('Mur'),
    eras: ALL,
    make: (_e, x, y) => [{ type: 'wall', points: [x - 40, y, x + 40, y] }],
  },
  {
    key: 'wall3',
    cat: 'static',
    label: same('Mur coudé (3 points)'),
    eras: ALL,
    make: (_e, x, y) => [{ type: 'wall', points: [x - 40, y - 30, x, y + 20, x + 40, y - 30] }],
  },
  {
    key: 'hazard',
    cat: 'static',
    label: (e) => ({ aztec: 'Paroi de lave', egypt: 'Paroi de braises', medieval: 'Pointes', steam: 'Conduite brûlante', future: 'Laser' })[e],
    eras: ALL,
    make: (_e, x, y) => [{ type: 'hazard', points: [x, y - 60, x, y + 60] }],
  },
  { key: 'bumper', cat: 'static', label: same('Bumper'), eras: ALL, make: (_e, x, y) => [{ type: 'bumper', x, y, r: 18 }] },
  {
    key: 'crackedWall',
    cat: 'static',
    label: same('Paroi fissurée'),
    eras: ALL,
    make: (_e, x, y) => [{ type: 'crackedWall', x1: x - 40, y1: y, x2: x + 40, y2: y, hp: 3 }],
  },
  {
    key: 'door',
    cat: 'static',
    label: same('Porte (énigme)'),
    eras: ALL,
    make: (_e, x, y) => [{ type: 'door', puzzle: 'enigme', x1: x - 40, y1: y, x2: x + 40, y2: y }],
  },
  {
    key: 'secretDoor',
    cat: 'static',
    label: same('Passage dérobé'),
    eras: ALL,
    make: (_e, x, y) => [{ type: 'door', puzzle: 'secret', x1: x - 40, y1: y, x2: x + 40, y2: y, secret: true }],
  },
  { key: 'square', cat: 'static', label: same('Bloc carré'), eras: ALL, make: (_e, x, y) => [{ type: 'block', shape: 'square', x, y, w: 50 }] },
  { key: 'rect', cat: 'static', label: same('Bloc rectangle'), eras: ALL, make: (_e, x, y) => [{ type: 'block', shape: 'rect', x, y, w: 90, h: 30 }] },
  { key: 'circleBlock', cat: 'static', label: same('Bloc rond'), eras: ALL, make: (_e, x, y) => [{ type: 'block', shape: 'circle', x, y, w: 50 }] },
  {
    key: 'triangle',
    cat: 'static',
    label: same('Triangle rectangle'),
    eras: ALL,
    make: (_e, x, y) => [{ type: 'block', shape: 'triangle', x, y, w: 60, h: 60 }],
  },
  {
    key: 'sideGate',
    cat: 'static',
    label: same('Herse latérale + bouton'),
    eras: ['medieval'],
    make: (_e, x, y, id) => {
      const g = id('herse');
      return [
        { type: 'sideGate', id: g, side: x < 200 ? 'left' : 'right', y },
        { type: 'gateButton', id: g, x: x < 200 ? x + 80 : x - 80, y: y + 60 },
      ];
    },
  },

  // ——— Blocs dynamiques
  {
    key: 'diverter',
    cat: 'dynamic',
    label: same('Aiguillage + levier'),
    eras: ['aztec', 'egypt'],
    make: (_e, x, y, id) => {
      const l = id('levier');
      return [
        { type: 'diverter', id: l, x, y, len: 70, a: 30, b: 150 },
        { type: 'lever', id: l, x: x + 60, y: y + 80 },
      ];
    },
  },
  {
    key: 'hourglass',
    cat: 'dynamic',
    label: same('Sablier + porte de sable'),
    eras: ['egypt'],
    make: (_e, x, y, id) => {
      const h = id('sablier');
      return [
        { type: 'hourglass', id: h, x, y: y + 80, time: 6 },
        { type: 'sandGate', id: h, x1: x - 40, y1: y, x2: x + 40, y2: y },
      ];
    },
  },
  {
    key: 'gear',
    cat: 'dynamic',
    label: same('Engrenage'),
    eras: ['steam'],
    make: (_e, x, y) => [{ type: 'gear', x, y, r: 60, teeth: 6, speed: 0.25, coins: 3 }],
  },
  {
    key: 'piston',
    cat: 'dynamic',
    label: same('Piston'),
    eras: ['steam'],
    make: (_e, x, y) => [{ type: 'piston', x, y, angle: -90, len: 40, period: 2.5 }],
  },
  {
    key: 'fan',
    cat: 'dynamic',
    label: same('Soufflerie orientable'),
    eras: ['steam'],
    make: (_e, x, y) => [{ type: 'fan', x, y, angles: [-90, -45], range: 220 }],
  },
  {
    key: 'train',
    cat: 'dynamic',
    label: same('Train (2 voies)'),
    eras: ['steam'],
    make: (_e, _x, y, id) => [{ type: 'train', y, y2: y + 160, bouletId: id('b'), hp: 10 }],
  },
  {
    key: 'forceField',
    cat: 'dynamic',
    label: same('Champ de force'),
    eras: ['future'],
    make: (_e, x, y) => [{ type: 'forceField', x1: x - 50, y1: y, x2: x + 50, y2: y, period: 4, on: 2 }],
  },
  {
    key: 'ramp',
    cat: 'dynamic',
    label: same('Rampe'),
    eras: ['steam'],
    make: (_e, x, y) => [{ type: 'ramp', x, y, angle: -90, path: [x, y - 120, x + 80, y - 200] }],
  },

  {
    key: 'phaseBlock',
    cat: 'dynamic',
    label: (e) => PHASE_NAME[e],
    eras: ALL,
    make: (_e, x, y) => [{ type: 'phaseBlock', shape: 'square', x, y, w: 50, period: 4, on: 2.5 }],
  },
  {
    key: 'phaseBlockLever',
    cat: 'dynamic',
    label: (e) => `${PHASE_NAME[e]} + levier`,
    eras: ALL,
    make: (_e, x, y, id) => {
      const l = id('levier');
      return [
        { type: 'phaseBlock', shape: 'square', x, y, w: 50, by: l },
        { type: 'lever', id: l, x: x < 200 ? x + 90 : x - 90, y: y + 70 },
      ];
    },
  },

  // ——— Ennemis
  { key: 'totem', cat: 'enemy', label: same('Totem-Compteur'), eras: ['aztec'], make: (_e, x, y) => [{ type: 'totem', x, y }] },
  {
    key: 'jammer',
    cat: 'enemy',
    label: same('Brouilleur'),
    eras: ['aztec'],
    make: (_e, x, y) => [{ type: 'jammer', x, y, dx: 60, dy: 0, period: 4 }],
  },
  {
    key: 'shieldBearer',
    cat: 'enemy',
    label: same('Porteur de bouclier'),
    eras: ['aztec'],
    make: (_e, x, y) => [{ type: 'shieldBearer', x, y, trigger: { x: x + 90, y: y + 90 } }],
  },
  {
    key: 'guard',
    cat: 'enemy',
    label: (e) => (e === 'future' ? 'Droïde patrouilleur' : 'Soldat'),
    eras: ['medieval', 'steam', 'future'],
    make: (_e, x, y, id) => [{ type: 'guard', id: id('garde'), x, y, dx: 60, hp: 3 }],
  },
  {
    key: 'swordsman',
    cat: 'enemy',
    label: same('Chevalier à l’épée'),
    eras: ['medieval'],
    make: (_e, x, y, id) => [{ type: 'swordsman', id: id('epee'), x, y, dx: 50, hp: 4 }],
  },
  {
    key: 'crossbow',
    cat: 'enemy',
    label: same('Arbalétrier'),
    eras: ['medieval'],
    make: (_e, x, y, id) => [{ type: 'crossbow', id: id('arbalete'), x, y, period: 3, hp: 3 }],
  },
  {
    key: 'roamer',
    cat: 'enemy',
    label: same('Geôlier'),
    eras: ['medieval'],
    make: (_e, x, y, id) => [{ type: 'roamer', id: id('geolier'), x: x - 60, y: y - 40, w: 120, h: 80, hp: 4 }],
  },
  {
    key: 'mageFrost',
    cat: 'enemy',
    label: same('Mage de givre (gèle les flippers)'),
    eras: ['medieval'],
    make: (_e, x, y, id) => [{ type: 'mage', id: id('mage'), spell: 'frost', x, y, period: 7, duration: 5, hp: 4 }],
  },
  {
    key: 'mageConfuse',
    cat: 'enemy',
    label: same('Mage de confusion (inverse les flippers)'),
    eras: ['medieval'],
    make: (_e, x, y, id) => [{ type: 'mage', id: id('mage'), spell: 'confuse', x, y, period: 8, duration: 4, hp: 4 }],
  },
  {
    key: 'automaton',
    cat: 'enemy',
    label: same('Automate souffleur'),
    eras: ['steam'],
    make: (_e, x, y, id) => [{ type: 'automaton', id: id('automate'), x, y, dx: 60, hp: 3 }],
  },

  // ——— Cibles et énigmes
  {
    key: 'target',
    cat: 'target',
    label: (e) => TARGET_NAME[e],
    eras: ALL,
    make: (e, x, y, id) => [{ type: 'target', id: id('cible'), x, y, variant: TARGET_VARIANTS[e][0]! }],
  },
  {
    key: 'movingTarget',
    cat: 'target',
    label: (e) => `${TARGET_NAME[e]} mobile`,
    eras: ALL,
    make: (e, x, y, id) => [{ type: 'target', id: id('cible'), x, y, variant: TARGET_VARIANTS[e][0]!, dx: 50, period: 3 }],
  },
  {
    key: 'secret',
    cat: 'target',
    label: same('Bouton secret'),
    eras: ALL,
    make: (_e, x, y, id) => [{ type: 'target', id: id('secret'), x, y, variant: 'secret' }],
  },
  { key: 'sluice', cat: 'target', label: same('Vanne'), eras: ['aztec'], make: (_e, x, y, id) => [{ type: 'sluice', id: id('vanne'), x, y }] },
  {
    key: 'sunbeam',
    cat: 'target',
    label: same('Soleil de Râ'),
    eras: ['egypt'],
    make: (_e, x, y) => [{ type: 'sunbeam', x, y, angle: 0 }],
  },
  {
    key: 'scarab',
    cat: 'target',
    label: same('Scarabée-miroir'),
    eras: ['egypt'],
    make: (_e, x, y) => [{ type: 'scarab', x, y, angles: [45, 135] }],
  },
  {
    key: 'sunGlyph',
    cat: 'target',
    label: same('Œil solaire'),
    eras: ['egypt'],
    make: (_e, x, y, id) => [{ type: 'sunGlyph', id: id('oeil'), x, y }],
  },

  // ——— Téléporteurs et propulseurs
  {
    key: 'mirror',
    cat: 'warp',
    label: (e) => WARP_NAME[e],
    eras: ['egypt', 'future'],
    make: (_e, x, y, id) => {
      const a = id('miroir');
      const b = id('miroir');
      return [
        { type: 'mirror', id: a, x: x - 70, y, to: b },
        { type: 'mirror', id: b, x: x + 70, y: y - 120, to: a },
      ];
    },
  },
  {
    key: 'wallPipe',
    cat: 'warp',
    label: same('Tuyaux aller-retour'),
    eras: ['steam', 'future'],
    make: (_e, _x, y, id) => {
      const a = id('tuyau');
      const b = id('tuyau');
      return [
        { type: 'wallPipe', id: a, side: 'left', y, mode: 'open', to: b },
        { type: 'wallPipe', id: b, side: 'right', y: y - 120, mode: 'open' },
      ];
    },
  },
  {
    key: 'ceilingPipe',
    cat: 'warp',
    label: same('Tuyau au plafond'),
    eras: ['steam'],
    make: (_e, x, _y, id) => [{ type: 'wallPipe', id: id('tuyau'), side: 'top', x, mode: 'open' }],
  },
  {
    key: 'steamPipe',
    cat: 'warp',
    label: same('Tuyau à vapeur'),
    eras: ['steam'],
    make: (_e, x, y, id) => [{ type: 'wallPipe', id: id('tuyau'), side: x < 200 ? 'left' : 'right', y, mode: 'steam', period: 4, on: 1 }],
  },
  {
    key: 'suckPipe',
    cat: 'warp',
    label: same('Tuyau aspirant'),
    eras: ['steam'],
    make: (_e, x, y, id) => [{ type: 'wallPipe', id: id('tuyau'), side: x < 200 ? 'left' : 'right', y, mode: 'suck', period: 5, on: 2 }],
  },
  {
    key: 'freePipe',
    cat: 'warp',
    label: same('Conduits sur le terrain (paire)'),
    eras: ['steam'],
    make: (_e, x, y, id) => {
      const a = id('tuyau');
      const b = id('tuyau');
      return [
        { type: 'wallPipe', id: a, side: 'free', x: Math.max(80, x - 80), y, angle: 0, mode: 'open', to: b },
        { type: 'wallPipe', id: b, side: 'free', x: Math.min(320, x + 80), y: y - 120, angle: 180, mode: 'open' },
      ];
    },
  },
  {
    key: 'freeSteamPipe',
    cat: 'zone',
    label: same('Conduit cracheur sur le terrain'),
    eras: ['steam'],
    make: (_e, x, y, id) => [{ type: 'wallPipe', id: id('tuyau'), side: 'free', x, y, angle: -90, mode: 'steam', period: 4, on: 1.2 }],
  },
  {
    key: 'vortex',
    cat: 'warp',
    label: same('Tourbillon'),
    eras: ['egypt'],
    make: (_e, x, y) => [{ type: 'vortex', x, y, out: -90 }],
  },
  {
    key: 'booster',
    cat: 'warp',
    label: same('Anneau d’accélération'),
    eras: ['future'],
    make: (_e, x, y) => [{ type: 'booster', x, y, angle: -90 }],
  },

  // ——— Zones
  {
    key: 'current',
    cat: 'zone',
    label: same('Courant d’eau'),
    eras: ['aztec'],
    make: (_e, x, y) => [{ type: 'current', x: x - 40, y: y - 60, w: 80, h: 120, dir: 'up' }],
  },
  {
    key: 'quicksand',
    cat: 'zone',
    label: same('Sables mouvants'),
    eras: ['egypt'],
    make: (_e, x, y) => [{ type: 'quicksand', x: x - 50, y: y - 30, w: 100, h: 60 }],
  },
  {
    key: 'forge',
    cat: 'zone',
    label: same('Forge (feu)'),
    eras: ['medieval'],
    make: (_e, x, y) => [{ type: 'forge', x: x - 40, y: y - 30, w: 80, h: 60 }],
  },
  {
    key: 'steamVent',
    cat: 'zone',
    label: same('Jet de vapeur'),
    eras: ['steam'],
    make: (_e, x, y) => [{ type: 'steamVent', x: x - 25, y: y - 80, w: 50, h: 120, dir: 'up', period: 3, on: 1 }],
  },
  {
    key: 'antigrav',
    cat: 'zone',
    label: same('Bulle d’apesanteur'),
    eras: ['future'],
    make: (_e, x, y) => [{ type: 'antigrav', x: x - 50, y: y - 80, w: 100, h: 160, period: 6, on: 3 }],
  },

  // ——— Bonus et objectifs
  { key: 'coins', cat: 'bonus', label: same('Ligne de pièces'), eras: ALL, make: (_e, x, y) => [{ type: 'coins', path: [x - 40, y, x + 40, y], n: 4 }] },
  { key: 'redCoin', cat: 'bonus', label: same('Pièce rouge'), eras: ALL, make: (_e, x, y) => [{ type: 'redCoin', x, y }] },
  { key: 'jar', cat: 'bonus', label: (e) => JAR_NAME[e], eras: ALL, make: (_e, x, y) => [{ type: 'jar', x, y, coins: 8 }] },
  {
    key: 'cage',
    cat: 'bonus',
    label: same('Cage à boulet'),
    eras: ALL,
    make: (_e, x, y, id) => [{ type: 'cage', bouletId: id('b'), x, y, hp: 2 }],
  },
  { key: 'portal', cat: 'bonus', label: same('Portail de fin'), eras: ALL, make: (_e, x, y) => [{ type: 'portal', x, y }] },
  {
    key: 'hint',
    cat: 'bonus',
    label: same('Plaque d’indice'),
    eras: ALL,
    make: (_e, x, y) => [{ type: 'hint', x, y, text: 'Indice', icon: 'target' }],
  },
];

export function isNative(item: PaletteItem, era: Era): boolean {
  return item.eras === 'all' || item.eras.includes(era);
}

/** Valeurs possibles des champs à choix, pour l'inspecteur. */
export const ENUMS: Record<string, string[]> = {
  variant: ['glyph', 'eclipse', 'flame', 'switch', 'lever', 'crystal', 'lotus', 'ankh', 'eye', 'bell', 'crest', 'brazier', 'gauge', 'node', 'secret'],
  mode: ['open', 'steam', 'suck'],
  dir: ['up', 'down', 'left', 'right'],
  altDir: ['up', 'down', 'left', 'right', 'off'],
  style: ['ramp', 'rail'],
  icon: ['up', 'target', 'timer', 'cage', 'water', 'climb', 'sluice', 'mirror', 'switch', 'sand', 'vortex', 'sun', 'hourglass', 'fire', 'guard', 'sword', 'bow', 'key', 'steam', 'pipe', 'piston', 'fan', 'float', 'laser', 'sequence', 'boost', 'ramp', 'secret'],
};
ENUMS.side = ['left', 'right', 'top', 'free'];
ENUMS.spell = ['frost', 'confuse'];
ENUMS.shape = ['square', 'rect', 'circle', 'triangle'];

/** Nom lisible d'un élément posé (liste des éléments). */
export function describe(el: ElementDef): string {
  const id = 'id' in el && el.id ? ` · ${el.id}` : '';
  return `${el.type}${id}`;
}
