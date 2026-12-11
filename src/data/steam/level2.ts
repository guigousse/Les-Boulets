import type { LevelDef } from '../types';
import { climb, loop } from '../ramps';

/**
 * Ère 4 — Niveau 2 : « Les Tuyauteries ». Nouveauté : les rampes. Un tir
 * franc dans la bouche fait monter le boulet sur le tablier, au-dessus de
 * la table ; chaque passage compte comme une cible.
 *   1  Le Collecteur   une rampe en boucle ouvre la sortie
 *   2  La Colonne      une rampe d'ascension, raccourci vers le haut
 *   3  Le Réservoir    un rail et une jauge ouvrent le portail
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
        puzzles: [{ id: 'p-rampe', kind: 'all', targets: ['r-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-rampe' },
            spawn: { x: 200, y: 340 },
            elements: [
              loop(130, 330, 'right', { id: 'r-1' }),
              { type: 'cage', bouletId: 'b1', x: 230, y: 190, hp: 2 },
              { type: 'bumper', x: 250, y: 320, r: 18 },
              { type: 'coins', path: [130, 300, 130, 200], n: 3 },
              { type: 'coins', path: [340, 420, 340, 220], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Emprunte la rampe', icon: 'ramp' },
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
              climb(270, 330, 'left'),
              { type: 'cage', bouletId: 'b2', x: 140, y: 200, hp: 2 },
              { type: 'bumper', x: 130, y: 320, r: 20 },
              { type: 'coins', path: [270, 300, 270, 190], n: 3 },
              { type: 'coins', path: [60, 420, 60, 250], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'La rampe monte à gauche', icon: 'ramp' },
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
        puzzles: [{ id: 'p-rampes', kind: 'all', targets: ['r-1', 'g-1'] }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-rampes' },
              loop(110, 340, 'right', { id: 'r-1', top: 140, style: 'rail' }),
              { type: 'target', id: 'g-1', x: 200, y: 240, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 60, y: 140, hp: 2 },
              { type: 'jar', x: 200, y: 380, coins: 8 },
              { type: 'coins', path: [110, 310, 110, 220], n: 3 },
              { type: 'coins', path: [250, 330, 280, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'La rampe et la jauge', icon: 'ramp' },
            ],
          },
        ],
      },
    ],
  };
}
