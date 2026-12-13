import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 2 — Niveau 5 (boss) : « Le Sphinx Mécanique ». Les ânkhs ouvrent sa garde.
 *   Phase 1 : la momie (qui se relève) et l'ânkh de droite.
 *   Phase 2 : l'ânkh de la niche (par le miroir) et celui de gauche, en 14 s.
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
          { id: 'p-1', kind: 'timed', targets: ['mo', 'ak-r'], window: 20, rearmAfter: 8 },
          { id: 'p-2', kind: 'timed', targets: ['ak-n', 'ak-l'], window: 14, rearmAfter: 8 },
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
                  phaseHints: ['La momie et l’ânkh', 'L’ânkh de la niche, par le miroir', 'Les ânkhs, un à un'],
                  rewardKnight: 'tonnerre',
                  bouletId: 'kb2',
                  sweep: 100,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              // Niche ouverte par le haut : sous un plafond, le boulet jonglait
              // sans fin entre l'ânkh (qui repousse) et le plafond.
              { type: 'wall', points: [100, 150, 100, 280] },
              { type: 'wall', points: [20, 280, 60, 300] },
              { type: 'wall', points: [60, 300, 100, 280] },
              { type: 'target', id: 'ak-n', x: 60, y: 225, variant: 'ankh' },
              { type: 'mirror', id: 'm-n', x: 60, y: 268, to: 'm-f' },
              { type: 'mirror', id: 'm-f', x: 222, y: 262, to: 'm-n' },
              { type: 'target', id: 'ak-l', x: 140, y: 330, variant: 'ankh' },
              ...lane('ak-r', 296, 222, 335, 62, 'ankh'),
              { type: 'guard', id: 'mo', x: 200, y: 395, dx: 70, period: 5, hp: 2, respawn: 6 },
              { type: 'jar', x: 340, y: 120, coins: 8 },
              { type: 'coins', path: [60, 430, 60, 330], n: 3 },
              { type: 'coins', path: [350, 430, 350, 350], n: 3 },
              { type: 'coins', path: [130, 390, 160, 400], n: 2 },
              { type: 'coins', path: [240, 400, 262, 380], n: 2 },
              { type: 'coins', path: [175, 290, 175, 250], n: 2 },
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
