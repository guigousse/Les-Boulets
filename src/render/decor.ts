/**
 * Peinture du décor d'une sous-zone (mise en cache) : dallage sculpté,
 * médaillon en mosaïque (pierre du soleil / grecque en escalier), frises,
 * rayons de lumière, lierres et racines, maçonnerie hors-jeu, murs en blocs,
 * plaques d'indice. Et la jungle qui borde le temple.
 */
import { CEILING_Y, HOLE_X0, HOLE_X1, ROOM_H, ROOM_W } from '../data/geometry';
import type { HintIcon } from '../data/types';
import type { LevelRuntime, RuntimeRoom } from '../game/level-runtime';
import { FONT } from './ambience';
import type { Palette } from './ambience';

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
  return [left(room.entry === 'left'), mirror(left(room.entry === 'right'))];
}

export function paintRoom(g: G, room: RuntimeRoom, rt: LevelRuntime, pal: Palette): void {
  const rand = rng(room.index * 7919 + rt.def.id.length * 31 + 17);

  // 1. Jointoiement puis dalles biseautées.
  g.fillStyle = pal.grout;
  g.fillRect(0, 0, ROOM_W, ROOM_H);
  const rowH = 46;
  for (let row = 0, y = 0; y < ROOM_H; row++, y += rowH) {
    let x = row % 2 ? -30 : 0;
    while (x < ROOM_W) {
      const w = 50 + rand() * 30;
      const j = (): number => (rand() - 0.5) * 4;
      const pts: Pt[] = [
        [x + 2 + j(), y + 2 + j()],
        [x + w - 2 + j(), y + 2 + j()],
        [x + w - 2 + j(), y + rowH - 2 + j()],
        [x + 2 + j(), y + rowH - 2 + j()],
      ];
      const t = (y + rowH / 2) / ROOM_H;
      const grad = g.createLinearGradient(x, y, x + w, y + rowH);
      grad.addColorStop(0, pal.floorLight);
      grad.addColorStop(1, pal.floorDark);
      g.fillStyle = grad;
      g.globalAlpha = 1;
      poly(g, pts);
      g.fill();
      // Teinte de la dalle + assombrissement vers le bas de la salle.
      const shade = rand() * 0.22 - 0.08 + t * 0.25;
      g.fillStyle = shade > 0 ? `rgba(30,15,5,${shade})` : `rgba(255,245,220,${-shade})`;
      g.fill();
      // Biseau : lumière en haut à gauche, ombre en bas à droite.
      g.lineWidth = 1.6;
      g.strokeStyle = 'rgba(255,245,215,0.28)';
      g.beginPath();
      g.moveTo(pts[3]![0], pts[3]![1]);
      g.lineTo(pts[0]![0], pts[0]![1]);
      g.lineTo(pts[1]![0], pts[1]![1]);
      g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.moveTo(pts[1]![0], pts[1]![1]);
      g.lineTo(pts[2]![0], pts[2]![1]);
      g.lineTo(pts[3]![0], pts[3]![1]);
      g.stroke();
      if (rand() < 0.18) crack(g, x + w * rand(), y + rowH * rand(), rand);
      if (rand() < 0.22) moss(g, x + (rand() < 0.5 ? 2 : w - 2), y + (rand() < 0.5 ? 2 : rowH - 2), pal, rand);
      x += w;
    }
  }

  // 2. Médaillon en mosaïque.
  if (room.index % 2 === 0) sunStone(g, 200, 290, 118, pal, rand);
  else fretMedallion(g, 200, 290, 108, pal, rand);

  // 3. Frise en pyramides à degrés sous le plafond.
  fretBand(g, 40, CEILING_Y + 6, 320, 16, pal);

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

  // 5. Rayons de lumière.
  for (let k = 0; k < 3; k++) {
    const x0 = 40 + k * 110 + rand() * 40;
    const w = 40 + rand() * 40;
    const grad = g.createLinearGradient(x0, 0, x0 + 160, 560);
    grad.addColorStop(0, `rgba(${pal.light},0.22)`);
    grad.addColorStop(1, `rgba(${pal.light},0)`);
    g.fillStyle = grad;
    poly(g, [[x0, 0], [x0 + w, 0], [x0 + w + 190, 560], [x0 + 190, 560]]);
    g.fill();
  }

  // 5b. Lierres et racines.
  for (let i = 0; i < 4; i++) vine(g, 40 + rand() * 320, CEILING_Y + 2, 50 + rand() * 150, pal, rand);
  for (let i = 0; i < 3; i++) root(g, rand() < 0.5 ? 22 : 378, 90 + rand() * 380, pal, rand);

  // 5c. Voile : le décor inerte recule (désaturé, assombri) pour que
  // les éléments de jeu, peints en pleine couleur, ressortent.
  g.save();
  g.globalCompositeOperation = 'saturation';
  g.fillStyle = 'rgba(128,128,128,0.55)';
  g.fillRect(0, 0, ROOM_W, ROOM_H);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = 'rgba(70,60,70,0.55)';
  g.fillRect(0, 0, ROOM_W, ROOM_H);
  g.restore();

  // 6. Vignettage.
  const vig = g.createRadialGradient(200, 300, 120, 200, 330, 470);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = vig;
  g.fillRect(0, 0, ROOM_W, ROOM_H);

  // 7. Maçonnerie hors-jeu (sous les pentes, derrière les murs).
  const exit = room.def.exit?.side;
  masonry(g, pal, rand, (gg) => {
    for (const p of offfield(room)) {
      poly(gg, p);
      gg.fill();
    }
    gg.fillRect(0, 0, 20, ROOM_H);
    gg.fillRect(ROOM_W - 20, 0, 20, ROOM_H);
    gg.fillRect(exit === 'left' ? 60 : 0, 0, ROOM_W - (exit ? 60 : 0), CEILING_Y);
  });


  // 9. Murs en blocs de pierre.
  for (const s of rt.statics) {
    if (s.room !== room.index) continue;
    const ay = s.ay - room.originY;
    const by = s.by - room.originY;
    if (s.role === 'dropGate') {
      g.strokeStyle = 'rgba(160,255,240,0.5)';
      g.lineWidth = 3;
      g.setLineDash([5, 6]);
      g.beginPath();
      g.moveTo(s.ax, ay);
      g.lineTo(s.bx, by);
      g.stroke();
      g.setLineDash([]);
      continue;
    }
    stoneWall(g, s.ax, ay, s.bx, by, pal, s.role === 'element');
  }

  // 10. Torches murales (supports ; la flamme est animée).
  for (const x of [20, 380]) {
    g.fillStyle = '#3a2614';
    g.fillRect(x - 5, 292, 10, 18);
    g.fillStyle = pal.gold;
    g.fillRect(x - 8, 288, 16, 5);
  }

  // 11. Plaques d'indice.
  for (const h of rt.hints) if (h.room === room.index) hintPlaque(g, h.x, h.y - room.originY, h.text, h.icon, pal);
}

function crack(g: G, x: number, y: number, rand: () => number): void {
  g.strokeStyle = 'rgba(20,10,4,0.45)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x, y);
  let cx = x;
  let cy = y;
  for (let i = 0; i < 4; i++) {
    cx += (rand() - 0.5) * 14;
    cy += (rand() - 0.3) * 10;
    g.lineTo(cx, cy);
  }
  g.stroke();
}

function moss(g: G, x: number, y: number, pal: Palette, rand: () => number): void {
  g.fillStyle = pal.moss;
  for (let i = 0; i < 7; i++) {
    g.globalAlpha = 0.35 + rand() * 0.4;
    g.beginPath();
    g.arc(x + (rand() - 0.5) * 16, y + (rand() - 0.5) * 10, 2 + rand() * 4, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

function sunStone(g: G, cx: number, cy: number, r: number, pal: Palette, rand: () => number): void {
  g.save();
  g.globalAlpha = 0.88;
  // Anneau extérieur : bande sombre ponctuée d'or.
  g.fillStyle = pal.grout;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  g.fillStyle = pal.gold;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    g.fillRect(cx + Math.cos(a) * (r - 8) - 2.5, cy + Math.sin(a) * (r - 8) - 2.5, 5, 5);
  }
  // Couronne de glyphes turquoise / rouge.
  const r1 = r - 16;
  const r2 = r - 38;
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * TAU + 0.02;
    const a1 = ((i + 1) / 16) * TAU - 0.02;
    g.fillStyle = i % 2 ? pal.turquoise : pal.red;
    g.beginPath();
    g.arc(cx, cy, r1, a0, a1);
    g.arc(cx, cy, r2, a1, a0, true);
    g.closePath();
    g.fill();
    g.strokeStyle = pal.gold;
    g.lineWidth = 1.5;
    g.stroke();
    // Petit glyphe gravé.
    const am = (a0 + a1) / 2;
    const gx = cx + Math.cos(am) * (r1 + r2) / 2;
    const gy = cy + Math.sin(am) * (r1 + r2) / 2;
    g.strokeStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.arc(gx, gy, 3.5, 0, TAU);
    g.stroke();
  }
  // Rayons d'or.
  g.fillStyle = pal.gold;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + TAU / 32;
    const big = i % 2 === 0;
    const ro = r2 - 2;
    const ri = r2 - (big ? 22 : 14);
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * ro, cy + Math.sin(a) * ro);
    g.lineTo(cx + Math.cos(a + 0.13) * ri, cy + Math.sin(a + 0.13) * ri);
    g.lineTo(cx + Math.cos(a - 0.13) * ri, cy + Math.sin(a - 0.13) * ri);
    g.closePath();
    g.fill();
  }
  // Visage central.
  const rf = r2 - 24;
  const face = g.createRadialGradient(cx - rf * 0.3, cy - rf * 0.3, 2, cx, cy, rf);
  face.addColorStop(0, pal.floorLight);
  face.addColorStop(1, pal.floorDark);
  g.fillStyle = face;
  g.beginPath();
  g.arc(cx, cy, rf, 0, TAU);
  g.fill();
  g.strokeStyle = pal.gold;
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = pal.grout;
  g.fillRect(cx - 18, cy - 12, 12, 7);
  g.fillRect(cx + 6, cy - 12, 12, 7);
  g.fillRect(cx - 3, cy - 4, 6, 10);
  g.fillStyle = pal.red;
  g.beginPath();
  g.moveTo(cx - 7, cy + 10);
  g.lineTo(cx + 7, cy + 10);
  g.lineTo(cx, cy + 24);
  g.closePath();
  g.fill();
  g.fillStyle = pal.turquoise;
  g.beginPath();
  g.arc(cx - rf + 6, cy + 2, 5, 0, TAU);
  g.arc(cx + rf - 6, cy + 2, 5, 0, TAU);
  g.fill();
  // Usure : taches sombres et mousse.
  for (let i = 0; i < 26; i++) {
    const a = rand() * TAU;
    const d = rand() * r;
    g.fillStyle = rand() < 0.6 ? 'rgba(30,15,5,0.25)' : `${pal.moss}`;
    g.globalAlpha = rand() < 0.6 ? 1 : 0.35;
    g.beginPath();
    g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2 + rand() * 6, 0, TAU);
    g.fill();
  }
  g.restore();
}

function fretMedallion(g: G, cx: number, cy: number, r: number, pal: Palette, rand: () => number): void {
  g.save();
  g.globalAlpha = 0.85;
  g.translate(cx, cy);
  g.rotate(Math.PI / 4);
  const s = r * 1.25;
  g.fillStyle = pal.grout;
  g.fillRect(-s / 2 - 8, -s / 2 - 8, s + 16, s + 16);
  g.fillStyle = pal.red;
  g.fillRect(-s / 2, -s / 2, s, s);
  // Spirale en escalier (xicalcoliuhqui), répétée dans les 4 quadrants.
  g.strokeStyle = pal.turquoise;
  g.lineWidth = 9;
  g.lineCap = 'square';
  for (let q = 0; q < 4; q++) {
    g.save();
    g.rotate((q * Math.PI) / 2);
    g.beginPath();
    const u = s / 10;
    const path: Pt[] = [[0, -0.5 * u], [0, -4 * u], [3.5 * u, -4 * u], [3.5 * u, -1.5 * u], [1.5 * u, -1.5 * u], [1.5 * u, -3 * u]];
    path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    g.restore();
  }
  g.strokeStyle = pal.gold;
  g.lineWidth = 3;
  g.strokeRect(-s / 2, -s / 2, s, s);
  g.fillStyle = pal.gold;
  g.beginPath();
  g.arc(0, 0, 9, 0, TAU);
  g.fill();
  g.restore();
  g.save();
  for (let i = 0; i < 20; i++) {
    g.fillStyle = rand() < 0.6 ? 'rgba(30,15,5,0.22)' : pal.moss;
    g.globalAlpha = rand() < 0.6 ? 1 : 0.3;
    g.beginPath();
    g.arc(cx + (rand() - 0.5) * r * 1.6, cy + (rand() - 0.5) * r * 1.6, 2 + rand() * 5, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** Frise de pyramides à degrés. */
export function fretBand(g: G, x: number, y: number, len: number, h: number, pal: Palette): void {
  g.save();
  g.fillStyle = pal.red;
  g.globalAlpha = 0.75;
  g.fillRect(x, y, len, h);
  g.fillStyle = pal.turquoise;
  const u = h * 1.6;
  for (let px = x; px + u <= x + len; px += u) {
    poly(g, [
      [px, y + h],
      [px, y + h * 0.66],
      [px + u * 0.2, y + h * 0.66],
      [px + u * 0.2, y + h * 0.33],
      [px + u * 0.4, y + h * 0.33],
      [px + u * 0.4, y + 2],
      [px + u * 0.6, y + 2],
      [px + u * 0.6, y + h * 0.33],
      [px + u * 0.8, y + h * 0.33],
      [px + u * 0.8, y + h * 0.66],
      [px + u, y + h * 0.66],
      [px + u, y + h],
    ]);
    g.fill();
  }
  g.globalAlpha = 0.9;
  g.strokeStyle = pal.gold;
  g.lineWidth = 1.5;
  g.strokeRect(x, y, len, h);
  g.restore();
}

function masonry(g: G, pal: Palette, rand: () => number, clipShape: (g: G) => void): void {
  g.save();
  // Masque des zones hors-jeu dans un canvas temporaire, puis blocs par-dessus.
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
  t.fillStyle = pal.grout;
  t.fillRect(0, 0, ROOM_W, ROOM_H);
  for (let y = 0, row = 0; y < ROOM_H; y += 22, row++) {
    for (let x = row % 2 ? -14 : 0; x < ROOM_W; x += 28) {
      const v = 0.35 + rand() * 0.25;
      t.fillStyle = mix(pal.wallDark, '#000000', 1 - v);
      t.fillRect(x + 1.5, y + 1.5, 25, 19);
      t.fillStyle = 'rgba(255,240,210,0.08)';
      t.fillRect(x + 1.5, y + 1.5, 25, 2);
    }
  }
  t.fillStyle = 'rgba(0,0,0,0.25)';
  t.fillRect(0, 0, ROOM_W, ROOM_H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(tmp, 0, 0);
  g.restore();
}

function stoneWall(g: G, ax: number, ay: number, bx: number, by: number, pal: Palette, element: boolean): void {
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 0.5) return;
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  g.lineCap = 'round';
  g.strokeStyle = '#1a1209';
  g.lineWidth = 15;
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo(bx, by);
  g.stroke();
  g.strokeStyle = pal.wallDark;
  g.lineWidth = 11;
  g.stroke();
  g.strokeStyle = element ? pal.gold : pal.wallLight;
  g.lineWidth = 5;
  g.beginPath();
  const lift = ny < 0 ? -1 : 1;
  g.moveTo(ax + nx * lift * -2, ay + ny * lift * -2);
  g.lineTo(bx + nx * lift * -2, by + ny * lift * -2);
  g.stroke();
  // Joints des blocs.
  g.strokeStyle = 'rgba(20,10,4,0.55)';
  g.lineWidth = 1.5;
  for (let d = 18; d < len - 6; d += 22) {
    const px = ax + ((bx - ax) * d) / len;
    const py = ay + ((by - ay) * d) / len;
    g.beginPath();
    g.moveTo(px + nx * 5, py + ny * 5);
    g.lineTo(px - nx * 5, py - ny * 5);
    g.stroke();
  }
}

function vine(g: G, x: number, y: number, len: number, pal: Palette, rand: () => number): void {
  g.strokeStyle = '#2b4a1c';
  g.lineWidth = 3;
  const sway = (rand() - 0.5) * 40;
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x + sway, y + len * 0.3, x - sway, y + len * 0.7, x + sway * 0.5, y + len);
  g.stroke();
  for (let t = 0.1; t < 1; t += 0.11) {
    const px = x + sway * 0.5 * t + Math.sin(t * 6) * sway * 0.3;
    const py = y + len * t;
    leaf(g, px + (rand() < 0.5 ? -6 : 6), py, 7 + rand() * 4, rand() * TAU, rand() < 0.5 ? pal.moss : pal.jungleLeaf2);
  }
}

function root(g: G, x: number, y: number, pal: Palette, rand: () => number): void {
  const dir = x < 200 ? 1 : -1;
  g.strokeStyle = 'rgba(70,40,18,0.7)';
  g.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    g.lineWidth = 4 - k;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dir * (20 + rand() * 20), y + (rand() - 0.5) * 30, x + dir * (30 + rand() * 30), y + (rand() - 0.5) * 50);
    g.stroke();
  }
  leaf(g, x + dir * 8, y - 6, 8, rand() * TAU, pal.moss);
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
  switch (icon) {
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
