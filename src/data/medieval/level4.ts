import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 4 : « Le Donjon ». Tous les ennemis, avec parois et miroirs.
 *   1      La Herse       deux soldats ; une cage murée
 *   2A–2B  L'Escalier     archer et chevalier ; l'archer caché derrière un miroir
 *   3      La Salle d'Armes   toute la garnison
 */
export function medieval4(): LevelDef {
  return {
    id: 'medieval-4',
    name: 'Le Donjon',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'La Herse',
        kind: 'enemies',
        ambience: 'dungeon',
        puzzles: [{ id: 'p-herse', kind: 'all', targets: ['s-1', 's-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-herse' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wall', points: [140, 75, 260, 75] },
              { type: 'wall', points: [140, 75, 140, 170] },
              { type: 'wall', points: [260, 75, 260, 170] },
              { type: 'crackedWall', x1: 140, y1: 170, x2: 260, y2: 170, hp: 3 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 122, hp: 2 },
              { type: 'guard', id: 's-1', x: 110, y: 240, dx: 40, period: 4, hp: 3 },
              { type: 'guard', id: 's-2', x: 290, y: 240, dx: 40, period: 4.5, hp: 3 },
              { type: 'bumper', x: 200, y: 330, r: 20 },
              { type: 'coins', path: [60, 420, 60, 300], n: 3 },
              { type: 'coins', path: [340, 420, 340, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Renverse les 2 soldats', icon: 'guard' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'L’Escalier',
        kind: 'ascent',
        ambience: 'dungeon',
        checkpoint: true,
        puzzles: [{ id: 'p-cache', kind: 'all', targets: ['a-2'] }],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'crossbow', id: 'a-1', x: 300, y: 150, period: 4, hp: 3 },
              { type: 'swordsman', id: 'k-1', x: 190, y: 280, dx: 60, hp: 4 },
              { type: 'cage', bouletId: 'b2', x: 100, y: 140, hp: 2 },
              { type: 'coins', path: [65, 420, 65, 200], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Monte à gauche', icon: 'climb' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'right', requires: 'p-cache' },
            elements: [
              { type: 'wall', points: [140, 20, 140, 170] },
              { type: 'wall', points: [20, 140, 140, 175] },
              { type: 'crossbow', id: 'a-2', x: 70, y: 72, period: 4, hp: 3 },
              { type: 'mirror', id: 'm-n', x: 116, y: 151, to: 'm-f' },
              { type: 'mirror', id: 'm-f', x: 290, y: 330, to: 'm-n' },
              { type: 'guard', id: 's-1', x: 210, y: 250, dx: 60, period: 4, hp: 3 },
              { type: 'cage', bouletId: 'b3', x: 300, y: 180, hp: 2 },
              { type: 'coins', path: [335, 420, 335, 260], n: 4 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Salle d’Armes',
        kind: 'enemies',
        ambience: 'dungeon',
        checkpoint: true,
        puzzles: [{ id: 'p-garnison', kind: 'all', targets: ['k-1', 'k-2', 'a-1', 's-1'] }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-garnison' },
              { type: 'swordsman', id: 'k-1', x: 120, y: 200, dx: 40, hp: 4 },
              { type: 'swordsman', id: 'k-2', x: 280, y: 200, dx: 40, hp: 4 },
              { type: 'crossbow', id: 'a-1', x: 200, y: 135, period: 4, hp: 3 },
              { type: 'guard', id: 's-1', x: 200, y: 300, dx: 90, period: 5, hp: 3 },
              { type: 'cage', bouletId: 'b4', x: 60, y: 320, hp: 3 },
              { type: 'bumper', x: 150, y: 400, r: 14 },
              { type: 'bumper', x: 250, y: 400, r: 14 },
              { type: 'jar', x: 340, y: 320, coins: 8 },
              { type: 'coins', path: [150, 250, 250, 250], n: 3 },
              { type: 'coins', path: [340, 420, 340, 380], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Toute la garnison', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
