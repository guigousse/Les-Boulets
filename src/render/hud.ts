/**
 * HUD en surimpression (coordonnées écran, px CSS), façon tablette de pierre
 * et or : score, médaillon solaire du combo (embrasé à ×5, bleu à ×10),
 * vies (cœur) et pièces, boulets X/Y, temps à battre, bannières, bouton de secousse (ou
 * TIRER et flèches de visée quand le canon attend), pause.
 */
import type { GameSession } from '../game/session';
import type { BoostId } from '../data/shop';
import { FONT } from './ambience';
import { characterFor } from '../data/boulets';
import { bouletSprite } from './boulet';
import { drawEdgeFlames, drawHeart } from './fire';
import { MEDAL_COLOR, scoreMedal, timeMedal } from '../data/rewards';
import { COMBO_WINDOW, fireLevel } from '../game/scoring';

export interface HudLayout {
  pause: { x: number; y: number; r: number };
  nudge: { x: number; y: number; r: number };
  /** Bouton TIRER (à la place de la secousse) quand le canon attend. */
  launch: { x: number; y: number; w: number; h: number } | null;
  /** Flèches de visée de part et d'autre de TIRER (gauche, droite). */
  aim: { x: number; y: number; r: number; dir: -1 | 1 }[];
  /** Bouton du canon emporté (en bas à droite), tant qu'il n'a pas tiré. */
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
/** Hauteur du bandeau supérieur, sous la marge de sécurité (px CSS). */
export const BAR_H = 96;

/**
 * Haut du contenu du bandeau. La barre d'état est masquée : sur un iPhone à
 * encoche ou Dynamic Island, la 1ʳᵉ ligne (chrono à gauche, combo à droite)
 * monte dans les « oreilles » de part et d'autre de l'encoche ; le centre,
 * sous l'encoche, reste libre.
 */
export function hudTop(insets: Insets): number {
  return Math.max(6, insets.top - 44);
}

export function hudLayout(w: number, h: number, insets: Insets, launching = false, boosts: BoostId[] = []): HudLayout {
  return {
    pause: { x: w - 28, y: hudTop(insets) + BAR_H + 34, r: 19 },
    nudge: { x: w / 2, y: h - insets.bottom - 40, r: 30 },
    launch: launching ? { x: w / 2, y: h - insets.bottom - 40, w: Math.min(170, w * 0.42), h: 60 } : null,
    aim: launching
      ? ([-1, 1] as const).map((dir) => ({ x: w / 2 + dir * (Math.min(170, w * 0.42) / 2 + 44), y: h - insets.bottom - 40, r: 30, dir }))
      : [],
    boosts: launching ? [] : boosts.map((id, i) => ({ id, x: w - 64 - i * 64, y: h - insets.bottom - 40, r: 25 })),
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

/** Flèche d'aide des flippers, dessinée (le glyphe ▶ vire à l'emoji sur iOS). */
function arrowHint(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1): void {
  ctx.beginPath();
  ctx.moveTo(x + dir * 12, y);
  ctx.lineTo(x - dir * 9, y - 12);
  ctx.lineTo(x - dir * 9, y + 12);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.fill();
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
  const top = hudTop(insets);
  const L = hudLayout(w, h, insets, s.awaitingLaunch, boosts.map((b) => b.id));

  const barH = top + BAR_H;

  // Combo en feu : flammes sur le pourtour de l'écran (sous le bandeau).
  const fire = s.status === 'playing' ? fireLevel(s.run.multiplier) : 0;
  if (fire) drawEdgeFlames(ctx, w, h, barH + 8, fire, time);

  // Bandeau de pierre sombre + frise dorée.
  const bar = ctx.createLinearGradient(0, 0, 0, barH);
  bar.addColorStop(0, 'rgba(26,16,8,0.96)');
  bar.addColorStop(1, 'rgba(40,26,14,0.9)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, w, barH);
  stepBand(ctx, barH, w);

  // Le haut-centre de l'écran (encoche, Dynamic Island) reste vide : le
  // chrono occupe l'oreille gauche, le médaillon du combo la droite.
  ctx.textBaseline = 'middle';

  // Oreille gauche : le chrono, en or, argent puis bronze tant que la
  // médaille correspondante tient, puis en blanc.
  const r1 = top + 13;
  const medal = timeMedal(s.run.time, s.timeGoal);
  ctx.textAlign = 'left';
  outlined(ctx, formatTime(s.run.time), 14, r1 + 1, 18, MEDAL_COLOR[medal]);

  // Ligne 2, à gauche : les vies (cœur × nombre), puis les pièces.
  const r2 = top + 50;
  const balls = s.run.balls;
  const low = balls <= 1 && Math.floor(time * 3) % 2 === 0;
  drawHeart(ctx, 26, r2, 10);
  const lives = `×${balls}`;
  outlined(ctx, lives, 41, r2 + 1, 17, low ? '#ff6a5a' : CREAM);
  ctx.font = `17px ${FONT}`;
  const coinX = 41 + ctx.measureText(lives).width + 24;
  const pulse = 1 + s.coinPulse * 1.2;
  drawCoinIcon(ctx, coinX, r2, 9 * pulse);
  const coins = `${s.run.coins}`;
  outlined(ctx, coins, coinX + 13, r2 + 1, 17, GOLD);
  const leftEnd = coinX + 13 + ctx.measureText(coins).width;

  // Score : centré entre les éléments de gauche et le médaillon, et à
  // mi-hauteur du bandeau ; blanc, puis bronze, argent et or selon le palier
  // de l'étoile « score ». La police rétrécit s'il manque de place.
  ctx.font = `18px ${FONT}`;
  const clockEnd = 14 + ctx.measureText(formatTime(s.run.time)).width;
  const leftEdge = Math.max(leftEnd, clockEnd) + 12;
  const rightEdge = w - 90;
  ctx.textAlign = 'center';
  const score = fmt(s.run.score);
  const room = rightEdge - leftEdge;
  let size = 30;
  ctx.font = `${size}px ${FONT}`;
  const sw = ctx.measureText(score).width;
  if (sw > room) size = Math.max(14, Math.floor((size * room) / sw));
  const sMedal = scoreMedal(s.run.score, s.scoreGoal);
  // Juste sous l'encoche (le centre du haut lui appartient).
  const scoreY = Math.max((top + barH) / 2, insets.top + 20);
  outlined(ctx, score, (leftEdge + rightEdge) / 2, scoreY, size, MEDAL_COLOR[sMedal]);

  // Médaillon solaire en haut à droite : multiplicateur + timer de combo.
  // À ×5 il s'embrase (orange), à ×10 la flamme bleuit.
  const mx = w - 48;
  const my = top + 36;
  const mult = s.run.multiplier;
  const frac = Math.min(1, s.run.comboTimer / 3);
  const fireCol = fire === 2 ? '#6fd2ff' : '#ff8a2a';
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(time * (fire ? 0.9 : 0.3) * (mult > 1 ? 1 : 0));
  ctx.fillStyle = fire ? fireCol : mult > 1 ? GOLD : '#8a6a3a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const len = fire ? 36 + Math.abs(Math.sin(time * 10 + i * 1.7)) * 5 : 36;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.16) * 26, Math.sin(a - 0.16) * 26);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.16) * 26, Math.sin(a + 0.16) * 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (fire) {
    const g = ctx.createRadialGradient(mx, my, 20, mx, my, 48);
    g.addColorStop(0, fire === 2 ? 'rgba(80,160,255,0.5)' : 'rgba(255,120,20,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(mx, my, 48, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#2a1a0e';
  ctx.beginPath();
  ctx.arc(mx, my, 27, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = s.jamFlash > 0 ? '#ff4d4d' : fire ? fireCol : TURQ;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(mx, my, 27, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
  ctx.stroke();
  ctx.textAlign = 'center';
  const pop = 1 + Math.max(0, 0.25 - (COMBO_WINDOW - Math.min(COMBO_WINDOW, s.run.comboTimer))) * 1.6;
  outlined(ctx, `×${mult}`, mx, my + 1, Math.round(24 * pop), fire ? fireCol : mult > 1 ? GOLD : CREAM);
  outlined(ctx, s.run.combo > 0 ? `COMBO ${s.run.combo}` : 'COMBO', mx, my + 47, 12, CREAM);

  // Ligne 3 : les boulets du niveau, en silhouette tant qu'ils sont captifs.
  const ids = s.runtime.bouletIds;
  const r3 = top + 80;
  ids.forEach((id, i) => {
    const x = 24 + i * 24;
    const ok = s.run.freed.has(id) || s.collected.has(id);
    const look = characterFor(s.def.id, id).look;
    const hop = s.run.freed.has(id) ? Math.max(0, Math.sin(time * 5 + i)) * 2 : 0;
    const spr = bouletSprite(13, look, { silhouette: !ok, mood: ok ? 'happy' : 'idle' });
    if (spr) ctx.drawImage(spr, x - 13, r3 - 13 - hop, 26, 26);
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';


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

  if (L.launch) {
    drawLaunchButton(ctx, L.launch, time, 'TIRER');
    for (const a of L.aim) drawAimArrow(ctx, a, time);
  }
  L.boosts.forEach((p, i) => drawBoostButton(ctx, p, boosts[i]!, time));
  // Secousse : disque de pierre cerclé d'or.
  const n = L.nudge;
  if (!L.launch && (s.spinning || s.geared)) drawEjectButton(ctx, n, time, !s.geared || s.canEjectGear());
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
  // Texte centré dans le disque (l'alignement d'avant était resté « gauche / haut »),
  // et rétréci s'il déborde.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 11;
  ctx.font = `${size}px ${FONT}`;
  const room = n.r * 2 - 12;
  const wTxt = ctx.measureText('SECOUSSE').width;
  if (wTxt > room) size = Math.floor((size * room) / wTxt);
  outlined(ctx, 'SECOUSSE', n.x, n.y, size, ready ? CREAM : '#8a7a5a');
  }

  if (showTouchHints && !L.launch) {
    ctx.globalAlpha = 0.45 + Math.sin(time * 4) * 0.2;
    arrowHint(ctx, 40, h - insets.bottom - 40, -1);
    arrowHint(ctx, w - 40, h - insets.bottom - 40, 1);
    ctx.globalAlpha = 1;
  }

  if (s.jamFlash > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, 'rgba(255,0,40,0)');
    g.addColorStop(1, `rgba(255,0,40,${s.jamFlash * 0.6})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  if (s.rush) drawRush(ctx, w, barH, s.rush, time);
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

/** Flèche ronde de visée du canon (maintenir pour tourner plus vite). */
function drawAimArrow(ctx: CanvasRenderingContext2D, a: { x: number; y: number; r: number; dir: -1 | 1 }, time: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.arc(a.x + 2, a.y + 4, a.r, 0, TAU);
  ctx.fill();
  const g = ctx.createRadialGradient(a.x - 8, a.y - 10, 4, a.x, a.y, a.r);
  g.addColorStop(0, '#6a4a28');
  g.addColorStop(1, '#2a1a0e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(a.x, a.y, a.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Flèche courbe : elle tourne le fût dans ce sens.
  const d = a.dir;
  const nudge = Math.sin(time * 5) * 1.5;
  ctx.translate(a.x + d * nudge, a.y + 2);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 10, 15, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9);
  ctx.stroke();
  const tx = Math.cos(-Math.PI / 2 + d * 0.9) * 15;
  const ty = 10 + Math.sin(-Math.PI / 2 + d * 0.9) * 15;
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(tx + d * 7, ty + 3);
  ctx.lineTo(tx - d * 4, ty - 7);
  ctx.lineTo(tx - d * 3, ty + 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Compte à rebours de la pluie de pièces : une pastille sous le bandeau,
 * jauge qui se vide, secondes restantes et butin ramassé. Rouge vif à la fin.
 */
function drawRush(ctx: CanvasRenderingContext2D, w: number, y0: number, r: { t: number; time: number; n: number; got: number }, time: number): void {
  const pw = 176;
  const ph = 30;
  const x = (w - pw) / 2;
  const y = y0 + 14;
  const k = Math.max(0, r.t / r.time);
  const hurry = r.t < 3;
  const beat = hurry ? 1 + Math.max(0, Math.sin(time * 14)) * 0.06 : 1;
  ctx.save();
  ctx.translate(w / 2, y + ph / 2);
  ctx.scale(beat, beat);
  ctx.translate(-w / 2, -(y + ph / 2));
  ctx.fillStyle = 'rgba(20,8,6,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, pw, ph, ph / 2);
  ctx.fill();
  // Jauge.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, pw - 6, ph - 6, (ph - 6) / 2);
  ctx.clip();
  ctx.fillStyle = hurry ? '#ff4a3a' : '#c8302a';
  ctx.fillRect(x + 3, y + 3, (pw - 6) * k, ph - 6);
  ctx.restore();
  ctx.strokeStyle = hurry ? '#ffb0a0' : GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, pw, ph, ph / 2);
  ctx.stroke();
  drawCoinIcon(ctx, x + 18, y + ph / 2, 8);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  outlined(ctx, `${r.got}/${r.n}`, x + 32, y + ph / 2 + 1, 15, CREAM);
  ctx.textAlign = 'right';
  outlined(ctx, `${Math.ceil(r.t)} s`, x + pw - 14, y + ph / 2 + 1, 16, hurry ? '#fff0e0' : GOLD);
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

export function formatTime(t: number, tenths = true): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const c = Math.floor((t % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}${tenths ? `.${c}` : ''}`;
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/** ÉJECTER : remplace la secousse tant que le boulet est retenu dans un tourbillon. */
function drawEjectButton(ctx: CanvasRenderingContext2D, n: { x: number; y: number; r: number }, time: number, enabled = true): void {
  const pulse = enabled ? 0.5 + Math.sin(time * 8) * 0.5 : 0;
  const r = n.r + 4;
  ctx.save();
  // Boulet hors du terrain (engrenage à cheval sur un bord) : bouton éteint.
  const dim = enabled ? 1 : 0.35;
  ctx.globalAlpha = (0.35 + pulse * 0.35) * dim;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(n.x, n.y, r + 6 + pulse * 4, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = dim;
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
  ctx.globalAlpha = dim;
  // Texte centré dans le disque (sinon il hérite de l'alignement du dessin précédent),
  // rétréci s'il déborde.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 12;
  ctx.font = `${size}px ${FONT}`;
  const w = ctx.measureText('ÉJECTER').width;
  if (w > r * 1.6) size = Math.floor((size * r * 1.6) / w);
  outlined(ctx, 'ÉJECTER', n.x, n.y + 1, size, CREAM);
  ctx.restore();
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
  drawBoostIcon(ctx, v.id, p.x, p.y - 4, 13);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  outlined(ctx, 'CANON', p.x, p.y + p.r * 0.55, 10, CREAM);
  ctx.restore();
}
