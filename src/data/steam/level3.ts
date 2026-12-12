import type { LevelDef } from '../types';

/**
 * Ère 4 — Niveau 3 : « L'Usine à Ressorts ». Nouveauté : les automates
 * souffleurs, qui gonflent leur soufflet puis soufflent le boulet vers le trou.
 *   1A–1B  Les Ateliers    un automate, puis un tuyau pour monter
 *   2      La Chaîne       2 jauges en 15 s malgré l'automate
 *   3A–3B  Le Beffroi      trois engrenages à cheval sur les bords, puis
 *                         l'automate et la jauge
 */
export function steam3(): LevelDef {
  return {
    id: 'steam-3',
    name: 'L’Usine à Ressorts',
    parTime: 230,
    sections: [
      {
        id: 's1',
        name: 'Les Ateliers',
        kind: 'ascent',
        ambience: 'factory',
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'right' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'automaton', id: 'a-1', x: 200, y: 200, dx: 70, period: 3.5, hp: 4, respawn: 8 },
              { type: 'cage', bouletId: 'b1', x: 90, y: 150, hp: 2 },
              { type: 'bumper', x: 300, y: 320, r: 20 },
              { type: 'coins', path: [320, 270, 320, 160], n: 4 },
              { type: 'hint', x: 200, y: 440, text: 'L’automate souffle !', icon: 'steam' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'left' },
            elements: [
              { type: 'wallPipe', id: 't-in', side: 'right', y: 390, mode: 'open', to: 't-out' },
              { type: 'wallPipe', id: 't-out', side: 'left', y: 170, mode: 'open' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 160, hp: 2 },
              { type: 'bumper', x: 130, y: 330, r: 20 },
              { type: 'coins', path: [270, 330, 270, 230], n: 4 },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'La Chaîne',
        kind: 'sprint',
        ambience: 'factory',
        checkpoint: true,
        puzzles: [{ id: 'p-chaine', kind: 'timed', targets: ['g-1', 'g-2'], window: 15 }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-chaine' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'automaton', id: 'a-2', x: 200, y: 160, dx: 80, period: 3.2, hp: 4, respawn: 8 },
              { type: 'target', id: 'g-1', x: 90, y: 250, variant: 'gauge' },
              { type: 'target', id: 'g-2', x: 310, y: 250, variant: 'gauge' },
              { type: 'cage', bouletId: 'b3', x: 200, y: 300, hp: 2 },
              { type: 'wallPipe', id: 'h-asp', side: 'right', y: 380, mode: 'suck', period: 3.8, on: 1.2 },
              { type: 'coins', path: [60, 420, 60, 320], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '2 jauges en 15 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Beffroi',
        kind: 'ascent',
        ambience: 'boiler',
        checkpoint: true,
        puzzles: [{ id: 'p-beffroi', kind: 'all', targets: ['a-3', 'g-1'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              // Trois engrenages en quinconce, à cheval sur les bords : leur face
              // intérieure monte. Coincé hors du terrain, on attend qu'il revienne.
              { type: 'gear', x: 380, y: 160, r: 70, speed: 0.16, coins: 2 },
              { type: 'gear', x: 20, y: 300, r: 70, speed: -0.16, coins: 2 },
              { type: 'gear', x: 380, y: 430, r: 70, speed: 0.16, coins: 2 },
              { type: 'bumper', x: 200, y: 360, r: 20 },
              { type: 'coins', path: [200, 260, 200, 180], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Les engrenages montent', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 140, requires: 'p-beffroi' },
              { type: 'automaton', id: 'a-3', x: 200, y: 270, dx: 60, period: 3.5, hp: 5, respawn: 10 },
              { type: 'target', id: 'g-1', x: 70, y: 160, variant: 'gauge' },
              { type: 'wallPipe', id: 'f-in', side: 'left', y: 400, mode: 'open', to: 'f-out' },
              { type: 'wallPipe', id: 'f-out', side: 'right', y: 150, mode: 'open' },
              { type: 'cage', bouletId: 'b4', x: 310, y: 250, hp: 3 },
              { type: 'jar', x: 280, y: 360, coins: 8 },
              { type: 'coins', path: [120, 390, 120, 330], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Renverse l’automate', icon: 'guard' },
            ],
          },
        ],
      },
    ],
  };
}
