/** Les modèles cartoon : boulet, bumpers, cibles, cages, jarres, portail, canon, végétation. */
import * as THREE from 'three';
import type { CharacterLook } from '../data/boulets';
import type { Palette } from '../render/ambience';
import type { Flipper } from '../core/physics';
import { bake, ball, bar, box, cone, cyl, ring, slab } from './kit';
import type { Part } from './kit';

const TAU = Math.PI * 2;
export const GOLD = '#ffc93a';

/** Inclinaison des visages vers la caméra. */
export const FACE_TILT = -0.86;

export interface BouletModel {
  root: THREE.Group;
  fur: THREE.Group;
  face: THREE.Group;
  pupils: THREE.Group;
  lids: THREE.Group;
}

/** Le boulet : boule de poils qui roule vraiment, visage toujours tourné vers nous. */
export function makeBoulet(r: number, look?: CharacterLook | null, knight?: string | null): BouletModel {
  const base = look?.fur ?? '#8a4c22';
  const light = look?.furLight ?? '#b9743c';
  const dark = look?.furDark ?? '#5a2f14';
  const parts: Part[] = [[ball(r * 0.86), base, 0.9]];
  const n = 90;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const a = i * 2.39996;
    const k = Math.sqrt(1 - y * y);
    const d = new THREE.Vector3(Math.cos(a) * k, y, Math.sin(a) * k);
    const g = new THREE.ConeGeometry(r * 0.24, r * 0.5, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d));
    g.translate(d.x * r * 0.93, d.y * r * 0.93, d.z * r * 0.93);
    parts.push([g, i % 3 ? base : i % 2 ? light : dark, i % 2 ? 0.8 : 0]);
  }
  const fur = bake(parts, true);

  const face = new THREE.Group();
  const f: Part[] = [];
  const z = r * 0.8;
  for (const s of [-1, 1]) {
    f.push([ball(r * 0.34, s * r * 0.34, r * 0.14, z, 1, 1.12, 0.62), '#ffffff', 0.7]);
    f.push([ball(r * 0.15, s * r * 0.66, -r * 0.2, z * 0.94, 1.1, 0.7, 0.5), '#ff8f7a', 0]);
  }
  // Muselière claire et sourire.
  f.push([ball(r * 0.34, 0, -r * 0.3, z * 0.94, 1.25, 0.75, 0.55), light, 0]);
  f.push([new THREE.TorusGeometry(r * 0.19, r * 0.045, 6, 12, Math.PI).rotateZ(Math.PI).translate(0, -r * 0.24, z * 1.2), '#2a1006', 0]);
  if (knight) {
    f.push([new THREE.SphereGeometry(r * 1.12, 18, 8, 0, TAU, 0, 1.15).translate(0, r * 0.05, 0), knight, 1]);
    f.push([box(r * 0.16, r * 0.75, r * 1.5, 0, r * 1.15, -r * 0.1), '#e0402a', 0.8]);
  } else {
    // Le toupet, signature du boulet.
    for (const [x, h, t] of [[0, 1, 0], [-0.24, 0.75, 0.5], [0.24, 0.75, -0.5]] as const)
      f.push([new THREE.ConeGeometry(r * 0.17, r * h * 0.85, 6).rotateZ(t).translate(x * r * 1.2, r * 1.15, r * 0.1), base, 0.8]);
  }
  if (look && !knight && look.outfit !== 'none') {
    const cols = [look.accent, '#2fc4b2', GOLD];
    [-0.5, 0, 0.5].forEach((t, i) =>
      f.push([new THREE.SphereGeometry(r * 0.3, 10, 8).scale(0.55, 1.8, 0.35).translate(0, r * 1.4, 0).rotateZ(-t).translate(0, 0, -r * 0.1), cols[i]!, 0.8]),
    );
  }
  face.add(bake(f));
  const pupils = bake([-1, 1].flatMap((s): Part[] => [
    [ball(r * 0.17, s * r * 0.32, r * 0.14, z + r * 0.17, 1, 1.15, 0.5), '#1c0a03', 0],
    [ball(r * 0.06, s * r * 0.32 - r * 0.06, r * 0.22, z + r * 0.27), '#ffffff', 0],
  ]));
  const lids = bake([-1, 1].map((s): Part => [ball(r * 0.37, s * r * 0.34, r * 0.14, z, 1, 1.12, 0.66), base, 0]));
  lids.visible = false;
  face.add(pupils, lids);
  face.rotation.x = FACE_TILT;
  const root = new THREE.Group();
  root.add(fur, face);
  return { root, fur, face, pupils, lids };
}

/** Bumper : totem trapu à la bouille grognonne, coiffé d'un disque solaire. */
export function makeBumper(r: number, pal: Palette, alt: boolean): THREE.Group {
  const cap = alt ? '#ff5a3a' : '#16c2ae';
  const body = alt ? '#ffb347' : '#ff7a45';
  const p: Part[] = [
    [cyl(r * 0.98, r * 1.04, 5, 0, 2.5, 0, 26), pal.wallDark],
    [cyl(r * 0.84, r * 0.9, 26, 0, 17, 0, 26), body],
    [cyl(r * 0.92, r, 6, 0, 32, 0, 26), cap],
    [new THREE.SphereGeometry(r * 0.92, 24, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, 35, 0), cap],
    [ring(r * 0.95, 2, 0, 34.5, 0), GOLD, 0.9],
    [cyl(r * 0.3, r * 0.36, 4, 0, 35 + r * 0.4, 0), GOLD, 0.9],
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    p.push([ball(r * 0.11, Math.cos(a) * r * 0.62, 35 + r * 0.31, Math.sin(a) * r * 0.62), '#fff1c4', 0]);
  }
  for (const s of [-1, 1]) {
    p.push([ball(r * 0.29, s * r * 0.35, 21, r * 0.76, 1, 1.1, 0.6), '#ffffff', 0.9]);
    p.push([ball(r * 0.13, s * r * 0.29, 20.5, r * 0.94), '#1c0a03', 0]);
    p.push([box(r * 0.62, 3.4, 4, 0, 0, 0).rotateZ(s * 0.42).translate(s * r * 0.36, 27, r * 0.88), INKY, 0]);
  }
  p.push([box(r * 0.8, 7, 3, 0, 9.5, r * 0.87), '#4a1208', 0.6]);
  for (const x of [-0.26, 0, 0.26]) p.push([box(r * 0.19, 3.6, 2, x * r, 11, r * 0.94), '#ffffff', 0]);
  return bake(p, true);
}
const INKY = '#2a1006';

export function makeFlipper(f: Flipper): THREE.Group {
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
  const stripe = [6, -f.r0 * 0.42, f.length * 0.92, -f.r1 * 0.42, f.length * 0.92, f.r1 * 0.42, 6, f.r0 * 0.42];
  return bake([
    [slab(pts, 17, 2, 2.5), '#1fc98a', 1.9],
    [slab(stripe, 2.4, 18.4), '#c9ffe4', 0],
    [cyl(8, 9, 5, 0, 21, 0), GOLD, 1.2],
    [ball(4, 0, 24, 0, 1, 0.6, 1), '#f0432c', 0.9],
  ], true);
}

export function makeCage(): { base: THREE.Group; bars: THREE.Group } {
  const base = bake([[cyl(25, 27, 5, 0, 2.5, 0, 24), '#8a5a2c'], [ring(24, 2.2, 0, 5.5, 0), GOLD, 0.8]]);
  const p: Part[] = [[ring(21, 2.6, 0, 34, 0), '#b5793a', 1.1]];
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    p.push([cyl(1.9, 2.1, 30, Math.cos(a) * 21, 20, Math.sin(a) * 21, 8), i % 2 ? '#c98a45' : '#a86a30', 0.9]);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    p.push([ball(5, Math.cos(a) * 21, 35, Math.sin(a) * 21, 1.3, 0.6, 1.3), i % 2 ? '#4fc04a' : '#7ddc4c', 0.9]);
  }
  return { base, bars: bake(p, true) };
}

export function makeCoin(): THREE.Group {
  return bake([
    [cyl(9, 9, 3.4, 0, 0, 0, 20).rotateX(Math.PI / 2), GOLD, 1.2],
    [cyl(6, 6, 4.4, 0, 0, 0, 16).rotateX(Math.PI / 2), '#ffe88a', 0],
    [box(2.4, 6.5, 5, 0, 0, 0), '#e09a1a', 0],
  ]);
}

export function makeJar(pal: Palette): THREE.Group {
  const prof = [[0, 0], [9, 0], [15, 10], [14, 20], [8, 27], [8, 30], [11, 33], [0, 33]].map(([x, y]) => new THREE.Vector2(x, y));
  return bake([
    [new THREE.LatheGeometry(prof, 20), '#e8743a', 1.6],
    [ring(14.8, 1.8, 0, 14, 0), pal.turquoise, 0],
    [ring(13, 1.4, 0, 21.5, 0), GOLD, 0],
    [cyl(8, 8, 1.5, 0, 33.4, 0), '#5a2410', 0],
    [ball(4, -2, 34, 1), GOLD, 0.7],
    [ball(3.6, 4, 34, -1), GOLD, 0.7],
  ]);
}

/** Cible solaire, brasero ou cristal ; éteinte ou allumée. */
export function makeTarget(variant: string, lit: boolean): THREE.Group {
  const stone = '#a89478';
  const p: Part[] = [];
  if (variant === 'flame') {
    p.push([cyl(9, 12, 10, 0, 5, 0, 8), stone], [cyl(16, 10, 9, 0, 14, 0, 16), lit ? '#ffb52e' : '#8a7a68'], [cyl(13, 13, 1, 0, 19, 0, 16), lit ? '#ff7a1a' : '#3a2a20', 0]);
    if (!lit) for (const [x, z] of [[-5, 2], [4, 3], [0, -5]] as const) p.push([ball(4.5, x, 20, z), '#5a4436', 0.8]);
  } else if (variant === 'crystal') {
    p.push([cyl(14, 16, 6, 0, 3, 0, 10), stone]);
    for (const [x, z, h, t] of [[0, 0, 34, 0], [-7, 3, 22, 0.35], [7, 3, 24, -0.35], [0, 7, 17, 0]] as const)
      p.push([new THREE.OctahedronGeometry(6).scale(1, h / 12, 1).rotateZ(t).translate(x, 6 + h / 2.4, z), lit ? '#4ff3ff' : '#6f7f94', 1]);
  } else {
    p.push([cyl(13, 16, 8, 0, 4, 0, 8), stone]);
    const sun: Part[] = [[cyl(12, 12, 5, 0, 0, 0, 24).rotateX(Math.PI / 2), lit ? '#ffd23a' : '#b9a68a']];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      sun.push([cone(3.6, 9, 0, 16, 0, 4).rotateZ(a), lit ? '#ff9a1f' : '#94826a', 0.9]);
    }
    sun.push([ring(8, 1.3).rotateX(Math.PI / 2).translate(0, 0, 3), lit ? '#fff3b0' : '#857358', 0]);
    for (const s of [-1, 1]) sun.push([ball(1.7, s * 3.4, 1.8, 3.4), '#3a1a08', 0]);
    sun.push([new THREE.TorusGeometry(3.4, 0.9, 5, 10, Math.PI).rotateZ(lit ? Math.PI : 0).translate(0, lit ? -1 : -5.4, 3.4), '#3a1a08', 0]);
    for (const [g, c, k] of sun) p.push([g.rotateX(-0.6).translate(0, 21, 0), c, k]);
  }
  return bake(p, true);
}

export function makeFlame(): THREE.Group {
  const g = new THREE.Group();
  for (const [r, h, c, y] of [[9, 28, '#ff5a1a', 12], [6.5, 20, '#ff9a24', 9.5], [3.8, 12, '#fff09a', 7]] as const) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9).translate(0, y, r * 0.2), new THREE.MeshBasicMaterial({ color: c }));
    g.add(m);
  }
  return g;
}

export function makePortal(pal: Palette): { root: THREE.Group; swirl: THREE.Mesh } {
  const p: Part[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    p.push([box(15, 11, 12).rotateZ(a + Math.PI / 2).translate(Math.cos(a) * 35, Math.sin(a) * 35, 0), i % 2 ? pal.wallLight : '#16b5a4', 1.4]);
  }
  p.push([new THREE.OctahedronGeometry(8).translate(0, 45, 3), GOLD, 1.3]);
  const root = new THREE.Group();
  const arch = bake(p);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ff9a1f';
  g.arc(64, 64, 64, 0, TAU);
  g.fill();
  g.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    g.strokeStyle = k % 2 ? '#fff6c0' : '#ffd84f';
    g.lineWidth = 11;
    g.beginPath();
    for (let i = 0; i <= 30; i++) {
      const a = (k / 4) * TAU + i * 0.13;
      g.lineTo(64 + Math.cos(a) * i * 2.1, 64 + Math.sin(a) * i * 2.1);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(31, 30), new THREE.MeshBasicMaterial({ map: tex }));
  root.add(arch, swirl);
  root.rotation.x = -0.75;
  root.position.y = 30;
  return { root, swirl };
}

/** Canon de relance : le boulet attend dans sa bouche. */
export function makeCannon(): { root: THREE.Group; barrel: THREE.Group } {
  const root = new THREE.Group();
  root.add(bake([[cyl(23, 27, 8, 0, 4, 0, 24), '#9a6a38'], [ring(23, 2.4, 0, 8, 0), GOLD, 0.9]]));
  const barrel = bake([
    [cyl(14, 11, 30, 0, 0, 0, 20).rotateZ(-Math.PI / 2).translate(16, 13, 0), '#17b8a6'],
    [ball(12, 0, 13, 0), '#0f8d80'],
    [cyl(17, 15, 7, 0, 0, 0, 20).rotateZ(-Math.PI / 2).translate(31, 13, 0), GOLD],
    [cyl(13.6, 13.6, 4, 0, 0, 0, 20).rotateZ(-Math.PI / 2).translate(12, 13, 0), '#ff5a3a', 0.9],
  ]);
  root.add(barrel);
  return { root, barrel };
}

export function makeHeart(): THREE.Group {
  return bake([[ball(6, -4, 3, 0), '#ff3b52'], [ball(6, 4, 3, 0), '#ff3b52'], [cone(9.2, 13, 0, -6, 0, 14).rotateX(Math.PI).translate(0, -11, 0), '#ff3b52']]);
}

/** Rampe / mur d'élément posé sur le plateau. */
export const wallParts = (ax: number, ay: number, bx: number, by: number, stone: string, cap: string): Part[] => [
  [bar(ax, ay, bx, by, 9, 20, 0, 9), stone],
  [bar(ax, ay, bx, by, 11, 5, 19, 11), cap, 1.2],
];

// ————————————————————————————————————— Niveaux 2 à 4

/** Vanne : roue à aubes en bois couchée sur un plot de pierre ; elle tourne à chaque coup. */
export function makeSluice(pal: Palette): { root: THREE.Group; wheel: THREE.Group } {
  const root = new THREE.Group();
  root.add(bake([[cyl(15, 18, 7, 0, 3.5, 0, 20), pal.wallDark], [ring(15.5, 1.8, 0, 7, 0), GOLD, 0.9]]));
  const p: Part[] = [[cyl(16, 16, 7, 0, 14, 0, 22), '#9a6232'], [cyl(12.5, 12.5, 7.6, 0, 14, 0, 18), '#c88a4a', 0]];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    p.push([box(9, 11, 5, 0, 0, 0, -a).translate(Math.cos(a) * 18, 14, Math.sin(a) * 18), k % 2 ? '#7a4a20' : '#a86a30', 1]);
  }
  for (let k = 0; k < 3; k++) p.push([box(25, 2.4, 3.4, 0, 17.9, 0, (k * Math.PI) / 3), '#5a3418', 0]);
  p.push([cyl(5, 5, 4, 0, 19, 0, 14), GOLD, 0.9]);
  const wheel = bake(p, true);
  root.add(wheel);
  return { root, wheel };
}

/** Flèche de la vanne : sens du courant relié, ou croix quand il est coupé. */
export function makeFlowSign(pal: Palette): { root: THREE.Group; arrow: THREE.Group; cross: THREE.Group } {
  const root = new THREE.Group();
  root.add(bake([[cyl(11, 11, 3, 0, 0, 0, 22).rotateX(Math.PI / 2), pal.water, 1.2]]));
  const arrow = bake([
    [box(10, 3, 2, -1.5, 0, 2.2), '#ffffff', 0],
    [cone(4.2, 6, 0, 0, 0, 3).rotateZ(-Math.PI / 2).translate(5, 0, 2.2), '#ffffff', 0],
  ]);
  const cross = bake([
    [box(12, 3, 2, 0, 0, 2.2).rotateZ(0.785), '#ffffff', 0],
    [box(12, 3, 2, 0, 0, 2.2).rotateZ(-0.785), '#ffffff', 0],
  ]);
  root.add(arrow, cross);
  root.rotation.x = FACE_TILT;
  return { root, arrow, cross };
}

/** Levier à plume : socle rond, manche de bois et panache de trois plumes. */
export function makeLever(pal: Palette): { root: THREE.Group; arm: THREE.Group } {
  const root = new THREE.Group();
  root.add(bake([[cyl(15, 17, 8, 0, 4, 0, 22), pal.wallDark], [cyl(12, 14, 3, 0, 9, 0, 20), pal.wallLight, 0.9], [ring(14, 1.8, 0, 8, 0), GOLD, 0.9]]));
  const p: Part[] = [[cyl(2.6, 3, 30, 0, 15, 0, 8), '#5a3418'], [ball(5, 0, 0, 0), GOLD, 1]];
  const cols = ['#2fbf5a', '#ffc23a', '#d8402a'];
  [-0.55, 0, 0.55].forEach((t, i) =>
    p.push([ball(5.2, 0, 0, 0, 0.6, 2.1, 0.32).translate(0, 9, 0).rotateZ(t).translate(0, 29, 0), cols[i]!, 0.9]),
  );
  p.push([ball(3.2, 0, 30, 0), GOLD, 0.8]);
  const arm = bake(p, true);
  arm.position.y = 9;
  root.add(arm);
  return { root, arm };
}

/** Aiguillage : planche de bois cerclée d'or, pivot de jade, plume au bout (le long de +x). */
export function makeDiverter(len: number, pal: Palette): THREE.Group {
  const p: Part[] = [
    [box(len + 6, 12, 13, len / 2, 8, 0), '#a86a30', 1.4],
    [box(len + 6.6, 3, 13.6, len / 2, 13.4, 0), '#c88a4a', 0],
  ];
  for (let x = 14; x < len - 6; x += 18) p.push([box(4, 12.6, 13.8, x, 8, 0), GOLD, 0]);
  p.push([ball(9, 0, 0, 0, 1.1, 0.45, 0.5).rotateY(-0.5).translate(len + 4, 15, 0), pal.red, 1]);
  p.push([cyl(9, 10, 22, 0, 11, 0, 18), '#2fbf8a', 1.3], [cyl(5, 5, 3, 0, 23, 0, 14), GOLD, 1]);
  return bake(p, true);
}

/** Bloc de construction : jade taillé, liseré d'or sur le dessus. */
export function makeBlock(poly: number[] | null, w: number): THREE.Group {
  const H = 26;
  const jade = '#1fae94';
  if (!poly) {
    const r = w / 2;
    return bake([[cyl(r, r, H, 0, H / 2, 0, 28), jade, 1.6], [cyl(r * 0.72, r * 0.72, 2, 0, H + 0.6, 0, 24), '#5fe0c4', 0], [ring(r * 0.86, 1.6, 0, H + 0.4, 0), GOLD, 0.8]], true);
  }
  // Liseré : le même contour, rentré vers le centre.
  const n = poly.length / 2;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) (cx += poly[i * 2]! / n), (cz += poly[i * 2 + 1]! / n);
  const inset = (k: number): number[] => poly.map((v, i) => (i % 2 ? cz + (v - cz) * k : cx + (v - cx) * k));
  return bake([
    [slab(poly, H, 0, 2.5), jade, 1.6],
    [slab(inset(0.78), 2, H - 0.4, 0), GOLD, 0],
    [slab(inset(0.62), 2.4, H - 0.2, 0), '#5fe0c4', 0],
  ], true);
}

/** Paroi de lave : coulée rougeoyante dans une gouttière de pierre noire. */
export function makeHazard(segs: [number, number, number, number][], ox: number, oz: number): { stone: THREE.Group; lava: THREE.Group } {
  const s: Part[] = [];
  const l: Part[] = [];
  for (const [ax, ay, bx, by] of segs) {
    const [a, b, c, d] = [ax - ox, ay - oz, bx - ox, by - oz];
    s.push([bar(a, b, c, d, 14, 8, 0, 12), '#3a2430', 1.2]);
    // Une muraille de lave, plus haute que les murets : on la voit de loin.
    l.push([bar(a, b, c, d, 8, 30, 0, 6), '#ff7a1a', 1.2]);
    l.push([bar(a, b, c, d, 3.4, 2, 30, 2), '#ffe04a', 0]);
    const len = Math.hypot(c - a, d - b);
    for (let t = 8; t < len - 4; t += 11) {
      const k = t / len;
      const h = 30 + ((t * 7) % 5);
      l.push([ball(3, a + (c - a) * k, h, b + (d - b) * k, 1, 0.75, 1), t % 22 < 11 ? '#ffd23a' : '#ff9a1f', 0]);
    }
  }
  return { stone: bake(s), lava: bake(l, true) };
}

/** Texture d'eau : vaguelettes, et chevrons blancs si le courant coule (vers +u). */
export function waterTexture(pal: Palette, flow: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = pal.water;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = pal.waterLight;
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (const y of [22, 86]) {
    g.beginPath();
    for (let x = 0; x <= 128; x += 4) g.lineTo(x, y + Math.sin((x / 128) * TAU) * 6);
    g.stroke();
  }
  if (flow) {
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 9;
    g.lineJoin = 'round';
    for (const [x, y] of [[40, 54], [104, 118]] as const) {
      g.beginPath();
      g.moveTo(x - 14, y - 18);
      g.lineTo(x, y - 4);
      g.lineTo(x - 14, y + 10);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
