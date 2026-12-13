import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 2 — Niveau 2 : « Les Greniers du Nil ». Les miroirs relient les étages.
 *   1A–1B  La Montée          un miroir fait monter dans la salle du dessus
 *   2      Le Silo            un ânkh dans une niche à miroir, un au fond
 *                             d'un couloir de braises
 *   3A–3B  Le Grand Grenier   grimper, puis 3 ânkhs en 18 s (deux en couloir)
 */
export function egypt2(): LevelDef {
  return {
    id: 'egypt-2',
    name: 'Les Greniers du Nil',
    parTime: 200,
    sections: [
      {
        id: 's1',
        name: 'La Montée',
        kind: 'ascent',
        ambience: 'nile',
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'mirror', id: 'm-bas', x: 130, y: 330, to: 'm-haut' },
              { type: 'bumper', x: 270, y: 300, r: 22 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 180, hp: 2 },
              { type: 'coins', path: [335, 420, 335, 160], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Le miroir mène plus haut', icon: 'climb' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left' },
            elements: [
              { type: 'mirror', id: 'm-haut', x: 250, y: 380, to: 'm-bas' },
              { type: 'cage', bouletId: 'b2', x: 300, y: 110, hp: 2 },
              { type: 'bumper', x: 150, y: 280, r: 22 },
              { type: 'coins', path: [70, 420, 70, 160], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Le Silo',
        kind: 'puzzle',
        ambience: 'tomb',
        checkpoint: true,
        puzzles: [{ id: 'p-silo', kind: 'all', targets: ['a-1', 'a-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'right', requires: 'p-silo' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [140, 20, 140, 170] },
              { type: 'wall', points: [20, 140, 140, 175] },
              { type: 'target', id: 'a-2', x: 60, y: 68, variant: 'ankh' },
              { type: 'mirror', id: 'm-n', x: 116, y: 151, to: 'm-f' },
              { type: 'mirror', id: 'm-f', x: 200, y: 300, to: 'm-n' },
              ...lane('a-1', 292, 262, 370, 60, 'ankh', { deadlyTop: 40 }),
              { type: 'cage', bouletId: 'b3', x: 120, y: 250, hp: 2 },
              { type: 'bumper', x: 215, y: 180, r: 18 },
              { type: 'coins', path: [362, 430, 362, 240], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'L’ânkh de la niche', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Grand Grenier',
        kind: 'ascent',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-final', kind: 'timed', targets: ['a-4', 'a-5', 'a-6'], window: 18 }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'bumper', x: 130, y: 300, r: 22 },
              { type: 'bumper', x: 270, y: 300, r: 22 },
              { type: 'bumper', x: 200, y: 200, r: 22 },
              { type: 'coins', path: [65, 420, 65, 150], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Monte à gauche', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-final' },
              { type: 'wall', points: [270, 20, 270, 160] },
              { type: 'wall', points: [270, 165, 380, 130] },
              { type: 'target', id: 'a-6', x: 332, y: 55, variant: 'ankh' },
              { type: 'mirror', id: 'm-n3', x: 294, y: 141, to: 'm-f3' },
              { type: 'mirror', id: 'm-f3', x: 200, y: 390, to: 'm-n3' },
              ...lane('a-4', 100, 170, 285, 60, 'ankh', { deadlyTop: 44 }),
              ...lane('a-5', 300, 225, 330, 60, 'ankh', { deadlyTop: 44 }),
              { type: 'cage', bouletId: 'b4', x: 200, y: 280, hp: 3 },
              { type: 'jar', x: 60, y: 100, coins: 8 },
              { type: 'coins', path: [160, 330, 240, 330], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '3 ânkhs en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
