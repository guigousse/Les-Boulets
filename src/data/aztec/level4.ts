import type { LevelDef } from '../types';

/**
 * Ère 1 — Niveau 4 : « Le Marché des Plumes ». Toutes les bases, ensemble.
 *   1         L'Étal          2 glyphes en 10 s ouvrent l'alcôve
 *   2A–2C     Les Galeries    paroi à briser, cristaux, niche fissurée
 *   3         La Pyramide     4 flammes en 16 s ouvrent le portail
 */
export function level4(): LevelDef {
  return {
    id: 'aztec-4',
    name: 'Le Marché des Plumes',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'L’Étal',
        kind: 'sprint',
        ambience: 'market',
        puzzles: [{ id: 'p-etal', kind: 'timed', targets: ['g-l', 'g-r'], window: 10 }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'left' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [140, 80, 260, 80] },
              { type: 'wall', points: [140, 80, 140, 210] },
              { type: 'wall', points: [260, 80, 260, 210] },
              { type: 'door', puzzle: 'p-etal', x1: 140, y1: 210, x2: 260, y2: 210 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 145, hp: 2 },
              { type: 'target', id: 'g-l', x: 90, y: 260, variant: 'glyph' },
              { type: 'target', id: 'g-r', x: 310, y: 260, variant: 'glyph' },
              { type: 'bumper', x: 150, y: 340, r: 18 },
              { type: 'bumper', x: 250, y: 340, r: 18 },
              { type: 'coins', path: [60, 420, 60, 180], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Deux glyphes en 10 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Galeries',
        kind: 'ascent',
        ambience: 'market',
        checkpoint: true,
        puzzles: [{ id: 'p-cristaux', kind: 'all', targets: ['cr-l', 'cr-r'] }],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [320, 20, 320, 150] },
              { type: 'crackedWall', x1: 320, y1: 150, x2: 380, y2: 150, hp: 3 },
              { type: 'cage', bouletId: 'b2', x: 110, y: 140, hp: 2 },
              { type: 'bumper', x: 145, y: 270, r: 22 },
              { type: 'bumper', x: 245, y: 330, r: 22 },
              { type: 'coins', path: [200, 430, 200, 200], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Brise le passage', icon: 'up' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'left', requires: 'p-cristaux' },
            elements: [
              { type: 'target', id: 'cr-l', x: 110, y: 180, variant: 'crystal' },
              { type: 'target', id: 'cr-r', x: 290, y: 180, variant: 'crystal' },
              { type: 'bumper', x: 200, y: 260, r: 22 },
              { type: 'coins', path: [80, 330, 200, 300, 320, 330], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Allume les 2 cristaux', icon: 'target' },
            ],
          },
          {
            id: '2C',
            label: '2C',
            exit: { side: 'right' },
            elements: [
              { type: 'wall', points: [110, 20, 110, 200] },
              { type: 'crackedWall', x1: 20, y1: 200, x2: 110, y2: 200, hp: 2 },
              { type: 'cage', bouletId: 'b3', x: 62, y: 115, hp: 2 },
              { type: 'bumper', x: 200, y: 250, r: 22 },
              { type: 'bumper', x: 285, y: 330, r: 18 },
              { type: 'coins', path: [330, 420, 330, 160], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Pyramide',
        kind: 'sprint',
        ambience: 'blaze',
        checkpoint: true,
        puzzles: [{ id: 'p-flammes', kind: 'timed', targets: ['fl-1', 'fl-2', 'fl-3', 'fl-4'], window: 16 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 75, requires: 'p-flammes' },
              { type: 'target', id: 'fl-1', x: 80, y: 230, variant: 'flame' },
              { type: 'target', id: 'fl-2', x: 155, y: 150, variant: 'flame' },
              { type: 'target', id: 'fl-3', x: 245, y: 150, variant: 'flame' },
              { type: 'target', id: 'fl-4', x: 320, y: 230, variant: 'flame' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 300, hp: 3 },
              { type: 'bumper', x: 130, y: 380, r: 16 },
              { type: 'bumper', x: 270, y: 380, r: 16 },
              { type: 'jar', x: 200, y: 215, coins: 8 },
              { type: 'coins', path: [60, 420, 60, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '4 flammes en 16 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
