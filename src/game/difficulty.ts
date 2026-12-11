/**
 * Courbe de difficulté de la table, de 0 (premier niveau) à 1 (dernier).
 *
 * Le levier principal est l'écart entre les pointes des flippers : dès le
 * premier niveau, un boulet qu'on laisse filer tombe au centre (≈ 38 px
 * d'écart pour un boulet de 26) ; il s'ouvre ensuite jusqu'à ≈ 55 px, et les flippers au
 * repos penchent davantage, si bien qu'un boulet qui roule sur un flipper
 * file au milieu si l'on ne frappe pas à temps. La pesanteur augmente un peu :
 * le jeu va plus vite.
 */
import { GRAVITY } from '../core/physics';

const ERAS = ['aztec', 'egypt', 'medieval', 'steam', 'future'];
const PER_ERA = 5;

/** « medieval-3 » → 0,5 ; un identifiant inconnu donne 0. */
export function levelDifficulty(id: string): number {
  const m = /^([a-z]+)-(\d+)/.exec(id);
  if (!m) return 0;
  const era = ERAS.indexOf(m[1]!);
  if (era < 0) return 0;
  const n = Math.min(PER_ERA, Math.max(1, Number(m[2])));
  // Les boss ne durcissent pas la table : leur défi, c'est le boss.
  const idx = era * PER_ERA + Math.min(n, PER_ERA - 1) - 1;
  return Math.min(1, idx / (ERAS.length * PER_ERA - 2));
}

export interface TableTuning {
  flipperLength: number;
  /** Angle du flipper au repos (rad, sous l'horizontale). */
  flipperRest: number;
  gravity: number;
}

export function tableTuning(d: number): TableTuning {
  // Courbe un peu creusée : le premier monde reste doux, la fin serre.
  const k = Math.pow(Math.max(0, Math.min(1, d)), 0.9);
  return {
    flipperLength: 61 - 6 * k,
    flipperRest: 0.54 + 0.1 * k,
    gravity: GRAVITY * (1 + 0.1 * k),
  };
}
