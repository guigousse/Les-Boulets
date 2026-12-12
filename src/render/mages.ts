/**
 * Mages (médiéval) : robe et chapeau pointu, bâton à orbe. Le mage de givre
 * est bleu, le mage de confusion violet. On voit le sort se préparer (l'orbe
 * enfle et crépite), puis le sortilège file vers les flippers, qui en gardent
 * la marque : givre bleuté ou volutes violettes.
 */
import type { Flipper } from '../core/physics';
import { flipperTip } from '../core/physics';
import type { Mage } from '../game/entities';
import type { MageSpell } from '../data/types';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const COLORS: Record<MageSpell, { robe: string; dark: string; orb: string; glow: string }> = {
  frost: { robe: '#3d7fd6', dark: '#1a3a74', orb: '#bff2ff', glow: '120,220,255' },
  confuse: { robe: '#8a4ad0', dark: '#3e1a6e', orb: '#f0c8ff', glow: '200,120,255' },
};

function glow(g: G, x: number, y: number, r: number, rgb: string, a: number): void {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

/** Position de l'orbe du bâton (monde). */
export function mageOrb(m: Pick<Mage, 'x' | 'y' | 'dir'>, t: number): { x: number; y: number } {
  return { x: m.x + m.dir * 17, y: m.y - 30 + Math.sin(t * 2.2) * 2 };
}

export function drawMage(g: G, m: Mage, t: number): void {
  const c = COLORS[m.spell];
  const bob = Math.sin(t * 2.2) * 2;
  g.save();
  g.translate(m.x, m.y + bob);
  if (m.hurt > 0) g.translate((Math.random() - 0.5) * 4, 0);
  const robe = m.flash > 0 ? '#ffffff' : c.robe;
  // Robe évasée.
  g.fillStyle = robe;
  g.strokeStyle = '#1a1020';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-6, -10);
  g.quadraticCurveTo(-17, 6, -19, 20);
  g.quadraticCurveTo(0, 25, 19, 20);
  g.quadraticCurveTo(17, 6, 6, -10);
  g.closePath();
  g.fill();
  g.stroke();
  // Galon et étoiles brodées.
  g.strokeStyle = '#f4c34a';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(-18, 17);
  g.quadraticCurveTo(0, 22, 18, 17);
  g.stroke();
  g.fillStyle = '#f4c34a';
  for (const [sx, sy] of [
    [-7, 6],
    [6, 11],
  ] as const) {
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * TAU * 2) / 5;
      g.lineTo(sx + Math.cos(a) * 2.6, sy + Math.sin(a) * 2.6);
    }
    g.fill();
  }
  // Visage dans l'ombre du chapeau, barbe blanche.
  g.fillStyle = '#e8c8a0';
  g.beginPath();
  g.arc(0, -15, 7, 0, TAU);
  g.fill();
  g.fillStyle = '#f2f2f2';
  g.beginPath();
  g.moveTo(-6, -13);
  g.quadraticCurveTo(0, 0, 6, -13);
  g.closePath();
  g.fill();
  g.fillStyle = m.charge > 0 ? c.orb : '#1a1020';
  for (const ex of [-2.6, 2.6]) {
    g.beginPath();
    g.arc(ex + m.dir, -16, 1.3, 0, TAU);
    g.fill();
  }
  // Chapeau pointu, la pointe ployée.
  g.fillStyle = robe;
  g.strokeStyle = '#1a1020';
  g.beginPath();
  g.ellipse(0, -20, 13, 3.5, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(-8, -21);
  g.quadraticCurveTo(-2, -36, -m.dir * 6 + Math.sin(t * 3) * 1.5, -44);
  g.quadraticCurveTo(3, -34, 8, -21);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = c.dark;
  g.fillRect(-7.5, -24, 15, 3);
  // Bâton.
  g.strokeStyle = '#6a4220';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(m.dir * 15, 20);
  g.lineTo(m.dir * 17, -26);
  g.stroke();
  g.restore();

  // Orbe : elle enfle et crépite pendant la préparation.
  const o = mageOrb(m, t);
  const k = m.charge;
  const r = 4.5 + k * 4;
  glow(g, o.x, o.y, 12 + k * 26, c.glow, 0.35 + k * 0.5);
  g.fillStyle = c.orb;
  g.beginPath();
  g.arc(o.x, o.y, r, 0, TAU);
  g.fill();
  if (k > 0) {
    g.strokeStyle = `rgba(${c.glow},${0.5 + k * 0.5})`;
    g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = t * (m.spell === 'frost' ? 4 : -6) + (i * TAU) / 3;
      const rr = 10 + k * 10;
      g.beginPath();
      g.arc(o.x, o.y, rr, a, a + 1.1);
      g.stroke();
    }
  }
}

/** Sortilège en vol, de l'orbe vers les flippers. */
export function drawMageBolt(g: G, m: Mage, toX: number, toY: number, t: number): void {
  if (m.bolt < 0) return;
  const c = COLORS[m.spell];
  const o = mageOrb(m, t);
  const k = m.bolt;
  const x = o.x + (toX - o.x) * k;
  const y = o.y + (toY - o.y) * k - Math.sin(k * Math.PI) * 60;
  // Traînée.
  for (let i = 6; i >= 1; i--) {
    const kk = Math.max(0, k - i * 0.04);
    const tx = o.x + (toX - o.x) * kk;
    const ty = o.y + (toY - o.y) * kk - Math.sin(kk * Math.PI) * 60;
    g.fillStyle = `rgba(${c.glow},${0.5 - i * 0.07})`;
    g.beginPath();
    g.arc(tx, ty, 8 - i, 0, TAU);
    g.fill();
  }
  glow(g, x, y, 30, c.glow, 0.8);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(x, y, 6, 0, TAU);
  g.fill();
}

/** Marque du sort sur un flipper : givre (gel) ou volutes et « ? » (confusion). */
export function drawCursedFlipper(g: G, f: Flipper, spell: MageSpell, k: number, t: number): void {
  const tip = flipperTip(f);
  const a = Math.min(1, k * 3);
  g.save();
  if (spell === 'frost') {
    // Couche de glace translucide et cristaux.
    g.globalAlpha = 0.55 * a;
    g.strokeStyle = '#dff8ff';
    g.lineCap = 'round';
    g.lineWidth = f.r0 * 2 + 2;
    g.beginPath();
    g.moveTo(f.px, f.py);
    g.lineTo(tip.x, tip.y);
    g.stroke();
    g.globalAlpha = a;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.4;
    for (let i = 1; i <= 3; i++) {
      const x = f.px + (tip.x - f.px) * (i / 4);
      const y = f.py + (tip.y - f.py) * (i / 4) - 9;
      for (let s = 0; s < 3; s++) {
        const an = (s * Math.PI) / 3;
        g.beginPath();
        g.moveTo(x - Math.cos(an) * 4, y - Math.sin(an) * 4);
        g.lineTo(x + Math.cos(an) * 4, y + Math.sin(an) * 4);
        g.stroke();
      }
    }
  } else {
    glow(g, (f.px + tip.x) / 2, (f.py + tip.y) / 2, 40, '200,120,255', 0.45 * a);
    g.globalAlpha = a;
    g.strokeStyle = 'rgba(220,160,255,0.9)';
    g.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const cx = f.px + (tip.x - f.px) * (0.3 + i * 0.4);
      const cy = f.py + (tip.y - f.py) * (0.3 + i * 0.4);
      g.beginPath();
      for (let s = 0; s < 24; s++) {
        const an = t * 5 * (i ? -1 : 1) + s * 0.45;
        const rr = s * 0.55;
        g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
      }
      g.stroke();
    }
    g.fillStyle = '#f0c8ff';
    g.font = 'bold 16px system-ui';
    g.textAlign = 'center';
    g.fillText('?', (f.px + tip.x) / 2, Math.min(f.py, tip.y) - 14 + Math.sin(t * 6) * 2);
  }
  g.restore();
}
