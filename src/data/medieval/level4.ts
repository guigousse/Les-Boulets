import type { LevelDef } from '../types';

/**
 * Ère 3 — Niveau 4 : « Le Donjon ».
 * Nouvelle mécanique : les GARDES EN ARMURE. Ils patrouillent d'un mur à
 * l'autre et renvoient le boulet ; il faut trois coups pour en renverser un
 * (deux de moins quand le boulet sort de la forge). Un garde renversé compte
 * pour l'énigme.
 *
 *   1   Le Corps de Garde     un garde à renverser
 *   2   Les Oubliettes        un garde et une clé
 *   3A  La Tour Noire basse ┐
 *   3B  La Tour Noire haute ┘ ascension : deux gardes croisent leur ronde
 *   4   La Salle du Trône     garde, forge et grille → portail
 */
export function medieval4(): LevelDef {
  return {
    id: 'medieval-4',
    name: 'Le Donjon',
    parTime: 260,
    sections: [
      {
        id: 's1',
        name: 'Le Corps de Garde',
        kind: 'puzzle',
        ambience: 'dungeon',
        puzzles: [{ id: 'p-corps', kind: 'all', targets: ['garde-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-corps' },
            spawn: { x: 200, y: 300 },
            elements: [
              { type: 'guard', id: 'garde-1', x: 200, y: 170, dx: 110, period: 5 },
              { type: 'cage', bouletId: 'b1', x: 80, y: 80, hp: 2 },
              { type: 'bumper', x: 300, y: 300, r: 18 },
              { type: 'bumper', x: 100, y: 300, r: 18 },
              { type: 'hint', x: 200, y: 460, text: 'Renverse le garde', icon: 'guard' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Oubliettes',
        kind: 'puzzle',
        ambience: 'dungeon',
        checkpoint: true,
        puzzles: [{ id: 'p-oubliettes', kind: 'all', targets: ['garde-2', 'serrure-2'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-oubliettes' },
            spawn: { x: 200, y: 300 },
            elements: [
              { type: 'guard', id: 'garde-2', x: 200, y: 220, dx: 100, period: 4.5 },
              { type: 'key', id: 'cle-cachot', x: 330, y: 90 },
              { type: 'lock', id: 'serrure-2', key: 'cle-cachot', x: 70, y: 100 },
              { type: 'cage', bouletId: 'b2', x: 200, y: 90, hp: 2 },
              { type: 'bumper', x: 120, y: 340, r: 16 },
              { type: 'bumper', x: 280, y: 340, r: 16 },
              { type: 'hint', x: 200, y: 460, text: 'Le garde, puis la clé', icon: 'guard' },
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
        puzzles: [{ id: 'p-tour', kind: 'all', targets: ['garde-3a', 'garde-3b'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-tour' },
            spawn: { x: 200, y: 320 },
            elements: [
              { type: 'guard', id: 'garde-3a', x: 200, y: 130, dx: 120, period: 6 },
              { type: 'guard', id: 'garde-3b', x: 200, y: 250, dx: 120, period: 4 },
              { type: 'totem', x: 90, y: 360 },
              { type: 'totem', x: 310, y: 360 },
              { type: 'hint', x: 200, y: 470, text: 'Deux gardes gardent l’escalier', icon: 'climb' },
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
        puzzles: [{ id: 'p-trone', kind: 'all', targets: ['garde-4', 'tr-l', 'tr-r'] }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 200, y: 300 },
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-trone' },
              { type: 'guard', id: 'garde-4', x: 200, y: 200, dx: 110, period: 5, hp: 4 },
              { type: 'forge', x: 160, y: 400, w: 80, h: 60 },
              { type: 'wall', points: [300, 20, 300, 180] },
              { type: 'ironGate', x1: 302, y1: 180, x2: 378, y2: 180, hp: 2 },
              { type: 'target', id: 'tr-r', x: 340, y: 90, variant: 'crest' },
              { type: 'target', id: 'tr-l', x: 130, y: 140, variant: 'crest' },
              { type: 'cage', bouletId: 'b4', x: 210, y: 300, hp: 3 },
              { type: 'bumper', x: 300, y: 310, r: 16 },
              { type: 'hint', x: 200, y: 370, text: 'Le garde et 2 blasons', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
