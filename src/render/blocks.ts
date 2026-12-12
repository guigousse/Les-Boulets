/**
 * Rendu des blocs de construction, à l'image de l'ère : jade gravé (Aztèques),
 * grès taillé (Égypte), pierre de taille (Médiéval), fonte rivetée (Cité
 * Vapeur), panneau à liseré néon (Néo-Orbite). Un bloc à éclipse enfoncé se
 * grise et rétrécit un peu : il est passé dans le fond.
 */
import type { Block } from '../game/entities';
import type { Palette } from './ambience';

export type BlockEra = 'aztec' | 'egypt' | 'medieval' | 'steam' | 'future';

interface Look {
  light: string;
  dark: string;
  edge: string;
  line: string;
}

function look(era: BlockEra, pal: Palette): Look {
  switch (era) {
    case 'egypt':
      return { light: '#e2c084', dark: '#a8814a', edge: '#5e4424', line: 'rgba(94,68,36,0.55)' };
    case 'medieval':
      return { light: '#a5a9b0', dark: '#62666d', edge: '#2a2c30', line: 'rgba(30,32,36,0.5)' };
    case 'steam':
      return { light: '#6e6258', dark: '#3a322c', edge: '#1c1612', line: 'rgba(214,138,46,0.8)' };
    case 'future':
      return { light: '#2f3a58', dark: '#161c2c', edge: '#0a0d16', line: pal.turquoise };
    default:
      return { light: '#3fae8e', dark: '#1f6a54', edge: '#0e3a2c', line: 'rgba(244,195,74,0.7)' };
  }
}

function path(ctx: CanvasRenderingContext2D, e: Block, inset = 0): void {
  ctx.beginPath();
  if (!e.poly) {
    ctx.arc(e.x, e.y, Math.max(1, e.geom.w / 2 - inset), 0, Math.PI * 2);
    return;
  }
  const p = e.poly;
  const n = p.length / 2;
  // Contour légèrement rentré vers le centre pour les reliefs intérieurs.
  for (let i = 0; i < n; i++) {
    let x = p[i * 2]!;
    let y = p[i * 2 + 1]!;
    if (inset) {
      const dx = e.x - x;
      const dy = e.y - y;
      const l = Math.hypot(dx, dy) || 1;
      x += (dx / l) * inset;
      y += (dy / l) * inset;
    }
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawBlock(ctx: CanvasRenderingContext2D, e: Block, pal: Palette, era: BlockEra, t: number): void {
  const L = look(era, pal);
  const up = e.up;
  ctx.save();
  // Enfoncé : il rétrécit un peu et perd ses couleurs.
  const s = 0.9 + 0.1 * up;
  ctx.translate(e.x, e.y);
  ctx.scale(s, s);
  ctx.translate(-e.x, -e.y);
  if (up < 0.98) {
    ctx.globalAlpha = 0.35 + 0.65 * up;
  }
  // Ombre portée (seulement levé).
  if (up > 0.05) {
    ctx.save();
    ctx.globalAlpha *= 0.45 * up;
    ctx.translate(4 * up, 6 * up);
    path(ctx, e);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
  }
  const grey = up < 0.5;
  const g = ctx.createLinearGradient(e.x, e.y - e.geom.w / 2, e.x, e.y + e.geom.w / 2);
  g.addColorStop(0, grey ? '#5a5650' : L.light);
  g.addColorStop(1, grey ? '#3a3734' : L.dark);
  path(ctx, e);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = grey ? '#24221f' : L.edge;
  ctx.stroke();
  if (!grey) {
    // Relief intérieur propre à l'ère.
    ctx.lineWidth = era === 'future' ? 2 : 1.5;
    ctx.strokeStyle = L.line;
    if (era === 'future') {
      ctx.shadowColor = L.line;
      ctx.shadowBlur = 8 + 4 * Math.sin(t * 3);
    }
    path(ctx, e, era === 'steam' ? 5 : 6);
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (era === 'steam' && e.poly) {
      // Rivets aux coins.
      ctx.fillStyle = '#c9a36a';
      const p = e.poly;
      for (let i = 0; i < p.length; i += 2) {
        const dx = e.x - p[i]!;
        const dy = e.y - p[i + 1]!;
        const l = Math.hypot(dx, dy) || 1;
        ctx.beginPath();
        ctx.arc(p[i]! + (dx / l) * 8, p[i + 1]! + (dy / l) * 8, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Reflet en haut.
    ctx.globalAlpha *= 0.25;
    ctx.fillStyle = '#fff';
    ctx.save();
    path(ctx, e);
    ctx.clip();
    ctx.fillRect(e.x - 200, e.y - e.geom.w / 2 - 200, 400, 200 + e.geom.w * 0.18);
    ctx.restore();
  }
  ctx.restore();
  // Bloc à éclipse qui va se lever : il clignote.
  if (e.phase && !e.phase.by && e.state === 'warn' && Math.floor(t * 10) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.6;
    path(ctx, e);
    ctx.strokeStyle = L.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}
