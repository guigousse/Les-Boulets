import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 1 : « Le Quai Orbital ».
 * Nouvelle mécanique : les BULLES D'APESANTEUR. Allumées, le boulet y flotte
 * lentement vers le haut ; elles clignotent avant de s'éteindre, et il retombe.
 *
 *   1   Le Sas                une grande bulle porte le boulet jusqu'aux nœuds
 *   2   Les Pontons           deux bulles qui s'allument tour à tour
 *   3A  La Rampe          ┐
 *   3B  La Coupole        ┘   ascension : flotter jusqu'au sommet, briser la coupole
 *   4   La Passerelle d'Embarquement  3 nœuds en 18 s → portail
 */
export function future1(): LevelDef {
  return {
    id: 'future-1',
    name: 'Le Quai Orbital',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Sas',
        kind: 'puzzle',
        ambience: 'orbit',
        puzzles: [{ id: 'p-sas', kind: 'all', targets: ['noeud-1', 'noeud-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-sas' },
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'antigrav', x: 120, y: 110, w: 160, h: 340, period: 4.5, on: 2.8 },
              { type: 'target', id: 'noeud-1', x: 155, y: 130, variant: 'node' },
              { type: 'target', id: 'noeud-2', x: 245, y: 130, variant: 'node' },
              { type: 'cage', bouletId: 'b1', x: 330, y: 330, hp: 2 },
              { type: 'bumper', x: 75, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 475, text: 'Laisse-toi flotter', icon: 'float' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Pontons',
        kind: 'puzzle',
        ambience: 'orbit',
        checkpoint: true,
        puzzles: [{ id: 'p-pontons', kind: 'all', targets: ['noeud-3', 'noeud-4'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-pontons' },
            spawn: { x: 200, y: 240 },
            elements: [
              { type: 'antigrav', x: 120, y: 150, w: 80, h: 300, period: 4.5, on: 2.6 },
              { type: 'antigrav', x: 225, y: 90, w: 100, h: 360, period: 4.5, on: 2.6, phase: 2.2 },
              { type: 'target', id: 'noeud-3', x: 160, y: 165, variant: 'node' },
              { type: 'target', id: 'noeud-4', x: 275, y: 105, variant: 'node' },
              { type: 'cage', bouletId: 'b2', x: 80, y: 330, hp: 2 },
              { type: 'totem', x: 210, y: 70 },
              { type: 'hint', x: 200, y: 475, text: 'Deux bulles, tour à tour', icon: 'float' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Rampe',
        kind: 'ascent',
        ambience: 'orbit',
        checkpoint: true,
        puzzles: [{ id: 'p-rampe', kind: 'all', targets: ['noeud-5', 'noeud-6'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-rampe' },
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'antigrav', x: 150, y: 60, w: 100, h: 390, period: 4.5, on: 2.8 },
              { type: 'target', id: 'noeud-5', x: 170, y: 80, variant: 'node' },
              { type: 'target', id: 'noeud-6', x: 230, y: 80, variant: 'node' },
              { type: 'bumper', x: 85, y: 300, r: 18 },
              { type: 'bumper', x: 315, y: 300, r: 18 },
              { type: 'hint', x: 200, y: 475, text: 'Flotte jusqu’au sommet', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 300, y: 100, hp: 2 },
              { type: 'crackedWall', x1: 240, y1: 170, x2: 360, y2: 170, hp: 2 },
              { type: 'antigrav', x: 250, y: 185, w: 100, h: 265, period: 4, on: 2.6 },
              { type: 'bumper', x: 130, y: 250, r: 18 },
              { type: 'totem', x: 170, y: 370 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Passerelle d’Embarquement',
        kind: 'puzzle',
        ambience: 'orbit',
        checkpoint: true,
        puzzles: [{ id: 'p-passerelle', kind: 'timed', targets: ['noeud-7', 'noeud-8', 'noeud-9'], window: 18 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-passerelle' },
              { type: 'antigrav', x: 45, y: 130, w: 100, h: 320, period: 4.5, on: 2.8 },
              { type: 'antigrav', x: 255, y: 130, w: 100, h: 320, period: 4.5, on: 2.8, phase: 2.2 },
              { type: 'target', id: 'noeud-7', x: 95, y: 150, variant: 'node' },
              { type: 'target', id: 'noeud-8', x: 200, y: 190, variant: 'node' },
              { type: 'target', id: 'noeud-9', x: 305, y: 150, variant: 'node' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 320, hp: 3 },
              { type: 'hint', x: 200, y: 475, text: 'Trois nœuds en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
