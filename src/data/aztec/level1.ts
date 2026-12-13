import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 1 — Niveau 1 : « Le Temple des Lierres ». On apprend à viser :
 * les cibles sont au fond de couloirs, que seul un tir franc atteint.
 *   1  Le Parvis       un couloir à gauche ouvre la sortie
 *   2  La Cour         deux couloirs de soleils ; la cage au fond du troisième
 *   3  Le Sanctuaire   deux couloirs étroits, sur les bords
 */
export function level1(): LevelDef {
  return {
    id: 'aztec-1',
    name: 'Le Temple des Lierres',
    parTime: 180,
    sections: [
      {
        id: 's1',
        name: 'Le Parvis',
        kind: 'puzzle',
        ambience: 'dawn',
        puzzles: [{ id: 'p-parvis', kind: 'all', targets: ['sol-0'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-parvis' },
            spawn: { x: 200, y: 300 },
            elements: [
              ...lane('sol-0', 110, 95, 235, 64),
              { type: 'cage', bouletId: 'b1', x: 230, y: 150, hp: 2 },
              { type: 'bumper', x: 250, y: 290, r: 22 },
              { type: 'coins', path: [110, 330, 110, 270], n: 3 },
              { type: 'coins', path: [330, 420, 330, 240], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Garde le flipper, vise !', icon: 'up' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Cour des Soleils',
        kind: 'puzzle',
        ambience: 'dawn',
        checkpoint: true,
        puzzles: [{ id: 'p-soleils', kind: 'all', targets: ['sol-1', 'sol-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-soleils' },
            spawn: { x: 200, y: 320 },
            elements: [
              ...lane('sol-1', 125, 100, 235, 62),
              ...lane('sol-2', 292, 100, 235, 62),
              // Le couloir du milieu garde la cage : il faut y entrer deux fois.
              { type: 'wall', points: [174, 235, 174, 90] },
              { type: 'wall', points: [240, 235, 240, 90] },
              { type: 'wall', points: [174, 90, 207, 74, 240, 90] },
              { type: 'cage', bouletId: 'b2', x: 207, y: 128, hp: 2 },
              { type: 'coins', path: [65, 420, 65, 300], n: 4 },
              { type: 'coins', path: [207, 330, 207, 270], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '2 soleils au fond', icon: 'target' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Sanctuaire',
        kind: 'sprint',
        ambience: 'blaze',
        checkpoint: true,
        puzzles: [{ id: 'p-flammes', kind: 'all', targets: ['fl-1', 'fl-2'] }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-flammes' },
              ...lane('fl-1', 95, 110, 250, 60, 'flame'),
              ...lane('fl-2', 280, 110, 250, 60, 'flame'),
              { type: 'cage', bouletId: 'b3', x: 200, y: 235, hp: 2 },
              { type: 'jar', x: 200, y: 150, coins: 8 },
              { type: 'coins', path: [150, 330, 250, 330], n: 4 },
              { type: 'coins', path: [95, 320, 95, 290], n: 2 },
              { type: 'coins', path: [280, 320, 280, 290], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Allume les 2 flammes', icon: 'target' },
            ],
          },
        ],
      },
    ],
  };
}
