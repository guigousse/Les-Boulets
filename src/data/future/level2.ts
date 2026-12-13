import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 5 — Niveau 2 : « Les Serres Lunaires ». Bulles, ascension, parois, et
 * nouveauté : le champ de force, qui ne laisse passer qu'entre deux pulsations.
 *   1A–1B  Les Tiges        un nœud derrière un champ ; puis un nœud mobile sous
 *                           champ et un nœud au fond d'un couloir laser
 *   2A–2B  La Pépinière     un nœud muré, deux au fond de couloirs laser ;
 *                           puis trois nœuds dans l'ordre
 *   3A–3B  La Coupole       deux nœuds sous champ ; puis 4 nœuds en 20 s
 */
export function future2(): LevelDef {
  return {
    id: 'future-2',
    name: 'Les Serres Lunaires',
    parTime: 320,
    sections: [
      {
        id: 's1',
        name: 'Les Tiges',
        kind: 'ascent',
        ambience: 'greenhouse',
        puzzles: [
          { id: 'p-tige', kind: 'all', targets: ['n-1', 'n-2'] },
          { id: 'p-cime', kind: 'all', targets: ['n-3', 'n-4'] },
        ],
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right', requires: 'p-tige' },
            spawn: { x: 200, y: 340 },
            elements: [
              // Le nœud n-1 est enfermé en haut à gauche, derrière un champ qui pulse.
              { type: 'wall', points: [150, 20, 150, 175] },
              { type: 'forceField', x1: 20, y1: 175, x2: 150, y2: 175, period: 3.6, on: 2 },
              { type: 'target', id: 'n-1', x: 85, y: 110, variant: 'node' },
              { type: 'antigrav', x: 40, y: 200, w: 90, h: 250, period: 4.5, on: 2.6 },
              { type: 'target', id: 'n-2', x: 320, y: 130, variant: 'node' },
              { type: 'antigrav', x: 290, y: 170, w: 70, h: 280, period: 4.5, on: 2.6, phase: 2.2 },
              { type: 'cage', bouletId: 'b1', x: 220, y: 160, hp: 3 },
              { type: 'bumper', x: 200, y: 310, r: 20 },
              { type: 'coins', path: [85, 420, 85, 250], n: 4 },
              { type: 'coins', path: [325, 420, 325, 230], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Entre deux pulsations', icon: 'float' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left', requires: 'p-cime' },
            elements: [
              { type: 'wall', points: [280, 190, 380, 170] },
              { type: 'crackedWall', x1: 280, y1: 20, x2: 280, y2: 190, hp: 3 },
              { type: 'cage', bouletId: 'b2', x: 332, y: 110, hp: 3 },
              { type: 'forceField', x1: 110, y1: 175, x2: 240, y2: 175, period: 3.4, on: 1.8, phase: 1 },
              { type: 'target', id: 'n-3', x: 175, y: 100, variant: 'node', dx: 45, period: 3.4 },
              ...lane('n-4', 96, 232, 332, 52, 'node', { deadlyTop: 44 }),
              { type: 'antigrav', x: 130, y: 200, w: 100, h: 250, period: 4.5, on: 2.6 },
              { type: 'bumper', x: 260, y: 320, r: 20 },
              { type: 'coins', path: [180, 420, 180, 260], n: 4 },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Pépinière',
        kind: 'puzzle',
        ambience: 'greenhouse',
        checkpoint: true,
        puzzles: [
          { id: 'p-pepiniere', kind: 'all', targets: ['n-5', 'n-6', 'n-7'] },
          { id: 'p-germoir', kind: 'sequence', targets: ['n-8', 'n-9', 'n-10'] },
        ],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'right', requires: 'p-pepiniere' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wall', points: [150, 20, 150, 160] },
              { type: 'wall', points: [250, 20, 250, 160] },
              { type: 'crackedWall', x1: 150, y1: 160, x2: 250, y2: 160, hp: 4 },
              { type: 'target', id: 'n-7', x: 200, y: 95, variant: 'node' },
              { type: 'antigrav', x: 160, y: 180, w: 80, h: 270, period: 4.5, on: 2.6 },
              ...lane('n-5', 96, 208, 305, 52, 'node', { deadlyTop: 44 }),
              ...lane('n-6', 304, 208, 305, 52, 'node', { deadlyTop: 44 }),
              { type: 'cage', bouletId: 'b3', x: 80, y: 110, hp: 3 },
              { type: 'bumper', x: 172, y: 385, r: 18 },
              { type: 'bumper', x: 228, y: 385, r: 18 },
              { type: 'coins', path: [60, 420, 60, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Un nœud est muré', icon: 'target' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'left', requires: 'p-germoir' },
            elements: [
              { type: 'antigrav', x: 40, y: 160, w: 80, h: 290, period: 4.5, on: 2.6 },
              { type: 'antigrav', x: 280, y: 160, w: 80, h: 290, period: 4.5, on: 2.6, phase: 2.2 },
              { type: 'target', id: 'n-8', x: 200, y: 260, variant: 'node' },
              { type: 'target', id: 'n-9', x: 320, y: 110, variant: 'node' },
              { type: 'target', id: 'n-10', x: 80, y: 110, variant: 'node' },
              { type: 'forceField', x1: 130, y1: 170, x2: 270, y2: 170, period: 3, on: 1.6 },
              { type: 'bumper', x: 200, y: 100, r: 20 },
              { type: 'bumper', x: 200, y: 370, r: 18 },
              { type: 'coins', path: [320, 420, 320, 230], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Les nœuds, un à un', icon: 'sequence' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Coupole',
        kind: 'ascent',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [
          { id: 'p-serre', kind: 'all', targets: ['n-11', 'n-12'] },
          { id: 'p-coupole', kind: 'timed', targets: ['n-13', 'n-14', 'n-15', 'n-16'], window: 20 },
        ],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-serre' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'forceField', x1: 50, y1: 180, x2: 160, y2: 180, period: 3.6, on: 2 },
              { type: 'forceField', x1: 240, y1: 180, x2: 350, y2: 180, period: 3.6, on: 2, phase: 1.8 },
              { type: 'target', id: 'n-11', x: 105, y: 110, variant: 'node' },
              { type: 'target', id: 'n-12', x: 295, y: 110, variant: 'node' },
              { type: 'antigrav', x: 60, y: 200, w: 90, h: 250, period: 4.5, on: 2.6 },
              { type: 'antigrav', x: 250, y: 200, w: 90, h: 250, period: 4.5, on: 2.6, phase: 2.2 },
              { type: 'cage', bouletId: 'b4', x: 200, y: 140, hp: 3 },
              { type: 'bumper', x: 200, y: 300, r: 22 },
              { type: 'coins', path: [200, 420, 200, 360], n: 2 },
              { type: 'coins', path: [105, 300, 105, 240], n: 2 },
              { type: 'coins', path: [295, 300, 295, 240], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Deux nœuds sous champ', icon: 'target' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-coupole' },
              { type: 'antigrav', x: 150, y: 170, w: 100, h: 280, period: 4.5, on: 2.4 },
              { type: 'target', id: 'n-13', x: 90, y: 260, variant: 'node' },
              { type: 'target', id: 'n-14', x: 310, y: 260, variant: 'node' },
              { type: 'target', id: 'n-15', x: 90, y: 120, variant: 'node' },
              { type: 'target', id: 'n-16', x: 310, y: 120, variant: 'node' },
              { type: 'forceField', x1: 40, y1: 180, x2: 140, y2: 180, period: 3.2, on: 1.6 },
              { type: 'forceField', x1: 260, y1: 180, x2: 360, y2: 180, period: 3.2, on: 1.6, phase: 1.6 },
              { type: 'cage', bouletId: 'b5', x: 200, y: 340, hp: 3 },
              { type: 'jar', x: 200, y: 140, coins: 8 },
              { type: 'coins', path: [90, 420, 90, 330], n: 2 },
              { type: 'hint', x: 200, y: 440, text: '4 nœuds en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
