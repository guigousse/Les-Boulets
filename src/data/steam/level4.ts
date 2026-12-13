import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 4 — Niveau 4 : « Le Dirigeable ». Tuyaux et automates maîtrisés ;
 * reprises : un mécanicien à renverser, un miroir entre deux étages.
 *   1      La Passerelle   le mécanicien et la jauge, un jet pour viser
 *   2A–2B  La Nacelle      tuyau ou miroir pour monter ; deux jauges au fond
 *                          de conduites brûlantes
 *   3      Le Gouvernail   l'automate et 2 jauges (en conduite) en 24 s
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
        puzzles: [{ id: 'p-passerelle', kind: 'all', targets: ['m-1', 'g-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-passerelle' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'guard', id: 'm-1', x: 200, y: 260, dx: 60, period: 4, hp: 5 },
              { type: 'wallPipe', id: 'p-jet', side: 'left', y: 160, mode: 'steam', period: 3.4, on: 1.1 },
              { type: 'target', id: 'g-1', x: 310, y: 150, variant: 'gauge' },
              { type: 'cage', bouletId: 'b1', x: 120, y: 340, hp: 2 },
              { type: 'coins', path: [330, 420, 330, 250], n: 4 },
              { type: 'coins', path: [60, 420, 60, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Mécano et jauge', icon: 'guard' },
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
        puzzles: [{ id: 'p-nacelle', kind: 'all', targets: ['g-3', 'g-4'] }],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wallPipe', id: 'n-in', side: 'right', y: 290, mode: 'open', to: 'n-out' },
              { type: 'wallPipe', id: 'n-out', side: 'left', y: 210, mode: 'open' },
              { type: 'mirror', id: 'm-bas', x: 290, y: 330, to: 'm-haut' },
              { type: 'cage', bouletId: 'b2', x: 190, y: 160, hp: 2 },
              { type: 'coins', path: [180, 420, 180, 260], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Tuyau ou miroir : monte', icon: 'climb' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'right', requires: 'p-nacelle' },
            elements: [
              { type: 'mirror', id: 'm-haut', x: 200, y: 400, to: 'm-bas' },
              ...lane('g-3', 108, 125, 232, 56, 'gauge', { deadlyTop: 44 }),
              ...lane('g-4', 292, 125, 232, 56, 'gauge', { deadlyTop: 44 }),
              { type: 'automaton', id: 'a-n', x: 200, y: 260, dx: 50, period: 3.6, hp: 4, respawn: 8 },
              { type: 'coins', path: [80, 330, 200, 320, 320, 330], n: 5 },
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
        puzzles: [{ id: 'p-gouvernail', kind: 'timed', targets: ['g-5', 'g-6', 'a-g'], window: 24 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-gouvernail' },
              { type: 'automaton', id: 'a-g', x: 200, y: 210, dx: 45, period: 3.2, hp: 3, respawn: 6 },
              ...lane('g-5', 100, 152, 262, 56, 'gauge', { deadlyTop: 44 }),
              ...lane('g-6', 300, 152, 262, 56, 'gauge', { deadlyTop: 44 }),
              { type: 'wallPipe', id: 'v-jet', side: 'right', y: 320, mode: 'steam', period: 3.4, on: 1.1 },
              { type: 'cage', bouletId: 'b3', x: 200, y: 330, hp: 3 },
              { type: 'jar', x: 352, y: 72, coins: 8 },
              { type: 'coins', path: [150, 400, 250, 400], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '3 coups en 24 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
