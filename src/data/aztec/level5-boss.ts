import type { LevelDef } from '../types';

/**
 * Monde 1 — Niveau 5 (prototype de boss) : « Le Serpent de Jade ».
 * Toucher les cristaux ouvre la garde du boss ; chaque coup porté pendant ce
 * temps l'entame. Phase 1 : deux cristaux posés. Phase 2 : deux cristaux qui
 * glissent, à toucher en 8 s. Phase 3 : trois cristaux, dont un sous lui.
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
          { id: 'p-cristaux', kind: 'timed', targets: ['cr-l', 'cr-r'], window: 8, rearmAfter: 8 },
          { id: 'p-cristaux-2', kind: 'timed', targets: ['cm-l', 'cm-r'], window: 8, rearmAfter: 8 },
          { id: 'p-cristaux-3', kind: 'timed', targets: ['cm-l', 'cm-r', 'cr-c'], window: 9, rearmAfter: 8 },
        ],
        rooms: [
          {
            id: 'B',
            label: 'Boss',
            spawn: { x: 200, y: 300 },
            elements: [
              {
                type: 'boss',
                x: 200,
                y: 165,
                boss: {
                  id: 'serpent-jade',
                  name: 'Le Serpent de Jade',
                  hp: 5,
                  vulnerableWhen: 'p-cristaux',
                  phases: ['p-cristaux', 'p-cristaux-2', 'p-cristaux-3'],
                  phaseHints: ['', 'Les cristaux glissent ! Vise aussi son ventre', 'Trois cristaux : celui du centre aussi !'],
                  rewardKnight: 'brise-roc',
                  bouletId: 'kb1',
                  sweep: 110,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'cr-l', x: 85, y: 310, variant: 'crystal' },
              { type: 'target', id: 'cr-r', x: 315, y: 310, variant: 'crystal' },
              { type: 'target', id: 'cm-l', x: 120, y: 360, variant: 'crystal', dx: 55, period: 3.2 },
              { type: 'target', id: 'cm-r', x: 280, y: 360, variant: 'crystal', dx: 55, period: 3.2 },
              { type: 'target', id: 'cr-c', x: 200, y: 300, variant: 'crystal' },
              { type: 'bumper', x: 145, y: 420, r: 18 },
              { type: 'bumper', x: 255, y: 420, r: 18 },
            ],
          },
        ],
      },
    ],
  };
}
