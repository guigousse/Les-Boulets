/**
 * Ce que rapporte la collection : étoiles, primes en pièces, talents
 * permanents et apparences de la bille.
 *
 * Chaque niveau porte 4 étoiles :
 *  ★ niveau terminé · ★ tous ses boulets libérés (cumul entre parties)
 *  ★ Perfect · ★ mode Chrono réussi.
 * Les étoiles ouvrent des talents permanents ; chaque exploit est payé une
 * fois en pièces ; chaque boulet libéré devient une apparence pour la bille,
 * et une ère entièrement libérée offre une apparence dorée.
 */
import type { CharacterLook } from './boulets';

export type StarKind = 'clear' | 'boulets' | 'perfect' | 'chrono';
export const STAR_KINDS: StarKind[] = ['clear', 'boulets', 'perfect', 'chrono'];
export const STAR_LABEL: Record<StarKind, string> = {
  clear: 'Niveau terminé',
  boulets: 'Tous les boulets',
  perfect: 'Perfect',
  chrono: 'Chrono réussi',
};

/** Primes versées une seule fois. */
export const PRIZE = {
  clear: 20,
  boulets: 25,
  perfect: 40,
  chrono: 30,
  /** Chaque boulet libéré pour la première fois. */
  boulet: 10,
  /** Tous les boulets d'une ère. */
  era: 100,
} as const;

export type TalentId = 'treasure' | 'extraBall' | 'quickNudge' | 'coinMagnet' | 'guardian' | 'chronoTime';

export interface TalentDef {
  id: TalentId;
  stars: number;
  name: string;
  description: string;
  icon: string;
}

export const TALENTS: TalentDef[] = [
  { id: 'treasure', stars: 4, name: 'Trésor de fin', description: '+15 pièces à chaque niveau terminé.', icon: '💰' },
  { id: 'extraBall', stars: 8, name: 'Boulet de rab', description: 'Une bille de plus au départ (mode classique).', icon: '➕' },
  { id: 'quickNudge', stars: 12, name: 'Secousse vive', description: 'La secousse se recharge 30 % plus vite.', icon: '💥' },
  { id: 'coinMagnet', stars: 18, name: 'Flair doré', description: 'Les pièces proches viennent toutes seules.', icon: '🧲' },
  { id: 'guardian', stars: 24, name: 'Ange gardien', description: 'La première chute de chaque niveau est rattrapée.', icon: '😇' },
  { id: 'chronoTime', stars: 30, name: 'Sablier béni', description: '+10 s au départ du mode Chrono.', icon: '⏳' },
];

/** Pièces du talent Trésor de fin. */
export const TREASURE_COINS = 15;
/** Rayon du Flair doré (l'aimant de la boutique attire à 130). */
export const COIN_SENSE_RADIUS = 60;
/** Recharge de la secousse avec Secousse vive. */
export const QUICK_NUDGE_FACTOR = 1 / 0.7;
export const CHRONO_TALENT_TIME = 10;

/** Talents effectivement actifs en partie. */
export type Perks = Partial<Record<TalentId, boolean>>;

export interface SkinDef {
  id: string;
  name: string;
  look: CharacterLook;
  /** Comment l'obtenir (affiché tant qu'elle est verrouillée). */
  how: string;
}

/** Apparences spéciales : une par ère complète, une pour toutes les étoiles. */
export const SPECIAL_SKINS: (SkinDef & { era?: string; allStars?: boolean })[] = [
  {
    id: 'gold-aztec',
    era: 'aztec',
    name: 'Boulet de jade',
    how: 'Libérez tous les boulets de l’ère aztèque.',
    look: { fur: '#2f9e6e', furLight: '#7fe0a8', furDark: '#145a3a', shape: 'round', furStyle: 'spiky', eyes: 'big', outfit: 'sun-crown', accent: '#ffd45c' },
  },
  {
    id: 'gold-egypt',
    era: 'egypt',
    name: 'Boulet d’or',
    how: 'Libérez tous les boulets de l’ère égyptienne.',
    look: { fur: '#c8901a', furLight: '#ffe27a', furDark: '#6a4a08', shape: 'round', furStyle: 'soft', eyes: 'round', outfit: 'nemes', accent: '#3a6ad8' },
  },
  {
    id: 'star',
    allStars: true,
    name: 'Boulet étoilé',
    how: 'Obtenez toutes les étoiles.',
    look: { fur: '#3a2a8a', furLight: '#8a7aff', furDark: '#1a1048', shape: 'round', furStyle: 'curly', eyes: 'big', outfit: 'sun-crown', accent: '#ffe27a' },
  },
];
