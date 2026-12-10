/**
 * HUD en surimpression (coordonnées écran, px CSS), façon tablette de pierre
 * et or : score, médaillon solaire du multiplicateur avec son timer de combo,
 * réserve de boulets, boulets X/Y, chrono, bannières, bouton de secousse (ou
 * RELANCER quand le canon attend), pause.
 */
import type { GameSession } from '../game/session';
import type { BoostId } from '../data/shop';
import { FONT } from './ambience';
import { characterFor } from '../data/boulets';
import { bouletSprite } from './boulet';

export interface HudLayout {
  pause: { x: number; y: number; r: number };
  nudge: { x: number; y: number; r: number };
  /** Bouton RELANCER (à la place de la secousse) quand le canon attend. */
  launch: { x: number; y: number; w: number; h: number } | null;
  /** Boutons des boosts emportés (colonne de droite). */
  boosts: { id: BoostId; x: number; y: number; r: number }[];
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

export function hudLayout(w: number, h: number, insets: Insets, launching = false, boosts: BoostId[] = []): HudLayout {
  return {
    pause: { x: w - 26, y: insets.top + 122, r: 18 },
    nudge: { x: w / 2, y: h - insets.bottom - 40, r: 30 },
    launch: launching ? { x: w / 2, y: h - insets.bottom - 40, w: Math.min(220, w * 0.56), h: 56 } : null,
    boosts: boosts.map((id, i) => ({ id, x: w - 26, y: insets.top + 172 + i * 48, r: 19 })),
  };
}

/** Boost tel que le HUD le montre : stock restant, utilisable maintenant, déjà utilisé, temps restant. */
export interface BoostView {
  id: BoostId;
  stock: number;
  usable: boolean;
  used: boolean;
  /** Part restante d'un boost à durée (0 à 1), 0 sinon. */
  active: number;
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
  boosts: BoostView[] = [],
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const top = insets.top + 6;
  const L = hudLayout(w, h, insets, s.awaitingLaunch, boosts.map((b) => b.id));

  // Sablier du temps : voile bleuté sur les bords.
  if (s.slowTime > 0) {
    const a = Math.min(1, s.slowTime / 1.5) * 0.35;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(120,200,255,0)');
    g.addColorStop(1, `rgba(120,200,255,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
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

  // Réserve : un boulet par boulet disponible (au-delà de 6, un compteur).
  const ly = top + 45;
  const balls = s.run.balls;
  const shown = Math.min(balls, 6);
  const low = balls <= 1 && Math.floor(time * 3) % 2 === 0;
  const own = bouletSprite(10, undefined, { mood: balls <= 1 ? 'scared' : 'idle' });
  for (let i = 0; i < shown; i++) if (own) ctx.drawImage(own, 12 + i * 19, ly - 10, 20, 20);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  outlined(ctx, `×${balls}`, 16 + shown * 19, ly + 1, 15, low ? '#ff6a5a' : CREAM);
  ctx.textBaseline = 'top';

  // Boulets libérés : chacun avec son apparence, en silhouette tant qu'il est captif.
  const ids = s.runtime.bouletIds;
  const total = ids.length;
  const freed = s.run.freed.size;
  const by = top + 62;
  ids.forEach((id, i) => {
    const x = 22 + i * 24;
    const ok = s.run.freed.has(id);
    const look = characterFor(s.def.id, id).look;
    const hop = ok ? Math.max(0, Math.sin(time * 5 + i)) * 2 : 0;
    const spr = bouletSprite(13, look, { silhouette: !ok, mood: ok ? 'happy' : 'idle' });
    if (spr) ctx.drawImage(spr, x - 13, by + 7 - 15 - hop, 26, 26);
  });
  ctx.textBaseline = 'middle';
  outlined(ctx, `${freed}/${total}`, 16 + total * 24, by + 8, 15, CREAM);

  // Pièces ramassées.
  {
    const cx = Math.max(w / 2 + 14, w - 190);
    const cy = by + 8;
    const pulse = 1 + s.coinPulse * 1.2;
    drawCoinIcon(ctx, cx, cy, 8 * pulse);
    ctx.textAlign = 'left';
    outlined(ctx, `${s.run.coins}/${s.coinTotal}`, cx + 12, cy + 1, 15, s.run.coins >= s.coinTotal && s.coinTotal > 0 ? '#7dff8a' : GOLD);
  }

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
  if (s.timeLeft !== null) {
    // Mode chrono : compte à rebours, rouge et battant sous les 10 s.
    const tl = s.timeLeft;
    const urgent = tl <= 10;
    const beat = urgent ? 1 + Math.max(0, Math.sin(time * Math.PI * 2)) * 0.18 : 1;
    outlined(ctx, `⏱ ${formatTime(tl)}`, px, top + 31, Math.round(15 * beat), urgent ? '#ff5a4a' : '#7ff0ff');
  } else outlined(ctx, formatTime(s.run.time), px, top + 31, 14, GOLD);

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

  if (L.launch) drawLaunchButton(ctx, L.launch, time, s.cannon?.aim !== undefined ? 'TIRER' : 'RELANCER');
  L.boosts.forEach((p, i) => drawBoostButton(ctx, p, boosts[i]!, time));
  // Secousse : disque de pierre cerclé d'or.
  const n = L.nudge;
  if (!L.launch && s.spinning) drawEjectButton(ctx, n, time);
  else if (!L.launch) {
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
  }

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

function drawLaunchButton(ctx: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, time: number, label: string): void {
  const pulse = 1 + Math.sin(time * 6) * 0.04;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(pulse, pulse);
  const x = -b.w / 2;
  const y = -b.h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 5, b.w, b.h, b.h / 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + b.h);
  g.addColorStop(0, '#ffd45c');
  g.addColorStop(1, '#d9861e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, b.w, b.h, b.h / 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 5, b.w - 20, 9, 5);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  outlined(ctx, label, 0, 1, 24, CREAM);
  ctx.restore();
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

/** ÉJECTER : remplace la secousse tant que le boulet est retenu dans un tourbillon. */
function drawEjectButton(ctx: CanvasRenderingContext2D, n: { x: number; y: number; r: number }, time: number): void {
  const pulse = 0.5 + Math.sin(time * 8) * 0.5;
  const r = n.r + 4;
  ctx.save();
  ctx.globalAlpha = 0.35 + pulse * 0.35;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(n.x, n.y, r + 6 + pulse * 4, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(n.x - 8, n.y - 10, 4, n.x, n.y, r);
  g.addColorStop(0, '#ffe08a');
  g.addColorStop(1, '#b8741a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(n.x, n.y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#3a2208';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  outlined(ctx, 'ÉJECTER', n.x, n.y + 1, 12, CREAM);
}

/** Pièce d'or (compteur du HUD, boutique). */
export function drawCoinIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.fillStyle = '#a8701a';
  ctx.beginPath();
  ctx.arc(x, y + r * 0.18, r, 0, TAU);
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, 1, x, y, r);
  g.addColorStop(0, '#fff6c0');
  g.addColorStop(0.5, '#ffd45c');
  g.addColorStop(1, '#d8962a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6a4208';
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,80,10,0.8)';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Pictogramme d'un boost, centré en (x, y), dans un carré de côté ~2s. */
export function drawBoostIcon(ctx: CanvasRenderingContext2D, id: BoostId, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 12, s / 12);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (id) {
    case 'extraBall': {
      const spr = bouletSprite(9, undefined, { mood: 'happy' });
      if (spr) ctx.drawImage(spr, -11, -8, 18, 18);
      ctx.font = `11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.strokeText('+1', 6, -6);
      ctx.fillStyle = '#7dff8a';
      ctx.fillText('+1', 6, -6);
      break;
    }
    case 'shield': {
      ctx.fillStyle = '#ffd45c';
      for (let i = 0; i < 8; i++) {
        const a = Math.PI + (i / 7) * Math.PI;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 9, 2 + Math.sin(a) * 9, 1.8, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 2, 6, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#fff6c8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-11, 5);
      ctx.lineTo(11, 5);
      ctx.stroke();
      break;
    }
    case 'cannon': {
      ctx.rotate(-0.7);
      ctx.fillStyle = '#c8924a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-10, -4.5, 17, 9, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f4c34a';
      ctx.fillRect(3, -5.5, 3, 11);
      ctx.rotate(0.7);
      ctx.fillStyle = '#6a3e1a';
      ctx.beginPath();
      ctx.arc(-4, 6, 4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff3d0';
      ctx.beginPath();
      ctx.arc(8, -9, 2.5, 0, TAU);
      ctx.fill();
      break;
    }
    case 'magnet': {
      ctx.strokeStyle = '#e0473c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -1, 6, Math.PI, 0, true);
      ctx.moveTo(-6, -1);
      ctx.lineTo(-6, -8);
      ctx.moveTo(6, -1);
      ctx.lineTo(6, -8);
      ctx.stroke();
      ctx.strokeStyle = '#fff3d0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-6, -7);
      ctx.lineTo(-6, -10);
      ctx.moveTo(6, -7);
      ctx.lineTo(6, -10);
      ctx.stroke();
      drawCoinIcon(ctx, 0, 9, 3.5);
      break;
    }
    case 'slowmo': {
      ctx.fillStyle = '#6a4a24';
      ctx.fillRect(-7, -10, 14, 2.5);
      ctx.fillRect(-7, 7.5, 14, 2.5);
      ctx.strokeStyle = '#a6f0ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.lineTo(5, -8);
      ctx.lineTo(-5, 8);
      ctx.lineTo(5, 8);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#ffd45c';
      ctx.beginPath();
      ctx.moveTo(-3, 7.5);
      ctx.lineTo(3, 7.5);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'freeCheckpoint': {
      ctx.strokeStyle = '#7dff8a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-5, 10);
      ctx.lineTo(-5, -10);
      ctx.stroke();
      ctx.fillStyle = '#ffd45c';
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(9, -6);
      ctx.lineTo(-4, -1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff3d0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(3, 5, 5, -0.5, Math.PI * 1.3);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawBoostButton(
  ctx: CanvasRenderingContext2D,
  p: { x: number; y: number; r: number },
  v: BoostView,
  time: number,
): void {
  ctx.save();
  ctx.globalAlpha = v.used && v.active <= 0 ? 0.35 : v.usable || v.active > 0 ? 1 : 0.6;
  ctx.fillStyle = '#2a1a0e';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = v.usable ? GOLD : '#6a5a3a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (v.active > 0) {
    ctx.strokeStyle = '#7dff8a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 3, -Math.PI / 2, -Math.PI / 2 + v.active * TAU);
    ctx.stroke();
  } else if (v.usable) {
    ctx.globalAlpha = 0.4 + Math.sin(time * 4) * 0.2;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 4, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  drawBoostIcon(ctx, v.id, p.x, p.y, 12);
  if (!v.used) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(p.x - p.r + 3, p.y + p.r - 3, 7.5, 0, TAU);
    ctx.fill();
    outlined(ctx, String(v.stock), p.x - p.r + 3, p.y + p.r - 2.5, 10, INK, GOLD);
  }
  ctx.restore();
}
