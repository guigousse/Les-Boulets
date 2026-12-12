import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 3 : « Le Cœur Quantique ». Bulles, avec les reprises des
 * ères passées : un jet de vapeur, une niche à miroir, un drone à abattre.
 *   1  Le Réacteur    jet à gauche, bulle à droite
 *   2  Le Coffre      un nœud caché derrière un miroir
 *   3  Le Noyau       le drone et deux nœuds perchés
 */
export function future3(): LevelDef {
  return {
    id: 'future-3',
    name: 'Le Cœur Quantique',
    parTime: 210,
    sections: [
      {
        id: 's1',
        name: 'Le Réacteur',
        kind: 'puzzle',
        ambience: 'quantum',
        puzzles: [{ id: 'p-reacteur', kind: 'all', targets: ['n-1', 'n-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-reacteur' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wallPipe', id: 'r-asp', side: 'left', y: 170, mode: 'suck', period: 3.6, on: 1.4, reach: 190 },
              { type: 'antigrav', x: 270, y: 100, w: 90, h: 350, period: 4.5, on: 2.8 },
              { type: 'target', id: 'n-1', x: 95, y: 150, variant: 'node' },
              { type: 'target', id: 'n-2', x: 315, y: 120, variant: 'node' },
              { type: 'cage', bouletId: 'b1', x: 200, y: 180, hp: 2 },
              { type: 'bumper', x: 200, y: 320, r: 20 },
              { type: 'coins', path: [95, 420, 95, 250], n: 4 },
              { type: 'coins', path: [315, 420, 315, 250], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Jet et bulle', icon: 'float' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Le Coffre',
        kind: 'puzzle',
        ambience: 'quantum',
        checkpoint: true,
        puzzles: [{ id: 'p-coffre', kind: 'all', targets: ['n-1', 'n-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-coffre' },
            spawn: { x: 200, y: 340 },
            elements: [
              // Deux niches symétriques, chacune avec son nœud ; on n'y entre que par les miroirs.
              { type: 'wall', points: [140, 20, 140, 170] },
              { type: 'wall', points: [30, 235, 140, 175] },
              { type: 'wall', points: [260, 20, 260, 170] },
              { type: 'wall', points: [370, 240, 255, 175] },
              { type: 'target', id: 'n-2', x: 100, y: 75, variant: 'node' },
              { type: 'target', id: 'n-1', x: 330, y: 80, variant: 'node' },
              { type: 'mirror', id: 'm-n', x: 50, y: 195, to: 'm-f' },
              { type: 'mirror', id: 'm-f', x: 300, y: 255, to: 'm-n' },
              { type: 'mirror', id: 'm-n-1', x: 350, y: 195, to: 'm-f-1' },
              { type: 'mirror', id: 'm-f-1', x: 100, y: 255, to: 'm-n-1' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 80, hp: 2 },
              { type: 'bumper', x: 150, y: 350, r: 18 },
              { type: 'bumper', x: 250, y: 350, r: 18 },
              { type: 'coins', path: [200, 420, 200, 300], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Un nœud est caché', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Noyau',
        kind: 'enemies',
        ambience: 'core',
        checkpoint: true,
        puzzles: [{ id: 'p-noyau', kind: 'all', targets: ['d-1', 'n-1', 'n-2'] }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-noyau' },
              { type: 'guard', id: 'd-1', x: 200, y: 260, dx: 80, period: 4, hp: 7 },
              { type: 'antigrav', x: 40, y: 140, w: 80, h: 310, period: 4.5, on: 2.8 },
              { type: 'antigrav', x: 280, y: 140, w: 80, h: 310, period: 4.5, on: 2.8, phase: 2.2 },
              { type: 'target', id: 'n-1', x: 80, y: 120, variant: 'node' },
              { type: 'target', id: 'n-2', x: 320, y: 120, variant: 'node' },
              { type: 'cage', bouletId: 'b3', x: 200, y: 165, hp: 2 },
              { type: 'jar', x: 200, y: 380, coins: 8 },
              { type: 'coins', path: [80, 420, 80, 300], n: 3 },
              { type: 'coins', path: [320, 420, 320, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Le drone et 2 nœuds', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
