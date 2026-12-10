import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 3 : « L'Usine à Ressorts ».
 * Nouvelle mécanique : les PISTONS. Ils jaillissent de leur socle à
 * intervalles réguliers (un jet de vapeur les annonce) et projettent le boulet
 * qu'ils cueillent dans leur axe. Rentrés, ils laissent le passage.
 * Revient de l'Égypte : les sables mouvants, devenus une flaque d'huile.
 *
 *   1   L'Atelier             deux pistons obliques et un piston de sol
 *   2   La Chaîne de Montage  un piston au plafond, une flaque d'huile
 *   3A  Les Ressorts      ┐
 *   3B  Le Magasin        ┘   ascension : les pistons hissent le boulet
 *   4   La Presse Géante      3 manomètres en 20 s → portail
 */
export function steam3(): LevelDef {
  return {
    id: 'steam-3',
    name: 'L’Usine à Ressorts',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'L’Atelier',
        kind: 'puzzle',
        ambience: 'factory',
        puzzles: [{ id: 'p-atelier', kind: 'all', targets: ['jauge-1', 'jauge-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'left', requires: 'p-atelier' },
            spawn: { x: 200, y: 230 },
            elements: [
              { type: 'piston', x: 22, y: 370, angle: -55, len: 60, period: 2.6 },
              { type: 'piston', x: 378, y: 370, angle: -125, len: 60, period: 2.6, phase: 1.3 },
              { type: 'target', id: 'jauge-1', x: 150, y: 100, variant: 'gauge' },
              { type: 'target', id: 'jauge-2', x: 290, y: 100, variant: 'gauge' },
              { type: 'cage', bouletId: 'b1', x: 220, y: 190, hp: 2 },
              { type: 'bumper', x: 200, y: 320, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Le piston frappe fort', icon: 'piston' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Chaîne de Montage',
        kind: 'puzzle',
        ambience: 'factory',
        checkpoint: true,
        puzzles: [{ id: 'p-chaine', kind: 'all', targets: ['jauge-3', 'jauge-4'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'right', requires: 'p-chaine' },
            spawn: { x: 200, y: 230 },
            elements: [
              { type: 'piston', x: 200, y: 22, angle: 90, len: 55, period: 2.4 },
              { type: 'piston', x: 22, y: 300, angle: -35, len: 55, period: 2.8, phase: 0.9 },
              { type: 'target', id: 'jauge-3', x: 120, y: 90, variant: 'gauge' },
              { type: 'target', id: 'jauge-4', x: 270, y: 110, variant: 'gauge' },
              // Flaque d'huile : elle freine le boulet.
              { type: 'quicksand', x: 150, y: 290, w: 100, h: 60 },
              { type: 'cage', bouletId: 'b2', x: 320, y: 330, hp: 2 },
              { type: 'bumper', x: 100, y: 230, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Gare à la flaque d’huile', icon: 'sand' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Les Ressorts',
        kind: 'ascent',
        ambience: 'factory',
        checkpoint: true,
        puzzles: [{ id: 'p-ressorts', kind: 'all', targets: ['jauge-5', 'jauge-6'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left', requires: 'p-ressorts' },
            spawn: { x: 200, y: 220 },
            elements: [
              { type: 'piston', x: 22, y: 350, angle: -60, len: 60, period: 2.6 },
              { type: 'piston', x: 378, y: 350, angle: -120, len: 60, period: 2.6, phase: 1.3 },
              { type: 'target', id: 'jauge-5', x: 170, y: 110, variant: 'gauge' },
              { type: 'target', id: 'jauge-6', x: 300, y: 140, variant: 'gauge' },
              { type: 'bumper', x: 200, y: 270, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Les ressorts te hissent', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'right' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 100, y: 110, hp: 2 },
              { type: 'piston', x: 22, y: 280, angle: -40, len: 55, period: 2.4 },
              { type: 'bumper', x: 240, y: 210, r: 18 },
              { type: 'bumper', x: 160, y: 320, r: 18 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Presse Géante',
        kind: 'puzzle',
        ambience: 'boiler',
        checkpoint: true,
        puzzles: [{ id: 'p-presse', kind: 'timed', targets: ['jauge-7', 'jauge-8', 'jauge-9'], window: 20 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-presse' },
              { type: 'piston', x: 22, y: 320, angle: -50, len: 60, period: 2.6 },
              { type: 'piston', x: 378, y: 320, angle: -130, len: 60, period: 2.6, phase: 1.2 },
              { type: 'target', id: 'jauge-7', x: 90, y: 180, variant: 'gauge' },
              { type: 'target', id: 'jauge-8', x: 200, y: 200, variant: 'gauge' },
              { type: 'target', id: 'jauge-9', x: 310, y: 180, variant: 'gauge' },
              { type: 'cage', bouletId: 'b4', x: 320, y: 90, hp: 3 },
              { type: 'bumper', x: 200, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Trois manomètres en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
