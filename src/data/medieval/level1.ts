import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 1 : « Les Remparts ».
 * Nouvelle mécanique : le TREUIL et le PONT-LEVIS. Un coup de boulet sur le
 * treuil abaisse les ponts-levis qui portent son nom, le temps que la chaîne se
 * déroule. Relevés, ils arrêtent le boulet qui monte mais le laissent toujours
 * retomber : on n'est jamais enfermé.
 *
 *   1   Le Chemin de Ronde    le treuil ouvre la tour du boulet captif
 *   2   La Barbacane           deux treuils, deux tours
 *   3A  Escalier de la tour ┐
 *   3B  Sommet de la tour   ┘  ascension : le pont-levis garde la cloche
 *   4   La Porte du Château    3 cloches en 22 s, dont une dans une tour → portail
 */
export function medieval1(): LevelDef {
  return {
    id: 'medieval-1',
    name: 'Les Remparts',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Chemin de Ronde',
        kind: 'puzzle',
        ambience: 'rampart',
        puzzles: [{ id: 'p-ronde', kind: 'all', targets: ['cl-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-ronde' },
            spawn: { x: 250, y: 240 },
            elements: [
              { type: 'wall', points: [172, 20, 172, 200] },
              { type: 'drawbridge', id: 'treuil', x: 22, y: 200, len: 148, a: 0, b: 90 },
              { type: 'cage', bouletId: 'b1', x: 80, y: 120, hp: 2 },
              { type: 'target', id: 'cl-1', x: 130, y: 60, variant: 'bell' },
              { type: 'winch', id: 'treuil', x: 280, y: 330, time: 7 },
              { type: 'bumper', x: 265, y: 160, r: 20 },
              { type: 'bumper', x: 170, y: 320, r: 18 },
              { type: 'hint', x: 200, y: 460, text: 'Le treuil abaisse le pont', icon: 'bridge' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Barbacane',
        kind: 'puzzle',
        ambience: 'rampart',
        checkpoint: true,
        puzzles: [{ id: 'p-barbacane', kind: 'all', targets: ['cl-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-barbacane' },
            spawn: { x: 200, y: 240 },
            elements: [
              { type: 'wall', points: [110, 20, 110, 190] },
              { type: 'drawbridge', id: 'pont-g', x: 22, y: 190, len: 86, a: 0, b: 90 },
              { type: 'wall', points: [290, 20, 290, 190] },
              { type: 'drawbridge', id: 'pont-d', x: 378, y: 190, len: 86, a: 180, b: 90 },
              { type: 'cage', bouletId: 'b2', x: 64, y: 110, hp: 2 },
              { type: 'target', id: 'cl-2', x: 336, y: 80, variant: 'bell' },
              { type: 'winch', id: 'pont-g', x: 290, y: 330, time: 7 },
              { type: 'winch', id: 'pont-d', x: 110, y: 330, time: 8 },
              { type: 'bumper', x: 200, y: 140, r: 20 },
              { type: 'bumper', x: 200, y: 260, r: 16 },
              { type: 'hint', x: 200, y: 460, text: 'Chaque treuil, son pont', icon: 'bridge' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Tour de Guet',
        kind: 'ascent',
        ambience: 'rampart',
        checkpoint: true,
        puzzles: [{ id: 'p-guet', kind: 'all', targets: ['cl-3'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-guet' },
            spawn: { x: 140, y: 240 },
            elements: [
              { type: 'wall', points: [230, 20, 230, 180] },
              { type: 'drawbridge', id: 'guet', x: 22, y: 180, len: 206, a: 0, b: 90 },
              { type: 'target', id: 'cl-3', x: 126, y: 80, variant: 'bell' },
              { type: 'winch', id: 'guet', x: 300, y: 300, time: 7 },
              { type: 'bumper', x: 130, y: 300, r: 18 },
              { type: 'totem', x: 220, y: 380 },
              { type: 'hint', x: 200, y: 460, text: 'La cloche ouvre le passage', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 290, y: 100, hp: 2 },
              { type: 'bumper', x: 150, y: 170 },
              { type: 'bumper', x: 260, y: 210, r: 18 },
              { type: 'crackedWall', x1: 230, y1: 160, x2: 350, y2: 160, hp: 2 },
              { type: 'totem', x: 110, y: 340 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Porte du Château',
        kind: 'puzzle',
        ambience: 'rampart',
        checkpoint: true,
        puzzles: [{ id: 'p-porte', kind: 'timed', targets: ['cl-4', 'cl-l', 'cl-r'], window: 22 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-porte' },
              { type: 'wall', points: [120, 20, 120, 200] },
              { type: 'drawbridge', id: 'herse', x: 22, y: 200, len: 96, a: 0, b: 90 },
              { type: 'target', id: 'cl-4', x: 70, y: 90, variant: 'bell' },
              { type: 'winch', id: 'herse', x: 300, y: 330, time: 9 },
              { type: 'target', id: 'cl-l', x: 200, y: 200, variant: 'bell' },
              { type: 'target', id: 'cl-r', x: 330, y: 150, variant: 'bell' },
              { type: 'cage', bouletId: 'b4', x: 300, y: 250, hp: 3 },
              { type: 'bumper', x: 130, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: '3 cloches en 22 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
