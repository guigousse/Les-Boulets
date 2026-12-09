import type { LevelDef } from '../types';

/**
 * Monde 1 — Niveau 2 : « Les Jardins Suspendus ».
 * Nouvelle mécanique : les COURANTS D'EAU et les VANNES.
 * Un courant porte le boulet dans sa direction ; frapper une vanne
 * inverse (ou coupe) les courants qui lui sont reliés.
 *
 *   1   Le Bassin d'Entrée     une fontaine porte le boulet vers le haut (découverte)
 *   2   Les Canaux             une vanne inverse le canal : à gauche le boulet, à droite la sortie
 *   3A  Cascade basse    ┐
 *   3B  Cascade médiane  │     ascension : éviter une cascade, couper une cascade avec une vanne
 *   3C  Cascade haute    ┘
 *   4   Le Jardin Suspendu     manège d'eau, 4 Lotus en 14 s → portail
 */
export function level2(): LevelDef {
  return {
    id: 'aztec-2',
    name: 'Les Jardins Suspendus',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Bassin d’Entrée',
        kind: 'puzzle',
        ambience: 'lagoon',
        puzzles: [{ id: 'p-bassin', kind: 'all', targets: ['g-l', 'g-r'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-bassin' },
            spawn: { x: 120, y: 240 },
            elements: [
              { type: 'current', x: 170, y: 190, w: 60, h: 250, dir: 'up', strength: 1900 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 100, hp: 2 },
              { type: 'target', id: 'g-l', x: 90, y: 150, variant: 'glyph' },
              { type: 'target', id: 'g-r', x: 300, y: 150, variant: 'glyph' },
              { type: 'bumper', x: 110, y: 330, r: 20 },
              { type: 'bumper', x: 290, y: 330, r: 20 },
              { type: 'hint', x: 200, y: 470, text: 'L’eau porte le boulet', icon: 'water' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Canaux',
        kind: 'puzzle',
        ambience: 'lagoon',
        checkpoint: true,
        puzzles: [{ id: 'p-canal', kind: 'all', targets: ['canal-cible'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-canal' },
            spawn: { x: 200, y: 210 },
            elements: [
              { type: 'current', x: 28, y: 270, w: 344, h: 50, dir: 'left', sluice: 'vanne-canal', altDir: 'right' },
              { type: 'cage', bouletId: 'b2', x: 54, y: 295, hp: 2 },
              { type: 'target', id: 'canal-cible', x: 345, y: 295, variant: 'glyph' },
              { type: 'sluice', id: 'vanne-canal', x: 200, y: 405 },
              { type: 'totem', x: 145, y: 165 },
              { type: 'bumper', x: 265, y: 160, r: 20 },
              { type: 'hint', x: 200, y: 470, text: 'La vanne inverse le courant', icon: 'sluice' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Grande Cascade',
        kind: 'ascent',
        ambience: 'jungle',
        checkpoint: true,
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right' },
            spawn: { x: 120, y: 200 },
            elements: [
              { type: 'current', x: 175, y: 20, w: 50, h: 300, dir: 'down', strength: 1500 },
              { type: 'bumper', x: 115, y: 260 },
              { type: 'bumper', x: 275, y: 340 },
              { type: 'totem', x: 120, y: 380 },
              { type: 'hint', x: 200, y: 470, text: 'Contourne la cascade', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              // Cascade qui barre la montée à gauche, coupée par la vanne.
              { type: 'current', x: 22, y: 20, w: 88, h: 330, dir: 'down', strength: 2600, sluice: 'vanne-cascade', altDir: 'off' },
              { type: 'sluice', id: 'vanne-cascade', x: 300, y: 260 },
              { type: 'cage', bouletId: 'b3', x: 300, y: 120, hp: 2 },
              { type: 'bumper', x: 180, y: 300 },
              { type: 'totem', x: 235, y: 385 },
            ],
          },
          {
            id: '3C',
            label: '3C',
            exit: { side: 'right' },
            elements: [
              { type: 'current', x: 175, y: 300, w: 50, h: 200, dir: 'up', strength: 1700 },
              { type: 'totem', x: 110, y: 210 },
              { type: 'totem', x: 290, y: 230 },
              { type: 'bumper', x: 200, y: 165 },
              { type: 'jammer', x: 200, y: 260, dx: 80, dy: 0, period: 3.6 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Jardin Suspendu',
        kind: 'sprint',
        ambience: 'dusk',
        checkpoint: true,
        puzzles: [{ id: 'p-lotus', kind: 'timed', targets: ['l-1', 'l-2', 'l-3', 'l-4'], window: 14 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 245 },
            elements: [
              { type: 'portal', x: 200, y: 82, requires: 'p-lotus' },
              // Manège d'eau : monte à gauche, traverse en haut, redescend à droite.
              { type: 'current', x: 25, y: 150, w: 55, h: 300, dir: 'up', strength: 1800 },
              { type: 'current', x: 25, y: 150, w: 300, h: 45, dir: 'right', strength: 1600 },
              { type: 'current', x: 320, y: 150, w: 55, h: 260, dir: 'down', strength: 900 },
              { type: 'target', id: 'l-1', x: 52, y: 300, variant: 'lotus' },
              { type: 'target', id: 'l-2', x: 200, y: 172, variant: 'lotus' },
              { type: 'target', id: 'l-3', x: 120, y: 330, variant: 'lotus' },
              { type: 'target', id: 'l-4', x: 280, y: 330, variant: 'lotus' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 285, hp: 3 },
              { type: 'hint', x: 200, y: 470, text: '4 lotus en 14 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
