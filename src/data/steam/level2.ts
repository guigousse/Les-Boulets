import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 2 : « Les Tuyauteries ». Tuyaux qui aspirent, tuyaux qui
 * crachent, et un premier engrenage chargé de pièces.
 *   1  Le Collecteur   un tuyau aspire le boulet jusque dans la niche de la jauge
 *   2  La Colonne      un engrenage monte-charge : éjecter au bon moment
 *   3  Le Réservoir    un tuyau mène à la jauge cachée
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
              { type: 'wallPipe', id: 'c-asp', side: 'right', y: 300, mode: 'suck', to: 'c-out', period: 3.6, on: 1.4 },
              { type: 'wallPipe', id: 'c-out', side: 'left', y: 120, mode: 'open' },
              { type: 'wall', points: [130, 60, 130, 200] },
              { type: 'target', id: 'g-1', x: 85, y: 125, variant: 'gauge' },
              { type: 'cage', bouletId: 'b1', x: 250, y: 170, hp: 2 },
              { type: 'bumper', x: 150, y: 320, r: 18 },
              { type: 'coins', path: [250, 420, 250, 300], n: 4 },
              { type: 'coins', path: [180, 120, 300, 100], n: 3 },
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
              { type: 'gear', x: 270, y: 300, r: 70, speed: 0.15, coins: 3 },
              { type: 'wallPipe', id: 'k-jet-l', side: 'left', y: 380, mode: 'steam', period: 3.4, on: 1.1 },
              { type: 'cage', bouletId: 'b2', x: 110, y: 140, hp: 2 },
              { type: 'bumper', x: 120, y: 290, r: 20 },
              { type: 'coins', path: [200, 160, 300, 120], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Éjecte vers la cage', icon: 'steam' },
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
              { type: 'wallPipe', id: 'r-in', side: 'left', y: 300, mode: 'open', to: 'r-out' },
              { type: 'wallPipe', id: 'r-out', side: 'right', y: 120, mode: 'open' },
              { type: 'wall', points: [270, 60, 270, 200] },
              { type: 'target', id: 'g-1', x: 315, y: 125, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 110, y: 170, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 260, y: 300, hp: 2 },
              { type: 'jar', x: 160, y: 340, coins: 8 },
              { type: 'coins', path: [320, 420, 320, 360], n: 3 },
              { type: 'coins', path: [60, 360, 60, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Une jauge est cachée', icon: 'steam' },
            ],
          },
        ],
      },
    ],
  };
}
