import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 3 : « La Chambre des Scarabées ». Deux paires de miroirs,
 * parois fissurées et chrono.
 *   1  Les Jumeaux     un miroir pour entrer dans la niche, un pour sortir
 *   2  La Crypte       un ânkh muré ; un miroir y mène presque
 *   3  Le Sanctuaire   deux niches, deux ânkhs en 14 s
 */
export function egypt3(): LevelDef {
  return {
    id: 'egypt-3',
    name: 'La Chambre des Scarabées',
    parTime: 200,
    sections: [
      {
        id: 's1',
        name: 'Les Jumeaux',
        kind: 'puzzle',
        ambience: 'tomb',
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [160, 20, 160, 180] },
              { type: 'wall', points: [20, 150, 160, 190] },
              { type: 'cage', bouletId: 'b1', x: 55, y: 65, hp: 2 },
              { type: 'mirror', id: 'm-ni', x: 136, y: 166, to: 'm-entree' },
              { type: 'mirror', id: 'm-no', x: 115, y: 80, to: 'm-sortie' },
              { type: 'mirror', id: 'm-entree', x: 100, y: 330, to: 'm-ni' },
              { type: 'mirror', id: 'm-sortie', x: 300, y: 330, to: 'm-no' },
              { type: 'bumper', x: 200, y: 280, r: 20 },
              { type: 'coins', path: [200, 420, 200, 340], n: 3 },
              { type: 'coins', path: [335, 420, 335, 180], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Deux miroirs, deux voies', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Crypte',
        kind: 'puzzle',
        ambience: 'tomb',
        checkpoint: true,
        puzzles: [{ id: 'p-crypte', kind: 'all', targets: ['a-1', 'a-2', 'a-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-crypte' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [270, 20, 270, 160] },
              { type: 'crackedWall', x1: 270, y1: 160, x2: 380, y2: 160, hp: 3 },
              { type: 'target', id: 'a-3', x: 325, y: 90, variant: 'ankh' },
              { type: 'mirror', id: 'm-a', x: 110, y: 330, to: 'm-b' },
              { type: 'mirror', id: 'm-b', x: 250, y: 240, to: 'm-a' },
              { type: 'target', id: 'a-1', x: 100, y: 220, variant: 'ankh' },
              { type: 'target', id: 'a-2', x: 190, y: 140, variant: 'ankh' },
              { type: 'cage', bouletId: 'b2', x: 80, y: 110, hp: 2 },
              { type: 'bumper', x: 180, y: 280, r: 18 },
              { type: 'coins', path: [330, 420, 330, 240], n: 4 },
              { type: 'coins', path: [60, 420, 60, 280], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Un ânkh est muré', icon: 'target' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Sanctuaire',
        kind: 'sprint',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-niches', kind: 'timed', targets: ['a-l', 'a-r'], window: 14 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-niches' },
              { type: 'wall', points: [120, 20, 120, 150] },
              { type: 'wall', points: [20, 125, 120, 155] },
              { type: 'wall', points: [280, 20, 280, 150] },
              { type: 'wall', points: [280, 155, 380, 125] },
              { type: 'target', id: 'a-l', x: 52, y: 58, variant: 'ankh' },
              { type: 'mirror', id: 'm-ln', x: 96, y: 131, to: 'm-lf' },
              { type: 'target', id: 'a-r', x: 348, y: 58, variant: 'ankh' },
              { type: 'mirror', id: 'm-rn', x: 304, y: 131, to: 'm-rf' },
              { type: 'mirror', id: 'm-lf', x: 300, y: 330, to: 'm-ln' },
              { type: 'mirror', id: 'm-rf', x: 100, y: 330, to: 'm-rn' },
              { type: 'cage', bouletId: 'b3', x: 200, y: 250, hp: 3 },
              { type: 'jar', x: 200, y: 170, coins: 8 },
              { type: 'coins', path: [150, 380, 250, 380], n: 3 },
              { type: 'coins', path: [200, 420, 200, 330], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '2 ânkhs en 14 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
