/**
 * Gabarits de rampes (ère vapeur et suivantes). Coordonnées locales de salle.
 */
import type { ElementDef } from './types';

/** Arrondit les coudes d'une ligne brisée (rayon `r`). */
export function smooth(pts: number[], r = 30): number[] {
  const out = [pts[0]!, pts[1]!];
  for (let k = 2; k + 2 < pts.length; k += 2) {
    const [px, py, cx, cy, nx, ny] = [pts[k - 2]!, pts[k - 1]!, pts[k]!, pts[k + 1]!, pts[k + 2]!, pts[k + 3]!];
    const l0 = Math.hypot(cx - px, cy - py) || 1;
    const l1 = Math.hypot(nx - cx, ny - cy) || 1;
    const rr = Math.min(r, l0 / 2, l1 / 2);
    const ax = cx - ((cx - px) / l0) * rr;
    const ay = cy - ((cy - py) / l0) * rr;
    const bx = cx + ((nx - cx) / l1) * rr;
    const by = cy + ((ny - cy) / l1) * rr;
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const u = 1 - t;
      out.push(Math.round(u * u * ax + 2 * u * t * cx + t * t * bx), Math.round(u * u * ay + 2 * u * t * cy + t * t * by));
    }
  }
  out.push(pts[pts.length - 2]!, pts[pts.length - 1]!);
  return out;
}

interface RampOpts {
  /** Chaque passage compte comme la cible `id` (énigmes). */
  id?: string;
  /** Hauteur du tablier (y du passage en haut). */
  top?: number;
  /** Abscisse et hauteur de la dépose. */
  exitX?: number;
  exitY?: number;
  style?: 'ramp' | 'rail';
}

/**
 * Rampe en boucle : la bouche en (x, y) avale un tir vers le haut ; le tablier
 * monte jusqu'à `top`, traverse la table et redescend côté `to`, où il dépose
 * le boulet vers le flipper.
 */
export function loop(x: number, y: number, to: 'left' | 'right', o: RampOpts = {}): ElementDef {
  const top = o.top ?? 70;
  const ex = o.exitX ?? (to === 'left' ? 82 : 318);
  const ey = o.exitY ?? 380;
  const sx = x;
  const sy = y - Math.min(60, y - top);
  const path = smooth([sx, sy, sx, top, ex, top, ex, ey], o.style === 'rail' ? 24 : 34).slice(2);
  return { type: 'ramp', ...(o.id ? { id: o.id } : {}), x, y, angle: -90, path: [sx, sy, ...path], out: 90, power: 420, style: o.style ?? 'ramp' };
}

/**
 * Rampe d'ascension : elle mène droit à l'ouverture du plafond (côté `side`),
 * raccourci vers la salle du dessus.
 */
export function climb(x: number, y: number, side: 'left' | 'right', o: RampOpts = {}): ElementDef {
  const top = o.top ?? 80;
  const lx = side === 'left' ? 40 : 360;
  const path = smooth([x, y, x, top, lx, top, lx, 52], 30).slice(2);
  return { type: 'ramp', ...(o.id ? { id: o.id } : {}), x, y, angle: -90, path, out: -90, power: 900, style: o.style ?? 'ramp' };
}
