import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 5 (boss) : « Le Dragon d'Airain ».
 * Ses écailles de bronze ne craignent que le feu : seul un boulet en feu
 * l'entame. Il en fournit lui-même : son souffle, lancé à intervalles
 * réguliers vers le bas, met le feu au boulet qui le traverse. Les braseros
 * des côtés, une fois allumés, rallument le boulet. Chaque coup retire le
 * multiplicateur de combo ×2 : plus le combo est haut, plus il fond vite.
 * Vaincu, il libère le Chevalier Aimant.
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
        puzzles: [{ id: 'p-braseros', kind: 'all', targets: ['br-l', 'br-r'] }],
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
                  id: 'dragon',
                  name: 'Le Dragon d’Airain',
                  hp: 70,
                  vulnerableWhen: 'p-braseros',
                  phases: ['p-braseros', 'p-braseros', 'p-braseros'],
                  phaseHints: ['', 'Ses ailes ont soufflé les braseros : rallume-les !', 'Braseros éteints, et il crache plus vite !'],
                  rewardKnight: 'aimant',
                  bouletId: 'kb3',
                  sweep: 100,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'br-l', x: 60, y: 300, variant: 'brazier' },
              { type: 'target', id: 'br-r', x: 340, y: 300, variant: 'brazier' },
              // Tornade magique : elle relance le boulet droit sur le dragon.
              { type: 'vortex', x: 200, y: 430, out: -90, power: 1300 },
              { type: 'totem', x: 130, y: 380 },
              { type: 'totem', x: 270, y: 380 },
              { type: 'hint', x: 200, y: 480, text: 'Seul le feu l’entame', icon: 'fire' },
            ],
          },
        ],
      },
    ],
  };
}
