import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 3 : « La Bibliothèque Enchaînée ».
 * Nouvelle mécanique : la CLÉ et la SERRURE. Le boulet ramasse la clé au
 * passage et l'emporte jusqu'à la serrure du même nom. Un seul trousseau à la
 * fois ; perdu le boulet, la clé retourne à sa place.
 *
 *   1   La Salle de Lecture   une clé, une serrure
 *   2   Les Rayonnages         deux clés, deux serrures, l'une après l'autre
 *   3A  L'Escalier à vis  ┐
 *   3B  La Mezzanine      ┘    ascension : la clé est en haut… d'un pont-levis
 *   4   Le Scriptorium         une serrure et deux blasons → portail
 */
export function medieval3(): LevelDef {
  return {
    id: 'medieval-3',
    name: 'La Bibliothèque Enchaînée',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'La Salle de Lecture',
        kind: 'puzzle',
        ambience: 'library',
        puzzles: [{ id: 'p-lecture', kind: 'all', targets: ['serrure-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-lecture' },
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'key', id: 'cle-1', x: 310, y: 110 },
              { type: 'lock', id: 'serrure-1', key: 'cle-1', x: 90, y: 150 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 90, hp: 2 },
              { type: 'bumper', x: 200, y: 230, r: 20 },
              { type: 'bumper', x: 300, y: 300, r: 16 },
              { type: 'bumper', x: 100, y: 300, r: 16 },
              { type: 'hint', x: 200, y: 460, text: 'Porte la clé à la serrure', icon: 'key' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Rayonnages',
        kind: 'puzzle',
        ambience: 'library',
        checkpoint: true,
        puzzles: [{ id: 'p-rayons', kind: 'all', targets: ['serrure-2a', 'serrure-2b'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-rayons' },
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'key', id: 'cle-or', x: 70, y: 90 },
              { type: 'key', id: 'cle-fer', x: 330, y: 260 },
              { type: 'lock', id: 'serrure-2a', key: 'cle-or', x: 330, y: 90 },
              { type: 'lock', id: 'serrure-2b', key: 'cle-fer', x: 70, y: 260 },
              { type: 'cage', bouletId: 'b2', x: 200, y: 80, hp: 2 },
              { type: 'bumper', x: 200, y: 180, r: 20 },
              { type: 'totem', x: 200, y: 330 },
              { type: 'hint', x: 200, y: 460, text: 'Chaque clé, sa serrure', icon: 'key' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'L’Escalier à Vis',
        kind: 'ascent',
        ambience: 'library',
        checkpoint: true,
        puzzles: [{ id: 'p-escalier', kind: 'all', targets: ['serrure-3'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-escalier' },
            spawn: { x: 140, y: 260 },
            elements: [
              { type: 'wall', points: [160, 20, 160, 180] },
              { type: 'drawbridge', id: 'rayon', x: 22, y: 180, len: 136, a: 0, b: 90 },
              { type: 'key', id: 'cle-3', x: 90, y: 90 },
              { type: 'winch', id: 'rayon', x: 290, y: 320, time: 8 },
              { type: 'lock', id: 'serrure-3', key: 'cle-3', x: 300, y: 140 },
              { type: 'bumper', x: 140, y: 310, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Le treuil, la clé, la serrure', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 300, y: 110, hp: 2 },
              { type: 'bumper', x: 150, y: 150 },
              { type: 'bumper', x: 240, y: 240, r: 18 },
              { type: 'totem', x: 120, y: 330 },
              { type: 'totem', x: 290, y: 330 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Scriptorium',
        kind: 'puzzle',
        ambience: 'library',
        checkpoint: true,
        puzzles: [{ id: 'p-scriptorium', kind: 'all', targets: ['serrure-4', 'bl-l', 'bl-r'] }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-scriptorium' },
              { type: 'key', id: 'cle-4', x: 330, y: 300 },
              { type: 'lock', id: 'serrure-4', key: 'cle-4', x: 70, y: 110 },
              { type: 'target', id: 'bl-l', x: 90, y: 260, variant: 'crest' },
              { type: 'target', id: 'bl-r', x: 320, y: 150, variant: 'crest' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 200, hp: 3 },
              { type: 'jammer', x: 200, y: 330, dx: 80, dy: 0, period: 5 },
              { type: 'hint', x: 200, y: 470, text: 'La serrure et 2 blasons', icon: 'key' },
            ],
          },
        ],
      },
    ],
  };
}
