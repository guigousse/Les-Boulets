import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 2 : « La Forge ».
 * Nouvelle mécanique : la FORGE et les GRILLES DE FER. Le boulet qui traverse
 * les braises est chauffé à blanc quelques secondes : il frappe deux fois plus
 * fort et lui seul peut tordre les grilles de fer. Froid, il rebondit dessus.
 *
 *   1   Le Foyer              chauffer le boulet, briser la grille de la cloche
 *   2   L'Enclume             deux grilles : le boulet captif à gauche, la cloche à droite
 *   3A  La Cheminée basse ┐
 *   3B  La Cheminée haute ┘   ascension : une grille garde le blason
 *   4   Le Grand Soufflet     3 blasons en 22 s, dont un derrière une grille → portail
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
        puzzles: [{ id: 'p-foyer', kind: 'all', targets: ['fg-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-foyer' },
            spawn: { x: 260, y: 240 },
            elements: [
              { type: 'forge', x: 150, y: 400, w: 100, h: 70 },
              { type: 'wall', points: [172, 20, 172, 200] },
              { type: 'ironGate', x1: 22, y1: 200, x2: 170, y2: 200, hp: 2 },
              { type: 'target', id: 'fg-1', x: 96, y: 90, variant: 'crest' },
              { type: 'cage', bouletId: 'b1', x: 290, y: 120, hp: 2 },
              { type: 'bumper', x: 270, y: 250, r: 20 },
              { type: 'bumper', x: 110, y: 300, r: 18 },
              { type: 'hint', x: 200, y: 360, text: 'Chauffe-toi, puis frappe la grille', icon: 'fire' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'L’Enclume',
        kind: 'puzzle',
        ambience: 'forge',
        checkpoint: true,
        puzzles: [{ id: 'p-enclume', kind: 'all', targets: ['fg-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-enclume' },
            spawn: { x: 200, y: 240 },
            elements: [
              { type: 'forge', x: 40, y: 380, w: 80, h: 70 },
              { type: 'forge', x: 280, y: 380, w: 80, h: 70 },
              { type: 'wall', points: [120, 20, 120, 190] },
              { type: 'ironGate', x1: 22, y1: 190, x2: 118, y2: 190, hp: 2 },
              { type: 'wall', points: [280, 20, 280, 190] },
              { type: 'ironGate', x1: 282, y1: 190, x2: 378, y2: 190, hp: 2 },
              { type: 'cage', bouletId: 'b2', x: 70, y: 110, hp: 2 },
              { type: 'target', id: 'fg-2', x: 330, y: 90, variant: 'crest' },
              { type: 'bumper', x: 200, y: 150, r: 20 },
              { type: 'totem', x: 200, y: 300 },
              { type: 'hint', x: 200, y: 470, text: 'Une grille de chaque côté', icon: 'fire' },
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
        puzzles: [{ id: 'p-cheminee', kind: 'all', targets: ['fg-3'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-cheminee' },
            spawn: { x: 140, y: 240 },
            elements: [
              { type: 'forge', x: 160, y: 390, w: 90, h: 70 },
              { type: 'wall', points: [250, 20, 250, 170] },
              { type: 'ironGate', x1: 22, y1: 170, x2: 248, y2: 170, hp: 2 },
              { type: 'target', id: 'fg-3', x: 135, y: 80, variant: 'crest' },
              { type: 'bumper', x: 310, y: 230, r: 20 },
              { type: 'bumper', x: 110, y: 290, r: 16 },
              { type: 'hint', x: 200, y: 500, text: 'Le blason ouvre la cheminée', icon: 'climb' },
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
        name: 'Le Grand Soufflet',
        kind: 'puzzle',
        ambience: 'forge',
        checkpoint: true,
        puzzles: [{ id: 'p-soufflet', kind: 'timed', targets: ['fg-4', 'fg-l', 'fg-r'], window: 22 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-soufflet' },
              { type: 'forge', x: 160, y: 400, w: 80, h: 70 },
              { type: 'wall', points: [300, 20, 300, 200] },
              { type: 'ironGate', x1: 302, y1: 200, x2: 378, y2: 200, hp: 2 },
              { type: 'target', id: 'fg-4', x: 340, y: 100, variant: 'crest' },
              { type: 'target', id: 'fg-l', x: 70, y: 150, variant: 'crest' },
              { type: 'target', id: 'fg-r', x: 250, y: 220, variant: 'crest' },
              { type: 'cage', bouletId: 'b4', x: 100, y: 300, hp: 3 },
              { type: 'bumper', x: 200, y: 200, r: 18 },
              { type: 'hint', x: 200, y: 360, text: '3 blasons en 22 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
