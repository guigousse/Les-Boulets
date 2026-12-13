import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 1 — Niveau 3 : « La Cascade d'Obsidienne ». Nouveautés : l'ascension
 * (salles empilées), les parois fissurées et la première lave (une paroi qui
 * brûle le boulet).
 *   1A–1B  La Montée       grimper ; une paroi fissurée cache une cage
 *   2      La Grotte       3 glyphes : 2 en couloir, 1 muré
 *   3A–3B  Le Sommet       grimper le long de la lave, puis 3 flammes en 20 s
 *                          (celle du milieu au fond d'un couloir de lave)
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
              { type: 'wall', points: [170, 20, 170, 160] },
              { type: 'wall', points: [230, 20, 230, 160] },
              { type: 'crackedWall', x1: 170, y1: 160, x2: 230, y2: 160, hp: 3 },
              { type: 'target', id: 'g-3', x: 200, y: 95, variant: 'glyph' },
              ...lane('g-1', 96, 140, 250, 64),
              ...lane('g-2', 304, 140, 250, 64),
              { type: 'cage', bouletId: 'b3', x: 200, y: 215, hp: 2 },
              { type: 'bumper', x: 200, y: 330, r: 18 },
              { type: 'coins', path: [100, 340, 150, 380], n: 3 },
              { type: 'coins', path: [250, 380, 300, 340], n: 3 },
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
        puzzles: [{ id: 'p-flammes', kind: 'timed', targets: ['fl-1', 'fl-2', 'fl-3'], window: 20 }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 330 },
            elements: [
              // La cascade : des blocs d'obsidienne en losange à contourner.
              { type: 'block', shape: 'square', x: 200, y: 215, w: 56, angle: 45 },
              { type: 'block', shape: 'square', x: 290, y: 130, w: 40, angle: 45 },
              { type: 'bumper', x: 130, y: 310, r: 22 },
              { type: 'bumper', x: 270, y: 310, r: 22 },
              { type: 'coins', path: [65, 420, 65, 150], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Monte encore, à gauche', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-flammes' },
              { type: 'target', id: 'fl-1', x: 100, y: 230, variant: 'flame' },
              // Première lave : le fond du couloir brûle, il faut y entrer bien droit.
              ...lane('fl-2', 200, 130, 250, 62, 'flame', { deadlyTop: 60 }),
              { type: 'target', id: 'fl-3', x: 300, y: 230, variant: 'flame' },
              { type: 'cage', bouletId: 'b4', x: 75, y: 130, hp: 3 },
              { type: 'jar', x: 330, y: 100, coins: 8 },
              { type: 'coins', path: [120, 340, 280, 340], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '3 flammes en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
