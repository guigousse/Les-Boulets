/** Décor d'une salle : sol peint, murs de pierre en relief, jungle et ruines autour. */
import * as THREE from 'three';
import type { Ambience } from '../data/types';
import type { Palette } from '../render/ambience';
import type { LevelRuntime, RuntimeRoom } from '../game/level-runtime';
import { Hazard, Sling } from '../game/entities';
import { rng } from '../render/decor';
import { bake, ball, box, cyl, toon } from './kit';
import type { Part } from './kit';
import { badge, collar, torch, torchGlow } from './kits';
import { works, WELL } from './works';
import { emblem, footOf, hedge, landmark, monument, outdoor } from './props';
import { styleOf } from './style';
import type { Style } from './style';
import { disc, grow, inter, minus, move, poly, rect, solid, strokes, tidy, union } from './volumes';
import type { Area } from './volumes';

/** Emprises de tout ce qui est fixe, en coordonnées du monde, découpées par priorité. */
export interface Solids {
  rails: Area;
  lava: Area;
  slings: Area;
  walls: Area;
  /** Tout ce qui précède : une pièce mobile s'y découpe. */
  all: Area;
}
export const RAIL_H = 24;

export function solidsOf(rt: LevelRuntime): Solids {
  const segs = (role: (r: string) => boolean): [number, number, number, number][] => rt.statics.filter((s) => role(s.role)).map((s) => [s.ax, s.ay, s.bx, s.by]);
  const pivots = rt.world.flippers.flatMap((f) => disc(f.px, f.py, f.r0 + 2));
  const rails = minus(strokes(segs((r) => r !== 'dropGate' && r !== 'element'), 7), pivots);
  const lava = minus(strokes(rt.entities.flatMap((e) => (e instanceof Hazard ? e.segs : [])), 8), rails);
  const slings = minus(strokes(rt.entities.flatMap((e): [number, number, number, number][] => (e instanceof Sling ? [[e.seg.ax, e.seg.ay, e.seg.bx, e.seg.by]] : [])), 9), rails);
  const walls = tidy(minus(strokes(segs((r) => r === 'element'), 9), rails, lava, slings));
  return { rails, lava, slings, walls, all: union(rails, lava, slings, walls, pivots) };
}

const mix = (a: string, b: string, k: number): string => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

function floorTexture(room: RuntimeRoom, rt: LevelRuntime, pal: Palette, st: Style, deck: boolean): THREE.CanvasTexture {
  const S = 2.2;
  const c = document.createElement('canvas');
  c.width = 400 * S;
  c.height = 700 * S;
  const g = c.getContext('2d')!;
  g.scale(S, S);
  const rand = rng(room.index * 31 + 7);
  const base = mix(pal.floorLight, ...st.wash);
  const line = mix(pal.floorLight, pal.floorDark, 0.75);
  g.fillStyle = line;
  g.fillRect(0, 0, 400, 700);
  if (deck) {
    // Pont de dirigeable : longues lattes vernies, chevillées de laiton.
    for (let i = 0; i < 16; i++) {
      let y = -rand() * 180;
      while (y < 700) {
        const h = 150 + rand() * 90;
        g.fillStyle = mix(base, pal.floorDark, rand() * 0.42);
        g.fillRect(i * 25 + 0.9, y + 0.9, 23.2, h - 1.8);
        g.strokeStyle = 'rgba(80,36,10,0.2)';
        g.lineWidth = 1;
        for (const k of [7, 13, 18]) {
          g.beginPath();
          g.moveTo(i * 25 + k, y + 6);
          g.quadraticCurveTo(i * 25 + k + 3, y + h / 2, i * 25 + k, y + h - 6);
          g.stroke();
        }
        g.fillStyle = '#f4c86a';
        for (const k of [y + 6, y + h - 6]) g.fillRect(i * 25 + 5, k - 1.4, 2.8, 2.8), g.fillRect(i * 25 + 17, k - 1.4, 2.8, 2.8);
        y += h;
      }
    }
  } else if (st.era === 'steam') {
    // Tôles d'acier de tailles variées, cousues de rivets ; certaines striées ou ajourées.
    const brass = '#d8963e';
    for (let y = 0, row = 0; y < 700; y += 70, row++)
      for (let x = -(row % 2) * 40; x < 400; ) {
        const w = [80, 120, 160][Math.floor(rand() * 3)]!;
        const tone = mix(base, pal.floorDark, rand() * 0.42);
        g.fillStyle = tone;
        g.beginPath();
        g.roundRect(x + 1.4, y + 1.4, w - 2.8, 67.2, 4);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.13)';
        g.fillRect(x + 4, y + 3, w - 8, 2.4);
        g.fillStyle = 'rgba(20,10,20,0.2)';
        g.fillRect(x + 4, y + 64.4, w - 8, 2.4);
        const kind = rand();
        if (kind < 0.26) {
          // Tôle larmée.
          g.strokeStyle = 'rgba(255,255,255,0.14)';
          g.lineWidth = 3;
          g.lineCap = 'round';
          for (let i = 0; i * 14 + 18 < w - 10; i++)
            for (let j = 0; j < 4; j++) {
              const q = (i + j) % 2 ? 1 : -1;
              const [a, b] = [x + 18 + i * 14, y + 14 + j * 14];
              g.beginPath();
              g.moveTo(a - 3.4 * q, b - 3.4);
              g.lineTo(a + 3.4 * q, b + 3.4);
              g.stroke();
            }
        } else if (kind < 0.36) {
          // Bouche d'aération.
          g.fillStyle = 'rgba(24,12,20,0.55)';
          for (let j = 0; j < 4; j++) g.beginPath(), g.roundRect(x + w * 0.3, y + 16 + j * 10.5, w * 0.4, 5, 2.5), g.fill();
        }
        for (let i = 8; i < w; i += (w - 16) / Math.round((w - 16) / 22))
          for (const j of [7, 63]) {
            g.fillStyle = 'rgba(20,10,20,0.4)';
            g.beginPath();
            g.arc(x + i, y + j + 0.9, 2.3, 0, 7);
            g.fill();
            g.fillStyle = brass;
            g.beginPath();
            g.arc(x + i, y + j, 1.9, 0, 7);
            g.fill();
          }
        x += w;
      }
  } else if (st.era === 'future') {
    // Panneaux aux joints lumineux.
    const W = 100;
    for (let y = 0; y < 700; y += W)
      for (let x = 0; x < 400; x += W) {
        g.fillStyle = mix(base, pal.floorDark, rand() * 0.24);
        g.beginPath();
        g.roundRect(x + 1.6, y + 1.6, W - 3.2, W - 3.2, 14);
        g.fill();
        g.strokeStyle = mix(base, pal.turquoise, 0.3);
        g.lineWidth = 1.6;
        g.stroke();
      }
  }
  // Grandes dalles irrégulières, aux coins ronds.
  else for (let row = 0; row < 12; row++) {
    let x = -(row % 2) * 34;
    while (x < 400) {
      const w = 58 + rand() * 34;
      g.fillStyle = mix(base, pal.floorDark, rand() * 0.2);
      g.beginPath();
      g.roundRect(x + 1.6, row * 60 + 1.6, w - 3.2, 56.8, 7);
      g.fill();
      if (rand() < 0.25) {
        g.fillStyle = 'rgba(255,255,255,0.16)';
        g.beginPath();
        g.roundRect(x + 8, row * 60 + 8, w * 0.4, 5, 3);
        g.fill();
      }
      x += w;
    }
  }
  // Emblème de l'ère, peint au centre.
  g.save();
  g.translate(200, 270);
  if (st.era === 'steam' && !deck) {
    // Puits vitré : les rouages y tournent pour de vrai (works.ts).
    const d = g.createRadialGradient(0, 0, 10, 0, 0, WELL);
    d.addColorStop(0, '#4a3038');
    d.addColorStop(0.75, '#33222c');
    d.addColorStop(1, '#1e1218');
    g.fillStyle = d;
    g.beginPath();
    g.arc(0, 0, WELL, 0, 7);
    g.fill();
  } else emblem(g, st, base, { a: pal.turquoise, b: pal.red, gold: mix(pal.gold, '#ffffff', 0.15) });
  g.restore();
  g.globalAlpha = 1;
  // Couloir d'entrée et vidange.
  const lane = room.entry ?? (room.passage?.side !== 'center' ? room.passage?.side : undefined);
  if (lane) {
    const x = lane === 'left' ? 20 : 340;
    g.fillStyle = mix(pal.turquoise, '#ffffff', 0.15);
    g.fillRect(x, 480, 40, 220);
    g.strokeStyle = '#fff3c0';
    g.lineWidth = 7;
    g.lineJoin = g.lineCap = 'round';
    for (let y = 520; y < 700; y += 40) {
      g.beginPath();
      g.moveTo(x + 9, y + 11);
      g.lineTo(x + 20, y);
      g.lineTo(x + 31, y + 11);
      g.stroke();
    }
  }
  // Occlusion au pied des murs : elle ancre les volumes au sol.
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = 'rgba(60,20,50,0.024)';
  for (let w = 46; w > 8; w -= 1.8) {
    g.lineWidth = w;
    g.beginPath();
    for (const q of rt.statics)
      if (q.role !== 'dropGate' && Math.abs(q.room - room.index) < 2) {
        g.moveTo(q.ax, q.ay - room.originY);
        g.lineTo(q.bx, q.by - room.originY);
      }
    g.stroke();
  }
  const pit = g.createLinearGradient(0, 612, 0, 690);
  pit.addColorStop(0, 'rgba(50,14,30,0)');
  pit.addColorStop(0.55, 'rgba(50,14,30,0.92)');
  pit.addColorStop(1, '#1c0818');
  g.fillStyle = pit;
  g.beginPath();
  g.moveTo(112, 600);
  g.lineTo(288, 600);
  g.lineTo(288, 622);
  g.lineTo(235, 700);
  g.lineTo(165, 700);
  g.lineTo(112, 622);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Murs de l'ère vapeur : brique, fonte ou bois verni, tranchant sur le cuivre. */
const STEEL: Partial<Record<Ambience, [string, string]>> = { station: ['#96503e', '#7a3c32'], pipes: ['#3f625e', '#33504e'], factory: ['#5c5a6c', '#4a4658'], airship: ['#8e5630', '#744222'], boiler: ['#54404e', '#42303e'] };
const flip = (p: number[], right: boolean): number[] => (right ? p.map((v, i) => (i % 2 ? v : 400 - v)) : p);

export function buildRoom(room: RuntimeRoom, rt: LevelRuntime, pal: Palette, amb: Ambience, all: Solids): THREE.Group {
  const out = new THREE.Group();
  const O = outdoor(amb);
  const st = styleOf(amb);
  const deck = amb === 'airship';
  const steam = st.era === 'steam';
  const GOLD = st.metal;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 700).rotateX(-Math.PI / 2).translate(200, 0, 350), toon({ map: floorTexture(room, rt, pal, st, deck), vertexColors: false }));
  floor.receiveShadow = true;
  out.add(floor);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 702).rotateX(-Math.PI / 2).translate(200, -14, 350), toon({ color: O.ground, vertexColors: false }));
  ground.receiveShadow = true;
  out.add(ground);

  const [stone, stone2] = STEEL[amb] ?? [mix(pal.wallLight, pal.wallDark, 0.32), mix(pal.wallLight, pal.wallDark, 0.58)];
  const capColor = st.era === 'aztec' || st.era === 'future' ? pal.red : st.cap;
  const p: Part[] = [];
  const H = 19;
  const local = (a: Area): Area => move(inter(a, rect(-4000, room.originY - 30, 4000, room.originY + 730)), 0, -room.originY);
  const rails = local(all.rails);
  const taken = local(all.all);
  /** Maçonnerie : découpée le long des murs, pour qu'ils ne se traversent pas. */
  const stoneSlab = (pts: number[], h: number, color: string, ink: number): void => void p.push(solid(minus(poly(pts), taken), h, color, { bevel: 1.5, ink }));
  const exit = room.def.exit?.side;
  const sides: Parameters<typeof works>[5] = [];
  for (const right of [false, true]) {
    const side = right ? 'right' : 'left';
    const entry = room.entry === side;
    // Couloir d'un passage entre sections : il traverse la pente, sous une trappe.
    const pass = room.passage?.side === side;
    const top = exit === side ? 0 : 70;
    const bottom = entry || pass ? 700 : 500;
    // Mur latéral en gros blocs, de teintes alternées.
    const rand = rng(room.index * 13 + (right ? 5 : 2));
    let y = top;
    let k = 0;
    while (y < bottom) {
      const h = Math.min(bottom - y, 44 + rand() * 30);
      stoneSlab(flip([-8, y, 20, y, 20, y + h, -8, y + h], right), H + (k++ % 2) * 2.4, k % 2 ? stone : stone2, 1);
      y += h;
    }
    if (exit !== side) {
      const arc = [-8, 0, 70, 0, 70, 20];
      for (let i = 0; i <= 8; i++) {
        const a = -Math.PI / 2 - (i / 8) * (Math.PI / 2);
        arc.push(70 + Math.cos(a) * 50, 70 + Math.sin(a) * 50);
      }
      arc.push(-8, 70);
      stoneSlab(flip(arc, right), H + 1.2, stone, 1);
    }
    stoneSlab(flip(entry || pass ? [60, pass ? 543.5 : 525, 112, 600, 112, 622, 165, 700, 60, 700] : [-8, 500, 20, 500, 112, 600, 112, 622, 165, 700, -8, 700], right), H, stone, 1);
    if (!entry && !pass) {
      p.push(solid(poly(flip([-8, 512, 14, 512, 100, 606, 100, 626, 148, 696, -8, 696], right)), 5, stone2, { y: H, ink: 0.9 }));
      p.push(solid(poly(flip([-8, 560, 24, 560, 70, 612, 70, 640, 104, 690, -8, 690], right)), 4, stone, { y: H + 5, ink: 0.9 }));
      // Glyphe en relief sur le grand coin de pierre.
      const gx = right ? 352 : 48;
badge(p, st, gx - (right ? -14 : 14), H + 11, 640, pal.turquoise, pal.red);
    }
    if (!entry) {
      // Lance-pierre : bloc triangulaire.
      stoneSlab(flip([62, 414, 95, 517, 62, 490], right), 17, st.lance, 1);
    }
    // Colonne-torche.
    const tx = right ? 396 : 4;
torch(p, st, tx, 284, stone2);
    for (const o of torchGlow(st, tx, 284)) out.add(o);
    sides.push({ right, top, bottom, corner: !entry && !pass });
  }
  // Plafond.
  const xl = exit === 'left' ? 60 : 70;
  const xr = exit === 'right' ? 340 : 330;
  const hole = rt.statics.some((s) => s.room === room.index && s.role === 'dropGate') || exit === 'center';
  const spans = hole ? [[xl, 160], [240, xr]] : [[xl, xr]];
  for (const [a, b] of spans as [number, number][]) {
    // D'un seul tenant, avec des dalles rapportées : pas de joints vus par la tranche.
    stoneSlab([a, 0, b, 0, b, 20, a, 20], H, stone2, 1);
    const n = Math.max(1, Math.round((b - a) / 48));
    for (let i = 0; i < n; i++) p.push(solid(rect(a + ((b - a) * i) / n + 1.6, 2, a + ((b - a) * (i + 1)) / n - 1.6, 14.5), 1.4, stone, { y: H, bevel: 0.6, ink: 0 }));
  }
  // Lisse turquoise le long de tout ce qui fait rebondir le boulet : un seul volume.
  const clip: [number, number] = [0, 700];
  p.push(solid(rails, RAIL_H, st.rail, { clip, ink: 1.3 }), solid(grow(rails, -1.5), 1, st.railTop, { y: RAIL_H, bevel: 0, ink: 0, clip }));
  // Garnitures de l'ère, à intervalles réguliers sur les longues lisses.
  let nth = 0;
  for (const q of rt.statics) {
    if (q.room !== room.index || q.role === 'dropGate' || q.role === 'element') continue;
    const l = Math.hypot(q.bx - q.ax, q.by - q.ay);
    if (l < 60) continue;
    const n = Math.max(1, Math.round(l / 105));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const z = q.ay + (q.by - q.ay) * k - room.originY;
      if (z > 6 && z < 694) collar(p, st, q.ax + (q.bx - q.ax) * k, z, -Math.atan2(q.by - q.ay, q.bx - q.ax), nth++);
    }
  }
  // Murs des éléments : corps de pierre sous un chapeau de couleur.
  const walls = local(all.walls);
  const cap = tidy(minus(grow(walls, 1), rails, local(all.lava), local(all.slings)));
  p.push(solid(walls, 16, stone, { clip }), solid(cap, 6.5, capColor, { y: 16, clip }), solid(grow(cap, -2.6), 0.8, mix(capColor, '#ffffff', 0.35), { y: 22.5, bevel: 0, ink: 0, clip }));
  const drops = rt.statics.filter((q) => q.room === room.index && q.role === 'dropGate').map((q) => [q.ax, q.ay - room.originY, q.bx, q.by - room.originY] as const);
  if (drops.length) p.push(solid(minus(strokes(drops, 5), rails), 4, GOLD, { ink: 0.9 }));

  // Végétation et ruines.
  const v: Part[] = [];
  const rand = rng(room.index * 101 + 17);
  const far = new Map<string, Part[]>();
  const spots: { x: number; z: number; r: number }[] = [];
  for (const s of [-1, 1]) {
    const X = (d: number): number => (s < 0 ? -d : 400 + d);
    for (let i = 0; i < 13; i++) {
      const z = i * 54 + rand() * 24;
      const r = 13 + rand() * 9;
      const x = X(12 + r * 1.3 + rand() * 10);
      hedge(v, st, amb, O, x, z, r, s, i, rand);
    }
    for (let i = 0; i < 11; i++) {
      const z = i * 64 + rand() * 40;
      const h = 34 + rand() * 40;
      const r = 24 + rand() * 18;
      const kind = rand();
      // Rayon au sol ; on cherche une place libre, sinon on s'abstient.
      const foot = footOf(kind, r);
      let x = 0;
      let ok = false;
      for (let t = 0; t < 12 && !ok; t++) {
        x = X(66 + foot + rand() * 300);
        ok = z > foot * 0.6 && z < 700 - foot * 0.6 && spots.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + foot);
      }
      if (!ok) continue;
      spots.push({ x, z, r: foot });
      // Le lointain est rangé par petits paquets : hors champ, il n'est pas dessiné.
      const at = `${s}:${Math.floor(z / 175)}:${Math.floor(Math.abs(x - 200) / 190)}`;
      const v = far.get(at) ?? far.set(at, []).get(at)!;
      landmark(v, st, amb, O, kind, x, z, h, r, stone, stone2, pal.red);
    }
  }
  if (room.index === 0) {
    // Socle de la table, face au joueur : frise à degrés, masque et végétation.
    p.push([box(420, 60, 26, 200, -12, 714.5), stone2, 2], [box(420, 7, 30, 200, 21.5, 716.5), st.rail, 1.4]);
    for (let i = 0; i < 13; i++) p.push([box(17, 17, 6, 8 + i * 32, 0, 727, 0).rotateZ(0), i % 2 ? pal.red : GOLD, 1.1]);
    for (const x of [-31, 431]) p.push([box(40, 84, 40, x, 0, 714), stone, 2], [box(48, 10, 48, x, 46, 714), GOLD, 1.5], [ball(13, x, 60, 714), pal.red, 1.5]);
    for (let i = 0; i < 26; i++) {
      const x = -130 + i * 26 + rand() * 14;
      const r = 20 + rand() * 13;
      const z = 772 + rand() * 60;
      hedge(v, st, amb, O, x, z, r, i % 2 ? 1 : -1, i, rand);
    }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(3600, 900).rotateX(-Math.PI / 2).translate(200, -14, 1150), toon({ color: O.ground, vertexColors: false }));
    out.add(front);
  }
  if (room.index === rt.rooms.length - 1) {
    monument(v, st, stone, stone2, pal.red);
  }
  const near = bake(v);
  near.children[0]!.castShadow = false;
  out.add(bake(p), near);
  for (const q of far.values()) {
    const g = bake(q);
    g.children[0]!.castShadow = false;
    out.add(g);
  }
  if (steam) out.userData.tick = works(out, room, rt, st, H, sides, deck);
  out.position.z = room.originY;
  return out;
}
