import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 4 — Niveau 4 : « Le Dirigeable ». Tuyaux et automates maîtrisés ;
 * reprises : un mécanicien à renverser, un miroir entre deux étages.
 *   1      La Passerelle   le mécanicien et la jauge, un jet pour viser
 *   2A–2B  La Nacelle      nouveautés : le tube pneumatique (ou le miroir)
 *                          pour monter, puis la soufflerie orientable qui
 *                          porte le boulet vers l'une ou l'autre jauge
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
              // Tube pneumatique : la bouche aspire le boulet et le recrache
              // par la sortie, de l'autre côté, vers le haut.
              { type: 'pipe', id: 'n-in', x: 325, y: 290, out: 0, to: 'n-out', via: [365, 290, 365, 470, 35, 470, 35, 250] },
              { type: 'pipe', id: 'n-out', x: 60, y: 250, out: -65, power: 1250 },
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
              { type: 'mirror', id: 'm-haut', x: 300, y: 400, to: 'm-bas' },
              // La soufflerie : son vent porte le boulet vers une jauge ; un
              // coup la fait pivoter vers l'autre.
              { type: 'fan', x: 200, y: 300, angles: [-133, -47], range: 260 },
              { type: 'target', id: 'g-3', x: 70, y: 115, variant: 'gauge' },
              { type: 'target', id: 'g-4', x: 330, y: 115, variant: 'gauge' },
              { type: 'block', shape: 'rect', x: 200, y: 120, w: 70, h: 20 },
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
