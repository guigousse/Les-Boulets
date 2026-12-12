/**
 * Liaisons de l'éditeur : quels objets s'activent (porte, portail, sortie,
 * rampe, bloc à éclipse…) et quels objets les déclenchent (cibles, ennemis,
 * leviers…). Une liaison par énigme crée l'énigme de la section toute seule.
 */
import type { ElementDef, PuzzleDef, SectionDef } from '../data/types';

/** Champ qui porte l'énigme (ou le levier) d'un objet activable. */
export function linkKey(el: ElementDef): 'puzzle' | 'requires' | 'by' | null {
  switch (el.type) {
    case 'door':
      return 'puzzle';
    case 'portal':
    case 'ramp':
      return 'requires';
    case 'phaseBlock':
      return 'by';
    default:
      return null;
  }
}

/** Identifiant qu'un déclencheur apporte à une énigme (cible, ennemi renversé…). */
export function triggerId(el: ElementDef): string | null {
  switch (el.type) {
    case 'target':
    case 'sunGlyph':
    case 'guard':
    case 'swordsman':
    case 'crossbow':
    case 'automaton':
    case 'mage':
      return el.id;
    case 'roamer':
      return el.key ?? el.id;
    default:
      return null;
  }
}

/** Nom lisible d'un objet activable. */
export function activatableName(el: ElementDef): string {
  switch (el.type) {
    case 'door':
      return el.secret ? 'Passage dérobé' : 'Porte';
    case 'portal':
      return 'Portail';
    case 'ramp':
      return 'Rampe';
    case 'phaseBlock':
      return 'Bloc à éclipse';
    default:
      return el.type;
  }
}

/** Énigme de la section portant cet identifiant. */
export function puzzleOf(section: SectionDef, id: string | undefined): PuzzleDef | undefined {
  return id ? section.puzzles?.find((p) => p.id === id) : undefined;
}

/** Identifiant d'énigme libre dans la section : `p-porte-1`… */
export function freePuzzleId(section: SectionDef, prefix: string): string {
  const taken = new Set((section.puzzles ?? []).map((p) => p.id));
  for (let i = 1; ; i++) if (!taken.has(`p-${prefix}-${i}`)) return `p-${prefix}-${i}`;
}

/** Ajoute ou retire un déclencheur d'une énigme (créée au besoin). Renvoie l'énigme. */
export function toggleTrigger(section: SectionDef, puzzleId: string, trigger: string): PuzzleDef {
  section.puzzles ??= [];
  let p = section.puzzles.find((q) => q.id === puzzleId);
  if (!p) {
    p = { id: puzzleId, kind: 'all', targets: [] };
    section.puzzles.push(p);
  }
  const i = p.targets.indexOf(trigger);
  if (i >= 0) p.targets.splice(i, 1);
  else p.targets.push(trigger);
  return p;
}

/** Objets de la section qui dépendent d'une énigme ou d'un levier `id`. */
export function usersOf(section: SectionDef, id: string): string[] {
  const out: string[] = [];
  section.rooms.forEach((r) => {
    if (r.exit?.requires === id) out.push(`Sortie de la salle ${r.id}`);
    for (const e of r.elements) {
      const k = linkKey(e);
      if (k && (e as unknown as Record<string, unknown>)[k] === id) out.push(`${activatableName(e)} (salle ${r.id})`);
      if (e.type === 'diverter' && e.id === id) out.push(`Aiguillage (salle ${r.id})`);
    }
  });
  return out;
}

/** Énigmes de la section qui comptent ce déclencheur. */
export function puzzlesUsing(section: SectionDef, trigger: string): PuzzleDef[] {
  return (section.puzzles ?? []).filter((p) => p.targets.includes(trigger));
}
