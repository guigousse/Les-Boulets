import type { LevelDef } from '../types';

/**
 * Monde 1 — Niveau 5 (prototype de boss) : « Le Serpent de Jade ».
 * Toucher les deux cristaux en moins de 6 s ouvre la garde du boss ; chaque
 * coup porté pendant ce temps l'entame. Vaincu, il libère le Chevalier Brise-Roc.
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
        puzzles: [{ id: 'p-cristaux', kind: 'timed', targets: ['cr-l', 'cr-r'], window: 6, rearmAfter: 8 }],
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
                  rewardKnight: 'brise-roc',
                  bouletId: 'kb1',
                  sweep: 110,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'cr-l', x: 85, y: 310, variant: 'crystal' },
              { type: 'target', id: 'cr-r', x: 315, y: 310, variant: 'crystal' },
              { type: 'totem', x: 120, y: 250 },
              { type: 'totem', x: 280, y: 250 },
              { type: 'bumper', x: 145, y: 420, r: 18 },
              { type: 'bumper', x: 255, y: 420, r: 18 },
            ],
          },
        ],
      },
    ],
  };
}
