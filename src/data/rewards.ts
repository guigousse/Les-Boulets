import type { IconName } from '../ui/icons';
/**
 * Ce que rapporte la collection : étoiles, primes en pièces, talents
 * permanents et apparences de la bille.
 *
 * Chaque niveau porte 5 étoiles :
 *  ★ niveau terminé · ★ tous ses boulets libérés (cumul entre parties)
 *  ★ score à battre · ★ sans perdre de vie · ★ temps à battre
 * (tout se joue dans l'unique mode de jeu).
 * Les étoiles ouvrent des talents permanents ; chaque exploit est payé une
 * fois en pièces ; chaque boulet libéré devient une apparence pour la bille,
 * et une ère entièrement libérée offre une apparence dorée.
 */
import type { CharacterLook } from './boulets';

export type StarKind = 'clear' | 'boulets' | 'perfect' | 'time' | 'score';
export const STAR_KINDS: StarKind[] = ['clear', 'boulets', 'score', 'perfect', 'time'];
export const STAR_LABEL: Record<StarKind, string> = {
  clear: 'Niveau terminé',
  boulets: 'Tous les boulets',
  score: 'Score à battre',
  perfect: 'Sans perdre de vie',
  time: 'Temps à battre',
};

/**
 * Médailles de l'étoile « temps » : 0 aucune, 1 bronze, 2 argent, 3 or.
 * L'étoile est gagnée dès le bronze ; elle change de couleur ensuite.
 */
export type TimeMedal = 0 | 1 | 2 | 3;
export const MEDAL_NAME = ['', 'Bronze', 'Argent', 'Or'] as const;
export const MEDAL_COLOR = ['#ffffff', '#e0955a', '#dfe6ef', '#ffd45c'] as const;
/** Prime de chaque palier (versée une fois ; l'or garde l'ancienne clé « chrono »). */
export const MEDAL_PRIZE = [0, 10, 15, 30] as const;
/** Marges de l'argent et du bronze sur le temps de l'or. */
export const SILVER_FACTOR = 1.25;
export const BRONZE_FACTOR = 1.5;

/** Temps limites [or, argent, bronze] (s), arrondis à 5 s pour l'argent et le bronze. */
export function medalTimes(goal: number): [number, number, number] {
  const r5 = (t: number): number => Math.ceil(t / 5) * 5;
  return [goal, r5(goal * SILVER_FACTOR), r5(goal * BRONZE_FACTOR)];
}

/** Médaille obtenue pour un temps `t`. */
export function timeMedal(t: number | null | undefined, goal: number): TimeMedal {
  if (t == null) return 0;
  const [g, s, b] = medalTimes(goal);
  return t <= g ? 3 : t <= s ? 2 : t <= b ? 1 : 0;
}

/** Scores [or, argent, bronze] : l'or est le score à battre du niveau, l'argent 75 %, le bronze 50 % (arrondis au millier). */
export function medalScores(goal: number): [number, number, number] {
  const r = (x: number): number => Math.round(x / 1000) * 1000;
  return [goal, r(goal * 0.75), r(goal * 0.5)];
}

/** Médaille obtenue pour un score. */
export function scoreMedal(score: number | null | undefined, goal: number | undefined): TimeMedal {
  if (score == null || !goal) return 0;
  const [g, s, b] = medalScores(goal);
  return score >= g ? 3 : score >= s ? 2 : score >= b ? 1 : 0;
}

/** Étoiles prévues pour le jeu complet : 5 ères × 5 niveaux × 5 étoiles. */
export const PLANNED_STARS = 125;

/** Primes versées une seule fois. */
export const PRIZE = {
  clear: 20,
  boulets: 25,
  score: 30,
  perfect: 40,
  time: 30,
  /** Chaque boulet libéré pour la première fois. */
  boulet: 10,
  /** Tous les boulets d'une ère. */
  era: 100,
} as const;

export type TalentId =
  | 'treasure'
  | 'extraBall'
  | 'quickNudge'
  | 'coinMagnet'
  | 'longCombo'
  | 'guardian'
  | 'richJars'
  | 'discount'
  | 'secondWind'
  | 'fanfare';

export interface TalentDef {
  id: TalentId;
  stars: number;
  name: string;
  description: string;
  icon: IconName;
}

/** Talents étalés sur les 125 étoiles du jeu complet. */
export const TALENTS: TalentDef[] = [
  { id: 'treasure', stars: 5, name: 'Trésor de fin', description: '+15 pièces à chaque niveau terminé.', icon: 'chest' },
  { id: 'extraBall', stars: 12, name: 'Boulet de rab', description: 'Une bille de plus au départ.', icon: 'plus' },
  { id: 'quickNudge', stars: 20, name: 'Secousse vive', description: 'La secousse se recharge 30 % plus vite.', icon: 'burst' },
  { id: 'coinMagnet', stars: 30, name: 'Flair doré', description: 'Les pièces proches viennent toutes seules.', icon: 'magnet' },
  { id: 'longCombo', stars: 40, name: 'Combo tenace', description: 'Le combo tient 1 s de plus.', icon: 'flame' },
  { id: 'guardian', stars: 52, name: 'Ange gardien', description: 'La première chute de chaque niveau est rattrapée.', icon: 'halo' },
  { id: 'richJars', stars: 64, name: 'Jarres pleines', description: 'Les jarres donnent deux fois plus de pièces.', icon: 'jar' },
  { id: 'discount', stars: 78, name: 'Ristourne', description: 'Tout est 20 % moins cher à la boutique.', icon: 'tag' },
  { id: 'secondWind', stars: 92, name: 'Second souffle', description: 'Reprendre au checkpoint ne coûte plus de score.', icon: 'wind' },
  { id: 'fanfare', stars: 108, name: 'Départ en fanfare', description: 'Chaque niveau commence avec 10 s de bouclier.', icon: 'horn' },
];

/** Pièces du talent Trésor de fin. */
export const TREASURE_COINS = 15;
/** Rayon du Flair doré (l'aimant de la boutique attire à 130). */
export const COIN_SENSE_RADIUS = 60;
/** Recharge de la secousse avec Secousse vive. */
export const QUICK_NUDGE_FACTOR = 1 / 0.7;

export const LONG_COMBO_TIME = 1;
export const DISCOUNT = 0.8;
export const FANFARE_SHIELD = 10;

/** Talents effectivement actifs en partie. */
export type Perks = Partial<Record<TalentId, boolean>>;

/** D'où vient une apparence exclusive. */
export type SkinSource =
  | { kind: 'knight'; knight: string }
  | { kind: 'shop'; price: number }
  | { kind: 'stars' };

export interface SkinDef {
  id: string;
  name: string;
  look: CharacterLook;
  /** Comment l'obtenir (affiché tant qu'elle est verrouillée). */
  how: string;
  source: SkinSource;
}

const plain = { fur: '#6e3f1f', furLight: '#9a6136', furDark: '#3d2210', shape: 'round', furStyle: 'spiky', eyes: 'round' } as const;

/**
 * Apparences exclusives, peu nombreuses : l'armure de chaque chevalier
 * libéré (une matière par boss), quelques boulets de la boutique, et le
 * boulet cosmique des 125 étoiles. Les captifs des niveaux, eux, sont génériques.
 */
export const SKINS: SkinDef[] = [
  {
    id: 'k-brise-roc',
    name: 'Brise-Roc de jade',
    how: 'Vainquez le Serpent de Jade.',
    source: { kind: 'knight', knight: 'brise-roc' },
    look: { ...plain, outfit: 'knight', accent: '#d9a441', finish: 'jade' },
  },
  {
    id: 'k-tonnerre',
    name: 'Tonnerre doré',
    how: 'Vainquez le Sphinx mécanique.',
    source: { kind: 'knight', knight: 'tonnerre' },
    look: { ...plain, shape: 'wide', outfit: 'knight', accent: '#5fc6e8', finish: 'gold' },
  },
  {
    id: 'k-aimant',
    name: 'Aimant de braise',
    how: 'Vainquez le Dragon d’Airain.',
    source: { kind: 'knight', knight: 'aimant' },
    look: { ...plain, shape: 'wide', furStyle: 'shaggy', outfit: 'knight', accent: '#c46ae0', finish: 'lava' },
  },
  {
    id: 'k-vapeur',
    name: 'Vapeur de cuivre',
    how: 'Vainquez le Colosse à Vapeur.',
    source: { kind: 'knight', knight: 'vapeur' },
    look: { ...plain, shape: 'wide', furStyle: 'curly', eyes: 'big', outfit: 'knight', accent: '#e8a24a', finish: 'copper' },
  },
  {
    id: 'k-nova',
    name: 'Nova holographique',
    how: 'Vainquez l’Intelligence Geôlière.',
    source: { kind: 'knight', knight: 'nova' },
    look: { ...plain, shape: 'tall', furStyle: 'soft', outfit: 'knight', accent: '#3ef0c8', finish: 'holo' },
  },
  {
    id: 'jade',
    name: 'Boulet de jade',
    how: 'En boutique.',
    source: { kind: 'shop', price: 400 },
    look: { ...plain, furStyle: 'soft', eyes: 'big', outfit: 'plumes', accent: '#ffd45c', finish: 'jade' },
  },
  {
    id: 'ice',
    name: 'Boulet de givre',
    how: 'En boutique.',
    source: { kind: 'shop', price: 500 },
    look: { ...plain, eyes: 'big', outfit: 'none', accent: '#ffffff', finish: 'ice' },
  },
  {
    id: 'copper',
    name: 'Boulet de cuivre',
    how: 'En boutique.',
    source: { kind: 'shop', price: 600 },
    look: { ...plain, shape: 'wide', furStyle: 'curly', outfit: 'tophat', accent: '#2a2a2a', finish: 'copper' },
  },
  {
    id: 'lava',
    name: 'Boulet de lave',
    how: 'En boutique.',
    source: { kind: 'shop', price: 700 },
    look: { ...plain, furStyle: 'shaggy', eyes: 'tiny', outfit: 'none', accent: '#ff7a1a', finish: 'lava' },
  },
  {
    id: 'holo',
    name: 'Boulet holographique',
    how: 'En boutique.',
    source: { kind: 'shop', price: 900 },
    look: { ...plain, shape: 'tall', furStyle: 'soft', eyes: 'big', outfit: 'antenna', accent: '#ff4dd8', finish: 'holo' },
  },
  {
    id: 'gold',
    name: 'Boulet d’or',
    how: 'En boutique.',
    source: { kind: 'shop', price: 1200 },
    look: { ...plain, outfit: 'sun-crown', accent: '#ff9a1a', finish: 'gold' },
  },
  {
    id: 'cosmic',
    name: 'Boulet cosmique',
    how: 'Obtenez les 125 étoiles.',
    source: { kind: 'stars' },
    look: { ...plain, furStyle: 'curly', eyes: 'big', outfit: 'sun-crown', accent: '#ffe27a', finish: 'cosmic' },
  },
];

export function skinById(id: string): SkinDef | undefined {
  return SKINS.find((k) => k.id === id);
}
