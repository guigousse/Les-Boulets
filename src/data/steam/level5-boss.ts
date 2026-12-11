import type { LevelDef } from '../types';
import { loop } from '../ramps';

/**
 * Ère 4 — Niveau 5 (boss) : « Le Colosse à Vapeur ». Ses jauges et sa rampe
 * ouvrent sa garde ; deux jets aident à atteindre les jauges.
 *   Phase 1 : les deux jauges.
 *   Phase 2 : la rampe et la jauge gauche, en 12 s.
 *   Phase 3 : jauge droite, rampe, jauge gauche, dans l'ordre.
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
          { id: 'p-2', kind: 'timed', targets: ['r-c', 'jauge-l'], window: 12, rearmAfter: 8 },
          { id: 'p-3', kind: 'sequence', targets: ['jauge-r', 'r-c', 'jauge-l'], rearmAfter: 8 },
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
                  phaseHints: ['', 'La rampe, puis la jauge gauche', 'Droite, rampe, gauche !'],
                  rewardKnight: 'vapeur',
                  bouletId: 'kb4',
                  sweep: 90,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'jauge-l', x: 65, y: 290, variant: 'gauge' },
              { type: 'target', id: 'jauge-r', x: 335, y: 290, variant: 'gauge' },
              { type: 'steamVent', x: 35, y: 330, w: 60, h: 110, period: 3, on: 1 },
              { type: 'steamVent', x: 305, y: 330, w: 60, h: 110, period: 3, on: 1, phase: 1.5 },
              loop(130, 360, 'right', { id: 'r-c', top: 265, exitX: 270 }),
              { type: 'jar', x: 200, y: 330, coins: 8 },
              { type: 'coins', path: [65, 250, 65, 220], n: 2 },
              { type: 'coins', path: [335, 250, 335, 220], n: 2 },
              { type: 'coins', path: [150, 410, 250, 410], n: 4 },
              { type: 'coins', path: [40, 140, 70, 110], n: 2 },
              { type: 'coins', path: [360, 140, 330, 110], n: 2 },
              { type: 'coins', path: [180, 380, 220, 380], n: 2 },
              { type: 'coins', path: [100, 340, 100, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Jauges et rampe', icon: 'steam' },
            ],
          },
        ],
      },
    ],
  };
}
