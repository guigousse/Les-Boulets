/** Personnages : gardes de chaque ère, chevalier, archer, mages, geôlier, automate. */
import * as THREE from 'three';
import { bake, bakeLit, ball, box, cone, cyl, ring } from './kit';
import type { Part } from './kit';
import { GOLD, INKY, TAU, plate } from './models';
import type { Era } from './style';

export interface Figure {
  root: THREE.Group;
  /** Corps, qui brille quand il est touché. */
  body: THREE.Group;
  /** Bras, tourelle ou arme mobile. */
  arm: THREE.Group | null;
  /** Il flotte au lieu de marcher. */
  floats?: boolean;
}

/** Deux yeux tournés vers +z. */
function eyes(p: Part[], dx: number, y: number, z: number, r: number, white = '#ffffff', dark = INKY): void {
  for (const s of [-1, 1]) p.push([ball(r, s * dx, y, z, 1, 1.15, 0.6), white, 0.5], [ball(r * 0.5, s * dx * 0.92, y - r * 0.1, z + r * 0.5), dark, 0]);
}
const brow = (s: number, dx: number, y: number, z: number, w: number, c = INKY): Part => [box(w, 2, 2.4).rotateZ(s * 0.4).translate(s * dx, y, z), c, 0];
const boots = (p: Part[], dx: number, c: string, r = 5): void => {
  for (const s of [-1, 1]) p.push([ball(r, s * dx, r * 0.6, 2, 1, 0.75, 1.35), c, 1.1]);
};
function figure(p: Part[], arm: THREE.Group | null = null, extra: THREE.Object3D[] = []): Figure {
  const root = new THREE.Group();
  const body = bake(p, true);
  root.add(body, ...extra);
  if (arm) root.add(arm);
  return { root, body, arm };
}

function mummy(): Figure {
  const cloth = '#f2e4c0';
  const fold = '#c8b07e';
  const p: Part[] = [[cyl(9, 11, 22, 0, 15, 0, 16), cloth, 1.4], [ball(13, 0, 34, 0, 1, 0.95, 0.95), cloth, 1.5]];
  boots(p, 6, cloth, 5.5);
  for (const [y, r, t] of [[9, 11.2, 0.12], [15, 10.6, -0.14], [21, 10, 0.1]] as const) p.push([new THREE.TorusGeometry(r, 1.1, 5, 22).rotateX(Math.PI / 2 + t).translate(0, y, 0), fold, 0]);
  p.push([new THREE.TorusGeometry(12.6, 1.1, 5, 24).rotateX(Math.PI / 2 - 0.35).translate(0, 40, 0), fold, 0], [new THREE.TorusGeometry(12.6, 1.1, 5, 24).rotateX(Math.PI / 2 + 0.2).translate(0, 28, 0), fold, 0]);
  p.push([box(20, 6.5, 6, 0, 34.5, 9.6), '#3a2a34', 0.5]);
  // Bras tendus devant elle, bandelette qui pend.
  for (const s of [-1, 1]) p.push([new THREE.CapsuleGeometry(3.4, 14, 4, 9).rotateX(Math.PI / 2 - 0.15).translate(s * 10, 24, 11), cloth, 1.2], [ball(4, s * 10, 23, 20), fold, 1]);
  p.push([box(3, 13, 1.4, -10, 15, 19, 0.2), cloth, 0.8]);
  const lit = bakeLit([-1, 1].map((s): Part => [ball(2.5, s * 4.6, 34.6, 12.4, 1, 1, 0.5), '#ffe04a', 0]));
  return figure(p, null, [lit]);
}

function halberdier(): Figure {
  const p: Part[] = [[cyl(8, 12, 20, 0, 13, 0, 16), '#d8342f', 1.4], [cyl(11, 11, 3, 0, 13, 0, 16), '#5a3420', 0.8], [ball(2.4, 0, 13, 11), GOLD, 0.6], [ball(12, 0, 32, 0, 1, 0.95, 0.95), '#ffcf9f', 1.4]];
  boots(p, 5.5, '#5a3420');
  eyes(p, 4.4, 31.5, 10, 2.8);
  for (const s of [-1, 1]) p.push(brow(s, 4.6, 35, 11.4, 6), [ball(4.4, s * 13, 20, 1), '#c4cede', 1.1], [ball(3.4, s * 14, 14, 5), '#ffcf9f', 0.9]);
  // Moustache et chapel de fer.
  for (const s of [-1, 1]) p.push([ball(3.6, s * 3.2, 26.6, 11.4, 1.2, 0.55, 0.6), '#7a4a20', 0.6]);
  p.push([new THREE.SphereGeometry(12.6, 20, 7, 0, TAU, 0, Math.PI / 2).scale(1, 0.85, 1).translate(0, 35, 0), '#a8b6cc', 1.4], [cyl(16.5, 17, 2.4, 0, 36, 0, 22), '#c4cede', 1.1], [cone(2.6, 7, 0, 48, 0, 8), GOLD, 0.8]);
  // Hallebarde.
  const ax = new THREE.Shape();
  ax.moveTo(0, -6);
  ax.quadraticCurveTo(8, -9, 12, -10);
  ax.quadraticCurveTo(16, 0, 12, 10);
  ax.quadraticCurveTo(8, 9, 0, 6);
  const arm = bake([[cyl(1.6, 1.6, 58, 0, 29, 0, 8), '#8a5228', 1], [plate(ax, 2.4, -1.2).translate(1, 48, 0), '#d5def0', 1], [cone(3, 13, 0, 63, 0, 6), '#d5def0', 0.9]], true);
  arm.position.set(16, 0, 5);
  return figure(p, arm);
}

function drone(): Figure {
  const p: Part[] = [
    [ball(16, 0, 24, 0, 1, 0.94, 1), '#f4f6ff', 1.6], [ring(16.2, 1.8, 0, 22, 0), '#8f9df0', 0.9],
    [ball(11, 0, 26, 7.6, 1.05, 0.8, 0.8), '#1c2050', 0.9], [cyl(5, 8, 5, 0, 8.5, 0, 14), '#8f9df0', 1.1], [cyl(1, 1, 9, 0, 43, 0, 6), '#8f9df0', 0.7], [ball(2.8, 0, 48, 0), '#ff4fb8', 0.8],
  ];
  for (const s of [-1, 1]) p.push([ball(5.4, s * 17.5, 21, 1, 0.65, 1.2, 1), '#5668c8', 1.2]);
  const lit = bakeLit([[ball(3, -4.6, 27, 14.8, 1, 1.3, 0.5), '#5ffcff', 0], [ball(3, 4.6, 27, 14.8, 1, 1.3, 0.5), '#5ffcff', 0], [cyl(4, 1.5, 4, 0, 4, 0, 10), '#5ffcff', 0]]);
  return { ...figure(p, null, [lit]), floats: true };
}

/** Robot de cuivre ; `horn` : pavillon qui souffle (automate). */
function robot(horn: boolean): Figure {
  const p: Part[] = [
    [cyl(11, 13, 21, 0, 15, 0, 18), '#e0a02a', 1.5], [ring(12.4, 1.6, 0, 9, 0), '#8a4a26', 0.7], [ring(11.4, 1.6, 0, 23, 0), '#8a4a26', 0.7],
    [new THREE.SphereGeometry(11.5, 18, 8, 0, TAU, 0, Math.PI / 2).translate(0, 28, 0), '#c8703a', 1.4], [cyl(12.6, 12.6, 3.4, 0, 27.6, 0, 18), '#ffd07a', 1],
    [cyl(3, 3.4, 9, 6, 41, -4, 10), '#8a4a26', 1], [cyl(4.4, 4.2, 2.6, 6, 46, -4, 10), '#ffd07a', 0.8],
    [new THREE.TorusGeometry(5.6, 1.6, 7, 18).translate(0, 33, 9.6), '#ffd07a', 0.8], [ball(4.9, 0, 33, 8.6), '#fdf6e0', 0], [ball(2.3, 0, 33, 13), INKY, 0],
  ];
  boots(p, 6.5, '#8a4a26', 5.5);
  for (const s of [-1, 1]) p.push([ball(4, s * 14, 20, 0), '#8a4a26', 1], [cyl(2.2, 2.2, 9, s * 15.5, 13.5, 3, 8), '#c8703a', 0.9], [ball(3.8, s * 15.5, 8.5, 4), '#ffd07a', 0.9]);
  let arm: THREE.Group | null = null;
  const lit: Part[] = [[box(9, 6, 2, 0, 14, 12.4), '#ffb02a', 0.8]];
  if (horn) {
    arm = bake([[cyl(3.6, 3.6, 9, 0, 0, 0, 12).rotateZ(-Math.PI / 2).translate(15, 15, 0), '#8a4a26', 1], [cyl(10.5, 3.6, 13, 0, 0, 0, 18).rotateZ(-Math.PI / 2).translate(25, 15, 0), '#ffd07a', 1.4], [cyl(8.6, 8.6, 1, 0, 0, 0, 18).rotateZ(-Math.PI / 2).translate(31.8, 15, 0), '#5a2a16', 0]], true);
  }
  return figure(p, arm, [bakeLit(lit)]);
}

export function makeGuard(era: Era): Figure {
  return era === 'egypt' ? mummy() : era === 'steam' ? robot(false) : era === 'future' ? drone() : halberdier();
}
export const makeAutomaton = (): Figure => robot(true);

/** Chevalier : armure, panache bleu, épée brandie. */
export function makeKnight(): Figure {
  const steel = '#b4c2d8';
  const p: Part[] = [[cyl(9.5, 12, 20, 0, 13, 0, 16), steel, 1.5], [box(13, 14, 4, 0, 14, 9.5), '#2f62c8', 1], [cyl(12, 12, 3, 0, 9, 0, 16), '#6a5038', 0.8], [ball(13, 0, 33, 0, 1, 1, 1), steel, 1.5], [box(4, 25, 27, 0, 34, 0), '#dfe8f6', 0.8]];
  boots(p, 6, '#8290aa', 5.6);
  p.push([box(20, 5, 6, 0, 34, 10.2), '#1c1420', 0.6]);
  for (let k = -2; k < 3; k++) if (k) p.push([box(1.6, 6, 2, k * 3.4, 26.5, 12), '#4a5670', 0]);
  for (let k = 0; k < 4; k++) p.push([ball(5.4 - k * 0.7, 0, 49 + k * 1.6 - k * k * 1.2, -2 - k * 5.5, 0.8, 1, 1.2), k % 2 ? '#5a94ff' : '#2f6cf0', 1]);
  for (const s of [-1, 1]) p.push([ball(5.4, s * 13.5, 21, 0), '#dfe8f6', 1.2]);
  // Écu au bras gauche.
  p.push([cyl(8.5, 8.5, 3, 0, 0, 0, 18).rotateX(Math.PI / 2).rotateY(-0.5).translate(-15, 14, 8), '#d8342f', 1.2], [ball(2.8, -15.6, 14, 10.4), GOLD, 0.7]);
  const lit = bakeLit([-1, 1].map((s): Part => [ball(1.9, s * 4, 34, 13.6, 1.2, 0.9, 0.5), '#fff0a0', 0]));
  // L'épée pivote autour de l'épaule, à plat au-dessus du plateau.
  const arm = bake([[ball(4, 14, 0, 0), steel, 1], [box(4, 4, 13, 18, 0, 0), GOLD, 0.9], [box(44, 2.6, 7, 42, 0, 0), '#f0f5ff', 1.2], [new THREE.ConeGeometry(3.6, 9, 4).rotateZ(-Math.PI / 2).translate(68, 0, 0), '#f0f5ff', 1], [box(40, 3, 1.6, 42, 0, 0), '#a8b8d4', 0]], true);
  arm.position.y = 19;
  return figure(p, arm, [lit]);
}

/** Archer encapuchonné ; `arm` : l'arbalète, le long de +x. */
export function makeArcher(): Figure {
  const p: Part[] = [[cyl(7.5, 11.5, 20, 0, 13, 0, 16), '#8a5a30', 1.3], [cyl(9.5, 13, 9, 0, 20, 0, 16), '#2f9a4a', 1.2], [ball(11, 0, 31, 1), '#ffcf9f', 0], [ball(13, 0, 32.5, -2.4, 1, 1, 0.95), '#2f9a4a', 1.5], [cone(6, 14, 0, 0, 0, 10).rotateX(-1).translate(0, 43, -10), '#2f9a4a', 1.2], [ball(9.4, 0, 30.6, 5.4, 1, 1, 0.75), '#ffcf9f', 0.8]];
  boots(p, 5.5, '#5a3420');
  eyes(p, 4, 31, 11.4, 2.5);
  for (const s of [-1, 1]) p.push(brow(s, 4.2, 34.4, 12, 5));
  for (let k = 0; k < 3; k++) p.push([cyl(0.8, 0.8, 16, -9 + k * 2.4, 34, -11, 5), '#e8d8b0', 0.5], [ball(2, -9 + k * 2.4, 42, -11, 0.7, 1.4, 0.7), '#ff5a3a', 0.4]);
  const bow = new THREE.TorusGeometry(12, 1.5, 6, 16, Math.PI * 0.86).rotateZ(-Math.PI * 0.43).rotateX(Math.PI / 2).translate(8, 0, 0);
  const arm = bake([[box(26, 3.4, 4, 12, 0, 0), '#6a3a1c', 1], [bow, '#a86a30', 1], [box(20, 1.4, 1.6, 16, 2.4, 0), '#f0f5ff', 0.4], [new THREE.ConeGeometry(2.6, 6, 4).rotateZ(-Math.PI / 2).translate(28, 2.4, 0), '#d5def0', 0.7]], true);
  arm.position.y = 18;
  return figure(p, arm);
}

/** Mage au grand chapeau ; `arm` : le bâton à l'orbe. */
export function makeMage(robe: string, light: string): Figure {
  const p: Part[] = [[cone(15, 32, 0, 15, 0, 18), robe, 1.5], [cyl(15.4, 15.4, 3, 0, 2, 0, 18), GOLD, 0.8], [ball(10.5, 0, 30, 0), '#ffd9b4', 1.3]];
  // Barbe blanche.
  p.push([cone(8, 19, 0, 0, 0, 10).rotateX(Math.PI).scale(1, 1, 0.6).translate(0, 19, 8), '#f4f4ff', 1.1]);
  for (const s of [-1, 1]) p.push([ball(3.6, s * 3, 26, 9.6, 1.2, 0.6, 0.6), '#f4f4ff', 0.5]);
  eyes(p, 3.8, 31, 8.6, 2.5);
  p.push([cyl(18, 18.5, 2.6, 0, 37, 0, 24), robe, 1.2], [cone(11, 27, 0, 51, 0, 16), robe, 1.4], [ring(10.6, 1.8, 0, 39.6, 0), GOLD, 0.7], [ball(3, 0, 65, 0), light, 0.8]);
  for (const [x, y, z] of [[4, 47, 8], [-4, 52, 6]] as const) p.push([new THREE.OctahedronGeometry(2.2).translate(x, y, z), '#ffe27a', 0]);
  const arm = bake([[cyl(1.7, 2, 48, 0, 24, 0, 8), '#7a4a28', 1], [ring(5, 1.4, 0, 48, 0), GOLD, 0.7], [ball(3.4, 0, 22, 1), '#ffd9b4', 0.8]], true);
  arm.add(bakeLit([[ball(5.5, 0, 53, 0), light, 1.1]]));
  arm.position.set(17, 0, 5);
  return { ...figure(p, arm), floats: true };
}

/** Geôlier : cagoule de cuir, gros ventre, clé d'or au cou. */
export function makeJailer(): Figure {
  const p: Part[] = [[ball(16, 0, 17, 0, 1.05, 0.95, 0.95), '#e8b088', 1.5], [cyl(16.8, 16, 9, 0, 9, 0, 18), '#4a3a50', 1.2], [box(8, 7, 3, 0, 10.5, 16), GOLD, 0.9], [ball(13, 0, 37, 0), '#4a3a50', 1.5]];
  boots(p, 8, '#2f2434', 6.5);
  for (const s of [-1, 1]) p.push([ball(3.6, s * 4.8, 38, 10.6, 1.1, 1, 0.5), '#e8b088', 0], [ball(2.7, s * 4.8, 38, 12), '#ffffff', 0], [ball(1.3, s * 4.4, 37.6, 14), INKY, 0], brow(s, 5, 42, 12.4, 7, '#2a1c30'), [ball(6, s * 18, 21, 1), '#e8b088', 1.2], [cyl(4.6, 4.6, 5, s * 19, 14, 3, 12), '#8d99b0', 1]);
  p.push([box(9, 4, 2, 0, 30.6, 11.4), '#e8b088', 0], [box(6, 1.6, 1.4, 0, 30.4, 12.6), INKY, 0]);
  p.push([new THREE.TorusGeometry(10, 1, 5, 18, Math.PI).rotateZ(Math.PI).rotateX(-0.5).translate(0, 28, 10), '#ffe27a', 0]);
  const root = figure(p);
  const k = makeKey();
  k.scale.setScalar(0.62);
  k.position.set(0, 16, 18);
  root.root.add(k);
  return root;
}

export const makeKey = (): THREE.Group =>
  bake([[new THREE.TorusGeometry(6, 2.3, 8, 20).translate(0, 7, 0), GOLD, 1.2], [box(3.6, 17, 3.4, 0, -6, 0), GOLD, 1.2], [box(8, 3.4, 3.4, 4, -12, 0), GOLD, 1], [box(6, 3.2, 3.4, 3, -6.6, 0), GOLD, 1]], true);
