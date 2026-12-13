import type { LevelDef } from '../types';

/**
 * Ère 1 — Niveau 1 : « Le Temple des Lierres ». Les bases, une à une :
 *   1  Le Parvis       flippers et bumpers ; briser une cage ; viser la sortie
 *   2  La Cour         les cibles : 3 soleils ouvrent la sortie
 *   3  Le Sanctuaire   2 flammes ouvrent le portail
 */
export function level1(): LevelDef {
  return {
    id: 'aztec-1',
    name: 'Le Temple des Lierres',
    parTime: 150,
    sections: [
      {
        id: 's1',
        name: 'Le Parvis',
        kind: 'puzzle',
        ambience: 'dawn',
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right' },
            spawn: { x: 200, y: 300 },
            elements: [
              { type: 'cage', bouletId: 'b1', x: 200, y: 160, hp: 2 },
              { type: 'bumper', x: 130, y: 300, r: 24 },
              { type: 'bumper', x: 270, y: 300, r: 24 },
              { type: 'coins', path: [90, 420, 110, 250, 200, 100, 290, 250, 310, 420], n: 7 },
              { type: 'hint', x: 200, y: 440, text: 'Libère le boulet', icon: 'cage' },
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
        puzzles: [{ id: 'p-soleils', kind: 'all', targets: ['sol-1', 'sol-2', 'sol-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-soleils' },
            spawn: { x: 200, y: 320 },
            elements: [
              { type: 'target', id: 'sol-1', x: 110, y: 220, variant: 'glyph' },
              { type: 'target', id: 'sol-2', x: 200, y: 140, variant: 'glyph' },
              { type: 'target', id: 'sol-3', x: 290, y: 220, variant: 'glyph' },
              { type: 'bumper', x: 200, y: 280, r: 20 },
              { type: 'cage', bouletId: 'b2', x: 320, y: 100, hp: 2 },
              { type: 'coins', path: [65, 420, 65, 300, 80, 160], n: 5 },
              { type: 'coins', path: [335, 420, 335, 200], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Allume les 3 soleils', icon: 'target' },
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
              { type: 'portal', x: 200, y: 85, requires: 'p-flammes' },
              { type: 'target', id: 'fl-1', x: 100, y: 240, variant: 'flame' },
              { type: 'target', id: 'fl-2', x: 300, y: 240, variant: 'flame' },
              { type: 'cage', bouletId: 'b3', x: 200, y: 235, hp: 2 },
              { type: 'bumper', x: 145, y: 360, r: 18 },
              { type: 'bumper', x: 255, y: 360, r: 18 },
              { type: 'jar', x: 60, y: 110, coins: 8 },
              { type: 'coins', path: [95, 170, 150, 150, 250, 150, 305, 170], n: 6 },
              { type: 'hint', x: 200, y: 440, text: 'Allume les 2 flammes', icon: 'target' },
            ],
          },
        ],
      },
    ],
  };
}
