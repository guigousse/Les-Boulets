import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 1 : « La Gare Fumante ». Nouveauté : les jets de vapeur. Ils
 * sifflent (on les voit venir), puis soufflent et projettent le boulet.
 *   1  Le Quai          un jet mène à la cage
 *   2  La Salle des Pas Perdus   deux jets tour à tour, deux jauges
 *   3  La Locomotive    3 jauges en 15 s
 */
export function steam1(): LevelDef {
  return {
    id: 'steam-1',
    name: 'La Gare Fumante',
    parTime: 170,
    sections: [
      {
        id: 's1',
        name: 'Le Quai',
        kind: 'puzzle',
        ambience: 'station',
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'steamVent', x: 150, y: 280, w: 100, h: 150, period: 3.2, on: 1.1 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 120, hp: 2 },
              { type: 'bumper', x: 90, y: 330, r: 18 },
              { type: 'bumper', x: 310, y: 330, r: 18 },
              { type: 'coins', path: [200, 260, 200, 170], n: 3 },
              { type: 'coins', path: [340, 420, 340, 200], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Le jet te propulse', icon: 'steam' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Salle des Pas Perdus',
        kind: 'puzzle',
        ambience: 'station',
        checkpoint: true,
        puzzles: [{ id: 'p-jauges', kind: 'all', targets: ['g-1', 'g-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-jauges' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'steamVent', x: 60, y: 270, w: 70, h: 170, period: 3.2, on: 1.1 },
              { type: 'steamVent', x: 270, y: 270, w: 70, h: 170, period: 3.2, on: 1.1, phase: 1.6 },
              { type: 'target', id: 'g-1', x: 95, y: 150, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 305, y: 150, variant: 'gauge' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 200, hp: 2 },
              { type: 'bumper', x: 200, y: 330, r: 20 },
              { type: 'coins', path: [95, 260, 95, 200], n: 3 },
              { type: 'coins', path: [305, 260, 305, 200], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Les jets, tour à tour', icon: 'steam' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Locomotive',
        kind: 'sprint',
        ambience: 'boiler',
        checkpoint: true,
        puzzles: [{ id: 'p-loco', kind: 'timed', targets: ['g-1', 'g-2', 'g-3'], window: 15 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-loco' },
              { type: 'steamVent', x: 160, y: 230, w: 80, h: 210, period: 3, on: 1.1 },
              { type: 'target', id: 'g-1', x: 90, y: 220, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 310, y: 220, variant: 'gauge' },
              { type: 'target', id: 'g-3', x: 200, y: 140, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 310, y: 320, hp: 2 },
              { type: 'bumper', x: 90, y: 330, r: 18 },
              { type: 'jar', x: 60, y: 100, coins: 8 },
              { type: 'coins', path: [200, 420, 200, 300], n: 4 },
              { type: 'coins', path: [60, 420, 60, 380], n: 2 },
              { type: 'hint', x: 200, y: 440, text: '3 jauges en 15 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
