/**
 * Parois mortelles, une matière par ère : coulée de lave (aztèque), braises
 * dorées (égyptien), rangée de pointes (médiéval), conduite brûlante qui fume
 * (vapeur), laser (futur). Elles doivent se lire au premier coup d'œil :
 * couleur chaude, mouvement, lueur.
 */
import type { Hazard } from '../game/entities';

type G = CanvasRenderingContext2D;

interface Style {
  glow: string;
  edge: string;
  core: string;
  hot: string;
}

const STYLES: Record<string, Style> = {
  aztec: { glow: 'rgba(255,90,20,0.55)', edge: '#3a0c04', core: '#e0401a', hot: '#ffd04a' },
  egypt: { glow: 'rgba(255,150,40,0.5)', edge: '#4a1e06', core: '#ff7a1a', hot: '#fff0a0' },
  medieval: { glow: 'rgba(255,60,40,0.35)', edge: '#1c1c22', core: '#5a5a66', hot: '#ff5a3a' },
  steam: { glow: 'rgba(255,120,60,0.45)', edge: '#2a1408', core: '#c0582a', hot: '#ffc080' },
  future: { glow: 'rgba(255,40,180,0.6)', edge: '#3a0030', core: '#ff3ab8', hot: '#ffffff' },
};

function path(g: G, h: Hazard): void {
  g.beginPath();
  h.segs.forEach(([ax, ay, bx, by], i) => {
    if (i === 0) g.moveTo(ax, ay);
    g.lineTo(bx, by);
  });
}

export function drawHazard(g: G, h: Hazard, era: string, t: number): void {
  const st = STYLES[era] ?? STYLES.aztec!;
  const burn = h.burn > 0 ? h.burn / 0.6 : 0;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // Lueur qui pulse.
  g.shadowColor = st.glow;
  g.shadowBlur = 14 + Math.sin(t * 4 + h.x * 0.05) * 4 + burn * 20;
  g.strokeStyle = st.edge;
  g.lineWidth = 13;
  path(g, h);
  g.stroke();
  g.shadowBlur = 0;

  if (era === 'medieval') {
    // Rangée de pointes chauffées au rouge, de part et d'autre de la barre.
    g.strokeStyle = st.core;
    g.lineWidth = 7;
    path(g, h);
    g.stroke();
    for (const [ax, ay, bx, by] of h.segs) {
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / len;
      const uy = (by - ay) / len;
      for (let d = 6; d < len - 2; d += 11) {
        const x = ax + ux * d;
        const y = ay + uy * d;
        for (const s of [1, -1]) {
          g.fillStyle = st.hot;
          g.beginPath();
          g.moveTo(x - ux * 4, y - uy * 4);
          g.lineTo(x + -uy * 11 * s, y + ux * 11 * s);
          g.lineTo(x + ux * 4, y + uy * 4);
          g.closePath();
          g.fill();
        }
      }
    }
    g.restore();
    return;
  }

  // Cœur incandescent qui coule le long de la paroi.
  g.strokeStyle = st.core;
  g.lineWidth = 8;
  path(g, h);
  g.stroke();
  g.strokeStyle = st.hot;
  g.lineWidth = era === 'future' ? 3 : 3.5;
  g.setLineDash(era === 'future' ? [14, 6] : [6, 9]);
  g.lineDashOffset = -t * (era === 'future' ? 90 : 26);
  path(g, h);
  g.stroke();
  g.setLineDash([]);

  // Bulles (lave, braises) ou bouffées (vapeur) le long de la paroi.
  if (era !== 'future') {
    for (const [ax, ay, bx, by] of h.segs) {
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.floor(len / 26));
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        const ph = (t * 1.3 + i * 0.37 + ax * 0.01) % 1;
        const x = ax + (bx - ax) * k;
        const y = ay + (by - ay) * k;
        if (era === 'steam') {
          g.fillStyle = `rgba(255,255,255,${0.35 * (1 - ph)})`;
          g.beginPath();
          g.arc(x + Math.sin(i + t) * 3, y - ph * 16, 3 + ph * 6, 0, Math.PI * 2);
          g.fill();
        } else {
          g.fillStyle = st.hot;
          g.globalAlpha = 1 - ph;
          g.beginPath();
          g.arc(x, y - ph * 7, 1.5 + (1 - ph) * 1.5, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = 1;
        }
      }
    }
  }
  g.restore();
}
