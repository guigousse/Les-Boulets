import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 3 : « La Chambre des Scarabées ».
 * Nouvelle mécanique : le RAYON DE RÂ. Un soleil gravé tire un rayon de
 * lumière ; les scarabées-miroirs le renvoient, et chaque coup de boulet les
 * fait pivoter. Seul le rayon allume les yeux solaires.
 *
 *   1   Le Premier Rayon       un scarabée à tourner pour envoyer le rayon sur l'œil
 *   2   Les Deux Scarabées      deux scarabées en chaîne
 *   3A  Puits de lumière   ┐
 *   3B  Galerie haute      ┘    ascension : le rayon ouvre le passage de 3A
 *   4   Le Sanctuaire de Râ     un œil solaire et deux yeux en 20 s → portail
 */
export function egypt3(): LevelDef {
  return {
    id: 'egypt-3',
    name: 'La Chambre des Scarabées',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Premier Rayon',
        kind: 'puzzle',
        ambience: 'tomb',
        puzzles: [{ id: 'p-rayon', kind: 'all', targets: ['ra-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-rayon' },
            spawn: { x: 120, y: 220 },
            elements: [
              { type: 'sunbeam', x: 32, y: 110, angle: 0 },
              // D'abord tourné vers le plafond ; un coup l'oriente vers l'œil.
              { type: 'scarab', x: 200, y: 110, angles: [135, 45] },
              { type: 'sunGlyph', id: 'ra-1', x: 200, y: 300 },
              { type: 'cage', bouletId: 'b1', x: 310, y: 120, hp: 2 },
              { type: 'bumper', x: 110, y: 260, r: 20 },
              { type: 'bumper', x: 295, y: 260, r: 20 },
              { type: 'hint', x: 200, y: 460, text: 'Tourne le scarabée', icon: 'sun' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Deux Scarabées',
        kind: 'puzzle',
        ambience: 'tomb',
        checkpoint: true,
        puzzles: [{ id: 'p-deux', kind: 'all', targets: ['ra-2', 'oeil-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-deux' },
            spawn: { x: 160, y: 200 },
            elements: [
              { type: 'sunbeam', x: 368, y: 90, angle: 180 },
              { type: 'scarab', x: 250, y: 90, angles: [90, 135] },
              { type: 'scarab', x: 250, y: 300, angles: [90, 45, 135] },
              { type: 'sunGlyph', id: 'ra-2', x: 80, y: 300 },
              { type: 'target', id: 'oeil-2', x: 330, y: 220, variant: 'eye' },
              { type: 'cage', bouletId: 'b2', x: 110, y: 130, hp: 2 },
              { type: 'bumper', x: 160, y: 210, r: 18 },
              { type: 'totem', x: 330, y: 360 },
              { type: 'hint', x: 200, y: 460, text: 'Deux scarabées, un rayon', icon: 'sun' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Puits de Lumière',
        kind: 'ascent',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-puits', kind: 'all', targets: ['ra-3'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-puits' },
            spawn: { x: 140, y: 220 },
            elements: [
              { type: 'sunbeam', x: 32, y: 200, angle: 0 },
              { type: 'scarab', x: 290, y: 200, angles: [90, 45] },
              { type: 'sunGlyph', id: 'ra-3', x: 290, y: 350 },
              { type: 'bumper', x: 150, y: 120 },
              { type: 'totem', x: 130, y: 330 },
              { type: 'hint', x: 200, y: 460, text: 'Le rayon ouvre le passage', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 290, y: 100, hp: 2 },
              { type: 'bumper', x: 150, y: 170 },
              { type: 'bumper', x: 260, y: 200, r: 18 },
              { type: 'jammer', x: 200, y: 300, dx: 80, dy: 0, period: 4 },
              { type: 'totem', x: 110, y: 340 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Sanctuaire de Râ',
        kind: 'puzzle',
        ambience: 'tomb',
        checkpoint: true,
        puzzles: [{ id: 'p-sanctuaire', kind: 'timed', targets: ['ra-4', 's-l', 's-r'], window: 20 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 130, y: 220 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-sanctuaire' },
              { type: 'sunbeam', x: 368, y: 250, angle: 180 },
              { type: 'scarab', x: 200, y: 250, angles: [90, 45, 135] },
              { type: 'sunGlyph', id: 'ra-4', x: 200, y: 400 },
              { type: 'target', id: 's-l', x: 80, y: 150, variant: 'eye' },
              { type: 'target', id: 's-r', x: 320, y: 150, variant: 'eye' },
              { type: 'cage', bouletId: 'b4', x: 110, y: 310, hp: 3 },
              { type: 'bumper', x: 300, y: 340, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Le rayon et 2 yeux en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
