import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 1 — Niveau 5 (boss) : « Le Serpent de Jade ». Toucher les cristaux
 * ouvre sa garde ; chaque coup porté pendant ce temps l'entame.
 *   Phase 1 : deux cristaux, sans hâte.
 *   Phase 2 : trois cristaux en 12 s.
 *   Phase 3 : les trois cristaux dans l'ordre (un seul visible à la fois).
 * Les cristaux des flancs sont au fond de couloirs de lave : tir franc exigé.
 * Vaincu, il libère le Chevalier Brise-Roc.
 */
export function level5Boss(): LevelDef {
  return {
    id: 'aztec-5',
    name: 'Le Serpent de Jade',
    parTime: 150,
    sections: [
      {
        id: 'arena',
        name: 'L’Arène du Serpent',
        kind: 'boss',
        ambience: 'dusk',
        puzzles: [
          { id: 'p-1', kind: 'timed', targets: ['cr-l', 'cr-r'], window: 20, rearmAfter: 8 },
          { id: 'p-2', kind: 'timed', targets: ['cr-l', 'cr-c', 'cr-r'], window: 12, rearmAfter: 8 },
          { id: 'p-3', kind: 'sequence', targets: ['cr-c', 'cr-l', 'cr-r'], rearmAfter: 8 },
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
                  id: 'serpent-jade',
                  name: 'Le Serpent de Jade',
                  hp: 6,
                  vulnerableWhen: 'p-1',
                  phases: ['p-1', 'p-2', 'p-3'],
                  phaseHints: ['', 'Trois cristaux en 12 s', 'Les cristaux, un à un'],
                  rewardKnight: 'brise-roc',
                  bouletId: 'kb1',
                  sweep: 100,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              ...lane('cr-l', 98, 250, 360, 62, 'crystal', { deadlyTop: 36 }),
              { type: 'target', id: 'cr-c', x: 200, y: 310, variant: 'crystal' },
              ...lane('cr-r', 302, 250, 360, 62, 'crystal', { deadlyTop: 36 }),
              { type: 'bumper', x: 140, y: 400, r: 16 },
              { type: 'bumper', x: 260, y: 400, r: 16 },
              { type: 'jar', x: 75, y: 95, coins: 8 },
              { type: 'coins', path: [40, 430, 40, 250], n: 5 },
              { type: 'coins', path: [360, 430, 360, 250], n: 5 },
              { type: 'coins', path: [160, 370, 200, 385, 240, 370], n: 5 },
              { type: 'coins', path: [300, 90, 340, 120], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Touche les cristaux', icon: 'target' },
            ],
          },
        ],
      },
    ],
  };
}
