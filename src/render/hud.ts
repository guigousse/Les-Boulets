/**
 * HUD en surimpression (coordonnées écran, px CSS), façon tablette de pierre
 * et or : score, médaillon solaire du multiplicateur avec son timer de combo,
 * jauge de vie, boulets X/Y, bannières, bouton de secousse, pause.
 */
import { LIFE_MAX } from '../game/scoring';
import type { GameSession } from '../game/session';
import { FONT } from './ambience';
import { drawBoulet } from './boulet';

export interface HudLayout {
  pause: { x: number; y: number; r: number };
  nudge: { x: number; y: number; r: number };
}

export interface Insets {
  top: number;
  bottom: number;
}

const TAU = Math.PI * 2;
const GOLD = '#f4c34a';
const INK = '#1a0d05';
const CREAM = '#fff3d0';
const TURQ = '#2fc4b2';
const RED = '#c23b26';

export function hudLayout(w: number, h: number, insets: Insets): HudLayout {
  return {
    pause: { x: w - 26, y: insets.top + 122, r: 18 },
    nudge: { x: w / 2, y: h - insets.bottom - 40, r: 30 },
  };
}

const fmt = (n: number): string => Math.round(n).toLocaleString('fr-FR');

function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string, stroke = INK): void {
  ctx.font = `${size}px ${FONT}`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.22);
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y + size * 0.06);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/** Bande de frise à degrés (bas du bandeau supérieur). */
function stepBand(ctx: CanvasRenderingContext2D, y: number, w: number): void {
  ctx.fillStyle = '#2a1a0e';
  ctx.fillRect(0, y, w, 8);
  ctx.fillStyle = GOLD;
  const u = 16;
  for (let x = 0; x < w; x += u) {
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x, y + 5);
    ctx.lineTo(x + u * 0.25, y + 5);
    ctx.lineTo(x + u * 0.25, y + 2);
    ctx.lineTo(x + u * 0.5, y + 2);
    ctx.lineTo(x + u * 0.5, y + 5);
    ctx.lineTo(x + u * 0.75, y + 5);
    ctx.lineTo(x + u * 0.75, y + 8);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawHud(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  w: number,
  h: number,
  insets: Insets,
  s: GameSession,
  time: number,
  showTouchHints: boolean,
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const top = insets.top + 6;
  const L = hudLayout(w, h, insets);
  const barH = top + 78;

  // Bandeau de pierre sombre + frise dorée.
  const bar = ctx.createLinearGradient(0, 0, 0, barH);
  bar.addColorStop(0, 'rgba(26,16,8,0.96)');
  bar.addColorStop(1, 'rgba(40,26,14,0.9)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, w, barH);
  stepBand(ctx, barH, w);

  // Score.
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  outlined(ctx, fmt(s.run.score), 14, top + 2, 30, GOLD);

  // Jauge de vie dans un cadre de pierre.
  const lifeW = Math.min(140, w * 0.34);
  const ly = top + 40;
  const life = s.run.life / LIFE_MAX;
  ctx.fillStyle = '#0d0703';
  ctx.beginPath();
  ctx.roundRect(32, ly, lifeW, 14, 7);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  let col = life > 0.5 ? '#5ee06a' : life > 0.25 ? '#ffc23a' : '#ff4d4d';
  if (life <= 0.25 && Math.floor(time * 4) % 2 === 0) col = '#ff9a9a';
  const lg = ctx.createLinearGradient(0, ly, 0, ly + 14);
  lg.addColorStop(0, col);
  lg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.roundRect(34, ly + 2, Math.max(0, (lifeW - 4) * life), 10, 5);
  ctx.fill();
  drawHeart(ctx, 19, ly + 7, 10, RED);

  // Boulets libérés.
  const total = s.runtime.totalBoulets;
  const freed = s.run.freed.size;
  const by = top + 62;
  for (let i = 0; i < total; i++) {
    const x = 22 + i * 24;
    if (i < freed) drawBoulet(ctx, x, by + 7, 8.5, { mood: 'happy', t: time + i });
    else {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.arc(x, by + 7, 9, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#4f9a3f';
      ctx.lineWidth = 2;
      for (const dx of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, by - 1);
        ctx.lineTo(x + dx, by + 15);
        ctx.stroke();
      }
    }
  }
  ctx.textBaseline = 'middle';
  outlined(ctx, `${freed}/${total}`, 16 + total * 24, by + 8, 15, CREAM);

  // Médaillon solaire : multiplicateur + timer de combo.
  const mx = w - 48;
  const my = top + 36;
  const mult = s.run.multiplier;
  const frac = Math.min(1, s.run.comboTimer / 3);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(time * 0.3 * (mult > 1 ? 1 : 0));
  ctx.fillStyle = mult > 1 ? GOLD : '#8a6a3a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.16) * 26, Math.sin(a - 0.16) * 26);
    ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
    ctx.lineTo(Math.cos(a + 0.16) * 26, Math.sin(a + 0.16) * 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#2a1a0e';
  ctx.beginPath();
  ctx.arc(mx, my, 27, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = s.jamFlash > 0 ? '#ff4d4d' : mult >= 5 ? '#ff7a2a' : TURQ;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(mx, my, 27, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
  ctx.stroke();
  ctx.textAlign = 'center';
  const pop = 1 + (s.run.comboTimer > 2.7 ? (s.run.comboTimer - 2.7) * 0.9 : 0);
  outlined(ctx, `×${mult}`, mx, my + 1, Math.round(24 * pop), mult > 1 ? GOLD : CREAM);
  outlined(ctx, s.run.combo > 0 ? `COMBO ${s.run.combo}` : 'COMBO', mx - 52, my + 22, 12, CREAM);

  // Section / sous-zone + chrono, sur une plaque.
  const room = s.runtime.rooms[s.currentRoom]!;
  const sec = s.runtime.sections[room.sectionIndex]!;
  const label = `Section ${sec.index + 1}/${s.runtime.sections.length} · ${room.def.label}`;
  ctx.font = `13px ${FONT}`;
  const pw = Math.max(ctx.measureText(label).width + 20, 92);
  const px = w / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(px - pw / 2, top + 2, pw, 40, 8);
  ctx.fill();
  outlined(ctx, label, px, top + 13, 13, CREAM);
  outlined(ctx, formatTime(s.run.time), px, top + 31, 14, GOLD);

  // Pause.
  ctx.fillStyle = '#2a1a0e';
  ctx.beginPath();
  ctx.arc(L.pause.x, L.pause.y, L.pause.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.fillRect(L.pause.x - 6, L.pause.y - 7, 4.5, 14);
  ctx.fillRect(L.pause.x + 1.5, L.pause.y - 7, 4.5, 14);

  // Secousse : disque de pierre cerclé d'or.
  const n = L.nudge;
  const ready = s.nudgeCharge >= 1;
  const ng = ctx.createRadialGradient(n.x - 8, n.y - 10, 4, n.x, n.y, n.r);
  ng.addColorStop(0, ready ? '#6a4a28' : '#3a2a1a');
  ng.addColorStop(1, '#1a1008');
  ctx.fillStyle = ng;
  ctx.beginPath();
  ctx.arc(n.x, n.y, n.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = ready ? GOLD : '#6a5a3a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(n.x, n.y, n.r, -Math.PI / 2, -Math.PI / 2 + s.nudgeCharge * TAU);
  ctx.stroke();
  if (ready) {
    ctx.globalAlpha = 0.5 + Math.sin(time * 5) * 0.3;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r + 5, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  outlined(ctx, 'SECOUSSE', n.x, n.y + 1, 11, ready ? CREAM : '#8a7a5a');

  if (showTouchHints) {
    ctx.globalAlpha = 0.45 + Math.sin(time * 4) * 0.2;
    outlined(ctx, '◀', 40, h - insets.bottom - 40, 30, CREAM);
    outlined(ctx, '▶', w - 40, h - insets.bottom - 40, 30, CREAM);
    ctx.globalAlpha = 1;
  }

  if (s.jamFlash > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, 'rgba(255,0,40,0)');
    g.addColorStop(1, `rgba(255,0,40,${s.jamFlash * 0.6})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  drawBanners(ctx, w, h, s);
}

function drawBanners(ctx: CanvasRenderingContext2D, w: number, h: number, s: GameSession): void {
  const b = s.banners[0];
  if (!b) return;
  const inK = Math.min(1, b.t / 0.18);
  const outK = b.t > 1.8 ? 1 - (b.t - 1.8) / 0.4 : 1;
  const alpha = Math.max(0, Math.min(inK, outK));
  const scale = 0.6 + 0.4 * easeOutBack(inK);
  const colors: Record<string, string> = {
    section: CREAM,
    checkpoint: '#7dff8a',
    boulet: GOLD,
    warning: '#ff8a6a',
    knight: '#d9b0ff',
  };
  const bw = Math.min(w * 0.92, 420);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w / 2, h * 0.34);
  ctx.scale(scale, scale);
  ctx.rotate(-0.035);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Tablette de pierre.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.roundRect(-bw / 2 + 4, -36, bw, 80, 12);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -40, 0, 40);
  g.addColorStop(0, '#5a3e24');
  g.addColorStop(1, '#2a1a0e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -40, bw, 80, 12);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = TURQ;
  ctx.fillRect(-bw / 2 + 10, -33, bw - 20, 3);
  ctx.fillRect(-bw / 2 + 10, 30, bw - 20, 3);
  outlined(ctx, b.title, 0, -8, w < 380 ? 26 : 30, colors[b.tone] ?? CREAM);
  outlined(ctx, b.sub, 0, 19, 14, CREAM);
  ctx.restore();
}

export function formatTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const c = Math.floor((t % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${c}`;
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.8);
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.2, x - s * 0.5, y - s * 1.1, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s * 1.4, y - s * 0.2, x, y + s * 0.8);
  ctx.fill();
  ctx.stroke();
}
