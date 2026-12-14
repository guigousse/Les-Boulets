/**
 * Peinture du décor d'une sous-zone (mise en cache) : le tableau de fond du
 * lieu (voir backdrops.ts), son voile, la fosse, la matière hors-jeu et les
 * murs propres à l'ère, les plaques d'indice. Et le paysage en parallaxe qui
 * borde le plateau.
 */
import { CEILING_Y, HOLE_X0, HOLE_X1, ROOM_H, ROOM_W } from '../data/geometry';
import type { HintIcon } from '../data/types';
import type { LevelRuntime, RuntimeRoom } from '../game/level-runtime';
import { FONT } from './ambience';
import type { Palette } from './ambience';
import { modernHintIcon } from './modern';
import { paintBackdrop } from './backdrops';
import { paintTable } from './table';

const TAU = Math.PI * 2;

export function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

type G = CanvasRenderingContext2D;
type Pt = [number, number];

function poly(g: G, pts: Pt[]): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

/** Zones hors-jeu sous les pentes (gauche puis droite), en coordonnées locales. */
export function offfield(room: RuntimeRoom): Pt[][] {
  const left = (lane: boolean): Pt[] =>
    lane
      ? [[60, 525], [112, 600], [112, 622], [HOLE_X0 + 5, ROOM_H], [60, ROOM_H]]
      : [[20, 500], [112, 600], [112, 622], [HOLE_X0 + 5, ROOM_H], [20, ROOM_H]];
  const mirror = (p: Pt[]): Pt[] => p.map(([x, y]) => [ROOM_W - x, y] as Pt);
  return [left(laneSide(room) === 'left'), mirror(left(laneSide(room) === 'right'))];
}

/** Côté où un couloir d'entrée creuse la pente : celui de la section, ou celui d'un passage encore ouvert. */
export function laneSide(room: RuntimeRoom): 'left' | 'right' | undefined {
  if (room.entry) return room.entry;
  const p = room.passage;
  return p && !p.sealed && p.side !== 'center' ? p.side : undefined;
}

export function paintRoom(g: G, room: RuntimeRoom, rt: LevelRuntime, pal: Palette): void {
  const rand = rng(room.index * 7919 + rt.def.id.length * 31 + 17);

  const kind = (['aztec', 'egypt', 'medieval', 'steam', 'future'].includes(rt.def.id.split('-')[0]!) ? rt.def.id.split('-')[0] : 'aztec') as Kind;
  // Refonte : toutes les ères ont un vrai plateau peint, sans voile.
  const table = true;
  if (table) paintTable(g, room, rt, pal, kind);
  else paintScene(g, room, rt, pal);

  // 4. Fosse de vidange (salle de base) ou trou vers la sous-zone du dessous.
  const pit = g.createLinearGradient(0, 610, 0, ROOM_H);
  pit.addColorStop(0, 'rgba(0,0,0,0)');
  pit.addColorStop(1, room.isBase ? 'rgba(10,0,0,0.9)' : 'rgba(0,20,25,0.6)');
  g.fillStyle = pit;
  poly(g, [[112, 610], [288, 610], [HOLE_X1 - 5, ROOM_H], [HOLE_X0 + 5, ROOM_H]]);
  g.fill();
  if (!room.isBase) {
    g.strokeStyle = 'rgba(160,255,240,0.35)';
    g.lineWidth = 3;
    for (let k = 0; k < 2; k++) {
      const y = 660 + k * 16;
      g.beginPath();
      g.moveTo(190, y);
      g.lineTo(200, y + 8);
      g.lineTo(210, y);
      g.stroke();
    }
  }

  // 5. Voile : le décor recule (désaturé, assombri, refroidi), pour que les
  // éléments de jeu, peints en pleine couleur et cernés, ressortent.
  if (!table) veil(g);

  // 7. Maçonnerie hors-jeu (sous les pentes, derrière les murs).
  const exit = room.def.exit?.side;
  masonry(g, pal, rand, kind, (gg) => {
    for (const p of offfield(room)) {
      poly(gg, p);
      gg.fill();
    }
    gg.fillRect(0, 0, 20, ROOM_H);
    gg.fillRect(ROOM_W - 20, 0, 20, ROOM_H);
    if (exit === 'center') {
      gg.fillRect(0, 0, HOLE_X0, CEILING_Y);
      gg.fillRect(HOLE_X1, 0, ROOM_W - HOLE_X1, CEILING_Y);
    } else gg.fillRect(exit === 'left' ? 60 : 0, 0, ROOM_W - (exit ? 60 : 0), CEILING_Y);
  });
  wallsAndHints(g, room, rt, pal, kind, table);
}

/** Ancien décor : tableau du lieu, légèrement flou (profondeur de champ). */
function paintScene(g: G, room: RuntimeRoom, rt: LevelRuntime, pal: Palette): void {
  const amb = rt.sections[room.sectionIndex]?.def.ambience ?? 'jungle';
  const k = g.getTransform().a || 1;
  const tmp = document.createElement('canvas');
  tmp.width = Math.ceil(ROOM_W * k);
  tmp.height = Math.ceil(ROOM_H * k);
  const t = tmp.getContext('2d')!;
  t.scale(k, k);
  paintBackdrop(t, amb, room, rt.def.id, pal);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.filter = `blur(${(1.1 * k).toFixed(2)}px)`;
  g.drawImage(tmp, 0, 0);
  g.filter = 'none';
  g.restore();

}

/** Voile : le décor recule, pour que les éléments de jeu ressortent ; puis vignettage. */
function veil(g: G): void {
  g.save();
  g.globalCompositeOperation = 'saturation';
  g.fillStyle = 'rgba(128,128,128,0.4)';
  g.fillRect(0, 0, ROOM_W, ROOM_H);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = 'rgba(58,56,74,0.62)';
  g.fillRect(0, 0, ROOM_W, ROOM_H);
  g.restore();

  // 6. Vignettage.
  const vig = g.createRadialGradient(200, 300, 120, 200, 330, 470);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = vig;
  g.fillRect(0, 0, ROOM_W, ROOM_H);

}

/** Murs du plateau, supports de torche et plaques d'indice. */
function wallsAndHints(g: G, room: RuntimeRoom, rt: LevelRuntime, pal: Palette, kind: Kind, table: boolean): void {
  // 9. Murs en blocs de pierre.
  for (const s of rt.statics) {
    if (s.room !== room.index) continue;
    // Parois du couloir d'un passage refermé : enfouies sous la pente.
    if (s.role === 'lane' && room.passage?.sealed) continue;
    const ay = s.ay - room.originY;
    const by = s.by - room.originY;
    if (s.role === 'dropGate') {
      g.strokeStyle = 'rgba(160,255,240,0.5)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(s.ax, ay);
      g.lineTo(s.bx, by);
      g.stroke();
      g.setLineDash([]);
      continue;
    }
    stoneWall(g, s.ax, ay, s.bx, by, pal, s.role === 'element', kind);
  }

  // 10. Torches murales (supports ; la flamme est animée).
  if (!table) for (const x of [20, 380]) {
    g.fillStyle = '#3a2614';
    g.fillRect(x - 5, 292, 10, 18);
    g.fillStyle = pal.gold;
    g.fillRect(x - 8, 288, 16, 5);
  }

  // 11. Plaques d'indice.
  for (const h of rt.hints) if (h.room === room.index) hintPlaque(g, h.x, h.y - room.originY, h.text, h.icon, pal);
}

export type Kind = 'aztec' | 'egypt' | 'medieval' | 'steam' | 'future';

/** Matière des zones hors-jeu, propre à chaque ère. */
function masonry(g: G, pal: Palette, rand: () => number, kind: Kind, clipShape: (g: G) => void): void {
  g.save();
  // Masque des zones hors-jeu dans un canvas temporaire, puis matière par-dessus.
  const tmp = document.createElement('canvas');
  const k = g.getTransform().a || 1;
  tmp.width = Math.ceil(ROOM_W * k);
  tmp.height = Math.ceil(ROOM_H * k);
  const t = tmp.getContext('2d')!;
  t.scale(k, k);
  t.fillStyle = '#000';
  clipShape(t);
  // source-atop : on ne peint que sur le masque, sans effacer le reste.
  t.globalCompositeOperation = 'source-atop';
  const base = kind === 'steam' ? '#2a2018' : kind === 'future' ? '#0c1020' : pal.grout;
  t.fillStyle = base;
  t.fillRect(0, 0, ROOM_W, ROOM_H);
  if (kind === 'steam' || kind === 'future') {
    // Plaques de métal (rivetées, ou panneaux à joints lumineux).
    const pw = kind === 'steam' ? 56 : 48;
    const ph = kind === 'steam' ? 40 : 64;
    for (let y = 0; y < ROOM_H; y += ph) {
      for (let x = 0; x < ROOM_W; x += pw) {
        const gr = t.createLinearGradient(x, y, x + pw, y + ph);
        gr.addColorStop(0, kind === 'steam' ? '#5a4636' : '#1e2638');
        gr.addColorStop(1, kind === 'steam' ? '#2e221a' : '#10141f');
        t.fillStyle = gr;
        t.fillRect(x + 1.5, y + 1.5, pw - 3, ph - 3);
        if (kind === 'steam') {
          t.fillStyle = '#c88a3a';
          for (const [rx, ry] of [[x + 6, y + 6], [x + pw - 6, y + 6], [x + 6, y + ph - 6], [x + pw - 6, y + ph - 6]] as const) {
            t.beginPath();
            t.arc(rx, ry, 1.8, 0, TAU);
            t.fill();
          }
        } else if (rand() < 0.35) {
          t.fillStyle = rand() < 0.5 ? 'rgba(95,232,255,0.55)' : 'rgba(255,77,216,0.5)';
          t.fillRect(x + 6, y + ph / 2, pw - 12, 2);
        }
      }
    }
  } else {
    const bw = kind === 'egypt' ? 44 : kind === 'aztec' ? 36 : 28;
    const bh = kind === 'egypt' ? 24 : kind === 'aztec' ? 26 : 22;
    for (let y = 0, row = 0; y < ROOM_H; y += bh, row++) {
      for (let x = row % 2 ? -bw / 2 : 0; x < ROOM_W; x += bw) {
        const v = 0.35 + rand() * 0.25;
        t.fillStyle = mix(pal.wallDark, '#000000', 1 - v);
        t.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
        t.fillStyle = 'rgba(255,240,210,0.1)';
        t.fillRect(x + 1.5, y + 1.5, bw - 3, 2);
        if (kind === 'aztec' && rand() < 0.15) {
          t.fillStyle = 'rgba(80,140,60,0.5)';
          t.fillRect(x + 2, y + bh - 6, bw * 0.6, 4);
        }
      }
    }
  }
  t.fillStyle = 'rgba(0,0,0,0.25)';
  t.fillRect(0, 0, ROOM_W, ROOM_H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(tmp, 0, 0);
  g.restore();
}

/** Teintes des murs du plateau : corps, reflet, et reflet des murs d'éléments. */
const WALL: Record<Kind, { body: string; edge: string; light: string; joint: number }> = {
  aztec: { body: '#2a7a64', edge: '#0a1812', light: '#e8c46a', joint: 46 },
  egypt: { body: '#a87a40', edge: '#2a1808', light: '#f0d090', joint: 26 },
  medieval: { body: '#5e626a', edge: '#14161a', light: '#b8bcc4', joint: 20 },
  steam: { body: '#7a4a20', edge: '#1a0e06', light: '#f0b070', joint: 54 },
  future: { body: '#2a3348', edge: '#05070e', light: '#c8d8f0', joint: 0 },
};

export function stoneWall(g: G, ax: number, ay: number, bx: number, by: number, pal: Palette, element: boolean, kind: Kind): void {
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 0.5) return;
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  const w = WALL[kind];
  const lift = ny < 0 ? -1 : 1;
  const line = (off: number) => {
    g.beginPath();
    g.moveTo(ax + nx * lift * off, ay + ny * lift * off);
    g.lineTo(bx + nx * lift * off, by + ny * lift * off);
  };
  g.lineCap = 'round';
  // Ombre portée, contour sombre, corps, puis reflet : un rail net et lisible.
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 16;
  g.save();
  g.translate(2, 4);
  line(0);
  g.stroke();
  g.restore();
  g.strokeStyle = w.edge;
  g.lineWidth = 15;
  line(0);
  g.stroke();
  g.strokeStyle = w.body;
  g.lineWidth = 11;
  g.stroke();
  g.strokeStyle = element ? pal.gold : w.light;
  g.lineWidth = 4;
  line(-2.2);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = 1.2;
  line(-3.2);
  g.stroke();
  if (kind === 'future') {
    // Liseré néon côté plateau.
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = element ? 'rgba(255,77,216,0.8)' : 'rgba(95,232,255,0.7)';
    g.lineWidth = 1.5;
    line(3.5);
    g.stroke();
    g.restore();
    return;
  }
  // Joints des blocs (pierre) ou colliers rivetés (tuyau de cuivre).
  for (let d = w.joint * 0.8; d < len - 6; d += w.joint) {
    const px = ax + ((bx - ax) * d) / len;
    const py = ay + ((by - ay) * d) / len;
    g.beginPath();
    if (kind === 'steam') {
      g.strokeStyle = '#2a1608';
      g.lineWidth = 5;
      g.moveTo(px + nx * 7.5, py + ny * 7.5);
      g.lineTo(px - nx * 7.5, py - ny * 7.5);
      g.stroke();
      g.strokeStyle = '#e0a050';
      g.lineWidth = 2;
      g.stroke();
    } else {
      g.strokeStyle = 'rgba(20,10,4,0.6)';
      g.lineWidth = 1.5;
      g.moveTo(px + nx * 5, py + ny * 5);
      g.lineTo(px - nx * 5, py - ny * 5);
      g.stroke();
    }
  }
}

export function leaf(g: G, x: number, y: number, size: number, rot: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-size, 0);
  g.quadraticCurveTo(0, -size * 0.6, size, 0);
  g.quadraticCurveTo(0, size * 0.6, -size, 0);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(-size * 0.8, 0);
  g.lineTo(size * 0.8, 0);
  g.stroke();
  g.restore();
}

function hintPlaque(g: G, x: number, y: number, text: string, icon: HintIcon, pal: Palette): void {
  g.save();
  g.font = `17px ${FONT}`;
  const tw = g.measureText(text).width;
  const w = tw + 52;
  const h = 34;
  const x0 = x - w / 2;
  const y0 = y - h / 2;
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.roundRect(x0 + 2, y0 + 4, w, h, 8);
  g.fill();
  const grad = g.createLinearGradient(0, y0, 0, y0 + h);
  grad.addColorStop(0, pal.wallLight);
  grad.addColorStop(1, pal.wallDark);
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(x0, y0, w, h, 8);
  g.fill();
  g.strokeStyle = pal.gold;
  g.lineWidth = 2;
  g.stroke();
  drawHintIcon(g, x0 + 20, y, icon, pal);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#2a1608';
  g.fillText(text, x0 + 38, y + 1.5);
  g.fillStyle = '#fff3d0';
  g.fillText(text, x0 + 38, y);
  g.restore();
}

function drawHintIcon(g: G, x: number, y: number, icon: HintIcon, pal: Palette): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = pal.red;
  g.beginPath();
  g.arc(0, 0, 12, 0, TAU);
  g.fill();
  g.strokeStyle = '#fff3d0';
  g.fillStyle = '#fff3d0';
  g.lineWidth = 2.5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  if (modernHintIcon(g, icon)) {
    g.restore();
    return;
  }
  switch (icon) {
    case 'ramp':
      // Rampe : une arche qui monte puis redescend, flèche au bout.
      g.moveTo(-7, 6);
      g.quadraticCurveTo(-6, -8, 3, -5);
      g.quadraticCurveTo(7, -3, 7, 4);
      g.moveTo(4, 1);
      g.lineTo(7, 5);
      g.lineTo(10, 1);
      g.stroke();
      break;
    case 'secret':
      // Serrure.
      g.arc(0, -2.5, 3.2, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(-1.6, -1);
      g.lineTo(-3, 7);
      g.lineTo(3, 7);
      g.lineTo(1.6, -1);
      g.closePath();
      g.fill();
      break;
    case 'up':
    case 'climb':
      g.moveTo(-5, 3);
      g.lineTo(0, -4);
      g.lineTo(5, 3);
      if (icon === 'climb') {
        g.moveTo(-5, 8);
        g.lineTo(0, 1);
        g.lineTo(5, 8);
      }
      g.stroke();
      break;
    case 'target':
      g.arc(0, 0, 6, 0, TAU);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 2, 0, TAU);
      g.fill();
      break;
    case 'timer':
      g.arc(0, 1, 6.5, 0, TAU);
      g.moveTo(0, 1);
      g.lineTo(0, -3);
      g.moveTo(0, 1);
      g.lineTo(3, 3);
      g.stroke();
      break;
    case 'cage':
      for (const dx of [-4, 0, 4]) {
        g.moveTo(dx, -6);
        g.lineTo(dx, 6);
      }
      g.stroke();
      break;
    case 'water':
      for (const dy of [-3, 3]) {
        g.moveTo(-7, dy);
        g.quadraticCurveTo(-3.5, dy - 4, 0, dy);
        g.quadraticCurveTo(3.5, dy + 4, 7, dy);
      }
      g.stroke();
      break;
    case 'mirror':
      g.ellipse(-3, 0, 3.5, 6, 0, 0, TAU);
      g.moveTo(9.5, 0);
      g.ellipse(6, 0, 3.5, 6, 0, 0, TAU);
      g.moveTo(0, -2);
      g.lineTo(2.5, 0);
      g.lineTo(0, 2);
      g.stroke();
      break;
    case 'switch':
      g.moveTo(0, 7);
      g.lineTo(0, 0);
      g.lineTo(-6, -6);
      g.moveTo(0, 0);
      g.lineTo(6, -6);
      g.stroke();
      break;
    case 'sand':
      for (const dy of [-4, 1, 6]) {
        g.moveTo(-7, dy);
        g.quadraticCurveTo(0, dy - 4, 7, dy);
      }
      g.stroke();
      break;
    case 'vortex':
      for (let t = 0; t <= 1; t += 0.1) {
        const a = t * 9;
        const rr = 1 + t * 7;
        if (t === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.stroke();
      break;
    case 'sun':
      g.arc(0, 0, 3.5, 0, TAU);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        g.moveTo(Math.cos(a) * 5.5, Math.sin(a) * 5.5);
        g.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
      }
      g.stroke();
      break;
    case 'hourglass':
      g.moveTo(-5, -7);
      g.lineTo(5, -7);
      g.lineTo(-5, 7);
      g.lineTo(5, 7);
      g.closePath();
      g.stroke();
      break;
    case 'sword':
      g.moveTo(-6, 7);
      g.lineTo(6, -7);
      g.moveTo(-6, 1);
      g.lineTo(0, 7);
      g.stroke();
      break;
    case 'fire':
      g.moveTo(0, -8);
      g.quadraticCurveTo(7, -1, 5, 4);
      g.quadraticCurveTo(3, 8, 0, 8);
      g.quadraticCurveTo(-3, 8, -5, 4);
      g.quadraticCurveTo(-6, 0, -2, -3);
      g.quadraticCurveTo(-1, 1, 1, 1);
      g.closePath();
      g.fill();
      break;
    case 'key':
      g.arc(-4, 0, 4, 0, TAU);
      g.moveTo(0, 0);
      g.lineTo(9, 0);
      g.moveTo(6, 0);
      g.lineTo(6, 4);
      g.moveTo(9, 0);
      g.lineTo(9, 3);
      g.stroke();
      break;
    case 'bow':
      g.arc(-4, 0, 9, -1.2, 1.2);
      g.moveTo(-0.5, -8.4);
      g.lineTo(-0.5, 8.4);
      g.moveTo(-6, 0);
      g.lineTo(8, 0);
      g.moveTo(5, -3);
      g.lineTo(8, 0);
      g.lineTo(5, 3);
      g.stroke();
      break;
    case 'guard':
      g.moveTo(-6, -2);
      g.quadraticCurveTo(-6, -8, 0, -8);
      g.quadraticCurveTo(6, -8, 6, -2);
      g.lineTo(6, 7);
      g.lineTo(-6, 7);
      g.closePath();
      g.moveTo(-6, 0);
      g.lineTo(6, 0);
      g.moveTo(0, 0);
      g.lineTo(0, 7);
      g.stroke();
      break;
    case 'sluice':
      g.arc(0, 0, 6, 0, TAU);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        g.lineTo(-Math.cos(a) * 6, -Math.sin(a) * 6);
      }
      g.stroke();
      break;
  }
  g.restore();
}

/** Les niveaux de l'ère 3 (citadelle médiévale) ont leur propre décor. */
export function isMedievalLevel(rt: LevelRuntime): boolean {
  return rt.def.id.startsWith('medieval');
}

/** Arrière-plan : tours et remparts lointains sous un ciel crépusculaire. */
export function castleTile(pal: Palette, scale: number, seed: number): HTMLCanvasElement {
  const W = 260;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * scale);
  c.height = Math.ceil(ROOM_H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const rand = rng(seed);
  const sky = g.createLinearGradient(0, 0, 0, ROOM_H);
  sky.addColorStop(0, mix(pal.jungle, '#ffffff', 0.2));
  sky.addColorStop(1, mix(pal.jungle, '#000000', 0.3));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, ROOM_H);
  for (let band = 0; band < 3; band++) {
    const base = 210 + band * 233;
    // Tours lointaines au toit pointu.
    for (let i = 0; i < 3; i++) {
      const tx = rand() * W;
      const tw = 18 + rand() * 14;
      const th = 60 + rand() * 70;
      g.fillStyle = pal.jungleLeaf;
      g.fillRect(tx - tw / 2, base - th, tw, th + 40);
      g.fillStyle = pal.jungleLeaf2;
      poly(g, [[tx - tw / 2 - 4, base - th], [tx, base - th - 30], [tx + tw / 2 + 4, base - th]]);
      g.fill();
      g.fillStyle = 'rgba(255,210,120,0.55)';
      g.fillRect(tx - 2, base - th + 16, 4, 8);
    }
    // Rempart crénelé.
    g.fillStyle = mix(pal.jungleLeaf, pal.jungle, 0.3);
    g.fillRect(0, base, W, 120);
    for (let x = 0; x < W; x += 20) g.fillRect(x, base - 10, 11, 10);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = 6; x < W; x += 34) g.fillRect(x, base + 24, 4, 12);
  }
  return c;
}

/** Les niveaux de l'ère 2 (désert des pharaons) ont leur propre décor. */
export function isEgyptLevel(rt: LevelRuntime): boolean {
  return rt.def.id.startsWith('egypt');
}

/** Bande de désert (côtés de l'écran) : ciel, pyramides, dunes et palmiers. */
export function desertTile(pal: Palette, scale: number, seed: number): HTMLCanvasElement {
  const W = 260;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * scale);
  c.height = Math.ceil(ROOM_H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const rand = rng(seed);
  const sky = g.createLinearGradient(0, 0, 0, ROOM_H);
  sky.addColorStop(0, mix(pal.jungle, '#ffffff', 0.25));
  sky.addColorStop(1, mix(pal.jungle, '#000000', 0.35));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, ROOM_H);
  // Plusieurs bandes de paysage empilées (la tuile se répète verticalement).
  for (let band = 0; band < 3; band++) {
    const base = 200 + band * 233;
    // Pyramides lointaines.
    for (let i = 0; i < 2; i++) {
      const px = rand() * W;
      const ph = 50 + rand() * 50;
      g.fillStyle = mix(pal.jungleLeaf, pal.jungle, 0.5);
      poly(g, [[px - ph, base], [px, base - ph], [px + ph, base]]);
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.18)';
      poly(g, [[px, base - ph], [px + ph, base], [px, base]]);
      g.fill();
    }
    // Dunes.
    for (const [col, dy] of [
      [pal.jungleLeaf, 0],
      [pal.jungleLeaf2, 34],
    ] as const) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, base + dy);
      for (let x = 0; x <= W; x += 20) g.lineTo(x, base + dy - 12 - Math.sin(x / 40 + band + dy) * 12);
      g.lineTo(W, base + dy + 120);
      g.lineTo(0, base + dy + 120);
      g.closePath();
      g.fill();
    }
    // Palmier.
    const tx = 30 + rand() * (W - 60);
    const ty = base + 30;
    g.strokeStyle = mix(pal.jungle, '#000000', 0.55);
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(tx, ty + 40);
    g.quadraticCurveTo(tx + 10, ty, tx + 4, ty - 40);
    g.stroke();
    g.fillStyle = mix(pal.moss, '#1a4a1a', 0.6);
    for (let k = 0; k < 6; k++) {
      const a = Math.PI + (k / 5) * Math.PI;
      leaf(g, tx + 4 + Math.cos(a) * 14, ty - 40 + Math.sin(a) * 8 + 6, 22, a, mix(pal.moss, '#1a4a1a', 0.6));
    }
  }
  return c;
}

/** Bande de jungle (côtés de l'écran), mise en cache par palette. */
export function jungleTile(pal: Palette, scale: number, seed: number): HTMLCanvasElement {
  const W = 260;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * scale);
  c.height = Math.ceil(ROOM_H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const rand = rng(seed);
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, pal.jungle);
  grad.addColorStop(1, mix(pal.jungle, '#000000', 0.35));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, ROOM_H);
  // Troncs.
  for (let i = 0; i < 3; i++) {
    g.fillStyle = mix(pal.jungle, '#000000', 0.25);
    const x = rand() * W;
    g.fillRect(x, 0, 10 + rand() * 14, ROOM_H);
  }
  // Feuillage en deux plans.
  for (const [color, n, size] of [
    [pal.jungleLeaf, 40, 34],
    [pal.jungleLeaf2, 26, 26],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const x = rand() * W;
      const y = rand() * ROOM_H;
      const s = size * (0.6 + rand() * 0.8);
      const rot = rand() * TAU;
      for (let k = 0; k < 5; k++) leaf(g, x + Math.cos(rot + k * 1.2) * s * 0.6, y + Math.sin(rot + k * 1.2) * s * 0.6, s, rot + k * 1.2, color);
    }
  }
  return c;
}

/** Mélange deux couleurs hexadécimales. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const m = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}
