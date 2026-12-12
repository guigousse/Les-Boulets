import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 4 : « La Ville Néon ». La gravité maîtrisée, avec un peu de
 * tout ce qui précède.
 *   1      L'Avenue       trois nœuds dans l'ordre (un seul visible à la fois)
 *   2A–2C  Les Tours      bulle, jet, miroir et paroi pour monter
 *   3      Le Belvédère   4 nœuds en 20 s
 */
export function future4(): LevelDef {
  return {
    id: 'future-4',
    name: 'La Ville Néon',
    parTime: 270,
    sections: [
      {
        id: 's1',
        name: 'L’Avenue',
        kind: 'puzzle',
        ambience: 'neon',
        puzzles: [{ id: 'p-avenue', kind: 'sequence', targets: ['n-1', 'n-2', 'n-3'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-avenue' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 120, y: 100, w: 160, h: 350, period: 4.5, on: 2.8 },
              { type: 'target', id: 'n-1', x: 90, y: 250, variant: 'node' },
              { type: 'target', id: 'n-2', x: 310, y: 250, variant: 'node' },
              { type: 'target', id: 'n-3', x: 200, y: 130, variant: 'node' },
              { type: 'cage', bouletId: 'b1', x: 320, y: 130, hp: 2 },
              { type: 'bumper', x: 200, y: 330, r: 18 },
              { type: 'coins', path: [60, 420, 60, 300], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Les nœuds, un à un', icon: 'sequence' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Tours',
        kind: 'ascent',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [{ id: 'p-tour', kind: 'all', targets: ['n-4'] }],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 30, y: 80, w: 90, h: 370, period: 4.5, on: 2.8 },
              { type: 'wallPipe', id: 'n-in', side: 'right', y: 300, mode: 'open', to: 'n-out' },
              { type: 'wallPipe', id: 'n-out', side: 'left', y: 210, mode: 'open' },
              { type: 'cage', bouletId: 'b2', x: 295, y: 160, hp: 2 },
              { type: 'bumper', x: 170, y: 300, r: 20 },
              { type: 'coins', path: [75, 420, 75, 180], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Monte à gauche', icon: 'climb' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'right', requires: 'p-tour' },
            elements: [
              { type: 'wall', points: [260, 20, 260, 160] },
              { type: 'wall', points: [260, 165, 380, 130] },
              { type: 'target', id: 'n-4', x: 330, y: 62, variant: 'node' },
              { type: 'mirror', id: 'm-n', x: 284, y: 141, to: 'm-f' },
              { type: 'mirror', id: 'm-f', x: 100, y: 330, to: 'm-n' },
              { type: 'bumper', x: 200, y: 250, r: 22 },
              { type: 'coins', path: [80, 250, 200, 220, 320, 250], n: 5 },
            ],
          },
          {
            id: '2C',
            label: '2C',
            exit: { side: 'right' },
            elements: [
              { type: 'antigrav', x: 290, y: 60, w: 70, h: 390, period: 4.5, on: 2.8 },
              { type: 'wall', points: [110, 20, 110, 200] },
              { type: 'crackedWall', x1: 20, y1: 200, x2: 110, y2: 200, hp: 3 },
              { type: 'cage', bouletId: 'b3', x: 62, y: 115, hp: 2 },
              { type: 'bumper', x: 200, y: 280, r: 20 },
              { type: 'coins', path: [200, 420, 200, 340], n: 3 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Belvédère',
        kind: 'sprint',
        ambience: 'core',
        checkpoint: true,
        puzzles: [{ id: 'p-belvedere', kind: 'timed', targets: ['n-1', 'n-2', 'n-3', 'n-4'], window: 26 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-belvedere' },
              { type: 'antigrav', x: 40, y: 100, w: 80, h: 350, period: 4.5, on: 2.8 },
              { type: 'antigrav', x: 280, y: 100, w: 80, h: 350, period: 4.5, on: 2.8, phase: 2.2 },
              { type: 'target', id: 'n-1', x: 80, y: 120, variant: 'node' },
              { type: 'target', id: 'n-2', x: 320, y: 120, variant: 'node' },
              { type: 'target', id: 'n-3', x: 150, y: 230, variant: 'node' },
              { type: 'target', id: 'n-4', x: 250, y: 230, variant: 'node' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 320, hp: 3 },
              { type: 'jar', x: 200, y: 150, coins: 8 },
              { type: 'coins', path: [150, 400, 250, 400], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '4 nœuds en 26 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
