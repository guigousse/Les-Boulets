import type { LevelDef } from '../types';
import { lane, mirrorLane } from '../patterns';

/**
 * Ère 2 — Niveau 4 : « L'Obélisque Brisé ». Les miroirs maîtrisés.
 *   1         La Chapelle    une alcôve close : seul un miroir y mène ;
 *                            2 ânkhs en 12 s, un au fond des braises
 *   2A–2C     L'Obélisque    un miroir saute un étage ; 2 ânkhs en couloir
 *   3         Le Pyramidion  4 ânkhs en 18 s : un en couloir, un en niche
 *                            (son miroir au fond d'un couloir de braises)
 */
export function egypt4(): LevelDef {
  return {
    id: 'egypt-4',
    name: 'L’Obélisque Brisé',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'La Chapelle',
        kind: 'sprint',
        ambience: 'desert',
        puzzles: [{ id: 'p-chapelle', kind: 'timed', targets: ['a-1', 'a-2'], window: 12 }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'left', requires: 'p-chapelle' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [140, 70, 260, 70] },
              { type: 'wall', points: [140, 70, 140, 192] },
              { type: 'wall', points: [260, 70, 260, 192] },
              { type: 'wall', points: [140, 192, 200, 215] },
              { type: 'wall', points: [200, 215, 260, 192] },
              { type: 'cage', bouletId: 'b1', x: 200, y: 112, hp: 2 },
              { type: 'mirror', id: 'm-al', x: 200, y: 182, to: 'm-f' },
              { type: 'mirror', id: 'm-f', x: 130, y: 310, to: 'm-al' },
              { type: 'target', id: 'a-1', x: 80, y: 260, variant: 'ankh' },
              ...lane('a-2', 300, 240, 345, 60, 'ankh', { deadlyTop: 44 }),
              { type: 'bumper', x: 250, y: 395, r: 18 },
              { type: 'coins', path: [60, 420, 60, 320], n: 3 },
              { type: 'coins', path: [200, 420, 200, 280], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '2 ânkhs en 12 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'L’Obélisque',
        kind: 'ascent',
        ambience: 'nile',
        checkpoint: true,
        puzzles: [{ id: 'p-2b', kind: 'all', targets: ['a-5', 'a-6'] }],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'mirror', id: 'm-exp', x: 120, y: 330, to: 'm-arr' },
              { type: 'bumper', x: 260, y: 280, r: 22 },
              { type: 'cage', bouletId: 'b2', x: 200, y: 160, hp: 2 },
              { type: 'coins', path: [335, 420, 335, 180], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Un miroir, deux étages', icon: 'climb' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'left', requires: 'p-2b' },
            elements: [
              ...lane('a-5', 112, 130, 245, 60, 'ankh', { deadlyTop: 44 }),
              ...lane('a-6', 298, 130, 245, 60, 'ankh', { deadlyTop: 44 }),
              { type: 'bumper', x: 200, y: 285, r: 22 },
              { type: 'coins', path: [80, 330, 200, 300, 320, 330], n: 5 },
            ],
          },
          {
            id: '2C',
            label: '2C',
            exit: { side: 'right' },
            elements: [
              { type: 'mirror', id: 'm-arr', x: 200, y: 390, to: 'm-exp' },
              { type: 'wall', points: [110, 20, 110, 200] },
              { type: 'crackedWall', x1: 20, y1: 200, x2: 110, y2: 200, hp: 2 },
              { type: 'cage', bouletId: 'b3', x: 62, y: 115, hp: 2 },
              { type: 'bumper', x: 280, y: 290, r: 20 },
              { type: 'coins', path: [330, 420, 330, 180], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Pyramidion',
        kind: 'sprint',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-final', kind: 'timed', targets: ['a-7', 'a-8', 'a-9', 'a-10'], window: 18 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-final' },
              { type: 'wall', points: [270, 20, 270, 150] },
              { type: 'wall', points: [270, 165, 380, 130] },
              { type: 'target', id: 'a-10', x: 335, y: 58, variant: 'ankh' },
              { type: 'mirror', id: 'm-n', x: 332, y: 126, to: 'm-f3' },
              ...mirrorLane('m-f3', 'm-n', 272, 262, 365, 60, { deadlyTop: 44 }),
              ...lane('a-7', 100, 185, 295, 60, 'ankh', { deadlyTop: 44 }),
              { type: 'target', id: 'a-8', x: 192, y: 150, variant: 'ankh' },
              { type: 'target', id: 'a-9', x: 330, y: 230, variant: 'ankh' },
              { type: 'cage', bouletId: 'b4', x: 175, y: 300, hp: 3 },
              { type: 'jar', x: 60, y: 110, coins: 8 },
              { type: 'coins', path: [150, 400, 250, 400], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '4 ânkhs en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
