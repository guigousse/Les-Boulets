/** Paysage autour de la table : bordures, grands éléments et monument final, propres à chaque ère. */
import * as THREE from 'three';
import type { Ambience } from '../data/types';
import { ball, box, cone, cyl, ring } from './kit';
import type { Part } from './kit';
import { cog } from './kits';
import type { Style } from './style';

/** Couleurs du monde autour de la table. */
export interface Outdoor {
  sky: string;
  ground: string;
  leaves: [string, string, string];
}
const DAY: Outdoor = { sky: '#8fe0e6', ground: '#4c9a3c', leaves: ['#3fae49', '#72cf48', '#279058'] };
const OUT: Partial<Record<Ambience, Outdoor>> = {
  dawn: DAY,
  jungle: { sky: '#9be8b8', ground: '#2f8040', leaves: ['#2c9a4a', '#5cc44a', '#1c7a50'] },
  blaze: { sky: '#ffb05a', ground: '#b5522a', leaves: ['#e8762c', '#ffab36', '#c4472a'] },
  dusk: { sky: '#a58ae0', ground: '#4a4088', leaves: ['#5a5ab8', '#7f7ae0', '#3f4a98'] },
  lagoon: { sky: '#8ff0ea', ground: '#1f8f8a', leaves: ['#24a878', '#5cd08a', '#168070'] },
  obsidian: { sky: '#7a62c0', ground: '#3a2f62', leaves: ['#6a4ab0', '#9a6ae0', '#45358a'] },
  market: { sky: '#ffdca0', ground: '#7aa03a', leaves: ['#5aa83a', '#a0cc40', '#3f8a48'] },
  desert: { sky: '#a8e4f0', ground: '#eec274', leaves: ['#4aa84a', '#86c84a', '#2f8a50'] },
  nile: { sky: '#a0ecea', ground: '#2fa0a8', leaves: ['#3fae5a', '#8ad04a', '#2a8a5a'] },
  sunset: { sky: '#ffb070', ground: '#d8803a', leaves: ['#8a9a3a', '#c8b03a', '#5a7a3a'] },
  tomb: { sky: '#6a78c8', ground: '#3a4688', leaves: ['#4a6ac0', '#6a90e0', '#35509a'] },
  rampart: { sky: '#a8dcff', ground: '#6aa84a', leaves: ['#3f9a4a', '#7ac04a', '#2f7a50'] },
  joust: { sky: '#b8e0ff', ground: '#86b04a', leaves: ['#4a9a48', '#9ac84a', '#357a4a'] },
  forge: { sky: '#e0804a', ground: '#5a2c24', leaves: ['#7a4030', '#a85a3a', '#5a3030'] },
  dungeon: { sky: '#6a7ab0', ground: '#33384e', leaves: ['#4a5a78', '#6a80a0', '#39455e'] },
  lair: { sky: '#d0505a', ground: '#4a1a26', leaves: ['#7a2e38', '#b0483a', '#54202e'] },
  station: { sky: '#ffd0a0', ground: '#94664a', leaves: ['#7a9a4a', '#a8b850', '#5a7a48'] },
  pipes: { sky: '#b0e0c8', ground: '#4f7a66', leaves: ['#4a9a78', '#7ac098', '#357a62'] },
  factory: { sky: '#e8b884', ground: '#7a5a44', leaves: ['#8a8a4a', '#b0a050', '#66703f'] },
  airship: { sky: '#ffc49a', ground: '#f0a88a', leaves: ['#ffe6d0', '#fff6ea', '#ffd0b4'] },
  boiler: { sky: '#d8683a', ground: '#4a261c', leaves: ['#7a4a2a', '#a8683a', '#54301f'] },
  orbit: { sky: '#2a3a80', ground: '#1a2456', leaves: ['#5a78d8', '#8ab0ff', '#3f52a8'] },
  greenhouse: { sky: '#3aa890', ground: '#1c5a50', leaves: ['#24c890', '#7affb8', '#1a9a80'] },
  quantum: { sky: '#6a4ad0', ground: '#33207a', leaves: ['#8a5af0', '#c08aff', '#5f3ac0'] },
  neon: { sky: '#7a2a9a', ground: '#26184e', leaves: ['#ff4fb8', '#4ae0ff', '#7a5af0'] },
  core: { sky: '#a02a4a', ground: '#3c1430', leaves: ['#d83a6a', '#ff7a9a', '#8a2a5a'] },
};
export const outdoor = (a: Ambience): Outdoor => OUT[a] ?? DAY;

type Rand = () => number;
const TAU = Math.PI * 2;
const PETALS = ['#ff5a8a', '#ffd23a', '#ffffff'];

/** Fourré qui borde la table ; `s` : côté (-1 à gauche, 1 à droite). */
export function hedge(v: Part[], st: Style, amb: Ambience, O: Outdoor, x: number, z: number, r: number, s: number, i: number, rand: Rand): void {
  const L = O.leaves;
  if (st.era === 'aztec' || amb === 'rampart' || amb === 'joust' || amb === 'airship' || amb === 'greenhouse' || amb === 'nile') {
    v.push([ball(r, x, 2, z, 1.2, 0.9, 1), L[i % 3]!, 1.6], [ball(r * 0.7, x + s * r, 4, z + r * 0.6), L[(i + 1) % 3]!, 1.4]);
    if (amb !== 'airship' && rand() < 0.35) for (let k = 0; k < 3; k++) v.push([ball(3.4, x + (rand() - 0.5) * r, r * 0.85 + 2, z + (rand() - 0.5) * r), amb === 'greenhouse' ? ['#ff7ae0', '#aaffee', '#ffffff'][k]! : PETALS[k]!, 0.8]);
  } else if (st.era === 'egypt' || amb === 'dungeon' || amb === 'lair' || amb === 'forge') {
    // Rochers à facettes, avec une touffe ou un cristal de temps en temps.
    const rock = st.era === 'egypt' ? (amb === 'tomb' ? ['#5a6cb8', '#7488d0'] : ['#e0a860', '#f4c880']) : [L[0], L[2]];
    v.push([new THREE.DodecahedronGeometry(r, 0).scale(1.2, 0.8, 1).rotateY(i * 1.7).translate(x, 3, z), rock[i % 2]!, 1.6]);
    v.push([new THREE.DodecahedronGeometry(r * 0.6, 0).rotateY(i).translate(x + s * r, 2, z + r * 0.7), rock[(i + 1) % 2]!, 1.4]);
    if (rand() < 0.45) {
      if (st.era === 'egypt' && amb !== 'tomb') for (let k = -2; k < 3; k++) v.push([cone(2.6, 24, 0, 12, 0, 5).rotateZ(-k * 0.32).translate(x + k * 2, 6, z + r * 0.9), L[(k + 2) % 3]!, 0.9]);
      else for (let k = -1; k < 2; k++) v.push([new THREE.OctahedronGeometry(5).scale(1, 2.4 - Math.abs(k), 1).rotateZ(-k * 0.4).translate(x + k * 7, r * 0.8 + 4, z + 4), amb === 'tomb' ? '#5fe0ff' : amb === 'dungeon' ? '#8ab0ff' : '#ff8a3a', 1]);
    }
  } else if (st.era === 'steam') {
    // Caisses, fûts, roues dressées et tuyaux à volant.
    if (i % 5 === 1) v.push([cog(r * 1.15, 10, 6, -3).rotateX(1.05).rotateZ(-s * 0.3).translate(x, r * 0.6, z), st.metal, 1.5], [cyl(r * 0.3, r * 0.3, 9, 0, 0, 0, 10).rotateX(1.05).rotateZ(-s * 0.3).translate(x, r * 0.6, z), '#8a3c20', 0.9]);
    else if (i % 5 === 3) v.push([cyl(r * 0.36, r * 0.36, r * 2, x, r * 0.5, z, 8), '#c8743a', 1.4], [cyl(r * 0.55, r * 0.55, 5, x, r * 1.45, z, 8), st.metal, 1.1], [new THREE.TorusGeometry(r * 0.62, 2.6, 5, 14).rotateX(Math.PI / 2).translate(x, r * 1.45 + 9, z), '#e0382a', 1.1], [box(r * 1.2, 2.6, 3, x, r * 1.45 + 9, z), '#e0382a', 0], [box(3, 2.6, r * 1.2, x, r * 1.45 + 9, z), '#e0382a', 0]);
    else if (i % 3 === 0) v.push([box(r * 1.7, r * 1.5, r * 1.7, x, r * 0.7 - 8, z, 0.2), '#b0743e', 1.5], [box(r * 1.75, 3, r * 1.75, x, r * 1.1 - 8, z, 0.2), '#7a4a26', 0.9]);
    else if (i % 3 === 1) v.push([cyl(r * 0.8, r * 0.8, r * 1.8, x, r * 0.8 - 8, z, 14), L[2]!, 1.5], [cyl(r * 0.86, r * 0.86, 3, x, r * 1.3 - 8, z, 14), st.metal, 0.8], [cyl(r * 0.86, r * 0.86, 3, x, r * 0.5 - 8, z, 14), st.metal, 0.8]);
    else v.push([cyl(r * 0.45, r * 0.45, 50, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(x, 2, z), st.rail, 1.4], [cyl(r * 0.6, r * 0.6, 7, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(x, 2, z), st.metal, 1.1]);
  } else {
    // Modules, cristaux et balises.
    if (i % 2) v.push([box(r * 1.6, r, r * 1.9, x, 0, z), '#3a4496', 1.4], [box(r * 1.2, 2, r * 1.4, x, r * 0.5 + 1, z), L[i % 3]!, 0.8]);
    else for (let k = -1; k < 2; k++) v.push([new THREE.OctahedronGeometry(r * 0.42).scale(1, 2 - Math.abs(k) * 0.6, 1).rotateZ(-k * 0.35).translate(x + k * r * 0.6, 6, z + k * 4), L[(k + 1 + i) % 3]!, 1.2]);
  }
}

/** Rayon au sol du grand élément `kind` (0..1). */
export const footOf = (kind: number, r: number): number => (kind < 0.5 ? r * 1.25 : kind < 0.82 ? r * 1.5 : 56);

/** Grand élément du paysage. */
export function landmark(v: Part[], st: Style, amb: Ambience, O: Outdoor, kind: number, x: number, z: number, h: number, r: number, stone: string, stone2: string, accent: string): void {
  const L = O.leaves;
  const palm = (): void => {
    v.push([cyl(4, 7, h * 1.5, x, h * 0.75 - 14, z, 8), '#a8703a']);
    for (let k = 0; k < 7; k++) v.push([ball(r * 0.62, 0, 0, 0, 1.5, 0.22, 0.5).translate(r * 0.8, 0, 0).rotateZ(-0.35).rotateY((k / 7) * TAU).translate(x, h * 1.5 - 12, z), L[k % 2]!, 1.5]);
  };
  const tree = (): void => void v.push([cyl(5, 8, h, x, h / 2 - 14, z, 8), '#8a5228'], [ball(r, x, h, z, 1, 0.85, 1), L[0], 2], [ball(r * 0.7, x + r * 0.6, h + 8, z + 6), L[1], 1.8], [ball(r * 0.62, x - r * 0.6, h + 5, z + 8), L[2], 1.8]);
  const cloud = (): void => void v.push([ball(r, x, 0, z, 1.3, 0.7, 1), L[1], 1.6], [ball(r * 0.8, x + r, -4, z + 6, 1.2, 0.7, 1), L[0], 1.5], [ball(r * 0.7, x - r, -5, z + 4, 1.2, 0.7, 1), L[2], 1.5]);
  if (st.era === 'aztec') {
    if (kind < 0.5) tree();
    else if (kind < 0.82) palm();
    else {
      // Ruine à degrés.
      for (let k = 0; k < 4; k++) v.push([box(76 - k * 18, 16, 76 - k * 18, x, -6 + k * 16, z), k % 2 ? stone : stone2, 1.8]);
      v.push([box(16, 14, 16, x, 56, z), accent, 1.5]);
    }
  } else if (st.era === 'egypt') {
    const [a, b] = amb === 'tomb' ? ['#6c80d0', '#5063b0'] : ['#f0c07a', '#dca058'];
    if (kind < 0.5 && amb !== 'tomb') palm();
    else if (kind < 0.82) {
      // Obélisque à pointe d'or.
      v.push([box(r * 1.2, 10, r * 1.2, x, -8, z), b!, 1.6], [cyl(r * 0.3, r * 0.46, h * 1.9, x, h * 0.95 - 8, z, 4), a!, 1.7], [cone(r * 0.32, 16, x, h * 1.9, z, 4), st.metal, 1.4]);
      for (let k = 0; k < 3; k++) v.push([box(4, 4, 3, x, h * (0.5 + k * 0.4), z + r * 0.3, 0), '#2a5fd0', 0.6]);
    } else v.push([cone(56, 66, x, 18, z, 4), a!, 2], [cone(18, 21, x, 41.5, z, 4), st.metal, 1.6]);
  } else if (st.era === 'medieval') {
    const wild = amb === 'forge' || amb === 'dungeon' || amb === 'lair';
    if (kind < 0.5) {
      if (wild) for (let k = 0; k < 3; k++) v.push([new THREE.DodecahedronGeometry(r * (1 - k * 0.24), 0).scale(1, 1.3, 1).rotateY(k * 2).translate(x + (k - 1) * r * 0.7, h * 0.3 - k * 4, z + k * 9), L[k]!, 1.8]);
      else {
        // Sapin à étages.
        v.push([cyl(4, 6, 24, x, 0, z, 8), '#7a4a28']);
        for (let k = 0; k < 3; k++) v.push([cone(r * (1 - k * 0.24), h * 0.6, x, 18 + k * h * 0.34, z, 9), L[k]!, 1.7]);
      }
    } else if (kind < 0.82) {
      // Tourelle au toit pointu et son oriflamme.
      v.push([cyl(r * 0.62, r * 0.7, h * 1.5, x, h * 0.75 - 14, z, 14), stone, 1.8], [cyl(r * 0.8, r * 0.74, 9, x, h * 1.5 - 12, z, 14), stone2, 1.5], [cone(r * 0.86, h * 0.9, x, h * 1.95 - 8, z, 14), kind < 0.66 ? '#d8382f' : '#2f62c8', 1.8]);
      v.push([box(r * 0.26, 13, 4, x, h * 0.9, z + r * 0.62), '#3a2a20', 0.8], [box(14, 9, 1.6, x + 7, h * 2.45 - 8, z), st.metal, 0.9]);
    } else {
      // Pan de rempart crénelé.
      v.push([box(100, 46, 26, x, 8, z), stone, 1.9]);
      for (let k = -2; k < 3; k++) v.push([box(13, 13, 28, x + k * 21.5, 36, z), stone2, 1.4]);
    }
  } else if (st.era === 'steam') {
    if (amb === 'airship' && kind < 0.82) cloud();
    else if (kind < 0.5) {
      // Cuve rivetée.
      v.push([cyl(r * 0.9, r * 0.9, h, x, h / 2 - 12, z, 18), L[0], 1.8], [new THREE.SphereGeometry(r * 0.9, 18, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1).translate(x, h - 12, z), st.rail, 1.7]);
      for (const k of [0.2, 0.75]) v.push([ring(r * 0.92, 2.4, x, h * k - 6, z), st.metal, 1]);
    } else if (kind < 0.82) {
      // Cheminée de brique.
      v.push([cyl(r * 0.4, r * 0.62, h * 2, x, h - 14, z, 14), '#b5553a', 1.8], [cyl(r * 0.56, r * 0.5, 10, x, h * 2 - 10, z, 14), '#6a3428', 1.5], [ring(r * 0.52, 2.2, x, h * 1.1, z), '#6a3428', 0.9]);
      for (let k = 0; k < 3; k++) v.push([ball(r * (0.42 + k * 0.14), x + k * 8, h * 2 + 6 + k * 15, z - k * 4), '#f2e6da', 1.3]);
    } else {
      // Grand engrenage posé au sol.
      v.push([cyl(38, 38, 12, x, -4, z, 24), st.metal, 1.8], [cyl(17, 17, 15, x, -3, z, 18), '#a8623a', 1.4]);
      for (let k = 0; k < 10; k++) v.push([box(15, 12, 13, 0, 0, 0).translate(43, 0, 0).rotateY((k / 10) * TAU).translate(x, -4, z), st.metal, 1.6]);
    }
  } else if (kind < 0.5) {
    if (amb === 'greenhouse') {
      // Champignon lumineux.
      v.push([cyl(5, 8, h, x, h / 2 - 14, z, 10), '#c8fff0', 1.4], [new THREE.SphereGeometry(r, 18, 7, 0, TAU, 0, Math.PI / 2).scale(1, 0.7, 1).translate(x, h - 16, z), L[0], 1.9]);
      for (let k = 0; k < 5; k++) v.push([ball(4, x + Math.cos(k * 1.26) * r * 0.55, h - 16 + r * 0.52, z + Math.sin(k * 1.26) * r * 0.55), '#e8ffd0', 0]);
    } else if (amb === 'orbit') {
      // Petite planète et son anneau.
      v.push([ball(r * 0.9, x, h * 0.5, z), L[0], 1.9], [new THREE.TorusGeometry(r * 1.35, 2.6, 6, 30).scale(1, 1, 0.5).rotateX(1.25).rotateZ(0.3).translate(x, h * 0.5, z), '#ffd0f0', 1]);
    } else for (let k = 0; k < 4; k++) v.push([new THREE.OctahedronGeometry(r * 0.44).scale(1, 2.3 - k * 0.35, 1).rotateZ((k - 1.5) * 0.3).translate(x + (1.5 - k) * r * 0.5, h * 0.5 - k * 3, z + (k % 2) * 9), L[k % 3]!, 1.5]);
  } else if (kind < 0.82) {
    // Tour aux étages éclairés.
    const w = r * 1.2;
    v.push([box(w, h * 2.1, w, x, h - 14, z), '#39408c', 1.9], [box(w * 0.6, 14, w * 0.6, x, h * 2.05 - 8, z), '#5a66c8', 1.4], [cyl(1.4, 1.4, 26, x, h * 2.05 + 10, z, 6), '#c8d4ff', 0.8], [ball(4, x, h * 2.05 + 24, z), L[0], 0.9]);
    for (let k = 0; k < 4; k++) v.push([box(w * 1.06, 4, w * 1.06, x, h * (0.3 + k * 0.42), z), L[(k + 1) % 3]!, 0]);
  } else {
    // Dôme de verre.
    v.push([cyl(46, 50, 12, x, -8, z, 24), '#4a55a8', 1.8], [new THREE.SphereGeometry(42, 24, 8, 0, TAU, 0, Math.PI / 2).translate(x, -2, z), '#9ae8ff', 1.8], [ring(43, 3, x, 0, z), L[0], 1], [cyl(6, 8, 6, x, 40, z, 12), L[1], 1.1]);
  }
}

/** Grand monument au bout du niveau. */
export function monument(v: Part[], st: Style, stone: string, stone2: string, accent: string): void {
  const Z = -230;
  if (st.era === 'aztec') {
    for (let k = 0; k < 6; k++) v.push([box(380 - k * 56, 34, 300 - k * 46, 200, 3 + k * 34, Z), k % 2 ? stone : stone2, 2.2]);
    v.push([box(70, 40, 50, 200, 226, Z), accent, 2], [cone(34, 30, 200, 260, Z, 4), st.metal, 2]);
  } else if (st.era === 'egypt') {
    v.push([cone(250, 250, 200, 110, Z, 4).rotateY(0), '#f0c07a', 2.4], [cone(64, 64, 200, 205, Z, 4), st.metal, 2.2]);
    for (const s of [-1, 1]) v.push([cone(130, 130, 200 + s * 260, 50, Z - 20, 4), '#dca058', 2.2]);
  } else if (st.era === 'medieval') {
    v.push([box(320, 130, 80, 200, 50, Z), stone, 2.3], [box(70, 90, 10, 200, 30, Z + 42), '#5a3420', 1.8]);
    for (let k = -3; k <= 3; k++) v.push([box(26, 22, 84, 200 + k * 44, 126, Z), stone2, 1.8]);
    for (const s of [-1, 1]) v.push([cyl(46, 50, 210, 200 + s * 180, 88, Z, 18), stone2, 2.2], [cone(62, 90, 200 + s * 180, 238, Z, 18), s < 0 ? '#d8382f' : '#2f62c8', 2.2]);
  } else if (st.era === 'steam') {
    v.push([box(330, 120, 110, 200, 45, Z), '#b5553a', 2.3], [box(350, 16, 126, 200, 110, Z), '#6a3428', 2]);
    for (let k = -2; k <= 2; k++) v.push([box(36, 44, 6, 200 + k * 62, 50, Z + 56), '#ffd873', 1.6]);
    // Grande horloge de gare, au centre de la façade.
    v.push([cyl(54, 54, 12, 0, 0, 0, 32).rotateX(Math.PI / 2 - 0.4).translate(200, 128, Z + 62), st.metal, 2.2], [cyl(45, 45, 14, 0, 0, 0, 30).rotateX(Math.PI / 2 - 0.4).translate(200, 128, Z + 62), '#fff4d8', 0]);
    const hand = (g: THREE.BufferGeometry, a: number): THREE.BufferGeometry => g.rotateZ(a).rotateX(-0.4).translate(200, 128, Z + 62);
    for (let k = 0; k < 12; k++) v.push([hand(box(k % 3 ? 3 : 5, k % 3 ? 7 : 11, 3, 0, 37, 7), (k / 12) * TAU), '#5a2c18', 0]);
    v.push([hand(box(6, 28, 3, 0, 11, 8), 1.05), '#3c1c10', 0], [hand(box(4, 38, 3, 0, 16, 9), -1.05), '#d8342f', 0]);
    for (const x of [90, 150, 320]) v.push([cyl(20, 26, 170, x, 190, Z, 16), '#c8703a', 2.1], [cyl(28, 25, 14, x, 276, Z, 16), st.metal, 1.8]);
  } else {
    v.push([cyl(90, 120, 60, 200, 10, Z, 28), '#39408c', 2.2], [cyl(44, 66, 190, 200, 120, Z, 24), '#5a66c8', 2.2], [ball(58, 200, 240, Z), '#b0f4ff', 2.2]);
    for (const [y, r] of [[60, 62], [130, 56], [190, 52]] as const) v.push([ring(r, 5, 200, y, Z), y === 130 ? '#ff4fb8' : '#5ff4ff', 1.2]);
    for (const s of [-1, 1]) v.push([box(70, 190, 70, 200 + s * 190, 70, Z - 10), '#2f3680', 2.1], [box(74, 8, 74, 200 + s * 190, 120, Z - 10), '#5ff4ff', 0], [box(74, 8, 74, 200 + s * 190, 80, Z - 10), '#ff4fb8', 0]);
  }
}

/** Motif peint au centre du sol. */
export function emblem(g: CanvasRenderingContext2D, st: Style, base: string, c: { a: string; b: string; gold: string }): void {
  const disc = (r: number, col: string, a = 1): void => {
    g.globalAlpha = a;
    g.fillStyle = col;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
  };
  const spikes = (n: number, r0: number, r1: number, r2: number, w: number): void => {
    g.globalAlpha = 0.6;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate((i / n) * TAU);
      g.fillStyle = i % 2 ? c.b : c.gold;
      g.beginPath();
      g.moveTo(-w, -r0);
      g.lineTo(0, i % 2 ? -r1 : -r2);
      g.lineTo(w, -r0);
      g.fill();
      g.restore();
    }
  };
  if (st.era === 'medieval') {
    // Écu écartelé.
    const shield = (k: number): void => {
      g.beginPath();
      g.moveTo(-100 * k, -112 * k);
      g.quadraticCurveTo(0, -132 * k, 100 * k, -112 * k);
      g.lineTo(100 * k, 10 * k);
      g.quadraticCurveTo(88 * k, 96 * k, 0, 142 * k);
      g.quadraticCurveTo(-88 * k, 96 * k, -100 * k, 10 * k);
      g.closePath();
    };
    g.globalAlpha = 0.6;
    g.fillStyle = c.gold;
    shield(1.05);
    g.fill();
    g.fillStyle = base;
    g.globalAlpha = 0.9;
    shield(0.97);
    g.fill();
    g.save();
    shield(0.9);
    g.clip();
    g.globalAlpha = 0.42;
    g.fillStyle = c.a;
    g.fillRect(-120, -140, 120, 140);
    g.fillRect(0, 0, 120, 160);
    g.fillStyle = c.b;
    g.fillRect(0, -140, 120, 140);
    g.fillRect(-120, 0, 120, 160);
    g.restore();
    return;
  }
  if (st.era === 'steam') {
    // Grand engrenage.
    g.globalAlpha = 0.4;
    g.fillStyle = c.gold;
    g.beginPath();
    for (let i = 0; i < 48; i++) {
      const r = i % 4 < 2 ? 140 : 118;
      const a = ((i + 0.5) / 48) * TAU;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
    disc(96, base, 0.95);
    disc(86, c.b, 0.3);
    g.globalAlpha = 0.9;
    g.fillStyle = base;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(Math.cos((i / 6) * TAU) * 54, Math.sin((i / 6) * TAU) * 54, 19, 0, 7);
      g.fill();
    }
    disc(22, c.gold, 0.55);
    return;
  }
  if (st.era === 'future') {
    // Orbites croisées et cible lumineuse.
    g.lineWidth = 5;
    g.globalAlpha = 0.6;
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = [c.a, c.b, c.gold][i]!;
      g.beginPath();
      g.ellipse(0, 0, 138, 52, (i / 3) * Math.PI, 0, 7);
      g.stroke();
    }
    disc(34, c.a, 0.35);
    disc(22, base, 1);
    disc(12, c.b, 0.8);
    return;
  }
  disc(142, c.a, 0.5);
  disc(133, base, 0.9);
  spikes(16, 84, 112, 128, 15);
  disc(86, c.a, 0.45);
  disc(78, c.gold, 0.6);
  disc(52, base, 0.8);
  if (st.era === 'egypt') {
    // Œil au cœur du disque.
    g.globalAlpha = 0.6;
    g.fillStyle = g.strokeStyle = '#2a4a9a';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-38, 0);
    g.quadraticCurveTo(0, -30, 38, 0);
    g.quadraticCurveTo(0, 24, -38, 0);
    g.stroke();
    g.beginPath();
    g.arc(0, -3, 10, 0, 7);
    g.fill();
  }
}
