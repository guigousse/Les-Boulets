/**
 * HUD en surimpression (coordonnées écran, px CSS) : score, multiplicateur
 * et timer de combo, jauge de vie, boulets X/Y, bannières, bouton de
 * secousse, bouton pause, zones tactiles.
 */
import { LIFE_MAX } from '../game/scoring';
import type { GameSession } from '../game/session';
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

export function hudLayout(w: number, h: number, insets: Insets): HudLayout {
  return {
    pause: { x: w - 30, y: insets.top + 96, r: 20 },
    nudge: { x: w / 2, y: h - insets.bottom - 42, r: 30 },
  };
}

const fmt = (n: number): string => Math.round(n).toLocaleString('fr-FR');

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
  const top = insets.top + 8;
  const L = hudLayout(w, h, insets);

  // Bandeau supérieur.
  const bar = ctx.createLinearGradient(0, 0, 0, top + 90);
  bar.addColorStop(0, 'rgba(10,6,4,0.85)');
  bar.addColorStop(1, 'rgba(10,6,4,0)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, w, top + 90);

  // Score.
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#1a0d05';
  ctx.strokeText(fmt(s.run.score), 14, top);
  ctx.fillStyle = '#fff6c8';
  ctx.fillText(fmt(s.run.score), 14, top);

  // Jauge de vie.
  const lifeW = Math.min(150, w * 0.36);
  const ly = top + 34;
  const life = s.run.life / LIFE_MAX;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 34, ly, lifeW, 12, 6);
  ctx.fill();
  ctx.fillStyle = life > 0.5 ? '#5ee06a' : life > 0.25 ? '#ffc23a' : '#ff4d4d';
  if (life <= 0.25 && Math.floor(time * 4) % 2 === 0) ctx.fillStyle = '#ff9a9a';
  roundRect(ctx, 36, ly + 2, Math.max(0, (lifeW - 4) * life), 8, 4);
  ctx.fill();
  drawHeart(ctx, 22, ly + 6, 9, '#ff4d6d');

  // Boulets libérés X / Y.
  const total = s.runtime.totalBoulets;
  const freed = s.run.freed.size;
  const by = top + 58;
  for (let i = 0; i < total; i++) {
    const x = 24 + i * 26;
    if (i < freed) drawBoulet(ctx, x, by + 8, 9, { mood: 'happy', t: time + i });
    else {
      ctx.strokeStyle = 'rgba(120,180,100,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, by + 8, 9, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 4, by);
      ctx.lineTo(x - 4, by + 16);
      ctx.moveTo(x + 4, by);
      ctx.lineTo(x + 4, by + 16);
      ctx.stroke();
    }
  }
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#fff6c8';
  ctx.fillText(`${freed}/${total}`, 24 + total * 26 - 6, by + 2);

  // Multiplicateur + timer de combo.
  const mx = w - 46;
  const my = top + 30;
  const mult = s.run.multiplier;
  const frac = Math.min(1, s.run.comboTimer / 3);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.arc(mx, my, 28, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = s.jamFlash > 0 ? '#ff4d4d' : mult >= 5 ? '#ff7a2a' : '#ffd45c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(mx, my, 28, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pop = 1 + (s.run.comboTimer > 2.7 ? (s.run.comboTimer - 2.7) * 0.8 : 0);
  ctx.font = `900 ${Math.round(22 * pop)}px system-ui, sans-serif`;
  ctx.fillStyle = mult > 1 ? '#ffd45c' : '#d0c4a8';
  ctx.fillText(`×${mult}`, mx, my);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#fff6c8';
  ctx.fillText(s.run.combo > 0 ? `COMBO ${s.run.combo}` : 'COMBO', mx, my + 40);

  // Section / sous-zone.
  const room = s.runtime.rooms[s.currentRoom]!;
  const sec = s.runtime.sections[room.sectionIndex]!;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,246,200,0.75)';
  ctx.fillText(`Section ${sec.index + 1}/${s.runtime.sections.length} · ${room.def.label}`, w / 2, top + 8);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(formatTime(s.run.time), w / 2, top + 26);

  // Pause.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.arc(L.pause.x, L.pause.y, L.pause.r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(L.pause.x - 7, L.pause.y - 8, 5, 16);
  ctx.fillRect(L.pause.x + 2, L.pause.y - 8, 5, 16);

  // Secousse.
  const n = L.nudge;
  const ready = s.nudgeCharge >= 1;
  ctx.fillStyle = ready ? 'rgba(255,212,92,0.25)' : 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.arc(n.x, n.y, n.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = ready ? '#ffd45c' : '#8a7a5a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(n.x, n.y, n.r, -Math.PI / 2, -Math.PI / 2 + s.nudgeCharge * TAU);
  ctx.stroke();
  ctx.fillStyle = ready ? '#fff6c8' : '#8a7a5a';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.fillText('SECOUSSE', n.x, n.y + 1);

  if (showTouchHints) {
    ctx.globalAlpha = 0.35 + Math.sin(time * 4) * 0.15;
    ctx.fillStyle = '#fff6c8';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText('◀', 40, h - insets.bottom - 42);
    ctx.fillText('▶', w - 40, h - insets.bottom - 42);
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('touche à gauche / à droite', w / 2, h - insets.bottom - 92);
    ctx.globalAlpha = 1;
  }

  // Éclair rouge du Brouilleur.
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
    section: '#fff6c8',
    checkpoint: '#7dff8a',
    boulet: '#ffd45c',
    warning: '#ff8a6a',
    knight: '#c9a0ff',
  };
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w / 2, h * 0.34);
  ctx.scale(scale, scale);
  ctx.rotate(-0.03);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(15,8,4,0.72)';
  roundRect(ctx, -Math.min(w * 0.46, 220), -38, Math.min(w * 0.92, 440), 76, 14);
  ctx.fill();
  ctx.font = `900 ${w < 380 ? 24 : 28}px system-ui, sans-serif`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#1a0d05';
  ctx.strokeText(b.title, 0, -10);
  ctx.fillStyle = colors[b.tone] ?? '#fff';
  ctx.fillText(b.title, 0, -10);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText(b.sub, 0, 20);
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.8);
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.2, x - s * 0.5, y - s * 1.1, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s * 1.4, y - s * 0.2, x, y + s * 0.8);
  ctx.fill();
}
