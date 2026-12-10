import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 5 (boss) : « Le Sphinx Mécanique ».
 * Toucher les deux ânkhs en moins de 7 s ouvre la garde du Sphinx ; chaque coup
 * porté pendant ce temps l'entame. Le tourbillon du bas lance droit sur lui ;
 * les sables mouvants des coins freinent les tirs perdus. Vaincu, il libère le
 * Chevalier Tonnerre.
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
        puzzles: [{ id: 'p-ankhs', kind: 'timed', targets: ['ak-l', 'ak-r'], window: 7, rearmAfter: 8 }],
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
                  id: 'sphinx',
                  name: 'Le Sphinx Mécanique',
                  hp: 6,
                  vulnerableWhen: 'p-ankhs',
                  rewardKnight: 'tonnerre',
                  bouletId: 'kb2',
                  sweep: 100,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'ak-l', x: 85, y: 300, variant: 'ankh' },
              { type: 'target', id: 'ak-r', x: 315, y: 300, variant: 'ankh' },
              { type: 'vortex', x: 200, y: 400, out: -90, power: 1300 },
              { type: 'quicksand', x: 30, y: 60, w: 70, h: 70 },
              { type: 'quicksand', x: 300, y: 60, w: 70, h: 70 },
              { type: 'totem', x: 130, y: 250 },
              { type: 'totem', x: 270, y: 250 },
            ],
          },
        ],
      },
    ],
  };
}
