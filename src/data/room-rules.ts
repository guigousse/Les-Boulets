/**
 * Règles de lisibilité d'une salle (docs/refonte.md) : peu d'objets, une
 * seule plaque, rien qui se chevauche ni ne déborde du plateau. Les tests les
 * imposent ; l'éditeur les affiche en direct.
 */
import type { ElementDef, RoomDef } from './types';

/** Objets au plus par salle (hors murs, parois, portes, portail, plaques et pièces). */
export const MAX_ITEMS = 12;
const FIXTURES = new Set(['wall', 'hazard', 'block', 'crackedWall', 'door', 'portal', 'hint', 'coins', 'jar', 'boss']);

/** Objets qui comptent dans la limite. Une simple bouche de sortie de tuyau mural est un trou dans le mur, pas un objet. */
export const countedItems = (els: ElementDef[]) => els.filter((e) => !FIXTURES.has(e.type) && !(e.type === 'wallPipe' && e.mode === 'open' && !e.to));

/** Rayon occupé par un objet rond (approximatif, pour l'espacement). */
function radius(e: ElementDef): number | null {
  switch (e.type) {
    case 'bumper':
      return e.r ?? 22;
    case 'target':
      return 16;
    case 'cage':
      return 24;
    case 'jar':
      return 16;
    case 'portal':
      return 26;
    case 'gear':
      return e.r ?? 70;
    default:
      return null;
  }
}

/** Problèmes de placement d'une salle (liste vide : tout va bien). */
export function roomProblems(room: RoomDef): string[] {
  const bad: string[] = [];
  const n = countedItems(room.elements).length;
  if (n > MAX_ITEMS) bad.push(`salle ${room.id} : ${n} objets (max ${MAX_ITEMS})`);
  if (room.elements.filter((e) => e.type === 'hint').length > 1) bad.push(`salle ${room.id} : plusieurs plaques`);
  for (const e of room.elements) if (e.type === 'hint' && e.text.length > 24) bad.push(`salle ${room.id} : plaque trop longue (${e.text})`);
  const round = room.elements.flatMap((e) => {
    const r = radius(e);
    return r !== null && 'x' in e && 'y' in e && e.x !== undefined && e.y !== undefined ? [{ e, r, x: e.x, y: e.y }] : [];
  });
  for (const a of round) {
    // Un engrenage centré sur un bord est à moitié dehors : c'est voulu.
    const onEdge = a.e.type === 'gear' && (a.x <= 20 || a.x >= 380);
    if (!onEdge && (a.x - a.r < 22 || a.x + a.r > 378 || a.y - a.r < 22 || a.y + a.r > 500)) bad.push(`salle ${room.id} : ${a.e.type} hors du plateau`);
    for (const b of round)
      if (a !== b && a.x <= b.x && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 8)
        bad.push(`salle ${room.id} : ${a.e.type} (${a.x},${a.y}) trop près de ${b.e.type} (${b.x},${b.y})`);
  }
  return bad;
}
