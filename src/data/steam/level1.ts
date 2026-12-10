import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 1 : « La Gare Fumante ».
 * Nouvelle mécanique : les JETS DE VAPEUR. Une grille au sol siffle et fume,
 * puis souffle un panache qui projette le boulet vers le haut. On les voit
 * venir : il faut s'y trouver au bon moment.
 *
 *   1   Le Quai n° 1          un jet au centre porte le boulet jusqu'aux manomètres
 *   2   La Salle des Pas Perdus  deux jets qui soufflent tour à tour
 *   3A  Le Château d'Eau  ┐
 *   3B  La Verrière       ┘   ascension : monter sur le panache, briser la verrière
 *   4   Le Hall des Locomotives  3 manomètres en 18 s → portail
 */
export function steam1(): LevelDef {
  return {
    id: 'steam-1',
    name: 'La Gare Fumante',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Quai n° 1',
        kind: 'puzzle',
        ambience: 'station',
        puzzles: [{ id: 'p-quai', kind: 'all', targets: ['jauge-1', 'jauge-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-quai' },
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'steamVent', x: 150, y: 290, w: 100, h: 150, period: 3.2, on: 1.1 },
              { type: 'target', id: 'jauge-1', x: 130, y: 90, variant: 'gauge' },
              { type: 'target', id: 'jauge-2', x: 250, y: 90, variant: 'gauge' },
              { type: 'cage', bouletId: 'b1', x: 90, y: 200, hp: 2 },
              { type: 'bumper', x: 90, y: 330, r: 18 },
              { type: 'bumper', x: 310, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Le jet de vapeur te propulse', icon: 'steam' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Salle des Pas Perdus',
        kind: 'puzzle',
        ambience: 'station',
        checkpoint: true,
        puzzles: [{ id: 'p-pas', kind: 'all', targets: ['jauge-3', 'jauge-4'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-pas' },
            spawn: { x: 200, y: 230 },
            elements: [
              { type: 'steamVent', x: 75, y: 270, w: 70, h: 170, period: 3.2, on: 1.1 },
              { type: 'steamVent', x: 255, y: 270, w: 70, h: 170, period: 3.2, on: 1.1, phase: 1.6 },
              { type: 'target', id: 'jauge-3', x: 150, y: 75, variant: 'gauge' },
              { type: 'target', id: 'jauge-4', x: 300, y: 75, variant: 'gauge' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 160, hp: 2 },
              { type: 'bumper', x: 200, y: 300, r: 18 },
              { type: 'totem', x: 200, y: 400 },
              { type: 'hint', x: 200, y: 470, text: 'Les jets soufflent tour à tour', icon: 'steam' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Château d’Eau',
        kind: 'ascent',
        ambience: 'pipes',
        checkpoint: true,
        puzzles: [{ id: 'p-signal', kind: 'all', targets: ['jauge-5', 'jauge-6'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-signal' },
            spawn: { x: 200, y: 160 },
            elements: [
              { type: 'steamVent', x: 160, y: 220, w: 80, h: 220, period: 3, on: 1.1 },
              { type: 'target', id: 'jauge-5', x: 80, y: 300, variant: 'gauge' },
              { type: 'target', id: 'jauge-6', x: 320, y: 300, variant: 'gauge' },
              { type: 'bumper', x: 120, y: 140, r: 18 },
              { type: 'bumper', x: 270, y: 140, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Monte sur le panache', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 300, y: 100, hp: 2 },
              { type: 'crackedWall', x1: 240, y1: 170, x2: 360, y2: 170, hp: 2 },
              { type: 'steamVent', x: 255, y: 260, w: 80, h: 180, period: 2.8, on: 1.1 },
              { type: 'bumper', x: 140, y: 220, r: 18 },
              { type: 'totem', x: 150, y: 360 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Hall des Locomotives',
        kind: 'puzzle',
        ambience: 'station',
        checkpoint: true,
        puzzles: [{ id: 'p-horloge', kind: 'timed', targets: ['jauge-7', 'jauge-8', 'jauge-9'], window: 18 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-horloge' },
              { type: 'steamVent', x: 60, y: 280, w: 80, h: 160, period: 3, on: 1.1 },
              { type: 'steamVent', x: 260, y: 280, w: 80, h: 160, period: 3, on: 1.1, phase: 1.5 },
              { type: 'target', id: 'jauge-7', x: 95, y: 190, variant: 'gauge' },
              { type: 'target', id: 'jauge-8', x: 200, y: 170, variant: 'gauge' },
              { type: 'target', id: 'jauge-9', x: 305, y: 190, variant: 'gauge' },
              { type: 'cage', bouletId: 'b4', x: 330, y: 90, hp: 3 },
              { type: 'bumper', x: 200, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Trois manomètres en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
