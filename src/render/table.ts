/**
 * Plateau peint de l'ère aztèque (refonte) : une vraie table de flipper,
 * calme sous la bille. Dalle de pierre teintée par l'ambiance, calendrier
 * solaire gravé, frise en escalier, inserts lumineux sous les cibles et
 * flèches qui montrent la sortie. Tout est statique (mis en cache).
 */
import { ROOM_H, ROOM_W } from '../data/geometry';
import type { LevelRuntime, RuntimeRoom } from '../game/level-runtime';
import { Bumper, Cage, Portal, Target } from '../game/entities';
import type { Palette } from './ambience';
import { mix } from './decor';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Haut du tablier (sous les cibles, au-dessus des lance-pierres). */
const APRON_Y = 470;

export function paintAztecTable(g: G, room: RuntimeRoom, rt: LevelRuntime, pal: Palette): void {
  const base = mix(pal.floorDark, '#10160f', 0.55);
  const lift = mix(pal.floorLight, base, 0.55);

  // 1. Dalle : un dégradé doux, plus clair au centre du jeu.
  g.fillStyle = base;
  g.fillRect(0, 0, ROOM_W, ROOM_H);
  const glow = g.createRadialGradient(200, 250, 30, 200, 280, 380);
  glow.addColorStop(0, lift);
  glow.addColorStop(1, base);
  g.fillStyle = glow;
  g.fillRect(0, 0, ROOM_W, ROOM_H);

  // 2. Grandes dalles de pierre, joints à peine visibles.
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 1.5;
  for (let y = 60; y < ROOM_H; y += 80) {
    g.beginPath();
    g.moveTo(20, y);
    g.lineTo(380, y);
    g.stroke();
    const off = (y / 80) % 2 ? 0 : 60;
    for (let x = 20 + off; x < 380; x += 120) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, Math.min(y + 80, ROOM_H));
      g.stroke();
    }
  }

  // 3. Calendrier solaire gravé au centre.
  sunStone(g, 200, 250, 150, pal);

  // 4. Frise en escalier le long des murs.
  g.save();
  g.strokeStyle = withAlpha(pal.gold, 0.16);
  g.lineWidth = 2;
  for (const x of [34, 366]) fret(g, x, 50, APRON_Y - 20, x < 200 ? 1 : -1);
  g.restore();

  // 5. Tablier : bande sombre où vivent les plaques, filet doré.
  const apron = g.createLinearGradient(0, APRON_Y, 0, 620);
  apron.addColorStop(0, 'rgba(0,0,0,0)');
  apron.addColorStop(0.25, 'rgba(0,0,0,0.28)');
  apron.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = apron;
  g.fillRect(20, APRON_Y, 360, ROOM_H - APRON_Y);
  g.strokeStyle = withAlpha(pal.gold, 0.35);
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(70, APRON_Y + 4);
  g.lineTo(330, APRON_Y + 4);
  g.stroke();

  // 6. Flèches lumineuses vers la sortie du plafond.
  const exit = room.def.exit?.side;
  if (exit) {
    const x = exit === 'left' ? 52 : 348;
    for (let k = 0; k < 3; k++) chevron(g, x, 170 - k * 34, 11, withAlpha(pal.gold, 0.25 + k * 0.12));
  }

  // 7. Inserts sous les éléments de la salle.
  const oy = room.originY;
  for (const e of rt.entities) {
    if (e.room !== room.index) continue;
    const y = e.y - oy;
    if (e instanceof Target) insert(g, e.x, y, 25, pal.turquoise);
    else if (e instanceof Cage) insert(g, e.x, y, 32, pal.gold);
    else if (e instanceof Portal) insert(g, e.x, y, 34, pal.gold);
    else if (e instanceof Bumper) {
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.arc(e.x + 2, y + 5, e.r + 7, 0, TAU);
      g.fill();
    }
  }
}

function withAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Disque gravé : anneaux, graduations, rayons et frise en escalier. */
function sunStone(g: G, cx: number, cy: number, r: number, pal: Palette): void {
  g.save();
  g.strokeStyle = withAlpha(pal.gold, 0.13);
  g.fillStyle = withAlpha(pal.gold, 0.05);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  for (const k of [1, 0.82, 0.56, 0.3]) {
    g.beginPath();
    g.arc(cx, cy, r * k, 0, TAU);
    g.stroke();
  }
  // Graduations entre les deux anneaux extérieurs.
  g.lineWidth = 1.5;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84);
    g.lineTo(cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98);
    g.stroke();
  }
  // Rayons en pointe entre l'anneau du milieu et le cœur.
  g.fillStyle = withAlpha(pal.gold, 0.08);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const w = 0.16;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    g.lineTo(cx + Math.cos(a - w) * r * 0.32, cy + Math.sin(a - w) * r * 0.32);
    g.lineTo(cx + Math.cos(a + w) * r * 0.32, cy + Math.sin(a + w) * r * 0.32);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** Frise en escalier verticale (dir : côté vers lequel pointent les marches). */
function fret(g: G, x: number, y0: number, y1: number, dir: number): void {
  const s = 7;
  g.beginPath();
  g.moveTo(x, y0);
  for (let y = y0; y < y1; y += s * 4) {
    g.lineTo(x, y + s);
    g.lineTo(x + dir * s, y + s);
    g.lineTo(x + dir * s, y + s * 2);
    g.lineTo(x + dir * s * 2, y + s * 2);
    g.lineTo(x + dir * s * 2, y + s * 3);
    g.lineTo(x, y + s * 3);
    g.lineTo(x, y + s * 4);
  }
  g.stroke();
}

function chevron(g: G, x: number, y: number, s: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - s);
  g.lineTo(x + s, y + s * 0.4);
  g.lineTo(x + s * 0.55, y + s * 0.4);
  g.lineTo(x, y - s * 0.25);
  g.lineTo(x - s * 0.55, y + s * 0.4);
  g.lineTo(x - s, y + s * 0.4);
  g.closePath();
  g.fill();
}

/** Insert de plateau : une lentille enchâssée qui éclaire l'élément posé dessus. */
function insert(g: G, x: number, y: number, r: number, color: string): void {
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.arc(x, y, r + 3, 0, TAU);
  g.fill();
  const lens = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
  lens.addColorStop(0, withAlpha(color, 0.55));
  lens.addColorStop(1, withAlpha(color, 0.12));
  g.fillStyle = lens;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(255,240,200,0.25)';
  g.lineWidth = 1.5;
  g.stroke();
}
