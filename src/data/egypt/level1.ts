import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 1 : « La Porte des Dunes ».
 * Nouvelle mécanique : les SABLES MOUVANTS. Le boulet qui les traverse s'y
 * enlise : il perd presque toute sa vitesse et ne retombe que lentement. On
 * apprend à viser autour, ou à frapper fort pour les franchir.
 *
 *   1   Les Dunes              une bande de sable au milieu ; 2 ânkhs de part et d'autre
 *   2   Le Puits de Sable       le boulet captif est enlisé au fond d'une fosse
 *   3A  Dune basse        ┐
 *   3B  Dune haute        ┘    ascension : le sable barre le chemin direct
 *   4   La Grande Porte         3 yeux en 16 s, l'un derrière un banc de sable → portail
 */
export function egypt1(): LevelDef {
  return {
    id: 'egypt-1',
    name: 'La Porte des Dunes',
    parTime: 210,
    sections: [
      {
        id: 's1',
        name: 'Les Dunes',
        kind: 'puzzle',
        ambience: 'desert',
        puzzles: [{ id: 'p-dunes', kind: 'all', targets: ['ankh-l', 'ankh-r'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-dunes' },
            spawn: { x: 200, y: 200 },
            elements: [
              { type: 'quicksand', x: 150, y: 250, w: 100, h: 120 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 110, hp: 2 },
              { type: 'target', id: 'ankh-l', x: 95, y: 160, variant: 'ankh' },
              { type: 'target', id: 'ankh-r', x: 305, y: 160, variant: 'ankh' },
              { type: 'bumper', x: 115, y: 290, r: 20 },
              { type: 'bumper', x: 285, y: 290, r: 20 },
              { type: 'hint', x: 200, y: 460, text: 'Le sable freine le boulet', icon: 'sand' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Le Puits de Sable',
        kind: 'puzzle',
        ambience: 'desert',
        checkpoint: true,
        puzzles: [{ id: 'p-puits', kind: 'all', targets: ['oeil-l', 'oeil-m', 'oeil-r'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-puits' },
            spawn: { x: 250, y: 220 },
            elements: [
              // Fosse en haut à droite : le boulet captif est enlisé au fond.
              { type: 'wall', points: [240, 20, 240, 120] },
              { type: 'quicksand', x: 244, y: 24, w: 132, h: 120 },
              { type: 'cage', bouletId: 'b2', x: 315, y: 70, hp: 2 },
              { type: 'target', id: 'oeil-l', x: 100, y: 130, variant: 'eye' },
              { type: 'target', id: 'oeil-m', x: 175, y: 90, variant: 'eye' },
              { type: 'target', id: 'oeil-r', x: 320, y: 250, variant: 'eye' },
              { type: 'bumper', x: 190, y: 250, r: 20 },
              { type: 'totem', x: 130, y: 330 },
              { type: 'totem', x: 290, y: 340 },
              { type: 'hint', x: 200, y: 460, text: 'Frappe fort pour traverser', icon: 'sand' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Montée des Dunes',
        kind: 'ascent',
        ambience: 'sunset',
        checkpoint: true,
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right' },
            spawn: { x: 150, y: 220 },
            elements: [
              // Le sable couvre la droite : on monte en longeant la dune ou en tirant fort.
              { type: 'quicksand', x: 250, y: 160, w: 90, h: 150 },
              { type: 'bumper', x: 140, y: 180 },
              { type: 'bumper', x: 200, y: 300, r: 18 },
              { type: 'totem', x: 110, y: 330 },
              { type: 'hint', x: 200, y: 460, text: 'Contourne le sable', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'quicksand', x: 60, y: 200, w: 90, h: 110 },
              { type: 'cage', bouletId: 'b3', x: 290, y: 100, hp: 2 },
              { type: 'bumper', x: 200, y: 170 },
              { type: 'jammer', x: 220, y: 300, dx: 80, dy: 0, period: 4 },
              { type: 'totem', x: 300, y: 350 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Grande Porte',
        kind: 'puzzle',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-porte', kind: 'timed', targets: ['p-1', 'p-2', 'p-3'], window: 16 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-porte' },
              { type: 'quicksand', x: 40, y: 150, w: 110, h: 90 },
              { type: 'target', id: 'p-1', x: 90, y: 120, variant: 'eye' },
              { type: 'target', id: 'p-2', x: 320, y: 150, variant: 'eye' },
              { type: 'target', id: 'p-3', x: 300, y: 320, variant: 'eye' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 200, hp: 3 },
              { type: 'bumper', x: 130, y: 320, r: 18 },
              { type: 'hint', x: 200, y: 460, text: '3 yeux en 16 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
