import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 3 — Niveau 1 : « Les Remparts ». Nouveauté : les ennemis. Un soldat
 * patrouille ; chaque coup l'entame (plus fort avec le combo), renversé il
 * compte comme une cible.
 *   1  Le Chemin de Ronde   un soldat garde la sortie
 *   2  La Tour              deux soldats et un blason au fond d'un couloir
 *   3  La Porte             la garde : trois soldats
 */
export function medieval1(): LevelDef {
  return {
    id: 'medieval-1',
    name: 'Les Remparts',
    parTime: 170,
    sections: [
      {
        id: 's1',
        name: 'Le Chemin de Ronde',
        kind: 'enemies',
        ambience: 'rampart',
        puzzles: [{ id: 'p-ronde', kind: 'all', targets: ['s-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-ronde' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'guard', id: 's-1', x: 200, y: 250, dx: 60, period: 4, hp: 3 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 130, hp: 2 },
              { type: 'bumper', x: 110, y: 360, r: 18 },
              { type: 'bumper', x: 290, y: 360, r: 18 },
              { type: 'coins', path: [60, 420, 60, 200], n: 4 },
              { type: 'coins', path: [340, 420, 340, 200], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Renverse le soldat', icon: 'guard' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Tour',
        kind: 'enemies',
        ambience: 'rampart',
        checkpoint: true,
        puzzles: [{ id: 'p-tour', kind: 'all', targets: ['s-1', 's-2', 'bl'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-tour' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'guard', id: 's-1', x: 140, y: 200, dx: 40, period: 4, hp: 3 },
              { type: 'guard', id: 's-2', x: 260, y: 300, dx: 40, period: 4.5, hp: 3 },
              { type: 'cage', bouletId: 'b2', x: 320, y: 110, hp: 2 },
              ...lane('bl', 305, 190, 272, 58, 'crest'),
              { type: 'bumper', x: 200, y: 380, r: 16 },
              { type: 'coins', path: [200, 330, 200, 230], n: 4 },
              { type: 'coins', path: [60, 420, 60, 280], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '2 soldats et le blason', icon: 'guard' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Porte',
        kind: 'enemies',
        ambience: 'joust',
        checkpoint: true,
        puzzles: [{ id: 'p-garde', kind: 'all', targets: ['s-1', 's-2', 's-3'] }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 75, requires: 'p-garde' },
              { type: 'guard', id: 's-1', x: 110, y: 230, dx: 40, period: 4, hp: 3 },
              { type: 'guard', id: 's-2', x: 290, y: 230, dx: 40, period: 4, hp: 3 },
              { type: 'guard', id: 's-3', x: 200, y: 150, dx: 60, period: 5, hp: 3 },
              { type: 'cage', bouletId: 'b3', x: 200, y: 300, hp: 2 },
              { type: 'bumper', x: 120, y: 380, r: 16 },
              { type: 'bumper', x: 280, y: 380, r: 16 },
              { type: 'jar', x: 60, y: 100, coins: 8 },
              { type: 'coins', path: [60, 420, 60, 300], n: 3 },
              { type: 'coins', path: [340, 420, 340, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Renverse la garde', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
