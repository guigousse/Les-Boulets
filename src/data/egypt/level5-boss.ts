import type { LevelDef } from '../types';

/**
 * Ère 2 — Niveau 5 (boss) : « Le Sphinx Mécanique ».
 * Les ânkhs ouvrent la garde du Sphinx. Phase 1 : deux ânkhs en 8 s.
 * Phase 2 : les ânkhs sont dans des niches hautes fermées par des dalles de sable ;
 * retourner le sablier (le tourbillon y lance le boulet) les ouvre tant que le
 * sable coule. Phase 3 : un ânkh errant qui va et vient, plus les deux premiers. Vaincu, il libère le Chevalier
 * Tonnerre.
 */
export function egypt5Boss(): LevelDef {
  return {
    id: 'egypt-5',
    name: 'Le Sphinx Mécanique',
    parTime: 170,
    sections: [
      {
        id: 'arena',
        name: 'La Cour du Sphinx',
        kind: 'boss',
        ambience: 'sunset',
        puzzles: [
          { id: 'p-ankhs', kind: 'timed', targets: ['ak-l', 'ak-r'], window: 8, rearmAfter: 8 },
          { id: 'p-niches', kind: 'timed', targets: ['ak-nl', 'ak-nr'], window: 12, rearmAfter: 8 },
          { id: 'p-errant', kind: 'timed', targets: ['ak-m', 'ak-l', 'ak-r'], window: 10, rearmAfter: 8 },
        ],
        rooms: [
          {
            id: 'B',
            label: 'Boss',
            spawn: { x: 200, y: 300 },
            elements: [
              {
                type: 'boss',
                x: 200,
                y: 170,
                boss: {
                  id: 'sphinx',
                  name: 'Le Sphinx Mécanique',
                  hp: 6,
                  vulnerableWhen: 'p-ankhs',
                  phases: ['p-ankhs', 'p-niches', 'p-errant'],
                  phaseHints: ['', 'Retourne le sablier : les niches s’ouvrent', 'L’ânkh errant et ses deux frères'],
                  rewardKnight: 'tonnerre',
                  bouletId: 'kb2',
                  sweep: 100,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'ak-l', x: 85, y: 330, variant: 'ankh' },
              { type: 'target', id: 'ak-r', x: 315, y: 330, variant: 'ankh' },
              { type: 'target', id: 'ak-m', x: 200, y: 300, variant: 'ankh', dx: 90, period: 3.4 },
              { type: 'hourglass', id: 'sablier', x: 200, y: 360, time: 11 },
              // Niches à ânkh, fermées par des dalles de sable.
              { type: 'wall', points: [100, 150, 100, 240] },
              { type: 'sandGate', id: 'sablier', x1: 22, y1: 240, x2: 100, y2: 240 },
              { type: 'target', id: 'ak-nl', x: 58, y: 195, variant: 'ankh' },
              { type: 'wall', points: [300, 150, 300, 240] },
              { type: 'sandGate', id: 'sablier', x1: 300, y1: 240, x2: 378, y2: 240 },
              { type: 'target', id: 'ak-nr', x: 342, y: 195, variant: 'ankh' },
              { type: 'vortex', x: 200, y: 440, out: -90, power: 1300 },
            ],
          },
        ],
      },
    ],
  };
}
