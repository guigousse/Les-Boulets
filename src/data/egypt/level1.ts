import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 2 — Niveau 1 : « La Porte des Dunes ». Nouveauté : les miroirs jumeaux.
 * Le boulet qui plonge dans un miroir ressort du jumeau avec sa vitesse.
 *   1  Le Seuil      un miroir mène à la niche close de la cage
 *   2  Le Grenier    3 ânkhs : un dans une niche, un en couloir
 *   3  La Porte      3 ânkhs en 16 s (un en couloir) ouvrent le portail
 */
export function egypt1(): LevelDef {
  return {
    id: 'egypt-1',
    name: 'La Porte des Dunes',
    parTime: 160,
    sections: [
      {
        id: 's1',
        name: 'Le Seuil',
        kind: 'puzzle',
        ambience: 'desert',
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [150, 20, 150, 170] },
              { type: 'wall', points: [20, 140, 150, 175] },
              { type: 'cage', bouletId: 'b1', x: 60, y: 70, hp: 2 },
              { type: 'mirror', id: 'm-niche', x: 126, y: 151, to: 'm-champ' },
              { type: 'mirror', id: 'm-champ', x: 270, y: 320, to: 'm-niche' },
              { type: 'bumper', x: 140, y: 320, r: 20 },
              { type: 'coins', path: [200, 420, 200, 230], n: 5 },
              { type: 'coins', path: [340, 420, 340, 200], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Plonge dans le miroir', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Le Grenier',
        kind: 'puzzle',
        ambience: 'desert',
        checkpoint: true,
        puzzles: [{ id: 'p-ankhs', kind: 'all', targets: ['a-1', 'a-2', 'a-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-ankhs' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'wall', points: [250, 20, 250, 170] },
              { type: 'wall', points: [250, 175, 380, 140] },
              { type: 'target', id: 'a-3', x: 320, y: 68, variant: 'ankh' },
              { type: 'mirror', id: 'm-n', x: 274, y: 151, to: 'm-f' },
              { type: 'mirror', id: 'm-f', x: 320, y: 250, to: 'm-n' },
              ...lane('a-1', 100, 150, 265, 60, 'ankh'),
              { type: 'target', id: 'a-2', x: 200, y: 150, variant: 'ankh' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 260, hp: 2 },
              { type: 'bumper', x: 270, y: 380, r: 18 },
              { type: 'coins', path: [60, 420, 60, 300], n: 4 },
              { type: 'coins', path: [150, 400, 250, 400], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Un ânkh est caché', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Porte',
        kind: 'sprint',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-porte', kind: 'timed', targets: ['a-4', 'a-5', 'a-6'], window: 16 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-porte' },
              { type: 'wall', points: [130, 20, 130, 160] },
              { type: 'wall', points: [20, 130, 130, 165] },
              { type: 'target', id: 'a-6', x: 55, y: 62, variant: 'ankh' },
              { type: 'mirror', id: 'm-n3', x: 106, y: 141, to: 'm-f3' },
              { type: 'mirror', id: 'm-f3', x: 95, y: 300, to: 'm-n3' },
              { type: 'target', id: 'a-4', x: 200, y: 170, variant: 'ankh' },
              ...lane('a-5', 305, 150, 265, 60, 'ankh'),
              { type: 'cage', bouletId: 'b3', x: 160, y: 280, hp: 2 },
              { type: 'bumper', x: 250, y: 400, r: 18 },
              { type: 'jar', x: 345, y: 72, coins: 8 },
              { type: 'coins', path: [200, 420, 200, 340], n: 3 },
              { type: 'coins', path: [215, 260, 245, 210], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '3 ânkhs en 16 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
