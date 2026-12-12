/**
 * Géométrie des blocs de construction : contour d'un carré, d'un rectangle ou
 * d'un triangle rectangle tourné, ou cercle. Partagée par le moteur, le rendu
 * et l'éditeur.
 */
import type { BlockShape } from '../data/types';

export interface BlockGeom {
  shape: BlockShape;
  x: number;
  y: number;
  w: number;
  h?: number;
  angle?: number;
}

/** Hauteur effective (le carré et le cercle n'ont qu'une taille). */
export function blockH(b: BlockGeom): number {
  return b.shape === 'square' || b.shape === 'circle' ? b.w : (b.h ?? b.w);
}

/** Sommets (x0, y0, x1, y1, …) du contour, ou `null` pour un cercle. */
export function blockPolygon(b: BlockGeom): number[] | null {
  if (b.shape === 'circle') return null;
  const hw = b.w / 2;
  const hh = blockH(b) / 2;
  const local =
    b.shape === 'triangle'
      ? [-hw, hh, hw, hh, -hw, -hh]
      : [-hw, -hh, hw, -hh, hw, hh, -hw, hh];
  const a = ((b.angle ?? 0) * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const out: number[] = [];
  for (let i = 0; i < local.length; i += 2) {
    const lx = local[i]!;
    const ly = local[i + 1]!;
    out.push(b.x + lx * c - ly * s, b.y + lx * s + ly * c);
  }
  return out;
}

/** Distance signée du point au bloc (négative à l'intérieur). */
export function blockDistance(b: BlockGeom, px: number, py: number): number {
  if (b.shape === 'circle') return Math.hypot(px - b.x, py - b.y) - b.w / 2;
  const p = blockPolygon(b)!;
  let d = Infinity;
  let inside = false;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = p[j * 2]!;
    const ay = p[j * 2 + 1]!;
    const bx = p[i * 2]!;
    const by = p[i * 2 + 1]!;
    const vx = bx - ax;
    const vy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1)));
    d = Math.min(d, Math.hypot(px - ax - vx * t, py - ay - vy * t));
    if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay || 1e-9) + ax) inside = !inside;
  }
  return inside ? -d : d;
}
