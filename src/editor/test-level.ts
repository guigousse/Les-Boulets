/**
 * Niveaux construits à partir du brouillon de l'éditeur : la vue d'édition
 * (la salle encadrée de ses voisines vides) et le niveau de test jouable.
 */
import type { Ambience, LevelDef, RoomDef } from '../data/types';
import type { Draft } from './export';

/** Clé du brouillon dans le stockage local (partagée par l'éditeur et le jeu). */
export const DRAFT_KEY = 'boulets-editor-draft';

function below(d: Draft): RoomDef {
  return { id: '__dessous', label: '', exit: d.entry ? { side: d.entry } : undefined, elements: [] };
}

/** Vue d'édition : la salle éditée est la 2ᵉ (index 1), entre deux salles vides. */
export function editLevel(d: Draft): LevelDef {
  const rooms: RoomDef[] = [below(d), d.room];
  if (d.room.exit) rooms.push({ id: '__dessus', label: '', elements: [] });
  return {
    id: `${d.era}-editeur`,
    name: 'Éditeur',
    parTime: 120,
    sections: [{ id: 'editeur', name: 'Éditeur', kind: 'puzzle', ambience: d.ambience as Ambience, rooms, puzzles: d.puzzles }],
  };
}

/**
 * Niveau de test : la salle éditée ouvre sa propre section (on y démarre, au
 * canon) ; la salle vide du dessous ne sert qu'à garder le couloir d'entrée.
 * À lancer avec `startSection: TEST_SECTION`.
 */
export const TEST_SECTION = 1;
export function testLevel(d: Draft): LevelDef {
  const rooms: RoomDef[] = [d.room];
  if (d.room.exit) rooms.push({ id: '__dessus', label: '', elements: [] });
  const ambience = d.ambience as Ambience;
  return {
    id: `${d.era}-test`,
    name: `Test — ${d.room.label || d.room.id}`,
    parTime: 120,
    sections: [
      { id: 'avant', name: 'Avant', kind: 'puzzle', ambience, rooms: [below(d)] },
      { id: 'test', name: `Test — ${d.room.label || d.room.id}`, kind: 'puzzle', ambience, rooms, puzzles: d.puzzles },
    ],
  };
}
