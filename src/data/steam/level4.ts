import type { LevelDef } from '../types';
import { loop } from '../ramps';

/**
 * Ère 4 — Niveau 4 : « Le Dirigeable ». Jets et rampes maîtrisés ; reprises :
 * un mécanicien à renverser, un miroir entre deux étages.
 *   1      La Passerelle   le mécanicien et la rampe
 *   2A–2B  La Nacelle      jet ou miroir pour monter ; deux jauges
 *   3      Le Gouvernail   2 jauges et le rail en 20 s
 */
export function steam4(): LevelDef {
  return {
    id: 'steam-4',
    name: 'Le Dirigeable',
    parTime: 250,
    sections: [
      {
        id: 's1',
        name: 'La Passerelle',
        kind: 'puzzle',
        ambience: 'airship',
        puzzles: [{ id: 'p-passerelle', kind: 'all', targets: ['m-1', 'r-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-passerelle' },
            spawn: { x: 200, y: 340 },
            elements: [
              loop(120, 340, 'right', { id: 'r-1' }),
              { type: 'guard', id: 'm-1', x: 220, y: 250, dx: 60, period: 4, hp: 5 },
              { type: 'cage', bouletId: 'b1', x: 230, y: 150, hp: 2 },
              { type: 'coins', path: [340, 420, 340, 200], n: 4 },
              { type: 'coins', path: [60, 420, 60, 250], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Mécano et rampe', icon: 'guard' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Nacelle',
        kind: 'ascent',
        ambience: 'airship',
        checkpoint: true,
        puzzles: [{ id: 'p-nacelle', kind: 'all', targets: ['g-1', 'g-2'] }],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'steamVent', x: 40, y: 240, w: 70, h: 200, period: 3, on: 1.1 },
              { type: 'mirror', id: 'm-bas', x: 290, y: 330, to: 'm-haut' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 160, hp: 2 },
              { type: 'coins', path: [200, 420, 200, 250], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Jet ou miroir : monte', icon: 'climb' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'right', requires: 'p-nacelle' },
            elements: [
              { type: 'mirror', id: 'm-haut', x: 200, y: 400, to: 'm-bas' },
              { type: 'target', id: 'g-1', x: 110, y: 180, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 290, y: 180, variant: 'gauge' },
              { type: 'bumper', x: 200, y: 260, r: 22 },
              { type: 'coins', path: [80, 330, 200, 310, 320, 330], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Gouvernail',
        kind: 'sprint',
        ambience: 'airship',
        checkpoint: true,
        puzzles: [{ id: 'p-gouvernail', kind: 'timed', targets: ['g-1', 'g-2', 'r-1'], window: 20 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-gouvernail' },
              loop(110, 340, 'right', { id: 'r-1', top: 140, style: 'rail' }),
              { type: 'target', id: 'g-1', x: 60, y: 200, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 240, y: 240, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 200, y: 320, hp: 3 },
              { type: 'jar', x: 330, y: 110, coins: 8 },
              { type: 'coins', path: [150, 390, 250, 390], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '3 coups en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
