import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 2 : « Les Tuyauteries ». Tuyaux qui aspirent, tuyaux qui
 * crachent, et un premier engrenage chargé de pièces.
 *   1  Le Collecteur   un tuyau aspire le boulet et le recrache en face
 *   2  La Colonne      un engrenage et deux jets alternés
 *   3  Le Réservoir    un tuyau mène aux jauges
 */
export function steam2(): LevelDef {
  return {
    id: 'steam-2',
    name: 'Les Tuyauteries',
    parTime: 180,
    sections: [
      {
        id: 's1',
        name: 'Le Collecteur',
        kind: 'puzzle',
        ambience: 'pipes',
        puzzles: [{ id: 'p-jauge', kind: 'all', targets: ['g-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-jauge' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wallPipe', id: 'c-asp', side: 'right', y: 330, mode: 'suck', to: 'c-out', period: 3.6, on: 1.4 },
              { type: 'wallPipe', id: 'c-out', side: 'left', y: 150, mode: 'open' },
              { type: 'target', id: 'g-1', x: 300, y: 120, variant: 'gauge' },
              { type: 'cage', bouletId: 'b1', x: 190, y: 160, hp: 2 },
              { type: 'bumper', x: 130, y: 320, r: 18 },
              { type: 'coins', path: [250, 420, 250, 300], n: 4 },
              { type: 'coins', path: [70, 300, 70, 230], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Le tuyau t’aspire', icon: 'steam' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Colonne',
        kind: 'puzzle',
        ambience: 'pipes',
        checkpoint: true,
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'gear', x: 210, y: 250, r: 46, speed: 0.25, coins: 4 },
              { type: 'wallPipe', id: 'k-jet-l', side: 'left', y: 390, mode: 'steam', period: 3.4, on: 1.1 },
              { type: 'wallPipe', id: 'k-jet-r', side: 'right', y: 170, mode: 'steam', period: 3.4, on: 1.1, phase: 1.7 },
              { type: 'cage', bouletId: 'b2', x: 90, y: 150, hp: 2 },
              { type: 'bumper', x: 300, y: 340, r: 20 },
              { type: 'coins', path: [60, 330, 60, 250], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'L’engrenage tourne', icon: 'steam' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Réservoir',
        kind: 'puzzle',
        ambience: 'boiler',
        checkpoint: true,
        puzzles: [{ id: 'p-jauges', kind: 'all', targets: ['g-1', 'g-2'] }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-jauges' },
              { type: 'wallPipe', id: 'r-in', side: 'left', y: 410, mode: 'open', to: 'r-out' },
              { type: 'wallPipe', id: 'r-out', side: 'right', y: 140, mode: 'open' },
              { type: 'target', id: 'g-1', x: 230, y: 130, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 100, y: 240, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 270, y: 290, hp: 2 },
              { type: 'jar', x: 160, y: 340, coins: 8 },
              { type: 'coins', path: [320, 420, 320, 360], n: 3 },
              { type: 'coins', path: [60, 360, 60, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Le tuyau mène aux jauges', icon: 'steam' },
            ],
          },
        ],
      },
    ],
  };
}
