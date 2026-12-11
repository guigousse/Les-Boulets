import type { LevelDef } from '../types';
import { climb, loop } from '../ramps';

/**
 * Ère 4 — Niveau 3 : « L'Usine à Ressorts ». Jets et rampes, ascension et chrono.
 *   1A–1B  Les Ateliers    un jet, puis une rampe, pour monter
 *   2      La Chaîne       2 jauges et la rampe en 15 s
 *   3A–3B  Le Beffroi      jets alternés, puis jauges et rampe en 18 s
 */
export function steam3(): LevelDef {
  return {
    id: 'steam-3',
    name: 'L’Usine à Ressorts',
    parTime: 230,
    sections: [
      {
        id: 's1',
        name: 'Les Ateliers',
        kind: 'ascent',
        ambience: 'factory',
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'steamVent', x: 290, y: 230, w: 70, h: 210, period: 3, on: 1.1 },
              { type: 'cage', bouletId: 'b1', x: 130, y: 180, hp: 2 },
              { type: 'bumper', x: 140, y: 320, r: 20 },
              { type: 'coins', path: [325, 420, 325, 250], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Le jet mène en haut', icon: 'steam' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left' },
            elements: [
              climb(300, 330, 'left'),
              { type: 'cage', bouletId: 'b2', x: 180, y: 170, hp: 2 },
              { type: 'bumper', x: 130, y: 330, r: 20 },
              { type: 'coins', path: [70, 420, 70, 200], n: 4 },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Chaîne',
        kind: 'sprint',
        ambience: 'factory',
        checkpoint: true,
        puzzles: [{ id: 'p-chaine', kind: 'timed', targets: ['g-1', 'g-2', 'r-1'], window: 15 }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-chaine' },
            spawn: { x: 200, y: 340 },
            elements: [
              loop(120, 330, 'right', { id: 'r-1' }),
              { type: 'target', id: 'g-1', x: 250, y: 230, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 190, y: 160, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 240, y: 310, hp: 2 },
              { type: 'coins', path: [60, 420, 60, 200], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '2 jauges et la rampe', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Beffroi',
        kind: 'ascent',
        ambience: 'boiler',
        checkpoint: true,
        puzzles: [{ id: 'p-beffroi', kind: 'timed', targets: ['g-1', 'g-2', 'r-1'], window: 18 }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'steamVent', x: 50, y: 260, w: 70, h: 180, period: 3, on: 1.1 },
              { type: 'steamVent', x: 280, y: 260, w: 70, h: 180, period: 3, on: 1.1, phase: 1.5 },
              { type: 'bumper', x: 200, y: 250, r: 22 },
              { type: 'coins', path: [200, 420, 200, 330], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Monte à droite', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 160, requires: 'p-beffroi' },
              loop(110, 340, 'right', { id: 'r-1' }),
              { type: 'steamVent', x: 30, y: 250, w: 60, h: 190, period: 3, on: 1.1 },
              { type: 'target', id: 'g-1', x: 60, y: 150, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 230, y: 240, variant: 'gauge' },
              { type: 'cage', bouletId: 'b4', x: 220, y: 320, hp: 3 },
              { type: 'jar', x: 280, y: 130, coins: 8 },
              { type: 'coins', path: [150, 390, 250, 390], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Jauges et rampe en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
