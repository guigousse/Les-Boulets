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
        puzzles: [
          { id: 'p-meca', kind: 'timed', targets: ['meca-l', 'meca-r'], window: 10, rearmAfter: 8 },
          { id: 'p-pression', kind: 'timed', targets: ['jauge-l', 'jauge-r'], window: 8, rearmAfter: 8 },
          { id: 'p-pression-3', kind: 'timed', targets: ['meca-l', 'meca-r', 'jauge-l', 'jauge-r'], window: 12, rearmAfter: 8 },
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
                y: 170,
                boss: {
                  id: 'colossus',
                  name: 'Le Colosse à Vapeur',
                  hp: 7,
                  vulnerableWhen: 'p-meca',
                  phases: ['p-meca', 'p-pression', 'p-pression-3'],
                  phaseHints: ['', 'Fais monter la pression des deux jauges', 'Mécaniciens et jauges, tout ensemble !'],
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
              // Ses mécaniciens : renversés, ils se relèvent au bout de 9 s.
              { type: 'guard', id: 'meca-l', x: 140, y: 370, dx: 30, period: 3, hp: 3, respawn: 9 },
              { type: 'guard', id: 'meca-r', x: 260, y: 370, dx: 30, period: 3, hp: 3, respawn: 9 },
              { type: 'hint', x: 200, y: 485, text: 'Renverse ses deux mécaniciens', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
