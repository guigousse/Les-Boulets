/** Objets et ennemis des ères : chaque vue construit son modèle et rend son animation. */
import * as THREE from 'three';
import {
  AntiGrav, Automaton, Booster, BossEntity, ColossusBoss, Crossbowman, DragonBoss, Enemy, Fan, ForceField, GateButton, Gear, Guard, Hourglass, KeyPickup, Mage, Mirror, PipeMouth, Piston, Ramp,
  RedCoin, Roamer, SandGate, Scarab, SideGate, SteamVent, SunGlyph, SunSource, Swordsman, Target, Train, Vortex, WallPipe, WardenBoss,
  BLAST_LEN, BLAST_WINDUP, BLOW_CHARGE, BLOW_RANGE, BREATH_LEN, BREATH_WINDUP, LASER_LEN, SLAM_RANGE, SLAM_WINDUP, SWORD_WINDUP, TRAIN_CAR,
} from '../game/entities';
import type { AnyEntity, FxKind, RampRoute } from '../game/entities';
import type { GameSession } from '../game/session';
import type { Palette } from '../render/ambience';
import { characterFor } from '../data/boulets';
import { Stream, bake, bakeLit, ball, box, cone, contact, cyl, glass, glow, halo, ring } from './kit';
import type { Part } from './kit';
import * as M from './models';
import { makeBoss } from './bosses';
import * as C from './creatures';
import type { Figure } from './creatures';
import type { Style } from './style';
import { letter } from './title';
import { disc, minus, rect, solid, strokes, union } from './volumes';
import type { Area } from './volumes';

export interface Ctx {
  s: GameSession;
  pal: Palette;
  st: Style;
  root: THREE.Group;
  /** Inclinaison de la caméra. */
  tilt: number;
  time: () => number;
  cut: (a: Area, e: AnyEntity) => Area;
  emit: (kind: FxKind, x: number, y: number, n: number) => void;
  /** Flamme animée avec les autres. */
  flame: () => THREE.Group;
}
type Tick = (dt: number, s: GameSession) => void;
const { GOLD, INKY, TAU, plate, curve } = M;
const STEAM = ['#ffffff', '#f2ede6', '#ffffff', '#e4dcd2'];
const FIRE = ['#ff5a1a', '#ffb02a', '#ffe45a', '#ff8a1c'];

/** Hauteur des rampes et des tubes au-dessus du plateau. */
export const LIFT = 50;

const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
/** Hauteur du boulet dans un tube, à la distance `d`. */
export const tubeHeight = (d: number, len: number): number => LIFT * Math.min(smooth(d / 60), smooth((len - d) / 60));

/** Lumière d'un objet allumé : nappe au sol, halo et rayons tournants. Rend l'éclat du réveil. */
function lamp(c: Ctx, tint: string, x: number, lit: boolean, size = 1): (dt: number, on: boolean) => { burst: number; breath: number } {
  const pool = halo();
  const aura = halo();
  const beams = halo(true);
  pool.mesh.position.y = 1.2;
  beams.mesh.position.y = 1.6;
  aura.mesh.position.set(0, 24, -8);
  aura.mesh.rotation.x = Math.PI / 2 - c.tilt;
  const light = new THREE.Group();
  light.add(pool.mesh, beams.mesh, aura.mesh);
  c.root.add(light);
  let since = lit ? 9 : -1;
  return (dt, on) => {
    since = on ? (since < 0 ? 0 : since + dt) : -1;
    light.visible = on;
    // Au réveil : un éclat bref, puis une lumière qui respire.
    const burst = since < 0 ? 0 : Math.max(0, 1 - since / 0.7) ** 2;
    const breath = Math.sin(c.time() * 2.6 + x) * 0.07;
    if (on) {
      pool.mesh.scale.setScalar(88 * size * (1 + breath + burst * 0.7));
      aura.mesh.scale.setScalar(44 * size * (1 + breath + burst));
      beams.mesh.scale.setScalar(108 * size * (1 + breath * 0.6 + burst * 0.5));
      beams.mesh.rotation.y = c.time() * 0.35;
      pool.set(tint, 0.95 + burst);
      aura.set(tint, 0.8 + burst);
      beams.set(new THREE.Color(tint).lerp(new THREE.Color('#ffffff'), 0.4).getStyle(), 0.42 + breath + burst * 0.6);
    }
    return { burst, breath };
  };
}

/** Médaillon sur pied, tourné vers le joueur : ânkh, blason, jauge, nœud, œil. */
function medal(kind: string, lit: boolean): { root: THREE.Group; head: THREE.Group; needle: THREE.Group | null } {
  const col: Record<string, [rim: string, face: string]> = {
    ankh: ['#ffb21f', '#2a5fd0'], eye: ['#ffb21f', '#12a5b8'], crest: ['#ffc93a', '#d8342f'], gauge: ['#e0862a', '#fff6dc'], node: ['#8ff8ff', '#ff4fb8'],
  };
  const [rim, face] = lit ? col[kind]! : kind === 'gauge' ? ['#8a6a50', '#c8bca4'] : kind === 'node' ? ['#6a74b0', '#2a2f5a'] : ['#8f8272', '#b5a68e'];
  const ink = lit ? '#ffe27a' : '#7a6c5a';
  const root = new THREE.Group();
  root.add(bake([[cyl(10, 14, 6, 0, 3, 0, 18), lit ? rim! : '#8d7a62', 1.3], [cyl(4.5, 7, 9, 0, 10, 0, 14), lit ? rim! : '#8d7a62', 1]]));
  const hex = kind === 'node' ? 6 : 30;
  const p: Part[] = [[cyl(17, 17, 6, 0, 0, 0, hex).rotateX(Math.PI / 2), rim!, 1.5], [cyl(13.6, 13.6, 7.4, 0, 0, 0, hex).rotateX(Math.PI / 2), face!, 0]];
  let needle: THREE.Group | null = null;
  if (kind === 'ankh') p.push([new THREE.TorusGeometry(3.8, 1.7, 8, 18).scale(1, 1.25, 1).translate(0, 5, 4.6), ink, 0.6], [box(3.4, 13, 3, 0, -5, 4.6), ink, 0.6], [box(13, 3.4, 3, 0, -1, 4.6), ink, 0.6]);
  else if (kind === 'eye') {
    if (lit) p.push([ball(7.5, 0, 0.5, 4, 1.25, 0.85, 0.4), '#ffffff', 0.6], [ball(3.6, 0, 0.5, 6.6, 1, 1, 0.5), INKY, 0], [ball(1.2, -1.2, 2, 8.4), '#ffffff', 0], [curve(9, 1.2, 0, 1, 5, false), '#ffe27a', 0]);
    else p.push([curve(7, 1.3, 0, 4, 4.6, true), '#5f5344', 0]);
  } else if (kind === 'crest') {
    const s = new THREE.Shape();
    s.moveTo(-8, 8);
    s.quadraticCurveTo(0, 10, 8, 8);
    s.quadraticCurveTo(9, -4, 0, -11);
    s.quadraticCurveTo(-9, -4, -8, 8);
    p.push([plate(s, 3, 3.4), lit ? '#2f62c8' : '#8f8272', 0.9], [box(3, 15, 2, 0, -0.5, 6.4), ink, 0], [box(13, 3, 2, 0, 2.5, 6.4), ink, 0]);
  } else if (kind === 'gauge') {
    for (let i = 0; i < 7; i++) p.push([box(1.6, 3.4, 1).translate(0, 10.6, 4.2).rotateZ(2 - (i / 6) * 4), i > 4 ? '#e0402a' : '#5a3a24', 0]);
    if (lit) for (const s of [-1, 1]) p.push([ball(1.7, s * 4, -4, 4.2, 1, 1.3, 0.5), INKY, 0]);
    p.push([curve(3.4, 0.8, 0, -6, 4.2, true), lit ? INKY : '#8a7a64', 0]);
    needle = bake([[box(2, 10, 1.6, 0, 5, 5.4), '#d8342f', 0.4], [ball(2.2, 0, 0, 5.4, 1, 1, 0.6), '#5a3a24', 0]]);
  } else if (kind === 'node') p.push([new THREE.TorusGeometry(9.4, 1.3, 6, 6).translate(0, 0, 4), lit ? '#ffffff' : '#5a64a0', 0]);
  const head = new THREE.Group();
  head.position.set(0, 27, 0);
  head.rotation.x = -0.8;
  head.add(bake(p, true));
  if (needle) head.add(needle);
  head.traverse((m) => void (m.receiveShadow = false));
  root.add(head);
  return { root, head, needle };
}

function bell(lit: boolean): { root: THREE.Group; head: THREE.Group } {
  const wood = '#8a5a30';
  const root = new THREE.Group();
  root.add(bake([[box(36, 5, 16, 0, 2.5, 0), wood, 1.3], [box(4.5, 44, 5, -15, 24, 0), wood, 1.2], [box(4.5, 44, 5, 15, 24, 0), wood, 1.2], [box(38, 5, 7, 0, 47, 0), '#a8703e', 1.3]]));
  const prof = [[0, 0], [12.5, 0], [12, 3], [9, 9], [8, 16], [5, 21], [0, 22]].map(([x, y]) => new THREE.Vector2(x, y));
  const c = lit ? ['#ffc42e', '#ffe890'] : ['#93805e', '#a8977a'];
  const p: Part[] = [[new THREE.LatheGeometry(prof, 20).translate(0, -24, 0), c[0]!, 1.4], [ring(11.6, 1.6, 0, -21, 0), c[1]!, 0], [ball(3.6, 0, -25, 0), '#6a4a24', 0.8], [cyl(1.5, 1.5, 6, 0, 0, 0, 8), '#6a4a24', 0.6]];
  if (lit) for (const s of [-1, 1]) p.push([ball(1.7, s * 3.6, -12, 8.8, 1, 1.4, 0.6), INKY, 0], [ball(1.6, s * 6.2, -15.6, 9, 1.1, 0.7, 0.5), '#ff8a5a', 0]);
  if (lit) p.push([curve(2.8, 0.8, 0, -14.5, 10, true), INKY, 0]);
  const head = new THREE.Group();
  head.position.y = 45;
  head.add(bake(p, true));
  root.add(head);
  return { root, head };
}

function target(e: Target, c: Ctx): Tick {
  const v = e.variant;
  const { root, s } = c;
  const fire = v === 'flame' || v === 'brazier';
  const medals = v === 'ankh' || v === 'eye' || v === 'crest' || v === 'gauge' || v === 'node';
  const sun = !fire && !medals && v !== 'crystal' && v !== 'bell';
  const [so, sl] = sun ? [M.makeSun(false), M.makeSun(true)] : [null, null];
  const [mo, ml] = medals ? [medal(v, false), medal(v, true)] : [null, null];
  const [bo, bl] = v === 'bell' ? [bell(false), bell(true)] : [null, null];
  const off = so?.root ?? mo?.root ?? bo?.root ?? M.makeTarget(fire ? 'flame' : v, false);
  const on = sl?.root ?? ml?.root ?? bl?.root ?? M.makeTarget(fire ? 'flame' : v, true);
  root.add(off, on);
  if (fire) {
    const f = c.flame();
    f.position.y = 19;
    f.scale.setScalar(1.15);
    on.add(f);
  }
  // Numéro d'ordre, quand la cible fait partie d'une séquence.
  let order = 0;
  for (const p of s.runtime.puzzles.values()) if (p.def.kind === 'sequence' && p.owns(e.id)) order = p.order(e.id);
  if (order && v === 'node')
    for (const m of [mo!, ml!]) {
      const n = letter(String(order));
      n.rotation.x = Math.PI / 2;
      n.scale.set(0.19, 0.14, 0.19);
      n.position.set(0, 0, 3.6);
      m.head.add(n);
    }
  const glowOf = (o: THREE.Object3D, col: string, k: number): void => glow(o, col, k);
  if (!sl && !ml && !bl) glowOf(on, '#ff9a20', 0.28);
  const tint = v === 'crystal' || v === 'eye' ? '#3fd8ff' : fire ? '#ff7a22' : v === 'node' ? '#c86aff' : v === 'gauge' ? '#ff9a3a' : '#ffb52a';
  const light = lamp(c, tint, e.x, e.lit, v === 'node' ? 0.68 : 1);
  return (dt) => {
    const { burst } = light(dt, e.lit);
    const t = c.time();
    root.visible = !e.hidden;
    off.visible = !e.lit;
    on.visible = e.lit;
    const k = 1 + e.flash * 1.2 + burst * 0.35;
    off.scale.setScalar(k);
    on.scale.setScalar(k);
    root.scale.setScalar(Math.min(1, e.shown * 4));
    const shake = Math.sin(t * 60) * e.flash * 0.5;
    const dance = Math.sin(t * 3.2 + e.x);
    if (so) so.head.rotation.z = shake;
    if (mo) {
      mo.head.rotation.z = shake;
      if (mo.needle) mo.needle.rotation.z = 1.9 + Math.sin(t * 7) * 0.05;
      // Prochain nœud de la séquence : il appelle le boulet.
      const next = order > 0 && [...s.runtime.puzzles.values()].some((p) => p.next === e.id);
      glowOf(mo.head, next ? '#ff4fd8' : '#fff0b0', next ? 0.35 + Math.sin(t * 7) * 0.3 : e.flash * 3);
    }
    if (bo) bo.head.rotation.z = shake * 2;
    glowOf(off, '#fff0b0', e.flash * 3);
    if (!e.lit) return;
    if (sl) {
      sl.rays.rotation.z = -t * 0.7;
      sl.head.rotation.z = dance * 0.1;
      sl.head.position.y = 26 + Math.abs(dance) * 2.5;
      glowOf(sl.rays, '#ff8a10', 0.4 + burst);
      glowOf(sl.head.children[1]!, '#ffa818', 0.32 + burst * 0.6);
    }
    if (ml) {
      ml.head.rotation.z = dance * 0.09;
      ml.head.position.y = 27 + Math.abs(dance) * 2;
      if (ml.needle) ml.needle.rotation.z = -1.6 + Math.sin(t * 16) * 0.12;
      glowOf(ml.head, tint, 0.28 + burst * 0.7);
    }
    if (bl) {
      bl.head.rotation.z = Math.sin(t * 6) * 0.32;
      glowOf(bl.head, '#ffa818', 0.3 + burst * 0.6);
    }
    if (Math.random() < dt * 1.6) c.emit('gold', e.x, e.y, 1);
  };
}

/** Marche, coups et brûlure, communs à tous les ennemis. */
function walk(c: Ctx, e: Enemy, f: Figure, lean = 0): (dir: number) => void {
  const g = new THREE.Group();
  g.add(f.root);
  g.rotation.x = -0.3 + lean;
  c.root.add(g);
  let last = e.x;
  let step = e.x * 0.3;
  let yaw = 0;
  return (dir) => {
    const t = c.time();
    step += Math.min(6, Math.abs(e.x - last)) * 0.16;
    last = e.x;
    yaw += (dir * 0.45 - yaw) * 0.15;
    f.root.position.y = f.floats ? 6 + Math.sin(t * 3 + e.room) * 3 : Math.abs(Math.sin(step)) * 3.5;
    f.root.rotation.set(0, yaw, f.floats ? Math.sin(t * 1.7) * 0.05 : Math.sin(step) * 0.09);
    const k = e.flash / 0.2;
    f.root.scale.set(1 + k * 0.14, 1 - k * 0.18, 1 + k * 0.14);
    glow(f.root, e.hurt > 0 ? '#ff4a3a' : '#ff7a1a', e.hurt > 0 ? e.hurt * 2.6 : e.burn > 0 ? 0.5 + Math.sin(t * 16) * 0.2 : 0);
    if (e.burn > 0 && Math.random() < 0.25) c.emit('ember', e.x, e.y, 1);
  };
}

/** Bande extrudée le long d'un tracé : `profile` = [écart, hauteur] fermé, dans le sens direct. */
function sweep(pts: { x: number; y: number; z: number; nx: number; nz: number }[], profile: [number, number][]): THREE.BufferGeometry {
  const v: number[] = [];
  const at = (i: number, k: number): [number, number, number] => {
    const p = pts[i]!;
    const [o, h] = profile[k % profile.length]!;
    return [p.x + p.nx * o, p.y + h, p.z + p.nz * o];
  };
  for (let i = 0; i + 1 < pts.length; i++)
    for (let k = 0; k < profile.length; k++) {
      const [a, b, d, e] = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
      v.push(...a, ...b, ...d, ...a, ...d, ...e);
    }
  for (const i of [0, pts.length - 1]) for (let k = 1; k + 1 < profile.length; k++) v.push(...at(i, 0), ...(i ? at(i, k) : at(i, k + 1)), ...(i ? at(i, k + 1) : at(i, k)));
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/** Points rapprochés d'une ligne brisée, avec leur normale au sol. */
function along(path: number[], ox: number, oz: number, h: (d: number) => number): { x: number; y: number; z: number; nx: number; nz: number }[] {
  const raw: { x: number; z: number; d: number }[] = [];
  let d = 0;
  for (let k = 2; k < path.length; k += 2) {
    const [ax, az, bx, bz] = [path[k - 2]!, path[k - 1]!, path[k]!, path[k + 1]!];
    const l = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(l / 9));
    for (let i = k === 2 ? 0 : 1; i <= n; i++) raw.push({ x: ax + ((bx - ax) * i) / n - ox, z: az + ((bz - az) * i) / n - oz, d: d + (l * i) / n });
    d += l;
  }
  return raw.map((p, i) => {
    const a = raw[Math.max(0, i - 2)]!;
    const b = raw[Math.min(raw.length - 1, i + 2)]!;
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: p.x, y: h(p.d), z: p.z, nx: -(b.z - a.z) / l, nz: (b.x - a.x) / l };
  });
}

function ramp(e: Ramp, c: Ctx): Tick {
  const w = e.style === 'rail' ? 10 : 15;
  const decks = e.routes.map((r: RampRoute) => {
    const pts = along(r.path, e.x, e.y, (d) => e.height(d, r) * LIFT + 1);
    const p: Part[] = [[sweep(pts, [[-w, 0], [w, 0], [w, 4], [-w, 4]]), c.st.block[0], 1.2]];
    for (const s of [-1, 1]) p.push([sweep(pts, [[s * w - 2.4, 0], [s * w + 2.4, 0], [s * w + 2.4, 13], [s * w - 2.4, 13]]), c.st.metal, 1.2]);
    // Flèches sur le tablier et piles sous les parties hautes.
    pts.forEach((q, i) => {
      const n = pts[i + 1];
      if (!n) return;
      if (i % 5 === 2) p.push([new THREE.ConeGeometry(6, 9, 3).rotateX(Math.PI / 2).scale(1, 0.12, 1).rotateY(Math.atan2(n.x - q.x, n.z - q.z)).translate(q.x, q.y + 4.6, q.z), '#fff3c0', 0]);
      if (i % 8 === 4 && q.y > 26) for (const s of [-1, 1]) p.push([cyl(2.2, 3, q.y, q.x + q.nx * s * w, q.y / 2, q.z + q.nz * s * w, 8), c.pal.wallDark, 0.9]);
    });
    const g = bake(p, true);
    c.root.add(g);
    return g;
  });
  const a = e.entry;
  const gate = bake([[box(5, 26, w * 2 + 6, 0, 13, 0), '#d8342f', 1.4], [box(6, 5, w * 2 + 8, 0, 17, 0), GOLD, 0.9]], true);
  gate.rotation.y = -a;
  c.root.add(gate);
  return (_dt, s) => {
    const shut = s.runtime.rampLocked(e);
    gate.position.y += ((shut ? 0 : -34) - gate.position.y) * 0.15;
    gate.visible = gate.position.y > -30;
    decks.forEach((g, i) => glow(g, e.miss > 0 ? '#ff3a2a' : '#ffd070', e.miss > 0 ? 0.5 : e.rest > 0 ? 0.35 : decks.length > 1 && (i ? e.blade < 0.5 : e.blade > 0.5) ? -0.2 : 0));
  };
}

function train(e: Train, c: Ctx): Tick {
  const { root } = c;
  // Voies, traverses et tunnels : la rame n'existe qu'entre les deux.
  const p: Part[] = [];
  for (const y of [e.yTop, e.yBottom]) {
    const z = y - e.y;
    for (let x = -172; x <= 172; x += 16) p.push([box(7, 2.4, 40, x, 1.4, z), '#6a4226', 0.7]);
    for (const s of [-1, 1]) p.push([box(360, 3, 3, 0, 3.6, z + s * 13), '#c8d0de', 0.7]);
    for (const s of [-1, 1]) {
      p.push([box(66, 48, 54, s * 214, 24, z), c.pal.wallLight, 1.8], [box(9, 54, 60, s * 184, 26, z), c.st.rail, 1.6], [cyl(18, 18, 2, 0, 0, 0, 22).rotateZ(Math.PI / 2).translate(s * 179, 20, z), '#1c0e0a', 0], [box(2, 20, 36, s * 179, 10, z), '#1c0e0a', 0]);
      p.push([ball(6, s * 184, 58, z), GOLD, 1.1]);
    }
  }
  root.add(bake(p));
  const lamps = [e.yTop, e.yBottom].map((y, t) => {
    const g = bakeLit([[ball(6.5, t ? 184 : -184, 58, y - e.y), '#ff3a2a', 1.1]]);
    root.add(g);
    return g;
  });
  const wheels = (q: Part[]): void => {
    for (const x of [-17, 0, 17]) for (const s of [-1, 1]) q.push([cyl(6, 6, 3, 0, 0, 0, 14).rotateX(Math.PI / 2).translate(x, 7, s * 14.6), '#3a2a2a', 1], [cyl(2, 2, 4, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(x, 7, s * 15), GOLD, 0]);
  };
  const cars = e.cars.map((k) => {
    const q: Part[] = [];
    wheels(q);
    const L = TRAIN_CAR;
    if (k.loco) {
      q.push([box(L - 6, 7, 28, 0, 11, 0), '#d8342f', 1.4], [cyl(11.5, 11.5, 34, 0, 0, 0, 18).rotateZ(Math.PI / 2).translate(8, 25, 0), '#2f8a80', 1.6], [cyl(12.4, 12.4, 4, 0, 0, 0, 18).rotateZ(Math.PI / 2).translate(24, 25, 0), GOLD, 1.1], [box(18, 30, 28, -18, 28, 0), '#d8342f', 1.6], [box(22, 4, 33, -18, 45, 0), GOLD, 1.3], [cyl(6.5, 4, 15, 14, 42, 0, 14), '#3a2a2a', 1.3], [ball(5.5, -2, 37, 0), GOLD, 1]);
      // Bonne bouille à l'avant, et chasse-pierres.
      for (const s of [-1, 1]) q.push([ball(4, 26.4, 28, s * 5, 0.5, 1.1, 1), '#ffffff', 0.7], [ball(2, 28.2, 28, s * 4.6), INKY, 0]);
      q.push([cone(15, 12, 0, 0, 0, 4).rotateZ(-Math.PI / 2).translate(29, 8, 0), GOLD, 1.2]);
    } else if (k.cargo) q.push([box(L - 4, 9, 30, 0, 12, 0), '#8a5228', 1.4], ...[-1, 1].flatMap((s): Part[] => [[box(L - 8, 4, 3, 0, 42, s * 14), GOLD, 1], ...[-2, -1, 0, 1, 2].map((i): Part => [cyl(1.6, 1.6, 28, i * 11, 29, s * 14, 8), '#c8d0de', 0.8])]));
    else q.push([box(L - 4, 17, 30, 0, 17, 0), '#4f7fb8', 1.5], ...[-14, 0, 14].map((x, i): Part => [ball(10, x, 27, (i % 2) * 5 - 2, 1.1, 0.7, 1.1), '#3a3036', 1]));
    const g = bake(q, true);
    if (k.cargo && e.bouletId) {
      const b = M.makeBoulet(12, characterFor(c.s.def.id, e.bouletId).look);
      const h = e.life ? M.makeHeart() : b.root;
      h.position.y = 30;
      g.add(h);
    }
    root.add(g);
    return g;
  });
  return () => {
    e.cars.forEach((k, i) => {
      const g = cars[i]!;
      g.visible = k.alive && k.visible;
      g.position.set(k.cx - e.x, Math.sin(c.time() * 18 + i) * 0.5, k.cy - e.y);
      g.scale.set(e.dir, 1, 1);
      glow(g, '#ffffff', k.flash * 4);
    });
    lamps.forEach((l, i) => (l.visible = e.warning && e.nextTrack === i && Math.sin(c.time() * 14) > 0));
  };
}

function boss(e: BossEntity, c: Ctx): Tick {
  const m = makeBoss(e.def.id);
  const { root } = c;
  root.add(m.root, contact(58));
  const flat = (color: string): THREE.Mesh => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), glass(color, 0.8));
    root.add(r);
    return r;
  };
  // Bouclier au sol tant que sa garde tient ; anneau d'alerte et onde de choc.
  const shield = flat('#8fe8ff');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), glass('#9fe4ff', 0.13));
  root.add(dome);
  const warn = flat('#ff3a2a');
  const wave = flat('#ffe08a');
  const jet = e instanceof DragonBoss ? new Stream(FIRE, 44, 0.9) : e instanceof ColossusBoss ? new Stream(STEAM, 40, 0.85) : null;
  if (jet) {
    // Le long de +x, tourné vers le bas du plateau.
    jet.root.rotation.y = -Math.PI / 2;
    jet.root.position.z = 34;
    root.add(jet.root);
  }
  const smoke = e instanceof ColossusBoss ? [-1, 1].map((s) => {
    const q = new Stream(STEAM, 10, 0.8);
    q.root.position.set(s * 27, 100, -14);
    q.root.rotation.z = Math.PI / 2;
    root.add(q.root);
    return q;
  }) : [];
  let beam: THREE.Group | null = null;
  if (e instanceof WardenBoss) {
    beam = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(LASER_LEN - 34, 4, 5).translate(34 + (LASER_LEN - 34) / 2, 20, 0), new THREE.MeshBasicMaterial({ color: '#ffe8f0' }));
    const aura = new THREE.Mesh(new THREE.BoxGeometry(LASER_LEN - 34, 9, 13).translate(34 + (LASER_LEN - 34) / 2, 20, 0), glass('#ff2a6a', 0.5));
    beam.add(core, aura);
    root.add(beam);
  }
  return (dt, s) => {
    const t = c.time();
    const dx = s.ball.x - e.x;
    const dy = s.ball.y - e.y;
    const l = Math.hypot(dx, dy) || 1;
    const open = e.enraged <= 0 && (s.runtime.isSolved(e.guard) || (e instanceof DragonBoss && s.isHot()));
    let attack = 0;
    if (e instanceof DragonBoss) attack = e.breathT > 0 ? Math.min(1, e.breathT / BREATH_WINDUP) : 0;
    if (e instanceof ColossusBoss) attack = e.blastT > 0 ? Math.min(1, e.blastT / BLAST_WINDUP) : 0;
    if (e instanceof WardenBoss) attack = e.laserOn ? 1 : 0;
    if (e.slamT > 0) attack = Math.max(attack, e.slamT / SLAM_WINDUP);
    m.tick({ time: t, open, attack, hurt: e.hurt, rage: Math.min(1, e.enraged), dx: dx / l, dy: dy / l, dt });
    // Avant de frapper le sol, il se tasse ; touché, il tressaille.
    const slam = e.slamT > 0 ? Math.sin((e.slamT / SLAM_WINDUP) * Math.PI) * 0.12 : 0;
    m.root.scale.set(1 + slam + e.flash * 0.3, 1 - slam - e.flash * 0.4, 1 + slam);
    m.root.position.x = e.hurt > 0 ? Math.sin(t * 60) * e.hurt * 8 : 0;
    shield.visible = dome.visible = !open;
    const r = 60 + Math.sin(t * 3) * 2;
    shield.scale.setScalar(r);
    shield.position.y = 2;
    dome.scale.set(r, 84, r);
    warn.visible = e.slamT > 0;
    warn.position.y = wave.position.y = 2.4;
    warn.scale.setScalar(Math.max(1, SLAM_RANGE * (e.slamT / SLAM_WINDUP)));
    wave.visible = e.wave > 0;
    wave.scale.setScalar(Math.max(1, e.wave));
    if (jet) {
      const fire = e instanceof DragonBoss;
      const on = e instanceof DragonBoss ? e.breathing : e instanceof ColossusBoss && e.blasting;
      jet.set(on ? 1 : attack * 0.25, t, fire ? BREATH_LEN - 20 : BLAST_LEN, 8, fire ? 105 : 34, fire ? 17 : 14, { y: 30, rise: -8, speed: 2.4 });
    }
    smoke.forEach((q) => q.set(0.8 + attack * 0.5, t, 70, 3, 14, 9, { y: 0, speed: 0.6 }));
    if (beam && e instanceof WardenBoss) {
      beam.visible = e.laserOn;
      beam.rotation.y = -e.laser;
      beam.children[1]!.scale.setScalar(1);
      (beam.children[1] as THREE.Mesh).scale.z = 1 + Math.sin(t * 40) * 0.2;
    }
  };
}

/** Bulle, champ, anneau : matériel du futur. */
function field(e: AntiGrav | ForceField | Booster, c: Ctx): Tick {
  const { root, st } = c;
  if (e instanceof AntiGrav) {
    const w = e.x1 - e.x0;
    const d = e.y1 - e.y0;
    const zone = rect(-w / 2, -d / 2, w / 2, d / 2);
    root.add(bake([solid(minus(zone, rect(-w / 2 + 4, -d / 2 + 4, w / 2 - 4, d / 2 - 4)), 3, '#8a6af0', { ink: 0.9 })]));
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w - 8, d - 8).rotateX(-Math.PI / 2).translate(0, 1.6, 0), glass('#a88aff', 0.4));
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w - 4, 34, d - 4).translate(0, 18, 0), glass('#c0a8ff', 0.2));
    const n = Math.round((w * d) / 1500);
    const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), glass('#f0e6ff', 0.75), n);
    bub.frustumCulled = false;
    root.add(pad, walls, bub);
    const mt = new THREE.Matrix4();
    return () => {
      const t = c.time();
      const k = e.state === 'on' ? 1 : e.state === 'warn' ? (Math.sin(t * 24) > 0 ? 0.6 : 0.15) : 0.08;
      (pad.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.36 * k;
      (walls.material as THREE.MeshBasicMaterial).opacity = 0.2 * k;
      for (let i = 0; i < n; i++) {
        const z = d / 2 - 8 - ((t * (18 + (i % 4) * 7) * (0.2 + k) + i * 47) % (d - 16));
        const r = (2 + (i % 3) * 1.4) * (0.4 + 0.6 * k);
        bub.setMatrixAt(i, mt.makeScale(r, r, r).setPosition((((i * 0.618) % 1) - 0.5) * (w - 22) + Math.sin(t * 2 + i) * 3, 12 + (i % 5) * 5, z));
      }
      bub.instanceMatrix.needsUpdate = true;
    };
  }
  if (e instanceof ForceField) {
    const [ax, az, bx, bz] = [e.x1 - e.x, e.y1 - e.y, e.x2 - e.x, e.y2 - e.y];
    const p: Part[] = [];
    for (const [x, z] of [[ax, az], [bx, bz]] as const) p.push([cyl(8, 10, 8, x, 4, z, 6), '#4a55a8', 1.2], [cyl(4.5, 5.5, 26, x, 18, z, 8), '#8f9df0', 1.1], [ball(6.5, x, 33, z), st.railTop, 1.1]);
    root.add(bake(p));
    const len = Math.hypot(bx - ax, bz - az);
    const wall = new THREE.Group();
    wall.add(new THREE.Mesh(new THREE.BoxGeometry(len, 26, 3).translate(0, 17, 0), glass('#4af0ff', 0.55)));
    for (const y of [7, 17, 27]) wall.add(new THREE.Mesh(new THREE.BoxGeometry(len, 2.6, 4.4).translate(0, y, 0), new THREE.MeshBasicMaterial({ color: '#eaffff' })));
    wall.rotation.y = -Math.atan2(bz - az, bx - ax);
    root.add(wall);
    return () => {
      const t = c.time();
      wall.visible = e.solid || (e.state === 'warn' && Math.sin(t * 26) > 0.2);
      wall.scale.set(1, e.solid ? 1 : 0.4, 1 + e.flash * 6);
      wall.children.forEach((q, i) => i && (q.position.z = Math.sin(t * 22 + i * 2) * 1.6));
      (wall.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.42 + Math.sin(t * 16) * 0.1 + e.flash;
    };
  }
  // Anneau d'accélération : arche au-dessus d'une piste fléchée.
  const g = new THREE.Group();
  g.add(bake([solid(rect(-26, -15, 26, 15), 2.4, '#3a4496', { ink: 1 }), [new THREE.TorusGeometry(20, 4, 8, 24).rotateY(Math.PI / 2).translate(0, 8, 0), '#8f9df0', 1.3]]));
  const lit = bakeLit([[new THREE.TorusGeometry(20, 2, 6, 26).rotateY(Math.PI / 2).translate(3.4, 8, 0), '#ff6ad8', 0]]);
  const chev = [-14, 0, 14].map((x) => {
    const s = new THREE.Shape([[-5, 9], [2, 0], [-5, -9], [1, -9], [8, 0], [1, 9]].map(([a, b]) => new THREE.Vector2(a, b)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(x, 3.1, 0), glass('#5ffcff', 1));
    g.add(m);
    return m;
  });
  g.add(lit);
  g.rotation.y = -e.angle;
  root.add(g);
  return () => {
    const t = c.time();
    chev.forEach((m, i) => ((m.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.7 * Math.max(0, Math.sin(t * 9 - i * 1.2))));
    g.scale.setScalar(1 + e.flash * 0.5);
  };
}

/** Machines à vapeur. */
function machine(e: SteamVent | Gear | Piston | Fan | PipeMouth, c: Ctx): Tick {
  const { root, st, s } = c;
  if (e instanceof SteamVent) {
    const [w, d] = [e.x1 - e.x0, e.y1 - e.y0];
    const flat = e.dy !== 0;
    const len = flat ? d : w;
    const half = (flat ? w : d) / 2;
    const g = new THREE.Group();
    g.rotation.y = -Math.atan2(e.dy, e.dx);
    const p: Part[] = [solid(rect(-len / 2, -half, -len / 2 + 22, half), 4, '#8a4a26', { ink: 1.1 })];
    for (let z = -half + 6; z < half - 3; z += 8) p.push([box(15, 1.4, 3.4, -len / 2 + 11, 4.4, z), '#2a1612', 0]);
    const jet = new Stream(STEAM, 34, 0.82);
    jet.root.position.x = -len / 2 + 11;
    g.add(bake(p), jet.root);
    root.add(g);
    return () => jet.set(e.state === 'on' ? 1 : e.state === 'warn' ? 0.35 : 0, c.time(), e.state === 'on' ? len - 14 : 30, half * 0.6, half * 0.95, 13, { y: 14, rise: 18, speed: 2 });
  }
  if (e instanceof Gear) {
    const a: Area[] = [disc(0, 0, e.hubR)];
    const seg: [number, number, number, number][] = [];
    for (let i = 0; i < e.teeth; i++) {
      const t = (i / e.teeth) * TAU;
      const r = e.r - 11;
      seg.push([0, 0, Math.cos(t) * r, Math.sin(t) * r]);
      a.push(disc(Math.cos(t) * r, Math.sin(t) * r, 10.6));
    }
    const body = union(...a, strokes(seg, 19));
    const g = bake([solid(body, 24, '#d8923a', { bevel: 2, ink: 1.5 }), solid(disc(0, 0, e.hubR * 0.72), 3, '#8a4a26', { y: 24, bevel: 0.8, ink: 0.9 }), [cyl(7, 8, 8, 0, 30, 0, 6), '#ffd88a', 1.1], ...seg.map(([, , x, z]): Part => [ball(3.4, x, 24.4, z, 1, 0.5, 1), '#ffd88a', 0.6])], true);
    root.add(g);
    return () => {
      g.rotation.y = -e.angle;
      glow(g, '#ffb040', s.geared?.g === e ? 0.35 + Math.sin(c.time() * 12) * 0.2 : 0);
    };
  }
  if (e instanceof Piston) {
    const still = new THREE.Group();
    still.add(bake([[cyl(15, 17, 24, 0, 0, 0, 18).rotateZ(-Math.PI / 2).translate(-9, 17, 0), '#8a4a26', 1.4], [cyl(18, 18, 6, 0, 0, 0, 18).rotateZ(-Math.PI / 2).translate(2, 17, 0), GOLD, 1.2]]));
    const rod = bake([[cyl(5, 5, 1, 0, 0, 0, 12).rotateZ(-Math.PI / 2).translate(0.5, 17, 0), '#dfe6f2', 1]]);
    const head = bake([[cyl(15, 15, 13, 0, 0, 0, 20).rotateZ(-Math.PI / 2).translate(2, 17, 0), '#d8342f', 1.5], [cyl(10, 10, 14.6, 0, 0, 0, 18).rotateZ(-Math.PI / 2).translate(2, 17, 0), '#ffd88a', 0]], true);
    still.add(rod);
    root.add(still, head);
    still.rotation.y = head.rotation.y = -Math.atan2(e.dy, e.dx);
    return () => {
      still.position.set(e.bx - e.x, 0, e.by - e.y);
      rod.scale.x = Math.max(1, Math.hypot(e.x - e.bx, e.y - e.by));
      head.position.x = e.phaseName === 'warn' ? Math.sin(c.time() * 60) * 1.6 : 0;
      glow(head, '#ff8a2a', e.phaseName === 'warn' ? 0.6 : e.flash * 3);
    };
  }
  if (e instanceof Fan) {
    const g = new THREE.Group();
    root.add(bake([[cyl(14, 17, 7, 0, 3.5, 0, 18), '#8a4a26', 1.3], [cyl(5, 6, 8, 0, 9, 0, 12), GOLD, 0.9]]));
    g.add(bake([[new THREE.TorusGeometry(15, 3.4, 8, 26).rotateY(Math.PI / 2).translate(4, 21, 0), '#d07a3a', 1.4], [cyl(8, 5, 12, 0, 0, 0, 14).rotateZ(-Math.PI / 2).translate(-7, 21, 0), '#4fb0a8', 1.2]], true));
    const blades = new THREE.Group();
    blades.position.set(4, 21, 0);
    blades.add(bake([...[0, 1, 2, 3].map((k): Part => [ball(6, 0, 7, 0, 0.3, 1.1, 0.75).rotateX((k / 4) * TAU), '#ffe6a0', 0.7]), [ball(4, 0, 0, 0), '#d8342f', 0.9]]));
    const wind = new Stream(['#ffffff', '#dff6ff'], 22, 0.5);
    wind.root.position.x = 14;
    g.add(blades, wind.root);
    root.add(g);
    return () => {
      g.rotation.y = -e.angle;
      blades.rotation.x = e.spin;
      g.scale.setScalar(1 + e.flash * 0.4);
      wind.set(1, c.time(), e.range - 16, 10, 28, 4.5, { y: 18, speed: 2.2 });
    };
  }
  // Bouche de tuyau : au mur, au plafond ou sur le terrain.
  const wall = e instanceof WallPipe;
  const color = st.era === 'future' ? '#7a88e8' : '#d07a3a';
  const lip = st.era === 'future' ? '#5ff4ff' : GOLD;
  const g = new THREE.Group();
  g.rotation.y = -(wall ? e.angle : e.out);
  const long = wall && e.side !== 'free' ? 46 : 26;
  g.add(bake([
    [cyl(16.5, 16.5, long, 0, 0, 0, 20).rotateZ(-Math.PI / 2).translate(-long / 2, 18, 0), color, 1.5],
    [cyl(21, 21, 9, 0, 0, 0, 22).rotateZ(-Math.PI / 2).translate(1, 18, 0), lip, 1.5],
    [cyl(15.5, 15.5, 1, 0, 0, 0, 20).rotateZ(-Math.PI / 2).translate(5.4, 18, 0), '#1c0e14', 0],
    ...[0, 1, 2, 3, 4, 5].map((k): Part => [ball(2.2, 5.6, 18 + Math.sin((k / 6) * TAU) * 18, Math.cos((k / 6) * TAU) * 18, 0.6, 1, 1), color, 0]),
  ], true));
  if (wall && e.mode === 'steam') for (let k = -1; k < 2; k++) g.add(bake([[box(2, 28, 3, 6.6, 18, k * 8), lip, 0.5]]));
  root.add(g);
  const jet = wall && e.mode !== 'open' ? new Stream(e.mode === 'steam' ? STEAM : ['#ffffff', '#c8f0ff'], 30, e.mode === 'steam' ? 0.82 : 0.6) : null;
  if (jet) {
    jet.root.position.x = 8;
    g.add(jet.root);
  }
  // Tube de verre jusqu'à la bouche jumelle.
  if (!wall && e.to) {
    const to = s.runtime.entities.find((q): q is PipeMouth => q instanceof PipeMouth && q.id === e.to);
    if (to) {
      const path = [e.x, e.y, ...e.via, to.x, to.y];
      let len = 0;
      for (let k = 2; k < path.length; k += 2) len += Math.hypot(path[k]! - path[k - 2]!, path[k + 1]! - path[k - 1]!);
      const pts = along(path, e.x, e.y, (d) => 18 + tubeHeight(d, len));
      const line = new THREE.CatmullRomCurve3(pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1).map((q) => new THREE.Vector3(q.x, q.y, q.z)));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(line, 70, 15, 14), glass('#a8ecff', 0.55));
      const p: Part[] = [];
      for (let k = 1; k < 9; k++) {
        const q = line.getPointAt(k / 9);
        const v = line.getTangentAt(k / 9);
        p.push([new THREE.TorusGeometry(15.4, 1.9, 6, 20).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v)).translate(q.x, q.y, q.z), lip, 0.8]);
      }
      root.add(tube, bake(p));
    }
  }
  return () => {
    g.scale.setScalar(1 + e.flash * 0.35);
    if (!jet || !(e instanceof WallPipe)) return;
    const k = e.state === 'on' ? 1 : e.state === 'warn' ? 0.35 : 0;
    if (e.mode === 'steam') jet.set(k, c.time(), e.state === 'on' ? e.reach : 26, 6, 26, 12, { speed: 2 });
    else jet.set(k, c.time(), e.reach * 0.85, 8, 60, 5, { back: true, speed: 1.6 });
  };
}

/** Objets du désert. */
function egypt(e: Vortex | SunSource | Scarab | SunGlyph | Hourglass | SandGate, c: Ctx): Tick {
  const { root, st, s } = c;
  if (e instanceof Vortex) {
    // Entonnoir : anneaux de sable de plus en plus sombres, spires qui tournent.
    const p: Part[] = [];
    for (let i = 0; i < 4; i++) p.push([new THREE.TorusGeometry(e.r * (1 - i * 0.22), 4.4 - i * 0.5, 6, 30).rotateX(Math.PI / 2).translate(0, 4 - i * 1.1, 0), ['#ffe0a0', '#e8b45c', '#c88a3a', '#9a5a24'][i]!, i ? 0 : 1.2]);
    p.push([cyl(e.r * 0.94, e.r * 0.94, 0.8, 0, 0.8, 0, 30), '#b8782f', 0], [cyl(e.r * 0.2, e.r * 0.2, 1, 0, 1.4, 0, 18), '#4a2410', 0]);
    const arms: Part[] = [];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) {
      const a = (k / 3) * TAU + i * 0.34;
      const r = e.r * (0.94 - i * 0.085);
      arms.push([ball(4.2 - i * 0.32, Math.cos(a) * r, 6 - i * 0.4, Math.sin(a) * r, 1.3, 0.6, 1), '#fff2c8', 0]);
    }
    const spin = bake(arms);
    const arrow = bakeLit([[cone(8, 13, 0, 0, 0, 3).scale(1, 1, 0.3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(e.r + 15, 4, 0), '#ff5a32', 1]]);
    arrow.rotation.y = -e.out;
    root.add(bake(p), spin, arrow);
    return () => {
      spin.rotation.y = c.time() * (s.spinning?.v === e ? 14 : 4);
      arrow.position.set(Math.cos(e.out) * Math.sin(c.time() * 6) * 3, 0, Math.sin(e.out) * Math.sin(c.time() * 6) * 3);
    };
  }
  if (e instanceof SunSource) {
    const m = M.makeSun(true);
    m.root.scale.setScalar(1.15);
    root.add(m.root);
    const light = lamp(c, '#ffb52a', e.x, true, 0.9);
    return (dt) => {
      light(dt, true);
      m.rays.rotation.z = -c.time() * 0.7;
      glow(m.rays, '#ff8a10', 0.4);
      glow(m.head.children[1]!, '#ffa818', 0.32);
    };
  }
  if (e instanceof Scarab) {
    const g = new THREE.Group();
    const p: Part[] = [[ball(14, 0, 11, 0, 1.2, 0.8, 1), '#2a5fd0', 1.6], [ball(7, 16, 10, 0, 0.9, 0.8, 1.1), '#1a3f98', 1.3], [box(27, 1.6, 2, -1, 21, 0), GOLD, 0]];
    for (const z of [-1, 1]) {
      for (const x of [-9, 0, 9]) p.push([cyl(1.6, 1.6, 12, 0, 0, 0, 6).rotateX(z * 1.1).translate(x, 6, z * 15), '#1a3f98', 0.9]);
      p.push([ball(2.4, 20, 13, z * 4), '#ffffff', 0.6], [ball(1.2, 22, 13.4, z * 4), INKY, 0]);
    }
    // Miroir poli dressé sur le dos, dans l'axe du renvoi.
    p.push([box(38, 21, 3, 0, 25, 0), GOLD, 1.3], [box(33, 16, 4, 0, 25.4, 0), '#d8f6ff', 0], [box(4, 15, 4.6, -7, 25.4, 0).rotateZ(0), '#ffffff', 0]);
    const body = bake(p, true);
    g.add(body);
    root.add(g, contact(20));
    return () => {
      g.rotation.y = -e.angle;
      g.scale.setScalar(1 + e.flash * 0.5);
      glow(body, '#9fe0ff', e.flash * 2);
    };
  }
  if (e instanceof SunGlyph) {
    const [off, on] = [medal('eye', false), medal('eye', true)];
    root.add(off.root, on.root);
    const light = lamp(c, '#ffc23a', e.x, e.lit);
    return (dt) => {
      const { burst } = light(dt, e.lit);
      off.root.visible = !e.lit;
      on.root.visible = e.lit;
      on.head.rotation.z = Math.sin(c.time() * 3 + e.x) * 0.08;
      on.root.scale.setScalar(1 + burst * 0.35);
      glow(on.head, '#ffa818', 0.25 + burst + (e.beamed ? 0.2 : 0));
    };
  }
  if (e instanceof Hourglass) {
    const g = new THREE.Group();
    g.position.y = 25;
    const p: Part[] = [];
    for (const k of [-1, 1]) p.push([cyl(14, 14, 5, 0, k * 20, 0, 18), GOLD, 1.3]);
    for (let k = 0; k < 3; k++) p.push([cyl(1.7, 1.7, 38, Math.cos(k * 2.1 + 0.5) * 11.5, 0, Math.sin(k * 2.1 + 0.5) * 11.5, 8), '#8a5228', 0.8]);
    const frame = bake(p, true);
    const cone2 = (k: number): THREE.BufferGeometry => cone(10, 17, 0, 0, 0, 16).rotateX(k > 0 ? Math.PI : 0).translate(0, k * 8.8, 0);
    const bulbs = new THREE.Mesh(cone2(1), glass('#c8f4ff', 0.42));
    const low = new THREE.Mesh(cone2(-1), glass('#c8f4ff', 0.42));
    const sandUp = bake([[cone(8.4, 14, 0, 0, 0, 14).rotateX(Math.PI).translate(0, 7, 0), '#ffb93a', 0]]);
    const sandLow = bake([[cone(8.6, 13, 0, 6.5, 0, 14), '#ffb93a', 0]]);
    sandLow.position.y = -17.4;
    g.add(frame, sandUp, sandLow, bulbs, low);
    root.add(g);
    return () => {
      const q = s.runtime.hourglasses.get(e.id);
      const k = q && q.time ? Math.max(0, q.left / q.time) : 0;
      g.rotation.set(-0.35, 0, e.turn);
      sandUp.scale.setScalar(Math.max(0.01, k));
      sandLow.scale.set(1, Math.max(0.05, 1 - k * 0.85), 1);
      glow(frame, '#ffb030', e.flash * 2 + (k > 0 ? 0.25 : 0));
    };
  }
  const q = e.seg;
  const wall = c.cut(strokes([[q.ax, q.ay, q.bx, q.by]], 13), e);
  const g = bake([solid(wall, 24, '#e8b45c', { bevel: 1.6 }), solid(c.cut(strokes([[q.ax, q.ay, q.bx, q.by]], 7), e), 1.4, st.rail, { y: 24, bevel: 0, ink: 0 }), [cyl(7, 7, 4, 0, 25, 0, 18), GOLD, 1]], true);
  root.add(g);
  return () => {
    g.position.y = -33 * e.open;
    g.visible = e.open < 1;
    if (e.open > 0 && e.open < 1 && Math.random() < 0.3) c.emit('sand', e.x, e.y, 1);
  };
}

/** Construit la vue d'un objet ; `null` si ce module ne le connaît pas. */
export function gadget(e: AnyEntity, c: Ctx): Tick | null {
  const { root, st, s } = c;
  if (e instanceof Target) return target(e, c);
  if (e instanceof BossEntity) return boss(e, c);
  if (e instanceof Ramp) return ramp(e, c);
  if (e instanceof Train) return train(e, c);
  if (e instanceof AntiGrav || e instanceof ForceField || e instanceof Booster) return field(e, c);
  if (e instanceof SteamVent || e instanceof Gear || e instanceof Piston || e instanceof Fan || e instanceof PipeMouth) return machine(e, c);
  if (e instanceof Vortex || e instanceof SunSource || e instanceof Scarab || e instanceof SunGlyph || e instanceof Hourglass || e instanceof SandGate) return egypt(e, c);
  if (e instanceof Mirror) {
    const col = st.era === 'future' ? ['#5ff4ff', '#7a4af0'] : [st.metal, '#8a5ae0'];
    const p: Part[] = [[new THREE.TorusGeometry(20, 4.4, 9, 30).rotateX(Math.PI / 2).translate(0, 4, 0), col[0]!, 1.5]];
    for (let i = 0; i < 8; i++) p.push([ball(3, Math.cos((i / 8) * TAU) * 20, 8, Math.sin((i / 8) * TAU) * 20, 1, 0.7, 1), i % 2 ? st.rail : '#ffffff', 0.5]);
    const glassy = bakeLit([[cyl(19, 19, 1, 0, 3, 0, 28), col[1]!, 0], [new THREE.TorusGeometry(12, 1.6, 5, 24, 4.4).rotateX(Math.PI / 2).translate(0, 4, 0), '#c8a8ff', 0], [new THREE.TorusGeometry(6, 1.6, 5, 20, 4.2).rotateX(Math.PI / 2).rotateY(2).translate(0, 4.2, 0), '#f0e4ff', 0]]);
    const h = halo();
    h.mesh.position.y = 1.4;
    root.add(bake(p, true), glassy, h.mesh);
    return () => {
      glassy.rotation.y = c.time() * 2;
      h.mesh.scale.setScalar(42 + Math.sin(c.time() * 3) * 4);
      h.set('#a87aff', e.armed ? 0.75 : 0.2);
    };
  }
  if (e instanceof RedCoin) {
    const g = bake([[cyl(12, 12, 4.4, 0, 0, 0, 22).rotateX(Math.PI / 2), '#ff3b3b', 1.4], [cyl(8, 8, 5.4, 0, 0, 0, 18).rotateX(Math.PI / 2), '#ffb0a0', 0]], true);
    g.position.y = 20;
    root.add(g);
    return () => {
      g.rotation.y = c.time() * 3.4;
      glow(g, '#ff3030', 0.35 + Math.sin(c.time() * 7) * 0.2);
    };
  }
  if (e instanceof Mage) {
    const cold = e.spell === 'frost';
    const f = C.makeMage(cold ? '#3a7ae8' : '#8a42d8', cold ? '#a8f0ff' : '#ff9af0');
    const go = walk(c, e, f);
    root.add(contact(19));
    const aura = halo();
    const orb = new THREE.Mesh(new THREE.SphereGeometry(8, 14, 10), new THREE.MeshBasicMaterial({ color: cold ? '#c8f8ff' : '#ffb0f4' }));
    root.add(aura.mesh, orb);
    aura.mesh.position.y = 1.4;
    return () => {
      go(e.dir);
      f.arm!.rotation.z = -e.charge * 0.35;
      (f.arm!.children[2] as THREE.Object3D).scale.setScalar(1 + e.charge * 0.6 + Math.sin(c.time() * 9) * 0.05);
      (f.arm!.children[2] as THREE.Object3D).position.y = -e.charge * 30;
      aura.mesh.scale.setScalar(30 + e.charge * 50);
      aura.set(cold ? '#3aa8ff' : '#c03aff', 0.25 + e.charge * 0.8);
      // Le sortilège file vers les flippers.
      orb.visible = e.bolt >= 0;
      if (e.bolt >= 0) {
        const oy = s.runtime.rooms[e.room]!.originY + 610;
        orb.position.set((200 - e.x) * e.bolt, 40 + Math.sin(e.bolt * Math.PI) * 40, (oy - e.y) * e.bolt);
      }
    };
  }
  if (e instanceof Swordsman) {
    const f = C.makeKnight();
    const go = walk(c, e, f);
    root.add(contact(20));
    const trail = new THREE.Mesh(new THREE.RingGeometry(34, 84, 24, 1, 0, 2).rotateX(-Math.PI / 2).translate(0, 20, 0), glass('#eaf4ff', 0.6));
    root.add(trail);
    return () => {
      go(e.dir);
      const a = f.arm!;
      const d = e.state === 'swing' || e.state === 'rest' ? e.swingDir : e.dir;
      const k = e.state === 'windup' ? Math.min(1, e.stateT / SWORD_WINDUP) : 0;
      const w = e.state === 'swing' ? Math.min(1, e.stateT / 0.2) : 0;
      // 0 : lame vers la droite ; négatif : elle tourne vers le joueur.
      const right = e.state === 'walk' ? -0.9 : e.state === 'windup' ? -0.9 + k * 2.3 : e.state === 'swing' ? 1.4 - w * 3.4 : -2;
      a.rotation.set(0, d > 0 ? right : Math.PI - right, e.state === 'windup' ? k * 0.3 : 0);
      a.scale.setScalar(e.state === 'walk' ? 0.72 : 1);
      trail.visible = e.state === 'swing';
      trail.rotation.y = d > 0 ? right : Math.PI - right - 2;
      glow(a, '#ff5a3a', k * 0.8);
    };
  }
  if (e instanceof Crossbowman) {
    const f = C.makeArcher();
    const go = walk(c, e, f);
    root.add(contact(17));
    const aim = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2.4).translate(0.5, 0, 0), glass('#ff3a2a', 0.6));
    const bolt = bake([[box(18, 2.4, 2.4), '#e8d8b0', 0.8], [new THREE.ConeGeometry(3.4, 8, 5).rotateZ(-Math.PI / 2).translate(12, 0, 0), '#dfe8f6', 0.8], [box(5, 1.4, 7, -8, 0, 0), '#ff5a3a', 0.6]]);
    const bolts = [bolt, bolt.clone(), bolt.clone()];
    root.add(aim, ...bolts);
    let face = Math.PI / 2;
    return () => {
      const b = s.ball;
      const want = e.aim > 0 ? Math.atan2(e.aimY - e.y, e.aimX - e.x) : Math.atan2(b.y - e.y, b.x - e.x);
      face += Math.atan2(Math.sin(want - face), Math.cos(want - face)) * 0.12;
      go(Math.cos(face));
      f.arm!.rotation.y = -face - f.root.rotation.y;
      aim.visible = e.aim > 0;
      aim.position.set(Math.cos(face) * 26, 20, Math.sin(face) * 26);
      aim.rotation.y = -face;
      aim.scale.set(Math.max(1, Math.hypot(e.aimX - e.x, e.aimY - e.y) - 26), 1.4, 1);
      (aim.material as THREE.MeshBasicMaterial).opacity = 0.15 + e.aim * 0.55;
      bolts.forEach((m, i) => {
        const q = e.bolts[i];
        m.visible = !!q;
        if (q) m.position.set(q.x - e.x, 18, q.y - e.y), (m.rotation.y = -Math.atan2(q.vy, q.vx));
      });
    };
  }
  if (e instanceof Roamer) {
    const f = C.makeJailer();
    const go = walk(c, e, f);
    root.add(contact(22));
    return () => go(e.dir);
  }
  if (e instanceof Automaton) {
    const f = C.makeAutomaton();
    const go = walk(c, e, f);
    const jet = new Stream(STEAM, 40, 0.75);
    root.add(contact(20), jet.root);
    return () => {
      go(e.dir);
      const k = e.state === 'charge' ? e.stateT / BLOW_CHARGE : 0;
      f.arm!.rotation.y = -e.aim - f.root.rotation.y;
      f.arm!.scale.setScalar(1 + k * 0.35);
      f.root.scale.multiplyScalar(1 + k * 0.16);
      jet.root.rotation.y = -e.aim;
      jet.root.position.set(Math.cos(e.aim) * 32, 0, Math.sin(e.aim) * 32);
      jet.set(e.state === 'blow' ? 1 : 0, c.time(), BLOW_RANGE - 32, 8, 105, 11, { speed: 2 });
    };
  }
  if (e instanceof Guard) {
    const go = walk(c, e, C.makeGuard(st.era));
    root.add(contact(19));
    return () => go(e.dir);
  }
  if (e instanceof GateButton) {
    root.add(bake([[cyl(17, 19, 8, 0, 4, 0, 22), '#7a8498', 1.4], [ring(16, 2, 0, 8, 0), GOLD, 0.8]]));
    const top = bake([[cyl(11.5, 11.5, 12, 0, 12, 0, 20), '#e0382f', 1.4], [cyl(7.5, 7.5, 1, 0, 18.2, 0, 18), '#ff9a88', 0], ...[-1, 1].map((k): Part => [ball(2.2, k * 4, 15.4, 11.4, 1, 1.2, 0.5), '#ffffff', 0.4])], true);
    root.add(top);
    return () => {
      top.position.y = e.pressed ? -7 : 0;
      glow(top, '#ff5a3a', e.pressed ? 0 : 0.2 + Math.sin(c.time() * 5) * 0.2 + e.flash * 2);
    };
  }
  if (e instanceof SideGate) {
    const d = e.side === 'left' ? 1 : -1;
    const p: Part[] = [solid(d > 0 ? rect(4, -42, 42, 42) : rect(-42, -42, -4, 42), 1, '#241820', { ink: 0, bevel: 0 })];
    for (const z of [-46, 46]) p.push([box(44, 30, 9, d * 22, 15, z), '#8d99b0', 1.4], [box(9, 40, 11, d * 41, 20, z), '#aab6cc', 1.3], [cone(7, 9, d * 41, 44, z, 4), GOLD, 1]);
    root.add(bake(p));
    const b: Part[] = [];
    for (let z = -36; z <= 36; z += 12) b.push([cyl(2.2, 2.2, 36, d * 41, 18, z, 8), '#5a6478', 0.9]);
    for (const y of [10, 28]) b.push([box(4, 4, 84, d * 41, y, 0), '#5a6478', 0.9]);
    const bars = bake(b);
    root.add(bars);
    return () => {
      bars.position.y = -42 * e.open;
      bars.visible = e.open < 1;
    };
  }
  if (e instanceof KeyPickup) {
    const k = C.makeKey();
    root.add(k);
    const light = lamp(c, '#ffc23a', e.x, true, 0.6);
    return (dt) => {
      light(dt, true);
      k.position.y = 26 + Math.sin(c.time() * 4) * 4;
      k.rotation.set(-0.5, c.time() * 2.4, 0);
      glow(k, '#ffa818', 0.3);
    };
  }
  return null;
}

/** Zones au sol : sables mouvants et foyers de forge. */
export function makeZone(q: { x0: number; y0: number; x1: number; y1: number }, kind: 'sand' | 'forge', c: Ctx): (dt: number) => void {
  const [w, d] = [q.x1 - q.x0, q.y1 - q.y0];
  const pal = { ...c.pal, water: kind === 'sand' ? '#dca650' : '#ff5a14', waterLight: kind === 'sand' ? '#fff0b8' : '#ffdc4a' };
  const tex = M.waterTexture(pal, false);
  tex.repeat.set(w / 70, d / 70);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 1.2, 0), new THREE.MeshBasicMaterial({ map: tex }));
  const hole = rect(-w / 2, -d / 2, w / 2, d / 2);
  const p: Part[] = [solid(minus(rect(-w / 2 - 6, -d / 2 - 6, w / 2 + 6, d / 2 + 6), hole), kind === 'sand' ? 5 : 9, kind === 'sand' ? '#f4cc80' : '#5a4650', { ink: 1.2 })];
  if (kind === 'forge') for (let i = 0; i < 9; i++) p.push([ball(6, (((i * 0.618) % 1) - 0.5) * (w - 18), 2, (((i * 0.382 + 0.2) % 1) - 0.5) * (d - 18), 1.2, 0.7, 1), i % 2 ? '#5a2a20' : '#ff9a2a', 0.8]);
  c.root.add(m, bake(p));
  const h = kind === 'forge' ? halo() : null;
  if (h) {
    h.mesh.position.y = 2;
    c.root.add(h.mesh);
    for (const x of [-0.28, 0.28]) {
      const f = c.flame();
      f.scale.setScalar(0.75);
      f.position.set(x * w, 3, -d * 0.22);
      c.root.add(f);
    }
  }
  return (dt) => {
    tex.offset.x += dt * 0.12;
    tex.offset.y = Math.sin(c.time() * 0.8) * 0.12;
    if (!h) return;
    h.mesh.scale.setScalar(Math.max(w, d) * (1.05 + Math.sin(c.time() * 5) * 0.05));
    h.set('#ff7a22', 0.8);
  };
}
