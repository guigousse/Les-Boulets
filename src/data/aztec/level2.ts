import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 1 — Niveau 2 : « Les Jardins Suspendus ». Nouveautés : le canal (un
 * courant d'eau qui porte le boulet, inversé par une vanne), le chrono et les
 * couloirs de tir (larges) : une cible au fond d'un couloir se vise.
 *   1  Le Canal        2 glyphes à l'abri sous les bouts du canal : seul le
 *                      courant y dépose le boulet ; la vanne l'inverse
 *   2  La Terrasse     3 flammes en 16 s, dont une en couloir
 *   3  Le Belvédère    4 cristaux en 20 s, deux en couloir
 */
export function level2(): LevelDef {
  return {
    id: 'aztec-2',
    name: 'Les Jardins Suspendus',
    parTime: 170,
    sections: [
      {
        id: 's1',
        name: 'Le Canal',
        kind: 'puzzle',
        ambience: 'jungle',
        puzzles: [{ id: 'p-canal', kind: 'all', targets: ['g-l', 'g-r'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-canal' },
            spawn: { x: 200, y: 330 },
            elements: [
              // Le canal suspendu : il porte le boulet d'un bout à l'autre ;
              // la vanne inverse son cours.
              { type: 'current', x: 30, y: 95, w: 340, h: 50, dir: 'left', altDir: 'right', sluice: 'v-1' },
              { type: 'sluice', id: 'v-1', x: 200, y: 265 },
              // Sous chaque bout du canal, un glyphe sur une corniche qui
              // l'abrite des tirs directs : seul le canal y dépose le boulet.
              { type: 'target', id: 'g-l', x: 55, y: 205, variant: 'glyph' },
              { type: 'wall', points: [22, 232, 112, 262] },
              { type: 'target', id: 'g-r', x: 345, y: 205, variant: 'glyph' },
              { type: 'wall', points: [378, 232, 288, 262] },
              { type: 'cage', bouletId: 'b1', x: 200, y: 55, hp: 2 },
              { type: 'bumper', x: 125, y: 345, r: 18 },
              { type: 'bumper', x: 275, y: 345, r: 18 },
              { type: 'coins', path: [90, 120, 310, 120], n: 5 },
              { type: 'coins', path: [200, 420, 200, 320], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'La vanne inverse l’eau', icon: 'sluice' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Terrasse',
        kind: 'sprint',
        ambience: 'jungle',
        checkpoint: true,
        puzzles: [{ id: 'p-flammes', kind: 'timed', targets: ['fl-1', 'fl-2', 'fl-3'], window: 16 }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-flammes' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'target', id: 'fl-1', x: 110, y: 250, variant: 'flame' },
              ...lane('fl-2', 200, 105, 230, 64, 'flame'),
              { type: 'target', id: 'fl-3', x: 300, y: 250, variant: 'flame' },
              { type: 'bumper', x: 150, y: 350, r: 18 },
              { type: 'bumper', x: 250, y: 350, r: 18 },
              { type: 'cage', bouletId: 'b2', x: 330, y: 110, hp: 2 },
              { type: 'jar', x: 70, y: 110, coins: 8 },
              { type: 'coins', path: [200, 320, 200, 280], n: 2 },
              { type: 'coins', path: [60, 420, 60, 220], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '3 flammes en 16 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Belvédère',
        kind: 'sprint',
        ambience: 'blaze',
        checkpoint: true,
        puzzles: [{ id: 'p-cristaux', kind: 'timed', targets: ['cr-1', 'cr-2', 'cr-3', 'cr-4'], window: 20 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 75, requires: 'p-cristaux' },
              ...lane('cr-1', 104, 115, 245, 62, 'crystal'),
              { type: 'target', id: 'cr-2', x: 160, y: 290, variant: 'crystal' },
              { type: 'target', id: 'cr-3', x: 240, y: 290, variant: 'crystal' },
              ...lane('cr-4', 296, 115, 245, 62, 'crystal'),
              { type: 'cage', bouletId: 'b3', x: 200, y: 175, hp: 3 },
              { type: 'bumper', x: 200, y: 360, r: 18 },
              { type: 'coins', path: [150, 230, 200, 250, 250, 230], n: 5 },
              { type: 'coins', path: [340, 430, 340, 330], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '4 cristaux en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
