/**
 * Éléments de l'ère aztèque (refonte) : des pièces de flipper nettes,
 * lisibles d'un coup d'œil. Bumper à chapeau de soleil, cibles-stèles
 * (glyphe, flamme) et cristaux de jade.
 */
import type { Bumper, Target } from '../game/entities';
import type { Palette } from './ambience';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const JADE = '#2fa884';
const JADE_DARK = '#0f3a2e';
const GOLD = '#f2c14e';
const GOLD_DARK = '#8a5a14';
const STONE = '#8c7a5e';
const STONE_DARK = '#3a3022';
const INK = '#140d06';

/** Bumper : jupe de jade crantée, chapeau d'or gravé d'un soleil, gemme au centre. */
export function popBumper(g: G, b: Bumper, t: number): void {
  const f = b.flash > 0 ? b.flash / 0.18 : 0;
  const r = b.r;
  g.save();
  g.translate(b.x, b.y);
  // Ombre.
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.arc(3, 5, r + 3, 0, TAU);
  g.fill();
  // Jupe crantée.
  g.fillStyle = INK;
  g.beginPath();
  g.arc(0, 0, r + 3, 0, TAU);
  g.fill();
  g.fillStyle = f > 0 ? '#7af0c8' : JADE;
  g.beginPath();
  g.arc(0, 0, r + 1, 0, TAU);
  g.fill();
  g.fillStyle = JADE_DARK;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + t * 0.0;
    g.beginPath();
    g.arc(Math.cos(a) * (r - 1), Math.sin(a) * (r - 1), 2.2, 0, TAU);
    g.fill();
  }
  // Chapeau.
  const cr = r * 0.72 * (1 + f * 0.08);
  const cap = g.createRadialGradient(-cr * 0.35, -cr * 0.4, 1, 0, 0, cr);
  cap.addColorStop(0, f > 0 ? '#fffbe6' : '#ffe9a8');
  cap.addColorStop(0.55, f > 0 ? '#ffe27a' : GOLD);
  cap.addColorStop(1, GOLD_DARK);
  g.fillStyle = cap;
  g.beginPath();
  g.arc(0, 0, cr, 0, TAU);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.stroke();
  // Soleil gravé : 8 rayons.
  g.strokeStyle = 'rgba(90,50,10,0.7)';
  g.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.beginPath();
    g.moveTo(Math.cos(a) * cr * 0.42, Math.sin(a) * cr * 0.42);
    g.lineTo(Math.cos(a) * cr * 0.8, Math.sin(a) * cr * 0.8);
    g.stroke();
  }
  // Gemme.
  g.fillStyle = f > 0 ? '#ffffff' : '#3fd6c0';
  g.beginPath();
  g.arc(0, 0, cr * 0.3, 0, TAU);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath();
  g.arc(-cr * 0.1, -cr * 0.1, cr * 0.09, 0, TAU);
  g.fill();
  // Onde de choc au contact.
  if (f > 0) {
    g.strokeStyle = `rgba(255,236,160,${f})`;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, r + 4 + 12 * (1 - f), 0, TAU);
    g.stroke();
  }
  g.restore();
}

function halo(g: G, x: number, y: number, r: number, color: string): void {
  const h = g.createRadialGradient(x, y, 2, x, y, r);
  h.addColorStop(0, color);
  h.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = h;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

/** Stèle : pierre à bord d'or ; le motif s'illumine quand la cible est allumée. */
function stele(g: G, lit: boolean): void {
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.roundRect(-14, -13, 32, 32, 6);
  g.fill();
  const body = g.createLinearGradient(0, -16, 0, 16);
  body.addColorStop(0, lit ? '#c9a46a' : STONE);
  body.addColorStop(1, lit ? '#7a5a30' : STONE_DARK);
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(-16, -16, 32, 32, 6);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.stroke();
  g.strokeStyle = lit ? GOLD : '#b89a5a';
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(-12.5, -12.5, 25, 25, 4);
  g.stroke();
}

/** Cible-stèle à glyphe solaire (spirale). */
export function glyphTarget(g: G, tg: Target, t: number): void {
  const lit = tg.lit;
  if (lit) halo(g, tg.x, tg.y, 42, 'rgba(255,210,90,0.55)');
  g.save();
  g.translate(tg.x, tg.y);
  stele(g, lit);
  const pulse = 0.5 + Math.sin(t * 5 + tg.x) * 0.5;
  g.strokeStyle = lit ? '#fff3c0' : `rgba(63,214,192,${0.55 + pulse * 0.4})`;
  g.lineWidth = 2.5;
  g.lineCap = 'round';
  g.beginPath();
  for (let a = 0; a < TAU * 1.6; a += 0.2) {
    const rr = 1.5 + a * 1.25;
    const x = Math.cos(a + (lit ? t * 2 : 0)) * rr;
    const y = Math.sin(a + (lit ? t * 2 : 0)) * rr;
    if (a === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.restore();
}

/** Cible-stèle à flamme : la flamme vit une fois allumée. */
export function flameTarget(g: G, tg: Target, t: number): void {
  const lit = tg.lit;
  if (lit) halo(g, tg.x, tg.y - 6, 46, 'rgba(255,140,40,0.55)');
  g.save();
  g.translate(tg.x, tg.y);
  stele(g, lit);
  const k = lit ? 1 + Math.sin(t * 18 + tg.x) * 0.08 : 0.8;
  const pulse = 0.5 + Math.sin(t * 5 + tg.x) * 0.5;
  g.fillStyle = lit ? '#ff7a1a' : `rgba(255,140,60,${0.35 + pulse * 0.35})`;
  g.beginPath();
  g.moveTo(0, -11 * k);
  g.bezierCurveTo(8 * k, -2, 7, 8, 0, 9);
  g.bezierCurveTo(-7, 8, -8 * k, -2, 0, -11 * k);
  g.fill();
  if (lit) {
    g.fillStyle = '#ffe27a';
    g.beginPath();
    g.moveTo(0, -4 * k);
    g.bezierCurveTo(4, 1, 3.5, 7, 0, 7.5);
    g.bezierCurveTo(-3.5, 7, -4, 1, 0, -4 * k);
    g.fill();
  }
  g.restore();
}

/** Cristal de jade taillé ; terne éteint, éclatant allumé. */
export function crystalTarget(g: G, tg: Target, t: number): void {
  const lit = tg.lit;
  if (lit) halo(g, tg.x, tg.y, 44, 'rgba(90,255,200,0.5)');
  g.save();
  g.translate(tg.x, tg.y);
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(2, 15, 13, 5, 0, 0, TAU);
  g.fill();
  const pulse = 0.5 + Math.sin(t * 5 + tg.x) * 0.5;
  const top = lit ? '#b8ffe8' : '#5fae96';
  const mid = lit ? '#3ff0b8' : '#2a7a64';
  const low = lit ? '#14a07a' : '#13402f';
  const pts: [number, number][] = [[0, -18], [12, -6], [10, 12], [0, 17], [-10, 12], [-12, -6]];
  g.fillStyle = mid;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 2.2;
  g.stroke();
  // Facettes.
  g.fillStyle = top;
  g.beginPath();
  g.moveTo(0, -18);
  g.lineTo(12, -6);
  g.lineTo(0, -2);
  g.lineTo(-12, -6);
  g.closePath();
  g.fill();
  g.fillStyle = low;
  g.beginPath();
  g.moveTo(0, -2);
  g.lineTo(10, 12);
  g.lineTo(0, 17);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(10,30,20,0.6)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, -2);
  g.lineTo(0, 17);
  g.stroke();
  // Éclat.
  g.fillStyle = `rgba(255,255,255,${lit ? 0.9 : 0.25 + pulse * 0.35})`;
  g.beginPath();
  g.moveTo(-6, -9);
  g.lineTo(-3, -12);
  g.lineTo(-2, -7);
  g.closePath();
  g.fill();
  g.restore();
}

/** Les cibles de l'ère aztèque dessinées par ce module. */
export const AZTEC_TARGETS = new Set(['glyph', 'flame', 'crystal']);

export function aztecTarget(g: G, tg: Target, t: number, _pal: Palette): void {
  if (tg.variant === 'flame') flameTarget(g, tg, t);
  else if (tg.variant === 'crystal') crystalTarget(g, tg, t);
  else glyphTarget(g, tg, t);
}
