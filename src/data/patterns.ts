/**
 * Motifs de level design « d'adresse » : des formes qui demandent un tir
 * précis plutôt qu'un rebond chanceux. La carte des tirs (src/game/shots.ts)
 * et l'audit d'adresse (src/game/skill.test.ts) mesurent leur effet.
 */
import type { ElementDef, TargetVariant } from './types';

/** Options d'un couloir de tir. */
export interface LaneOptions {
  /** Les parois sont mortelles sur toute leur hauteur, sauf l'entrée (lave, pointes, laser…). */
  deadly?: boolean;
  /**
   * Seul le fond des parois (cette hauteur, en px, depuis le haut) est mortel :
   * l'entrée est sûre, mais un tir de travers qui rebondit dans le couloir brûle.
   */
  deadlyTop?: number;
}

/**
 * Couloir de tir : deux parois parallèles (largeur `w`) de `top` à `bottom`,
 * fermées en haut, et une cible au fond. Seul un tir franc, bien aligné, y
 * entre ; la cible renvoie la bille dans l'axe, vers les flippers.
 */
export function lane(id: string, x: number, top: number, bottom: number, w: number, variant: TargetVariant = 'glyph', opts: LaneOptions = {}): ElementDef[] {
  return [...laneWalls(x, top, bottom, w, opts), { type: 'target', id, x, y: top + 24, variant }];
}

/** Couloir dont le fond est un miroir (Égypte) : on vise le miroir. */
export function mirrorLane(id: string, to: string, x: number, top: number, bottom: number, w: number, opts: LaneOptions = {}): ElementDef[] {
  return [...laneWalls(x, top, bottom, w, opts), { type: 'mirror', id, to, x, y: top + 26 }];
}

/** Les parois d'un couloir de tir, sans rien au fond. */
export function laneWalls(x: number, top: number, bottom: number, w: number, opts: LaneOptions = {}): ElementDef[] {
  const a = x - w / 2;
  const b = x + w / 2;
  // La lave brûle côté couloir ; côté extérieur, un muret la protège : seul un
  // tir qui entre de travers dans le couloir se fait brûler.
  const side = (sx: number, out: number): ElementDef[] => {
    const guard = (y0: number, y1: number): ElementDef => ({ type: 'wall', points: [sx + out * 8, y0, sx + out * 8, y1] });
    // La lave commence sous le toit (son bout arrondi ne dépasse pas) et
    // s'arrête avant l'entrée : la bouche, frappée de biais, reste sûre.
    if (opts.deadly)
      return [
        { type: 'hazard', points: [sx, bottom - 22, sx, top + 8] },
        guard(bottom - 22, top),
        { type: 'wall', points: [sx, top + 8, sx, top] },
        { type: 'wall', points: [sx, bottom, sx, bottom - 22] },
      ];
    if (opts.deadlyTop) {
      const m = top + opts.deadlyTop;
      return [
        { type: 'hazard', points: [sx, m, sx, top + 8] },
        { type: 'wall', points: [sx, top + 8, sx, top] },
        guard(m, top),
        { type: 'wall', points: [sx, bottom, sx, m] },
      ];
    }
    return [{ type: 'wall', points: [sx, bottom, sx, top] }];
  };
  const e = opts.deadly || opts.deadlyTop ? 8 : 0;
  return [...side(a, -1), ...side(b, 1), { type: 'wall', points: [a - e, top, x, top - 32, b + e, top] }];
}
