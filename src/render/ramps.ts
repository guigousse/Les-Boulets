/**
 * Rampes surélevées, rails métalliques et boutons secrets.
 *
 * Une rampe se lit comme un ouvrage posé AU-DESSUS du plateau : ombre portée
 * décalée, flancs sombres, chaussée claire où défilent des chevrons vers la
 * sortie. Sa bouche, au ras du plateau, est annoncée par trois flèches
 * lumineuses qui clignotent en cascade (comme les inserts d'un vrai flipper).
 * Un rail, c'est deux fils de métal tenus par des traverses.
 */
import type { Ramp, Target } from '../game/entities';
import type { Palette } from './ambience';
import type { Kind } from './decor';

const TAU = Math.PI * 2;
type C = CanvasRenderingContext2D;

/** Chaussée de la rampe, par ère : flanc, surface, reflet. */
const DECK: Record<Kind, { side: string; top: string; shine: string; lamp: string }> = {
  aztec: { side: '#5a3c1c', top: '#c99a4e', shine: '#ffe0a0', lamp: '255,200,80' },
  egypt: { side: '#6a4a20', top: '#e2bd74', shine: '#fff0c0', lamp: '90,210,255' },
  medieval: { side: '#33363c', top: '#8f939b', shine: '#e4e8ee', lamp: '255,170,70' },
  steam: { side: '#4a2810', top: '#c27a3c', shine: '#ffd2a0', lamp: '255,190,90' },
  future: { side: 'rgba(20,60,90,0.9)', top: 'rgba(70,200,255,0.42)', shine: '#c8f6ff', lamp: '120,240,255' },
};

/** Point et direction à la distance `d` le long du tracé. */
function along(pts: number[], d: number): { x: number; y: number; a: number } {
  let left = d;
  for (let k = 2; k < pts.length; k += 2) {
    const ax = pts[k - 2]!;
    const ay = pts[k - 1]!;
    const seg = Math.hypot(pts[k]! - ax, pts[k + 1]! - ay);
    if (left <= seg || k === pts.length - 2) {
      const t = seg ? Math.min(1, left / seg) : 0;
      return { x: ax + (pts[k]! - ax) * t, y: ay + (pts[k + 1]! - ay) * t, a: Math.atan2(pts[k + 1]! - ay, pts[k]! - ax) };
    }
    left -= seg;
  }
  return { x: pts[0]!, y: pts[1]!, a: 0 };
}

/** Bouche et flèches d'approche : dessinées au ras du plateau, sous les éléments. */
export function drawRampMouth(ctx: C, r: Ramp, kind: Kind, time: number): void {
  const deck = DECK[kind];
  const ca = Math.cos(r.entry);
  const sa = Math.sin(r.entry);
  // Trois flèches lumineuses en cascade, pointées vers la bouche.
  for (let i = 0; i < 3; i++) {
    const dist = 38 + i * 20;
    const x = r.x - ca * dist;
    const y = r.y - sa * dist;
    const phase = (time * 2.2 - i * 0.33) % 1;
    const on = r.flash > 0 ? 1 : phase < 0.45 ? 1 - phase / 0.45 : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r.entry);
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -9);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 9);
    ctx.closePath();
    ctx.fillStyle = `rgba(${r.miss > 0 ? '255,80,60' : deck.lamp},${0.22 + on * 0.7})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

interface Sample {
  x: number;
  y: number;
  /** Normale unitaire (gauche du sens de marche). */
  nx: number;
  ny: number;
  a: number;
  /** Hauteur 0..1 au-dessus du plateau. */
  h: number;
  d: number;
}

/** Échantillonne le tracé tous les `step` px, avec la hauteur de chaque point. */
function sample(r: Ramp, step = 5): Sample[] {
  const pts = r.path;
  const len = r.length;
  const out: Sample[] = [];
  for (let d = 0; ; d = Math.min(len, d + step)) {
    const p = along(pts, d);
    out.push({ x: p.x, y: p.y, nx: -Math.sin(p.a), ny: Math.cos(p.a), a: p.a, h: r.height(d, len), d });
    if (d >= len) break;
  }
  return out;
}

/** Décalage de l'ombre au sol pour une hauteur `h` (lumière en haut à gauche). */
const SHADOW_X = 17;
const SHADOW_Y = 27;
/** Grossissement de la chaussée au sommet (plus proche du joueur). */
const NEAR = 0.3;

/** Ruban de largeur variable : `w(s)` demi-largeur, (`dx`, `dy`)(s) décalage. */
function ribbon(ctx: C, ss: Sample[], w: (s: Sample) => number, dx: (s: Sample) => number = () => 0, dy: (s: Sample) => number = () => 0): void {
  ctx.beginPath();
  for (const s of ss) ctx.lineTo(s.x + dx(s) + s.nx * w(s), s.y + dy(s) + s.ny * w(s));
  for (let i = ss.length - 1; i >= 0; i--) {
    const s = ss[i]!;
    ctx.lineTo(s.x + dx(s) - s.nx * w(s), s.y + dy(s) - s.ny * w(s));
  }
  ctx.closePath();
}

/** Piliers : des poteaux relient le tablier à son ombre là où il est haut. */
function pillars(ctx: C, ss: Sample[], half: (s: Sample) => number, color: string): void {
  ctx.lineCap = 'butt';
  let next = 30;
  for (const s of ss) {
    if (s.d < next) continue;
    next = s.d + 52;
    if (s.h < 0.45) continue;
    const ox = s.h * SHADOW_X;
    const oy = s.h * SHADOW_Y;
    for (const side of [-1, 1]) {
      const x = s.x + s.nx * half(s) * side * 0.8;
      const y = s.y + s.ny * half(s) * side * 0.8;
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ox, y + oy);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
}

/** Le tracé surélevé : dessiné au-dessus des éléments (le boulet passe dessous). */
export function drawRampDeck(ctx: C, r: Ramp, kind: Kind, pal: Palette, time: number, ridden: boolean): void {
  const deck = DECK[kind];
  const pts = r.path;
  const ss = sample(r);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Un peu transparente quand le boulet roule dessous : il reste lisible.
  const alpha = ridden ? 1 : 0.9;
  ctx.globalAlpha = alpha;
  if (r.style === 'rail') {
    drawRail(ctx, ss, deck);
  } else {
    const half = (s: Sample): number => 14 * (1 + s.h * NEAR);
    // Ombre portée : de plus en plus loin, et diffuse, à mesure que la rampe monte.
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ribbon(ctx, ss, (s) => half(s) + s.h * 3, (s) => s.h * SHADOW_X, (s) => s.h * SHADOW_Y);
    ctx.fill();
    pillars(ctx, ss, half, deck.side);
    // Épaisseur du tablier : un flanc sombre visible sous la chaussée.
    ctx.fillStyle = deck.side;
    ribbon(ctx, ss, (s) => half(s) + 3, () => 0, (s) => 2 + s.h * 8);
    ctx.fill();
    ribbon(ctx, ss, (s) => half(s) + 2);
    ctx.fill();
    // Chaussée.
    ctx.fillStyle = deck.top;
    ribbon(ctx, ss, half);
    ctx.fill();
    // Ombrage : la chaussée s'assombrit là où elle plonge vers le plateau,
    // s'éclaire au sommet (plus proche de la lumière).
    for (let i = 1; i < ss.length; i++) {
      const s0 = ss[i - 1]!;
      const s1 = ss[i]!;
      const h = (s0.h + s1.h) / 2;
      const dark = (1 - h) * 0.42;
      const lightK = Math.max(0, h - 0.6) * 0.35;
      ctx.fillStyle = dark > lightK ? `rgba(0,0,0,${dark})` : `rgba(255,255,255,${lightK})`;
      ctx.beginPath();
      ctx.moveTo(s0.x + s0.nx * half(s0), s0.y + s0.ny * half(s0));
      ctx.lineTo(s1.x + s1.nx * half(s1), s1.y + s1.ny * half(s1));
      ctx.lineTo(s1.x - s1.nx * half(s1), s1.y - s1.ny * half(s1));
      ctx.lineTo(s0.x - s0.nx * half(s0), s0.y - s0.ny * half(s0));
      ctx.closePath();
      ctx.fill();
    }
    // Bordures : garde-corps clair d'un côté, ombre propre de l'autre.
    ctx.lineWidth = 2;
    ctx.strokeStyle = deck.shine;
    ctx.globalAlpha = alpha * 0.7;
    ctx.beginPath();
    for (const s of ss) ctx.lineTo(s.x - s.nx * (half(s) - 2), s.y - s.ny * (half(s) - 2));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    for (const s of ss) ctx.lineTo(s.x + s.nx * (half(s) - 1.5), s.y + s.ny * (half(s) - 1.5));
    ctx.stroke();
    ctx.globalAlpha = alpha;
    // Chevrons qui défilent vers la sortie, à l'échelle du tablier.
    const len = r.length;
    const step = 30;
    const shift = (time * 60) % step;
    ctx.fillStyle = `rgba(${deck.lamp},${r.flash > 0 ? 0.9 : 0.5})`;
    for (let d = 26 + shift; d < len - 18; d += step) {
      const p = along(pts, d);
      const k = 1 + r.height(d, len) * NEAR;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.scale(k, k);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -8);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-4, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Lèvre de la bouche : l'ouverture sombre où le boulet s'engouffre.
    ctx.save();
    ctx.translate(pts[0]!, pts[1]!);
    ctx.rotate(r.entry);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 17, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 17, Math.PI / 2, -Math.PI / 2);
    ctx.stroke();
    ctx.restore();
  }
  // Sortie : un petit bec qui verse le boulet sur le plateau.
  const n = pts.length;
  ctx.fillStyle = pal.gold;
  ctx.beginPath();
  ctx.arc(pts[n - 2]!, pts[n - 1]!, r.style === 'rail' ? 5 : 7, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawRail(ctx: C, ss: Sample[], deck: (typeof DECK)[Kind]): void {
  const half = (s: Sample): number => 9 * (1 + s.h * NEAR);
  const wire = (side: number, ox: (s: Sample) => number, oy: (s: Sample) => number): void => {
    ctx.beginPath();
    for (const s of ss) ctx.lineTo(s.x + ox(s) + s.nx * half(s) * side, s.y + oy(s) + s.ny * half(s) * side);
  };
  // Ombres des deux fils, qui s'éloignent avec la hauteur.
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    wire(side, (s) => 3 + s.h * SHADOW_X, (s) => 4 + s.h * SHADOW_Y);
    ctx.stroke();
  }
  pillars(ctx, ss, half, '#3a3a42');
  // Traverses.
  ctx.strokeStyle = deck.side;
  let next = 8;
  for (const s of ss) {
    if (s.d < next) continue;
    next = s.d + 22;
    const w = half(s) + 2;
    ctx.lineWidth = 3 * (1 + s.h * NEAR);
    ctx.beginPath();
    ctx.moveTo(s.x - s.nx * w, s.y - s.ny * w);
    ctx.lineTo(s.x + s.nx * w, s.y + s.ny * w);
    ctx.stroke();
  }
  // Fils : corps sombre puis reflet, plus épais au sommet.
  const zero = (): number => 0;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#2a2a30';
    ctx.lineWidth = 5;
    wire(side, zero, zero);
    ctx.stroke();
    ctx.strokeStyle = '#e8ecf2';
    ctx.lineWidth = 2.2;
    wire(side, zero, zero);
    ctx.stroke();
  }
}

/**
 * Bouton secret : une pierre marquée d'une fêlure, presque fondue dans le sol.
 * Un éclat la trahit toutes les quelques secondes. Trouvé, il brille d'or.
 */
export function drawSecret(ctx: C, t: Target, pal: Palette, time: number): void {
  ctx.save();
  ctx.translate(t.x, t.y);
  if (t.lit) {
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    g.addColorStop(0, 'rgba(255,220,120,0.8)');
    g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(time * 0.8);
    ctx.fillStyle = pal.gold;
    starPath(ctx, 11, 5);
    ctx.fill();
    ctx.strokeStyle = '#3a1d0c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    return;
  }
  // Dalle à peine plus sombre que le sol, et sa fêlure.
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(-2, 1);
  ctx.lineTo(1, -4);
  ctx.lineTo(6, 3);
  ctx.stroke();
  // L'éclat qui le trahit (toutes les 4 s, décalé selon la position).
  const ph = (time + t.x * 0.013 + t.y * 0.007) % 4;
  if (ph < 0.5) {
    const k = Math.sin((ph / 0.5) * Math.PI);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,235,170,${0.7 * k})`;
    ctx.rotate(ph);
    starPath(ctx, 4 + k * 8, 1.5);
    ctx.fill();
  }
  ctx.restore();
}

function starPath(ctx: C, R: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const rad = i % 2 ? r : R;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
}
