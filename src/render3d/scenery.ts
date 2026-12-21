/** Décor d'une salle : sol peint, murs de pierre en relief, jungle et ruines autour. */
import * as THREE from 'three';
import type { Ambience } from '../data/types';
import type { Palette } from '../render/ambience';
import { FONT } from '../render/ambience';
import type { LevelRuntime, RuntimeRoom } from '../game/level-runtime';
import { rng } from '../render/decor';
import { bake, ball, bar, box, cone, cyl, slab, toon } from './kit';
import type { Part } from './kit';
import { GOLD, wallParts } from './models';

/** Couleurs du monde autour de la table. */
export interface Outdoor {
  sky: string;
  ground: string;
  leaves: [string, string, string];
  sun: string;
}
const DAY: Outdoor = { sky: '#8fe0e6', ground: '#4c9a3c', leaves: ['#3fae49', '#72cf48', '#279058'], sun: '#fff0cf' };
const OUT: Partial<Record<Ambience, Outdoor>> = {
  dawn: DAY,
  jungle: { sky: '#9be8b8', ground: '#2f8040', leaves: ['#2c9a4a', '#5cc44a', '#1c7a50'], sun: '#f6ffd8' },
  blaze: { sky: '#ffb05a', ground: '#b5522a', leaves: ['#e8762c', '#ffab36', '#c4472a'], sun: '#ffe0b0' },
  dusk: { sky: '#a58ae0', ground: '#4a4088', leaves: ['#5a5ab8', '#7f7ae0', '#3f4a98'], sun: '#f0dcff' },
  lagoon: { sky: '#8ff0ea', ground: '#1f8f8a', leaves: ['#24a878', '#5cd08a', '#168070'], sun: '#eafff4' },
  obsidian: { sky: '#7a62c0', ground: '#3a2f62', leaves: ['#6a4ab0', '#9a6ae0', '#45358a'], sun: '#ecdcff' },
  market: { sky: '#ffdca0', ground: '#7aa03a', leaves: ['#5aa83a', '#a0cc40', '#3f8a48'], sun: '#fff0d0' },
};
export const outdoor = (a: Ambience): Outdoor => OUT[a] ?? DAY;

const mix = (a: string, b: string, k: number): string => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

function floorTexture(room: RuntimeRoom, rt: LevelRuntime, pal: Palette): THREE.CanvasTexture {
  const S = 2.2;
  const c = document.createElement('canvas');
  c.width = 400 * S;
  c.height = 700 * S;
  const g = c.getContext('2d')!;
  g.scale(S, S);
  const rand = rng(room.index * 31 + 7);
  const base = mix(pal.floorLight, '#fff2c8', 0.3);
  const line = mix(pal.floorLight, pal.floorDark, 0.75);
  g.fillStyle = line;
  g.fillRect(0, 0, 400, 700);
  // Grandes dalles irrégulières, aux coins ronds.
  for (let row = 0; row < 12; row++) {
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
  // Calendrier solaire peint au centre.
  g.save();
  g.translate(200, 270);
  const disc = (r: number, col: string, a = 1): void => {
    g.globalAlpha = a;
    g.fillStyle = col;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
  };
  disc(142, pal.turquoise, 0.5);
  disc(133, base, 0.9);
  g.globalAlpha = 0.6;
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i / 16) * Math.PI * 2);
    g.fillStyle = i % 2 ? pal.red : pal.gold;
    g.beginPath();
    g.moveTo(-15, -84);
    g.lineTo(0, i % 2 ? -112 : -128);
    g.lineTo(15, -84);
    g.fill();
    g.restore();
  }
  disc(86, pal.turquoise, 0.45);
  disc(78, mix(pal.gold, '#ffffff', 0.3), 0.75);
  disc(52, base, 0.8);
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
  // Consigne de la salle, peinte au sol.
  for (const h of rt.hints) {
    if (h.room !== room.index) continue;
    g.font = `21px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(h.text).width + 34;
    const y = h.y - room.originY;
    g.fillStyle = '#5a2c12';
    g.beginPath();
    g.roundRect(h.x - w / 2, y - 19, w, 42, 14);
    g.fill();
    g.fillStyle = '#fff0c4';
    g.beginPath();
    g.roundRect(h.x - w / 2 + 3, y - 16, w - 6, 33, 11);
    g.fill();
    g.fillStyle = '#6a2c10';
    g.fillText(h.text, h.x, y + 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const flip = (p: number[], right: boolean): number[] => (right ? p.map((v, i) => (i % 2 ? v : 400 - v)) : p);

export function buildRoom(room: RuntimeRoom, rt: LevelRuntime, pal: Palette, amb: Ambience): THREE.Group {
  const out = new THREE.Group();
  const O = outdoor(amb);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 700).rotateX(-Math.PI / 2).translate(200, 0, 350), toon({ map: floorTexture(room, rt, pal), vertexColors: false }));
  floor.receiveShadow = true;
  out.add(floor);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 702).rotateX(-Math.PI / 2).translate(200, -14, 350), toon({ color: O.ground, vertexColors: false }));
  ground.receiveShadow = true;
  out.add(ground);

  const stone = mix(pal.wallLight, pal.wallDark, 0.32);
  const stone2 = mix(pal.wallLight, pal.wallDark, 0.58);
  const p: Part[] = [];
  const H = 19;
  const exit = room.def.exit?.side;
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
      p.push([slab(flip([-8, y, 20, y, 20, y + h, -8, y + h], right), H + (k++ % 2) * 3, 0, 1.5), k % 2 ? stone : stone2, 1.2]);
      y += h;
    }
    if (exit !== side) {
      const arc = [-8, 0, 70, 0, 70, 20];
      for (let i = 0; i <= 8; i++) {
        const a = -Math.PI / 2 - (i / 8) * (Math.PI / 2);
        arc.push(70 + Math.cos(a) * 50, 70 + Math.sin(a) * 50);
      }
      arc.push(-8, 70);
      p.push([slab(flip(arc, right), H + 2, 0, 1.5), stone, 1.4]);
    }
    p.push([slab(flip(entry || pass ? [60, pass ? 543.5 : 525, 112, 600, 112, 622, 165, 700, 60, 700] : [-8, 500, 20, 500, 112, 600, 112, 622, 165, 700, -8, 700], right), H, 0, 1.5), stone, 1.4]);
    if (!entry && !pass) {
      p.push([slab(flip([-8, 512, 14, 512, 100, 606, 100, 626, 148, 696, -8, 696], right), 5, H, 1.2), stone2, 1.1]);
      p.push([slab(flip([-8, 560, 24, 560, 70, 612, 70, 640, 104, 690, -8, 690], right), 4, H + 5, 1.2), stone, 1.1]);
      // Glyphe en relief sur le grand coin de pierre.
      const gx = right ? 352 : 48;
      p.push([cyl(19, 20, 5, gx - (right ? -14 : 14), H + 11, 640, 24), pal.turquoise, 1.2], [cyl(11, 12, 5, gx - (right ? -14 : 14), H + 14, 640, 20), GOLD, 1], [ball(5, gx - (right ? -14 : 14), H + 17, 640, 1, 0.6, 1), pal.red, 0.8]);
    }
    if (!entry) {
      // Lance-pierre : bloc triangulaire.
      p.push([slab(flip([62, 414, 95, 517, 62, 490], right), 17, 0, 1), '#ffb52e', 1.3]);
    }
    // Colonne-torche.
    const tx = right ? 396 : 4;
    p.push([cyl(9, 11, 36, tx, 18, 284, 10), stone2], [cyl(13, 9, 8, tx, 38, 284, 12), GOLD, 1.2]);
  }
  // Plafond.
  const xl = exit === 'left' ? 60 : 70;
  const xr = exit === 'right' ? 340 : 330;
  const hole = rt.statics.some((s) => s.room === room.index && s.role === 'dropGate') || exit === 'center';
  const spans = hole ? [[xl, 160], [240, xr]] : [[xl, xr]];
  for (const [a, b] of spans as [number, number][]) {
    const n = Math.max(1, Math.round((b - a) / 48));
    for (let i = 0; i < n; i++) p.push([slab([a + ((b - a) * i) / n, 1, a + ((b - a) * (i + 1)) / n, 1, a + ((b - a) * (i + 1)) / n, 20, a + ((b - a) * i) / n, 20], H + (i % 2) * 3, 0, 1.2), i % 2 ? stone : stone2, 1.1]);
  }
  // Lisse turquoise le long de tout ce qui fait rebondir le boulet.
  for (const s of rt.statics) {
    if (s.room !== room.index) continue;
    const ay = s.ay - room.originY;
    const by = s.by - room.originY;
    if (s.role === 'dropGate') p.push([bar(s.ax, ay, s.bx, by, 5, 4), GOLD, 1]);
    else if (s.role === 'element') p.push(...wallParts(s.ax, ay, s.bx, by, stone, pal.red));
    else p.push([bar(s.ax, ay, s.bx, by, 7, 24, 0, 4), '#19bfae', 1.1]);
  }

  // Végétation et ruines.
  const v: Part[] = [];
  const rand = rng(room.index * 101 + 17);
  const L = O.leaves;
  for (const s of [-1, 1]) {
    const X = (d: number): number => (s < 0 ? -d : 400 + d);
    for (let i = 0; i < 13; i++) {
      const z = i * 54 + rand() * 24;
      const r = 13 + rand() * 9;
      const x = X(22 + rand() * 16);
      v.push([ball(r, x, 2, z, 1.2, 0.9, 1), L[i % 3]!, 1.6], [ball(r * 0.7, x + s * r, 4, z + r * 0.6, 1, 1, 1), L[(i + 1) % 3]!, 1.4]);
      if (rand() < 0.35) for (let k = 0; k < 3; k++) v.push([ball(3.4, x + (rand() - 0.5) * r, r * 0.85 + 2, z + (rand() - 0.5) * r), ['#ff5a8a', '#ffd23a', '#ffffff'][k]!, 0.8]);
    }
    for (let i = 0; i < 11; i++) {
      const z = i * 64 + rand() * 40;
      const x = X(75 + rand() * 330);
      const h = 34 + rand() * 40;
      const r = 24 + rand() * 18;
      const kind = rand();
      if (kind < 0.5) {
        v.push([cyl(5, 8, h, x, h / 2 - 14, z, 8), '#8a5228'], [ball(r, x, h, z, 1, 0.85, 1), L[0]!, 2], [ball(r * 0.7, x + r * 0.6, h + 8, z + 6), L[1]!, 1.8], [ball(r * 0.62, x - r * 0.6, h + 5, z + 8), L[2]!, 1.8]);
      } else if (kind < 0.82) {
        // Palmier.
        v.push([cyl(4, 7, h * 1.5, x, h * 0.75 - 14, z, 8), '#a8703a']);
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          v.push([ball(r * 0.62, 0, 0, 0, 1.5, 0.22, 0.5).translate(r * 0.8, 0, 0).rotateZ(-0.35).rotateY(a).translate(x, h * 1.5 - 12, z), L[k % 2]!, 1.5]);
        }
      } else {
        // Ruine à degrés.
        for (let k = 0; k < 4; k++) v.push([box(76 - k * 18, 16, 76 - k * 18, x, -6 + k * 16, z), k % 2 ? stone : stone2, 1.8]);
        v.push([box(16, 14, 16, x, 56, z), pal.red, 1.5]);
      }
    }
  }
  if (room.index === 0) {
    // Socle de la table, face au joueur : frise à degrés, masque et végétation.
    p.push([box(430, 60, 26, 200, -12, 713), stone2, 2], [box(436, 8, 30, 200, 20, 714), '#19bfae', 1.4]);
    for (let i = 0; i < 13; i++) p.push([box(17, 17, 6, 8 + i * 32, 0, 727, 0).rotateZ(0), i % 2 ? pal.red : GOLD, 1.1]);
    for (const x of [-24, 424]) p.push([box(40, 84, 40, x, 0, 714), stone, 2], [box(48, 10, 48, x, 46, 714), GOLD, 1.5], [ball(13, x, 60, 714), pal.red, 1.5]);
    for (let i = 0; i < 26; i++) {
      const x = -130 + i * 26 + rand() * 14;
      const r = 20 + rand() * 13;
      const z = 772 + rand() * 60;
      v.push([ball(r, x, -12, z, 1.2, 0.95, 1), L[i % 3]!, 1.8]);
      if (i % 3 === 0) for (let k = 0; k < 3; k++) v.push([ball(4, x + (k - 1) * 9, r * 0.7 - 8, z + r * 0.5), ['#ff5a8a', '#ffd23a', '#ffffff'][(i + k) % 3]!, 0.9]);
    }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(3600, 900).rotateX(-Math.PI / 2).translate(200, -14, 1150), toon({ color: O.ground, vertexColors: false }));
    out.add(front);
  }
  if (room.index === rt.rooms.length - 1) {
    // Grande pyramide au bout du niveau.
    for (let k = 0; k < 6; k++) v.push([box(380 - k * 56, 34, 300 - k * 46, 200, 3 + k * 34, -230), k % 2 ? stone : stone2, 2.2]);
    v.push([box(70, 40, 50, 200, 226, -230), pal.red, 2], [cone(34, 30, 200, 260, -230, 4), GOLD, 2]);
  }
  out.add(bake(p), bake(v));
  out.position.z = room.originY;
  return out;
}
