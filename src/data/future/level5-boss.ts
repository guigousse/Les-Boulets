import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 5 (boss final) : « L'Intelligence Geôlière ». Ses nœuds
 * ouvrent sa garde ; deux bulles portent le boulet vers les nœuds perchés.
 *   Phase 1 : les deux nœuds du bas.
 *   Phase 2 : les deux nœuds perchés, en 14 s.
 *   Phase 3 : les quatre, dans l'ordre (un seul visible à la fois).
 * Vaincu, il libère le Chevalier Nova.
 */
export function future5Boss(): LevelDef {
  return {
    id: 'future-5',
    name: 'L’Intelligence Geôlière',
    parTime: 190,
    sections: [
      {
        id: 'arena',
        name: 'Le Cœur de l’Intelligence',
        kind: 'boss',
        ambience: 'core',
        puzzles: [
          { id: 'p-1', kind: 'timed', targets: ['k1', 'k2'], window: 20, rearmAfter: 8 },
          { id: 'p-2', kind: 'timed', targets: ['k4', 'k5'], window: 14, rearmAfter: 8 },
          { id: 'p-3', kind: 'sequence', targets: ['k1', 'k4', 'k5', 'k2'], rearmAfter: 8 },
        ],
        rooms: [
          {
            id: 'B',
            label: 'Boss',
            spawn: { x: 200, y: 340 },
            elements: [
              {
                type: 'boss',
                x: 200,
                y: 165,
                boss: {
                  id: 'warden',
                  name: 'L’Intelligence Geôlière',
                  hp: 7,
                  vulnerableWhen: 'p-1',
                  phases: ['p-1', 'p-2', 'p-3'],
                  phaseHints: ['', 'Flotte jusqu’aux nœuds perchés', 'Les nœuds, un à un'],
                  rewardKnight: 'nova',
                  bouletId: 'kb5',
                  sweep: 80,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'antigrav', x: 30, y: 260, w: 80, h: 190, period: 4, on: 2.6 },
              { type: 'antigrav', x: 290, y: 260, w: 80, h: 190, period: 4, on: 2.6, phase: 2 },
              { type: 'target', id: 'k1', x: 150, y: 330, variant: 'node' },
              { type: 'target', id: 'k2', x: 250, y: 330, variant: 'node' },
              { type: 'target', id: 'k4', x: 70, y: 225, variant: 'node' },
              { type: 'target', id: 'k5', x: 330, y: 225, variant: 'node' },
              { type: 'jar', x: 200, y: 390, coins: 8 },
              { type: 'coins', path: [70, 420, 70, 300], n: 3 },
              { type: 'coins', path: [330, 420, 330, 300], n: 3 },
              { type: 'coins', path: [130, 270, 270, 270], n: 5 },
              { type: 'coins', path: [40, 120, 40, 170], n: 2 },
              { type: 'coins', path: [360, 120, 360, 170], n: 2 },
              { type: 'coins', path: [200, 330, 200, 300], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Touche les nœuds', icon: 'sequence' },
            ],
          },
        ],
      },
    ],
  };
}
