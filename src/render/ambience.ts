/**
 * Palettes d'ambiance : chaque section a sa lumière (aube dorée, jungle,
 * crépuscule, brasier, lagon). Les couleurs viennent des pigments aztèques :
 * ocre, turquoise, rouge cochenille, or, jade.
 */
import type { Ambience } from '../data/types';

export interface Palette {
  floorLight: string;
  floorDark: string;
  grout: string;
  turquoise: string;
  red: string;
  gold: string;
  moss: string;
  /** Couleur des rayons de lumière, sans alpha : `rgba(${light},a)`. */
  light: string;
  wallLight: string;
  wallDark: string;
  jungle: string;
  jungleLeaf: string;
  jungleLeaf2: string;
  water: string;
  waterLight: string;
}

export const PALETTES: Record<Ambience, Palette> = {
  /** Désert : grès doré sous un soleil blanc, lapis et turquoise. */
  desert: {
    floorLight: '#e8c88e',
    floorDark: '#b58a52',
    grout: '#7a5a34',
    turquoise: '#2a9ac0',
    red: '#c8462a',
    gold: '#ffd25a',
    moss: '#c8a050',
    light: '255,236,180',
    wallLight: '#f0d8a4',
    wallDark: '#9a7044',
    jungle: '#e0a860',
    jungleLeaf: '#c88a48',
    jungleLeaf2: '#f0c47a',
    water: '#2a8ac8',
    waterLight: '#b8ecff',
  },
  /** Tombeau : pierre bleu nuit, or des pharaons, lueur des braseros. */
  tomb: {
    floorLight: '#5a6488',
    floorDark: '#2c3254',
    grout: '#161a30',
    turquoise: '#3fc0d8',
    red: '#d0503a',
    gold: '#f4c34a',
    moss: '#7a6a3a',
    light: '255,200,120',
    wallLight: '#7a84a8',
    wallDark: '#2a2f4c',
    jungle: '#0a0c1c',
    jungleLeaf: '#1a1e38',
    jungleLeaf2: '#262c50',
    water: '#3a6ac8',
    waterLight: '#b8d0ff',
  },
  /** Bords du Nil : grès clair, papyrus vert, eau turquoise. */
  nile: {
    floorLight: '#d8c89a',
    floorDark: '#8e8a5a',
    grout: '#54502e',
    turquoise: '#1fb5a8',
    red: '#c8502a',
    gold: '#f2c84a',
    moss: '#5a9a3a',
    light: '220,255,210',
    wallLight: '#e4d8aa',
    wallDark: '#7a7044',
    jungle: '#2a5a3a',
    jungleLeaf: '#3a7a3a',
    jungleLeaf2: '#5aa04a',
    water: '#1fa8c0',
    waterLight: '#c0fff4',
  },
  /** Couchant : grès rose et orangé, ombres violettes. */
  sunset: {
    floorLight: '#e8a888',
    floorDark: '#9a5a5a',
    grout: '#5a2e3a',
    turquoise: '#3ab8c8',
    red: '#d83a3a',
    gold: '#ffc84a',
    moss: '#a07040',
    light: '255,190,160',
    wallLight: '#f0c0a0',
    wallDark: '#8a4a4a',
    jungle: '#6a3048',
    jungleLeaf: '#8a4058',
    jungleLeaf2: '#c06a6a',
    water: '#3a8ac8',
    waterLight: '#c0e8ff',
  },
  /** Grotte d'obsidienne : pierre noire veinée de violet, lueurs froides. */
  obsidian: {
    floorLight: '#5a5068',
    floorDark: '#2a2433',
    grout: '#16121c',
    turquoise: '#7a5ae0',
    red: '#c23b6a',
    gold: '#e8c05a',
    moss: '#4a6a5a',
    light: '190,160,255',
    wallLight: '#8a7c9c',
    wallDark: '#3a3046',
    jungle: '#0c0a14',
    jungleLeaf: '#1c1830',
    jungleLeaf2: '#2a2448',
    water: '#5a4ab0',
    waterLight: '#c8b8ff',
  },
  /** Marché : terre cuite chaude, toiles colorées. */
  market: {
    floorLight: '#e0a878',
    floorDark: '#a0603a',
    grout: '#6a3820',
    turquoise: '#2fb5a3',
    red: '#d8402a',
    gold: '#ffc23a',
    moss: '#7aa03a',
    light: '255,200,140',
    wallLight: '#ecc69a',
    wallDark: '#8a5030',
    jungle: '#1a2410',
    jungleLeaf: '#2f4a1c',
    jungleLeaf2: '#4a6a24',
    water: '#2fa7b3',
    waterLight: '#a8f3f0',
  },
  dawn: {
    floorLight: '#d7b27c',
    floorDark: '#94693f',
    grout: '#5e4128',
    turquoise: '#2fb0a0',
    red: '#c23b26',
    gold: '#f4c34a',
    moss: '#6f9a35',
    light: '255,220,150',
    wallLight: '#e2c896',
    wallDark: '#7a5634',
    jungle: '#13261a',
    jungleLeaf: '#21452a',
    jungleLeaf2: '#2f6034',
    water: '#2fa7b3',
    waterLight: '#a8f3f0',
  },
  jungle: {
    floorLight: '#a3a777',
    floorDark: '#5b6941',
    grout: '#36402a',
    turquoise: '#25a596',
    red: '#b8402a',
    gold: '#e8b947',
    moss: '#4f9a2e',
    light: '205,255,170',
    wallLight: '#b8b48a',
    wallDark: '#55583a',
    jungle: '#0b1c10',
    jungleLeaf: '#1a3d1f',
    jungleLeaf2: '#2a5f2b',
    water: '#2c9aa0',
    waterLight: '#9ff2e0',
  },
  dusk: {
    floorLight: '#8f7ea6',
    floorDark: '#4a3d68',
    grout: '#2c2342',
    turquoise: '#3fd0c6',
    red: '#e0583c',
    gold: '#ffd266',
    moss: '#4c7a5a',
    light: '200,180,255',
    wallLight: '#a99cc0',
    wallDark: '#4a3e66',
    jungle: '#0e0b1e',
    jungleLeaf: '#1f1a3c',
    jungleLeaf2: '#2d2a58',
    water: '#3a7fc0',
    waterLight: '#b9e4ff',
  },
  blaze: {
    floorLight: '#e0a35e',
    floorDark: '#9a4f2a',
    grout: '#5a2814',
    turquoise: '#2ab3a2',
    red: '#e0331f',
    gold: '#ffd84f',
    moss: '#8a8a30',
    light: '255,190,110',
    wallLight: '#f0c48a',
    wallDark: '#8a4424',
    jungle: '#250f08',
    jungleLeaf: '#47200f',
    jungleLeaf2: '#6a3214',
    water: '#d06a2a',
    waterLight: '#ffd29a',
  },
  lagoon: {
    floorLight: '#9fc4ac',
    floorDark: '#4f7d72',
    grout: '#2a4a44',
    turquoise: '#33d6c8',
    red: '#d4583a',
    gold: '#f4cc6a',
    moss: '#4fa04e',
    light: '180,255,235',
    wallLight: '#bcd6c0',
    wallDark: '#4a6e62',
    jungle: '#07201f',
    jungleLeaf: '#103e38',
    jungleLeaf2: '#1b5f50',
    water: '#1fb5c9',
    waterLight: '#c4fff7',
  },
};

export const FONT = '"Lilita One", system-ui, sans-serif';
