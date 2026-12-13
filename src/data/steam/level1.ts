import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 4 — Niveau 1 : « La Gare Fumante ». Nouveauté : les tuyaux muraux. Le
 * boulet entre d'un côté et ressort de l'autre ; certains crachent de la vapeur.
 *   1  Le Quai          un tuyau mène dans la niche de la cage
 *   2  La Salle des Pas Perdus   le train fait l'aller en haut, le retour en bas :
 *                                casser le wagon du boulet (10 coups) ; une
 *                                jauge au fond d'un couloir
 *   3  La Locomotive    3 jauges en 15 s, un tuyau cracheur
 */
export function steam1(): LevelDef {
  return {
    id: 'steam-1',
    name: 'La Gare Fumante',
    parTime: 170,
    sections: [
      {
        id: 's1',
        name: 'Le Quai',
        kind: 'puzzle',
        ambience: 'station',
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wallPipe', id: 'q-in', side: 'top', mode: 'open', to: 'q-out', x: 290 },
              { type: 'wallPipe', id: 'q-out', side: 'left', y: 75, mode: 'open' },
              // La niche de la cage, sous un mur en biais : on y entre par le tuyau.
              { type: 'wall', points: [70, 200, 155, 25] },
              { type: 'cage', bouletId: 'b1', x: 80, y: 75, hp: 2 },
              { type: 'bumper', x: 130, y: 300, r: 18 },
              { type: 'bumper', x: 270, y: 300, r: 18 },
              { type: 'coins', path: [200, 418, 200, 183], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Tire dans le tuyau', icon: 'steam' },
              { type: 'guard', id: 'garde-1', x: 270, y: 80, dx: 40, hp: 8 },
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
        puzzles: [{ id: 'p-jauges', kind: 'all', targets: ['g-1', 'g-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-jauges' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'train', y: 140, y2: 325, bouletId: 'b2', hp: 10, period: 1.5, speed: 100 },
              { type: 'target', id: 'g-1', x: 90, y: 230, variant: 'gauge' },
              ...lane('g-2', 300, 182, 292, 56, 'gauge'),
              { type: 'bumper', x: 200, y: 230, r: 18 },
              { type: 'coins', path: [73, 325, 310, 325], n: 5 },
              { type: 'jar', x: 330, y: 80, coins: 8 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Locomotive',
        kind: 'sprint',
        ambience: 'boiler',
        checkpoint: true,
        puzzles: [{ id: 'p-loco', kind: 'timed', targets: ['g-4', 'g-5', 'g-6'], window: 15 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 80, y: 75, requires: 'p-loco' },
              { type: 'wallPipe', id: 'l-jet', side: 'left', y: 150, mode: 'suck', period: 2, on: 1.1 },
              { type: 'target', id: 'g-4', x: 200, y: 90, variant: 'gauge' },
              { type: 'target', id: 'g-5', x: 100, y: 350, variant: 'gauge' },
              { type: 'target', id: 'g-6', x: 300, y: 350, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 325, y: 80, hp: 2 },
              { type: 'coins', path: [70, 150, 330, 150], n: 5 },
              { type: 'wallPipe', id: 'l-jet-1', side: 'right', y: 150, mode: 'suck', period: 3, on: 1.1 },
              { type: 'gear', x: 200, y: 255, r: 60, teeth: 4, speed: 0.7, coins: 4 },
              { type: 'automaton', id: 'automate-1', x: 200, y: 400, dx: 60, hp: 12 },
            ],
          },
        ],
      },
    ],
  };
}
