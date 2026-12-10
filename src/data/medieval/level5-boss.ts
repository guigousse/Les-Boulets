import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 5 (boss) : « Le Dragon d'Airain ».
 * Faire sonner les deux cloches en moins de 7 s ouvre la garde du dragon ;
 * chaque coup porté pendant ce temps l'entame (double si le boulet sort de la
 * forge). Vaincu, il libère le Chevalier Aimant.
 */
export function medieval5Boss(): LevelDef {
  return {
    id: 'medieval-5',
    name: 'Le Dragon d’Airain',
    parTime: 180,
    sections: [
      {
        id: 'arena',
        name: 'L’Antre du Dragon',
        kind: 'boss',
        ambience: 'lair',
        puzzles: [{ id: 'p-cloches', kind: 'timed', targets: ['dr-l', 'dr-r'], window: 7, rearmAfter: 8 }],
        rooms: [
          {
            id: 'B',
            label: 'Boss',
            spawn: { x: 200, y: 300 },
            elements: [
              {
                type: 'boss',
                x: 200,
                y: 170,
                boss: {
                  id: 'dragon',
                  name: 'Le Dragon d’Airain',
                  hp: 7,
                  vulnerableWhen: 'p-cloches',
                  rewardKnight: 'aimant',
                  bouletId: 'kb3',
                  sweep: 110,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'dr-l', x: 80, y: 300, variant: 'bell' },
              { type: 'target', id: 'dr-r', x: 320, y: 300, variant: 'bell' },
              { type: 'forge', x: 160, y: 400, w: 80, h: 60 },
              { type: 'totem', x: 130, y: 250 },
              { type: 'totem', x: 270, y: 250 },
              { type: 'hint', x: 200, y: 480, text: 'Les 2 cloches ouvrent sa garde', icon: 'fire' },
            ],
          },
        ],
      },
    ],
  };
}
