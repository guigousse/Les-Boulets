/** Les cinq boss, en grand : chacun rend son modèle et la façon de l'animer. */
import * as THREE from 'three';
import { bake, bakeLit, ball, box, cone, cyl, glow, ring } from './kit';
import type { Part } from './kit';
import { GOLD, INKY, TAU, plate } from './models';

export interface BossLook {
  time: number;
  /** Garde ouverte : on peut le blesser. */
  open: boolean;
  /** Attaque en préparation puis lancée (0..1). */
  attack: number;
  hurt: number;
  rage: number;
  /** Direction du boulet (unitaire). */
  dx: number;
  dy: number;
  dt: number;
}
export interface BossModel {
  root: THREE.Group;
  /** Hauteur de la bouche ou de la gueule, d'où part l'attaque. */
  mouth: number;
  tick: (l: BossLook) => void;
}
const LEAN = -0.55;
const group = (...o: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.add(...o);
  return g;
};
/** Plaque découpée dans un contour [x, y, …]. */
const cutout = (pts: number[], h: number, z = 0): THREE.BufferGeometry => {
  const s = new THREE.Shape();
  for (let i = 0; i < pts.length; i += 2) i ? s.lineTo(pts[i]!, pts[i + 1]!) : s.moveTo(pts[0]!, pts[1]!);
  return plate(s, h, z);
};

function serpent(): BossModel {
  const jade = '#1fb07c';
  const light = '#7ae8a8';
  const p: Part[] = [
    [ball(38, 0, 4, 0, 1.08, 0.86, 0.9), jade, 2.2], [ball(26, 0, -8, 22, 1.15, 0.72, 0.9), light, 1.8],
    [box(46, 15, 20, 0, -25, 24), '#c8b48e', 1.8], [box(38, 5, 21, 0, -17.5, 25), '#5a1a20', 0],
  ];
  for (let i = 0; i < 6; i++) p.push([box(5.2, 7.5, 4, -16 + i * 6.4, -19, 34), '#fffbe8', 0.8]);
  for (const s of [-1, 1]) {
    p.push([ball(10.5, s * 17, 12, 25, 1.05, 1, 0.65), '#ffe04a', 1.6], [ball(4.6, s * 16, 11, 32, 0.6, 1.4, 0.5), INKY, 0], [box(24, 6.5, 8).rotateZ(s * 0.32).translate(s * 18, 22, 26), '#128a60', 1.4]);
    p.push([ball(2.6, s * 7, -4, 43), '#0f6a4a', 0], [cyl(11, 11, 6, 0, 0, 0, 20).rotateZ(Math.PI / 2).translate(s * 42, -4, 2), GOLD, 1.5], [cyl(5.4, 5.4, 8, 0, 0, 0, 16).rotateZ(Math.PI / 2).translate(s * 42.5, -4, 2), '#2fd0c4', 0.9]);
  }
  for (const [x, y] of [[0, 26], [-12, 24], [12, 24], [-6, 32], [6, 32]] as const) p.push([ball(5, x, y, 14 - Math.abs(x) * 0.2, 1, 0.6, 0.8), light, 0.9]);
  const face = bake(p, true);
  const cols = ['#ff5a3a', '#ffc23a', '#2fd0c4', '#ff5a9a', '#4a8aff'];
  const f: Part[] = [];
  for (let i = 0; i < 11; i++) {
    const a = ((i - 5) / 5) * 1.35;
    f.push([ball(9, 0, 0, 0, 0.85, 3, 0.35).translate(0, 56 - Math.abs(i - 5) * 1.6, 0).rotateZ(-a), cols[i % 5]!, 1.5], [ball(3.4, 0, 0, 0, 0.8, 1.8, 0.6).translate(0, 72 - Math.abs(i - 5) * 1.6, 1.5).rotateZ(-a), GOLD, 0]);
  }
  const plume = bake(f, true);
  plume.position.z = -12;
  const head = group(plume, face);
  head.position.y = 46;
  head.rotation.x = LEAN;
  // Corps : anneaux qui ondulent derrière la tête.
  const seg = bake([[ball(20, 0, 0, 0, 1, 0.9, 1), jade, 1.8], [ring(19.6, 2.6, 0, 3, 0), GOLD, 0.8]]);
  const tail = Array.from({ length: 9 }, () => seg.clone());
  return {
    root: group(head, ...tail), mouth: 34,
    tick: (l) => {
      tail.forEach((m, i) => {
        const k = 1 - i * 0.075;
        m.scale.setScalar(k);
        m.position.set(-22 - i * 15 + Math.sin(l.time * 2 - i * 0.7) * 7, 17 * k, -16 - Math.sin(i * 0.62) * 30 + Math.cos(l.time * 1.6 - i * 0.6) * 6 + i * 8);
      });
      head.rotation.set(LEAN + l.dy * 0.1, l.dx * 0.3, Math.sin(l.time * 1.7) * 0.05);
      plume.scale.setScalar(1 + Math.sin(l.time * 2.4) * 0.03 + l.rage * 0.14 + l.attack * 0.1);
      glow(face, l.hurt > 0 || l.rage > 0 ? '#ff5a3a' : '#8affc0', l.hurt > 0 ? 0.8 : l.rage > 0 ? 0.6 : l.open ? 0.22 : 0);
    },
  };
}

function sphinx(): BossModel {
  const sand = '#eab35c';
  const lapis = '#2a5fd0';
  const p: Part[] = [[ball(34, 0, 25, -14, 1.35, 0.75, 1), sand, 2.2], [box(30, 34, 20, 0, 24, 16), '#f2c878', 1.8]];
  for (const s of [-1, 1]) {
    p.push([new THREE.CapsuleGeometry(10.5, 34, 5, 12).rotateX(Math.PI / 2).translate(s * 27, 11, 22), sand, 1.9], [ball(13, s * 27, 11, 42, 1.1, 0.8, 0.9), '#f2c878', 1.8]);
    for (const k of [-1, 0, 1]) p.push([box(1.8, 9, 4, s * 27 + k * 6, 9, 53), '#8a5a24', 0], [cone(2.2, 6, 0, 0, 0, 6).rotateX(Math.PI / 2 + 0.4).translate(s * 27 + k * 6, 4, 56), '#fffbe8', 0.6]);
  }
  for (let i = 0; i < 4; i++) p.push([box(26 - i * 2, 4.6, 3, 0, 36 - i * 7.4, 26.4), i % 2 ? '#12b5c4' : lapis, 0.8]);
  const body = bake(p, true);
  const h: Part[] = [[ball(22, 0, 0, 6, 1, 1.1, 0.95), '#ffd98a', 1.8]];
  // Némès rayé : bandes larges au-dessus du front, pans qui tombent.
  for (let i = 0; i < 6; i++) h.push([new THREE.TorusGeometry(23.5 - i * 0.4, 4.2, 7, 22, Math.PI).translate(0, 2 + i * 0.8, 6 - i * 6), i % 2 ? GOLD : lapis, 1.2]);
  h.push([ball(23, 0, 5, -12, 1.02, 0.95, 0.9), lapis, 1.6]);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) h.push([box(13 + i * 1.4, 6.4, 12, s * (25 + i * 0.9), -1 - i * 6.6, 2), i % 2 ? lapis : GOLD, 1.1]);
  h.push([ball(5.6, 0, 24, 22, 1, 1.4, 0.8), GOLD, 1.2], [ball(2.6, 0, 27, 26), '#ff4a3a', 0.7], [cyl(3.6, 5, 17, 0, -28, 20, 10), lapis, 1.2]);
  for (const s of [-1, 1]) {
    h.push([ball(5.4, s * 8.6, 3, 24, 1.35, 0.85, 0.5), '#ffffff', 1.1], [ball(2.7, s * 8, 3, 27), INKY, 0], [box(16, 3, 3).rotateZ(-s * 0.14).translate(s * 9, 11, 25), lapis, 0], [box(9, 2.2, 2).rotateZ(-s * 0.1).translate(s * 17.4, 2, 21.6), lapis, 0]);
  }
  h.push([cone(3.4, 9, 0, -3, 28, 6), '#f0b85a', 0.6], [ball(5, 0, -13, 25, 1.4, 0.42, 0.6), '#b8583a', 0.6]);
  const face = bake(h, true);
  const head = group(face);
  head.position.set(0, 62, 12);
  const wings = [-1, 1].map((s) => {
    const w: Part[] = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) w.push([ball(6.4, 0, 0, 0, 0.8, 2.5 - r * 0.45, 0.35).translate(0, -10, 0).rotateZ(s * (1.55 - i * 0.12)).translate(s * (14 + i * 7.5), 18 - i * 1.5 - r * 9, r * 3.4), [lapis, '#12b5c4', GOLD][r]!, 1.1]);
    const g = bake(w, true);
    g.position.set(s * 26, 40, -12);
    return g;
  });
  return {
    root: group(body, head, ...wings), mouth: 46,
    tick: (l) => {
      head.rotation.set(LEAN + 0.2 + l.dy * 0.1, l.dx * 0.28, 0);
      wings.forEach((w, i) => (w.rotation.set(-0.4, 0, (i ? 1 : -1) * (Math.sin(l.time * 2) * 0.09 + l.attack * 0.35 + l.rage * Math.sin(l.time * 22) * 0.2))));
      for (const g of [body, face]) glow(g, l.hurt > 0 || l.rage > 0 ? '#ff5a3a' : '#ffd070', l.hurt > 0 ? 0.8 : l.rage > 0 ? 0.55 : l.open ? 0.24 : 0);
    },
  };
}

function dragon(): BossModel {
  const bronze = '#d8862a';
  const dark = '#9a4a1e';
  const p: Part[] = [[ball(34, 0, 30, -4, 1, 0.95, 0.9), bronze, 2.2], [ball(27, 0, 26, 12, 0.95, 0.95, 0.75), '#ffd88a', 1.6]];
  for (let i = 0; i < 4; i++) p.push([new THREE.TorusGeometry(25 - Math.abs(i - 1.4) * 2, 1.4, 5, 18, Math.PI * 0.7).rotateZ(Math.PI * 1.15).rotateX(-1.3).translate(0, 34 - i * 8, 12), '#d89a4a', 0]);
  for (const s of [-1, 1]) {
    p.push([ball(12, s * 25, 9, 20, 1.1, 0.8, 1.3), bronze, 1.8]);
    for (const k of [-1, 0, 1]) p.push([cone(3, 8, 0, 0, 0, 6).rotateX(Math.PI / 2).translate(s * 25 + k * 7, 5, 36), '#fffbe8', 0.8]);
  }
  for (let i = 0; i < 7; i++) p.push([ball(13 - i * 1.5, -30 - Math.sin(i * 0.5) * 34, 12 - i * 0.6, 6 + i * 9, 1, 0.85, 1), bronze, 1.6]);
  p.push([new THREE.OctahedronGeometry(11).scale(1, 0.5, 1).translate(-36, 8, 72), '#ff5a2a', 1.5]);
  const body = bake(p, true);
  const h: Part[] = [[ball(24, 0, 4, 0, 1.05, 0.92, 0.95), bronze, 2], [ball(17, 0, -6, 21, 1.15, 0.72, 1), '#eaa04a', 1.7], [ball(13, 0, -14, 19, 1.05, 0.5, 1), '#ffd88a', 1.3]];
  for (const s of [-1, 1]) {
    h.push([cyl(1.4, 6, 26, 0, 13, 0, 8).rotateZ(-s * 0.5).rotateX(-0.3).translate(s * 15, 19, -4), '#fff0d0', 1.5], [ball(7, s * 11, 11, 16, 1, 1.05, 0.65), '#fff27a', 1.4], [ball(3.2, s * 10.4, 10.6, 21, 0.6, 1.4, 0.5), INKY, 0], [box(17, 5, 7).rotateZ(s * 0.38).translate(s * 11.4, 18.6, 17), dark, 1.1]);
    h.push([ball(3, s * 7, -1, 36, 1, 0.8, 0.7), dark, 0], [cone(2.6, 8, 0, 0, 0, 6).rotateX(Math.PI).translate(s * 10, -15, 32), '#fffbe8', 0.8], [ball(8, s * 26, 5, -6, 0.5, 1.1, 1), dark, 1.2]);
  }
  for (let i = 0; i < 4; i++) h.push([cone(5, 12, 0, 0, 0, 5).rotateX(-0.3 - i * 0.35).translate(0, 27 - i * 5, 2 - i * 8), '#ff5a2a', 1.1]);
  const face = bake(h, true);
  const fire = bakeLit([[ball(8, 0, -11, 34, 1.3, 0.6, 0.7), '#ffd23a', 0]]);
  const head = group(face, fire);
  head.position.set(0, 72, 12);
  const wings = [-1, 1].map((s) => {
    const X = (a: number[]): number[] => a.map((v, i) => (i % 2 ? v : v * s));
    const g = bake([
      [cutout(X([0, 6, 30, 34, 74, 30, 66, 12, 60, -8, 48, 0, 38, -16, 26, -4, 12, -14]), 3), '#e0522a', 1.8],
      [cyl(3, 4, 46, 0, 0, 0, 8).rotateZ(-s * 0.83).translate(s * 16, 20, 2), bronze, 1.2], [cyl(2, 3, 46, 0, 0, 0, 8).rotateZ(s * 1.48).translate(s * 52, 32, 2), bronze, 1.1],
      [cyl(1.4, 2.2, 40, 0, 0, 0, 6).rotateZ(-s * 0.7 + Math.PI).translate(s * 44, 12, 3), bronze, 0.8], [cone(3.4, 11, s * 30, 40, 2, 6), '#fff0d0', 1],
    ], true);
    g.position.set(s * 24, 40, -14);
    return g;
  });
  return {
    root: group(body, head, ...wings), mouth: 52,
    tick: (l) => {
      head.rotation.set(LEAN + 0.1 + l.attack * 0.25, l.dx * 0.3 * (1 - l.attack), 0);
      fire.visible = l.attack > 0;
      fire.scale.setScalar(0.5 + l.attack * 0.7 + Math.sin(l.time * 30) * 0.06);
      const flap = Math.sin(l.time * 3) * 0.2 + l.rage * Math.sin(l.time * 16) * 0.3;
      wings.forEach((w, i) => w.rotation.set(-0.5, (i ? -1 : 1) * flap, (i ? 1 : -1) * flap * 0.5));
      for (const g of [body, face]) glow(g, l.hurt > 0 || l.rage > 0 ? '#ff4a1a' : '#ffb040', l.hurt > 0 ? 0.8 : l.rage > 0 ? 0.55 : l.open ? 0.25 : 0);
    },
  };
}

function colossus(): BossModel {
  const steel = '#8f9ab0';
  const brass = '#e0a02a';
  const copper = '#c8703a';
  const p: Part[] = [[box(74, 52, 46, 0, 36, 0), steel, 2.2], [box(80, 8, 51, 0, 62, 0), copper, 1.6], [box(80, 8, 51, 0, 11, 0), copper, 1.6], [box(36, 30, 6, 0, 34, 23), brass, 1.5], [box(27, 21, 4, 0, 34, 25.4), '#3a1a12', 0]];
  for (const s of [-1, 1]) {
    for (const y of [11, 62]) for (const k of [0, 1, 2]) p.push([ball(2.3, s * (9 + k * 13), y, 26), '#ffd88a', 0]);
    p.push([box(16, 14, 24, s * 20, 4, 6), '#5a6478', 1.6], [cyl(8, 9, 32, s * 27, 80, -14, 14), '#5a4a4a', 1.7], [cyl(10.5, 10.5, 6, s * 27, 97, -14, 14), copper, 1.3]);
    p.push([cyl(7.5, 7.5, 5, 0, 0, 0, 18).rotateX(Math.PI / 2).translate(s * 28, 48, 24), '#fdf6e0', 1.2], [box(1.6, 7, 1.4).rotateZ(s * 0.6).translate(s * 28, 49, 27), '#d8342f', 0]);
  }
  const body = bake(p, true);
  const fire = bakeLit([[box(25, 19, 1.4, 0, 34, 27.2), '#ff9a2a', 0], [ball(7, 0, 30, 27, 1.2, 1.2, 0.3), '#ffe87a', 0]]);
  const bars = bake([0, 1, 2, 3, 4].map((k): Part => [box(2.8, 23, 3, -11 + k * 5.5, 34, 29.4), '#5a4a4a', 0.7]), true);
  const h: Part[] = [[new THREE.SphereGeometry(22, 22, 9, 0, TAU, 0, Math.PI / 2).scale(1, 1.05, 1).translate(0, 2, 0), copper, 2], [cyl(24, 24, 6, 0, 1, 0, 22), brass, 1.5], [box(7, 14, 8, 0, 6, 21), brass, 1]];
  for (const s of [-1, 1]) h.push([new THREE.TorusGeometry(8, 2.6, 8, 20).translate(s * 9.4, 11, 20), brass, 1.3], [ball(7.4, s * 9.4, 11, 17.6), '#fff4c8', 0], [ball(3.2, s * 9, 11, 24.4), INKY, 0], [box(17, 5, 6).rotateZ(s * 0.3).translate(s * 10, 21, 20), '#7a3a1c', 1.1]);
  const face = bake(h, true);
  const head = group(face);
  head.position.set(0, 66, 6);
  const cogs = [-1, 1].map((s) => {
    const c: Part[] = [[cyl(16, 16, 11, 0, 0, 0, 20), brass, 1.6], [cyl(7, 7, 13, 0, 0, 0, 14), copper, 1.2]];
    for (let i = 0; i < 8; i++) c.push([box(9, 10, 7, 0, 0, 0).translate(18, 0, 0).rotateY((i / 8) * TAU), brass, 1.4]);
    const g = bake(c.map(([a, b, k]): Part => [a.rotateZ(Math.PI / 2), b, k]), true);
    g.position.set(s * 45, 46, 0);
    return g;
  });
  const fists = [-1, 1].map((s) => {
    const g = bake([[cyl(6, 7, 24, 0, 18, 0, 12), steel, 1.5], [box(20, 18, 20, 0, 2, 2), copper, 1.8], ...[-1, 0, 1].map((k): Part => [box(5, 8, 4, k * 6.3, 0, 13), brass, 1])], true);
    g.position.set(s * 50, 12, 8);
    return g;
  });
  return {
    root: group(body, fire, bars, head, ...cogs, ...fists), mouth: 26,
    tick: (l) => {
      head.rotation.set(LEAN + 0.25, l.dx * 0.35, 0);
      cogs.forEach((c, i) => (c.rotation.x = (i ? 1 : -1) * l.time * (1.4 + l.attack * 8)));
      fists.forEach((f, i) => (f.position.y = 12 + Math.max(0, Math.sin(l.time * 2.4 + i * Math.PI)) * 9 + l.rage * 14));
      // Garde ouverte : la grille du foyer coulisse.
      bars.position.y += ((l.open ? -22 : 0) - bars.position.y) * Math.min(1, l.dt * 6);
      bars.visible = bars.position.y > -20;
      fire.scale.set(1, 1, 1);
      fire.position.z = Math.sin(l.time * 18) * 0.4;
      glow(body, l.hurt > 0 || l.rage > 0 ? '#ff4a1a' : '#ffb040', l.hurt > 0 ? 0.8 : l.rage > 0 ? 0.5 : l.attack * 0.3);
      glow(face, '#ff4a1a', l.hurt > 0 ? 0.8 : l.rage > 0 ? 0.5 : 0);
    },
  };
}

function warden(): BossModel {
  const eye = bake([[ball(36, 0, 0, 0), '#c8d2f4', 2.2], [new THREE.TorusGeometry(30, 4.6, 8, 32).translate(0, 0, 21), '#5a66c8', 1.6]], true);
  const globe = bake([[new THREE.SphereGeometry(27, 24, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.42, 1).rotateX(Math.PI / 2).translate(0, 0, 27), '#1a1c4a', 0]]);
  const iris = bakeLit([[new THREE.TorusGeometry(15, 2.6, 8, 28).translate(0, 0, 36.5), '#5ff4ff', 0], [ball(8.5, 0, 0, 37, 1, 1, 0.5), '#5ff4ff', 0], [ball(3, -3, 3.4, 41), '#ffffff', 0]]);
  const angry = bakeLit([[new THREE.TorusGeometry(15, 2.6, 8, 28).translate(0, 0, 36.5), '#ff3f6a', 0], [ball(8.5, 0, 0, 37, 0.6, 1.3, 0.5), '#ff3f6a', 0], [ball(3, -2, 4, 41), '#ffffff', 0]]);
  const lid = bake([[new THREE.SphereGeometry(39, 24, 7, 0, TAU, 0, 0.95), '#5a66c8', 1.8], [cyl(3, 5, 16, 0, 44, 0, 8), '#8f9df0', 1.2], [ball(5, 0, 54, 0), '#ff4fb8', 1.1]], true);
  const gaze = group(iris, angry);
  const head = group(eye, globe, gaze, lid);
  head.position.y = 46;
  head.rotation.x = LEAN;
  const frame = (r: number, c: string, t: number): THREE.Group => bakeLit([[new THREE.TorusGeometry(r, t, 6, 6).rotateX(Math.PI / 2), c, 0.9]]);
  const hexes = [frame(56, '#5ff4ff', 2.6), frame(49, '#ff4fb8', 1.8)];
  const arms = Array.from({ length: 6 }, (_, i) => {
    const a = ((i + 0.5) / 6) * TAU;
    const g = bake([[new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[26, 30], [44, 38], [54, 20], [50, 3]].map(([d, y]) => new THREE.Vector3(Math.cos(a) * d!, y!, Math.sin(a) * d!))), 14, 3.6, 7), '#4a55a8', 1.2], [ball(5.5, Math.cos(a) * 50, 4, Math.sin(a) * 50), '#8f9df0', 1.1]]);
    return g;
  });
  return {
    root: group(head, ...hexes, ...arms), mouth: 30,
    tick: (l) => {
      head.position.y = 46 + Math.sin(l.time * 2) * 3;
      gaze.position.set(l.dx * 6, -l.dy * 4, 0);
      const mad = l.attack > 0 || l.rage > 0;
      iris.visible = !mad;
      angry.visible = mad;
      lid.rotation.x = -0.15 + (mad ? 0.28 : 0) + (l.time % 4 < 0.12 ? 0.5 : 0);
      // Bouclier : les cadres se referment, ou s'écartent quand il tombe.
      hexes.forEach((h, i) => {
        h.rotation.y = (i ? -1 : 1) * l.time * (l.open ? 3 : 0.8);
        h.position.y = (i ? 30 : 16) + Math.sin(l.time * 2 + i) * 4;
        const k = l.open ? 0.62 : 1;
        h.scale.setScalar(h.scale.x + (k - h.scale.x) * Math.min(1, l.dt * 6));
      });
      arms.forEach((a, i) => (a.position.y = Math.sin(l.time * 3 + i * 2) * 2));
      glow(eye, l.hurt > 0 || l.rage > 0 ? '#ff2a5a' : '#8af4ff', l.hurt > 0 ? 0.8 : l.rage > 0 ? 0.5 : l.open ? 0.3 : 0);
    },
  };
}

export function makeBoss(id: string): BossModel {
  return id === 'sphinx' ? sphinx() : id === 'dragon' ? dragon() : id === 'colossus' ? colossus() : id === 'warden' ? warden() : serpent();
}
