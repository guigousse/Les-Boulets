import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 1 : « Le Quai Orbital ». Nouveauté : la gravité variable.
 * Une bulle d'apesanteur s'allume par intervalles : le boulet y flotte vers le haut.
 *   1  Le Sas          une bulle porte jusqu'à la cage
 *   2  La Navette      deux bulles tour à tour, deux nœuds
 *   3  La Rampe de Lancement   3 nœuds en 16 s
 */
export function future1(): LevelDef {
  return {
    id: 'future-1',
    name: 'Le Quai Orbital',
    parTime: 170,
    sections: [
      {
        id: 's1',
        name: 'Le Sas',
        kind: 'puzzle',
        ambience: 'orbit',
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 120, y: 110, w: 160, h: 340, period: 4.5, on: 2.8 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 140, hp: 2 },
              { type: 'bumper', x: 80, y: 330, r: 18 },
              { type: 'bumper', x: 320, y: 330, r: 18 },
              { type: 'coins', path: [200, 420, 200, 240], n: 5 },
              { type: 'coins', path: [340, 420, 340, 220], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Laisse-toi flotter', icon: 'float' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Navette',
        kind: 'puzzle',
        ambience: 'orbit',
        checkpoint: true,
        puzzles: [{ id: 'p-navette', kind: 'all', targets: ['n-1', 'n-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-navette' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 60, y: 150, w: 90, h: 300, period: 4.5, on: 2.6 },
              { type: 'antigrav', x: 250, y: 150, w: 90, h: 300, period: 4.5, on: 2.6, phase: 2.2 },
              { type: 'target', id: 'n-1', x: 105, y: 120, variant: 'node' },
              { type: 'target', id: 'n-2', x: 295, y: 120, variant: 'node' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 200, hp: 2 },
              { type: 'bumper', x: 200, y: 320, r: 20 },
              { type: 'coins', path: [105, 400, 105, 250], n: 4 },
              { type: 'coins', path: [295, 400, 295, 250], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Deux bulles, tour à tour', icon: 'float' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Rampe de Lancement',
        kind: 'sprint',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [{ id: 'p-lancement', kind: 'timed', targets: ['n-1', 'n-2', 'n-3'], window: 16 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-lancement' },
              { type: 'antigrav', x: 150, y: 160, w: 100, h: 290, period: 4.5, on: 2.8 },
              { type: 'target', id: 'n-1', x: 90, y: 230, variant: 'node' },
              { type: 'target', id: 'n-2', x: 310, y: 230, variant: 'node' },
              { type: 'target', id: 'n-3', x: 200, y: 135, variant: 'node' },
              { type: 'cage', bouletId: 'b3', x: 300, y: 330, hp: 2 },
              { type: 'jar', x: 60, y: 110, coins: 8 },
              { type: 'coins', path: [200, 420, 200, 300], n: 3 },
              { type: 'coins', path: [60, 420, 60, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '3 nœuds en 16 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
