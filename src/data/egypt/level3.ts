import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 3 : « La Chambre des Scarabées ». Nouveauté : le rayon de Râ.
 * Un soleil gravé tire un rayon ; chaque coup fait pivoter le scarabée-miroir
 * qui le renvoie. Seul le rayon allume les yeux solaires.
 *   1  L'Aube          un scarabée : un coup, le rayon monte vers l'œil
 *   2  La Crypte       une momie se tient dans le rayon : la renverser, puis
 *                      tourner le scarabée vers l'œil du haut et celui du bas ;
 *                      des sables mouvants freinent le chemin du scarabée
 *   3  Le Sanctuaire   deux scarabées en ligne, trois yeux en 20 s ; une momie
 *                      qui se relève coupe les rayons qui descendent
 */
export function egypt3(): LevelDef {
  return {
    id: 'egypt-3',
    name: 'La Chambre des Scarabées',
    parTime: 220,
    sections: [
      {
        id: 's1',
        name: 'L’Aube',
        kind: 'puzzle',
        ambience: 'desert',
        puzzles: [{ id: 'p-aube', kind: 'all', targets: ['g-1'] }],
        rooms: [
          {
            id: '1',
            label: '1',
            exit: { side: 'right', requires: 'p-aube' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'sunbeam', x: 24, y: 130, angle: 0 },
              { type: 'scarab', x: 200, y: 130, angles: [90, 135] },
              { type: 'sunGlyph', id: 'g-1', x: 200, y: 48 },
              { type: 'cage', bouletId: 'b1', x: 310, y: 230, hp: 2 },
              { type: 'bumper', x: 115, y: 300, r: 20 },
              { type: 'bumper', x: 285, y: 330, r: 18 },
              { type: 'coins', path: [60, 420, 60, 200], n: 5 },
              { type: 'coins', path: [200, 420, 200, 250], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'Frappe le scarabée', icon: 'sun' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Crypte',
        kind: 'puzzle',
        ambience: 'tomb',
        checkpoint: true,
        puzzles: [{ id: 'p-crypte', kind: 'all', targets: ['g-2', 'g-3'] }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-crypte' },
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'sunbeam', x: 376, y: 95, angle: 180 },
              // La momie monte la garde dans le rayon.
              { type: 'guard', id: 'mo-1', x: 225, y: 95, dx: 40, period: 4, hp: 3 },
              { type: 'scarab', x: 85, y: 95, angles: [90, 45, 135] },
              { type: 'sunGlyph', id: 'g-2', x: 85, y: 36 },
              { type: 'sunGlyph', id: 'g-3', x: 85, y: 285 },
              { type: 'quicksand', x: 30, y: 140, w: 110, h: 60 },
              { type: 'cage', bouletId: 'b2', x: 310, y: 235, hp: 2 },
              { type: 'bumper', x: 205, y: 300, r: 18 },
              { type: 'coins', path: [340, 420, 340, 300], n: 4 },
              { type: 'coins', path: [150, 390, 250, 390], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'La momie cache le soleil', icon: 'sun' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Sanctuaire',
        kind: 'sprint',
        ambience: 'sunset',
        checkpoint: true,
        puzzles: [{ id: 'p-yeux', kind: 'timed', targets: ['g-a', 'g-b', 'g-c'], window: 20 }],
        rooms: [
          {
            id: '3',
            label: '3',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 62, requires: 'p-yeux' },
              { type: 'sunbeam', x: 376, y: 125, angle: 180 },
              // Le premier scarabée laisse passer le rayon (à plat) ou le plonge vers l'œil de droite.
              { type: 'scarab', x: 290, y: 125, angles: [0, 135] },
              { type: 'scarab', x: 110, y: 125, angles: [90, 45, 135] },
              { type: 'sunGlyph', id: 'g-a', x: 110, y: 40 },
              { type: 'sunGlyph', id: 'g-b', x: 110, y: 300 },
              { type: 'sunGlyph', id: 'g-c', x: 290, y: 300 },
              { type: 'guard', id: 'mo-2', x: 200, y: 215, dx: 95, period: 6, hp: 3, respawn: 8 },
              { type: 'cage', bouletId: 'b3', x: 200, y: 345, hp: 3 },
              { type: 'jar', x: 345, y: 60, coins: 8 },
              { type: 'coins', path: [40, 420, 40, 200], n: 4 },
              { type: 'coins', path: [360, 420, 360, 200], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '3 yeux en 20 s', icon: 'sun' },
            ],
          },
        ],
      },
    ],
  };
}
