import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 5 (boss) : « Le Sphinx Mécanique ». Les ânkhs ouvrent sa garde.
 *   Phase 1 : les deux ânkhs du bas.
 *   Phase 2 : l'ânkh de la niche (par le miroir) et celui de gauche, en 12 s.
 *   Phase 3 : les trois, dans l'ordre (un seul visible à la fois).
 * Vaincu, il libère le Chevalier Tonnerre.
 */
export function egypt5Boss(): LevelDef {
  return {
    id: 'egypt-5',
    name: 'Le Sphinx Mécanique',
    parTime: 170,
    sections: [
      {
        id: 'arena',
        name: 'La Cour du Sphinx',
        kind: 'boss',
        ambience: 'sunset',
        puzzles: [
          { id: 'p-1', kind: 'timed', targets: ['ak-l', 'ak-r'], window: 20, rearmAfter: 8 },
          { id: 'p-2', kind: 'timed', targets: ['ak-n', 'ak-l'], window: 12, rearmAfter: 8 },
          { id: 'p-3', kind: 'sequence', targets: ['ak-r', 'ak-n', 'ak-l'], rearmAfter: 8 },
        ],
        rooms: [
          {
            id: 'B',
            label: 'Boss',
            spawn: { x: 200, y: 330 },
            elements: [
              {
                type: 'boss',
                x: 200,
                y: 165,
                boss: {
                  id: 'sphinx',
                  name: 'Le Sphinx Mécanique',
                  hp: 6,
                  vulnerableWhen: 'p-1',
                  phases: ['p-1', 'p-2', 'p-3'],
                  phaseHints: ['', 'L’ânkh de la niche, par le miroir', 'Les ânkhs, un à un'],
                  rewardKnight: 'tonnerre',
                  bouletId: 'kb2',
                  sweep: 100,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'wall', points: [20, 175, 100, 175] },
              { type: 'wall', points: [100, 175, 100, 280] },
              { type: 'wall', points: [20, 280, 60, 300] },
              { type: 'wall', points: [60, 300, 100, 280] },
              { type: 'target', id: 'ak-n', x: 60, y: 208, variant: 'ankh' },
              { type: 'mirror', id: 'm-n', x: 60, y: 268, to: 'm-f' },
              { type: 'mirror', id: 'm-f', x: 330, y: 265, to: 'm-n' },
              { type: 'target', id: 'ak-l', x: 140, y: 330, variant: 'ankh' },
              { type: 'target', id: 'ak-r', x: 260, y: 330, variant: 'ankh' },
              { type: 'bumper', x: 200, y: 400, r: 16 },
              { type: 'jar', x: 340, y: 120, coins: 8 },
              { type: 'coins', path: [60, 430, 60, 330], n: 3 },
              { type: 'coins', path: [340, 430, 340, 330], n: 3 },
              { type: 'coins', path: [130, 390, 160, 400], n: 2 },
              { type: 'coins', path: [240, 400, 270, 390], n: 2 },
              { type: 'coins', path: [200, 300, 200, 260], n: 2 },
              { type: 'coins', path: [40, 150, 40, 100, 70, 80], n: 3 },
              { type: 'coins', path: [300, 80, 290, 130], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Touche les ânkhs', icon: 'target' },
            ],
          },
        ],
      },
    ],
  };
}
