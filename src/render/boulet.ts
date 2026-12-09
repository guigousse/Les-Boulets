/**
 * Le boulet : petite boule de poils brune, ronde et expressive.
 * Contour clair + halo chaud pour se détacher nettement du décor de pierre.
 */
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
}

const FUR = '#6e3f1f';
const FUR_LIGHT = '#9a6136';
const FUR_DARK = '#3d2210';

export function drawBoulet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: BouletLook = {}): void {
  const vx = look.vx ?? 0;
  const vy = look.vy ?? 0;
  const speed = Math.hypot(vx, vy);
  const t = look.t ?? 0;
  const spin = look.spin ?? 0;
  const mood = look.mood ?? 'idle';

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
  const stretch = Math.min(0.22, speed / 9000) + (look.squash ?? 0) * -0.25;
  ctx.rotate(dir);
  ctx.scale(1 + stretch, 1 - stretch * 0.8);
  ctx.rotate(-dir);

  // Fourrure : touffes en couronne, qui tournent avec la bille.
  const tufts = 18;
  ctx.fillStyle = FUR_DARK;
  ctx.beginPath();
  for (let i = 0; i < tufts; i++) {
    const a = spin + (i / tufts) * Math.PI * 2;
    const wob = 1 + Math.sin(t * 9 + i * 1.7) * 0.06;
    const a0 = a - Math.PI / tufts;
    const a1 = a + Math.PI / tufts;
    ctx.lineTo(Math.cos(a0) * r * 0.92, Math.sin(a0) * r * 0.92);
    ctx.lineTo(Math.cos(a) * r * 1.22 * wob, Math.sin(a) * r * 1.22 * wob);
    ctx.lineTo(Math.cos(a1) * r * 0.92, Math.sin(a1) * r * 0.92);
  }
  ctx.closePath();
  ctx.fill();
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

  if (look.knightColor) drawHelmet(ctx, r, look.knightColor);

  // Visage : regard dans la direction du mouvement (ou de la cible forcée).
  let lx = look.lookX ?? (speed > 1 ? vx / speed : 0);
  let ly = look.lookY ?? (speed > 1 ? vy / speed : 0.2);
  const ll = Math.hypot(lx, ly) || 1;
  lx /= ll;
  ly /= ll;
  const faceX = lx * r * 0.18;
  const faceY = ly * r * 0.12 - r * 0.05;
  const eyeR = r * (mood === 'fast' || mood === 'scared' ? 0.32 : 0.28);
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
    const pr = eyeR * (mood === 'scared' ? 0.35 : 0.55);
    ctx.beginPath();
    ctx.arc(ex + lx * eyeR * 0.4, ey + ly * eyeR * 0.4, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex + lx * eyeR * 0.4 - pr * 0.35, ey + ly * eyeR * 0.4 - pr * 0.4, pr * 0.32, 0, Math.PI * 2);
    ctx.fill();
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
  ctx.restore();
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
