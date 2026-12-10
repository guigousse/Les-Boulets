/**
 * Rendu des deux dernières ères : la Cité Vapeur (cuivre, laiton, fonte,
 * fumée) et Néo-Orbite (verre, chrome, néons). Éléments propres aux ères,
 * habillages des éléments anciens, et décor des salles.
 */
import { ROOM_H } from '../data/geometry';
import type { HintIcon } from '../data/types';
import type {
  AntiGrav,
  Booster,
  BossEntity,
  Bumper,
  Crossbowman,
  Fan,
  ForceField,
  Guard,
  Piston,
  PipeMouth,
  SteamVent,
  Target,
  Totem,
} from '../game/entities';
import { BLAST_HALF, BLAST_LEN, BLAST_WINDUP, ColossusBoss, FAN_HALF, LASER_LEN, PIPE_RADIUS, PISTON_HEAD, WardenBoss } from '../game/entities';
import type { Palette } from './ambience';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

export type ModernEra = 'steam' | 'future';

/** Ère moderne d'un niveau (d'après son identifiant), ou null. */
export function modernEra(levelId: string): ModernEra | null {
  if (levelId.startsWith('steam')) return 'steam';
  if (levelId.startsWith('future')) return 'future';
  return null;
}

function glow(g: G, x: number, y: number, r: number, color: string): void {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(x, y, 2, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.restore();
}

function rivet(g: G, x: number, y: number, r = 2.2): void {
  g.fillStyle = '#e8c27a';
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.arc(x + r * 0.3, y + r * 0.3, r * 0.6, 0, TAU);
  g.fill();
}

/** Roue dentée. */
function gear(g: G, x: number, y: number, r: number, teeth: number, rot: number, fill: string, stroke: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * TAU;
    const a1 = ((i + 1) / (teeth * 2)) * TAU;
    const rr = i % 2 ? r * 0.82 : r;
    g.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    g.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}

/** Trait néon (halo, puis cœur clair). */
function neonLine(g: G, pts: number[], color: string, width = 3, alpha = 1): void {
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [w, a] of [
    [width * 4, 0.18],
    [width * 2, 0.4],
    [width, 1],
  ] as const) {
    g.strokeStyle = color;
    g.globalAlpha = alpha * a;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i + 1 < pts.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, pts[i]!, pts[i + 1]!);
    g.stroke();
  }
  g.globalAlpha = alpha * 0.9;
  g.strokeStyle = '#ffffff';
  g.lineWidth = Math.max(1, width * 0.35);
  g.stroke();
  g.restore();
}

// ————————————————————————————————————— Cité Vapeur

/** Panache de fumée animé (rendu immédiat, sans particules). */
function plume(g: G, x: number, y: number, dx: number, dy: number, len: number, half: number, t: number, alpha: number): void {
  g.save();
  for (let i = 0; i < 9; i++) {
    const k = ((t * 1.6 + i / 9) % 1 + 1) % 1;
    const d = k * len;
    const w = half * (0.45 + k * 0.8);
    const wob = Math.sin(t * 5 + i * 2.1) * half * 0.25;
    const px = x + dx * d - dy * wob;
    const py = y + dy * d + dx * wob;
    g.globalAlpha = alpha * (1 - k) * 0.55;
    g.fillStyle = i % 2 ? '#f4efe6' : '#d8d2c8';
    g.beginPath();
    g.arc(px, py, w * 0.6, 0, TAU);
    g.fill();
  }
  g.restore();
}

export function drawSteamVent(g: G, v: SteamVent, t: number): void {
  // Grille de bouche dans le sens opposé au souffle.
  const w = v.x1 - v.x0;
  const h = v.y1 - v.y0;
  let gx: number, gy: number, gw: number, gh: number;
  if (v.dy !== 0) {
    gw = Math.min(w, 70);
    gh = 12;
    gx = v.x - gw / 2;
    gy = v.dy < 0 ? v.y1 - gh : v.y0;
  } else {
    gw = 12;
    gh = Math.min(h, 70);
    gx = v.dx > 0 ? v.x0 : v.x1 - gw;
    gy = v.y - gh / 2;
  }
  // Zone d'effet en pointillés quand elle va souffler.
  if (v.state !== 'idle') {
    g.save();
    g.strokeStyle = v.state === 'warn' ? `rgba(255,200,120,${0.3 + Math.sin(t * 24) * 0.2})` : 'rgba(255,240,220,0.22)';
    g.lineWidth = 2;
    g.setLineDash([6, 8]);
    g.strokeRect(v.x0, v.y0, w, h);
    g.restore();
  }
  // Grille de laiton.
  g.fillStyle = '#2a1c12';
  g.fillRect(gx - 3, gy - 3, gw + 6, gh + 6);
  g.fillStyle = v.state === 'warn' ? '#e09a4a' : '#b87333';
  g.fillRect(gx, gy, gw, gh);
  g.fillStyle = '#1a120a';
  if (v.dy !== 0) for (let x = gx + 5; x < gx + gw - 3; x += 8) g.fillRect(x, gy + 2, 3, gh - 4);
  else for (let y = gy + 5; y < gy + gh - 3; y += 8) g.fillRect(gx + 2, y, gw - 4, 3);
  rivet(g, gx + 2, gy + 2, 1.6);
  rivet(g, gx + gw - 2, gy + gh - 2, 1.6);
  // Fumée : quelques volutes au repos, sifflement, puis panache.
  const ox = gx + gw / 2;
  const oy = gy + gh / 2;
  const len = v.dy !== 0 ? h : w;
  const half = (v.dy !== 0 ? w : h) / 2;
  if (v.state === 'on') plume(g, ox, oy, v.dx, v.dy, len, half, t, 1 - v.k * 0.3);
  else if (v.state === 'warn') plume(g, ox, oy, v.dx, v.dy, len * 0.25, half * 0.5, t * 2, 0.8);
  else plume(g, ox, oy, v.dx, v.dy, 24, 8, t * 0.5, 0.35);
}

/** Tube pneumatique (dessiné une fois, depuis la bouche d'entrée). */
export function drawPipeTube(g: G, from: PipeMouth, to: PipeMouth, era: ModernEra): void {
  const pts = [from.x, from.y, ...from.via, to.x, to.y];
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const path = () => {
    g.beginPath();
    for (let i = 0; i + 1 < pts.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, pts[i]!, pts[i + 1]!);
  };
  if (era === 'future') {
    g.globalAlpha = 0.5;
    g.strokeStyle = '#0a2a3a';
    g.lineWidth = 22;
    path();
    g.stroke();
    g.globalAlpha = 1;
    g.restore();
    neonLine(g, pts, '#5fe8ff', 2, 0.45);
    return;
  }
  g.globalAlpha = 0.85;
  g.strokeStyle = '#2a1a0e';
  g.lineWidth = 24;
  path();
  g.stroke();
  g.strokeStyle = '#8a5428';
  g.lineWidth = 18;
  path();
  g.stroke();
  g.strokeStyle = 'rgba(255,210,150,0.35)';
  g.lineWidth = 5;
  g.translate(-3, -3);
  path();
  g.stroke();
  g.restore();
  // Colliers de cuivre aux coudes.
  for (let i = 2; i + 3 < pts.length; i += 2) {
    g.fillStyle = '#c88a3a';
    g.beginPath();
    g.arc(pts[i]!, pts[i + 1]!, 12, 0, TAU);
    g.fill();
    rivet(g, pts[i]!, pts[i + 1]!, 2.5);
  }
}

export function drawPipeMouth(g: G, p: PipeMouth, t: number, era: ModernEra): void {
  const inlet = p.to !== null;
  const r = PIPE_RADIUS;
  g.save();
  g.translate(p.x, p.y);
  if (era === 'future') {
    // Portail de téléportation.
    const c = inlet ? '#5fe8ff' : '#ff4dd8';
    glow(g, 0, 0, r * 2.2, inlet ? 'rgba(95,232,255,0.35)' : 'rgba(255,77,216,0.3)');
    g.fillStyle = '#06101a';
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.rotate(t * (inlet ? 3 : -3));
    g.strokeStyle = c;
    g.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(0, 0, r - 2 - i * 4, i, i + Math.PI * 1.2);
      g.stroke();
    }
    g.restore();
    return;
  }
  // Pavillon de cuivre orienté vers la sortie.
  g.rotate(p.out);
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.ellipse(4, 0, r + 4, r + 3, 0, 0, TAU);
  g.fill();
  const gr = g.createLinearGradient(0, -r, 0, r);
  gr.addColorStop(0, '#f0b070');
  gr.addColorStop(1, '#7a4418');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(2, 0, r + 1, r, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#120a06';
  g.beginPath();
  g.ellipse(6, 0, r * 0.55, r * 0.7, 0, 0, TAU);
  g.fill();
  if (inlet) {
    // Aspiration : petites flèches qui rentrent.
    g.strokeStyle = `rgba(255,230,190,${0.4 + Math.sin(t * 8) * 0.3})`;
    g.lineWidth = 2;
    const k = (t * 2) % 1;
    g.beginPath();
    g.arc(6, 0, r * 0.55 * (1 - k) + 2, 0, TAU);
    g.stroke();
  }
  for (let i = 0; i < 6; i++) rivet(g, 2 + Math.cos((i / 6) * TAU) * (r - 1), Math.sin((i / 6) * TAU) * (r - 2), 1.5);
  g.restore();
}

export function drawPiston(g: G, p: Piston, t: number): void {
  const ang = Math.atan2(p.dy, p.dx);
  const reach = PISTON_HEAD + p.ext * p.len;
  g.save();
  g.translate(p.bx, p.by);
  g.rotate(ang);
  // Cylindre (socle).
  g.fillStyle = '#3a2a1a';
  g.fillRect(-14, -16, 18, 32);
  g.fillStyle = '#8a5a2a';
  g.fillRect(-12, -14, 14, 28);
  rivet(g, -6, -9);
  rivet(g, -6, 9);
  // Avertissement : le cylindre fume et la diode rougit.
  if (p.phaseName === 'warn') {
    glow(g, 0, 0, 30, `rgba(255,120,40,${0.3 + Math.sin(t * 30) * 0.2})`);
    plume(g, 0, -14, 0, -1, 18, 6, t * 3, 0.7);
  }
  // Tige d'acier.
  g.fillStyle = '#c8ced8';
  g.fillRect(0, -4, Math.max(0, reach - PISTON_HEAD * 0.6), 8);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(0, -3, Math.max(0, reach - PISTON_HEAD * 0.6), 2);
  // Tête : tampon de fonte cerclé de laiton.
  g.translate(reach, 0);
  g.fillStyle = p.flash > 0 ? '#ffffff' : '#4a4a52';
  g.beginPath();
  g.roundRect(-PISTON_HEAD * 0.6, -PISTON_HEAD, PISTON_HEAD * 1.4, PISTON_HEAD * 2, 4);
  g.fill();
  g.strokeStyle = '#c88a3a';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = p.phaseName === 'out' || p.phaseName === 'hold' ? '#ff8a3a' : '#e8c27a';
  g.fillRect(PISTON_HEAD * 0.5, -PISTON_HEAD + 3, 3, PISTON_HEAD * 2 - 6);
  g.restore();
}

export function drawFan(g: G, f: Fan, t: number): void {
  const ux = Math.cos(f.angle);
  const uy = Math.sin(f.angle);
  // Courant d'air : traits qui filent dans le souffle.
  g.save();
  g.strokeStyle = 'rgba(230,240,255,0.32)';
  g.lineWidth = 2;
  g.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const k = ((t * 1.3 + i * 0.37) % 1 + 1) % 1;
    const along = 20 + k * (f.range - 20);
    const across = (((i * 0.618) % 1) - 0.5) * FAN_HALF * 1.8;
    const x = f.x + ux * along - uy * across;
    const y = f.y + uy * along + ux * across;
    g.globalAlpha = 1 - k;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + ux * 16, y + uy * 16);
    g.stroke();
  }
  g.restore();
  // Indicateur de la prochaine orientation.
  if (f.angles.length > 1) {
    const nxt = f.angles[(f.index + 1) % f.angles.length]!;
    g.strokeStyle = 'rgba(255,220,140,0.4)';
    g.lineWidth = 2;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(f.x + Math.cos(nxt) * 22, f.y + Math.sin(nxt) * 22);
    g.lineTo(f.x + Math.cos(nxt) * 36, f.y + Math.sin(nxt) * 36);
    g.stroke();
    g.setLineDash([]);
  }
  g.save();
  g.translate(f.x, f.y);
  g.rotate(f.angle);
  // Carter en laiton (cône ouvert vers le souffle).
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.moveTo(-14, -14);
  g.lineTo(14, -22);
  g.lineTo(14, 22);
  g.lineTo(-14, 14);
  g.closePath();
  g.fill();
  g.fillStyle = f.flash > 0 ? '#ffffff' : '#b87333';
  g.beginPath();
  g.moveTo(-12, -12);
  g.lineTo(12, -19);
  g.lineTo(12, 19);
  g.lineTo(-12, 12);
  g.closePath();
  g.fill();
  // Hélice vue de profil (pales qui défilent).
  g.fillStyle = '#e8e0d0';
  for (let i = 0; i < 3; i++) {
    const s = Math.sin(f.spin + (i * TAU) / 3);
    g.fillRect(12, s * 16 - 2, 4, 5);
  }
  rivet(g, -6, 0, 3);
  g.restore();
}

/** Cible de l'ère vapeur : manomètre dont l'aiguille monte en zone rouge. */
export function drawGauge(g: G, tg: Target, t: number): void {
  const r = tg.r + 2;
  if (tg.lit) glow(g, tg.x, tg.y, r * 2.4, 'rgba(255,150,60,0.5)');
  g.save();
  g.translate(tg.x, tg.y);
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.arc(0, 0, r + 4, 0, TAU);
  g.fill();
  g.fillStyle = tg.flash > 0 ? '#ffffff' : '#c88a3a';
  g.beginPath();
  g.arc(0, 0, r + 2, 0, TAU);
  g.fill();
  g.fillStyle = '#f4ead4';
  g.beginPath();
  g.arc(0, 0, r - 2, 0, TAU);
  g.fill();
  // Zone rouge.
  g.strokeStyle = '#c0392b';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, r - 5, -0.4, 0.75);
  g.stroke();
  g.strokeStyle = '#3a2a1a';
  g.lineWidth = 1.2;
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 0.75 + (i / 6) * Math.PI * 1.5;
    g.beginPath();
    g.moveTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
    g.lineTo(Math.cos(a) * (r - 7), Math.sin(a) * (r - 7));
    g.stroke();
  }
  const a = tg.lit ? 0.35 + Math.sin(t * 20) * 0.08 : Math.PI * 0.8 + Math.sin(t * 2 + tg.x) * 0.15;
  g.strokeStyle = '#c0392b';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
  g.stroke();
  rivet(g, 0, 0, 2.5);
  g.restore();
}

/** Bumper vapeur : roue dentée de laiton autour d'un moyeu de fonte. */
export function drawGearBumper(g: G, b: Bumper, t: number): void {
  const f = b.flash > 0 ? b.flash / 0.18 : 0;
  const r = b.r * (1 + f * 0.12);
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(b.x + 4, b.y + 6, r, r * 0.9, 0, 0, TAU);
  g.fill();
  if (f > 0) glow(g, b.x, b.y, r * 2, `rgba(255,170,80,${f * 0.6})`);
  gear(g, b.x, b.y, r + 3, 12, t * 0.4 + b.x, f > 0 ? '#ffe0a0' : '#c88a3a', '#3a2010');
  g.fillStyle = '#3a3a42';
  g.beginPath();
  g.arc(b.x, b.y, r * 0.62, 0, TAU);
  g.fill();
  g.strokeStyle = '#e8c27a';
  g.lineWidth = 2;
  g.stroke();
  for (let i = 0; i < 6; i++) rivet(g, b.x + Math.cos((i / 6) * TAU) * r * 0.45, b.y + Math.sin((i / 6) * TAU) * r * 0.45, 1.8);
  g.fillStyle = f > 0 ? '#fff3d0' : '#e85a2a';
  g.beginPath();
  g.arc(b.x, b.y, r * 0.22, 0, TAU);
  g.fill();
}

/** Totem vapeur : chaudière-compteur, une colonne de pression qui se remplit. */
export function drawBoilerTotem(g: G, tt: Totem, t: number, neon: boolean): void {
  g.save();
  g.translate(tt.x, tt.y);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(3, 20, 15, 5, 0, 0, TAU);
  g.fill();
  if (neon) {
    // Pylône holographique.
    g.fillStyle = tt.flash > 0 ? '#ffffff' : '#1a2a3a';
    g.beginPath();
    g.moveTo(-12, 18);
    g.lineTo(-7, -18);
    g.lineTo(7, -18);
    g.lineTo(12, 18);
    g.closePath();
    g.fill();
    g.strokeStyle = '#5fe8ff';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
    neonLine(g, [tt.x - 4, tt.y + 12, tt.x - 2, tt.y - 14], '#ff4dd8', 2, 0.8);
    neonLine(g, [tt.x + 4, tt.y + 12, tt.x + 2, tt.y - 14], '#5fe8ff', 2, 0.8);
    glow(g, tt.x, tt.y - 24, 18, 'rgba(95,232,255,0.6)');
    g.fillStyle = '#e8ffff';
    g.beginPath();
    g.arc(tt.x, tt.y - 24, 4 + Math.sin(t * 5 + tt.x) * 1.2, 0, TAU);
    g.fill();
    return;
  }
  g.fillStyle = tt.flash > 0 ? '#ffffff' : '#5a3a1e';
  g.beginPath();
  g.roundRect(-13, -20, 26, 38, 8);
  g.fill();
  g.strokeStyle = '#c88a3a';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#c88a3a';
  g.fillRect(-15, -6, 30, 3);
  g.fillRect(-15, 8, 30, 3);
  g.fillStyle = '#e8c27a';
  g.fillRect(-3, -30, 6, 10);
  plume(g, 0, -30, 0, -1, 20, 5, t, 0.6);
  rivet(g, -8, -13);
  rivet(g, 8, -13);
  rivet(g, -8, 1);
  rivet(g, 8, 1);
  g.restore();
}

/** Le Colosse à Vapeur : automate-chaudière à deux cheminées. */
export function drawColossus(g: G, b: BossEntity, t: number, open: boolean): void {
  const c = b instanceof ColossusBoss ? b : null;
  // Jet de vapeur vers le bas (préparation puis souffle).
  if (c && c.blastT > 0) {
    const wind = c.blastT < BLAST_WINDUP;
    if (wind) {
      g.save();
      g.strokeStyle = `rgba(255,120,60,${0.35 + Math.sin(t * 30) * 0.2})`;
      g.lineWidth = 2;
      g.setLineDash([6, 6]);
      g.strokeRect(b.x - BLAST_HALF, b.y + 40, BLAST_HALF * 2, BLAST_LEN);
      g.restore();
    } else plume(g, b.x, b.y + 40, 0, 1, BLAST_LEN, BLAST_HALF, t * 1.5, 1);
  }
  const hurt = b.hurt > 0;
  g.save();
  g.translate(b.x, b.y);
  if (hurt) g.translate((Math.random() - 0.5) * 6, 0);
  // Bras-pistons.
  for (const s of [-1, 1]) {
    g.fillStyle = '#3a3a42';
    g.fillRect(s * 44 - 6, -10 + Math.sin(t * 3 + s) * 6, 12, 40);
    gear(g, s * 50, -14, 14, 8, t * s * 2, '#b87333', '#2a1a0e');
  }
  // Cheminées.
  for (const s of [-1, 1]) {
    g.fillStyle = '#2a2a30';
    g.fillRect(s * 22 - 7, -72, 14, 34);
    g.fillStyle = '#c88a3a';
    g.fillRect(s * 22 - 9, -74, 18, 5);
    plume(g, s * 22, -76, 0, -1, 40, 10, t + s, 0.6);
  }
  // Corps : chaudière riveté.
  const gr = g.createLinearGradient(-48, -40, 48, 40);
  gr.addColorStop(0, hurt ? '#ffffff' : '#6a6a74');
  gr.addColorStop(1, hurt ? '#ffd0c0' : '#2a2a32');
  g.fillStyle = gr;
  g.beginPath();
  g.roundRect(-46, -42, 92, 80, 18);
  g.fill();
  g.strokeStyle = '#c88a3a';
  g.lineWidth = 4;
  g.stroke();
  for (let i = 0; i < 8; i++) rivet(g, -38 + i * 11, -35, 2);
  // Yeux-hublots.
  for (const s of [-1, 1]) {
    g.fillStyle = '#c88a3a';
    g.beginPath();
    g.arc(s * 20, -14, 11, 0, TAU);
    g.fill();
    g.fillStyle = c?.blastT ? '#ff5a2a' : '#ffd45c';
    g.beginPath();
    g.arc(s * 20, -14, 7, 0, TAU);
    g.fill();
  }
  // Porte de la chaudière : fermée (grille) ou ouverte (foyer).
  if (open) {
    glow(g, 0, 18, 40, 'rgba(255,120,40,0.7)');
    g.fillStyle = '#5a0f08';
    g.beginPath();
    g.roundRect(-20, 4, 40, 28, 6);
    g.fill();
    g.fillStyle = '#ffb040';
    g.beginPath();
    g.arc(0, 20, 9 + Math.sin(t * 12) * 2, 0, TAU);
    g.fill();
  } else {
    g.fillStyle = '#1a1a1e';
    g.beginPath();
    g.roundRect(-20, 4, 40, 28, 6);
    g.fill();
    g.strokeStyle = '#8a5a2a';
    g.lineWidth = 3;
    for (let x = -12; x <= 12; x += 8) {
      g.beginPath();
      g.moveTo(x, 6);
      g.lineTo(x, 30);
      g.stroke();
    }
  }
  g.restore();
}

// ————————————————————————————————————— Néo-Orbite

export function drawAntiGrav(g: G, a: AntiGrav, t: number): void {
  const w = a.x1 - a.x0;
  const h = a.y1 - a.y0;
  const on = a.state === 'on';
  const blink = on && a.k > 0.8 ? 0.5 + 0.5 * Math.sin(t * 30) : 1;
  const alpha = (on ? 0.9 : a.state === 'warn' ? 0.45 + Math.sin(t * 20) * 0.2 : 0.2) * blink;
  g.save();
  g.globalAlpha = alpha;
  const gr = g.createLinearGradient(0, a.y1, 0, a.y0);
  gr.addColorStop(0, 'rgba(120,160,255,0.05)');
  gr.addColorStop(1, 'rgba(180,120,255,0.28)');
  g.fillStyle = gr;
  g.beginPath();
  g.roundRect(a.x0, a.y0, w, h, 26);
  g.fill();
  g.strokeStyle = '#b48aff';
  g.lineWidth = 2;
  g.setLineDash(on ? [] : [8, 8]);
  g.stroke();
  g.setLineDash([]);
  // Bulles qui montent.
  if (on) {
    g.fillStyle = 'rgba(220,200,255,0.6)';
    for (let i = 0; i < 10; i++) {
      const k = ((t * 0.35 + i * 0.173) % 1 + 1) % 1;
      const x = a.x0 + 10 + (((i * 0.618) % 1) * (w - 20)) + Math.sin(t * 2 + i) * 4;
      const y = a.y1 - 8 - k * (h - 16);
      g.beginPath();
      g.arc(x, y, 2 + (i % 3), 0, TAU);
      g.fill();
    }
  }
  g.restore();
  // Émetteurs au sol.
  for (const x of [a.x0 + 12, a.x1 - 12]) {
    g.fillStyle = '#1a1a2a';
    g.fillRect(x - 8, a.y1 - 4, 16, 6);
    g.fillStyle = on ? '#d0b0ff' : '#5a4a7a';
    g.fillRect(x - 5, a.y1 - 3, 10, 2);
  }
}

export function drawForceField(g: G, f: ForceField, t: number): void {
  // Bornes.
  for (const [x, y] of [
    [f.x1, f.y1],
    [f.x2, f.y2],
  ] as const) {
    g.fillStyle = '#1a2230';
    g.beginPath();
    g.arc(x, y, 8, 0, TAU);
    g.fill();
    g.strokeStyle = '#8ab0d0';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = f.state === 'on' ? '#5fe8ff' : f.state === 'warn' ? '#ffd45c' : '#2a4a5a';
    g.beginPath();
    g.arc(x, y, 3.5, 0, TAU);
    g.fill();
  }
  if (f.state === 'idle') return;
  if (f.state === 'warn') {
    g.save();
    g.strokeStyle = `rgba(95,232,255,${0.25 + Math.sin(t * 25) * 0.15})`;
    g.lineWidth = 2;
    g.setLineDash([4, 7]);
    g.beginPath();
    g.moveTo(f.x1, f.y1);
    g.lineTo(f.x2, f.y2);
    g.stroke();
    g.restore();
    return;
  }
  // Barrière : un trait qui ondule (pointillé tant qu'elle attend le boulet).
  if (!f.solid) {
    neonLine(g, [f.x1, f.y1, f.x2, f.y2], '#5fe8ff', 1.5, 0.4);
    return;
  }
  const pts: number[] = [];
  const n = 14;
  const dx = f.x2 - f.x1;
  const dy = f.y2 - f.y1;
  const l = Math.hypot(dx, dy) || 1;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const wob = i === 0 || i === n ? 0 : Math.sin(t * 22 + i * 1.7) * 3;
    pts.push(f.x1 + dx * k - (dy / l) * wob, f.y1 + dy * k + (dx / l) * wob);
  }
  neonLine(g, pts, f.flash > 0 ? '#ffffff' : '#5fe8ff', 3, 0.95);
}

export function drawBooster(g: G, b: Booster, t: number): void {
  const ux = Math.cos(b.angle);
  const uy = Math.sin(b.angle);
  const f = b.flash > 0 ? b.flash / 0.4 : 0;
  glow(g, b.x, b.y, 40 + f * 20, `rgba(255,140,40,${0.25 + f * 0.4})`);
  // Chevrons qui défilent dans le sens de la poussée.
  for (let i = 0; i < 3; i++) {
    const k = ((t * 2 + i / 3) % 1 + 1) % 1;
    const d = -14 + k * 40;
    const cx = b.x + ux * d;
    const cy = b.y + uy * d;
    g.save();
    g.globalAlpha = 1 - k;
    g.strokeStyle = '#ffb040';
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - ux * 6 - uy * 8, cy - uy * 6 + ux * 8);
    g.lineTo(cx, cy);
    g.lineTo(cx - ux * 6 + uy * 8, cy - uy * 6 - ux * 8);
    g.stroke();
    g.restore();
  }
  // Anneau (vu de biais, perpendiculaire à la poussée).
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.angle);
  g.strokeStyle = '#1a1a24';
  g.lineWidth = 8;
  g.beginPath();
  g.ellipse(0, 0, 8, 20, 0, 0, TAU);
  g.stroke();
  g.strokeStyle = f > 0 ? '#ffffff' : '#ff8a2a';
  g.lineWidth = 4;
  g.stroke();
  g.restore();
}

/** Cible de l'ère du futur : nœud lumineux, numéroté dans les séquences. */
export function drawNode(g: G, tg: Target, t: number, order: number, next: boolean): void {
  const r = tg.r;
  const c = tg.lit ? '#7dff8a' : next ? '#5fe8ff' : '#ff4dd8';
  glow(g, tg.x, tg.y, r * (tg.lit ? 3 : 2.2), tg.lit ? 'rgba(125,255,138,0.5)' : next ? 'rgba(95,232,255,0.45)' : 'rgba(255,77,216,0.25)');
  g.save();
  g.translate(tg.x, tg.y);
  g.fillStyle = tg.flash > 0 ? '#ffffff' : '#0c1220';
  g.beginPath();
  for (let i = 0; i < 6; i++) g.lineTo(Math.cos((i / 6) * TAU + Math.PI / 6) * (r + 3), Math.sin((i / 6) * TAU + Math.PI / 6) * (r + 3));
  g.closePath();
  g.fill();
  g.strokeStyle = c;
  g.lineWidth = 2.5;
  g.stroke();
  g.rotate(t * (tg.lit ? 2 : 0.6));
  g.strokeStyle = c;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(0, 0, r - 4, 0, Math.PI * 1.3);
  g.stroke();
  g.restore();
  if (order >= 0) {
    g.font = `bold 14px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = tg.lit ? '#0c1220' : '#ffffff';
    if (tg.lit) {
      g.fillStyle = '#7dff8a';
      g.beginPath();
      g.arc(tg.x, tg.y, r - 6, 0, TAU);
      g.fill();
      g.fillStyle = '#0c1220';
    }
    g.fillText(String(order + 1), tg.x, tg.y + 1);
  } else {
    g.fillStyle = tg.lit ? '#7dff8a' : c;
    g.beginPath();
    g.arc(tg.x, tg.y, 4, 0, TAU);
    g.fill();
  }
}

/** Bumper néon : anneau de chrome et cœur de plasma. */
export function drawNeonBumper(g: G, b: Bumper, t: number): void {
  const f = b.flash > 0 ? b.flash / 0.18 : 0;
  const r = b.r * (1 + f * 0.14);
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.ellipse(b.x + 4, b.y + 6, r, r * 0.9, 0, 0, TAU);
  g.fill();
  glow(g, b.x, b.y, r * 1.9, `rgba(255,77,216,${0.25 + f * 0.5})`);
  const gr = g.createRadialGradient(b.x - r * 0.3, b.y - r * 0.3, 2, b.x, b.y, r);
  gr.addColorStop(0, '#f0f4ff');
  gr.addColorStop(0.6, '#8a94b0');
  gr.addColorStop(1, '#2a3040');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(b.x, b.y, r, 0, TAU);
  g.fill();
  g.fillStyle = '#0c1220';
  g.beginPath();
  g.arc(b.x, b.y, r * 0.62, 0, TAU);
  g.fill();
  const ring: number[] = [];
  for (let i = 0; i <= 24; i++) ring.push(b.x + Math.cos((i / 24) * TAU) * r * 0.62, b.y + Math.sin((i / 24) * TAU) * r * 0.62);
  neonLine(g, ring, f > 0 ? '#ffffff' : '#ff4dd8', 2.5);
  g.fillStyle = f > 0 ? '#ffffff' : '#5fe8ff';
  g.beginPath();
  g.arc(b.x, b.y, r * 0.22 + Math.sin(t * 6 + b.x) * 1.2, 0, TAU);
  g.fill();
}

/** Garde de l'ère du futur : drone de sécurité à hélices. */
export function drawDrone(g: G, d: Guard, t: number): void {
  g.save();
  g.translate(d.x, d.y + Math.sin(t * 4 + d.x) * 3);
  if (d.hurt > 0) g.translate((Math.random() - 0.5) * 4, 0);
  for (const s of [-1, 1]) {
    g.strokeStyle = '#3a4050';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(s * 8, -6);
    g.lineTo(s * 20, -16);
    g.stroke();
    g.fillStyle = 'rgba(200,220,255,0.5)';
    g.beginPath();
    g.ellipse(s * 20, -18, 11 * Math.abs(Math.cos(t * 30 + s)), 2.5, 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = d.flash > 0 ? '#ffffff' : '#c8d0dc';
  g.strokeStyle = '#1a1e28';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(0, 2, 18, 14, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = '#0c1220';
  g.beginPath();
  g.roundRect(-12, -4, 24, 10, 5);
  g.fill();
  g.fillStyle = '#ff3a5a';
  g.beginPath();
  g.arc(d.dir * 5, 1, 3.5, 0, TAU);
  g.fill();
  glow(g, d.dir * 5, 1, 10, 'rgba(255,58,90,0.6)');
  g.restore();
}

/** Arbalétrier de l'ère du futur : tourelle à plasma. */
export function drawTurret(g: G, c: Crossbowman, t: number): void {
  if (c.aim > 0) {
    neonLine(g, [c.x, c.y, c.aimX, c.aimY], '#ff3a5a', 1, 0.2 + c.aim * 0.5);
    g.strokeStyle = `rgba(255,58,90,${0.5 + c.aim * 0.5})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(c.aimX, c.aimY, 16 - c.aim * 6, 0, TAU);
    g.stroke();
  }
  for (const q of c.bolts) {
    glow(g, q.x, q.y, 14, 'rgba(255,77,216,0.7)');
    g.fillStyle = '#ffe0ff';
    g.beginPath();
    g.arc(q.x, q.y, 4, 0, TAU);
    g.fill();
  }
  const aim = c.aim > 0 ? Math.atan2(c.aimY - c.y || 1, c.aimX - c.x) : Math.PI / 2 + Math.sin(t * 1.5 + c.x) * 0.6;
  g.save();
  g.translate(c.x, c.y);
  if (c.hurt > 0) g.translate((Math.random() - 0.5) * 4, 0);
  g.fillStyle = '#2a3040';
  g.beginPath();
  g.moveTo(-16, 18);
  g.lineTo(-10, 4);
  g.lineTo(10, 4);
  g.lineTo(16, 18);
  g.closePath();
  g.fill();
  g.fillStyle = c.flash > 0 ? '#ffffff' : '#a8b4c8';
  g.beginPath();
  g.arc(0, 0, 13, 0, TAU);
  g.fill();
  g.strokeStyle = '#1a1e28';
  g.lineWidth = 2;
  g.stroke();
  g.rotate(aim);
  g.fillStyle = '#3a4050';
  g.fillRect(4, -4, 20, 8);
  g.fillStyle = c.aim > 0 ? '#ff3a5a' : '#ff4dd8';
  g.fillRect(20, -3, 4, 6);
  g.restore();
  g.fillStyle = c.aim > 0 ? '#ff3a5a' : '#5fe8ff';
  g.beginPath();
  g.arc(c.x, c.y, 4, 0, TAU);
  g.fill();
}

/** L’Intelligence Geôlière : un noyau de calcul derrière un bouclier, et son laser. */
export function drawWarden(g: G, b: BossEntity, t: number, open: boolean): void {
  const w = b instanceof WardenBoss ? b : null;
  if (w?.laserOn) {
    const x2 = b.x + Math.cos(w.laser) * LASER_LEN;
    const y2 = b.y + Math.sin(w.laser) * LASER_LEN;
    neonLine(g, [b.x + Math.cos(w.laser) * 40, b.y + Math.sin(w.laser) * 40, x2, y2], '#ff3a5a', 4, 0.95);
    glow(g, x2, y2, 18, 'rgba(255,58,90,0.7)');
  } else if (w) {
    // Pause : le canon se recharge (lueur qui monte).
    glow(g, b.x, b.y + 30, 22, `rgba(255,58,90,${0.2 + Math.sin(t * 8) * 0.1})`);
  }
  const hurt = b.hurt > 0;
  g.save();
  g.translate(b.x, b.y);
  if (hurt) g.translate((Math.random() - 0.5) * 6, 0);
  // Anneaux orbitaux.
  for (let i = 0; i < 3; i++) {
    g.save();
    g.rotate(t * (0.6 + i * 0.4) * (i % 2 ? -1 : 1));
    g.strokeStyle = i === 1 ? 'rgba(255,77,216,0.7)' : 'rgba(95,232,255,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(0, 0, 62 - i * 6, 18 + i * 8, 0, 0, TAU);
    g.stroke();
    g.restore();
  }
  // Coque.
  const gr = g.createRadialGradient(-12, -14, 4, 0, 0, 48);
  gr.addColorStop(0, hurt ? '#ffffff' : '#e0e6f0');
  gr.addColorStop(0.7, hurt ? '#ffc0d0' : '#6a7488');
  gr.addColorStop(1, '#1a1e28');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, 44, 0, TAU);
  g.fill();
  // Œil central.
  g.fillStyle = '#0c1220';
  g.beginPath();
  g.ellipse(0, 0, 24, 18, 0, 0, TAU);
  g.fill();
  const look = w?.laser ?? Math.PI / 2;
  const ec = open ? '#7dff8a' : '#ff3a5a';
  glow(g, Math.cos(look) * 8, Math.sin(look) * 6, 22, open ? 'rgba(125,255,138,0.6)' : 'rgba(255,58,90,0.6)');
  g.fillStyle = ec;
  g.beginPath();
  g.arc(Math.cos(look) * 8, Math.sin(look) * 6, 8, 0, TAU);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(Math.cos(look) * 8 - 2, Math.sin(look) * 6 - 2, 2.5, 0, TAU);
  g.fill();
  g.restore();
  // Bouclier hexagonal (coupé quand la séquence est faite).
  if (!open) {
    const pts: number[] = [];
    for (let i = 0; i <= 6; i++) pts.push(b.x + Math.cos((i / 6) * TAU + t * 0.3) * 56, b.y + Math.sin((i / 6) * TAU + t * 0.3) * 56);
    neonLine(g, pts, '#5fe8ff', 2.5, 0.75 + Math.sin(t * 4) * 0.15);
  }
}

// ————————————————————————————————————— Décor

/** Détail d'une dalle : rivets (vapeur) ou pistes de circuit (futur). */
export function tileDetail(g: G, era: ModernEra, x: number, y: number, w: number, h: number, rand: () => number): void {
  if (era === 'steam') {
    for (const [px, py] of [
      [x + 6, y + 6],
      [x + w - 6, y + 6],
      [x + 6, y + h - 6],
      [x + w - 6, y + h - 6],
    ] as const) {
      g.fillStyle = 'rgba(255,220,160,0.35)';
      g.beginPath();
      g.arc(px, py, 2, 0, TAU);
      g.fill();
    }
    return;
  }
  if (rand() < 0.45) {
    g.strokeStyle = 'rgba(95,232,255,0.22)';
    g.lineWidth = 1.5;
    const y0 = y + 8 + rand() * (h - 16);
    const xm = x + 8 + rand() * (w - 16);
    g.beginPath();
    g.moveTo(x + 4, y0);
    g.lineTo(xm, y0);
    g.lineTo(xm + 8, y0 + (rand() < 0.5 ? -8 : 8));
    g.stroke();
    g.fillStyle = 'rgba(95,232,255,0.35)';
    g.beginPath();
    g.arc(xm + 8, y0 + 0, 2, 0, TAU);
    g.fill();
  }
}

/** Médaillon central de la salle. */
export function medallion(g: G, era: ModernEra, cx: number, cy: number, pal: Palette, odd: boolean): void {
  g.save();
  g.globalAlpha = 0.85;
  if (era === 'steam') {
    if (odd) {
      // Grande horloge.
      g.fillStyle = pal.wallDark;
      g.beginPath();
      g.arc(cx, cy, 100, 0, TAU);
      g.fill();
      g.strokeStyle = pal.gold;
      g.lineWidth = 6;
      g.stroke();
      g.fillStyle = pal.floorLight;
      g.beginPath();
      g.arc(cx, cy, 86, 0, TAU);
      g.fill();
      g.fillStyle = pal.wallDark;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        g.fillRect(cx + Math.cos(a) * 74 - 3, cy + Math.sin(a) * 74 - 3, 6, 6);
      }
      g.strokeStyle = pal.wallDark;
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + 30, cy - 40);
      g.moveTo(cx, cy);
      g.lineTo(cx - 52, cy + 10);
      g.stroke();
    } else {
      gear(g, cx - 34, cy - 10, 80, 14, 0.1, pal.wallLight, pal.wallDark);
      gear(g, cx + 70, cy + 64, 46, 10, 0.3, pal.gold, pal.wallDark);
      g.fillStyle = pal.wallDark;
      g.beginPath();
      g.arc(cx - 34, cy - 10, 26, 0, TAU);
      g.arc(cx + 70, cy + 64, 14, 0, TAU);
      g.fill();
    }
  } else if (odd) {
    // Planète à anneaux.
    const gr = g.createRadialGradient(cx - 30, cy - 30, 10, cx, cy, 80);
    gr.addColorStop(0, pal.turquoise);
    gr.addColorStop(1, pal.wallDark);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, 72, 0, TAU);
    g.fill();
    g.strokeStyle = pal.gold;
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(cx, cy, 120, 26, -0.3, 0, TAU);
    g.stroke();
  } else {
    // Rosace de circuits.
    g.strokeStyle = pal.turquoise;
    g.lineWidth = 3;
    for (let r = 40; r <= 110; r += 35) {
      g.beginPath();
      g.arc(cx, cy, r, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40);
      g.lineTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110);
      g.stroke();
      g.fillStyle = pal.red;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110, 5, 0, TAU);
      g.fill();
    }
  }
  g.restore();
}

/** Frise sous le plafond : tuyau riveté, ou bande de néon. */
export function band(g: G, era: ModernEra, x: number, y: number, len: number, h: number, pal: Palette): void {
  if (era === 'steam') {
    g.fillStyle = pal.wallDark;
    g.fillRect(x, y, len, h);
    g.fillStyle = pal.gold;
    g.fillRect(x, y + 3, len, h - 6);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(x, y + 4, len, 2);
    for (let px = x + 10; px < x + len; px += 40) {
      g.fillStyle = pal.wallDark;
      g.fillRect(px, y, 6, h);
    }
    return;
  }
  g.fillStyle = pal.wallDark;
  g.fillRect(x, y, len, h);
  g.fillStyle = pal.turquoise;
  g.fillRect(x, y + h / 2 - 1.5, len, 3);
  g.fillStyle = pal.red;
  for (let px = x + 8; px < x + len; px += 32) g.fillRect(px, y + 2, 10, 3);
}

/** Ornements muraux : manomètres et conduites, ou écrans et hublots. */
export function wallOrnaments(g: G, era: ModernEra, pal: Palette, rand: () => number): void {
  for (const x of [34, 366]) {
    const y = 120 + rand() * 80;
    if (era === 'steam') {
      g.fillStyle = pal.gold;
      g.fillRect(x - 4, 40, 8, 420);
      g.fillStyle = pal.wallDark;
      for (let yy = 70; yy < 460; yy += 70) g.fillRect(x - 6, yy, 12, 6);
      g.fillStyle = pal.wallDark;
      g.beginPath();
      g.arc(x, y, 13, 0, TAU);
      g.fill();
      g.fillStyle = pal.floorLight;
      g.beginPath();
      g.arc(x, y, 9, 0, TAU);
      g.fill();
      g.strokeStyle = pal.red;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 6, y - 4);
      g.stroke();
    } else {
      g.fillStyle = pal.wallDark;
      g.beginPath();
      g.roundRect(x - 10, y - 30, 20, 60, 6);
      g.fill();
      g.fillStyle = pal.turquoise;
      for (let k = 0; k < 4; k++) g.fillRect(x - 6, y - 24 + k * 13, 4 + rand() * 8, 4);
      g.fillStyle = pal.wallDark;
      g.beginPath();
      g.arc(x, 380 + rand() * 60, 14, 0, TAU);
      g.fill();
      g.strokeStyle = pal.turquoise;
      g.lineWidth = 2;
      g.stroke();
    }
  }
}

/** Décor des bords de l'écran : toits et cheminées, ou gratte-ciel et étoiles. */
export function modernTile(era: ModernEra, pal: Palette, scale: number, rand: () => number): HTMLCanvasElement {
  const W = 260;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * scale);
  c.height = Math.ceil(ROOM_H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const sky = g.createLinearGradient(0, 0, 0, ROOM_H);
  sky.addColorStop(0, pal.jungle);
  sky.addColorStop(1, pal.jungleLeaf);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, ROOM_H);
  if (era === 'future') {
    g.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 60; i++) g.fillRect(rand() * W, rand() * ROOM_H, 1.5, 1.5);
  }
  for (let bandI = 0; bandI < 3; bandI++) {
    const base = 230 + bandI * 233;
    for (let i = 0; i < 5; i++) {
      const bx = rand() * W;
      const bw = 22 + rand() * 30;
      const bh = 60 + rand() * 110;
      g.fillStyle = i % 2 ? pal.jungleLeaf2 : pal.jungleLeaf;
      g.fillRect(bx - bw / 2, base - bh, bw, bh + 60);
      if (era === 'steam') {
        // Cheminée qui fume.
        g.fillRect(bx + bw / 4, base - bh - 26, 7, 26);
        g.fillStyle = 'rgba(220,210,200,0.25)';
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.arc(bx + bw / 4 + 4 + k * 6, base - bh - 34 - k * 14, 6 + k * 3, 0, TAU);
          g.fill();
        }
        g.fillStyle = 'rgba(255,200,110,0.55)';
        for (let k = 0; k < 3; k++) g.fillRect(bx - bw / 2 + 5 + k * 8, base - bh + 14, 4, 6);
      } else {
        g.fillStyle = rand() < 0.5 ? 'rgba(95,232,255,0.6)' : 'rgba(255,77,216,0.6)';
        for (let k = 0; k < 6; k++) g.fillRect(bx - bw / 2 + 4, base - bh + 10 + k * 14, bw - 8, 2);
      }
    }
  }
  return c;
}

/** Icônes d'indice propres aux deux ères. Renvoie false si l'icône n'est pas d'elles. */
export function modernHintIcon(g: G, icon: HintIcon): boolean {
  switch (icon) {
    case 'steam':
      g.moveTo(-6, 7);
      g.lineTo(6, 7);
      for (const x of [-4, 0, 4]) {
        g.moveTo(x, 4);
        g.quadraticCurveTo(x - 3, 0, x, -3);
        g.quadraticCurveTo(x + 3, -6, x, -8);
      }
      g.stroke();
      return true;
    case 'pipe':
      g.moveTo(-7, 6);
      g.lineTo(-7, -3);
      g.quadraticCurveTo(-7, -6, -3, -6);
      g.lineTo(7, -6);
      g.moveTo(-3, 6);
      g.lineTo(-3, 0);
      g.lineTo(7, 0);
      g.stroke();
      return true;
    case 'piston':
      g.rect(-7, -6, 5, 12);
      g.moveTo(-2, 0);
      g.lineTo(4, 0);
      g.rect(4, -5, 3, 10);
      g.stroke();
      return true;
    case 'fan':
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        g.moveTo(0, 0);
        g.quadraticCurveTo(Math.cos(a + 0.6) * 8, Math.sin(a + 0.6) * 8, Math.cos(a) * 7, Math.sin(a) * 7);
      }
      g.stroke();
      return true;
    case 'float':
      g.arc(0, 1, 6, 0, TAU);
      g.moveTo(-3, -1);
      g.lineTo(0, -4);
      g.lineTo(3, -1);
      g.stroke();
      return true;
    case 'laser':
      g.moveTo(-7, 6);
      g.lineTo(7, -6);
      g.stroke();
      g.beginPath();
      g.arc(-7, 6, 2.5, 0, TAU);
      g.fill();
      return true;
    case 'sequence':
      g.font = 'bold 9px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('123', 0, 1);
      return true;
    case 'boost':
      for (const x of [-5, 1]) {
        g.moveTo(x, -6);
        g.lineTo(x + 5, 0);
        g.lineTo(x, 6);
      }
      g.stroke();
      return true;
    default:
      return false;
  }
}
