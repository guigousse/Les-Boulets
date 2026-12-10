/**
 * Petits dessins partagés : cœur de vie (avec un « + » vert pour une vie
 * bonus) et flammes du combo en feu (orange à ×5, bleues à ×10).
 */
const TAU = Math.PI * 2;

export const FIRE_COLORS = {
  1: { core: '#fff2a8', mid: '#ffb020', edge: '#ff4a10', glow: 'rgba(255,120,20,' },
  2: { core: '#f2fbff', mid: '#6fd2ff', edge: '#1f5cff', glow: 'rgba(60,140,255,' },
} as const;

/** Cœur centré en (x, y), de largeur ~2·r. */
export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, plus = false): void {
  ctx.save();
  ctx.translate(x, y);
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.95);
    ctx.bezierCurveTo(-r * 1.35, r * 0.05, -r * 0.95, -r * 1.05, 0, -r * 0.38);
    ctx.bezierCurveTo(r * 0.95, -r * 1.05, r * 1.35, r * 0.05, 0, r * 0.95);
    ctx.closePath();
  };
  path();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, r * 0.32);
  ctx.strokeStyle = '#1a0d05';
  ctx.stroke();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#ff6b7a');
  g.addColorStop(1, '#c4102c');
  ctx.fillStyle = g;
  path();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.45, -r * 0.35, r * 0.22, r * 0.14, -0.6, 0, TAU);
  ctx.fill();
  if (plus) {
    // Petit « + » vert devant le cœur.
    const px = -r * 0.95;
    const py = r * 0.35;
    const s = r * 0.42;
    ctx.fillStyle = '#1a0d05';
    ctx.beginPath();
    ctx.arc(px, py, s * 1.25, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4fdc5a';
    ctx.beginPath();
    ctx.arc(px, py, s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    const t = s * 0.28;
    ctx.fillRect(px - s * 0.62, py - t, s * 1.24, t * 2);
    ctx.fillRect(px - t, py - s * 0.62, t * 2, s * 1.24);
  }
  ctx.restore();
}

/** Une langue de flamme dont la base est en (x, y), pointant vers (dx, dy). */
function tongue(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, len: number, wid: number, level: 1 | 2): void {
  const c = FIRE_COLORS[level];
  const nx = -dy;
  const ny = dx;
  const tx = x + dx * len;
  const ty = y + dy * len;
  const g = ctx.createLinearGradient(x, y, tx, ty);
  g.addColorStop(0, c.edge);
  g.addColorStop(0.45, c.mid);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + nx * wid, y + ny * wid);
  ctx.quadraticCurveTo(x + dx * len * 0.5 + nx * wid * 0.9, y + dy * len * 0.5 + ny * wid * 0.9, tx, ty);
  ctx.quadraticCurveTo(x + dx * len * 0.5 - nx * wid * 0.9, y + dy * len * 0.5 - ny * wid * 0.9, x - nx * wid, y - ny * wid);
  ctx.closePath();
  ctx.fill();
}

/** Flammes sur le pourtour de l'écran, sous le bandeau (y ≥ top). */
export function drawEdgeFlames(ctx: CanvasRenderingContext2D, w: number, h: number, top: number, level: 1 | 2, time: number): void {
  const c = FIRE_COLORS[level];
  ctx.save();
  // Lueur des bords.
  const glowW = level === 2 ? 46 : 36;
  for (const [x0, x1] of [[0, glowW], [w, w - glowW]] as const) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, `${c.glow}0.45)`);
    g.addColorStop(1, `${c.glow}0)`);
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x0, x1), top, glowW, h - top);
  }
  const gb = ctx.createLinearGradient(0, h, 0, h - glowW);
  gb.addColorStop(0, `${c.glow}0.45)`);
  gb.addColorStop(1, `${c.glow}0)`);
  ctx.fillStyle = gb;
  ctx.fillRect(0, h - glowW, w, glowW);
  ctx.globalCompositeOperation = 'lighter';
  const base = level === 2 ? 30 : 22;
  const step = 22;
  const flick = (i: number): number => 0.55 + 0.45 * Math.abs(Math.sin(time * 9 + i * 1.7) * Math.cos(time * 5.3 + i * 0.9));
  // Côtés : langues vers l'intérieur.
  let i = 0;
  for (let y = top + 10; y < h; y += step, i++) {
    tongue(ctx, -2, y, 1, -0.25, base * flick(i), 8, level);
    tongue(ctx, w + 2, y + step / 2, -1, -0.25, base * flick(i + 50), 8, level);
  }
  // Bas : langues vers le haut.
  for (let x = 0; x < w; x += step, i++) tongue(ctx, x, h + 2, 0, -1, base * 1.1 * flick(i), 9, level);
  ctx.restore();
}

/** Flammes autour du boulet en feu, couchées par la vitesse. */
export function drawBallFire(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, vx: number, vy: number, level: 1 | 2, time: number): void {
  const c = FIRE_COLORS[level];
  const sp = Math.hypot(vx, vy);
  // Les flammes partent à l'opposé du mouvement (vers le haut à l'arrêt).
  const bx = sp > 40 ? -vx / sp : 0;
  const by = sp > 40 ? -vy / sp : -1;
  ctx.save();
  const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4);
  halo.addColorStop(0, `${c.glow}0.55)`);
  halo.addColorStop(1, `${c.glow}0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.4, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(by, bx) + (i - (n - 1) / 2) * 0.42;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const f = 0.6 + 0.4 * Math.abs(Math.sin(time * 14 + i * 2.1));
    const len = r * (level === 2 ? 2.2 : 1.7) * f * (1 - Math.abs(i - (n - 1) / 2) * 0.12) + Math.min(sp / 60, r);
    tongue(ctx, x + dx * r * 0.6, y + dy * r * 0.6, dx, dy, len, r * 0.45, level);
  }
  ctx.restore();
}
