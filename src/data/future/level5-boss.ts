import type { LevelDef } from '../types';

/**
 * Ère 5 — Niveau 5 (boss) : « L'Intelligence Geôlière ».
 * Le cœur de calcul qui retient les derniers boulets. Ses trois nœuds,
 * allumés dans l'ordre, coupent son bouclier pendant 8 s. Un laser tournant
 * balaie l'arène et repousse le boulet ; deux anneaux le relancent.
 * Vaincue, elle libère le Chevalier Nova.
 */
export function future5Boss(): LevelDef {
  return {
    id: 'future-5',
    name: 'L’Intelligence Geôlière',
    parTime: 180,
    sections: [
      {
        id: 'arena',
        name: 'Le Cœur de l’Intelligence',
        kind: 'boss',
        ambience: 'core',
        puzzles: [
          { id: 'p-noeuds', kind: 'sequence', targets: ['k1', 'k2', 'k3'], rearmAfter: 8 },
          { id: 'p-noeuds-2', kind: 'sequence', targets: ['k4', 'k2', 'k5', 'k1'], rearmAfter: 8 },
          { id: 'p-noeuds-3', kind: 'sequence', targets: ['k3', 'k5', 'k1', 'k4', 'k2'], rearmAfter: 8 },
        ],
        rooms: [
          {
            id: 'B',
            label: 'Boss',
            spawn: { x: 200, y: 330 },
            elements: [
              {
                type: 'boss',
                x: 200,
                y: 170,
                boss: {
                  id: 'warden',
                  name: 'L’Intelligence Geôlière',
                  hp: 7,
                  vulnerableWhen: 'p-noeuds',
                  phases: ['p-noeuds', 'p-noeuds-2', 'p-noeuds-3'],
                  phaseHints: ['', 'Quatre nœuds, de plus en plus loin', 'Cinq nœuds : ne lâche rien !'],
                  rewardKnight: 'nova',
                  bouletId: 'kb5',
                  sweep: 80,
                },
              },
              { type: 'portal', x: 200, y: 70, requires: 'boss-defeated' },
              { type: 'target', id: 'k1', x: 65, y: 300, variant: 'node' },
              { type: 'target', id: 'k2', x: 335, y: 300, variant: 'node' },
              { type: 'target', id: 'k3', x: 200, y: 320, variant: 'node' },
              { type: 'target', id: 'k4', x: 120, y: 250, variant: 'node' },
              { type: 'target', id: 'k5', x: 280, y: 250, variant: 'node' },
              { type: 'booster', x: 110, y: 420, angle: -75 },
              { type: 'booster', x: 290, y: 420, angle: -105 },
              { type: 'hint', x: 200, y: 480, text: 'Les nœuds, un à un', icon: 'sequence' },
            ],
          },
        ],
      },
    ],
  };
}
