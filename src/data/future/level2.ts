import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 2 : « Les Serres Lunaires ». Bulles, ascension et parois.
 *   1A–1B  Les Tiges        flotter jusqu'en haut ; une paroi cache une cage
 *   2      La Pépinière     un nœud muré ; la bulle y ramène sans cesse
 *   3A–3B  La Coupole       grimper, puis 3 nœuds en 15 s
 */
export function future2(): LevelDef {
  return {
    id: 'future-2',
    name: 'Les Serres Lunaires',
    parTime: 220,
    sections: [
      {
        id: 's1',
        name: 'Les Tiges',
        kind: 'ascent',
        ambience: 'greenhouse',
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 290, y: 60, w: 70, h: 390, period: 4.5, on: 2.8 },
              { type: 'cage', bouletId: 'b1', x: 130, y: 170, hp: 2 },
              { type: 'bumper', x: 140, y: 320, r: 20 },
              { type: 'bumper', x: 220, y: 250, r: 18 },
              { type: 'coins', path: [325, 420, 325, 150], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Flotte jusqu’en haut', icon: 'float' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left' },
            elements: [
              { type: 'wall', points: [280, 190, 380, 170] },
              { type: 'crackedWall', x1: 280, y1: 20, x2: 280, y2: 190, hp: 3 },
              { type: 'cage', bouletId: 'b2', x: 332, y: 110, hp: 2 },
              { type: 'antigrav', x: 40, y: 100, w: 80, h: 350, period: 4.5, on: 2.8 },
              { type: 'bumper', x: 180, y: 300, r: 22 },
              { type: 'coins', path: [80, 420, 80, 150], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Pépinière',
        kind: 'puzzle',
        ambience: 'greenhouse',
        checkpoint: true,
        puzzles: [{ id: 'p-pepiniere', kind: 'all', targets: ['n-1', 'n-2', 'n-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'right', requires: 'p-pepiniere' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wall', points: [150, 20, 150, 160] },
              { type: 'wall', points: [250, 20, 250, 160] },
              { type: 'crackedWall', x1: 150, y1: 160, x2: 250, y2: 160, hp: 3 },
              { type: 'target', id: 'n-3', x: 200, y: 95, variant: 'node' },
              { type: 'antigrav', x: 160, y: 180, w: 80, h: 270, period: 4.5, on: 2.8 },
              { type: 'target', id: 'n-1', x: 90, y: 230, variant: 'node' },
              { type: 'target', id: 'n-2', x: 310, y: 230, variant: 'node' },
              { type: 'cage', bouletId: 'b3', x: 70, y: 110, hp: 2 },
              { type: 'coins', path: [60, 420, 60, 300], n: 3 },
              { type: 'coins', path: [340, 420, 340, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Un nœud est muré', icon: 'target' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Coupole',
        kind: 'ascent',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [{ id: 'p-coupole', kind: 'timed', targets: ['n-1', 'n-2', 'n-3'], window: 15 }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 40, y: 120, w: 80, h: 330, period: 4.5, on: 2.8 },
              { type: 'antigrav', x: 280, y: 120, w: 80, h: 330, period: 4.5, on: 2.8, phase: 2.2 },
              { type: 'bumper', x: 200, y: 250, r: 22 },
              { type: 'coins', path: [200, 420, 200, 330], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Monte à gauche', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-coupole' },
              { type: 'antigrav', x: 150, y: 160, w: 100, h: 290, period: 4.5, on: 2.8 },
              { type: 'target', id: 'n-1', x: 90, y: 200, variant: 'node' },
              { type: 'target', id: 'n-2', x: 310, y: 200, variant: 'node' },
              { type: 'target', id: 'n-3', x: 200, y: 135, variant: 'node' },
              { type: 'cage', bouletId: 'b4', x: 320, y: 320, hp: 3 },
              { type: 'jar', x: 60, y: 110, coins: 8 },
              { type: 'coins', path: [100, 420, 100, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '3 nœuds en 15 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
