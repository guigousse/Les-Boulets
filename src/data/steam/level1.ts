import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 1 : « La Gare Fumante ». Nouveauté : les tuyaux muraux. Le
 * boulet entre d'un côté et ressort de l'autre ; certains crachent de la vapeur.
 *   1  Le Quai          un tuyau mène dans la niche de la cage
 *   2  La Salle des Pas Perdus   le train fait l'aller en haut, le retour en bas :
 *                                casser le wagon du boulet (10 coups)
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
              { type: 'wallPipe', id: 'q-in', side: 'right', y: 300, mode: 'open', to: 'q-out' },
              { type: 'wallPipe', id: 'q-out', side: 'left', y: 120, mode: 'open' },
              // La niche de la cage : on n'y entre que par le tuyau.
              { type: 'wall', points: [130, 60, 130, 200] },
              { type: 'cage', bouletId: 'b1', x: 85, y: 125, hp: 2 },
              { type: 'bumper', x: 140, y: 330, r: 18 },
              { type: 'bumper', x: 250, y: 220, r: 18 },
              { type: 'coins', path: [200, 160, 300, 160], n: 3 },
              { type: 'coins', path: [330, 420, 330, 340], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Tire dans le tuyau', icon: 'steam' },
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
              { type: 'train', y: 150, y2: 310, bouletId: 'b2', hp: 10, period: 2.5, speed: 140 },
              { type: 'target', id: 'g-1', x: 90, y: 230, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 310, y: 230, variant: 'gauge' },
              { type: 'bumper', x: 200, y: 390, r: 18 },
              { type: 'coins', path: [150, 230, 250, 230], n: 3 },
              { type: 'coins', path: [70, 420, 70, 370], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Casse le wagon du boulet', icon: 'steam' },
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
        puzzles: [{ id: 'p-loco', kind: 'timed', targets: ['g-1', 'g-2', 'g-3'], window: 15 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-loco' },
              { type: 'wallPipe', id: 'l-jet', side: 'left', y: 330, mode: 'steam', period: 3.2, on: 1.1 },
              { type: 'target', id: 'g-1', x: 90, y: 220, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 310, y: 220, variant: 'gauge' },
              { type: 'target', id: 'g-3', x: 200, y: 140, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 310, y: 330, hp: 2 },
              { type: 'bumper', x: 200, y: 300, r: 18 },
              { type: 'jar', x: 60, y: 100, coins: 8 },
              { type: 'coins', path: [200, 420, 200, 360], n: 3 },
              { type: 'coins', path: [60, 420, 60, 390], n: 2 },
              { type: 'hint', x: 200, y: 440, text: '3 jauges en 15 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
