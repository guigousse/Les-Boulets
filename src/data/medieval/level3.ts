import type { LevelDef } from '../types';
import { lane, mirrorLane } from '../patterns';

/**
 * Ère 3 — Niveau 3 : « La Lice ». Nouveaux ennemis : les arbalétriers, postés,
 * qui tirent sur le boulet. Reprise : un miroir mène à l'un d'eux.
 *   1A–1B  Les Tribunes    un arbalétrier et un blason entre les pointes
 *                          gardent la montée
 *   2      La Loge         l'archer caché, par le miroir (au fond d'un
 *                          couloir de pointes)
 *   3A–3B  Le Champ Clos   grimper, puis l'archer et le premier mage : il
 *                          gèle les flippers ; on le touche entre les créneaux
 */
export function medieval3(): LevelDef {
  return {
    id: 'medieval-3',
    name: 'La Lice',
    parTime: 230,
    sections: [
      {
        id: 's1',
        name: 'Les Tribunes',
        kind: 'ascent',
        ambience: 'joust',
        puzzles: [{ id: 'p-archer', kind: 'all', targets: ['a-1', 'bl-1'] }],
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right', requires: 'p-archer' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'crossbow', id: 'a-1', x: 200, y: 140, period: 3.5, hp: 3 },
              { type: 'cage', bouletId: 'b1', x: 95, y: 150, hp: 2 },
              ...lane('bl-1', 95, 240, 340, 58, 'crest', { deadlyTop: 44 }),
              { type: 'bumper', x: 190, y: 330, r: 20 },
              { type: 'bumper', x: 260, y: 300, r: 20 },
              { type: 'coins', path: [335, 420, 335, 180], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Archer et blason', icon: 'bow' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left' },
            elements: [
              { type: 'guard', id: 's-1', x: 200, y: 250, dx: 80, period: 5, hp: 3 },
              { type: 'cage', bouletId: 'b2', x: 310, y: 110, hp: 2 },
              { type: 'bumper', x: 120, y: 340, r: 20 },
              { type: 'coins', path: [70, 420, 70, 160], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Loge',
        kind: 'enemies',
        ambience: 'joust',
        checkpoint: true,
        puzzles: [{ id: 'p-loge', kind: 'all', targets: ['a-2', 's-1'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-loge' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wall', points: [250, 20, 250, 170] },
              { type: 'wall', points: [250, 175, 380, 140] },
              { type: 'crossbow', id: 'a-2', x: 320, y: 70, period: 4, hp: 3 },
              { type: 'mirror', id: 'm-n', x: 312, y: 140, to: 'm-f' },
              ...mirrorLane('m-f', 'm-n', 100, 262, 365, 58, { deadlyTop: 32 }),
              { type: 'guard', id: 's-1', x: 160, y: 230, dx: 50, period: 4, hp: 3 },
              { type: 'cage', bouletId: 'b3', x: 85, y: 120, hp: 2 },
              { type: 'coins', path: [330, 420, 330, 250], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'L’archer est caché', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Champ Clos',
        kind: 'ascent',
        ambience: 'joust',
        checkpoint: true,
        puzzles: [{ id: 'p-clos', kind: 'all', targets: ['a-3', 'mg'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'crossbow', id: 'a-x', x: 290, y: 140, period: 4.5, hp: 3 },
              { type: 'guard', id: 's-x', x: 150, y: 260, dx: 50, period: 4, hp: 3 },
              { type: 'bumper', x: 250, y: 330, r: 20 },
              { type: 'coins', path: [65, 420, 65, 150], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Monte à gauche', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 75, requires: 'p-clos' },
              // La tribune du mage : on l'atteint en contournant les créneaux.
              { type: 'block', shape: 'rect', x: 120, y: 215, w: 90, h: 22 },
              { type: 'block', shape: 'rect', x: 280, y: 215, w: 90, h: 22 },
              { type: 'mage', id: 'mg', spell: 'frost', x: 200, y: 150, dx: 40, period: 7, duration: 4, hp: 3 },
              { type: 'crossbow', id: 'a-3', x: 320, y: 300, period: 3.5, hp: 3 },
              { type: 'cage', bouletId: 'b4', x: 70, y: 130, hp: 3 },
              { type: 'jar', x: 330, y: 120, coins: 8 },
              { type: 'coins', path: [150, 390, 250, 390], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Fais taire le mage', icon: 'sword' },
            ],
          },
        ],
      },
    ],
  };
}
