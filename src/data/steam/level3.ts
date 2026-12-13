import type { LevelDef } from '../types';
import { lane } from '../patterns';

/**
 * Ère 4 — Niveau 3 : « L'Usine à Ressorts ». Nouveauté : les automates
 * souffleurs, qui gonflent leur soufflet puis soufflent le boulet vers le trou.
 *   1A–1B  Les Ateliers    un automate, puis un tuyau raccourci vers la sortie
 *   2      La Chaîne       nouveautés : le jet de vapeur et le piston, qui
 *                          projettent le boulet au bon moment ; 2 jauges en
 *                          16 s, malgré l'automate
 *   3A–3B  Le Beffroi      une échelle de trois engrenages, puis l'automate
 *                         et la jauge cachée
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
              { type: 'wallPipe', id: 't-in', side: 'right', y: 300, mode: 'open', to: 't-out' },
              { type: 'wallPipe', id: 't-out', side: 'left', y: 210, mode: 'open' },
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
        puzzles: [{ id: 'p-chaine', kind: 'timed', targets: ['g-1', 'g-2'], window: 16 }],
        rooms: [
          {
            id: '2',
            label: '2',
            exit: { side: 'left', requires: 'p-chaine' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'automaton', id: 'a-2', x: 200, y: 160, dx: 55, period: 3.2, hp: 4, respawn: 8 },
              // À gauche, un jet de vapeur souffle par à-coups vers la jauge :
              // y entrer quand il siffle. À droite, un piston frappe en biais
              // vers l'autre jauge : passer devant au bon moment.
              { type: 'steamVent', x: 40, y: 170, w: 64, h: 130, dir: 'up', period: 3, on: 1 },
              { type: 'target', id: 'g-1', x: 72, y: 95, variant: 'gauge' },
              { type: 'piston', x: 262, y: 310, angle: -72, len: 40, period: 2.4 },
              { type: 'target', id: 'g-2', x: 325, y: 105, variant: 'gauge' },
              { type: 'block', shape: 'triangle', x: 350, y: 260, w: 50, h: 50, angle: 180 },
              { type: 'cage', bouletId: 'b3', x: 165, y: 300, hp: 2 },
              { type: 'wallPipe', id: 'h-asp', side: 'right', y: 380, mode: 'suck', period: 3.8, on: 1.2 },
              { type: 'coins', path: [60, 430, 60, 340], n: 4 },
              { type: 'hint', x: 200, y: 440, text: '2 jauges en 16 s', icon: 'timer' },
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
        puzzles: [{ id: 'p-beffroi', kind: 'all', targets: ['a-3', 'g-3'] }],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'left' },
            spawn: { x: 200, y: 340 },
            elements: [
              // Trois engrenages en quinconce, en escalier : chacun relance vers le
              // suivant (la flèche montre où l'on part), jusqu'à la sortie à gauche.
              { type: 'gear', x: 115, y: 340, r: 60, teeth: 6, speed: 0.16, coins: 2 },
              { type: 'gear', x: 285, y: 230, r: 60, teeth: 6, speed: -0.16, coins: 2 },
              { type: 'gear', x: 115, y: 120, r: 60, teeth: 6, speed: 0.16, coins: 2 },
              { type: 'coins', path: [220, 450, 220, 370], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'D’engrenage en engrenage', icon: 'climb' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 140, requires: 'p-beffroi' },
              { type: 'automaton', id: 'a-3', x: 200, y: 270, dx: 60, period: 3.5, hp: 5, respawn: 10 },
              { type: 'target', id: 'g-3', x: 85, y: 125, variant: 'gauge' },
              { type: 'wall', points: [130, 60, 130, 200] },
              { type: 'wallPipe', id: 'f-in', side: 'right', y: 330, mode: 'open', to: 'f-out' },
              { type: 'wallPipe', id: 'f-out', side: 'left', y: 120, mode: 'open' },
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
