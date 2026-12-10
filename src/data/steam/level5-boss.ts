import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 5 (boss) : « Le Colosse à Vapeur ».
 * Un automate géant dont la chaudière est le seul point faible. Allumer ses
 * deux manomètres en 8 s fait monter la pression : la porte de la chaudière
 * s'ouvre 8 s. Il crache régulièrement un jet de vapeur vers le bas qui
 * plaque le boulet. Deux jets de vapeur au sol aident à atteindre les
 * manomètres, une tornade relance le boulet vers lui.
 * Vaincu, il libère le Chevalier Vapeur.
 */
export function steam5Boss(): LevelDef {
  return {
    id: 'steam-5',
    name: 'Le Colosse à Vapeur',
    parTime: 180,
    sections: [
      {
        id: 'arena',
        name: 'La Salle des Chaudières',
        kind: 'boss',
        ambience: 'boiler',
        puzzles: [{ id: 'p-pression', kind: 'timed', targets: ['jauge-l', 'jauge-r'], window: 8, rearmAfter: 8 }],
        rooms: [
          {
            id: 'B',
            label: 'Boss',
            spawn: { x: 200, y: 330 },
            elements: [
              {
                type: 'boss',
                x: 200,
                y: 170,
                boss: {
                  id: 'colossus',
                  name: 'Le Colosse à Vapeur',
                  hp: 7,
                  vulnerableWhen: 'p-pression',
                  rewardKnight: 'vapeur',
                  bouletId: 'kb4',
                  sweep: 90,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'jauge-l', x: 65, y: 290, variant: 'gauge' },
              { type: 'target', id: 'jauge-r', x: 335, y: 290, variant: 'gauge' },
              { type: 'steamVent', x: 40, y: 330, w: 60, h: 120, period: 3, on: 1 },
              { type: 'steamVent', x: 300, y: 330, w: 60, h: 120, period: 3, on: 1, phase: 1.5 },
              { type: 'vortex', x: 200, y: 430, out: -90, power: 1300 },
              { type: 'totem', x: 130, y: 380 },
              { type: 'totem', x: 270, y: 380 },
              { type: 'hint', x: 200, y: 485, text: 'Fais monter la pression', icon: 'steam' },
            ],
          },
        ],
      },
    ],
  };
}
