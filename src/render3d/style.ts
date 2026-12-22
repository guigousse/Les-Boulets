/** Habillage de chaque ère : couleurs de la table, motifs du sol, flammes. */
import type { Ambience } from '../data/types';

export type Era = 'aztec' | 'egypt' | 'medieval' | 'steam' | 'future';

export interface Style {
  era: Era;
  /** Lisse qui borde le terrain, et son liseré clair. */
  rail: string;
  railTop: string;
  flipper: string;
  stripe: string;
  sling: string;
  slingTop: string;
  /** Socle des lance-pierres. */
  lance: string;
  /** Garnitures de métal. */
  metal: string;
  /** Deux bumpers : [chapeau, corps]. */
  bumpers: [[string, string], [string, string]];
  cage: { base: string; bars: [string, string]; knobs: [string, string] };
  jar: [body: string, band: string];
  /** Portail : pierre claire, tourbillon [fond, spires]. */
  portal: [string, string, string, string];
  block: [body: string, top: string];
  door: string;
  /** Trois tons de flamme, du dehors au dedans, et la lueur au sol. */
  flame: [string, string, string];
  glow: string;
  /** Teinte mêlée au sol pour l'éclaircir. */
  wash: [string, number];
}

const STYLES: Record<Era, Style> = {
  aztec: {
    era: 'aztec', rail: '#16b09f', railTop: '#5ff0d8', flipper: '#1fc98a', stripe: '#c9ffe4', sling: '#ff4a32', slingTop: '#ff9a80', lance: '#ffb52e', metal: '#ffc93a',
    bumpers: [['#16c2ae', '#ff7a45'], ['#ff5a3a', '#ffb347']],
    cage: { base: '#8a5a2c', bars: ['#a86a30', '#c98a45'], knobs: ['#7ddc4c', '#4fc04a'] }, jar: ['#e8743a', '#2fb5a3'],
    portal: ['#16b5a4', '#ff9a1f', '#ffd84f', '#fff6c0'], block: ['#1fae94', '#5fe0c4'], door: '#ff5a3a',
    flame: ['#ff4a14', '#ff9a1c', '#fff2a0'], glow: '#ff8a2a', wash: ['#fff2c8', 0.3],
  },
  egypt: {
    era: 'egypt', rail: '#2a5fd0', railTop: '#ffd45c', flipper: '#12b5c4', stripe: '#d6fbff', sling: '#ff5a32', slingTop: '#ffb08a', lance: '#ffc23a', metal: '#ffc93a',
    bumpers: [['#2a62e0', '#ffc65a'], ['#12b5c4', '#ff8a4a']],
    cage: { base: '#c08a3a', bars: ['#e8b03a', '#ffd873'], knobs: ['#2a62e0', '#12b5c4'] }, jar: ['#f0b060', '#2a62e0'],
    portal: ['#2a5fd0', '#e8a02a', '#ffd84f', '#fff6c0'], block: ['#2a6ad8', '#86b8ff'], door: '#12a5b8',
    flame: ['#ff4a14', '#ff9a1c', '#fff2a0'], glow: '#ff8a2a', wash: ['#fff0c0', 0.36],
  },
  medieval: {
    era: 'medieval', rail: '#7c8cab', railTop: '#e2eaf8', flipper: '#2f9e58', stripe: '#d4ffd8', sling: '#e0382f', slingTop: '#ff9a88', lance: '#c98a4a', metal: '#ffc93a',
    bumpers: [['#d8382f', '#c4cede'], ['#2f62c8', '#c4cede']],
    cage: { base: '#6a5038', bars: ['#6a7488', '#8d99b0'], knobs: ['#d8382f', '#2f62c8'] }, jar: ['#c05a3a', '#e8d8b0'],
    portal: ['#8d99b0', '#c02a3a', '#ff7a4a', '#ffe0a0'], block: ['#8a94a8', '#ccd6e6'], door: '#8a5a30',
    flame: ['#ff4a14', '#ff9a1c', '#fff2a0'], glow: '#ff8a2a', wash: ['#ffeed0', 0.26],
  },
  steam: {
    era: 'steam', rail: '#2f8f94', railTop: '#ffc68a', flipper: '#f0b02e', stripe: '#fff0b8', sling: '#d8402a', slingTop: '#ff9a78', lance: '#8a6a50', metal: '#ffc25a',
    bumpers: [['#e0a02a', '#b85a34'], ['#4fb0a8', '#d8924a']],
    cage: { base: '#7a4a2a', bars: ['#b8703a', '#e0a050'], knobs: ['#ffc25a', '#d07a3a'] }, jar: ['#a8623a', '#ffc25a'],
    portal: ['#d07a3a', '#e8641f', '#ffb84f', '#fff0c0'], block: ['#3f8f98', '#a0e0dc'], door: '#c8402a',
    flame: ['#ff4a14', '#ff9a1c', '#fff2a0'], glow: '#ff9a3a', wash: ['#f0e4d8', 0.42],
  },
  future: {
    era: 'future', rail: '#5668c8', railTop: '#5ff4ff', flipper: '#8f9df0', stripe: '#6ffcff', sling: '#ff3f9a', slingTop: '#ffb0dc', lance: '#4a52a0', metal: '#6ff0ff',
    bumpers: [['#22c8e8', '#5a62c0'], ['#ff4fb8', '#5a62c0']],
    cage: { base: '#4a55a0', bars: ['#5ff0ff', '#b0fbff'], knobs: ['#ff4fb8', '#5ff0ff'] }, jar: ['#d8e0ff', '#ff4fb8'],
    portal: ['#7a88e8', '#6a2ae0', '#4ad8ff', '#e8fbff'], block: ['#5a66d0', '#8ff4ff'], door: '#ff3f9a',
    flame: ['#1a8aff', '#3ff0ff', '#f0ffff'], glow: '#3ad0ff', wash: ['#b0b8ff', 0.3],
  },
};

const BY: Partial<Record<Ambience, Era>> = {
  desert: 'egypt', tomb: 'egypt', nile: 'egypt', sunset: 'egypt',
  rampart: 'medieval', forge: 'medieval', joust: 'medieval', dungeon: 'medieval', lair: 'medieval',
  station: 'steam', pipes: 'steam', factory: 'steam', airship: 'steam', boiler: 'steam',
  orbit: 'future', greenhouse: 'future', quantum: 'future', neon: 'future', core: 'future',
};
/** Lieux aux tons brûlants : un sol plus neutre, pour que tout s'en détache. */
const WASH: Partial<Record<Ambience, [string, number]>> = { forge: ['#d8ccd4', 0.45], lair: ['#c8b4cc', 0.42], boiler: ['#d4c8cc', 0.45], core: ['#c0b0e0', 0.35] };
const cache = new Map<Ambience, Style>();
export function styleOf(a: Ambience): Style {
  let s = cache.get(a);
  if (!s) cache.set(a, (s = { ...STYLES[BY[a] ?? 'aztec'], ...(WASH[a] && { wash: WASH[a] }) }));
  return s;
}
