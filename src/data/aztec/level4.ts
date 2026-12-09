import type { LevelDef } from '../types';

/**
 * Monde 1 — Niveau 4 : « Le Marché des Plumes ».
 * Nouvelle mécanique : les AIGUILLAGES et les LEVIERS À PLUME. Frapper un
 * levier fait pivoter les planches (aiguillages) qui portent le même nom :
 * elles ouvrent un étal, en ferment un autre, libèrent ou barrent un passage.
 *
 *   1   L'Étal des Plumes      un levier ouvre l'étal où attend le boulet
 *   2   Les Allées              un levier, deux portes : ouvrir la sortie referme l'étal du boulet
 *   3A  Toiles basses    ┐
 *   3B  Toiles hautes    ┘     ascension : chaque passage vers le haut est barré par un aiguillage
 *   4   Le Grand Étal          3 plumes en 20 s, dont une dans un étal à ouvrir → portail
 */
export function level4(): LevelDef {
  return {
    id: 'aztec-4',
    name: 'Le Marché des Plumes',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'L’Étal des Plumes',
        kind: 'puzzle',
        ambience: 'market',
        puzzles: [{ id: 'p-etal', kind: 'all', targets: ['etal'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-etal' },
            spawn: { x: 250, y: 240 },
            elements: [
              // Étal en haut à gauche : son plancher est un aiguillage.
              { type: 'wall', points: [172, 20, 172, 200] },
              { type: 'wall', points: [20, 200, 62, 200] },
              { type: 'diverter', id: 'etal', x: 62, y: 200, len: 104, a: 0, b: 90 },
              { type: 'cage', bouletId: 'b1', x: 85, y: 120, hp: 2 },
              { type: 'target', id: 'etal', x: 110, y: 55, variant: 'glyph' },
              { type: 'lever', id: 'etal', x: 280, y: 330 },
              { type: 'bumper', x: 260, y: 160, r: 20 },
              { type: 'bumper', x: 170, y: 320, r: 18 },
              { type: 'hint', x: 200, y: 450, text: 'Le levier ouvre l’étal', icon: 'switch' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Allées',
        kind: 'puzzle',
        ambience: 'market',
        checkpoint: true,
        puzzles: [{ id: 'p-allee', kind: 'all', targets: ['allee'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            // La sortie est au fond de l'étal de droite.
            exit: { side: 'right', requires: 'p-allee' },
            spawn: { x: 200, y: 250 },
            elements: [
              // Étal de gauche : ouvert au départ.
              { type: 'wall', points: [172, 20, 172, 190] },
              { type: 'wall', points: [20, 190, 62, 190] },
              { type: 'diverter', id: 'allee', x: 62, y: 190, len: 104, a: 90, b: 0 },
              // Étal de droite (la sortie) : fermé au départ.
              { type: 'wall', points: [292, 20, 292, 190] },
              { type: 'diverter', id: 'allee', x: 378, y: 190, len: 84, a: 180, b: 90 },
              { type: 'target', id: 'allee', x: 232, y: 140, variant: 'glyph' },
              { type: 'cage', bouletId: 'b2', x: 100, y: 110, hp: 2 },
              { type: 'lever', id: 'allee', x: 290, y: 320 },
              { type: 'bumper', x: 150, y: 260, r: 18 },
              { type: 'totem', x: 110, y: 320 },
              { type: 'hint', x: 200, y: 450, text: 'Un levier, deux portes', icon: 'switch' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Montée des Toiles',
        kind: 'ascent',
        ambience: 'jungle',
        checkpoint: true,
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 260, y: 220 },
            elements: [
              // L'aiguillage barre le couloir de gauche ; le levier le relève.
              { type: 'diverter', id: 'toile', x: 150, y: 150, len: 116, a: 180, b: 270 },
              { type: 'lever', id: 'toile', x: 290, y: 260 },
              { type: 'cage', bouletId: 'b3', x: 300, y: 110, hp: 2 },
              { type: 'bumper', x: 200, y: 230 },
              { type: 'totem', x: 120, y: 340 },
              { type: 'hint', x: 200, y: 450, text: 'Relève la planche', icon: 'switch' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'right' },
            elements: [
              { type: 'diverter', id: 'toile-haut', x: 250, y: 150, len: 116, a: 0, b: -90 },
              { type: 'lever', id: 'toile-haut', x: 110, y: 260 },
              { type: 'bumper', x: 200, y: 230 },
              { type: 'jammer', x: 200, y: 330, dx: 90, dy: 0, period: 4 },
              { type: 'totem', x: 300, y: 340 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Grand Étal',
        kind: 'puzzle',
        ambience: 'dawn',
        checkpoint: true,
        puzzles: [{ id: 'p-plumes', kind: 'timed', targets: ['plume-1', 'plume-2', 'plume-3'], window: 20 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 260, y: 250 },
            elements: [
              { type: 'portal', x: 260, y: 82, requires: 'p-plumes' },
              { type: 'wall', points: [172, 20, 172, 190] },
              { type: 'wall', points: [20, 190, 62, 190] },
              { type: 'diverter', id: 'grand', x: 62, y: 190, len: 104, a: 0, b: 90 },
              { type: 'target', id: 'plume-1', x: 95, y: 90, variant: 'flame' },
              { type: 'lever', id: 'grand', x: 110, y: 330 },
              { type: 'target', id: 'plume-2', x: 320, y: 180, variant: 'flame' },
              { type: 'target', id: 'plume-3', x: 300, y: 330, variant: 'flame' },
              { type: 'cage', bouletId: 'b4', x: 210, y: 280, hp: 3 },
              { type: 'bumper', x: 230, y: 190, r: 18 },
              { type: 'hint', x: 200, y: 450, text: '3 plumes en 20 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
