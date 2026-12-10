import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 4 : « Le Dirigeable ».
 * Nouvelle mécanique : les SOUFFLERIES ORIENTABLES. Leur hélice souffle un
 * courant d'air qui porte le boulet ; chaque coup la fait pivoter vers
 * l'orientation suivante : on choisit où l'air l'emportera.
 * Revient des Aztèques : les courants, devenus des courants d'air chaud.
 *
 *   1   Le Pont Supérieur     une soufflerie au centre, à orienter
 *   2   La Nacelle            deux souffleries croisées
 *   3A  Les Haubans       ┐
 *   3B  Le Ballon         ┘   ascension : l'air porte, un courant chaud ramène
 *   4   La Salle des Machines 3 manomètres en 20 s → portail
 */
export function steam4(): LevelDef {
  return {
    id: 'steam-4',
    name: 'Le Dirigeable',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Pont Supérieur',
        kind: 'puzzle',
        ambience: 'airship',
        puzzles: [{ id: 'p-pont', kind: 'all', targets: ['jauge-1', 'jauge-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-pont' },
            spawn: { x: 200, y: 230 },
            elements: [
              { type: 'fan', x: 200, y: 420, angles: [-90, -60, -120], range: 260 },
              { type: 'target', id: 'jauge-1', x: 120, y: 90, variant: 'gauge' },
              { type: 'target', id: 'jauge-2', x: 260, y: 90, variant: 'gauge' },
              { type: 'cage', bouletId: 'b1', x: 80, y: 250, hp: 2 },
              { type: 'bumper', x: 310, y: 320, r: 18 },
              { type: 'hint', x: 200, y: 480, text: 'Frappe l’hélice pour l’orienter', icon: 'fan' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Nacelle',
        kind: 'puzzle',
        ambience: 'airship',
        checkpoint: true,
        puzzles: [{ id: 'p-nacelle', kind: 'all', targets: ['jauge-3', 'jauge-4'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-nacelle' },
            spawn: { x: 200, y: 220 },
            elements: [
              { type: 'fan', x: 310, y: 300, angles: [180, -135], range: 240 },
              { type: 'fan', x: 110, y: 420, angles: [-70, -100], range: 260 },
              { type: 'target', id: 'jauge-3', x: 160, y: 80, variant: 'gauge' },
              { type: 'target', id: 'jauge-4', x: 300, y: 120, variant: 'gauge' },
              { type: 'cage', bouletId: 'b2', x: 220, y: 180, hp: 2 },
              { type: 'hint', x: 200, y: 480, text: 'Deux souffleries croisées', icon: 'fan' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Les Haubans',
        kind: 'ascent',
        ambience: 'airship',
        checkpoint: true,
        puzzles: [{ id: 'p-haubans', kind: 'all', targets: ['jauge-5', 'jauge-6'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-haubans' },
            spawn: { x: 200, y: 220 },
            elements: [
              { type: 'fan', x: 90, y: 420, angles: [-70, -100], range: 280 },
              { type: 'target', id: 'jauge-5', x: 200, y: 100, variant: 'gauge' },
              { type: 'target', id: 'jauge-6', x: 110, y: 170, variant: 'gauge' },
              { type: 'bumper', x: 270, y: 300, r: 18 },
              { type: 'hint', x: 200, y: 480, text: 'L’air te porte vers le haut', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 300, y: 100, hp: 2 },
              { type: 'crackedWall', x1: 240, y1: 170, x2: 360, y2: 170, hp: 2 },
              { type: 'fan', x: 310, y: 430, angles: [-90, -110], range: 250 },
              // Courant d'air chaud : il ramène le boulet vers la soufflerie.
              { type: 'current', x: 120, y: 290, w: 150, h: 50, dir: 'right', strength: 1200 },
              { type: 'bumper', x: 140, y: 210, r: 18 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Salle des Machines',
        kind: 'puzzle',
        ambience: 'boiler',
        checkpoint: true,
        puzzles: [{ id: 'p-machines', kind: 'timed', targets: ['jauge-7', 'jauge-8', 'jauge-9'], window: 20 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-machines' },
              { type: 'fan', x: 90, y: 430, angles: [-60, -90, -120], range: 280 },
              { type: 'fan', x: 310, y: 430, angles: [-120, -90, -60], range: 280 },
              { type: 'target', id: 'jauge-7', x: 110, y: 160, variant: 'gauge' },
              { type: 'target', id: 'jauge-8', x: 200, y: 220, variant: 'gauge' },
              { type: 'target', id: 'jauge-9', x: 290, y: 160, variant: 'gauge' },
              { type: 'cage', bouletId: 'b4', x: 320, y: 80, hp: 3 },
              { type: 'bumper', x: 200, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 480, text: 'Trois manomètres en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
