/**
 * Plateau peint (refonte) : une vraie table de flipper, calme sous la bille.
 * Dalle teintée par l'ambiance, motif central gravé et frise propres à l'ère
 * (calendrier solaire, disque ailé, blason, engrenage, orbites), inserts
 * lumineux sous les cibles et flèches vers la sortie. Statique (mis en cache).
 */
import { ROOM_H, ROOM_W } from '../data/geometry';
import type { LevelRuntime, RuntimeRoom } from '../game/level-runtime';
import { Bumper, Cage, Mirror, Portal, Target } from '../game/entities';
import type { Palette } from './ambience';
import { mix } from './decor';
import type { Kind } from './decor';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Haut du tablier (sous les cibles, au-dessus des lance-pierres). */
const APRON_Y = 470;

/** Couleur des inserts et de la gravure, par ère. */
const INK: Record<Kind, { insert: string; engrave: string; dark: string }> = {
  aztec: { insert: '#2fb5a3', engrave: '#ffd45c', dark: '#10160f' },
  egypt: { insert: '#3fb6c9', engrave: '#ffe08a', dark: '#1a1208' },
  medieval: { insert: '#e05a4a', engrave: '#d8dce4', dark: '#0e1016' },
  steam: { insert: '#ffb04a', engrave: '#f0b070', dark: '#140d08' },
  future: { insert: '#5fe8ff', engrave: '#8af0ff', dark: '#05070e' },
};

export function paintTable(g: G, room: RuntimeRoom, rt: LevelRuntime, pal: Palette, kind: Kind): void {
  const ink = INK[kind];
  pal = { ...pal, gold: ink.engrave, turquoise: ink.insert };
  const base = mix(pal.floorDark, ink.dark, kind === 'future' ? 0.75 : 0.55);
  const lift = mix(pal.floorLight, base, 0.55);

  // 1. Dalle : un dégradé doux, plus clair au centre du jeu.
  g.fillStyle = base;
  g.fillRect(0, 0, ROOM_W, ROOM_H);
  const glow = g.createRadialGradient(200, 250, 30, 200, 280, 380);
  glow.addColorStop(0, lift);
  glow.addColorStop(1, base);
  g.fillStyle = glow;
  g.fillRect(0, 0, ROOM_W, ROOM_H);

  // 2. Dalles (pierre, plaques de métal ou panneaux), joints à peine visibles.
  slabs(g, kind, pal);

  // 3. Motif gravé au centre.
  const motif = { aztec: sunStone, egypt: wingedSun, medieval: blazon, steam: gearPlate, future: orbits }[kind];
  motif(g, 200, 250, 150, pal);

  // 4. Frise le long des murs.
  g.save();
  g.strokeStyle = withAlpha(pal.gold, 0.16);
  g.fillStyle = withAlpha(pal.gold, 0.16);
  g.lineWidth = 2;
  for (const x of [34, 366]) frieze(g, kind, x, 50, APRON_Y - 20, x < 200 ? 1 : -1);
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
    else if (e instanceof Mirror) insert(g, e.x, y, 30, pal.turquoise);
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


/** Joints du plateau : grandes dalles, plaques rivetées ou panneaux. */
function slabs(g: G, kind: Kind, pal: Palette): void {
  const w = kind === 'medieval' ? 60 : kind === 'steam' ? 90 : kind === 'future' ? 60 : 120;
  const h = kind === 'medieval' ? 50 : kind === 'steam' ? 70 : kind === 'future' ? 60 : 80;
  g.strokeStyle = kind === 'future' ? 'rgba(95,232,255,0.07)' : 'rgba(0,0,0,0.18)';
  g.lineWidth = 1.5;
  for (let y = 60, row = 0; y < ROOM_H; y += h, row++) {
    g.beginPath();
    g.moveTo(20, y);
    g.lineTo(380, y);
    g.stroke();
    const off = kind === 'future' || kind === 'steam' ? 0 : row % 2 ? 0 : w / 2;
    for (let x = 20 + off; x < 380; x += w) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, Math.min(y + h, ROOM_H));
      g.stroke();
      if (kind === 'steam') {
        g.fillStyle = withAlpha(pal.gold, 0.18);
        for (const [rx, ry] of [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]] as const) {
          g.beginPath();
          g.arc(rx, ry, 1.8, 0, TAU);
          g.fill();
        }
      }
    }
  }
}

/** Disque solaire ailé (Égypte). */
function wingedSun(g: G, cx: number, cy: number, r: number, pal: Palette): void {
  g.save();
  g.strokeStyle = withAlpha(pal.gold, 0.14);
  g.fillStyle = withAlpha(pal.gold, 0.06);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, r * 0.34, 0, TAU);
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, r * 0.22, 0, TAU);
  g.stroke();
  // Ailes : plumes en éventail de part et d'autre.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const y = cy - r * 0.1 + k * 12;
      const len = r * (1 - k * 0.12);
      g.beginPath();
      g.moveTo(cx + side * r * 0.36, y);
      g.quadraticCurveTo(cx + side * len * 0.7, y - 18 + k * 2, cx + side * len, y - 6);
      g.stroke();
    }
  }
  // Rayons vers le bas.
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI / 2 + i * 0.22;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.4, cy + Math.sin(a) * r * 0.4);
    g.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
    g.stroke();
  }
  g.restore();
}

/** Blason écartelé et rose des vents (médiéval). */
function blazon(g: G, cx: number, cy: number, r: number, pal: Palette): void {
  g.save();
  g.strokeStyle = withAlpha(pal.gold, 0.13);
  g.lineWidth = 2;
  // Rose des vents.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const len = i % 2 ? r * 0.7 : r;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    g.stroke();
  }
  g.beginPath();
  g.arc(cx, cy, r * 0.9, 0, TAU);
  g.stroke();
  // Écu.
  const w = r * 0.42;
  g.fillStyle = withAlpha(pal.gold, 0.07);
  g.beginPath();
  g.moveTo(cx - w, cy - w * 1.1);
  g.lineTo(cx + w, cy - w * 1.1);
  g.lineTo(cx + w, cy);
  g.quadraticCurveTo(cx + w, cy + w * 1.1, cx, cy + w * 1.5);
  g.quadraticCurveTo(cx - w, cy + w * 1.1, cx - w, cy);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(cx, cy - w * 1.1);
  g.lineTo(cx, cy + w * 1.5);
  g.moveTo(cx - w, cy - w * 0.2);
  g.lineTo(cx + w, cy - w * 0.2);
  g.stroke();
  g.restore();
}

/** Grand engrenage gravé (vapeur). */
function gearPlate(g: G, cx: number, cy: number, r: number, pal: Palette): void {
  g.save();
  g.strokeStyle = withAlpha(pal.gold, 0.14);
  g.fillStyle = withAlpha(pal.gold, 0.05);
  g.lineWidth = 2;
  const teeth = 18;
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * TAU;
    const a1 = ((i + 1) / (teeth * 2)) * TAU;
    const rr = i % 2 ? r * 0.86 : r;
    g.lineTo(cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr);
    g.lineTo(cx + Math.cos(a1) * rr, cy + Math.sin(a1) * rr);
  }
  g.closePath();
  g.fill();
  g.stroke();
  for (const k of [0.62, 0.22]) {
    g.beginPath();
    g.arc(cx, cy, r * k, 0, TAU);
    g.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22);
    g.lineTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
    g.stroke();
  }
  g.restore();
}

/** Orbites et satellites (futur). */
function orbits(g: G, cx: number, cy: number, r: number, pal: Palette): void {
  g.save();
  g.strokeStyle = withAlpha(pal.gold, 0.12);
  g.fillStyle = withAlpha(pal.gold, 0.25);
  g.lineWidth = 1.5;
  for (const [k, tilt] of [[1, 0.35], [0.75, -0.5], [0.5, 1.2]] as const) {
    g.beginPath();
    g.ellipse(cx, cy, r * k, r * k * 0.45, tilt, 0, TAU);
    g.stroke();
    const a = tilt * 2.3;
    const x = r * k * Math.cos(a);
    const y = r * k * 0.45 * Math.sin(a);
    g.beginPath();
    g.arc(cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt), 4, 0, TAU);
    g.fill();
  }
  g.beginPath();
  g.arc(cx, cy, r * 0.12, 0, TAU);
  g.stroke();
  g.restore();
}

/** Frise verticale propre à l'ère. */
function frieze(g: G, kind: Kind, x: number, y0: number, y1: number, dir: number): void {
  if (kind === 'aztec') return fret(g, x, y0, y1, dir);
  if (kind === 'egypt') {
    // Zigzag du Nil.
    g.beginPath();
    g.moveTo(x, y0);
    for (let y = y0, k = 0; y < y1; y += 10, k++) g.lineTo(x + (k % 2 ? dir * 8 : 0), y + 10);
    g.stroke();
    return;
  }
  if (kind === 'medieval') {
    // Créneaux.
    g.beginPath();
    g.moveTo(x, y0);
    for (let y = y0; y < y1; y += 24) {
      g.lineTo(x, y + 12);
      g.lineTo(x + dir * 8, y + 12);
      g.lineTo(x + dir * 8, y + 24);
      g.lineTo(x, y + 24);
    }
    g.stroke();
    return;
  }
  if (kind === 'steam') {
    // Rivets.
    for (let y = y0; y < y1; y += 18) {
      g.beginPath();
      g.arc(x + dir * 3, y, 2.5, 0, TAU);
      g.fill();
    }
    return;
  }
  // Futur : tirets lumineux.
  g.setLineDash([14, 10]);
  g.beginPath();
  g.moveTo(x + dir * 2, y0);
  g.lineTo(x + dir * 2, y1);
  g.stroke();
  g.setLineDash([]);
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
