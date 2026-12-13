/**
 * Motifs de level design « d'adresse » : des formes qui demandent un tir
 * précis plutôt qu'un rebond chanceux. La carte des tirs (src/game/shots.ts)
 * et l'audit d'adresse (src/game/skill.test.ts) mesurent leur effet.
 */
import type { ElementDef, TargetVariant } from './types';

/**
 * Couloir de tir : deux murs parallèles (largeur `w`) de `top` à `bottom`,
 * fermés en haut, et une cible au fond. Seul un tir franc, bien aligné, y
 * entre ; la cible renvoie la bille dans l'axe, vers les flippers.
 */
export function lane(id: string, x: number, top: number, bottom: number, w: number, variant: TargetVariant = 'glyph'): ElementDef[] {
  const a = x - w / 2;
  const b = x + w / 2;
  return [
    { type: 'wall', points: [a, bottom, a, top] },
    { type: 'wall', points: [b, bottom, b, top] },
    { type: 'wall', points: [a, top, x, top - 14, b, top] },
    { type: 'target', id, x, y: top + 24, variant },
  ];
}

