import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 2 : « Les Tuyauteries ». Tuyaux qui aspirent, tuyaux qui
 * crachent, et un premier engrenage chargé de pièces.
 *   1  Le Collecteur   un tuyau aspire le boulet jusque dans la niche de la jauge
 *   2  La Colonne      un engrenage monte-charge : éjecter au bon moment
 *   3  Le Réservoir    plein de tuyaux ; un seul mène au portail muré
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
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              // Le portail est ouvert, mais muré dans le coin : un seul tuyau y mène.
              // Chaque paire de tuyaux porte sa couleur : suivre la bonne.
              { type: 'portal', x: 305, y: 125 },
              { type: 'wall', points: [250, 20, 250, 175, 380, 175] },
              { type: 'wallPipe', id: 'a-in', side: 'left', y: 180, mode: 'open', to: 'a-out' },
              { type: 'wallPipe', id: 'a-out', side: 'right', y: 125, mode: 'open' },
              { type: 'wallPipe', id: 'b-in', side: 'right', y: 305, mode: 'open', to: 'b-out' },
              { type: 'wallPipe', id: 'b-out', side: 'left', y: 390, mode: 'open' },
              { type: 'wallPipe', id: 'c-in', side: 'left', y: 320, mode: 'open', to: 'c-out' },
              { type: 'wallPipe', id: 'c-out', side: 'right', y: 235, mode: 'open' },
              { type: 'wallPipe', id: 'd-in', side: 'right', y: 380, mode: 'open', to: 'd-out' },
              { type: 'wallPipe', id: 'd-out', side: 'left', y: 250, mode: 'open' },
              { type: 'cage', bouletId: 'b3', x: 190, y: 250, hp: 2 },
              { type: 'bumper', x: 200, y: 370, r: 18 },
              { type: 'jar', x: 110, y: 110, coins: 8 },
              { type: 'coins', path: [150, 170, 210, 120], n: 3 },
              { type: 'coins', path: [270, 330, 270, 250], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Suis la bonne couleur', icon: 'steam' },
            ],
          },
        ],
      },
    ],
  };
}
