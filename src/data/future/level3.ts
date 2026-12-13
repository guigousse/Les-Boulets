import type { LevelDef } from '../types';
import { lane, mirrorLane } from '../patterns';

/**
 * Ère 5 — Niveau 3 : « Le Cœur Quantique ». Bulles et champs, avec les
 * reprises des ères passées (une par salle) : un aspirant, des drones, des
 * miroirs, un jet de vapeur. Nouveauté : l'anneau d'accélération.
 *   1A–1B  Le Réacteur   aspirant et bulle ; puis 3 nœuds en 16 s autour d'un
 *                        drone, dont un au fond d'un couloir laser
 *   2A–2B  Le Coffre     deux nœuds cachés derrière des miroirs (au fond de
 *                        couloirs laser) ; puis anneaux et champs
 *   3A–3B  Le Noyau      le drone blindé et deux nœuds ; puis 4 nœuds en 18 s sous les jets
 */
export function future3(): LevelDef {
  return {
    id: 'future-3',
    name: 'Le Cœur Quantique',
    parTime: 330,
    sections: [
      {
        id: 's1',
        name: 'Le Réacteur',
        kind: 'puzzle',
        ambience: 'quantum',
        puzzles: [
          { id: 'p-reacteur', kind: 'all', targets: ['n-1', 'n-2'] },
          { id: 'p-turbine', kind: 'timed', targets: ['n-3', 'n-4', 'n-5'], window: 16 },
        ],
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right', requires: 'p-reacteur' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'wallPipe', id: 'r-asp', side: 'left', y: 170, mode: 'suck', period: 3.6, on: 1.4, reach: 190 },
              { type: 'antigrav', x: 270, y: 120, w: 90, h: 330, period: 4.5, on: 2.6 },
              { type: 'target', id: 'n-1', x: 95, y: 130, variant: 'node' },
              { type: 'target', id: 'n-2', x: 315, y: 100, variant: 'node' },
              { type: 'cage', bouletId: 'b1', x: 200, y: 160, hp: 3 },
              { type: 'booster', x: 200, y: 260, angle: -90, power: 1300 },
              { type: 'bumper', x: 130, y: 340, r: 18 },
              { type: 'bumper', x: 250, y: 360, r: 18 },
              { type: 'coins', path: [95, 420, 95, 250], n: 3 },
              { type: 'coins', path: [315, 420, 315, 250], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Jet, bulle et anneau', icon: 'boost' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left', requires: 'p-turbine' },
            elements: [
              { type: 'guard', id: 'd-1', x: 200, y: 230, dx: 110, period: 3.4, hp: 6, respawn: 6 },
              { type: 'antigrav', x: 150, y: 270, w: 100, h: 180, period: 4, on: 2.2 },
              { type: 'target', id: 'n-3', x: 80, y: 150, variant: 'node' },
              ...lane('n-4', 310, 112, 205, 52, 'node', { deadlyTop: 30 }),
              { type: 'target', id: 'n-5', x: 200, y: 90, variant: 'node', dx: 60, period: 3 },
              { type: 'bumper', x: 110, y: 340, r: 18 },
              { type: 'bumper', x: 290, y: 340, r: 18 },
              { type: 'coins', path: [80, 300, 200, 160, 320, 300], n: 5 },
              { type: 'hint', x: 200, y: 440, text: '3 nœuds en 16 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Le Coffre',
        kind: 'puzzle',
        ambience: 'quantum',
        checkpoint: true,
        puzzles: [
          { id: 'p-coffre', kind: 'all', targets: ['n-6', 'n-7'] },
          { id: 'p-chambre', kind: 'all', targets: ['n-8', 'n-9', 'n-10'] },
        ],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'right', requires: 'p-coffre' },
            spawn: { x: 200, y: 340 },
            elements: [
              // Deux niches symétriques, chacune avec son nœud ; on n'y entre que par les miroirs.
              { type: 'wall', points: [140, 20, 140, 170] },
              { type: 'wall', points: [30, 235, 140, 175] },
              { type: 'wall', points: [260, 20, 260, 170] },
              { type: 'wall', points: [370, 240, 255, 175] },
              { type: 'target', id: 'n-7', x: 100, y: 75, variant: 'node' },
              { type: 'target', id: 'n-6', x: 320, y: 80, variant: 'node' },
              { type: 'mirror', id: 'm-n', x: 50, y: 195, to: 'm-f' },
              ...mirrorLane('m-f', 'm-n', 300, 262, 360, 52, { deadlyTop: 40 }),
              { type: 'mirror', id: 'm-n-1', x: 350, y: 195, to: 'm-f-1' },
              ...mirrorLane('m-f-1', 'm-n-1', 100, 262, 360, 52, { deadlyTop: 40 }),
              { type: 'cage', bouletId: 'b2', x: 200, y: 80, hp: 3 },
              { type: 'antigrav', x: 160, y: 130, w: 80, h: 320, period: 4.5, on: 2.4 },
              { type: 'bumper', x: 178, y: 395, r: 18 },
              { type: 'bumper', x: 222, y: 395, r: 18 },
              { type: 'coins', path: [200, 420, 200, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Deux nœuds cachés', icon: 'mirror' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'left', requires: 'p-chambre' },
            elements: [
              // Deux anneaux propulsent le boulet vers les nœuds perchés, gardés par des champs.
              { type: 'booster', x: 110, y: 330, angle: -80 },
              { type: 'booster', x: 290, y: 330, angle: -100 },
              { type: 'forceField', x1: 60, y1: 190, x2: 170, y2: 190, period: 3.4, on: 1.8 },
              { type: 'forceField', x1: 230, y1: 190, x2: 340, y2: 190, period: 3.4, on: 1.8, phase: 1.7 },
              { type: 'target', id: 'n-8', x: 120, y: 120, variant: 'node' },
              { type: 'target', id: 'n-9', x: 280, y: 120, variant: 'node' },
              { type: 'target', id: 'n-10', x: 200, y: 250, variant: 'node', dx: 50, period: 3.2 },
              { type: 'cage', bouletId: 'b3', x: 200, y: 80, hp: 3 },
              { type: 'bumper', x: 200, y: 380, r: 18 },
              { type: 'coins', path: [110, 290, 120, 200], n: 3 },
              { type: 'coins', path: [290, 290, 280, 200], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Les anneaux propulsent', icon: 'boost' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Noyau',
        kind: 'enemies',
        ambience: 'core',
        checkpoint: true,
        puzzles: [
          { id: 'p-blindage', kind: 'all', targets: ['d-2', 'n-11', 'n-12'] },
          { id: 'p-noyau', kind: 'timed', targets: ['n-13', 'n-14', 'n-15', 'n-16'], window: 18 },
        ],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-blindage' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'guard', id: 'd-2', x: 200, y: 250, dx: 90, period: 3.6, hp: 8 },
              { type: 'antigrav', x: 40, y: 140, w: 80, h: 310, period: 4.5, on: 2.6 },
              { type: 'antigrav', x: 280, y: 140, w: 80, h: 310, period: 4.5, on: 2.6, phase: 2.2 },
              { type: 'target', id: 'n-11', x: 80, y: 110, variant: 'node' },
              { type: 'target', id: 'n-12', x: 320, y: 110, variant: 'node' },
              { type: 'cage', bouletId: 'b4', x: 200, y: 140, hp: 3 },
              { type: 'bumper', x: 200, y: 370, r: 18 },
              { type: 'coins', path: [80, 420, 80, 300], n: 2 },
              { type: 'coins', path: [320, 420, 320, 300], n: 2 },
              { type: 'hint', x: 200, y: 440, text: 'Le drone et 2 nœuds', icon: 'guard' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-noyau' },
              { type: 'wallPipe', id: 'v-jet-g', side: 'left', y: 200, mode: 'steam', period: 3.4, on: 1.1 },
              { type: 'wallPipe', id: 'v-jet-d', side: 'right', y: 300, mode: 'steam', period: 3.4, on: 1.1, phase: 1.7 },
              { type: 'antigrav', x: 150, y: 180, w: 100, h: 270, period: 4.5, on: 2.4 },
              { type: 'target', id: 'n-13', x: 90, y: 280, variant: 'node' },
              { type: 'target', id: 'n-14', x: 310, y: 200, variant: 'node' },
              { type: 'target', id: 'n-15', x: 100, y: 130, variant: 'node', dx: 40, period: 3 },
              { type: 'target', id: 'n-16', x: 300, y: 120, variant: 'node', dx: 40, period: 3 },
              { type: 'cage', bouletId: 'b5', x: 200, y: 340, hp: 3 },
              { type: 'jar', x: 200, y: 145, coins: 8 },
              { type: 'hint', x: 200, y: 440, text: '4 nœuds en 18 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
