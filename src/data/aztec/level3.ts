import type { LevelDef } from '../types';

/**
 * Ère 1 — Niveau 3 : « La Cascade d'Obsidienne ». Nouveautés : l'ascension
 * (salles empilées) et les parois fissurées.
 *   1A–1B  La Montée       grimper ; une paroi fissurée cache une cage
 *   2      La Grotte       3 glyphes, dont un derrière une paroi
 *   3A–3B  Le Sommet       grimper, puis 3 flammes en 15 s
 */
export function level3(): LevelDef {
  return {
    id: 'aztec-3',
    name: 'La Cascade d’Obsidienne',
    parTime: 220,
    sections: [
      {
        id: 's1',
        name: 'La Montée',
        kind: 'ascent',
        ambience: 'lagoon',
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'cage', bouletId: 'b1', x: 200, y: 180, hp: 2 },
              { type: 'bumper', x: 135, y: 290, r: 22 },
              { type: 'bumper', x: 265, y: 290, r: 22 },
              { type: 'coins', path: [335, 420, 335, 150], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Grimpe : file à droite', icon: 'climb' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left' },
            elements: [
              { type: 'wall', points: [280, 190, 380, 170] },
              { type: 'crackedWall', x1: 280, y1: 20, x2: 280, y2: 190, hp: 2 },
              { type: 'cage', bouletId: 'b2', x: 332, y: 110, hp: 2 },
              { type: 'bumper', x: 150, y: 290, r: 22 },
              { type: 'bumper', x: 225, y: 370, r: 18 },
              { type: 'coins', path: [70, 420, 70, 150], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Brise la paroi fissurée', icon: 'cage' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Grotte',
        kind: 'puzzle',
        ambience: 'obsidian',
        checkpoint: true,
        puzzles: [{ id: 'p-glyphes', kind: 'all', targets: ['g-1', 'g-2', 'g-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'right', requires: 'p-glyphes' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [150, 20, 150, 160] },
              { type: 'wall', points: [250, 20, 250, 160] },
              { type: 'crackedWall', x1: 150, y1: 160, x2: 250, y2: 160, hp: 3 },
              { type: 'target', id: 'g-3', x: 200, y: 95, variant: 'glyph' },
              { type: 'target', id: 'g-1', x: 95, y: 230, variant: 'glyph' },
              { type: 'target', id: 'g-2', x: 305, y: 230, variant: 'glyph' },
              { type: 'cage', bouletId: 'b3', x: 75, y: 110, hp: 2 },
              { type: 'bumper', x: 200, y: 290, r: 20 },
              { type: 'coins', path: [100, 340, 200, 380, 300, 340], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Un glyphe est muré', icon: 'target' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Sommet',
        kind: 'ascent',
        ambience: 'blaze',
        checkpoint: true,
        puzzles: [{ id: 'p-flammes', kind: 'timed', targets: ['fl-1', 'fl-2', 'fl-3'], window: 15 }],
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
              { type: 'hint', x: 200, y: 440, text: 'Monte encore, à gauche', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-flammes' },
              { type: 'target', id: 'fl-1', x: 100, y: 220, variant: 'flame' },
              { type: 'target', id: 'fl-2', x: 200, y: 165, variant: 'flame' },
              { type: 'target', id: 'fl-3', x: 300, y: 220, variant: 'flame' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 285, hp: 3 },
              { type: 'jar', x: 330, y: 100, coins: 8 },
              { type: 'coins', path: [120, 340, 280, 340], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '3 flammes en 15 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
