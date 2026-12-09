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
