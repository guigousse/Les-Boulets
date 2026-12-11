import type { LevelDef } from '../types';

/**
 * Ère 1 — Niveau 5 (boss) : « Le Serpent de Jade ». Toucher les cristaux
 * ouvre sa garde ; chaque coup porté pendant ce temps l'entame.
 *   Phase 1 : deux cristaux, sans hâte.
 *   Phase 2 : trois cristaux en 9 s.
 *   Phase 3 : les trois cristaux dans l'ordre (un seul visible à la fois).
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
          { id: 'p-2', kind: 'timed', targets: ['cr-l', 'cr-c', 'cr-r'], window: 9, rearmAfter: 8 },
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
                  phaseHints: ['', 'Trois cristaux en 9 s', 'Les cristaux, un à un'],
                  rewardKnight: 'brise-roc',
                  bouletId: 'kb1',
                  sweep: 100,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'cr-l', x: 90, y: 300, variant: 'crystal' },
              { type: 'target', id: 'cr-c', x: 200, y: 310, variant: 'crystal' },
              { type: 'target', id: 'cr-r', x: 310, y: 300, variant: 'crystal' },
              { type: 'bumper', x: 140, y: 400, r: 16 },
              { type: 'bumper', x: 260, y: 400, r: 16 },
              { type: 'jar', x: 60, y: 120, coins: 8 },
              { type: 'coins', path: [60, 430, 60, 220], n: 5 },
              { type: 'coins', path: [340, 430, 340, 220], n: 5 },
              { type: 'coins', path: [120, 360, 200, 380, 280, 360], n: 5 },
              { type: 'coins', path: [300, 90, 340, 120], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Touche les cristaux', icon: 'target' },
            ],
          },
        ],
      },
    ],
  };
}
