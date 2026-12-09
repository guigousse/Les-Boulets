import type { LevelDef } from '../types';

/**
 * Monde 1 — Niveau 1 : « Le Temple des Lierres » (niveau-tutoriel).
 * Chaque section introduit UNE mécanique, dans un décor peu chargé :
 *
 *   1   Parvis des Lierres     flippers, bumpers, cage, viser le passage (déjà ouvert)
 *   2   Cour des Soleils        énigme des 3 Glyphes-Soleils + Totems-Compteurs (combo)
 *   3A  Terrasse basse    ┐     ascension en sous-zones : passages ouverts,
 *   3B  Terrasse haute    ┘     on peut redescendre ; paroi fissurée
 *   4   Escalier du Grand Soleil  énigme chronométrée des 3 Flammes → portail
 *
 * 4 boulets, 3 checkpoints (entrée des sections 2, 3 et 4).
 * Brouilleurs, Porteurs de Bouclier et Éclipses arrivent dans les niveaux suivants.
 */
export function level1(): LevelDef {
  return {
    id: 'aztec-1',
    name: 'Le Temple des Lierres',
    parTime: 180,
    sections: [
      {
        id: 's1',
        name: 'Le Parvis des Lierres',
        kind: 'puzzle',
        ambience: 'dawn',
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right' },
            spawn: { x: 200, y: 240 },
            elements: [
              { type: 'cage', bouletId: 'b1', x: 200, y: 150, hp: 2 },
              { type: 'bumper', x: 140, y: 310, r: 24 },
              { type: 'bumper', x: 260, y: 310, r: 24 },
              { type: 'hint', x: 200, y: 440, text: 'Vise le passage', icon: 'up' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Cour des Soleils',
        kind: 'puzzle',
        ambience: 'dawn',
        checkpoint: true,
        puzzles: [{ id: 'p-soleils', kind: 'all', targets: ['sol-1', 'sol-2', 'sol-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-soleils' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'target', id: 'sol-1', x: 115, y: 200, variant: 'glyph' },
              { type: 'target', id: 'sol-2', x: 200, y: 120, variant: 'glyph' },
              { type: 'target', id: 'sol-3', x: 285, y: 200, variant: 'glyph' },
              { type: 'bumper', x: 200, y: 245, r: 20 },
              { type: 'totem', x: 135, y: 335 },
              { type: 'totem', x: 265, y: 335 },
              { type: 'cage', bouletId: 'b2', x: 310, y: 110, hp: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Allume les 3 soleils', icon: 'target' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'L’Ascension des Terrasses',
        kind: 'ascent',
        ambience: 'jungle',
        checkpoint: true,
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 150 },
            elements: [
              { type: 'bumper', x: 130, y: 300 },
              { type: 'bumper', x: 255, y: 310 },
              { type: 'totem', x: 195, y: 205 },
              { type: 'hint', x: 200, y: 440, text: 'Grimpe vers le haut', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              // Niche du boulet n°3, derrière une paroi fissurée.
              { type: 'wall', points: [275, 188, 380, 165] },
              { type: 'crackedWall', x1: 275, y1: 20, x2: 275, y2: 188, hp: 2 },
              { type: 'cage', bouletId: 'b3', x: 332, y: 112, hp: 2 },
              { type: 'bumper', x: 160, y: 270 },
              { type: 'bumper', x: 235, y: 360 },
              { type: 'totem', x: 135, y: 385 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'L’Escalier du Grand Soleil',
        kind: 'sprint',
        ambience: 'blaze',
        checkpoint: true,
        puzzles: [{ id: 'p-flammes', kind: 'timed', targets: ['f-1', 'f-2', 'f-3'], window: 15 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'portal', x: 200, y: 82, requires: 'p-flammes' },
              { type: 'target', id: 'f-1', x: 90, y: 260, variant: 'flame' },
              { type: 'target', id: 'f-2', x: 200, y: 175, variant: 'flame' },
              { type: 'target', id: 'f-3', x: 310, y: 260, variant: 'flame' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 330, hp: 2 },
              { type: 'bumper', x: 130, y: 410, r: 18 },
              { type: 'bumper', x: 270, y: 410, r: 18 },
              { type: 'hint', x: 200, y: 470, text: '3 flammes, vite !', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
