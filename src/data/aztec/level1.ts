import type { LevelDef } from '../types';

/**
 * Monde 1 — Niveau 1 : « Le Temple des Lierres ».
 * 4 sections, 3 checkpoints (entrée des sections 2, 3 et 4), 4 boulets captifs.
 *
 * Empilement (de bas en haut) :
 *   1   Parvis des Lierres            → porte droite (3 Glyphes-Soleils)
 *   2A  Terrasse basse    ┐
 *   2B  Terrasse médiane  │ Ascension : passages déjà ouverts, on peut redescendre
 *   2C  Terrasse haute    ┘ → porte gauche (ouverte)
 *   3   Couloir des Éclipses          → porte droite (Deux Cibles Éclipses)
 *   4A  Escalier — volée basse ┐ Sprint final
 *   4B  Parvis du Grand Soleil ┘ → portail (4 Cibles-Flammes)
 */
export function level1(): LevelDef {
  return {
    id: 'aztec-1',
    name: 'Le Temple des Lierres',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Parvis des Lierres',
        kind: 'puzzle',
        puzzles: [{ id: 'p-soleils', kind: 'all', targets: ['sol-1', 'sol-2', 'sol-3'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-soleils' },
            spawn: { x: 200, y: 200 },
            elements: [
              { type: 'target', id: 'sol-1', x: 90, y: 200, variant: 'glyph' },
              { type: 'target', id: 'sol-2', x: 200, y: 100, variant: 'glyph' },
              { type: 'target', id: 'sol-3', x: 285, y: 205, variant: 'glyph' },
              { type: 'bumper', x: 150, y: 280 },
              { type: 'bumper', x: 250, y: 280 },
              { type: 'bumper', x: 200, y: 360 },
              { type: 'totem', x: 130, y: 430 },
              { type: 'totem', x: 270, y: 430 },
              { type: 'cage', bouletId: 'b1', x: 72, y: 320 },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'L’Ascension des Terrasses',
        kind: 'ascent',
        checkpoint: true,
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 140 },
            elements: [
              { type: 'totem', x: 200, y: 210 },
              { type: 'bumper', x: 135, y: 310 },
              { type: 'bumper', x: 265, y: 310 },
              { type: 'bumper', x: 200, y: 400 },
              { type: 'totem', x: 300, y: 150 },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'right' },
            elements: [
              // Alcôve du boulet n°2, derrière une paroi fissurée.
              { type: 'wall', points: [20, 165, 125, 188] },
              { type: 'crackedWall', x1: 125, y1: 20, x2: 125, y2: 188, hp: 3 },
              { type: 'cage', bouletId: 'b2', x: 68, y: 112, hp: 2 },
              { type: 'jammer', x: 220, y: 250, dx: 90, dy: 0, period: 4 },
              { type: 'totem', x: 290, y: 360 },
              { type: 'bumper', x: 170, y: 380 },
              { type: 'bumper', x: 215, y: 140 },
            ],
          },
          {
            id: '2C',
            label: '2C',
            exit: { side: 'left' },
            elements: [
              { type: 'shieldBearer', x: 210, y: 170, trigger: { x: 310, y: 300 } },
              { type: 'totem', x: 120, y: 310 },
              { type: 'jammer', x: 200, y: 390, dx: 70, dy: 0, period: 3.2 },
              { type: 'bumper', x: 290, y: 190 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Couloir des Éclipses',
        kind: 'puzzle',
        checkpoint: true,
        puzzles: [
          { id: 'p-eclipses', kind: 'timed', targets: ['ecl-a', 'ecl-b'], window: 3 },
          { id: 'p-levier', kind: 'all', targets: ['levier'] },
        ],
        rooms: [
          {
            id: '3',
            label: '3',
            exit: { side: 'right', requires: 'p-eclipses' },
            spawn: { x: 230, y: 150 },
            elements: [
              { type: 'target', id: 'ecl-a', x: 95, y: 260, variant: 'eclipse' },
              { type: 'target', id: 'ecl-b', x: 305, y: 260, variant: 'eclipse' },
              { type: 'target', id: 'levier', x: 200, y: 390, variant: 'lever' },
              // Niche du boulet n°3, fermée par une herse que le levier relève.
              { type: 'wall', points: [20, 165, 125, 188] },
              { type: 'door', puzzle: 'p-levier', x1: 125, y1: 20, x2: 125, y2: 188 },
              { type: 'cage', bouletId: 'b3', x: 68, y: 112 },
              { type: 'bumper', x: 215, y: 215 },
              { type: 'bumper', x: 280, y: 360, r: 18 },
              { type: 'totem', x: 130, y: 330 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'L’Escalier du Grand Soleil',
        kind: 'sprint',
        checkpoint: true,
        puzzles: [{ id: 'p-flammes', kind: 'timed', targets: ['f-1', 'f-2', 'f-3', 'f-4'], window: 12 }],
        rooms: [
          {
            id: '4A',
            label: '4A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 200 },
            elements: [
              { type: 'totem', x: 150, y: 220 },
              { type: 'totem', x: 250, y: 280 },
              { type: 'totem', x: 150, y: 350 },
              { type: 'bumper', x: 285, y: 160 },
              { type: 'bumper', x: 265, y: 400 },
              { type: 'jammer', x: 210, y: 120, dx: 60, dy: 0, period: 2.5 },
            ],
          },
          {
            id: '4B',
            label: '4B',
            elements: [
              { type: 'portal', x: 200, y: 82, requires: 'p-flammes' },
              { type: 'target', id: 'f-1', x: 80, y: 300, variant: 'flame' },
              { type: 'target', id: 'f-2', x: 140, y: 190, variant: 'flame' },
              { type: 'target', id: 'f-3', x: 260, y: 190, variant: 'flame' },
              { type: 'target', id: 'f-4', x: 320, y: 300, variant: 'flame' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 300 },
              { type: 'bumper', x: 140, y: 410, r: 18 },
              { type: 'bumper', x: 255, y: 410, r: 18 },
            ],
          },
        ],
      },
    ],
  };
}
