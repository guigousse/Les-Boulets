import type { LevelDef } from '../types';
import { laneWalls, mirrorLane } from '../patterns';

/**
 * Ère 3 — Niveau 4 : « Le Donjon ». Tous les ennemis, avec parois et miroirs.
 *   1      La Herse       nouveauté : le bouton lève la herse, le geôlier
 *                         sort ; renversé, il lâche la clé de la salle. Une
 *                         cage murée entre deux rangs de pointes
 *   2A–2B  L'Escalier     archer et chevalier ; l'archer caché derrière un
 *                         miroir, au fond d'un couloir de pointes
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
        puzzles: [{ id: 'p-herse', kind: 'all', targets: ['cle'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-herse' },
            spawn: { x: 200, y: 340 },
            elements: [
              ...laneWalls(200, 75, 170, 120, { deadly: true }),
              { type: 'crackedWall', x1: 140, y1: 170, x2: 260, y2: 170, hp: 3 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 122, hp: 2 },
              // Le bouton lève la herse ; le geôlier sort et rôde. Renversé,
              // il lâche la clé de la salle : il faut aller la ramasser.
              { type: 'gateButton', id: 'h-1', x: 325, y: 125 },
              { type: 'sideGate', id: 'h-1', side: 'left', y: 250 },
              { type: 'roamer', id: 'ge', x: 70, y: 205, w: 260, h: 140, hp: 5, gate: 'h-1', key: 'cle' },
              { type: 'bumper', x: 200, y: 380, r: 18 },
              { type: 'coins', path: [60, 420, 60, 320], n: 3 },
              { type: 'coins', path: [340, 420, 340, 220], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Lève la herse', icon: 'key' },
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
              { type: 'mirror', id: 'm-n', x: 76, y: 138, to: 'm-f' },
              ...mirrorLane('m-f', 'm-n', 290, 262, 365, 58, { deadlyTop: 32 }),
              { type: 'guard', id: 's-1', x: 185, y: 250, dx: 50, period: 4, hp: 3 },
              { type: 'cage', bouletId: 'b3', x: 330, y: 160, hp: 2 },
              { type: 'coins', path: [200, 420, 200, 320], n: 4 },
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
