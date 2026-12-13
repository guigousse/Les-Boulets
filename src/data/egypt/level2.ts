import type { LevelDef } from '../types';
import { mirrorLane } from '../patterns';

/**
 * Ère 2 — Niveau 2 : « Les Greniers du Nil ». Nouveauté : les momies.
 * Elles arpentent les greniers ; renversées (plusieurs coups), elles comptent
 * comme une cible. Les miroirs du niveau 1 servent toujours à grimper.
 *   1A–1B  La Montée          une momie garde la cage ; un miroir mène en haut
 *   2      La Tombe           deux momies et l'ânkh posé sur le sarcophage
 *   3A–3B  Le Grand Grenier   grimper entre les piliers, puis la momie (qui
 *                             se relève) et deux ânkhs en 20 s : l'un sous un
 *                             auvent, l'autre en niche (miroir au fond des braises)
 */
export function egypt2(): LevelDef {
  return {
    id: 'egypt-2',
    name: 'Les Greniers du Nil',
    parTime: 210,
    sections: [
      {
        id: 's1',
        name: 'La Montée',
        kind: 'ascent',
        ambience: 'nile',
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'guard', id: 'mo-1', x: 200, y: 235, dx: 70, period: 5, hp: 2 },
              { type: 'cage', bouletId: 'b1', x: 200, y: 120, hp: 2 },
              { type: 'mirror', id: 'm-bas', x: 105, y: 360, to: 'm-haut' },
              { type: 'bumper', x: 295, y: 340, r: 20 },
              { type: 'coins', path: [345, 420, 345, 160], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Renverse la momie', icon: 'guard' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left' },
            elements: [
              { type: 'mirror', id: 'm-haut', x: 250, y: 390, to: 'm-bas' },
              // Deux dalles inclinées renvoient le boulet vers la cage.
              { type: 'block', shape: 'rect', x: 140, y: 250, w: 100, h: 18, angle: -25 },
              { type: 'block', shape: 'rect', x: 290, y: 235, w: 70, h: 18, angle: -30 },
              { type: 'cage', bouletId: 'b2', x: 270, y: 110, hp: 2 },
              { type: 'bumper', x: 190, y: 330, r: 18 },
              { type: 'coins', path: [70, 420, 70, 160], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Tombe',
        kind: 'puzzle',
        ambience: 'tomb',
        checkpoint: true,
        puzzles: [{ id: 'p-tombe', kind: 'all', targets: ['mo-2', 'mo-3', 'a-1'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'right', requires: 'p-tombe' },
            spawn: { x: 200, y: 330 },
            elements: [
              // Le sarcophage : on contourne la pierre pour toucher l'ânkh posé dessus.
              { type: 'block', shape: 'rect', x: 200, y: 160, w: 120, h: 40 },
              { type: 'target', id: 'a-1', x: 200, y: 80, variant: 'ankh' },
              { type: 'guard', id: 'mo-2', x: 110, y: 270, dx: 45, period: 4, hp: 3 },
              { type: 'guard', id: 'mo-3', x: 290, y: 270, dx: 45, period: 4.6, hp: 3 },
              { type: 'cage', bouletId: 'b3', x: 330, y: 105, hp: 2 },
              { type: 'bumper', x: 200, y: 395, r: 16 },
              { type: 'coins', path: [50, 420, 50, 200], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Deux momies, un ânkh', icon: 'guard' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Grand Grenier',
        kind: 'ascent',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-final', kind: 'timed', targets: ['mo-4', 'a-5', 'a-6'], window: 20 }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 330 },
            elements: [
              // Piliers de pierre : on grimpe entre eux.
              { type: 'block', shape: 'circle', x: 115, y: 290, w: 44 },
              { type: 'block', shape: 'circle', x: 285, y: 290, w: 44 },
              { type: 'block', shape: 'circle', x: 200, y: 190, w: 44 },
              { type: 'bumper', x: 200, y: 360, r: 16 },
              { type: 'coins', path: [60, 420, 60, 150], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Monte entre les piliers', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 80, requires: 'p-final' },
              { type: 'wall', points: [270, 20, 270, 160] },
              { type: 'wall', points: [270, 165, 380, 130] },
              { type: 'target', id: 'a-6', x: 332, y: 55, variant: 'ankh' },
              { type: 'mirror', id: 'm-n3', x: 294, y: 141, to: 'm-f3' },
              ...mirrorLane('m-f3', 'm-n3', 305, 262, 370, 60, { deadlyTop: 40 }),
              { type: 'guard', id: 'mo-4', x: 170, y: 255, dx: 60, period: 4.5, hp: 2, respawn: 8 },
              // L'ânkh de gauche est abrité sous un auvent : on le touche en biais.
              { type: 'block', shape: 'triangle', x: 70, y: 110, w: 60, h: 60, angle: 90 },
              { type: 'target', id: 'a-5', x: 75, y: 190, variant: 'ankh' },
              { type: 'cage', bouletId: 'b4', x: 150, y: 360, hp: 3 },
              { type: 'jar', x: 200, y: 160, coins: 8 },
              { type: 'coins', path: [215, 330, 235, 300], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Momie et 2 ânkhs : 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
