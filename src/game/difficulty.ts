/**
 * Réglage de la table, identique pour tout le jeu : un écart de 40 px entre
 * les pointes des flippers au repos (pour un boulet de 26 px). Un boulet
 * qu'on laisse rouler sur un flipper sans frapper file au centre.
 *
 * Écart = (FLIPPER_RX − FLIPPER_LX) − 2 · longueur · cos(repos) − 2 · rayon de pointe
 *       = 156 − 2 · 60 · cos(0,54) − 13 ≈ 40 px.
 */
import { GRAVITY } from '../core/physics';

export interface TableTuning {
  flipperLength: number;
  /** Angle du flipper au repos (rad, sous l'horizontale). */
  flipperRest: number;
  gravity: number;
}

export const TABLE_TUNING: TableTuning = {
  flipperLength: 60,
  flipperRest: 0.54,
  gravity: GRAVITY,
};
