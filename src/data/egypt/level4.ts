import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 4 : « L'Obélisque Brisé ».
 * Nouvelle mécanique : les SABLIERS et les PORTES DE SABLE. Un coup retourne
 * le sablier : les dalles qui portent son nom s'enfoncent tant que le sable
 * coule, puis remontent. Fermées, elles arrêtent le boulet qui monte mais le
 * laissent toujours retomber : on n'est jamais enfermé.
 *
 *   1   La Chambre du Sablier   le sablier ouvre la chambre du boulet captif
 *   2   La Salle des Portes      deux sabliers, deux chambres : le boulet à gauche, la sortie à droite
 *   3A  Fût bas          ┐
 *   3B  Fût haut         ┘      ascension : chaque passage vers le haut est fermé par une dalle
 *   4   L'Obélisque               3 yeux en 22 s, dont un dans une chambre à ouvrir → portail
 */
export function egypt4(): LevelDef {
  return {
    id: 'egypt-4',
    name: 'L’Obélisque Brisé',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'La Chambre du Sablier',
        kind: 'puzzle',
        ambience: 'desert',
        puzzles: [{ id: 'p-chambre', kind: 'all', targets: ['ob-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-chambre' },
            spawn: { x: 250, y: 240 },
            elements: [
              { type: 'wall', points: [172, 20, 172, 200] },
              { type: 'sandGate', id: 'sablier', x1: 22, y1: 200, x2: 170, y2: 200 },
              { type: 'cage', bouletId: 'b1', x: 80, y: 120, hp: 2 },
              { type: 'target', id: 'ob-1', x: 130, y: 60, variant: 'eye' },
              { type: 'hourglass', id: 'sablier', x: 280, y: 330, time: 7 },
              { type: 'bumper', x: 265, y: 160, r: 20 },
              { type: 'bumper', x: 170, y: 320, r: 18 },
              { type: 'hint', x: 200, y: 460, text: 'Le sablier ouvre la dalle', icon: 'hourglass' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Salle des Portes',
        kind: 'puzzle',
        ambience: 'desert',
        checkpoint: true,
        rooms: [
          {
            id: '2',
            label: '2',
            // La sortie est au fond de la chambre de droite.
            exit: { side: 'right' },
            spawn: { x: 200, y: 240 },
            elements: [
              { type: 'wall', points: [110, 20, 110, 190] },
              { type: 'sandGate', id: 'porte-g', x1: 22, y1: 190, x2: 108, y2: 190 },
              { type: 'wall', points: [290, 20, 290, 190] },
              { type: 'sandGate', id: 'porte-d', x1: 292, y1: 190, x2: 378, y2: 190 },
              { type: 'cage', bouletId: 'b2', x: 64, y: 110, hp: 2 },
              { type: 'hourglass', id: 'porte-g', x: 290, y: 330, time: 7 },
              { type: 'hourglass', id: 'porte-d', x: 110, y: 330, time: 8 },
              { type: 'target', id: 'sp-1', x: 200, y: 110, variant: 'ankh' },
              { type: 'bumper', x: 200, y: 240, r: 18 },
              { type: 'hint', x: 200, y: 460, text: 'Chaque sablier, sa porte', icon: 'hourglass' },
            ],
          },
        ],
        puzzles: [{ id: 'p-portes', kind: 'all', targets: ['sp-1'] }],
      },
      {
        id: 's3',
        name: 'Le Fût de l’Obélisque',
        kind: 'ascent',
        ambience: 'sunset',
        checkpoint: true,
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 260, y: 220 },
            elements: [
              { type: 'wall', points: [150, 20, 150, 150] },
              { type: 'sandGate', id: 'fut-bas', x1: 22, y1: 150, x2: 148, y2: 150 },
              { type: 'hourglass', id: 'fut-bas', x: 290, y: 270, time: 6 },
              { type: 'cage', bouletId: 'b3', x: 300, y: 110, hp: 2 },
              { type: 'bumper', x: 200, y: 220 },
              { type: 'totem', x: 120, y: 330 },
              { type: 'hint', x: 200, y: 460, text: 'Ouvre et monte !', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'right' },
            elements: [
              { type: 'wall', points: [250, 20, 250, 150] },
              { type: 'sandGate', id: 'fut-haut', x1: 252, y1: 150, x2: 378, y2: 150 },
              { type: 'hourglass', id: 'fut-haut', x: 110, y: 270, time: 6 },
              { type: 'bumper', x: 200, y: 220 },
              { type: 'jammer', x: 200, y: 340, dx: 90, dy: 0, period: 4 },
              { type: 'totem', x: 300, y: 330 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'L’Obélisque',
        kind: 'puzzle',
        ambience: 'tomb',
        checkpoint: true,
        puzzles: [{ id: 'p-obelisque', kind: 'timed', targets: ['o-1', 'o-2', 'o-3'], window: 22 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 260, y: 250 },
            elements: [
              { type: 'portal', x: 270, y: 82, requires: 'p-obelisque' },
              { type: 'wall', points: [172, 20, 172, 190] },
              { type: 'sandGate', id: 'obelisque', x1: 22, y1: 190, x2: 170, y2: 190 },
              { type: 'target', id: 'o-1', x: 95, y: 95, variant: 'eye' },
              { type: 'hourglass', id: 'obelisque', x: 120, y: 330, time: 8 },
              { type: 'target', id: 'o-2', x: 330, y: 190, variant: 'eye' },
              { type: 'target', id: 'o-3', x: 300, y: 340, variant: 'eye' },
              { type: 'cage', bouletId: 'b4', x: 215, y: 270, hp: 3 },
              { type: 'bumper', x: 235, y: 180, r: 18 },
              { type: 'hint', x: 200, y: 460, text: '3 yeux en 22 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
