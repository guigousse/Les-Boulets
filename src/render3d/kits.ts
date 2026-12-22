/**
 * Objets communs à toutes les ères, taillés pour chacune : bumpers, flippers,
 * cages, trésors, canon, torches et garnitures des murs.
 */
import * as THREE from 'three';
import type { Flipper } from '../core/physics';
import { bake, bakeLit, ball, box, cone, cyl, glass, ring, slab } from './kit';
import type { Part } from './kit';
import { INKY, TAU, curve, plate } from './models';
import type { Style } from './style';

export interface Bumper3D {
  root: THREE.Group;
  /** Corps qui s'allume au choc. */
  body: THREE.Group;
  /** Pièce qui tourne en permanence, et sa vitesse. */
  spin: THREE.Group | null;
  speed: number;
}
const around = (n: number, r: number, f: (x: number, z: number, a: number, i: number) => void, a0 = 0): void => {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU;
    f(Math.cos(a) * r, Math.sin(a) * r, a, i);
  }
};
/** Roue dentée à plat : jante, moyeu, rayons et `n` dents ; épaisseur `h`. */
export function cog(r: number, n: number, h: number, y: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 4; i++) {
    const a = ((i - 0.5) / (n * 4)) * TAU;
    const q = i % 4 < 2 ? r : r * 0.8;
    if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    else s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    s.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.17, 0, TAU, true));
  }
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 3 }).rotateX(-Math.PI / 2).translate(0, y, 0);
}
/** Yeux ronds et sourcils froncés, sur la face avant d'un fût de rayon `r`. */
function glare(p: Part[], r: number, y: number, white = '#ffffff', iris = '#1c0a03'): void {
  for (const s of [-1, 1]) {
    p.push([ball(r * 0.27, s * r * 0.35, y, r * 0.78, 1, 1.05, 0.6), white, 0.9], [ball(r * 0.13, s * r * 0.3, y - 0.5, r * 0.95), iris, 0]);
    p.push([box(r * 0.6, 3.2, 4).rotateZ(s * 0.4).translate(s * r * 0.36, y + 6, r * 0.9), INKY, 0]);
  }
}

/** Bumper propre à l'ère ; `alt` : le second modèle, pour varier dans une salle. */
export function makeBumper(r: number, st: Style, alt: boolean): Bumper3D {
  const p: Part[] = [];
  const extra: THREE.Object3D[] = [];
  let spin: THREE.Group | null = null;
  let speed = 1;
  const G = st.metal;
  if (st.era === 'aztec') {
    // Totem de jade : masque denté sous une coiffe de plumes, ou pyramide à degrés.
    const [skin, hat] = alt ? ['#ff7a45', '#16b09f'] : ['#1fae94', '#ff5a3a'];
    p.push([cyl(r * 0.98, r * 1.04, 5, 0, 2.5, 0, 8), '#8a6a50', 1.5], [cyl(r * 0.86, r * 0.92, 27, 0, 17, 0, 24), skin!, 1.6], [ring(r * 0.93, 2.4, 0, 30, 0), G, 1]);
    glare(p, r, 21);
    p.push([box(r * 0.86, 7.5, 3, 0, 9.5, r * 0.87), '#4a1208', 0.8]);
    for (const x of [-0.3, -0.1, 0.1, 0.3]) p.push([box(r * 0.16, 3.8, 2, x * r, 11.2, r * 0.95), '#ffffff', 0]);
    for (const s of [-1, 1]) p.push([cyl(r * 0.24, r * 0.24, 4, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(s * r * 0.94, 17, 1), G, 1.1]);
    if (alt) for (let k = 0; k < 3; k++) p.push([box(r * (1.42 - k * 0.42), 6, r * (1.42 - k * 0.42), 0, 34 + k * 6, 0, Math.PI / 4), k % 2 ? G : hat!, 1.3]);
    else {
      for (let k = -3; k <= 3; k++) p.push([ball(6, 0, 11, 0, 0.72, 2, 0.35).rotateZ(-k * 0.36).translate(k * 1.6, 33, -r * 0.3), ['#ffc93a', '#ff4a8a', '#2a8ae0', '#ff5a3a'][Math.abs(k)]!, 1.1]);
      p.push([cyl(r * 0.8, r * 0.92, 6, 0, 33, 0, 20), hat!, 1.2], [ball(r * 0.24, 0, 34, r * 0.8, 1, 1, 0.6), '#5ff0d8', 0.9]);
    }
  } else if (st.era === 'egypt') {
    if (alt) {
      // Colonne au lotus, scarabée bleu posé dessus.
      p.push([cyl(r * 0.98, r * 1.04, 5, 0, 2.5, 0, 26), '#c08a3a', 1.5], [cyl(r * 0.7, r * 0.8, 20, 0, 14, 0, 22), '#f8dca0', 1.5], [cyl(r * 0.98, r * 0.7, 9, 0, 28, 0, 22), '#12b5c4', 1.4]);
      around(12, r * 0.84, (x, z, a, i) => void p.push([ball(3.6, 0, 0, 0, 0.8, 1.5, 0.5).rotateY(Math.PI / 2 - a).translate(x, 28, z), i % 2 ? '#ffd45c' : '#ffffff', 0.5]));
      around(7, r * 0.77, (x, z, a, i) => void p.push([box(4, [9, 5, 7][i % 3]!, 1.6, 0, 0, 0).rotateY(Math.PI / 2 - a).translate(x, 14, z), ['#2a5fd0', '#d8402a', '#12a5b8'][i % 3]!, 0]), 0.35);
      p.push([ball(r * 0.72, 0, 34, -2, 1, 0.62, 1.05), '#2a5fe8', 1.6], [box(1.8, 3, r * 1.2, 0, 34 + r * 0.42, -4), G, 0], [ball(r * 0.36, 0, 35, r * 0.66, 1.25, 0.8, 0.8), '#1a3f98', 1.2], [ball(r * 0.25, 0, 34 + r * 0.5, r * 0.3, 1, 0.7, 1), '#ff5a32', 1]);
      for (const s of [-1, 1]) p.push([ball(2.4, s * r * 0.22, 38, r * 0.9), '#ffffff', 0.6], [ball(1.2, s * r * 0.2, 38.4, r * 0.9 + 1.9), INKY, 0], [curve(r * 0.3, 1.5, 0, 0, 0, false).rotateX(-1.2).translate(s * r * 0.42, 36, r * 0.86), '#1a3f98', 0.6]);
    } else {
      // Buste de pharaon coiffé du némès rayé.
      p.push([cyl(r * 0.98, r * 1.04, 5, 0, 2.5, 0, 26), '#c08a3a', 1.5]);
      for (const [k, c] of [[0, '#2a5fd0'], [1, '#ffd45c'], [2, '#12b5c4']] as const) p.push([cyl(r * (0.9 - k * 0.05), r * (0.98 - k * 0.05), 3.4, 0, 6.5 + k * 3.2, 0, 24), c, 0.9]);
      p.push([cyl(r * 0.7, r * 0.72, 17, 0, 23, r * 0.14, 22), '#d8965a', 1.4]);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * 1.35;
        p.push([cyl(Math.cos(a + 0.22) * r * 0.96, Math.cos(a) * r * 0.96, 3.6, 0, 31 + k * 3.1, -1, 24), k % 2 ? '#ffd45c' : '#2a5fd0', k % 2 ? 0 : 1.2]);
      }
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) p.push([box(r * 0.36, 4, r * 0.7, s * r * (0.78 + k * 0.025), 28 - k * 4, r * 0.2), k % 2 ? '#ffd45c' : '#2a5fd0', 0.9]);
      for (const s of [-1, 1]) p.push([ball(r * 0.19, s * r * 0.29, 24, r * 0.8, 1.35, 0.85, 0.5), '#ffffff', 0.8], [ball(r * 0.1, s * r * 0.27, 24, r * 0.92), INKY, 0], [box(r * 0.5, 2.4, 3, s * r * 0.34, 28.4, r * 0.85), '#1c2c6a', 0], [box(r * 0.22, 1.6, 2.4, s * r * 0.54, 23.4, r * 0.76), '#1c2c6a', 0]);
      p.push([box(r * 0.34, 2.2, 2.4, 0, 17.4, r * 0.86), '#8a3a2a', 0], [cyl(2.8, 2, 9, 0, 12, r * 0.95, 8), '#2a5fd0', 0.8], [cone(3, 11, 0, 38, r * 0.88, 8), G, 1], [ball(2.8, 0, 43, r * 0.92), '#ff4a32', 0.7]);
    }
  } else if (st.era === 'medieval') {
    if (alt) {
      // Tourelle crénelée au toit d'ardoise.
      p.push([cyl(r * 0.98, r * 1.05, 6, 0, 3, 0, 22), '#6a7488', 1.5], [cyl(r * 0.78, r * 0.86, 26, 0, 17, 0, 22), '#b4c0d4', 1.6], [cyl(r * 1.0, r * 0.8, 6, 0, 32, 0, 22), '#8d99b0', 1.4]);
      around(9, r * 0.86, (x, z, a) => void p.push([box(r * 0.36, 8, r * 0.26).rotateY(Math.PI / 2 - a).translate(x, 38, z), '#c8d2e4', 1.1]), Math.PI / 2);
      p.push([cone(r * 0.68, r * 1.15, 0, 34 + r * 0.6, 0, 18), '#2f62c8', 1.6], [ball(3, 0, 35 + r * 1.2, 0), G, 1]);
      p.push([box(r * 0.52, 13, 3, 0, 10, r * 0.82), '#5a3420', 1], [cyl(r * 0.26, r * 0.26, 3, 0, 0, 0, 16).rotateX(Math.PI / 2).translate(0, 16.5, r * 0.82), '#5a3420', 1]);
      for (const s of [-1, 1]) p.push([box(3, 9, 2, s * r * 0.48, 22, r * 0.68), '#33384e', 0]);
      around(8, r * 0.83, (x, z, a, i) => void p.push([box(6, 3, 1.6).rotateY(Math.PI / 2 - a).translate(x, i % 2 ? 10 : 26, z), '#94a0b8', 0]), 0.2);
    } else {
      // Tonneau cerclé de fer, écu de tournoi posé dessus.
      const prof = [[0, 0], [0.84, 0], [0.98, 0.35], [0.98, 0.65], [0.84, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x! * r, y! * 29));
      p.push([new THREE.LatheGeometry(prof, 22), '#a8683a', 1.6]);
      around(14, r * 0.97, (x, z) => void p.push([box(1.4, 24, 1.4, x, 14.5, z), '#6e4022', 0]));
      for (const [y, k] of [[4, 0.92], [14.5, 1.0], [25, 0.92]] as const) p.push([cyl(r * k + 0.8, r * k + 0.8, 3.4, 0, y, 0, 26), '#7c8cab', 0.8]);
      p.push([cyl(r * 1.0, r * 1.04, 4, 0, 32, 0, 28), G, 1.4], [new THREE.SphereGeometry(r * 0.92, 24, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.24, 1).translate(0, 33.6, 0), '#f4f0e4', 0]);
      for (const q of [0, 2]) p.push([new THREE.SphereGeometry(r * 0.925, 10, 6, (q * Math.PI) / 2, Math.PI / 2, 0, Math.PI / 2).scale(1, 0.25, 1).translate(0, 33.6, 0), '#e0342c', 0]);
      p.push([ball(r * 0.27, 0, 33 + r * 0.22, 0, 1, 0.75, 1), G, 1.2]);
      around(8, r * 0.98, (x, z) => void p.push([ball(2, x, 34.4, z), '#fff0b8', 0]), 0.4);
    }
  } else if (st.era === 'steam') {
    if (alt) {
      // Bobine : cuve de fonte, roue dentée qui tourne, ampoule au filament ardent.
      p.push([cyl(r * 0.98, r * 1.06, 6, 0, 3, 0, 12), '#3c3440', 1.6], [cyl(r * 0.8, r * 0.84, 22, 0, 16, 0, 24), '#c8643a', 1.6]);
      for (let k = 0; k < 4; k++) p.push([ring(r * 0.84, 1.8, 0, 9 + k * 4.6, 0), k % 2 ? '#ffb068' : '#8a3c20', 0.5]);
      p.push([cyl(r * 0.42, r * 0.5, 9, 0, 34, 0, 16), G, 1.2]);
      spin = bake([[cog(r * 1.02, 10, 6, 26), G, 1.4], [cyl(r * 0.55, r * 0.55, 2, 0, 32, 0, 18), '#c8742e', 0.8]]);
      // Ampoule : cœur blanc, verre ambré, cage de laiton.
      extra.push(bakeLit([[ball(r * 0.27, 0, 45, 0, 1, 1.15, 1), '#fff3b0', 0]]));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(r * 0.46, 18, 12).scale(1, 1.1, 1).translate(0, 45, 0), glass('#ffb43a', 0.5));
      bulb.renderOrder = 2;
      extra.push(bulb);
      for (const a of [0, 1]) p.push([new THREE.TorusGeometry(r * 0.48, 1.3, 6, 22, Math.PI).rotateY((a * Math.PI) / 2 + 0.78).translate(0, 45, 0), '#5a3020', 0]);
    } else {
      // Chaudière : dôme riveté, hublot rougeoyant, volant de vanne qui tourne.
      p.push([cyl(r * 0.98, r * 1.06, 6, 0, 3, 0, 26), '#3c3440', 1.6], [cyl(r * 0.88, r * 0.9, 23, 0, 16, 0, 26), '#2f8a8c', 1.7], [new THREE.SphereGeometry(r * 0.88, 24, 7, 0, TAU, 0, Math.PI / 2).scale(1, 0.56, 1).translate(0, 28, 0), '#55b4ac', 1.6]);
      for (const y of [8, 27]) p.push([cyl(r * 0.95, r * 0.95, 4, 0, y, 0, 26), G, 1]);
      around(14, r * 0.95, (x, z) => void p.push([ball(1.7, x, 27, z), '#8a4a20', 0], [ball(1.7, x, 8, z), '#8a4a20', 0]), 0.1);
      p.push([cyl(r * 0.52, r * 0.52, 5, 0, 0, 0, 20).rotateX(Math.PI / 2).translate(0, 18.5, r * 0.88), G, 1.2]);
      for (const s of [-1, 1]) p.push([new THREE.TorusGeometry(6, 2.5, 7, 12, Math.PI).rotateZ(-s * Math.PI / 2).translate(s * r * 0.86, 18, 0), '#e8a850', 1]);
extra.push(bakeLit([[cyl(r * 0.4, r * 0.4, 1, 0, 0, 0, 20).rotateX(Math.PI / 2).translate(0, 18.5, r * 0.88 + 3), '#ff7a1c', 0], [ball(r * 0.27, 0, 16.5, r * 0.88 + 3, 1.1, 0.9, 0.2), '#ffe87a', 0], ...[-1, 1].map((k): Part => [box(1.8, r * 0.74, 1.6, k * r * 0.15, 18.5, r * 0.88 + 4.6), '#4a2418', 0])]));
      const top = 28 + r * 0.5;
      p.push([cyl(3, 4, 9, 0, top + 3, 0, 10), G, 1]);
      const w: Part[] = [[ring(r * 0.46, 2.5, 0, top + 7, 0), '#e0382a', 1.1], [ball(3.6, 0, top + 7, 0), G, 0.8]];
      for (let k = 0; k < 3; k++) w.push([box(r * 0.9, 2.4, 3, 0, top + 7, 0, (k / 3) * Math.PI), '#e0382a', 0]);
      spin = bake(w);
      speed = 0.8;
    }
  } else if (alt) {
    // Sentinelle : dôme blanc à visière, anneau en lévitation.
    p.push([cyl(r * 0.86, r * 1.05, 7, 0, 3.5, 0, 6), '#39408c', 1.6], [cyl(r * 0.6, r * 0.7, 9, 0, 11, 0, 20), '#5a66c8', 1.2], [ball(r * 0.86, 0, 26, 0, 1, 0.92, 1), '#f2f5ff', 1.7], [new THREE.SphereGeometry(r * 0.88, 22, 8, 0.45, 2.25, 1.05, 0.85).scale(1, 0.92, 1).translate(0, 26, 0), '#2a1a5a', 0]);
    p.push([cyl(1.6, 1.6, 10, 0, 26 + r * 0.95, 0, 8), '#8f9df0', 0.8]);
    extra.push(bakeLit([[ball(3.4, 0, 32 + r * 0.95, 0), '#ff4fb8', 0.8], ...[-1, 1].map((s): Part => [ball(r * 0.15, s * r * 0.3, 25, r * 0.82, 1, 1.35, 0.5), '#ff6ad0', 0]), [cyl(r * 0.78, r * 0.78, 2, 0, 7.6, 0, 6), '#ff4fb8', 0]]));
    spin = bake([[new THREE.TorusGeometry(r * 1.02, 2.4, 7, 34).rotateX(Math.PI / 2).translate(0, 15, 0), '#8f9df0', 1]]);
    around(3, r * 1.02, (x, z) => void spin!.add(bakeLit([[ball(4.2, x, 15, z), '#ffb0e4', 0.8]])));
    speed = 1.8;
  } else {
    // Réacteur : colonne de plasma entre deux coques, anneaux lumineux.
    p.push([cyl(r * 0.92, r * 1.06, 8, 0, 4, 0, 6), '#39408c', 1.7], [cyl(r * 0.7, r * 0.84, 5, 0, 10, 0, 20), '#aab6ff', 1.2]);
    p.push([cyl(r * 0.9, r * 0.74, 7, 0, 32, 0, 24), '#5a66c8', 1.5], [new THREE.SphereGeometry(r * 0.88, 24, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.42, 1).translate(0, 35.5, 0), '#e8eeff', 1.5]);
    around(3, r * 0.72, (x, z) => void p.push([cyl(2.2, 2.2, 18, x, 21, z, 8), '#8f9df0', 0.9]), Math.PI / 6);
    extra.push(bakeLit([[cyl(r * 0.5, r * 0.5, 17, 0, 21, 0, 18), '#28d8ff', 0], [cyl(r * 0.24, r * 0.24, 17.4, 0, 21, r * 0.3, 12), '#e8ffff', 0], [ring(r * 0.9, 1.9, 0, 35.6, 0), '#5ffcff', 0], [cyl(r * 0.27, r * 0.27, 3, 0, 35 + r * 0.36, 0, 6), '#28d8ff', 0]]));
    spin = bake([[new THREE.TorusGeometry(r * 0.96, 2, 6, 30, 1.7).rotateX(Math.PI / 2).translate(0, 21, 0), '#ffffff', 0.9], [new THREE.TorusGeometry(r * 0.96, 2, 6, 30, 1.7).rotateX(Math.PI / 2).rotateY(Math.PI).translate(0, 21, 0), '#ff4fb8', 0.9]]);
    speed = 2.4;
  }
  const root = new THREE.Group();
  const body = bake(p, true);
  root.add(body, ...extra);
  if (spin) root.add(spin);
  return { root, body, spin, speed };
}

export function makeFlipper(f: Flipper, st: Style): THREE.Group {
  const pts: number[] = [];
  const s = 10;
  for (let i = 0; i <= s; i++) {
    const a = Math.PI / 2 + (i / s) * Math.PI;
    pts.push(Math.cos(a) * f.r0, Math.sin(a) * f.r0);
  }
  for (let i = 0; i <= s; i++) {
    const a = -Math.PI / 2 + (i / s) * Math.PI;
    pts.push(f.length + Math.cos(a) * f.r1, Math.sin(a) * f.r1);
  }
  const L = f.length;
  /** Demi-largeur du bras à l'abscisse x. */
  const half = (x: number): number => f.r0 + ((f.r1 - f.r0) * x) / L;
  const band = (a: number, b: number, k: number, h = 2.2): THREE.BufferGeometry => slab([a, -half(a) * k, b, -half(b) * k, b, half(b) * k, a, half(a) * k], h, 18.4);
  const p: Part[] = [[slab(pts, 17, 2, 2.5), st.flipper, 1.9]];
  if (st.era === 'steam') {
    // Bielle : gorge usinée, boulons, engrenage au pivot.
    p.push([band(13, L * 0.86, 0.5), '#a85a28', 0.6], [band(15, L * 0.84, 0.18, 4), '#ffe09a', 0]);
    p.push([cyl(5.4, 5.4, 4, L, 20, 0, 6), '#c8743a', 0.9], [cog(10.5, 8, 4.5, 19), '#c8743a', 1.2], [ball(4.2, 0, 24, 0, 1, 0.7, 1), '#fff0c0', 0.8]);
  } else if (st.era === 'egypt') {
    // Aile : trois rangs de plumes.
    for (const [a, b, c] of [[11, 0.42, '#2a5fd0'], [0.42, 0.68, '#ffd45c'], [0.68, 0.95, '#ff6a3a']] as const) p.push([band(a < 1 ? L * a : a, L * b, 0.62), c, 0]);
    p.push([cyl(9, 10, 5, 0, 21, 0), st.metal, 1.2], [ball(5, 0, 24, 0, 1, 0.6, 1), '#ff5a32', 0.9]);
  } else if (st.era === 'medieval') {
    // Épée : lame d'acier, gouttière, garde dorée.
    p.push([slab([15, -7, L * 0.86, -4.5, L + 5, 0, L * 0.86, 4.5, 15, 7], 3.4, 18.4), '#eef4ff', 0.9], [slab([17, -1.3, L * 0.86, -0.8, L * 0.86, 0.8, 17, 1.3], 1, 21.6), '#94a4c4', 0]);
    p.push([box(5, 5, 21, 13, 21, 0), st.metal, 1.1], [cyl(8, 9, 5, 0, 21, 0), st.metal, 1.2], [ball(4.4, 0, 24, 0, 1, 0.6, 1), '#e0382f', 0.9]);
  } else if (st.era === 'future') {
    p.push([band(10, L * 0.98, 0.62, 1.4), '#2a2f7a', 0], [cyl(9, 10, 5, 0, 21, 0, 6), '#e8eeff', 1.2]);
  } else {
    // Jade gravé de triangles.
    p.push([band(8, L * 0.94, 0.5), st.stripe, 0]);
    for (let k = 0; k < 4; k++) p.push([slab([14 + k * L * 0.19, -half(20) * 0.36, 14 + k * L * 0.19 + 9, 0, 14 + k * L * 0.19, half(20) * 0.36], 1, 20.4), '#ff7a45', 0]);
    p.push([cyl(8, 9, 5, 0, 21, 0), st.metal, 1.2], [ball(4, 0, 24, 0, 1, 0.6, 1), st.sling, 0.9]);
  }
  const g = bake(p, true);
  if (st.era === 'future') g.add(bakeLit([[band(13, L * 0.94, 0.3, 2.6), '#6ffcff', 0], [cyl(5, 5, 2, 0, 24, 0, 6), '#ff4fb8', 0]]));
  return g;
}

export function makeCage(st: Style): { base: THREE.Group; bars: THREE.Group } {
  const b: Part[] = [];
  const p: Part[] = [];
  const lit: Part[] = [];
  const G = st.metal;
  const R = 21;
  if (st.era === 'egypt') {
    // Colonnettes à papyrus, frise bleue et or.
    b.push([cyl(25, 27, 5, 0, 2.5, 0, 8), '#e0a84a'], [cyl(23.4, 23.4, 2, 0, 5.6, 0, 8), '#12a5b8', 0]);
    around(8, R, (x, z) => void p.push([cyl(1.9, 2.4, 27, x, 18, z, 8), '#ffd873', 0.9], [cyl(4.2, 1.9, 6, x, 31, z, 10), '#12b5c4', 0.8], [ball(2.8, x, 7, z), '#2a5fd0', 0.6]), 0.39);
    p.push([ring(R, 2.8, 0, 35.5, 0), '#e8b03a', 1.1]);
    around(16, R, (x, z, a, i) => void p.push([box(5, 3.4, 4.6).rotateY(Math.PI / 2 - a).translate(x, 37, z), i % 2 ? '#2a5fd0' : '#ff6a3a', 0]));
  } else if (st.era === 'medieval') {
    // Cage de donjon : barreaux de fer en pointe, cadenas.
    b.push([cyl(25, 27, 5, 0, 2.5, 0, 24), '#7c8cab'], [cyl(22, 22, 1.4, 0, 5.4, 0, 20), '#6a4a30', 0]);
    around(10, R, (x, z) => void p.push([cyl(1.8, 1.8, 32, x, 20, z, 6), '#5e6880', 0.9], [cone(3.4, 8, x, 40, z, 6), '#c8d2e4', 0.8]), 0.31);
    for (const y of [15, 33]) p.push([ring(R, 2, 0, y, 0), '#4a5268', 0.9]);
    p.push([box(11, 10, 5, 0, 13, R + 2), G, 1.1], [new THREE.TorusGeometry(4, 1.4, 6, 12, Math.PI).translate(0, 18, R + 2), '#c8d2e4', 0.7], [box(2, 4.5, 1, 0, 12.6, R + 4.8), INKY, 0]);
  } else if (st.era === 'steam') {
    // Sas à tuyaux : collerettes boulonnées, manomètre.
    b.push([cyl(25, 27.5, 6, 0, 3, 0, 24), '#3c3440']);
    around(12, 24, (x, z) => void b.push([ball(1.7, x, 6.4, z), G, 0]));
    around(7, R, (x, z) => void p.push([cyl(2.7, 2.7, 28, x, 20, z, 10), '#c8643a', 1], [cyl(4.2, 4.2, 3, x, 9, z, 6), G, 0.7], [cyl(4.2, 4.2, 3, x, 30, z, 6), G, 0.7]), 0.22);
    p.push([ring(R, 3.6, 0, 35, 0), '#e08a48', 1.2]);
    around(7, R, (x, z, a) => void p.push([cyl(4.8, 4.8, 3.4, 0, 0, 0, 8).rotateX(Math.PI / 2).rotateY(-a).translate(x, 35, z), G, 0.7]), 0.67);
    p.push([cyl(6.5, 6.5, 3, 0, 0, 0, 16).rotateX(Math.PI / 2 - 0.5).translate(0, 38, R + 3), G, 1], [cyl(5, 5, 3.6, 0, 0, 0, 16).rotateX(Math.PI / 2 - 0.5).translate(0, 38, R + 3), '#fff6dc', 0], [box(1.2, 5, 1).rotateZ(-0.7).rotateX(-0.5).translate(1.4, 39, R + 5.4), '#d8342f', 0]);
  } else if (st.era === 'future') {
    // Champ de contention : faisceaux entre deux couronnes.
    b.push([cyl(24, 27.5, 6, 0, 3, 0, 8), '#39408c']);
    p.push([ring(R, 3.4, 0, 36, 0), '#e8eeff', 1.2]);
    around(4, R + 1, (x, z, a) => void p.push([box(9, 7, 7).rotateY(Math.PI / 2 - a).translate(x, 36, z), '#5a66c8', 1]), Math.PI / 4);
    lit.push([ring(R, 1.6, 0, 6.6, 0), '#5ffcff', 0]);
    around(8, R, (x, z, _a, i) => void lit.push([cyl(1.5, 1.5, 27, x, 20, z, 6), i % 2 ? '#ff7ad0' : '#5ffcff', 0]), 0.2);
  } else {
    // Bambous liés, fleurs aux nœuds.
    b.push([cyl(25, 27, 5, 0, 2.5, 0, 24), '#8a5a2c'], [ring(24, 2.2, 0, 5.5, 0), G, 0.8]);
    p.push([ring(R, 2.6, 0, 34, 0), '#c98a45', 1.1]);
    around(8, R, (x, z, _a, i) => void p.push([cyl(1.9, 2.1, 30, x, 20, z, 8), i % 2 ? '#c98a45' : '#a86a30', 0.9], [ring(2.2, 0.8, x, 20, z), '#7a4a20', 0]), 0.39);
    around(6, R, (x, z, _a, i) => void p.push([ball(5, x, 35, z, 1.3, 0.6, 1.3), i % 2 ? '#4fc04a' : '#7ddc4c', 0.9]));
  }
  const bars = bake(p, true);
  if (lit.length) bars.add(bakeLit(lit));
  return { base: bake(b), bars };
}

/** Trésor à briser : jarre, canope, coffre, coffre-fort à vapeur ou capsule. */
export function makeJar(st: Style): THREE.Group {
  const G = '#ffc93a';
  const lathe = (q: [number, number][]): THREE.BufferGeometry => new THREE.LatheGeometry(q.map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const p: Part[] = [];
  if (st.era === 'egypt') {
    // Vase canope à tête de chat.
    p.push([lathe([[0, 0], [9, 0], [15, 12], [15, 20], [10, 25], [0, 25]]), '#f4e0b0', 1.6], [ring(15, 1.8, 0, 14, 0), '#2a5fd0', 0], [ring(13.4, 1.6, 0, 20.6, 0), G, 0]);
    p.push([ball(9.5, 0, 31, 0, 1, 0.9, 0.95), '#2a2a48', 1.5]);
    for (const s of [-1, 1]) p.push([cone(4, 10, s * 5.6, 41, 0, 4), '#2a2a48', 1.2], [ball(2.3, s * 3.6, 32, 8, 1.2, 0.9, 0.5), G, 0], [ball(1, s * 3.6, 32, 9.1, 0.6, 1.2, 0.5), INKY, 0]);
    p.push([ring(9, 1.6, 0, 25, 0), G, 0.6], [ball(1.4, 0, 29.4, 9), '#ff8a7a', 0]);
    for (const [x, y, c] of [[-5, 9, '#d8402a'], [0, 8.4, '#2a5fd0'], [5, 9, '#12a5b8']] as const) p.push([box(2.6, 6, 1.4, x, y, 12.6), c, 0]);
  } else if (st.era === 'medieval') {
    // Coffre entrouvert, débordant d'or.
    p.push([box(32, 14, 22, 0, 7, 0), '#a8683a', 1.6]);
    for (const x of [-11, 11]) p.push([box(4, 15, 23.4, x, 7.2, 0), '#8d99b0', 0.6]);
    for (let i = 0; i < 9; i++) p.push([cyl(4.6, 4.6, 2, 0, 0, 0, 12).rotateX(0.5 + (i % 3) * 0.3).rotateY(i).translate(-11 + (i % 5) * 5.5, 15.5 + (i % 3) * 1.4, -2 + (i % 4) * 2.6), i % 2 ? G : '#ffe88a', 0.7]);
    p.push([cyl(11, 11, 32, 0, 0, 0, 18).rotateZ(Math.PI / 2).scale(1, 0.72, 1).rotateX(-0.75).translate(0, 23, -9), '#8a5230', 1.6]);
    for (const x of [-11, 11]) p.push([cyl(11.7, 11.7, 4, 0, 0, 0, 18).rotateZ(Math.PI / 2).scale(1, 0.72, 1).rotateX(-0.75).translate(x, 23, -9), '#8d99b0', 0.6]);
    p.push([box(7, 8, 3, 0, 10, 11.6), G, 1], [box(1.8, 3.6, 1, 0, 9.6, 13.2), INKY, 0]);
  } else if (st.era === 'steam') {
    // Coffre-fort rond : porte à volant, hublot de pièces.
    p.push([cyl(15, 16.5, 5, 0, 2.5, 0, 22), '#3c3440', 1.4], [cyl(14, 14, 20, 0, 14, 0, 22), '#4a7a80', 1.6], [new THREE.SphereGeometry(14, 20, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, 24, 0), '#5f98a0', 1.5]);
    for (const y of [6.5, 24]) p.push([cyl(14.8, 14.8, 3, 0, y, 0, 22), G, 0.8]);
    p.push([cyl(8.6, 8.6, 4, 0, 0, 0, 18).rotateX(Math.PI / 2).translate(0, 15, 12.6), '#e08a48', 1.1], [new THREE.TorusGeometry(5, 1.3, 6, 16).translate(0, 15, 16), G, 0.6], [box(10, 1.6, 1.6, 0, 15, 16), G, 0], [box(1.6, 10, 1.6, 0, 15, 16), G, 0]);
    p.push([cyl(5.5, 5.5, 3, 0, 32, 0, 14), G, 1.1], [box(1.6, 3.4, 6, 0, 33, 0), '#c88a1a', 0]);
  } else if (st.era === 'future') {
    p.push([cyl(12, 15, 7, 0, 3.5, 0, 8), '#39408c', 1.5], [cyl(12, 11, 6, 0, 33, 0, 16), '#e8eeff', 1.4], [cyl(5, 5, 3, 0, 37, 0, 6), '#ff4fb8', 0.8], [new THREE.OctahedronGeometry(8).scale(0.8, 1.2, 0.8).translate(0, 19, 0), G, 1.1]);
  } else {
    p.push([lathe([[0, 0], [9, 0], [15, 10], [14, 20], [8, 27], [8, 30], [11, 33], [0, 33]]), st.jar[0], 1.6], [ring(14.8, 1.8, 0, 14, 0), st.jar[1], 0], [ring(13, 1.4, 0, 21.5, 0), G, 0]);
    p.push([cyl(8, 8, 1.5, 0, 33.4, 0), '#5a2410', 0], [ball(4, -2, 34, 1), G, 0.7], [ball(3.6, 4, 34, -1), G, 0.7]);
    for (let k = -1; k < 2; k++) p.push([box(4, 4, 2, k * 6, 9, 12.6 - Math.abs(k) * 2.2), '#ffd45c', 0]);
  }
  const g = bake(p);
  if (st.era === 'future') {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 23, 18).translate(0, 19, 0), glass('#9af4ff', 0.34));
    pod.renderOrder = 2;
    g.add(pod, bakeLit([[ring(12.6, 1.3, 0, 7.6, 0), '#5ffcff', 0], [ring(11.8, 1.3, 0, 30, 0), '#ff4fb8', 0]]));
  }
  return g;
}

/** Canon de relance : le boulet attend dans sa bouche. */
export function makeCannon(st: Style): { root: THREE.Group; barrel: THREE.Group } {
  const root = new THREE.Group();
  const G = st.metal;
  const [plinth, tube, breech, sash] = { aztec: ['#9a6a38', '#17b8a6', '#0f8d80', '#ff5a3a'], egypt: ['#c08a3a', '#2a5fd0', '#1a3f98', '#12b5c4'], medieval: ['#8a5a30', '#5e6880', '#4a5268', '#e0382f'], steam: ['#3c3440', '#c8643a', '#8a3c20', '#4a9a98'], future: ['#39408c', '#e8eeff', '#8f9df0', '#ff4fb8'] }[st.era] as [string, string, string, string];
  root.add(bake([[cyl(23, 27, 8, 0, 4, 0, st.era === 'future' ? 8 : 24), plinth], st.era === 'steam' ? [cog(25, 14, 3.4, 7), G, 0.9] : [ring(23, 2.4, 0, 8, 0), G, 0.9]]));
  const along = (g: THREE.BufferGeometry, x: number): THREE.BufferGeometry => g.rotateZ(-Math.PI / 2).translate(x, 13, 0);
  const p: Part[] = [[along(cyl(14, 11, 30), 16), tube], [ball(12, 0, 13, 0), breech], [along(cyl(17, 15, 7), 31), G], [along(cyl(13.6, 13.6, 4), 12), sash, 0.9]];
  if (st.era === 'steam') p.push([along(cyl(14.6, 14.6, 3), 21), G, 0.7], [cyl(5.5, 5.5, 3, 0, 26, 0, 14), G, 0.9], [cyl(4.2, 4.2, 3.6, 0, 26, 0, 14), '#fff6dc', 0]);
  const barrel = bake(p);
  root.add(barrel);
  return { root, barrel };
}

/** Colonne-lumière du bord de table : vasque, brasero, bec de gaz ou tube à plasma. */
export function torch(p: Part[], st: Style, x: number, z: number, stone: string): void {
  const G = st.metal;
  if (st.era === 'steam') {
    p.push([cyl(5, 8, 8, x, 4, z, 8), '#3c3440', 1.3], [cyl(3, 3.6, 30, x, 20, z, 10), '#3c3440', 1.2], [cyl(10, 6, 5, x, 36, z, 8), G, 1.2], [ring(3.8, 1.6, x, 22, z), G, 0.6]);
    around(4, 9, (a, b) => void p.push([box(1.8, 24, 1.8, x + a, 50, z + b), '#3c3440', 0.6]), Math.PI / 4);
    p.push([cone(14, 11, x, 67, z, 8), '#3c3440', 1.4], [ball(3, x, 74, z), G, 0.9]);
  } else if (st.era === 'future') {
    p.push([cyl(9, 12, 10, x, 5, z, 6), '#39408c', 1.4], [cyl(9, 9, 6, x, 58, z, 6), '#39408c', 1.3], [cyl(4, 4, 6, x, 64, z, 6), '#e8eeff', 1]);
  } else if (st.era === 'medieval') {
    p.push([cyl(6, 9, 34, x, 17, z, 8), '#7a4a28', 1.4], [cyl(12, 7, 7, x, 37, z, 10), '#4a5268', 1.2], [ring(12, 1.6, x, 42, z), '#8d99b0', 0.7]);
    around(6, 12, (a, b) => void p.push([box(1.8, 8, 1.8, x + a, 43, z + b), '#4a5268', 0.6]));
  } else p.push([cyl(9, 11, 36, x, 18, z, 10), stone], [cyl(13, 9, 8, x, 38, z, 12), G, 1.2]);
}
/** Tubes et globes lumineux des colonnes, à part : ils ignorent l'éclairage. */
export function torchGlow(st: Style, x: number, z: number): THREE.Object3D[] {
  if (st.era === 'future') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 46, 14).translate(x, 33, z), glass('#5ff4ff', 0.4));
    tube.renderOrder = 2;
    return [bakeLit([[cyl(4, 4, 46, x, 33, z, 10), '#c8ffff', 0]]), tube];
  }
  if (st.era !== 'steam') return [];
  const pane = new THREE.Mesh(new THREE.CylinderGeometry(9, 8, 24, 8).translate(x, 50, z), glass('#ffd890', 0.35));
  pane.renderOrder = 2;
  return [pane];
}

/** Médaillon du grand coin de pierre, à la hauteur `y`. */
export function badge(p: Part[], st: Style, x: number, y: number, z: number, a: string, b: string): void {
  const G = st.metal;
  if (st.era === 'egypt') {
    // Œil d'Horus en relief.
    p.push([cyl(20, 21, 4, x, y, z, 28), '#2a5fd0', 1.2], [ring(20, 1.8, x, y + 2, z), G, 0.8], [ball(12, x, y + 2, z, 1.1, 0.3, 0.66), '#ffffff', 0.9], [cyl(5, 5, 3, x, y + 4, z, 16), INKY, 0], [box(24, 3, 3.4, x, y + 3, z - 11), G, 0.6], [box(3, 3, 9, x - 3, y + 3, z + 11), G, 0.6]);
  } else if (st.era === 'medieval') {
    // Écu sur deux épées croisées.
    for (const s of [-1, 1]) p.push([box(4, 3, 48, 0, 0, 0, s * 0.75).translate(x, y + 1, z), '#dfe8f8', 0.9], [box(13, 4, 4, 0, 0, 0, s * 0.75).translate(x + s * 11, y + 1, z + 12), G, 0.8]);
    const s = new THREE.Shape();
    s.moveTo(-13, 14);
    s.quadraticCurveTo(0, 18, 13, 14);
    s.quadraticCurveTo(14, -6, 0, -18);
    s.quadraticCurveTo(-14, -6, -13, 14);
    p.push([plate(s, 5, 0).rotateX(-Math.PI / 2).translate(x, y + 1, z), a, 1.3], [box(4, 3, 26, x, y + 5.6, z + 1), G, 0], [box(22, 3, 4, x, y + 5.6, z - 4), G, 0]);
  } else if (st.era === 'steam') {
    // Cadran de pression sous sa bague de laiton.
    p.push([cyl(18, 19, 5, x, y, z, 26), G, 1.4], [cyl(14.6, 14.6, 6, x, y, z, 24), '#fff6dc', 0]);
    for (let i = 0; i < 7; i++) p.push([box(1.8, 6.6, 4, 0, 0, 10.8, 2.1 - i * 0.7).translate(x, y, z), i < 2 ? '#e0402a' : '#5a3a24', 0]);
    p.push([box(2.6, 2, 13, 0, 0, -4, 0.7).translate(x, y + 4, z), '#d8342f', 0.4], [ball(3, x, y + 4, z, 1, 0.6, 1), '#5a3a24', 0]);
  } else if (st.era === 'future') {
    p.push([cyl(20, 21, 4, x, y, z, 6), '#39408c', 1.3], [cyl(16, 16, 5, x, y, z, 6), a, 0], [cyl(13, 13, 6, x, y, z, 6), '#1a1c4a', 0], [cyl(6, 6, 8, x, y, z, 6), b, 0.8]);
  } else {
    p.push([cyl(19, 20, 5, x, y, z, 24), a, 1.2], [cyl(11, 12, 5, x, y + 3, z, 20), G, 1], [ball(5, x, y + 6, z, 1, 0.6, 1), b, 0.8]);
    around(8, 15, (dx, dz) => void p.push([ball(2.2, x + dx, y + 2.8, z + dz), G, 0]));
  }
}

/** Collier posé sur une lisse, dans l'axe `ry` : bride, sceau, clou ou diode selon l'ère. */
export function collar(p: Part[], st: Style, x: number, z: number, ry: number, i: number): void {
  const at = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateY(ry).translate(x, 0, z);
  if (st.era === 'steam') {
    p.push([at(box(9, 26.6, 10.4, 0, 13.3, 0)), '#8a3c20', 0.8], [at(box(5, 27.6, 11.4, 0, 13.8, 0)), st.metal, 0.6]);
    for (const s of [-1, 1]) p.push([at(cyl(1.5, 1.5, 2, 0, 28, s * 3, 6)), '#6a3418', 0]);
  } else if (st.era === 'egypt') p.push([at(box(10, 25.8, 8.6, 0, 12.9, 0)), i % 2 ? '#12b5c4' : '#ff6a3a', 0], [at(box(3, 26.4, 9, 0, 13.2, 0)), st.metal, 0.5]);
  else if (st.era === 'medieval') p.push([at(box(8, 26, 9.4, 0, 13, 0)), '#5e6880', 0.7], [at(cone(2.6, 5, 0, 28, 0, 4)), st.metal, 0.6]);
  else if (st.era === 'future') p.push([at(box(12, 25.6, 9, 0, 12.8, 0)), '#e8eeff', 0.7], [at(box(6, 26.4, 4, 0, 13.2, 0)), i % 2 ? '#ff4fb8' : '#5ffcff', 0]);
  else p.push([at(box(9, 25.8, 9, 0, 12.9, 0)), '#ffc93a', 0.7], [at(box(4, 26.8, 4, 0, 13.4, 0)), '#ff5a3a', 0]);
}
