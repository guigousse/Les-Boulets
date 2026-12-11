import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 5 (boss) : « Le Dragon d'Airain ». Renverser sa garde
 * l'ouvre aux coups (le feu de son souffle aussi). Ses gardes se relèvent.
 *   Phase 1 : deux soldats en 14 s.
 *   Phase 2 : les soldats et l'arbalétrier.
 *   Phase 3 : le chevalier et l'arbalétrier.
 * Vaincu, il libère le Chevalier Aimant.
 */
export function medieval5Boss(): LevelDef {
  return {
    id: 'medieval-5',
    name: 'Le Dragon d’Airain',
    parTime: 190,
    sections: [
      {
        id: 'arena',
        name: 'L’Antre du Dragon',
        kind: 'boss',
        ambience: 'lair',
        puzzles: [
          { id: 'p-1', kind: 'timed', targets: ['s-l', 's-r'], window: 14, rearmAfter: 8 },
          { id: 'p-2', kind: 'timed', targets: ['s-l', 's-r', 'arb'], window: 16, rearmAfter: 8 },
          { id: 'p-3', kind: 'timed', targets: ['k', 'arb'], window: 14, rearmAfter: 8 },
        ],
        rooms: [
          {
            id: 'B',
            label: 'Boss',
            spawn: { x: 200, y: 340 },
            elements: [
              {
                type: 'boss',
                x: 200,
                y: 165,
                boss: {
                  id: 'dragon',
                  name: 'Le Dragon d’Airain',
                  hp: 70,
                  vulnerableWhen: 'p-1',
                  phases: ['p-1', 'p-2', 'p-3'],
                  phaseHints: ['', 'Son arbalétrier entre en jeu', 'Son champion descend dans l’arène'],
                  rewardKnight: 'aimant',
                  bouletId: 'kb3',
                  sweep: 100,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'guard', id: 's-l', x: 110, y: 330, dx: 40, period: 4, hp: 3, respawn: 9 },
              { type: 'guard', id: 's-r', x: 290, y: 330, dx: 40, period: 4.5, hp: 3, respawn: 9 },
              { type: 'crossbow', id: 'arb', x: 335, y: 230, period: 4.5, hp: 3, respawn: 9 },
              { type: 'swordsman', id: 'k', x: 200, y: 400, dx: 60, hp: 4, respawn: 9 },
              { type: 'jar', x: 60, y: 120, coins: 8 },
              { type: 'coins', path: [60, 430, 60, 230], n: 5 },
              { type: 'coins', path: [340, 430, 340, 300], n: 3 },
              { type: 'coins', path: [150, 270, 250, 270], n: 5 },
              { type: 'coins', path: [300, 100, 340, 140], n: 2 },
              { type: 'coins', path: [170, 360, 230, 360], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Renverse sa garde', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
