/**
 * Pièces : positions des pièces d'une rangée et total d'un niveau.
 * Les pièces réapparaissent à chaque partie ; dans une même partie, une pièce
 * ramassée ne revient pas après une reprise au checkpoint.
 */
import type { ElementDef, LevelDef } from './types';

/** Pièces par jarre si le niveau ne le précise pas. */
export const JAR_COINS = 5;

/** Positions des `n` pièces réparties le long de la ligne brisée. */
export function coinPositions(path: number[], n: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let k = 0; k + 1 < path.length; k += 2) pts.push({ x: path[k]!, y: path[k + 1]! });
  if (pts.length === 0 || n <= 0) return [];
  if (pts.length === 1 || n === 1) return [pts[0]!];
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const l = Math.hypot(pts[i + 1]!.x - pts[i]!.x, pts[i + 1]!.y - pts[i]!.y);
    lens.push(l);
    total += l;
  }
  const out: { x: number; y: number }[] = [];
  for (let j = 0; j < n; j++) {
    let d = (total * j) / (n - 1);
    let i = 0;
    while (i < lens.length - 1 && d > lens[i]!) d -= lens[i++]!;
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const t = lens[i]! > 0 ? Math.min(1, d / lens[i]!) : 0;
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return out;
}

/** Pièces logées dans un engrenage, par défaut. */
export const GEAR_COINS = 4;

/** Pièces que vaut un élément (rangée ou jarre). */
export function elementCoins(el: ElementDef): number {
  if (el.type === 'coins') return el.n;
  if (el.type === 'jar') return el.coins ?? JAR_COINS;
  if (el.type === 'gear') return el.coins ?? GEAR_COINS;
  return 0;
}

const totals = new WeakMap<LevelDef, number>();

/** Nombre total de pièces d'un niveau (rangées + jarres). */
export function levelCoinTotal(def: LevelDef): number {
  const hit = totals.get(def);
  if (hit !== undefined) return hit;
  let n = 0;
  for (const s of def.sections) for (const r of s.rooms) for (const el of r.elements) n += elementCoins(el);
  totals.set(def, n);
  return n;
}
