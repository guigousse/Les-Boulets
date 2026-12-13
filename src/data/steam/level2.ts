import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 4 — Niveau 2 : « Les Tuyauteries ». Tuyaux qui aspirent, tuyaux qui
 * crachent, un premier engrenage chargé de pièces et la première rampe.
 *   1  Le Collecteur   un tuyau aspire le boulet jusque dans la niche de la jauge ;
 *                      l'autre jauge au fond d'une conduite brûlante
 *   2  La Colonne      nouveauté : la rampe. Y entrer bien droit ouvre la
 *                      sortie ; l'engrenage monte-charge mène à la cage
 *   3  Le Réservoir    le portail est muré : un seul tuyau (aller-retour) y mène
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
        puzzles: [{ id: 'p-jauge', kind: 'all', targets: ['g-1', 'g-2'] }],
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
              ...lane('g-2', 252, 192, 292, 60, 'gauge', { deadlyTop: 40 }),
              { type: 'cage', bouletId: 'b1', x: 230, y: 95, hp: 2 },
              { type: 'bumper', x: 150, y: 320, r: 18 },
              { type: 'coins', path: [250, 420, 250, 300], n: 4 },
              { type: 'coins', path: [290, 140, 330, 110], n: 3 },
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
        puzzles: [{ id: 'p-colonne', kind: 'all', targets: ['rp'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-colonne' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'gear', x: 270, y: 300, r: 70, speed: 0.15, coins: 3 },
              { type: 'wallPipe', id: 'k-jet-l', side: 'left', y: 380, mode: 'steam', period: 3.4, on: 1.1 },
              // La première rampe : il faut y entrer bien droit, et vite.
              { type: 'ramp', id: 'rp', x: 115, y: 290, angle: -90, path: [115, 150, 150, 80, 230, 60, 300, 80] },
              { type: 'cage', bouletId: 'b2', x: 330, y: 150, hp: 2 },
              { type: 'coins', path: [180, 170, 250, 140], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Monte la rampe', icon: 'ramp' },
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
              // Le portail est ouvert, mais muré en haut au centre : seul le tuyau
              // du plafond, au-dessus de lui, y mène (fond en V : on ne s'y coince pas).
              // Tous les tuyaux sont aller-retour.
              { type: 'portal', x: 200, y: 150 },
              { type: 'wall', points: [120, 20, 120, 140, 200, 192, 280, 140, 280, 20] },
              { type: 'wallPipe', id: 'p-mur-g', side: 'left', y: 210, mode: 'open', to: 'p-portail' },
              { type: 'wallPipe', id: 'p-portail', side: 'top', x: 200, mode: 'open' },
              { type: 'wallPipe', id: 'p-mur-d', side: 'right', y: 300, mode: 'open', to: 'p-haut-g' },
              { type: 'wallPipe', id: 'p-haut-g', side: 'top', x: 85, mode: 'open' },
              { type: 'wallPipe', id: 'p-bas-g', side: 'left', y: 330, mode: 'open', to: 'p-haut-d' },
              { type: 'wallPipe', id: 'p-haut-d', side: 'top', x: 315, mode: 'open' },
              { type: 'cage', bouletId: 'b3', x: 200, y: 260, hp: 2 },
              { type: 'bumper', x: 200, y: 370, r: 18 },
              { type: 'jar', x: 60, y: 140, coins: 8 },
              { type: 'coins', path: [330, 250, 330, 180], n: 3 },
              { type: 'coins', path: [110, 300, 110, 240], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Trouve le bon tuyau', icon: 'steam' },
            ],
          },
        ],
      },
    ],
  };
}
