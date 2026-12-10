import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 2 : « Les Greniers du Nil ».
 * Nouvelle mécanique : les TOURBILLONS DE SABLE. Un tourbillon happe le boulet,
 * le fait tourner deux fois puis le projette dans la direction de sa flèche :
 * un lanceur qu'on vise en y envoyant le boulet.
 *
 *   1   L'Aire de Battage      un tourbillon lance droit vers la cage
 *   2   Les Greniers            un grenier en hauteur : le tourbillon y jette le boulet, la lucarne le rend
 *   3A  Silo bas          ┐
 *   3B  Silo haut         ┘    ascension : un tourbillon lance vers l'ouverture du plafond
 *   4   La Crue                 3 lotus en 18 s, deux tourbillons, un courant du Nil → portail
 */
export function egypt2(): LevelDef {
  return {
    id: 'egypt-2',
    name: 'Les Greniers du Nil',
    parTime: 230,
    sections: [
      {
        id: 's1',
        name: 'L’Aire de Battage',
        kind: 'puzzle',
        ambience: 'nile',
        puzzles: [{ id: 'p-aire', kind: 'all', targets: ['l-l', 'l-r'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-aire' },
            spawn: { x: 130, y: 220 },
            elements: [
              { type: 'vortex', x: 200, y: 360, out: -90, power: 1250 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 110, hp: 2 },
              { type: 'target', id: 'l-l', x: 95, y: 170, variant: 'lotus' },
              { type: 'target', id: 'l-r', x: 305, y: 170, variant: 'lotus' },
              { type: 'bumper', x: 120, y: 280, r: 18 },
              { type: 'bumper', x: 280, y: 280, r: 18 },
              { type: 'hint', x: 200, y: 460, text: 'Le tourbillon te projette', icon: 'vortex' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Greniers',
        kind: 'puzzle',
        ambience: 'nile',
        checkpoint: true,
        puzzles: [{ id: 'p-grenier', kind: 'all', targets: ['gr-in', 'gr-out'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-grenier' },
            spawn: { x: 220, y: 240 },
            elements: [
              // Grenier en haut à droite : son plancher penche vers une lucarne
              // basse, par où le grain (et le boulet) ressort. Le tourbillon y jette le boulet.
              { type: 'wall', points: [236, 20, 236, 118] },
              { type: 'wall', points: [378, 132, 262, 178] },
              { type: 'vortex', x: 110, y: 300, out: -50, power: 1200 },
              { type: 'cage', bouletId: 'b2', x: 305, y: 70, hp: 2 },
              { type: 'target', id: 'gr-in', x: 350, y: 100, variant: 'lotus' },
              { type: 'target', id: 'gr-out', x: 90, y: 120, variant: 'lotus' },
              { type: 'bumper', x: 200, y: 250, r: 18 },
              { type: 'totem', x: 300, y: 330 },
              { type: 'hint', x: 200, y: 460, text: 'Un tourbillon pour le grenier', icon: 'vortex' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Les Silos',
        kind: 'ascent',
        ambience: 'desert',
        checkpoint: true,
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right' },
            spawn: { x: 160, y: 220 },
            elements: [
              // Lanceur vers l'ouverture du plafond, à droite.
              { type: 'vortex', x: 310, y: 330, out: -82, power: 1350 },
              { type: 'bumper', x: 140, y: 170 },
              { type: 'bumper', x: 220, y: 260, r: 18 },
              { type: 'totem', x: 120, y: 330 },
              { type: 'hint', x: 200, y: 460, text: 'Vise le tourbillon', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'vortex', x: 90, y: 320, out: -98, power: 1350 },
              { type: 'cage', bouletId: 'b3', x: 290, y: 110, hp: 2 },
              { type: 'bumper', x: 200, y: 180 },
              { type: 'jammer', x: 220, y: 290, dx: 70, dy: 0, period: 4 },
              { type: 'totem', x: 300, y: 340 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Crue',
        kind: 'puzzle',
        ambience: 'nile',
        checkpoint: true,
        puzzles: [{ id: 'p-crue', kind: 'timed', targets: ['c-1', 'c-2', 'c-3'], window: 18 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-crue' },
              { type: 'current', x: 40, y: 200, w: 320, h: 44, dir: 'right', strength: 1300 },
              { type: 'vortex', x: 110, y: 360, out: -100, power: 1250 },
              { type: 'vortex', x: 290, y: 360, out: -80, power: 1250 },
              { type: 'target', id: 'c-1', x: 80, y: 120, variant: 'lotus' },
              { type: 'target', id: 'c-2', x: 320, y: 120, variant: 'lotus' },
              { type: 'target', id: 'c-3', x: 200, y: 300, variant: 'lotus' },
              { type: 'cage', bouletId: 'b4', x: 345, y: 290, hp: 3 },
              { type: 'hint', x: 200, y: 460, text: '3 lotus en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
