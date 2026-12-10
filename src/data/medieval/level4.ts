import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 4 : « Le Donjon ».
 * Nouvelle mécanique : les ARBALÉTRIERS. Postés en hauteur, ils visent le
 * boulet (une ligne de mire rouge le trahit) puis tirent un carreau qui le
 * dévie violemment. Fragiles : deux coups suffisent… s'il on les atteint.
 *
 *   1   Le Chemin de Garde    deux arbalétriers, une tornade magique pour monter
 *   2   Les Meurtrières       un arbalétrier, un chevalier, et le geôlier
 *                             libéré par le bouton (sa clé ouvre la sortie)
 *   3A  La Tour Noire basse ┐
 *   3B  La Tour Noire haute ┘ ascension : arbalétrier et soldat
 *   4   La Salle du Trône     le seigneur du donjon et sa garde → portail
 */
export function medieval4(): LevelDef {
  return {
    id: 'medieval-4',
    name: 'Le Donjon',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'Le Chemin de Garde',
        kind: 'puzzle',
        ambience: 'dungeon',
        puzzles: [{ id: 'p-chemin', kind: 'all', targets: ['arbalete-1a', 'arbalete-1b'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-chemin' },
            spawn: { x: 200, y: 320 },
            elements: [
              { type: 'crossbow', id: 'arbalete-1a', x: 90, y: 90, period: 4, hp: 4 },
              { type: 'crossbow', id: 'arbalete-1b', x: 310, y: 90, period: 4.6, hp: 4 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 90, hp: 2 },
              { type: 'bumper', x: 110, y: 260, r: 18 },
              { type: 'bumper', x: 290, y: 260, r: 18 },
              // Tornade magique : elle avale le boulet et le relance vers les créneaux.
              { type: 'vortex', x: 200, y: 360, out: -90, power: 1250 },
              { type: 'hint', x: 200, y: 460, text: 'Abats les arbalétriers', icon: 'bow' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Meurtrières',
        kind: 'puzzle',
        ambience: 'dungeon',
        checkpoint: true,
        puzzles: [{ id: 'p-meurtrieres', kind: 'all', targets: ['arbalete-2', 'cle-cachot', 'chevalier-noir'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-meurtrieres' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'crossbow', id: 'arbalete-2', x: 320, y: 80, period: 4, hp: 4 },
              // Le geôlier sort du cachot quand on frappe le bouton ; sa clé ouvre l'escalier.
              { type: 'sideGate', id: 'cachot', side: 'left', y: 200 },
              { type: 'gateButton', id: 'cachot', x: 300, y: 200 },
              { type: 'roamer', id: 'geolier', x: 60, y: 100, w: 280, h: 220, hp: 12, speed: 150, gate: 'cachot', key: 'cle-cachot' },
              { type: 'swordsman', id: 'chevalier-noir', x: 200, y: 280, dx: 90, hp: 12 },
              { type: 'cage', bouletId: 'b2', x: 70, y: 90, hp: 2 },
              { type: 'bumper', x: 90, y: 370, r: 16 },
              { type: 'bumper', x: 310, y: 370, r: 16 },
              { type: 'hint', x: 200, y: 470, text: 'Le geôlier a la clé', icon: 'key' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Tour Noire',
        kind: 'ascent',
        ambience: 'dungeon',
        checkpoint: true,
        puzzles: [{ id: 'p-tour', kind: 'all', targets: ['arbalete-3', 'sentinelle'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-tour' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'crossbow', id: 'arbalete-3', x: 90, y: 80, period: 3.6, hp: 4 },
              { type: 'guard', id: 'sentinelle', x: 200, y: 220, dx: 120, period: 5, hp: 8 },
              { type: 'totem', x: 90, y: 360 },
              { type: 'totem', x: 310, y: 360 },
              { type: 'hint', x: 200, y: 470, text: 'Deux gardiens à l’escalier', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'cage', bouletId: 'b3', x: 300, y: 100, hp: 2 },
              { type: 'bumper', x: 150, y: 160 },
              { type: 'bumper', x: 250, y: 240, r: 18 },
              { type: 'crackedWall', x1: 240, y1: 170, x2: 360, y2: 170, hp: 2 },
              { type: 'totem', x: 120, y: 340 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'La Salle du Trône',
        kind: 'puzzle',
        ambience: 'dungeon',
        checkpoint: true,
        puzzles: [{ id: 'p-trone', kind: 'all', targets: ['seigneur', 'arbalete-4a', 'arbalete-4b'] }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-trone' },
              { type: 'swordsman', id: 'seigneur', x: 200, y: 200, dx: 100, hp: 20 },
              { type: 'crossbow', id: 'arbalete-4a', x: 70, y: 120, period: 4.2, hp: 4 },
              { type: 'crossbow', id: 'arbalete-4b', x: 330, y: 120, period: 4.8, hp: 4 },
              { type: 'forge', x: 160, y: 400, w: 80, h: 60 },
              { type: 'cage', bouletId: 'b4', x: 210, y: 300, hp: 3 },
              { type: 'bumper', x: 320, y: 320, r: 16 },
              { type: 'hint', x: 200, y: 370, text: 'Le seigneur a 10 PV', icon: 'sword' },
            ],
          },
        ],
      },
    ],
  };
}
