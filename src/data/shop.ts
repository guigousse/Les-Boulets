/**
 * Boutique : les boosts s'achètent avec les pièces ramassées dans les niveaux.
 * Avant chaque niveau, le joueur choisit ceux qu'il emporte (fiche du niveau) :
 * l'aimant sert toute la partie, le bouclier sauve le boulet une fois, le
 * canon s'active par un bouton en bas à droite. Un boost n'est retiré du
 * stock que s'il a servi. Le boulet de renfort, lui, se propose quand on a
 * perdu tous ses boulets.
 */
export type BoostId = 'extraBall' | 'shield' | 'cannon' | 'magnet';

export interface BoostDef {
  id: BoostId;
  name: string;
  description: string;
  price: number;
  /** À choisir avant le niveau (sinon : proposé sur l'écran de défaite). */
  loadout: boolean;
}

/** Boosts retirés de la boutique : le stock restant est remboursé. */
export const RETIRED_BOOSTS: Record<string, number> = { slowmo: 80, freeCheckpoint: 60 };

/** Rayon d'attraction de l'aimant à pièces. */
export const MAGNET_RADIUS = 130;

export const BOOSTS: BoostDef[] = [
  {
    id: 'shield',
    name: 'Bouclier du Soleil',
    description: 'Une barrière de lumière ferme le trou et sauve le boulet une fois, sans limite de temps.',
    price: 100,
    loadout: true,
  },
  {
    id: 'magnet',
    name: 'Aimant à pièces',
    description: 'Toute la partie, les pièces proches filent vers le boulet.',
    price: 40,
    loadout: true,
  },
  {
    id: 'cannon',
    name: 'Coup de canon',
    description: 'Un bouton en bas à droite : le canon récupère le boulet quand vous voulez, visez et TIREZ.',
    price: 70,
    loadout: true,
  },
  {
    id: 'extraBall',
    name: 'Boulet de renfort',
    description: 'Quand vous avez perdu tous vos boulets : continuer avec un boulet de plus.',
    price: 60,
    loadout: false,
  },
];

export function boostById(id: BoostId): BoostDef {
  return BOOSTS.find((b) => b.id === id)!;
}
