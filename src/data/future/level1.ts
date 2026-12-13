import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 5 — Niveau 1 : « Le Quai Orbital ». Nouveauté : la gravité variable.
 * Une bulle d'apesanteur s'allume par intervalles : le boulet y flotte vers le
 * haut. Ère finale : aucune sortie n'est libre, chaque salle se mérite.
 *   1      Le Sas                deux nœuds (dont un mobile) ouvrent le sas
 *   2A–2B  La Navette            deux bulles tour à tour ; puis 3 nœuds en 14 s,
 *                                dont deux au fond de couloirs
 *   3A–3B  La Rampe de Lancement un nœud muré ; puis 4 nœuds en 18 s, dont
 *                                deux en couloir
 */
export function future1(): LevelDef {
  return {
    id: 'future-1',
    name: 'Le Quai Orbital',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'Le Sas',
        kind: 'puzzle',
        ambience: 'orbit',
        puzzles: [{ id: 'p-sas', kind: 'all', targets: ['n-1', 'n-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-sas' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 130, y: 110, w: 140, h: 340, period: 4.5, on: 2.6 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 130, hp: 3 },
              { type: 'target', id: 'n-1', x: 85, y: 160, variant: 'node' },
              { type: 'target', id: 'n-2', x: 300, y: 210, variant: 'node', dx: 45, period: 3.2 },
              { type: 'bumper', x: 95, y: 330, r: 18 },
              { type: 'bumper', x: 305, y: 330, r: 18 },
              { type: 'coins', path: [200, 420, 200, 240], n: 4 },
              { type: 'coins', path: [85, 260, 85, 220], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Deux nœuds pour sortir', icon: 'float' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Navette',
        kind: 'ascent',
        ambience: 'orbit',
        checkpoint: true,
        puzzles: [
          { id: 'p-navette', kind: 'all', targets: ['n-3', 'n-4'] },
          { id: 'p-amarrage', kind: 'timed', targets: ['n-5', 'n-6', 'n-7'], window: 14 },
        ],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'left', requires: 'p-navette' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 70, y: 150, w: 80, h: 300, period: 4.5, on: 2.4 },
              { type: 'antigrav', x: 250, y: 150, w: 80, h: 300, period: 4.5, on: 2.4, phase: 2.2 },
              { type: 'target', id: 'n-3', x: 110, y: 110, variant: 'node' },
              { type: 'target', id: 'n-4', x: 290, y: 110, variant: 'node' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 210, hp: 3 },
              { type: 'bumper', x: 200, y: 330, r: 20 },
              { type: 'coins', path: [110, 400, 110, 250], n: 3 },
              { type: 'coins', path: [290, 400, 290, 250], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Deux bulles, tour à tour', icon: 'float' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'right', requires: 'p-amarrage' },
            elements: [
              { type: 'antigrav', x: 150, y: 160, w: 100, h: 290, period: 4, on: 2.2 },
              ...lane('n-5', 98, 182, 292, 52, 'node'),
              ...lane('n-6', 302, 182, 292, 52, 'node'),
              { type: 'target', id: 'n-7', x: 200, y: 100, variant: 'node', dx: 70, period: 3.6 },
              { type: 'bumper', x: 168, y: 375, r: 18 },
              { type: 'bumper', x: 232, y: 375, r: 18 },
              { type: 'coins', path: [95, 160, 200, 140, 305, 160], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '3 nœuds en 14 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Rampe de Lancement',
        kind: 'sprint',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [
          { id: 'p-hangar', kind: 'all', targets: ['n-8', 'n-9'] },
          { id: 'p-lancement', kind: 'timed', targets: ['n-10', 'n-11', 'n-12', 'n-13'], window: 18 },
        ],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left', requires: 'p-hangar' },
            spawn: { x: 200, y: 340 },
            elements: [
              // Le nœud n-9 est muré en haut à droite : la bulle porte jusqu'à la paroi.
              { type: 'wall', points: [280, 20, 280, 170] },
              { type: 'crackedWall', x1: 280, y1: 170, x2: 380, y2: 170, hp: 3 },
              { type: 'target', id: 'n-9', x: 330, y: 95, variant: 'node' },
              { type: 'antigrav', x: 285, y: 190, w: 80, h: 260, period: 4.5, on: 2.6 },
              { type: 'target', id: 'n-8', x: 90, y: 150, variant: 'node' },
              { type: 'cage', bouletId: 'b3', x: 160, y: 230, hp: 3 },
              { type: 'bumper', x: 120, y: 340, r: 20 },
              { type: 'coins', path: [90, 420, 90, 250], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Un nœud est muré', icon: 'target' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-lancement' },
              { type: 'antigrav', x: 150, y: 170, w: 100, h: 280, period: 4.5, on: 2.6 },
              ...lane('n-10', 98, 205, 305, 52, 'node'),
              ...lane('n-11', 302, 205, 305, 52, 'node'),
              { type: 'target', id: 'n-12', x: 110, y: 120, variant: 'node', dx: 35, period: 3 },
              { type: 'target', id: 'n-13', x: 290, y: 120, variant: 'node', dx: 35, period: 3 },
              { type: 'cage', bouletId: 'b4', x: 200, y: 330, hp: 3 },
              { type: 'jar', x: 200, y: 140, coins: 8 },
              { type: 'coins', path: [90, 420, 90, 320], n: 3 },
              { type: 'coins', path: [310, 420, 310, 320], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '4 nœuds en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
