import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 3 : « La Lice ».
 * Nouvelle mécanique : les CHEVALIERS À L'ÉPÉE. Quand le boulet passe à leur
 * portée, ils lèvent l'épée (on a une demi-seconde pour le voir venir) puis
 * frappent : le boulet est projeté n'importe où, très vite. Ils encaissent
 * beaucoup : il faut du combo… ou du feu.
 *
 *   1   Le Champ Clos         un chevalier
 *   2   Les Écuries           un chevalier et un soldat, une forge dans le coin
 *   3A  La Tribune basse  ┐
 *   3B  La Tribune haute  ┘   ascension : le chevalier garde l'escalier
 *   4   Le Grand Tournoi      deux chevaliers et un brasero → portail
 */
export function medieval3(): LevelDef {
  return {
    id: 'medieval-3',
    name: 'La Lice',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'Le Champ Clos',
        kind: 'puzzle',
        ambience: 'joust',
        puzzles: [{ id: 'p-champ', kind: 'all', targets: ['chevalier-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-champ' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'swordsman', id: 'chevalier-1', x: 200, y: 190, dx: 100, hp: 5 },
              { type: 'cage', bouletId: 'b1', x: 80, y: 80, hp: 2 },
              { type: 'bumper', x: 100, y: 330, r: 18 },
              { type: 'bumper', x: 300, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 460, text: 'Gare à son épée !', icon: 'sword' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Écuries',
        kind: 'puzzle',
        ambience: 'joust',
        checkpoint: true,
        puzzles: [{ id: 'p-ecuries', kind: 'all', targets: ['chevalier-2', 'ecuyer'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-ecuries' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'swordsman', id: 'chevalier-2', x: 200, y: 140, dx: 110, hp: 6 },
              { type: 'guard', id: 'ecuyer', x: 200, y: 270, dx: 90, period: 4, hp: 3 },
              { type: 'forge', x: 300, y: 380, w: 70, h: 60 },
              { type: 'cage', bouletId: 'b2', x: 70, y: 90, hp: 2 },
              { type: 'bumper', x: 90, y: 360, r: 16 },
              { type: 'hint', x: 200, y: 470, text: 'En feu, tu frappes double', icon: 'fire' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Tribune',
        kind: 'ascent',
        ambience: 'joust',
        checkpoint: true,
        puzzles: [{ id: 'p-tribune', kind: 'all', targets: ['chevalier-3'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-tribune' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'swordsman', id: 'chevalier-3', x: 200, y: 170, dx: 120, hp: 6 },
              { type: 'bumper', x: 90, y: 300, r: 16 },
              { type: 'bumper', x: 310, y: 300, r: 16 },
              { type: 'totem', x: 200, y: 380 },
              { type: 'hint', x: 200, y: 470, text: 'Le chevalier garde l’escalier', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 300, y: 110, hp: 2 },
              { type: 'bumper', x: 150, y: 150 },
              { type: 'bumper', x: 240, y: 240, r: 18 },
              { type: 'totem', x: 120, y: 330 },
              { type: 'totem', x: 290, y: 330 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Grand Tournoi',
        kind: 'puzzle',
        ambience: 'joust',
        checkpoint: true,
        puzzles: [{ id: 'p-tournoi', kind: 'all', targets: ['chevalier-4a', 'chevalier-4b', 'br-tournoi'] }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-tournoi' },
              { type: 'swordsman', id: 'chevalier-4a', x: 120, y: 180, dx: 70, hp: 7 },
              { type: 'swordsman', id: 'chevalier-4b', x: 280, y: 260, dx: 70, hp: 7 },
              { type: 'forge', x: 160, y: 400, w: 80, h: 60 },
              { type: 'target', id: 'br-tournoi', x: 330, y: 110, variant: 'brazier' },
              { type: 'cage', bouletId: 'b4', x: 70, y: 300, hp: 3 },
              { type: 'hint', x: 200, y: 370, text: 'Deux chevaliers et le brasero', icon: 'sword' },
            ],
          },
        ],
      },
    ],
  };
}
