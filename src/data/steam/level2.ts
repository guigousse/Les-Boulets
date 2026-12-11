import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 2 : « Les Tuyauteries ».
 * Nouvelle mécanique : les TUBES PNEUMATIQUES. Une bouche aspire le boulet,
 * qui file dans le tube et ressort par la bouche jumelle, propulsé dans la
 * direction de son bec. Certains recoins ne s'atteignent que par un tube.
 *
 *   1   La Salle des Tubes    un tube mène au réduit du manomètre, un autre en ressort
 *   2   Le Collecteur         même chose de l'autre côté, avec un second manomètre
 *   3A  La Colonne Montante ┐
 *   3B  Le Réservoir        ┘ ascension : un tube monte droit à la salle du dessus
 *   4   La Station de Pompage 3 manomètres en 20 s ; un tube lance vers le haut
 */
export function steam2(): LevelDef {
  return {
    id: 'steam-2',
    name: 'Les Tuyauteries',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'La Salle des Tubes',
        kind: 'puzzle',
        ambience: 'pipes',
        puzzles: [{ id: 'p-tubes', kind: 'all', targets: ['jauge-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-tubes' },
            spawn: { x: 220, y: 230 },
            elements: [
              // Réduit du manomètre : on n'y entre que par le tube.
              { type: 'wall', points: [20, 160, 128, 204, 128, 20] },
              { type: 'target', id: 'jauge-1', x: 72, y: 112, variant: 'gauge' },
              { type: 'pipe', id: 'n-drop', x: 100, y: 52, out: 100, power: 250 },
              { type: 'pipe', id: 'n-out', x: 108, y: 184, out: 0, to: 'h-out', via: [150, 184, 150, 50] },
              { type: 'pipe', id: 'h-out', x: 200, y: 50, out: 115, power: 300 },
              { type: 'pipe', id: 'h-in', x: 250, y: 330, out: -90, to: 'n-drop', via: [250, 240, 180, 240, 180, 30, 100, 30] },
              { type: 'cage', bouletId: 'b1', x: 250, y: 170, hp: 2 },
              { type: 'bumper', x: 160, y: 310, r: 18 },
              { type: 'bumper', x: 330, y: 360, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Le tube t’emmène au manomètre', icon: 'pipe' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Le Collecteur',
        kind: 'puzzle',
        ambience: 'pipes',
        checkpoint: true,
        puzzles: [{ id: 'p-collecteur', kind: 'all', targets: ['jauge-2', 'jauge-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-collecteur' },
            spawn: { x: 180, y: 240 },
            elements: [
              { type: 'wall', points: [380, 160, 272, 204, 272, 20] },
              { type: 'target', id: 'jauge-2', x: 328, y: 112, variant: 'gauge' },
              { type: 'pipe', id: 'n2-drop', x: 300, y: 52, out: 80, power: 250 },
              { type: 'pipe', id: 'n2-out', x: 292, y: 184, out: 180, to: 'h2-out', via: [250, 184, 250, 50] },
              { type: 'pipe', id: 'h2-out', x: 200, y: 50, out: 70, power: 300 },
              { type: 'pipe', id: 'h2-in', x: 140, y: 340, out: -90, to: 'n2-drop', via: [140, 250, 220, 250, 220, 30, 300, 30] },
              { type: 'target', id: 'jauge-3', x: 170, y: 150, variant: 'gauge' },
              { type: 'cage', bouletId: 'b2', x: 100, y: 300, hp: 2 },
              { type: 'bumper', x: 250, y: 320, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Chaque tube a sa sortie', icon: 'pipe' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Colonne Montante',
        kind: 'ascent',
        ambience: 'pipes',
        checkpoint: true,
        puzzles: [{ id: 'p-montee', kind: 'all', targets: ['jauge-4', 'jauge-5'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-montee' },
            spawn: { x: 200, y: 200 },
            elements: [
              // Raccourci : ce tube monte droit dans la salle du dessus.
              { type: 'pipe', id: 'up-in', x: 110, y: 270, out: -90, to: 'up-out', via: [110, 40, 60, 40, 60, -620, 200, -620] },
              { type: 'target', id: 'jauge-4', x: 250, y: 110, variant: 'gauge' },
              { type: 'target', id: 'jauge-5', x: 140, y: 110, variant: 'gauge' },
              { type: 'bumper', x: 220, y: 300, r: 18 },
              { type: 'totem', x: 300, y: 380 },
              { type: 'hint', x: 200, y: 470, text: 'Un tube monte à l’étage', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'pipe', id: 'up-out', x: 200, y: 80, out: 0, power: 450 },
              { type: 'cage', bouletId: 'b3', x: 320, y: 120, hp: 2 },
              { type: 'bumper', x: 150, y: 250, r: 18 },
              { type: 'totem', x: 260, y: 320 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Station de Pompage',
        kind: 'puzzle',
        ambience: 'factory',
        checkpoint: true,
        puzzles: [{ id: 'p-pompe', kind: 'timed', targets: ['jauge-6', 'jauge-7', 'jauge-8'], window: 20 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-pompe' },
              { type: 'pipe', id: 'pp-in', x: 310, y: 370, out: -90, to: 'pp-out', via: [355, 370, 355, 300, 50, 300, 50, 260] },
              { type: 'pipe', id: 'pp-out', x: 60, y: 250, out: -60, power: 1150 },
              { type: 'target', id: 'jauge-6', x: 300, y: 120, variant: 'gauge' },
              { type: 'target', id: 'jauge-7', x: 200, y: 190, variant: 'gauge' },
              { type: 'target', id: 'jauge-8', x: 120, y: 120, variant: 'gauge' },
              { type: 'cage', bouletId: 'b4', x: 330, y: 230, hp: 3 },
              { type: 'bumper', x: 180, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Trois manomètres en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
