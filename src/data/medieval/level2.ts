import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 2 : « La Forge ».
 * Nouvelle mécanique : le FEU. Le boulet qui traverse les braises prend feu
 * quelques secondes (un combo ×5 l'enflamme aussi) : il frappe deux fois plus
 * fort, met le feu aux soldats (ils brûlent encore 3 s) et lui seul allume les
 * BRASEROS. Un brasero allumé rallume le boulet qui le touche : on enchaîne
 * les feux de proche en proche.
 *
 *   1   Le Foyer              prendre feu, allumer le brasero
 *   2   Les Soufflets         deux braseros éloignés, un soldat à brûler, et un
 *                             portail magique qui mène de la forge au plus lointain
 *   3A  La Cheminée basse ┐
 *   3B  La Cheminée haute ┘   ascension : le brasero ouvre la cheminée
 *   4   La Grande Forge       3 braseros en 24 s → portail
 */
export function medieval2(): LevelDef {
  return {
    id: 'medieval-2',
    name: 'La Forge',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Foyer',
        kind: 'puzzle',
        ambience: 'forge',
        puzzles: [{ id: 'p-foyer', kind: 'all', targets: ['br-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-foyer' },
            spawn: { x: 260, y: 240 },
            elements: [
              { type: 'forge', x: 150, y: 400, w: 100, h: 70 },
              { type: 'target', id: 'br-1', x: 200, y: 110, variant: 'brazier' },
              { type: 'cage', bouletId: 'b1', x: 80, y: 120, hp: 2 },
              { type: 'bumper', x: 290, y: 230, r: 20 },
              { type: 'bumper', x: 110, y: 290, r: 18 },
              { type: 'hint', x: 200, y: 360, text: 'Prends feu, allume le brasero', icon: 'fire' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Soufflets',
        kind: 'puzzle',
        ambience: 'forge',
        checkpoint: true,
        puzzles: [{ id: 'p-soufflets', kind: 'all', targets: ['br-2a', 'br-2b', 'forgeron'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-soufflets' },
            spawn: { x: 200, y: 300 },
            elements: [
              { type: 'forge', x: 40, y: 390, w: 80, h: 70 },
              { type: 'target', id: 'br-2a', x: 80, y: 200, variant: 'brazier' },
              { type: 'target', id: 'br-2b', x: 320, y: 90, variant: 'brazier' },
              { type: 'guard', id: 'forgeron', x: 200, y: 190, dx: 90, period: 5, hp: 12 },
              { type: 'cage', bouletId: 'b2', x: 320, y: 300, hp: 2 },
              { type: 'bumper', x: 200, y: 330, r: 18 },
              // Portails magiques : de la forge droit vers le brasero lointain.
              { type: 'mirror', id: 'portail-bas', x: 150, y: 420, to: 'portail-haut' },
              { type: 'mirror', id: 'portail-haut', x: 250, y: 80, to: 'portail-bas' },
              { type: 'hint', x: 200, y: 470, text: 'Un brasero allumé te rallume', icon: 'fire' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Cheminée',
        kind: 'ascent',
        ambience: 'forge',
        checkpoint: true,
        puzzles: [{ id: 'p-cheminee', kind: 'all', targets: ['br-3'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-cheminee' },
            spawn: { x: 140, y: 240 },
            elements: [
              { type: 'forge', x: 160, y: 400, w: 90, h: 60 },
              { type: 'target', id: 'br-3', x: 130, y: 90, variant: 'brazier' },
              { type: 'guard', id: 'apprenti', x: 220, y: 200, dx: 100, period: 4, hp: 8 },
              { type: 'bumper', x: 310, y: 300, r: 18 },
              { type: 'hint', x: 200, y: 500, text: 'Le brasero ouvre la cheminée', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 300, y: 100, hp: 2 },
              { type: 'bumper', x: 160, y: 160 },
              { type: 'bumper', x: 250, y: 230, r: 18 },
              { type: 'jammer', x: 200, y: 320, dx: 90, dy: 0, period: 4 },
              { type: 'totem', x: 110, y: 360 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Grande Forge',
        kind: 'puzzle',
        ambience: 'forge',
        checkpoint: true,
        puzzles: [{ id: 'p-grande-forge', kind: 'timed', targets: ['br-4a', 'br-4b', 'br-4c'], window: 24 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 280 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-grande-forge' },
              { type: 'forge', x: 160, y: 400, w: 80, h: 70 },
              { type: 'target', id: 'br-4a', x: 70, y: 150, variant: 'brazier' },
              { type: 'target', id: 'br-4b', x: 330, y: 150, variant: 'brazier' },
              { type: 'target', id: 'br-4c', x: 200, y: 210, variant: 'brazier' },
              { type: 'guard', id: 'maitre-forge', x: 200, y: 300, dx: 110, period: 6, hp: 16 },
              { type: 'cage', bouletId: 'b4', x: 90, y: 330, hp: 3 },
              { type: 'hint', x: 200, y: 360, text: '3 braseros en 24 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
