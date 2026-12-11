import type { LevelDef } from '../types';

/**
 * Ère 1 — Niveau 2 : « Les Jardins Suspendus ». Nouveauté : le chrono.
 *   1  L'Alcôve        2 glyphes ouvrent l'alcôve de la cage
 *   2  La Terrasse     3 flammes en 14 s ouvrent la sortie
 *   3  Le Belvédère    4 cristaux en 18 s ouvrent le portail
 */
export function level2(): LevelDef {
  return {
    id: 'aztec-2',
    name: 'Les Jardins Suspendus',
    parTime: 170,
    sections: [
      {
        id: 's1',
        name: 'L’Alcôve',
        kind: 'puzzle',
        ambience: 'jungle',
        puzzles: [{ id: 'p-alcove', kind: 'all', targets: ['g-l', 'g-r'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [140, 80, 260, 80] },
              { type: 'wall', points: [140, 80, 140, 210] },
              { type: 'wall', points: [260, 80, 260, 210] },
              { type: 'door', puzzle: 'p-alcove', x1: 140, y1: 210, x2: 260, y2: 210 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 145, hp: 2 },
              { type: 'target', id: 'g-l', x: 80, y: 290, variant: 'glyph' },
              { type: 'target', id: 'g-r', x: 320, y: 290, variant: 'glyph' },
              { type: 'bumper', x: 200, y: 320, r: 20 },
              { type: 'coins', path: [60, 420, 60, 200, 80, 90], n: 5 },
              { type: 'coins', path: [340, 420, 340, 200], n: 5 },
              { type: 'hint', x: 200, y: 440, text: '2 glyphes, puis la cage', icon: 'target' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Terrasse',
        kind: 'sprint',
        ambience: 'jungle',
        checkpoint: true,
        puzzles: [{ id: 'p-flammes', kind: 'timed', targets: ['fl-1', 'fl-2', 'fl-3'], window: 14 }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-flammes' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'target', id: 'fl-1', x: 100, y: 250, variant: 'flame' },
              { type: 'target', id: 'fl-2', x: 200, y: 160, variant: 'flame' },
              { type: 'target', id: 'fl-3', x: 300, y: 250, variant: 'flame' },
              { type: 'bumper', x: 150, y: 350, r: 18 },
              { type: 'bumper', x: 250, y: 350, r: 18 },
              { type: 'cage', bouletId: 'b2', x: 330, y: 110, hp: 2 },
              { type: 'jar', x: 70, y: 110, coins: 8 },
              { type: 'coins', path: [200, 250, 200, 220], n: 2 },
              { type: 'coins', path: [60, 420, 60, 220], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '3 flammes en 14 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Belvédère',
        kind: 'sprint',
        ambience: 'blaze',
        checkpoint: true,
        puzzles: [{ id: 'p-cristaux', kind: 'timed', targets: ['cr-1', 'cr-2', 'cr-3', 'cr-4'], window: 18 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 75, requires: 'p-cristaux' },
              { type: 'target', id: 'cr-1', x: 85, y: 215, variant: 'crystal' },
              { type: 'target', id: 'cr-2', x: 155, y: 140, variant: 'crystal' },
              { type: 'target', id: 'cr-3', x: 245, y: 140, variant: 'crystal' },
              { type: 'target', id: 'cr-4', x: 315, y: 215, variant: 'crystal' },
              { type: 'cage', bouletId: 'b3', x: 200, y: 255, hp: 3 },
              { type: 'bumper', x: 120, y: 340, r: 18 },
              { type: 'bumper', x: 280, y: 340, r: 18 },
              { type: 'coins', path: [70, 300, 200, 330, 330, 300], n: 5 },
              { type: 'coins', path: [340, 430, 340, 330], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '4 cristaux en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
