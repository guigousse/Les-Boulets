import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 5 (boss) : « Le Colosse à Vapeur ». Ses jauges et son
 * automate gardien ouvrent sa garde ; deux tuyaux aspirants rapprochent le
 * boulet des jauges.
 *   Phase 1 : les deux jauges.
 *   Phase 2 : l'automate et la jauge gauche, en 14 s.
 *   Phase 3 : jauge droite, automate, jauge gauche, dans l'ordre.
 * Vaincu, il libère le Chevalier Vapeur.
 */
export function steam5Boss(): LevelDef {
  return {
    id: 'steam-5',
    name: 'Le Colosse à Vapeur',
    parTime: 190,
    sections: [
      {
        id: 'arena',
        name: 'La Salle des Chaudières',
        kind: 'boss',
        ambience: 'boiler',
        puzzles: [
          { id: 'p-1', kind: 'timed', targets: ['jauge-l', 'jauge-r'], window: 18, rearmAfter: 8 },
          { id: 'p-2', kind: 'timed', targets: ['a-c', 'jauge-l'], window: 14, rearmAfter: 8 },
          { id: 'p-3', kind: 'sequence', targets: ['jauge-r', 'a-c', 'jauge-l'], rearmAfter: 8 },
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
                  id: 'colossus',
                  name: 'Le Colosse à Vapeur',
                  hp: 7,
                  vulnerableWhen: 'p-1',
                  phases: ['p-1', 'p-2', 'p-3'],
                  phaseHints: ['', 'L’automate puis la jauge gauche', 'Droite, automate, gauche !'],
                  rewardKnight: 'vapeur',
                  bouletId: 'kb4',
                  sweep: 90,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'jauge-l', x: 65, y: 290, variant: 'gauge' },
              { type: 'target', id: 'jauge-r', x: 335, y: 290, variant: 'gauge' },
              { type: 'wallPipe', id: 'asp-l', side: 'left', y: 330, mode: 'suck', period: 3.6, on: 1.3, reach: 140 },
              { type: 'wallPipe', id: 'asp-r', side: 'right', y: 330, mode: 'suck', period: 3.6, on: 1.3, phase: 1.8, reach: 140 },
              { type: 'automaton', id: 'a-c', x: 200, y: 360, dx: 70, period: 3.4, hp: 4, respawn: 6 },
              { type: 'jar', x: 120, y: 400, coins: 8 },
              { type: 'coins', path: [65, 250, 65, 220], n: 2 },
              { type: 'coins', path: [335, 250, 335, 220], n: 2 },
              { type: 'coins', path: [150, 420, 250, 420], n: 4 },
              { type: 'coins', path: [40, 140, 70, 110], n: 2 },
              { type: 'coins', path: [360, 140, 330, 110], n: 2 },
              { type: 'coins', path: [280, 400, 300, 380], n: 2 },
              { type: 'coins', path: [100, 340, 100, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Jauges et automate', icon: 'steam' },
            ],
          },
        ],
      },
    ],
  };
}
