import type { LevelDef } from '../types';
import { lane, mirrorLane } from '../patterns';

/**
 * Ère 5 — Niveau 4 : « La Ville Néon ». La gravité maîtrisée, avec un peu de
 * tout ce qui précède. Le plus long niveau de l'ère : sept salles, aucune
 * sortie libre.
 *   1A–1B     L'Avenue       nouveauté : les boucliers holographiques. Trois
 *                            nœuds dans l'ordre, deux derrière un bouclier qui
 *                            s'éclipse ;
 *                            puis 3 nœuds en 14 s sous le drone
 *   2A–2C     Les Tours      tuyau (il remonte au plafond, vers un nœud),
 *                            miroir (au fond d'un large couloir central ; nœuds
 *                            dans l'ordre), niche au propulseur : monter étage
 *                            par étage
 *   3A–3B     Le Belvédère   trois nœuds sous champ ; puis 5 nœuds en 24 s
 */
export function future4(): LevelDef {
  return {
    id: 'future-4',
    name: 'La Ville Néon',
    parTime: 400,
    sections: [
      {
        id: 's1',
        name: 'L’Avenue',
        kind: 'puzzle',
        ambience: 'neon',
        puzzles: [
          { id: 'p-avenue', kind: 'sequence', targets: ['n-1', 'n-2', 'n-3'] },
          { id: 'p-carrefour', kind: 'timed', targets: ['n-4', 'n-5', 'n-6'], window: 14 },
        ],
        rooms: [
          {
            id: '1A',
            label: '1A',
            exit: { side: 'left', requires: 'p-avenue' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'antigrav', x: 130, y: 190, w: 140, h: 260, period: 4.5, on: 2.6 },
              { type: 'forceField', x1: 130, y1: 175, x2: 270, y2: 175, period: 3.4, on: 1.8 },
              // Boucliers holographiques : ils s'éclipsent tour à tour ; on
              // tire sur le nœud quand le sien est éteint.
              { type: 'target', id: 'n-1', x: 90, y: 255, variant: 'node' },
              { type: 'phaseBlock', shape: 'rect', x: 90, y: 300, w: 96, h: 16, period: 3.2, on: 1.8 },
              { type: 'target', id: 'n-2', x: 310, y: 255, variant: 'node' },
              { type: 'phaseBlock', shape: 'rect', x: 310, y: 300, w: 96, h: 16, period: 3.2, on: 1.8, phase: 0.5 },
              { type: 'target', id: 'n-3', x: 200, y: 110, variant: 'node', dx: 50, period: 3.4 },
              { type: 'cage', bouletId: 'b1', x: 320, y: 120, hp: 3 },
              { type: 'bumper', x: 200, y: 360, r: 18 },
              { type: 'coins', path: [60, 420, 60, 320], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Les nœuds, un à un', icon: 'sequence' },
            ],
          },
          {
            id: '1B',
            label: '1B',
            exit: { side: 'right', requires: 'p-carrefour' },
            elements: [
              { type: 'guard', id: 'd-1', x: 200, y: 260, dx: 100, period: 3.2, hp: 6, respawn: 6 },
              { type: 'antigrav', x: 290, y: 150, w: 70, h: 300, period: 4, on: 2.2 },
              { type: 'target', id: 'n-4', x: 90, y: 150, variant: 'node' },
              { type: 'target', id: 'n-5', x: 325, y: 110, variant: 'node' },
              { type: 'target', id: 'n-6', x: 200, y: 140, variant: 'node', dx: 50, period: 2.8 },
              { type: 'bumper', x: 120, y: 360, r: 18 },
              { type: 'bumper', x: 250, y: 370, r: 18 },
              { type: 'coins', path: [90, 330, 90, 220], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '3 nœuds en 14 s', icon: 'timer' },
            ],
          },
        ],
      },
      {
        id: 's2',
        name: 'Les Tours',
        kind: 'ascent',
        ambience: 'neon',
        checkpoint: true,
        puzzles: [
          { id: 'p-tour', kind: 'all', targets: ['n-7', 'n-8'] },
          { id: 'p-miroir', kind: 'sequence', targets: ['n-10', 'n-9'] },
          { id: 'p-paroi', kind: 'all', targets: ['n-11', 'n-12'] },
        ],
        rooms: [
          {
            id: '2A',
            label: '2A',
            exit: { side: 'left', requires: 'p-tour' },
            spawn: { x: 200, y: 340 },
            elements: [
              // Le tuyau remonte le boulet en haut à droite et le crache vers n-7.
              // Ses deux bouches sont à droite : la sortie, à gauche, reste dégagée.
              { type: 'wallPipe', id: 't-in', side: 'right', y: 340, mode: 'open', to: 't-out' },
              { type: 'wallPipe', id: 't-out', side: 'right', y: 150, mode: 'open' },
              { type: 'target', id: 'n-7', x: 120, y: 125, variant: 'node' },
              { type: 'target', id: 'n-8', x: 300, y: 230, variant: 'node' },
              { type: 'cage', bouletId: 'b2', x: 200, y: 160, hp: 3 },
              { type: 'bumper', x: 170, y: 320, r: 20 },
              { type: 'coins', path: [200, 420, 200, 240], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Le tuyau mène en haut', icon: 'pipe' },
            ],
          },
          {
            id: '2B',
            label: '2B',
            exit: { side: 'right', requires: 'p-miroir' },
            elements: [
              // Le nœud mobile d'abord ; puis n-9 surgit dans la niche (avec la sortie) : seul le miroir y mène.
              { type: 'wall', points: [260, 20, 260, 160] },
              { type: 'wall', points: [260, 165, 380, 130] },
              { type: 'target', id: 'n-9', x: 296, y: 64, variant: 'node' },
              { type: 'mirror', id: 'm-n', x: 322, y: 128, to: 'm-f' },
              // Le miroir attend au fond d'un large couloir, au centre, là où montent les tirs.
              ...mirrorLane('m-f', 'm-n', 200, 280, 380, 80),
              { type: 'target', id: 'n-10', x: 130, y: 120, variant: 'node', dx: 40, period: 3 },
              { type: 'antigrav', x: 40, y: 170, w: 80, h: 280, period: 4.5, on: 2.4 },
              { type: 'bumper', x: 300, y: 300, r: 22 },
              { type: 'coins', path: [80, 250, 130, 220, 180, 200], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Visez le miroir', icon: 'mirror' },
            ],
          },
          {
            id: '2C',
            label: '2C',
            exit: { side: 'left', requires: 'p-paroi' },
            elements: [
              // Niche ouverte par le bas : le propulseur y envoie le boulet sur n-11.
              { type: 'wall', points: [290, 20, 290, 200] },
              { type: 'cage', bouletId: 'b3', x: 120, y: 260, hp: 3 },
              { type: 'target', id: 'n-11', x: 335, y: 110, variant: 'node' },
              { type: 'booster', x: 320, y: 330, angle: -90, power: 1400 },
              { type: 'antigrav', x: 40, y: 200, w: 80, h: 250, period: 4.5, on: 2.6 },
              { type: 'forceField', x1: 140, y1: 190, x2: 230, y2: 190, period: 3.4, on: 1.4 },
              { type: 'target', id: 'n-12', x: 185, y: 110, variant: 'node' },
              { type: 'bumper', x: 180, y: 300, r: 20 },
              { type: 'coins', path: [80, 420, 80, 280], n: 3 },
            ],
          },
        ],
      },
      {
        id: 's3',
        name: 'Le Belvédère',
        kind: 'sprint',
        ambience: 'core',
        checkpoint: true,
        puzzles: [
          { id: 'p-terrasse', kind: 'all', targets: ['n-13', 'n-14', 'n-15'] },
          { id: 'p-belvedere', kind: 'timed', targets: ['n-16', 'n-17', 'n-18', 'n-19', 'n-20'], window: 24 },
        ],
        rooms: [
          {
            id: '3A',
            label: '3A',
            exit: { side: 'right', requires: 'p-terrasse' },
            spawn: { x: 200, y: 340 },
            elements: [
              { type: 'forceField', x1: 40, y1: 180, x2: 150, y2: 180, period: 3.2, on: 1.8 },
              { type: 'forceField', x1: 250, y1: 180, x2: 360, y2: 180, period: 3.2, on: 1.8, phase: 1.6 },
              { type: 'target', id: 'n-13', x: 95, y: 110, variant: 'node' },
              { type: 'target', id: 'n-14', x: 305, y: 110, variant: 'node' },
              { type: 'target', id: 'n-15', x: 200, y: 260, variant: 'node', dx: 70, period: 3 },
              { type: 'antigrav', x: 50, y: 200, w: 90, h: 250, period: 4.5, on: 2.6 },
              { type: 'antigrav', x: 260, y: 200, w: 90, h: 250, period: 4.5, on: 2.6, phase: 2.2 },
              { type: 'booster', x: 200, y: 170, angle: -90 },
              { type: 'cage', bouletId: 'b4', x: 200, y: 90, hp: 3 },
              { type: 'bumper', x: 200, y: 370, r: 18 },
              { type: 'coins', path: [95, 420, 95, 300], n: 3 },
              { type: 'hint', x: 200, y: 440, text: 'Trois nœuds sous champ', icon: 'target' },
            ],
          },
          {
            id: '3B',
            label: '3B',
            elements: [
              { type: 'portal', x: 200, y: 70, requires: 'p-belvedere' },
              { type: 'guard', id: 'd-2', x: 200, y: 200, dx: 110, period: 3.4, hp: 6, respawn: 5 },
              { type: 'antigrav', x: 40, y: 100, w: 80, h: 350, period: 4.5, on: 2.4 },
              { type: 'antigrav', x: 280, y: 100, w: 80, h: 350, period: 4.5, on: 2.4, phase: 2.2 },
              { type: 'target', id: 'n-16', x: 80, y: 120, variant: 'node' },
              { type: 'target', id: 'n-17', x: 320, y: 120, variant: 'node' },
              { type: 'target', id: 'n-18', x: 150, y: 280, variant: 'node' },
              { type: 'target', id: 'n-19', x: 250, y: 280, variant: 'node' },
              { type: 'target', id: 'n-20', x: 200, y: 130, variant: 'node', dx: 40, period: 2.6 },
              { type: 'cage', bouletId: 'b5', x: 200, y: 360, hp: 3 },
              { type: 'jar', x: 300, y: 380, coins: 8 },
              { type: 'coins', path: [150, 420, 250, 420], n: 3 },
              { type: 'hint', x: 200, y: 440, text: '5 nœuds en 24 s', icon: 'timer' },
            ],
          },
        ],
      },
    ],
  };
}
