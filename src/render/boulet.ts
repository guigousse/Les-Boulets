/**
 * Le boulet : petite boule de poils brune, ronde et expressive.
 * Contour clair + halo chaud pour se détacher nettement du décor de pierre.
 */
import type { CharacterLook } from '../data/boulets';

export type Mood = 'idle' | 'fast' | 'hit' | 'happy' | 'scared' | 'captive';

export interface BouletLook {
  vx?: number;
  vy?: number;
  spin?: number;
  t?: number;
  mood?: Mood;
  /** Écrasement 0..1 le long de la vitesse (impacts). */
  squash?: number;
  /** Casque et couleur de chevalier. */
  knightColor?: string;
  halo?: boolean;
  /** Direction du regard forcée (captifs qui suivent la bille). */
  lookX?: number;
  lookY?: number;
  /** Apparence unique d'un boulet captif. */
  character?: CharacterLook;
}

const FUR_BASE = '#6e3f1f';
const FUR_LIGHT_BASE = '#9a6136';
const FUR_DARK_BASE = '#3d2210';

export function drawBoulet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: BouletLook = {}): void {
  const vx = look.vx ?? 0;
  const vy = look.vy ?? 0;
  const speed = Math.hypot(vx, vy);
  const t = look.t ?? 0;
  const spin = look.spin ?? 0;
  const mood = look.mood ?? 'idle';
  const ch = look.character;
  const FUR = ch?.fur ?? FUR_BASE;
  const FUR_LIGHT = ch?.furLight ?? FUR_LIGHT_BASE;
  const FUR_DARK = ch?.furDark ?? FUR_DARK_BASE;

  ctx.save();
  ctx.translate(x, y);

  if (look.halo) {
    const g = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.4);
    g.addColorStop(0, 'rgba(255,200,120,0.35)');
    g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Écrasement/étirement selon la vitesse.
  const dir = Math.atan2(vy, vx);
  const stretch = Math.min(0.14, speed / 12000) + (look.squash ?? 0) * -0.25;
  ctx.rotate(dir);
  ctx.scale(1 + stretch, 1 - stretch * 0.8);
  ctx.rotate(-dir);

  // Silhouette propre au personnage.
  if (ch) {
    const [sx, sy] = SHAPE_SCALE[ch.shape];
    ctx.scale(sx, sy);
    outfitBack(ctx, r, ch, t);
  }

  // Fourrure : touffes en couronne, qui tournent avec la bille.
  drawFur(ctx, r, spin, t, ch?.furStyle ?? 'spiky', FUR_DARK);
  // Liseré clair pour la lisibilité.
  ctx.strokeStyle = 'rgba(255,226,180,0.85)';
  ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.stroke();

  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  body.addColorStop(0, FUR_LIGHT);
  body.addColorStop(1, FUR);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
  ctx.fill();

  // Petites mèches internes.
  ctx.strokeStyle = 'rgba(40,20,8,0.45)';
  ctx.lineWidth = Math.max(0.8, r * 0.06);
  for (let i = 0; i < 6; i++) {
    const a = spin * 1 + i * 1.05;
    const rr = r * (0.45 + (i % 3) * 0.15);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    ctx.lineTo(Math.cos(a + 0.25) * (rr + r * 0.18), Math.sin(a + 0.25) * (rr + r * 0.18));
    ctx.stroke();
  }

  if (ch) outfitBody(ctx, r, ch);
  if (look.knightColor) drawHelmet(ctx, r, look.knightColor);

  // Visage : regard dans la direction du mouvement (ou de la cible forcée).
  let lx = look.lookX ?? (speed > 1 ? vx / speed : 0);
  let ly = look.lookY ?? (speed > 1 ? vy / speed : 0.2);
  const ll = Math.hypot(lx, ly) || 1;
  lx /= ll;
  ly /= ll;
  const faceX = lx * r * 0.18;
  const faceY = ly * r * 0.12 - r * 0.05;
  const eyeStyle = ch?.eyes ?? 'round';
  const eyeBase = eyeStyle === 'big' ? 0.36 : eyeStyle === 'tiny' ? 0.2 : 0.28;
  const eyeR = r * (mood === 'fast' || mood === 'scared' ? eyeBase + 0.04 : eyeBase);
  const blink = mood === 'idle' && t % 3.2 < 0.12;
  for (const side of [-1, 1]) {
    const ex = faceX + side * r * 0.33;
    const ey = faceY - r * 0.1;
    if (mood === 'hit' || blink) {
      ctx.strokeStyle = '#1a0d05';
      ctx.lineWidth = r * 0.12;
      ctx.beginPath();
      if (mood === 'hit') {
        ctx.moveTo(ex - eyeR * 0.7, ey - eyeR * 0.5 * side * -1);
        ctx.lineTo(ex + eyeR * 0.1 * side, ey);
        ctx.lineTo(ex - eyeR * 0.7, ey + eyeR * 0.5 * side * -1);
      } else {
        ctx.moveTo(ex - eyeR * 0.8, ey);
        ctx.lineTo(ex + eyeR * 0.8, ey);
      }
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, eyeR, eyeR * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120804';
    const pr = eyeR * (mood === 'scared' ? 0.35 : eyeStyle === 'tiny' ? 0.7 : 0.55);
    ctx.beginPath();
    ctx.arc(ex + lx * eyeR * 0.4, ey + ly * eyeR * 0.4, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex + lx * eyeR * 0.4 - pr * 0.35, ey + ly * eyeR * 0.4 - pr * 0.4, pr * 0.32, 0, Math.PI * 2);
    ctx.fill();
    if (eyeStyle === 'sleepy' && mood !== 'scared' && mood !== 'fast') {
      // Paupière lourde.
      ctx.fillStyle = FUR_DARK;
      ctx.beginPath();
      ctx.ellipse(ex, ey, eyeR * 1.08, eyeR * 1.2, 0, Math.PI, 0);
      ctx.lineTo(ex + eyeR * 1.08, ey + eyeR * 0.05);
      ctx.fill();
    }
  }
  // Sourcils.
  ctx.strokeStyle = FUR_DARK;
  ctx.lineWidth = r * 0.1;
  for (const side of [-1, 1]) {
    const ex = faceX + side * r * 0.33;
    const ey = faceY - r * 0.1 - eyeR * 1.35;
    const tilt = mood === 'fast' ? 0.25 : mood === 'captive' || mood === 'scared' ? -0.3 : 0;
    ctx.beginPath();
    ctx.moveTo(ex - eyeR * 0.7, ey + side * tilt * eyeR);
    ctx.lineTo(ex + eyeR * 0.7, ey - side * tilt * eyeR);
    ctx.stroke();
  }
  // Bouche.
  const mx = faceX;
  const my = faceY + r * 0.38;
  ctx.fillStyle = '#2a0f05';
  ctx.strokeStyle = '#2a0f05';
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  if (mood === 'fast' || mood === 'scared') {
    ctx.ellipse(mx, my, r * 0.14, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'happy') {
    ctx.arc(mx, my - r * 0.08, r * 0.25, 0.1, Math.PI - 0.1);
    ctx.fill();
  } else if (mood === 'captive') {
    ctx.arc(mx, my + r * 0.12, r * 0.15, Math.PI + 0.3, -0.3);
    ctx.stroke();
  } else {
    ctx.arc(mx, my - r * 0.1, r * 0.16, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
  if (ch) outfitFace(ctx, r, ch, faceX, faceY, eyeR);
  ctx.restore();
}

const SHAPE_SCALE: Record<CharacterLook['shape'], [number, number]> = {
  round: [1, 1],
  tall: [0.96, 1.04],
  wide: [1.07, 0.95],
  small: [0.88, 0.88],
};

function drawFur(ctx: CanvasRenderingContext2D, r: number, spin: number, t: number, style: CharacterLook['furStyle'], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (style === 'curly') {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * Math.PI * 2;
      const cx = Math.cos(a) * r * 0.92;
      const cy = Math.sin(a) * r * 0.92;
      ctx.moveTo(cx + r * 0.26, cy);
      ctx.arc(cx, cy, r * 0.26, 0, Math.PI * 2);
    }
    ctx.fill();
    return;
  }
  const tufts = style === 'soft' ? 30 : style === 'shaggy' ? 13 : 18;
  for (let i = 0; i < tufts; i++) {
    const a = spin + (i / tufts) * Math.PI * 2;
    const len = style === 'soft' ? 1.1 : style === 'shaggy' ? 1.18 + ((i * 7) % 5) * 0.06 : 1.22;
    const wob = 1 + Math.sin(t * 9 + i * 1.7) * 0.06;
    const a0 = a - Math.PI / tufts;
    const a1 = a + Math.PI / tufts;
    ctx.lineTo(Math.cos(a0) * r * 0.92, Math.sin(a0) * r * 0.92);
    ctx.lineTo(Math.cos(a) * r * len * wob, Math.sin(a) * r * len * wob);
    ctx.lineTo(Math.cos(a1) * r * 0.92, Math.sin(a1) * r * 0.92);
  }
  ctx.closePath();
  ctx.fill();
}

function feather(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, rot: number, color: string, tip?: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, w, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  if (tip) {
    ctx.fillStyle = tip;
    ctx.beginPath();
    ctx.ellipse(0, -len * 0.85, w * 0.8, len * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(0.6, w * 0.2);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -len * 0.95);
  ctx.stroke();
  ctx.restore();
}

/** Éléments de tenue placés derrière la tête. */
function outfitBack(ctx: CanvasRenderingContext2D, r: number, ch: CharacterLook, t: number): void {
  const a = ch.accent;
  switch (ch.outfit) {
    case 'plumes': {
      const cols = [a, '#d8402a', '#ffc23a', '#d8402a', a];
      for (let i = 0; i < 5; i++) {
        const rot = (i - 2) * 0.36;
        feather(ctx, Math.sin(rot) * r * 0.4, -r * 0.55, r * 1.25, r * 0.2, rot, cols[i]!, '#1a3a5a');
      }
      break;
    }
    case 'sun-crown': {
      ctx.fillStyle = a;
      ctx.beginPath();
      const n = 14;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + t * 0.3;
        const a0 = ang - 0.13;
        const a1 = ang + 0.13;
        ctx.moveTo(Math.cos(a0) * r * 1.05, Math.sin(a0) * r * 1.05);
        ctx.lineTo(Math.cos(ang) * r * 1.6, Math.sin(ang) * r * 1.6);
        ctx.lineTo(Math.cos(a1) * r * 1.05, Math.sin(a1) * r * 1.05);
      }
      ctx.fill();
      break;
    }
    case 'quetzal':
      feather(ctx, r * 0.35, -r * 0.7, r * 1.25, r * 0.2, 0.7, a, '#1f6ac0');
      feather(ctx, r * 0.15, -r * 0.75, r * 1.0, r * 0.17, 0.35, '#7ad84a');
      break;
    case 'warrior':
      feather(ctx, -r * 0.45, -r * 0.65, r * 1.2, r * 0.2, -0.45, '#f6efe0', '#2a1a10');
      break;
    case 'antenna':
      ctx.strokeStyle = '#c8d0e0';
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.8);
      ctx.lineTo(r * 0.2, -r * 1.55);
      ctx.stroke();
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(r * 0.2, -r * 1.6, r * 0.18 * (1 + Math.sin(t * 6) * 0.15), 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'nemes': {
      // Pans de la coiffe qui tombent derrière les joues.
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.2);
      ctx.lineTo(-r * 1.25, r * 0.9);
      ctx.lineTo(r * 1.25, r * 0.9);
      ctx.lineTo(r * 0.95, -r * 0.2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

/** Tenue portée sur le corps (sous le visage). */
function outfitBody(ctx: CanvasRenderingContext2D, r: number, ch: CharacterLook): void {
  const a = ch.accent;
  const line = Math.max(1, r * 0.08);
  ctx.lineWidth = line;
  ctx.strokeStyle = 'rgba(20,10,4,0.7)';
  switch (ch.outfit) {
    case 'plumes':
    case 'warrior': {
      ctx.fillStyle = ch.outfit === 'plumes' ? '#ffc23a' : a;
      ctx.beginPath();
      ctx.rect(-r * 0.9, -r * 0.72, r * 1.8, r * 0.24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ch.outfit === 'plumes' ? a : '#f6efe0';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.rect(i * r * 0.34 - r * 0.07, -r * 0.67, r * 0.14, r * 0.14);
        ctx.fill();
      }
      break;
    }
    case 'jaguar': {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.02, Math.PI + 0.35, -0.35);
      ctx.quadraticCurveTo(0, -r * 0.62, Math.cos(Math.PI + 0.35) * r * 1.02, Math.sin(Math.PI + 0.35) * r * 1.02);
      ctx.fill();
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * r * 0.62, -r * 0.92, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f3c9a0';
        ctx.beginPath();
        ctx.arc(s * r * 0.62, -r * 0.92, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = a;
      }
      ctx.fillStyle = '#2a1a0a';
      for (const [sx, sy] of [[-0.45, -0.75], [0, -0.85], [0.42, -0.72], [-0.2, -0.68], [0.22, -0.88], [-0.7, -0.48], [0.7, -0.5]] as const) {
        ctx.beginPath();
        ctx.arc(sx * r, sy * r, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'jade':
      necklace(ctx, r, a, 9);
      break;
    case 'poncho': {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
      ctx.clip();
      const y0 = r * 0.42;
      ctx.fillStyle = a;
      ctx.fillRect(-r * 1.1, y0, r * 2.2, r);
      ctx.strokeStyle = '#ffc23a';
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) ctx.lineTo(-r + i * r * 0.2, y0 + r * 0.2 + (i % 2 ? r * 0.1 : -r * 0.04));
      ctx.stroke();
      ctx.strokeStyle = '#2fb5a3';
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) ctx.lineTo(-r + i * r * 0.2, y0 + r * 0.42 + (i % 2 ? r * 0.1 : -r * 0.04));
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'priest': {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.62);
      ctx.lineTo(0, -r * 1.95);
      ctx.lineTo(r * 0.62, -r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffc23a';
      ctx.fillRect(-r * 0.66, -r * 0.74, r * 1.32, r * 0.16);
      for (const [dx, dy] of [[0, -1.5], [-0.18, -1.1], [0.18, -1.1]] as const) {
        ctx.beginPath();
        ctx.arc(dx * r, dy * r, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'sun-crown':
      ctx.fillStyle = '#d8402a';
      ctx.beginPath();
      ctx.arc(0, -r * 0.66, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'nemes': {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 1.0, Math.PI + 0.15, -0.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e0b030';
      ctx.lineWidth = r * 0.09;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(0, -r * 0.1, r * (0.45 + i * 0.16), Math.PI + 0.25, -0.25);
        ctx.stroke();
      }
      break;
    }
    case 'scarab':
      necklace(ctx, r, '#e0b030', 11);
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.86, r * 0.16, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'hood': {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.moveTo(-r * 1.02, r * 0.2);
      ctx.arc(0, 0, r * 1.04, Math.PI - 0.2, -Math.PI / 2 - 0.3);
      ctx.lineTo(r * 0.1, -r * 1.55);
      ctx.arc(0, 0, r * 1.04, -Math.PI / 2 + 0.2, 0.2);
      ctx.quadraticCurveTo(r * 0.75, -r * 0.75, 0, -r * 0.78);
      ctx.quadraticCurveTo(-r * 0.75, -r * 0.75, -r * 1.02, r * 0.2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'crown': {
      ctx.fillStyle = '#ffc23a';
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.65);
      ctx.lineTo(-r * 0.65, -r * 1.25);
      ctx.lineTo(-r * 0.3, -r * 0.95);
      ctx.lineTo(0, -r * 1.4);
      ctx.lineTo(r * 0.3, -r * 0.95);
      ctx.lineTo(r * 0.65, -r * 1.25);
      ctx.lineTo(r * 0.6, -r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(0, -r * 0.85, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'jester':
      for (const s of [-1, 1]) {
        ctx.fillStyle = s < 0 ? a : '#ffc23a';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.62);
        ctx.quadraticCurveTo(s * r * 0.6, -r * 1.6, s * r * 1.25, -r * 1.05);
        ctx.quadraticCurveTo(s * r * 0.7, -r * 0.9, s * r * 0.8, -r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.arc(s * r * 1.25, -r * 1.05, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'tophat':
      ctx.fillStyle = a;
      ctx.fillRect(-r * 0.75, -r * 0.85, r * 1.5, r * 0.16);
      ctx.fillRect(-r * 0.45, -r * 1.65, r * 0.9, r * 0.85);
      ctx.fillStyle = '#b87333';
      ctx.fillRect(-r * 0.45, -r * 1.0, r * 0.9, r * 0.14);
      break;
    case 'goggles':
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-r * 0.95, -r * 0.7, r * 1.9, r * 0.16);
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#b87333';
        ctx.beginPath();
        ctx.arc(s * r * 0.35, -r * 0.65, r * 0.27, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9fe0ff';
        ctx.beginPath();
        ctx.arc(s * r * 0.35, -r * 0.65, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'antenna':
      ctx.fillStyle = '#c8d0e0';
      ctx.fillRect(-r * 0.95, -r * 0.2, r * 0.18, r * 0.4);
      ctx.fillRect(r * 0.77, -r * 0.2, r * 0.18, r * 0.4);
      break;
    case 'knight':
      drawHelmet(ctx, r, a);
      break;
    default:
      break;
  }
}

function necklace(ctx: CanvasRenderingContext2D, r: number, color: string, n: number): void {
  for (let i = 0; i < n; i++) {
    const ang = Math.PI * 0.2 + (i / (n - 1)) * Math.PI * 0.6;
    ctx.fillStyle = i % 2 ? color : '#ffc23a';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * r * 0.78, Math.sin(ang) * r * 0.78, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Détails posés sur le visage (bijoux, peintures, visière). */
function outfitFace(ctx: CanvasRenderingContext2D, r: number, ch: CharacterLook, fx: number, fy: number, eyeR: number): void {
  const a = ch.accent;
  switch (ch.outfit) {
    case 'jade':
    case 'quetzal':
      for (const s of [-1, 1]) {
        ctx.fillStyle = ch.outfit === 'jade' ? a : '#2fb5a3';
        ctx.strokeStyle = '#ffc23a';
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.beginPath();
        ctx.arc(s * r * 0.95, r * 0.12, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'warrior':
      ctx.strokeStyle = '#d8402a';
      ctx.lineWidth = r * 0.08;
      for (const s of [-1, 1])
        for (const k of [0, 1]) {
          ctx.beginPath();
          ctx.moveTo(fx + s * r * 0.5, fy + r * 0.2 + k * r * 0.14);
          ctx.lineTo(fx + s * r * 0.78, fy + r * 0.2 + k * r * 0.14);
          ctx.stroke();
        }
      break;
    case 'kohl':
      ctx.strokeStyle = '#120804';
      ctx.lineWidth = r * 0.08;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(fx + s * (r * 0.33 + eyeR), fy - r * 0.1);
        ctx.lineTo(fx + s * (r * 0.33 + eyeR * 1.8), fy - r * 0.18);
        ctx.stroke();
      }
      ctx.fillStyle = '#e0b030';
      ctx.beginPath();
      ctx.arc(r * 0.95, r * 0.2, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'visor':
      ctx.fillStyle = a;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.roundRect(fx - r * 0.85, fy - r * 0.1 - eyeR * 1.2, r * 1.7, eyeR * 2.4, r * 0.2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#c8d0e0';
      ctx.lineWidth = r * 0.08;
      ctx.stroke();
      break;
    default:
      break;
  }
}

function drawHelmet(ctx: CanvasRenderingContext2D, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = r * 0.08;
  ctx.beginPath();
  ctx.arc(0, -r * 0.15, r * 0.98, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineTo(r * 0.9, -r * 0.35);
  ctx.lineTo(-r * 0.9, -r * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Plumet.
  ctx.fillStyle = '#e8473c';
  ctx.beginPath();
  ctx.ellipse(r * 0.1, -r * 1.2, r * 0.18, r * 0.42, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Icône de boulet pour l'interface DOM (data URL), mise en cache. */
const iconCache = new Map<string, string>();
export function bouletIcon(size: number, mood: Mood = 'happy', knightColor?: string, grey = false): string {
  const key = `${size}|${mood}|${knightColor ?? ''}|${grey}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  const px = size * 2;
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  if (grey) ctx.filter = 'grayscale(1) brightness(0.45)';
  drawBoulet(ctx, px / 2, px / 2 + (knightColor ? px * 0.08 : 0), px * 0.33, { mood, knightColor, t: 1 });
  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}

/**
 * Sprite d'un boulet unique (canvas mis en cache), pour l'interface.
 * En silhouette, seule la forme (corps et tenue) se devine.
 */
const spriteCache = new Map<string, HTMLCanvasElement>();
export function bouletSprite(size: number, look: CharacterLook | undefined, opts: { mood?: Mood; silhouette?: boolean } = {}): HTMLCanvasElement | null {
  const mood = opts.mood ?? 'happy';
  const key = `${size}|${mood}|${opts.silhouette ? 1 : 0}|${JSON.stringify(look ?? null)}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const px = size * 2;
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (!opts.silhouette) {
    drawBoulet(ctx, px / 2, px * 0.57, px * 0.26, { mood, character: look, t: 1, lookY: 0.3, lookX: 0 });
  } else {
    // Forme pleine, puis un liseré clair autour d'une ombre sombre.
    const tint = (color: string): HTMLCanvasElement => {
      const m = document.createElement('canvas');
      m.width = m.height = px;
      const g = m.getContext('2d')!;
      drawBoulet(g, px / 2, px * 0.57, px * 0.26, { mood, character: look, t: 1, lookY: 0.3, lookX: 0 });
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = color;
      g.fillRect(0, 0, px, px);
      return m;
    };
    const rim = tint('rgba(255,226,170,0.75)');
    const d = Math.max(1.5, px * 0.025);
    for (let k = 0; k < 8; k++) ctx.drawImage(rim, Math.cos((k / 8) * Math.PI * 2) * d, Math.sin((k / 8) * Math.PI * 2) * d);
    ctx.drawImage(tint('#22170f'), 0, 0);
  }
  spriteCache.set(key, c);
  return c;
}

const portraitCache = new Map<string, string>();
/** Portrait (data URL) pour les écrans DOM. */
export function bouletPortrait(size: number, look: CharacterLook | undefined, opts: { mood?: Mood; silhouette?: boolean } = {}): string {
  const key = `${size}|${opts.mood ?? 'happy'}|${opts.silhouette ? 1 : 0}|${JSON.stringify(look ?? null)}`;
  const hit = portraitCache.get(key);
  if (hit) return hit;
  const url = bouletSprite(size, look, opts)?.toDataURL() ?? '';
  portraitCache.set(key, url);
  return url;
}
