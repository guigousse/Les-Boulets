import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 1 : « Les Remparts ».
 * Nouvelle mécanique : les SOLDATS. Ils ont des points de vie, patrouillent et
 * renvoient le boulet. Chaque coup retire autant de PV que le multiplicateur
 * de combo : faire monter le combo sur les bumpers avant d'attaquer, c'est
 * frapper plus fort. Un soldat renversé compte pour l'énigme.
 *
 *   1   Le Chemin de Ronde    un soldat à renverser
 *   2   La Barbacane          un soldat ; le bouton lève la herse du geôlier,
 *                             qui lâche la clé de la sortie
 *   3A  La Tour de Guet   ┐
 *   3B  Le Sommet         ┘   ascension : deux rondes croisées, la boue des douves
 *   4   La Cour d'Honneur     trois soldats dont un capitaine → portail
 */
export function medieval1(): LevelDef {
  return {
    id: 'medieval-1',
    name: 'Les Remparts',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Chemin de Ronde',
        kind: 'puzzle',
        ambience: 'rampart',
        puzzles: [{ id: 'p-ronde', kind: 'all', targets: ['soldat-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-ronde' },
            spawn: { x: 200, y: 320 },
            elements: [
              { type: 'guard', id: 'soldat-1', x: 200, y: 180, dx: 110, period: 5, hp: 6 },
              { type: 'cage', bouletId: 'b1', x: 80, y: 80, hp: 2 },
              { type: 'bumper', x: 110, y: 300, r: 18 },
              { type: 'bumper', x: 290, y: 300, r: 18 },
              { type: 'hint', x: 200, y: 460, text: 'Renverse le soldat', icon: 'guard' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Barbacane',
        kind: 'puzzle',
        ambience: 'rampart',
        checkpoint: true,
        puzzles: [{ id: 'p-barbacane', kind: 'all', targets: ['soldat-2a', 'cle-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-barbacane' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'guard', id: 'soldat-2a', x: 200, y: 110, dx: 120, period: 6, hp: 8 },
              // Le bouton lève la herse de droite : le geôlier sort et rôde,
              // la clé de la barbacane au cou.
              { type: 'sideGate', id: 'herse-2', side: 'right', y: 250 },
              { type: 'gateButton', id: 'herse-2', x: 200, y: 330 },
              { type: 'roamer', id: 'geolier-2', x: 60, y: 90, w: 280, h: 200, hp: 10, speed: 140, gate: 'herse-2', key: 'cle-2' },
              { type: 'bumper', x: 90, y: 340, r: 18 },
              { type: 'bumper', x: 310, y: 380, r: 18 },
              { type: 'cage', bouletId: 'b2', x: 70, y: 200, hp: 2 },
              { type: 'hint', x: 200, y: 470, text: 'Le bouton lève la herse', icon: 'key' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Tour de Guet',
        kind: 'ascent',
        ambience: 'rampart',
        checkpoint: true,
        puzzles: [{ id: 'p-guet', kind: 'all', targets: ['soldat-3a', 'soldat-3b'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-guet' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'guard', id: 'soldat-3a', x: 200, y: 130, dx: 120, period: 6, hp: 6 },
              { type: 'guard', id: 'soldat-3b', x: 200, y: 250, dx: 120, period: 4, hp: 6 },
              { type: 'totem', x: 90, y: 360 },
              { type: 'totem', x: 310, y: 360 },
              // Boue des douves : elle freine le boulet.
              { type: 'quicksand', x: 150, y: 330, w: 100, h: 60 },
              { type: 'hint', x: 200, y: 470, text: 'Deux rondes gardent l’escalier', icon: 'climb' },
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
        name: 'La Cour d’Honneur',
        kind: 'puzzle',
        ambience: 'rampart',
        checkpoint: true,
        puzzles: [{ id: 'p-cour', kind: 'all', targets: ['soldat-4a', 'soldat-4b', 'capitaine'] }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-cour' },
              { type: 'guard', id: 'capitaine', x: 200, y: 160, dx: 90, period: 5, hp: 16 },
              { type: 'guard', id: 'soldat-4a', x: 110, y: 270, dx: 60, period: 3.5, hp: 6 },
              { type: 'guard', id: 'soldat-4b', x: 290, y: 270, dx: 60, period: 3.5, hp: 6 },
              { type: 'cage', bouletId: 'b4', x: 330, y: 90, hp: 3 },
              { type: 'bumper', x: 200, y: 360, r: 18 },
              { type: 'hint', x: 200, y: 470, text: 'Le capitaine a 8 PV', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
