import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 4 : « L'Obélisque Brisé ». Nouveautés : le sablier et le
 * tourbillon de sable.
 *  - Un coup retourne le sablier : la porte de sable s'enfonce tant que le
 *    sable coule. Couchée, elle laisse toujours retomber le boulet.
 *  - Le tourbillon happe le boulet et le fait tourner : on le relâche (bouton)
 *    quand il vise la bonne direction.
 *   1      La Chapelle    retourner le sablier, puis monter dans la chapelle
 *                         avant que la porte ne se referme
 *   2A–2C  L'Obélisque    viser avec le tourbillon ; deux ânkhs derrière des
 *                         sables mouvants (il faut frapper fort) ; le miroir
 *                         saute un étage
 *   3      Le Pyramidion  sablier, tourbillon, momie et rayon de Râ : 4 cibles
 *                         en 24 s
 */
export function egypt4(): LevelDef {
  return {
    id: 'egypt-4',
    name: 'L’Obélisque Brisé',
    parTime: 270,
    sections: [
      {
        id: 's1',
        name: 'La Chapelle',
        kind: 'puzzle',
        ambience: 'desert',
        puzzles: [{ id: 'p-chapelle', kind: 'all', targets: ['a-1', 'a-2'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'left', requires: 'p-chapelle' },
            spawn: { x: 200, y: 330 },
            elements: [
              // La chapelle : trois murs et une porte de sable au plancher.
              { type: 'wall', points: [130, 60, 270, 60] },
              { type: 'wall', points: [130, 60, 130, 200] },
              { type: 'wall', points: [270, 60, 270, 200] },
              { type: 'sandGate', id: 'sg-1', x1: 130, y1: 200, x2: 270, y2: 200 },
              { type: 'target', id: 'a-1', x: 200, y: 125, variant: 'ankh' },
              { type: 'hourglass', id: 'sg-1', x: 70, y: 300, time: 5 },
              { type: 'target', id: 'a-2', x: 330, y: 150, variant: 'ankh' },
              { type: 'cage', bouletId: 'b1', x: 320, y: 280, hp: 2 },
              { type: 'bumper', x: 200, y: 330, r: 16 },
              { type: 'coins', path: [60, 420, 60, 360], n: 2 },
              { type: 'coins', path: [150, 420, 250, 420], n: 3 },
              { type: 'coins', path: [60, 200, 60, 90], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Retourne le sablier', icon: 'hourglass' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'L’Obélisque',
        kind: 'ascent',
        ambience: 'nile',
        checkpoint: true,
        puzzles: [{ id: 'p-2b', kind: 'all', targets: ['a-5', 'a-6'] }],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'vortex', x: 110, y: 330, out: -60 },
              { type: 'cage', bouletId: 'b2', x: 300, y: 130, hp: 2 },
              { type: 'mirror', id: 'm-exp', x: 290, y: 330, to: 'm-arr' },
              { type: 'block', shape: 'triangle', x: 345, y: 240, w: 50, h: 50, angle: 180 },
              { type: 'coins', path: [110, 260, 200, 180, 260, 130], n: 5 },
              { type: 'hint', x: 200, y: 440, text: 'Vise avec le tourbillon', icon: 'vortex' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'left', requires: 'p-2b' },
            elements: [
              { type: 'target', id: 'a-5', x: 95, y: 130, variant: 'ankh' },
              { type: 'target', id: 'a-6', x: 305, y: 130, variant: 'ankh' },
              { type: 'quicksand', x: 50, y: 175, w: 90, h: 70 },
              { type: 'quicksand', x: 260, y: 175, w: 90, h: 70 },
              { type: 'block', shape: 'square', x: 200, y: 150, w: 40, angle: 45 },
              { type: 'bumper', x: 200, y: 300, r: 22 },
              { type: 'coins', path: [80, 330, 200, 270, 320, 330], n: 5 },
            ],
          },
          {
            id: '2C',
            label: '2C',
            exit: { side: 'right' },
            elements: [
              { type: 'mirror', id: 'm-arr', x: 200, y: 390, to: 'm-exp' },
              { type: 'wall', points: [110, 20, 110, 200] },
              { type: 'crackedWall', x1: 20, y1: 200, x2: 110, y2: 200, hp: 2 },
              { type: 'cage', bouletId: 'b3', x: 62, y: 115, hp: 2 },
              { type: 'bumper', x: 280, y: 290, r: 20 },
              { type: 'coins', path: [330, 420, 330, 180], n: 5 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Pyramidion',
        kind: 'sprint',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-final', kind: 'timed', targets: ['a-7', 'g-8', 'mo-9', 'a-10'], window: 24 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 75, requires: 'p-final' },
              // Le pyramidion : une chambre close par une porte de sable.
              { type: 'wall', points: [280, 20, 280, 150] },
              { type: 'sandGate', id: 'sg-3', x1: 280, y1: 150, x2: 380, y2: 150 },
              { type: 'target', id: 'a-10', x: 330, y: 75, variant: 'ankh' },
              { type: 'hourglass', id: 'sg-3', x: 335, y: 280, time: 6 },
              { type: 'vortex', x: 80, y: 345, out: -40 },
              // Le rayon traverse la salle au ras du plafond de gauche.
              { type: 'sunbeam', x: 24, y: 160, angle: 0 },
              { type: 'scarab', x: 135, y: 160, angles: [90, 135] },
              { type: 'sunGlyph', id: 'g-8', x: 135, y: 100 },
              { type: 'guard', id: 'mo-9', x: 200, y: 255, dx: 70, period: 5, hp: 2, respawn: 9 },
              { type: 'target', id: 'a-7', x: 60, y: 95, variant: 'ankh' },
              { type: 'cage', bouletId: 'b4', x: 215, y: 375, hp: 3 },
              { type: 'jar', x: 245, y: 150, coins: 8 },
              { type: 'coins', path: [40, 280, 40, 160], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '4 cibles en 24 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
