import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 3 — Niveau 2 : « La Forge ». Nouveaux ennemis : les chevaliers à
 * l'épée, qui renvoient le boulet n'importe où quand il passe à portée.
 *   1  L'Enclume      un chevalier
 *   2  Les Soufflets  nouveauté : la forge. Le boulet y prend feu, et seul
 *                     un boulet en feu allume les deux braseros ; un chevalier
 *                     garde la salle
 *   3  Le Four        deux chevaliers, un soldat, et la cloche entre les
 *                     pointes
 */
export function medieval2(): LevelDef {
  return {
    id: 'medieval-2',
    name: 'La Forge',
    parTime: 190,
    sections: [
      {
        id: 's1',
        name: 'L’Enclume',
        kind: 'enemies',
        ambience: 'forge',
        puzzles: [{ id: 'p-enclume', kind: 'all', targets: ['k-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-enclume' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'swordsman', id: 'k-1', x: 200, y: 240, dx: 70, hp: 4 },
              { type: 'cage', bouletId: 'b1', x: 90, y: 120, hp: 2 },
              { type: 'bumper', x: 300, y: 340, r: 18 },
              { type: 'coins', path: [340, 420, 340, 200], n: 5 },
              { type: 'coins', path: [60, 420, 60, 260], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Gare à son épée', icon: 'sword' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Soufflets',
        kind: 'enemies',
        ambience: 'forge',
        checkpoint: true,
        puzzles: [{ id: 'p-soufflets', kind: 'all', targets: ['k-1', 'br-1', 'br-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-soufflets' },
            spawn: { x: 200, y: 340 },
            elements: [
              // La forge, au fond de son âtre : le boulet qui la traverse prend
              // feu (6 s) ; seul un boulet en feu allume un brasero, et un
              // brasero allumé rallume le boulet.
              { type: 'wall', points: [115, 20, 115, 205] },
              { type: 'forge', x: 30, y: 110, w: 75, h: 85 },
              { type: 'target', id: 'br-1', x: 205, y: 95, variant: 'brazier' },
              { type: 'target', id: 'br-2', x: 320, y: 190, variant: 'brazier' },
              { type: 'swordsman', id: 'k-1', x: 230, y: 285, dx: 60, hp: 4 },
              { type: 'cage', bouletId: 'b2', x: 330, y: 95, hp: 2 },
              { type: 'bumper', x: 120, y: 360, r: 16 },
              { type: 'coins', path: [60, 420, 60, 240], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Le brasero veut du feu', icon: 'fire' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Four',
        kind: 'enemies',
        ambience: 'forge',
        checkpoint: true,
        puzzles: [{ id: 'p-four', kind: 'all', targets: ['k-1', 'k-2', 's-1', 'cl'] }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 75, requires: 'p-four' },
              { type: 'swordsman', id: 'k-1', x: 120, y: 200, dx: 50, hp: 4 },
              { type: 'swordsman', id: 'k-2', x: 280, y: 200, dx: 50, hp: 4 },
              { type: 'guard', id: 's-1', x: 200, y: 300, dx: 80, period: 4, hp: 3 },
              ...lane('cl', 200, 110, 225, 58, 'bell', { deadlyTop: 44 }),
              { type: 'cage', bouletId: 'b3', x: 330, y: 110, hp: 2 },
              { type: 'bumper', x: 130, y: 390, r: 16 },
              { type: 'bumper', x: 270, y: 390, r: 16 },
              { type: 'jar', x: 70, y: 110, coins: 8 },
              { type: 'coins', path: [160, 255, 240, 255], n: 3 },
              { type: 'coins', path: [340, 430, 340, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '3 gardes et la cloche', icon: 'sword' },
            ],
          },
        ],
      },
    ],
  };
}
