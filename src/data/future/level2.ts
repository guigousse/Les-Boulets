import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 2 : « Les Serres Lunaires ».
 * Nouvelle mécanique : les CHAMPS DE FORCE. Ces barrières d'énergie
 * s'allument et s'éteignent en rythme (elles grésillent avant de revenir) :
 * on passe quand elles tombent, et elles ne se rallument jamais sur le boulet.
 *
 *   1   La Serre d'Entrée     une barrière garde les nœuds
 *   2   Le Dôme               un dôme d'énergie enferme un nœud
 *   3A  Les Allées        ┐
 *   3B  La Pépinière      ┘   ascension : deux champs alternés, une niche fermée
 *   4   Le Jardin de Cristal  3 nœuds en 20 s, chacun sous sa barrière
 */
export function future2(): LevelDef {
  return {
    id: 'future-2',
    name: 'Les Serres Lunaires',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'La Serre d’Entrée',
        kind: 'puzzle',
        ambience: 'greenhouse',
        puzzles: [{ id: 'p-serre', kind: 'all', targets: ['noeud-1', 'noeud-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'left', requires: 'p-serre' },
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'forceField', x1: 110, y1: 200, x2: 290, y2: 200, period: 3, on: 1.6 },
              { type: 'target', id: 'noeud-1', x: 155, y: 110, variant: 'node' },
              { type: 'target', id: 'noeud-2', x: 255, y: 110, variant: 'node' },
              { type: 'cage', bouletId: 'b1', x: 320, y: 300, hp: 2 },
              { type: 'bumper', x: 90, y: 320, r: 18 },
              { type: 'bumper', x: 200, y: 340, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Passe quand le champ s’éteint', icon: 'laser' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Le Dôme',
        kind: 'puzzle',
        ambience: 'greenhouse',
        checkpoint: true,
        puzzles: [{ id: 'p-dome', kind: 'all', targets: ['noeud-3', 'noeud-4'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'right', requires: 'p-dome' },
            spawn: { x: 200, y: 280 },
            elements: [
              { type: 'wall', points: [140, 200, 140, 70] },
              { type: 'wall', points: [260, 200, 260, 70] },
              { type: 'forceField', x1: 140, y1: 200, x2: 260, y2: 200, period: 3.2, on: 1.8 },
              { type: 'target', id: 'noeud-3', x: 200, y: 110, variant: 'node' },
              { type: 'target', id: 'noeud-4', x: 80, y: 160, variant: 'node' },
              { type: 'cage', bouletId: 'b2', x: 320, y: 320, hp: 2 },
              { type: 'bumper', x: 120, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Un dôme d’énergie', icon: 'laser' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Les Allées',
        kind: 'ascent',
        ambience: 'greenhouse',
        checkpoint: true,
        puzzles: [{ id: 'p-allees', kind: 'all', targets: ['noeud-5', 'noeud-6'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left', requires: 'p-allees' },
            spawn: { x: 200, y: 280 },
            elements: [
              { type: 'forceField', x1: 110, y1: 250, x2: 190, y2: 210, period: 3, on: 1.5 },
              { type: 'forceField', x1: 210, y1: 210, x2: 290, y2: 250, period: 3, on: 1.5, phase: 1.5 },
              { type: 'target', id: 'noeud-5', x: 150, y: 110, variant: 'node' },
              { type: 'target', id: 'noeud-6', x: 270, y: 110, variant: 'node' },
              { type: 'bumper', x: 200, y: 340, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Deux champs alternés', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'right' },
            elements: [
              { type: 'wall', points: [160, 20, 160, 170] },
              { type: 'forceField', x1: 20, y1: 170, x2: 160, y2: 170, period: 3, on: 1.6 },
              { type: 'cage', bouletId: 'b3', x: 90, y: 95, hp: 2 },
              { type: 'bumper', x: 240, y: 220, r: 18 },
              { type: 'bumper', x: 150, y: 320, r: 18 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Jardin de Cristal',
        kind: 'puzzle',
        ambience: 'greenhouse',
        checkpoint: true,
        puzzles: [{ id: 'p-jardin', kind: 'timed', targets: ['noeud-7', 'noeud-8', 'noeud-9'], window: 20 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 290 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-jardin' },
              { type: 'forceField', x1: 50, y1: 195, x2: 135, y2: 195, period: 3, on: 1.5 },
              { type: 'forceField', x1: 155, y1: 240, x2: 245, y2: 240, period: 3, on: 1.5, phase: 1 },
              { type: 'forceField', x1: 265, y1: 195, x2: 350, y2: 195, period: 3, on: 1.5, phase: 2 },
              { type: 'target', id: 'noeud-7', x: 90, y: 150, variant: 'node' },
              { type: 'target', id: 'noeud-8', x: 200, y: 195, variant: 'node' },
              { type: 'target', id: 'noeud-9', x: 310, y: 150, variant: 'node' },
              { type: 'cage', bouletId: 'b4', x: 320, y: 330, hp: 3 },
              { type: 'bumper', x: 110, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Trois nœuds en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
