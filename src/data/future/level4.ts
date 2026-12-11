import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 4 : « La Ville Néon ».
 * Nouvelle mécanique : les ANNEAUX D'ACCÉLÉRATION. Le boulet qui en traverse
 * un file dans la direction de sa flèche, au moins à sa vitesse.
 * Reviennent du Moyen Âge : les ennemis à points de vie, devenus des drones
 * (soldats) et des tourelles (arbalétriers). Le combo fait les dégâts.
 *
 *   1   Le Boulevard          un anneau lance le boulet vers les nœuds
 *   2   Le Carrefour          deux anneaux, un drone à renverser
 *   3A  La Voie Express   ┐
 *   3B  Le Toit           ┘   ascension : une tourelle vise le boulet
 *   4   La Tour de Contrôle   drone, tourelle et deux nœuds → portail
 */
export function future4(): LevelDef {
  return {
    id: 'future-4',
    name: 'La Ville Néon',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Boulevard',
        kind: 'puzzle',
        ambience: 'neon',
        puzzles: [{ id: 'p-boulevard', kind: 'all', targets: ['noeud-1', 'noeud-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'left', requires: 'p-boulevard' },
            spawn: { x: 200, y: 250 },
            elements: [
              { type: 'booster', x: 200, y: 410, angle: -90 },
              { type: 'booster', x: 300, y: 260, angle: -120, power: 1200 },
              { type: 'target', id: 'noeud-1', x: 150, y: 80, variant: 'node' },
              { type: 'target', id: 'noeud-2', x: 270, y: 90, variant: 'node' },
              { type: 'cage', bouletId: 'b1', x: 100, y: 280, hp: 2 },
              { type: 'bumper', x: 200, y: 200, r: 18 },
              { type: 'hint', x: 200, y: 475, text: 'L’anneau te lance', icon: 'boost' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Le Carrefour',
        kind: 'puzzle',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [{ id: 'p-carrefour', kind: 'all', targets: ['drone-1', 'noeud-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'right', requires: 'p-carrefour' },
            spawn: { x: 200, y: 280 },
            elements: [
              { type: 'guard', id: 'drone-1', x: 200, y: 140, dx: 110, period: 5, hp: 15 },
              { type: 'booster', x: 95, y: 390, angle: -70 },
              { type: 'booster', x: 305, y: 390, angle: -110 },
              { type: 'target', id: 'noeud-3', x: 110, y: 250, variant: 'node' },
              { type: 'cage', bouletId: 'b2', x: 290, y: 290, hp: 2 },
              { type: 'bumper', x: 200, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 475, text: 'Renverse le drone', icon: 'guard' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Voie Express',
        kind: 'ascent',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [{ id: 'p-express', kind: 'all', targets: ['tourelle-1', 'noeud-4'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left', requires: 'p-express' },
            spawn: { x: 200, y: 260 },
            elements: [
              { type: 'crossbow', id: 'tourelle-1', x: 300, y: 90, period: 3.5, hp: 4 },
              { type: 'booster', x: 200, y: 420, angle: -95 },
              { type: 'target', id: 'noeud-4', x: 160, y: 150, variant: 'node' },
              { type: 'bumper', x: 280, y: 300, r: 18 },
              { type: 'hint', x: 200, y: 475, text: 'Une tourelle te vise', icon: 'bow' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'right' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 90, y: 110, hp: 2 },
              { type: 'booster', x: 290, y: 380, angle: -125 },
              { type: 'bumper', x: 220, y: 220, r: 18 },
              { type: 'totem', x: 140, y: 330 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Tour de Contrôle',
        kind: 'puzzle',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [{ id: 'p-tour', kind: 'all', targets: ['drone-2', 'tourelle-2', 'noeud-5', 'noeud-6'] }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 290 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-tour' },
              { type: 'guard', id: 'drone-2', x: 200, y: 170, dx: 90, period: 4.5, hp: 18 },
              { type: 'crossbow', id: 'tourelle-2', x: 320, y: 120, period: 3.5, hp: 4 },
              { type: 'target', id: 'noeud-5', x: 90, y: 260, variant: 'node' },
              { type: 'target', id: 'noeud-6', x: 310, y: 260, variant: 'node' },
              { type: 'booster', x: 200, y: 420, angle: -90 },
              { type: 'cage', bouletId: 'b4', x: 80, y: 110, hp: 3 },
              { type: 'hint', x: 200, y: 475, text: 'Drone, tourelle et deux nœuds', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
