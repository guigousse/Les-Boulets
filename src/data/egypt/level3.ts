import type { LevelDef } from '../types';
import { lane, mirrorLane } from '../patterns';

/**
 * Ère 2 — Niveau 3 : « La Chambre des Scarabées ». Deux paires de miroirs,
 * parois fissurées et chrono.
 *   1  Les Jumeaux     un miroir (au fond d'un couloir) pour entrer dans la
 *                      niche, un pour sortir
 *   2  La Crypte       un ânkh muré, un au fond d'un couloir de braises
 *   3  Le Sanctuaire   deux niches, deux ânkhs en 16 s : les miroirs qui y
 *                      mènent sont au fond de couloirs de braises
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
              ...mirrorLane('m-entree', 'm-ni', 100, 250, 360, 60),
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
              { type: 'mirror', id: 'm-a', x: 200, y: 400, to: 'm-b' },
              { type: 'mirror', id: 'm-b', x: 250, y: 240, to: 'm-a' },
              ...lane('a-1', 100, 255, 360, 60, 'ankh', { deadlyTop: 44 }),
              { type: 'target', id: 'a-2', x: 190, y: 140, variant: 'ankh' },
              { type: 'cage', bouletId: 'b2', x: 80, y: 110, hp: 2 },
              { type: 'bumper', x: 180, y: 280, r: 18 },
              { type: 'coins', path: [330, 420, 330, 240], n: 4 },
              { type: 'coins', path: [40, 430, 40, 300], n: 4 },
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
        puzzles: [{ id: 'p-niches', kind: 'timed', targets: ['a-l', 'a-r'], window: 16 }],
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
              { type: 'mirror', id: 'm-ln', x: 62, y: 118, to: 'm-lf' },
              { type: 'target', id: 'a-r', x: 348, y: 58, variant: 'ankh' },
              { type: 'mirror', id: 'm-rn', x: 338, y: 118, to: 'm-rf' },
              ...mirrorLane('m-lf', 'm-ln', 300, 262, 370, 60, { deadlyTop: 44 }),
              ...mirrorLane('m-rf', 'm-rn', 116, 262, 370, 60, { deadlyTop: 44 }),
              { type: 'cage', bouletId: 'b3', x: 200, y: 250, hp: 3 },
              { type: 'jar', x: 200, y: 170, coins: 8 },
              { type: 'coins', path: [150, 380, 250, 380], n: 3 },
              { type: 'coins', path: [200, 420, 200, 330], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '2 ânkhs en 16 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
