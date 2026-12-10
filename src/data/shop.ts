/**
 * Boutique : les boosts s'achètent avec les pièces ramassées dans les niveaux.
 * On les emporte tous en partie ; chacun s'utilise au plus une fois par niveau.
 */
export type BoostId = 'extraBall' | 'shield' | 'cannon' | 'magnet' | 'slowmo' | 'freeCheckpoint';

export interface BoostDef {
  id: BoostId;
  name: string;
  description: string;
  price: number;
  /** Déclenché par un bouton en jeu (sinon : proposé sur l'écran de défaite). */
  inGame: boolean;
}

/** Durées des boosts (s). */
export const SHIELD_TIME = 30;
export const MAGNET_TIME = 20;
export const SLOWMO_TIME = 10;
/** Rayon d'attraction de l'aimant à pièces. */
export const MAGNET_RADIUS = 130;

export const BOOSTS: BoostDef[] = [
  {
    id: 'extraBall',
    name: 'Boulet de renfort',
    description: '+1 boulet tout de suite, ou pour continuer quand on a tout perdu.',
    price: 60,
    inGame: true,
  },
  {
    id: 'shield',
    name: 'Bouclier du Soleil',
    description: `${SHIELD_TIME} s pendant lesquelles une barrière de lumière ferme le trou : le boulet rebondit dessus.`,
    price: 100,
    inGame: true,
  },
  {
    id: 'cannon',
    name: 'Coup de canon',
    description: 'Le canon récupère le boulet : une flèche tourne, appuyez sur TIRER pour l’envoyer où vous voulez.',
    price: 70,
    inGame: true,
  },
  {
    id: 'magnet',
    name: 'Aimant à pièces',
    description: `${MAGNET_TIME} s pendant lesquelles les pièces proches filent vers le boulet.`,
    price: 40,
    inGame: true,
  },
  {
    id: 'slowmo',
    name: 'Sablier du temps',
    description: `${SLOWMO_TIME} s au ralenti, pour viser tranquillement.`,
    price: 80,
    inGame: true,
  },
  {
    id: 'freeCheckpoint',
    name: 'Reprise gratuite',
    description: 'Quand il ne reste plus de boulets : reprendre au checkpoint sans perdre de score.',
    price: 60,
    inGame: false,
  },
];

export function boostById(id: BoostId): BoostDef {
  return BOOSTS.find((b) => b.id === id)!;
}
