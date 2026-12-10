import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 3 : « Le Cœur Quantique ».
 * Nouvelle mécanique : les SÉQUENCES. Chaque nœud porte son numéro : il faut
 * les allumer dans l'ordre. Un nœud frappé hors de son tour éteint toute la
 * séquence. Reviennent des Aztèques : les miroirs, devenus des téléporteurs.
 *
 *   1   La Salle de Calcul    3 nœuds dans l'ordre
 *   2   Les Intrications      3 nœuds, et un téléporteur du bas vers le haut
 *   3A  Le Spin           ┐
 *   3B  La Superposition  ┘   ascension : un téléporteur relie les deux salles
 *   4   Le Noyau              4 nœuds dans l'ordre → portail
 */
export function future3(): LevelDef {
  return {
    id: 'future-3',
    name: 'Le Cœur Quantique',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'La Salle de Calcul',
        kind: 'puzzle',
        ambience: 'quantum',
        puzzles: [{ id: 'p-calcul', kind: 'sequence', targets: ['q1', 'q2', 'q3'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-calcul' },
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'target', id: 'q1', x: 100, y: 150, variant: 'node' },
              { type: 'target', id: 'q2', x: 200, y: 90, variant: 'node' },
              { type: 'target', id: 'q3', x: 280, y: 170, variant: 'node' },
              { type: 'cage', bouletId: 'b1', x: 200, y: 200, hp: 2 },
              { type: 'bumper', x: 100, y: 330, r: 18 },
              { type: 'bumper', x: 300, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Dans l’ordre : 1, 2, 3', icon: 'sequence' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Intrications',
        kind: 'puzzle',
        ambience: 'quantum',
        checkpoint: true,
        puzzles: [{ id: 'p-intric', kind: 'sequence', targets: ['q4', 'q5', 'q6'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-intric' },
            spawn: { x: 200, y: 320 },
            elements: [
              { type: 'mirror', id: 't-bas', x: 95, y: 400, to: 't-haut' },
              { type: 'mirror', id: 't-haut', x: 200, y: 60, to: 't-bas' },
              { type: 'target', id: 'q4', x: 290, y: 150, variant: 'node' },
              { type: 'target', id: 'q5', x: 130, y: 150, variant: 'node' },
              { type: 'target', id: 'q6', x: 200, y: 240, variant: 'node' },
              { type: 'cage', bouletId: 'b2', x: 310, y: 320, hp: 2 },
              { type: 'hint', x: 200, y: 470, text: 'Le téléporteur relie bas et haut', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Spin',
        kind: 'ascent',
        ambience: 'quantum',
        checkpoint: true,
        puzzles: [{ id: 'p-spin', kind: 'sequence', targets: ['q7', 'q8'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-spin' },
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'mirror', id: 't-3a', x: 90, y: 380, to: 't-3b' },
              { type: 'target', id: 'q7', x: 110, y: 130, variant: 'node' },
              { type: 'target', id: 'q8', x: 230, y: 200, variant: 'node' },
              { type: 'bumper', x: 300, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Le téléporteur mène à l’étage', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'mirror', id: 't-3b', x: 200, y: 260, to: 't-3a' },
              { type: 'cage', bouletId: 'b3', x: 300, y: 90, hp: 2 },
              { type: 'crackedWall', x1: 240, y1: 160, x2: 360, y2: 160, hp: 2 },
              { type: 'bumper', x: 140, y: 230, r: 18 },
              { type: 'totem', x: 280, y: 340 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Noyau',
        kind: 'puzzle',
        ambience: 'quantum',
        checkpoint: true,
        puzzles: [{ id: 'p-noyau', kind: 'sequence', targets: ['q9', 'q10', 'q11', 'q12'] }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-noyau' },
              { type: 'target', id: 'q9', x: 90, y: 160, variant: 'node' },
              { type: 'target', id: 'q10', x: 310, y: 160, variant: 'node' },
              { type: 'target', id: 'q11', x: 130, y: 300, variant: 'node' },
              { type: 'target', id: 'q12', x: 270, y: 300, variant: 'node' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 190, hp: 3 },
              { type: 'hint', x: 200, y: 470, text: 'Quatre nœuds, dans l’ordre', icon: 'sequence' },
            ],
          },
        ],
      },
    ],
  };
}
