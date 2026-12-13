import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 1 — Niveau 4 : « Le Marché des Plumes ». Nouveauté : le levier
 * à plume et sa planche à bascule. Toutes les bases ensemble, et les couloirs de lave : le fond brûle, il faut y entrer bien droit.
 *   1         L'Étal          2 glyphes en 12 s (un en couloir de lave)
 *   2A–2C     Les Galeries    paroi à briser ; un cristal sur un étal que le
 *                             levier à plume ouvre, l'autre en couloir ; niche
 *   3         La Pyramide     4 flammes en 22 s, deux au fond de la lave
 */
export function level4(): LevelDef {
  return {
    id: 'aztec-4',
    name: 'Le Marché des Plumes',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'L’Étal',
        kind: 'sprint',
        ambience: 'market',
        puzzles: [{ id: 'p-etal', kind: 'timed', targets: ['g-l', 'g-r'], window: 12 }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'left' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [165, 20, 165, 210] },
              { type: 'wall', points: [235, 20, 235, 210] },
              { type: 'door', puzzle: 'p-etal', x1: 165, y1: 210, x2: 235, y2: 210 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 120, hp: 2 },
              { type: 'target', id: 'g-l', x: 90, y: 260, variant: 'glyph' },
              ...lane('g-r', 310, 120, 240, 62, 'glyph', { deadlyTop: 44 }),
              { type: 'bumper', x: 150, y: 340, r: 18 },
              { type: 'bumper', x: 250, y: 340, r: 18 },
              { type: 'coins', path: [60, 420, 60, 180], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Deux glyphes en 12 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Galeries',
        kind: 'ascent',
        ambience: 'market',
        checkpoint: true,
        puzzles: [{ id: 'p-cristaux', kind: 'all', targets: ['cr-l', 'cr-r'] }],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [320, 20, 320, 150] },
              { type: 'crackedWall', x1: 320, y1: 150, x2: 380, y2: 150, hp: 3 },
              { type: 'cage', bouletId: 'b2', x: 110, y: 140, hp: 2 },
              { type: 'bumper', x: 145, y: 270, r: 22 },
              { type: 'bumper', x: 245, y: 330, r: 22 },
              { type: 'coins', path: [200, 430, 200, 200], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Brise le passage', icon: 'up' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'left', requires: 'p-cristaux' },
            elements: [
              // L'étal de gauche : son plancher est une planche à bascule ;
              // le levier à plume la rabat et ouvre l'accès au cristal.
              { type: 'wall', points: [130, 20, 130, 170] },
              { type: 'diverter', id: 'lv', x: 130, y: 170, len: 108, a: 180, b: 95 },
              { type: 'lever', id: 'lv', x: 205, y: 205 },
              { type: 'target', id: 'cr-l', x: 75, y: 95, variant: 'crystal' },
              ...lane('cr-r', 298, 120, 240, 62, 'crystal', { deadlyTop: 44 }),
              { type: 'bumper', x: 185, y: 320, r: 20 },
              { type: 'coins', path: [80, 330, 200, 270, 320, 330], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Le levier ouvre l’étal', icon: 'switch' },
            ],
          },
          {
            id: '2C',
            label: '2C',
            exit: { side: 'right' },
            elements: [
              { type: 'wall', points: [110, 20, 110, 200] },
              { type: 'crackedWall', x1: 20, y1: 200, x2: 110, y2: 200, hp: 2 },
              { type: 'cage', bouletId: 'b3', x: 62, y: 115, hp: 2 },
              { type: 'bumper', x: 200, y: 250, r: 22 },
              { type: 'bumper', x: 285, y: 330, r: 18 },
              { type: 'coins', path: [330, 420, 330, 160], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Pyramide',
        kind: 'sprint',
        ambience: 'blaze',
        checkpoint: true,
        puzzles: [{ id: 'p-flammes', kind: 'timed', targets: ['fl-1', 'fl-2', 'fl-3', 'fl-4'], window: 22 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 75, requires: 'p-flammes' },
              { type: 'target', id: 'fl-1', x: 80, y: 230, variant: 'flame' },
              ...lane('fl-2', 142, 130, 245, 62, 'flame', { deadlyTop: 44 }),
              ...lane('fl-3', 258, 130, 245, 62, 'flame', { deadlyTop: 44 }),
              { type: 'target', id: 'fl-4', x: 320, y: 230, variant: 'flame' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 300, hp: 3 },
              { type: 'bumper', x: 130, y: 380, r: 16 },
              { type: 'bumper', x: 270, y: 380, r: 16 },
              { type: 'jar', x: 340, y: 120, coins: 8 },
              { type: 'coins', path: [60, 420, 60, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '4 flammes en 22 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
