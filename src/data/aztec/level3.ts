import type { LevelDef } from '../types';

/**
 * Monde 1 — Niveau 3 : « La Cascade d'Obsidienne ».
 * Nouvelle mécanique : les MIROIRS D'OBSIDIENNE. Le boulet qui plonge dans un
 * miroir ressort par son jumeau, dans la direction de sa flèche, sans perdre
 * sa vitesse. Ils mènent dans des niches fermées, ou d'une salle à l'autre.
 *
 *   1   Le Seuil Noir          une paire de miroirs : entrer dans une niche close, puis en ressortir
 *   2   Les Miroirs Jumeaux     deux paires : l'une pour entrer dans la niche, l'autre pour en sortir
 *   3A  Chute basse      ┐
 *   3B  Chute haute      ┘     ascension : un miroir fait monter directement d'une salle
 *   4   Le Sanctuaire Noir     3 cristaux en 16 s, dont un au fond d'une niche → portail
 */
export function level3(): LevelDef {
  return {
    id: 'aztec-3',
    name: 'La Cascade d’Obsidienne',
    parTime: 240,
    sections: [
      {
        id: 's1',
        name: 'Le Seuil Noir',
        kind: 'puzzle',
        ambience: 'obsidian',
        puzzles: [{ id: 'p-seuil', kind: 'all', targets: ['seuil-in', 'seuil-out'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-seuil' },
            spawn: { x: 200, y: 240 },
            elements: [
              // Niche close en haut à gauche : on n'y entre que par le miroir.
              { type: 'wall', points: [20, 140, 160, 190] },
              { type: 'wall', points: [160, 190, 160, 20] },
              { type: 'cage', bouletId: 'b1', x: 55, y: 92, hp: 2 },
              { type: 'target', id: 'seuil-in', x: 118, y: 58, variant: 'crystal' },
              { type: 'mirror', id: 'm-niche', x: 132, y: 152, to: 'm-champ', exit: 'left' },
              { type: 'mirror', id: 'm-champ', x: 270, y: 320, to: 'm-niche', exit: 'down' },
              { type: 'target', id: 'seuil-out', x: 250, y: 120, variant: 'crystal' },
              { type: 'bumper', x: 320, y: 210, r: 20 },
              { type: 'bumper', x: 150, y: 330, r: 18 },
              { type: 'hint', x: 200, y: 450, text: 'Plonge dans le miroir', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Miroirs Jumeaux',
        kind: 'puzzle',
        ambience: 'obsidian',
        checkpoint: true,
        puzzles: [{ id: 'p-jumeaux', kind: 'all', targets: ['jum-in', 'jum-out'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-jumeaux' },
            spawn: { x: 200, y: 260 },
            elements: [
              // Niche close en haut à droite, au plancher incliné vers le coin.
              { type: 'wall', points: [240, 20, 240, 170] },
              { type: 'wall', points: [240, 170, 380, 215] },
              { type: 'mirror', id: 'j-entree', x: 110, y: 310, to: 'j-arrivee', exit: 'up' },
              { type: 'mirror', id: 'j-arrivee', x: 280, y: 150, to: 'j-entree', exit: 'up' },
              { type: 'mirror', id: 'j-coin', x: 352, y: 180, to: 'j-sortie', exit: 'left' },
              { type: 'mirror', id: 'j-sortie', x: 190, y: 165, to: 'j-coin', exit: 'down' },
              { type: 'target', id: 'jum-in', x: 330, y: 60, variant: 'crystal' },
              { type: 'cage', bouletId: 'b2', x: 290, y: 90, hp: 2 },
              { type: 'target', id: 'jum-out', x: 95, y: 120, variant: 'crystal' },
              { type: 'totem', x: 290, y: 330 },
              { type: 'bumper', x: 200, y: 290, r: 18 },
              { type: 'hint', x: 200, y: 450, text: 'Un miroir pour entrer, un pour sortir', icon: 'mirror' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'La Chute d’Obsidienne',
        kind: 'ascent',
        ambience: 'jungle',
        checkpoint: true,
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right' },
            spawn: { x: 120, y: 220 },
            elements: [
              // Raccourci : ce miroir fait monter directement dans la salle du dessus.
              { type: 'mirror', id: 'c-bas', x: 200, y: 300, to: 'c-haut', exit: 'down' },
              { type: 'bumper', x: 120, y: 160 },
              { type: 'bumper', x: 290, y: 200 },
              { type: 'totem', x: 110, y: 360 },
              { type: 'totem', x: 300, y: 360 },
              { type: 'hint', x: 200, y: 450, text: 'Le miroir mène plus haut', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            exit: { side: 'left' },
            elements: [
              { type: 'mirror', id: 'c-haut', x: 300, y: 420, to: 'c-bas', exit: 'up' },
              { type: 'cage', bouletId: 'b3', x: 210, y: 100, hp: 2 },
              { type: 'bumper', x: 150, y: 170 },
              { type: 'bumper', x: 270, y: 170 },
              { type: 'jammer', x: 200, y: 280, dx: 90, dy: 0, period: 4 },
              { type: 'totem', x: 120, y: 360 },
            ],
          },
        ],
      },
      {
        id: 's4',
        name: 'Le Sanctuaire Noir',
        kind: 'puzzle',
        ambience: 'dusk',
        checkpoint: true,
        puzzles: [{ id: 'p-sanctuaire', kind: 'timed', targets: ['o-1', 'o-2', 'o-3'], window: 16 }],
        rooms: [
          {
            id: '4',
            label: '4',
            spawn: { x: 260, y: 250 },
            elements: [
              { type: 'portal', x: 230, y: 82, requires: 'p-sanctuaire' },
              { type: 'wall', points: [20, 140, 160, 190] },
              { type: 'wall', points: [160, 190, 160, 20] },
              { type: 'target', id: 'o-1', x: 80, y: 70, variant: 'crystal' },
              { type: 'mirror', id: 's-niche', x: 132, y: 152, to: 's-champ', exit: 'left' },
              { type: 'mirror', id: 's-champ', x: 300, y: 330, to: 's-niche', exit: 'down' },
              { type: 'target', id: 'o-2', x: 320, y: 170, variant: 'crystal' },
              { type: 'target', id: 'o-3', x: 90, y: 300, variant: 'crystal' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 280, hp: 3 },
              { type: 'bumper', x: 250, y: 200, r: 18 },
              { type: 'hint', x: 200, y: 450, text: '3 cristaux en 16 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
