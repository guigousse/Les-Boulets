/**
 * Fonds de scène : chaque ambiance a son propre tableau, peint une fois par
 * salle et mis en cache. Ciels, paysages, intérieurs : on doit reconnaître
 * l'ère et le lieu au premier coup d'œil. Le décor reste en valeurs moyennes
 * et douces ; un voile l'assombrit ensuite pour que le jeu ressorte.
 */
import { ROOM_H, ROOM_W } from '../data/geometry';
import type { Ambience } from '../data/types';
import type { RuntimeRoom } from '../game/level-runtime';
import type { Palette } from './ambience';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;
type R = () => number;
const W = ROOM_W;
const H = ROOM_H;

// ————————————————————————————————————— Outils

function vgrad(g: G, y0: number, y1: number, stops: [number, string][]): CanvasGradient {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const [k, c] of stops) gr.addColorStop(k, c);
  return gr;
}

function fill(g: G, style: string | CanvasGradient, x = 0, y = 0, w = W, h = H): void {
  g.fillStyle = style;
  g.fillRect(x, y, w, h);
}

function poly(g: G, pts: number[], style: string | CanvasGradient): void {
  g.fillStyle = style;
  g.beginPath();
  for (let i = 0; i + 1 < pts.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, pts[i]!, pts[i + 1]!);
  g.closePath();
  g.fill();
}

function disc(g: G, x: number, y: number, r: number, style: string | CanvasGradient): void {
  g.fillStyle = style;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

function halo(g: G, x: number, y: number, r: number, color: string, alpha = 1): void {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = 'lighter';
  disc(g, x, y, r, gr);
  g.restore();
}

/** Ligne de crête (collines, dunes, canopée) : remplie jusqu'en bas. */
function ridge(g: G, rand: R, base: number, amp: number, step: number, style: string | CanvasGradient, smooth = true): void {
  g.fillStyle = style;
  g.beginPath();
  g.moveTo(0, H);
  let px = 0;
  let py = base - rand() * amp;
  g.lineTo(px, py);
  for (let x = step; x <= W + step; x += step) {
    const y = base - rand() * amp;
    if (smooth) g.quadraticCurveTo(px + step / 2, (py + y) / 2 - amp * 0.3, x, y);
    else g.lineTo(x, y);
    px = x;
    py = y;
  }
  g.lineTo(W + step, H);
  g.closePath();
  g.fill();
}

function clouds(g: G, rand: R, n: number, y0: number, y1: number, color: string, scale = 1): void {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const cx = rand() * (W + 80) - 40;
    const cy = y0 + rand() * (y1 - y0);
    const s = (18 + rand() * 22) * scale;
    g.beginPath();
    for (let k = 0; k < 5; k++) g.arc(cx + (k - 2) * s * 0.8, cy - Math.sin((k / 4) * Math.PI) * s * 0.6, s * (0.6 + rand() * 0.4), 0, TAU);
    g.fill();
    g.fillRect(cx - s * 2, cy - 2, s * 4, s * 0.5);
  }
}

function stars(g: G, rand: R, n: number, y1 = H, color = '#ffffff'): void {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.3 + rand() * 0.7;
    const s = rand() < 0.9 ? 1 : 2;
    g.fillRect(rand() * W, rand() * y1, s, s);
  }
  g.globalAlpha = 1;
}

/** Mur de briques (ou de blocs) en perspective plate. */
function bricks(g: G, rand: R, x0: number, y0: number, w: number, h: number, bw: number, bh: number, light: string, dark: string, mortar: string): void {
  g.save();
  g.beginPath();
  g.rect(x0, y0, w, h);
  g.clip();
  fill(g, mortar, x0, y0, w, h);
  for (let y = y0, row = 0; y < y0 + h; y += bh, row++) {
    for (let x = x0 - (row % 2 ? bw / 2 : 0); x < x0 + w; x += bw) {
      g.fillStyle = rand() < 0.5 ? light : dark;
      g.globalAlpha = 0.75 + rand() * 0.25;
      g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
    }
  }
  g.globalAlpha = 1;
  g.restore();
}

/** Plaques de métal rivetées. */
function plates(g: G, rand: R, x0: number, y0: number, w: number, h: number, pw: number, ph: number, base: string, edge: string, rivet: string): void {
  g.save();
  g.beginPath();
  g.rect(x0, y0, w, h);
  g.clip();
  fill(g, edge, x0, y0, w, h);
  for (let y = y0; y < y0 + h; y += ph) {
    for (let x = x0; x < x0 + w; x += pw) {
      const gr = g.createLinearGradient(x, y, x + pw, y + ph);
      gr.addColorStop(0, base);
      gr.addColorStop(1, edge);
      g.fillStyle = gr;
      g.globalAlpha = 0.85 + rand() * 0.15;
      g.fillRect(x + 1.5, y + 1.5, pw - 3, ph - 3);
      g.globalAlpha = 1;
      g.fillStyle = rivet;
      for (const [rx, ry] of [
        [x + 6, y + 6],
        [x + pw - 6, y + 6],
        [x + 6, y + ph - 6],
        [x + pw - 6, y + ph - 6],
      ])
        disc(g, rx!, ry!, 1.8, rivet);
    }
  }
  g.restore();
}

function rays(g: G, rand: R, color: string, n: number, alpha: number, fromX = W * 0.7): void {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < n; k++) {
    const x0 = fromX - 120 + rand() * 240;
    const w = 20 + rand() * 40;
    const gr = g.createLinearGradient(x0, 0, x0 - 140, H * 0.8);
    gr.addColorStop(0, `rgba(${color},${alpha})`);
    gr.addColorStop(1, `rgba(${color},0)`);
    poly(g, [x0, 0, x0 + w, 0, x0 + w - 200, H * 0.8, x0 - 200, H * 0.8], gr);
  }
  g.restore();
}

// ————————————————————————————————————— Ruines aztèques

function stepPyramid(g: G, cx: number, base: number, w: number, h: number, steps: number, col: string, top: string): void {
  for (let i = 0; i < steps; i++) {
    const sw = w * (1 - i / (steps + 1));
    const sh = h / steps;
    g.fillStyle = i % 2 ? col : top;
    g.fillRect(cx - sw / 2, base - (i + 1) * sh, sw, sh + 0.5);
  }
  g.fillStyle = top;
  const tw = w / (steps + 1);
  g.fillRect(cx - tw / 2, base - h - sh2(h, steps) * 1.4, tw, sh2(h, steps) * 1.4);
  // Escalier central.
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(cx - w * 0.06, base - h, w * 0.12, h);
}
const sh2 = (h: number, steps: number): number => h / steps;

function canopy(g: G, rand: R, y: number, n: number, colors: string[], size: number): void {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length]!;
    const x = rand() * (W + 60) - 30;
    const yy = y + rand() * size * 0.8;
    g.beginPath();
    for (let k = 0; k < 4; k++) g.arc(x + (rand() - 0.5) * size, yy + (rand() - 0.5) * size * 0.6, size * (0.4 + rand() * 0.4), 0, TAU);
    g.fill();
  }
}

function hangingVines(g: G, rand: R, color: string, n: number): void {
  g.strokeStyle = color;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = rand() * W;
    const len = 80 + rand() * 220;
    g.lineWidth = 2 + rand() * 2;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + 12, len * 0.3, x - 12, len * 0.6, x + (rand() - 0.5) * 20, len);
    g.stroke();
    g.fillStyle = color;
    for (let d = 20; d < len; d += 18) {
      g.beginPath();
      g.ellipse(x + Math.sin(d * 0.1) * 8, d, 5, 2.5, rand() * 3, 0, TAU);
      g.fill();
    }
  }
}

function aztecPillars(g: G, color: string, band: string): void {
  for (const x of [26, W - 26]) {
    fill(g, color, x - 22, 0, 44, H);
    g.fillStyle = band;
    for (let y = 40; y < H; y += 120) {
      g.fillRect(x - 22, y, 44, 10);
      // Motif en grecque.
      g.fillRect(x - 12, y + 14, 24, 4);
      g.fillRect(x - 12, y + 14, 4, 14);
      g.fillRect(x - 12, y + 24, 14, 4);
    }
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(x + (x < W / 2 ? 14 : -22), 0, 8, H);
  }
}

function jungleTemple(g: G, rand: R, sky: [string, string, string], sun: string, fog: string, leaves: string[], night: boolean): void {
  fill(g, vgrad(g, 0, H, [[0, sky[0]], [0.45, sky[1]], [0.75, sky[2]], [1, leaves[0]!]]));
  if (night) stars(g, rand, 60, 260);
  halo(g, 120 + rand() * 160, 150, 160, sun, 0.8);
  disc(g, 120 + rand() * 160, 150, 26, sun);
  clouds(g, rand, 4, 60, 220, 'rgba(255,255,255,0.18)');
  ridge(g, rand, 380, 50, 60, leaves[2]!);
  stepPyramid(g, 90 + rand() * 220, 400, 190, 150, 6, leaves[3]!, leaves[4]!);
  fill(g, fog, 0, 300, W, 140);
  ridge(g, rand, 450, 40, 40, leaves[1]!);
  canopy(g, rand, 420, 14, [leaves[1]!, leaves[0]!], 46);
  canopy(g, rand, -30, 12, [leaves[0]!, leaves[1]!], 50);
  hangingVines(g, rand, leaves[1]!, 7);
}

function cenote(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#1c3a34'], [0.5, '#0f2a2c'], [1, '#06181c']]));
  // Ouverture dans la voûte et rai de lumière.
  disc(g, 200, -40, 120, '#9fe0d0');
  rays(g, rand, '190,255,235', 5, 0.18, 220);
  // Parois de roche.
  for (const side of [0, 1]) {
    g.fillStyle = side ? '#21332c' : '#1a2b25';
    g.beginPath();
    const x0 = side ? W : 0;
    g.moveTo(x0, 0);
    for (let y = 0; y <= H; y += 50) g.lineTo(x0 + (side ? -1 : 1) * (70 + rand() * 50 + Math.sin(y * 0.01) * 30), y);
    g.lineTo(x0, H);
    g.fill();
  }
  // Eau turquoise et reflets.
  fill(g, vgrad(g, 430, H, [[0, '#2fb5a3'], [1, '#0a3a40']]), 0, 430, W, H - 430);
  g.strokeStyle = 'rgba(220,255,245,0.35)';
  g.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const x = rand() * W;
    const y = 445 + rand() * 230;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 18 + rand() * 30, y);
    g.stroke();
  }
  hangingVines(g, rand, '#2f6a3a', 9);
}

function volcano(g: G, rand: R, lava: boolean): void {
  fill(g, vgrad(g, 0, H, [[0, lava ? '#3a0f08' : '#1a1020'], [0.6, lava ? '#200806' : '#120a16'], [1, '#0a0404']]));
  // Strates d'obsidienne.
  for (let i = 0; i < 9; i++) {
    const y = 40 + i * 76 + rand() * 20;
    g.fillStyle = i % 2 ? '#22182a' : '#2c1e30';
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= W; x += 40) g.lineTo(x, y + (rand() - 0.5) * 24);
    g.lineTo(W, y + 50);
    g.lineTo(0, y + 50);
    g.fill();
    // Reflets vitreux.
    g.strokeStyle = 'rgba(200,170,255,0.12)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(rand() * 100, y + 6);
    g.lineTo(200 + rand() * 200, y + 10);
    g.stroke();
  }
  // Fissures de lave.
  g.lineCap = 'round';
  for (let i = 0; i < (lava ? 9 : 4); i++) {
    let x = rand() * W;
    let y = rand() * H;
    g.strokeStyle = lava ? '#ff6a1f' : '#9a4aff';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (rand() - 0.5) * 50;
      y += 15 + rand() * 25;
      g.lineTo(x, y);
    }
    g.stroke();
    halo(g, x, y, 50, lava ? 'rgba(255,90,20,0.5)' : 'rgba(150,80,255,0.4)');
  }
  if (lava) fill(g, vgrad(g, 560, H, [[0, 'rgba(255,90,20,0)'], [1, 'rgba(255,90,20,0.45)']]), 0, 560, W, 140);
}

function aztecMarket(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#7ac8e0'], [0.4, '#c8e8d8'], [1, '#c89a6a']]));
  clouds(g, rand, 5, 40, 180, 'rgba(255,255,255,0.6)');
  // Lac et temples lointains.
  fill(g, '#5aa8b0', 0, 250, W, 40);
  stepPyramid(g, 120, 260, 120, 80, 5, '#c0906a', '#d8b08a');
  stepPyramid(g, 300, 262, 90, 60, 4, '#b8885e', '#d0a47a');
  // Place pavée.
  fill(g, vgrad(g, 290, H, [[0, '#b88a5a'], [1, '#6a4a2a']]), 0, 290, W, H - 290);
  g.strokeStyle = 'rgba(60,30,10,0.25)';
  g.lineWidth = 1.5;
  for (let y = 300; y < H; y += 26) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  // Étals sous auvents rayés.
  const cols = ['#d8402a', '#2fb5a3', '#ffc23a', '#7a3ab8'];
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 95 + rand() * 20;
    const y = 300 + rand() * 30;
    g.fillStyle = '#5a3a1a';
    g.fillRect(x + 4, y, 4, 70);
    g.fillRect(x + 66, y, 4, 70);
    for (let s = 0; s < 6; s++) {
      g.fillStyle = s % 2 ? '#fff3d0' : cols[i]!;
      poly(g, [x + s * 12, y, x + s * 12 + 12, y, x + s * 12 + 14, y + 18, x + s * 12 + 2, y + 18], g.fillStyle as string);
    }
    g.fillStyle = cols[(i + 1) % 4]!;
    for (let k = 0; k < 4; k++) disc(g, x + 14 + k * 14, y + 62, 6, g.fillStyle as string);
  }
}

// ————————————————————————————————————— Désert des pharaons

function pyramid(g: G, cx: number, base: number, w: number, lit: string, shade: string): void {
  poly(g, [cx - w / 2, base, cx, base - w * 0.62, cx + w / 2, base], lit);
  poly(g, [cx, base - w * 0.62, cx + w / 2, base, cx + w * 0.08, base], shade);
}

function palm(g: G, x: number, base: number, h: number, color: string): void {
  g.strokeStyle = color;
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, base);
  g.quadraticCurveTo(x + 10, base - h / 2, x + 4, base - h);
  g.stroke();
  g.fillStyle = color;
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI + (k / 6) * Math.PI;
    g.beginPath();
    g.ellipse(x + 4 + Math.cos(a) * 18, base - h + Math.sin(a) * 6 + 6, 20, 4, a + 0.4, 0, TAU);
    g.fill();
  }
}

function desertDay(g: G, rand: R, sunset: boolean): void {
  fill(g, vgrad(g, 0, H, sunset ? [[0, '#3a2a6a'], [0.35, '#e0684a'], [0.55, '#ffb05a'], [1, '#a0502a']] : [[0, '#4aa0e0'], [0.45, '#a8d8f0'], [0.6, '#f0d8a0'], [1, '#c8904a']]));
  const sx = 80 + rand() * 240;
  const sy = sunset ? 290 : 120;
  halo(g, sx, sy, sunset ? 220 : 160, sunset ? 'rgba(255,150,60,0.6)' : 'rgba(255,250,200,0.6)');
  disc(g, sx, sy, sunset ? 44 : 28, sunset ? '#ffb040' : '#fff8d0');
  if (!sunset) clouds(g, rand, 3, 60, 160, 'rgba(255,255,255,0.4)');
  pyramid(g, 90 + rand() * 60, 360, 210, sunset ? '#c8703a' : '#e0b070', sunset ? '#7a3a20' : '#a87840');
  pyramid(g, 280 + rand() * 60, 370, 150, sunset ? '#b8602a' : '#d8a868', sunset ? '#6a3018' : '#9a6e3a');
  ridge(g, rand, 400, 30, 80, sunset ? '#b0582a' : '#e0b070');
  palm(g, 40 + rand() * 60, 420, 80, sunset ? '#3a1a10' : '#3a5a2a');
  palm(g, 320 + rand() * 50, 430, 70, sunset ? '#3a1a10' : '#3a5a2a');
  ridge(g, rand, 470, 40, 100, sunset ? '#904820' : '#d0a060');
  ridge(g, rand, 560, 30, 120, sunset ? '#7a3a18' : '#c09050');
}

function tombFrescoes(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#a07a4a'], [1, '#5a3a1e']]));
  // Registres peints séparés de bandes.
  const ink = ['#2a4a9a', '#c0392b', '#2fb5a3', '#e0b030', '#1a1208'];
  for (let r = 0; r < 5; r++) {
    const y = 30 + r * 130;
    fill(g, '#e0c898', 20, y, W - 40, 104);
    g.fillStyle = ink[r % 3]!;
    g.fillRect(20, y - 6, W - 40, 6);
    g.fillRect(20, y + 104, W - 40, 6);
    // Personnages de profil, en procession.
    for (let i = 0; i < 5; i++) {
      const x = 50 + i * 72 + rand() * 8;
      const by = y + 96;
      g.fillStyle = '#b8683a';
      disc(g, x, by - 70, 8, '#b8683a');
      g.fillStyle = '#1a1208';
      g.fillRect(x - 9, by - 82, 14, 10);
      g.fillStyle = '#fff3d0';
      poly(g, [x - 8, by - 60, x + 8, by - 60, x + 12, by - 20, x - 12, by - 20], '#fff3d0');
      g.fillStyle = '#b8683a';
      g.fillRect(x - 3, by - 20, 3, 20);
      g.fillRect(x + 3, by - 20, 3, 20);
      g.fillRect(x + 6, by - 58, 16, 3);
      g.fillStyle = ink[(i + r) % 4]!;
      g.fillRect(x - 10, by - 62, 20, 5);
    }
    // Hiéroglyphes en colonne.
    g.fillStyle = 'rgba(26,18,8,0.55)';
    for (let k = 0; k < 6; k++) g.fillRect(28 + rand() * 4, y + 10 + k * 15, 6, 8);
  }
  g.fillStyle = 'rgba(30,15,5,0.35)';
  g.fillRect(0, 0, W, H);
  halo(g, 40, 300, 160, 'rgba(255,170,70,0.35)');
  halo(g, 360, 300, 160, 'rgba(255,170,70,0.35)');
}

function nileBanks(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#5ab0e0'], [0.35, '#c8e8e0'], [0.45, '#e0d8a0'], [1, '#3a6a4a']]));
  clouds(g, rand, 4, 40, 150, 'rgba(255,255,255,0.5)');
  pyramid(g, 300, 270, 110, '#e0c080', '#b08850');
  ridge(g, rand, 290, 14, 60, '#c8b070');
  palm(g, 60, 300, 90, '#2f5a2a');
  palm(g, 110, 300, 70, '#2f5a2a');
  palm(g, 350, 305, 80, '#2f5a2a');
  // Le fleuve et une felouque.
  fill(g, vgrad(g, 300, 520, [[0, '#3a8ab0'], [1, '#1a5a7a']]), 0, 300, W, 220);
  g.strokeStyle = 'rgba(255,255,255,0.3)';
  g.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x = rand() * W;
    const y = 310 + rand() * 200;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 10, y - 4, x + 22, y);
    g.stroke();
  }
  const bx = 120 + rand() * 160;
  poly(g, [bx - 40, 380, bx + 40, 380, bx + 28, 394, bx - 28, 394], '#5a3a1a');
  poly(g, [bx, 300, bx, 378, bx + 36, 378], '#f4ead0');
  // Papyrus au premier plan.
  fill(g, '#2a5a3a', 0, 520, W, 180);
  for (let i = 0; i < 40; i++) {
    const x = rand() * W;
    const h = 60 + rand() * 120;
    g.strokeStyle = '#3a7a4a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x + (rand() - 0.5) * 16, H - h);
    g.stroke();
    g.fillStyle = '#5a9a5a';
    poly(g, [x - 8, H - h - 4, x + (rand() - 0.5) * 16, H - h, x + 8, H - h - 4, x, H - h - 16], '#5a9a5a');
  }
}

// ————————————————————————————————————— Citadelle médiévale

function castleRamparts(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#5a8ac8'], [0.5, '#a8c8e0'], [1, '#d8e0d0']]));
  clouds(g, rand, 6, 30, 260, 'rgba(255,255,255,0.7)', 1.2);
  ridge(g, rand, 360, 60, 90, '#6a8a6a');
  // Château lointain.
  const cx = 100 + rand() * 200;
  fill(g, '#8a8a9a', cx - 60, 250, 120, 110);
  for (const dx of [-60, 40]) {
    fill(g, '#7a7a8a', cx + dx, 200, 22, 160);
    poly(g, [cx + dx - 4, 200, cx + dx + 11, 165, cx + dx + 26, 200], '#5a3a6a');
  }
  for (let x = cx - 60; x < cx + 60; x += 14) fill(g, '#8a8a9a', x, 242, 8, 8);
  ridge(g, rand, 420, 40, 70, '#4a6a4a');
  // Courtine au premier plan.
  bricks(g, rand, 0, 440, W, H - 440, 46, 26, '#8a8478', '#6e6a60', '#3a3630');
  for (let x = 0; x < W; x += 40) fill(g, '#7a766c', x, 420, 24, 22);
  // Bannières.
  for (const x of [80, 320]) {
    fill(g, '#3a2a1a', x - 2, 330, 4, 100);
    poly(g, [x + 2, 334, x + 40, 344, x + 2, 356], rand() < 0.5 ? '#c0392b' : '#2a4a9a');
  }
}

function forgeInterior(g: G, rand: R): void {
  bricks(g, rand, 0, 0, W, H, 40, 18, '#7a3a24', '#5a2a1a', '#2a120a');
  // Grand foyer central.
  poly(g, [80, 330, 320, 330, 300, 160, 100, 160], '#3a2418');
  poly(g, [110, 330, 290, 330, 270, 200, 130, 200], '#120604');
  halo(g, 200, 300, 200, 'rgba(255,110,30,0.75)');
  fill(g, vgrad(g, 250, 330, [[0, 'rgba(255,190,60,0)'], [1, '#ff7a20']]), 120, 250, 160, 80);
  // Hotte et chaîne.
  poly(g, [70, 160, 330, 160, 260, 40, 140, 40], '#4a3024');
  fill(g, '#2a1a12', 140, 0, 120, 40);
  // Outils au mur.
  g.strokeStyle = '#2a2a30';
  g.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const x = 40 + i * 20;
    g.beginPath();
    g.moveTo(x, 380);
    g.lineTo(x, 470);
    g.stroke();
    fill(g, '#5a5a62', x - 7, 370, 14, 10);
  }
  // Enclume.
  poly(g, [250, 470, 350, 470, 330, 486, 320, 520, 280, 520, 270, 486], '#3a3a42');
  fill(g, vgrad(g, 560, H, [[0, 'rgba(255,120,40,0)'], [1, 'rgba(255,120,40,0.3)']]), 0, 560, W, 140);
}

function joustField(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#4a8ad8'], [0.45, '#b8d8f0'], [0.5, '#7aa85a'], [1, '#4a7a3a']]));
  clouds(g, rand, 5, 30, 200, 'rgba(255,255,255,0.75)');
  // Tribune et ses toiles.
  fill(g, '#6a4a2a', 0, 250, W, 90);
  const cols = ['#c0392b', '#ffd45c', '#2a4a9a'];
  for (let i = 0; i < 9; i++) {
    const x = i * 46;
    poly(g, [x, 250, x + 46, 250, x + 23, 222], cols[i % 3]!);
    fill(g, i % 2 ? '#fff3d0' : cols[i % 3]!, x, 250, 46, 16);
  }
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 26; i++) disc(g, 8 + i * 15 + rand() * 4, 286 + r * 16, 5, ['#e0b090', '#c08a6a', '#8a5a3a'][Math.floor(rand() * 3)]!);
  // Lice : barrière du tournoi.
  fill(g, '#8a5a2a', 0, 360, W, 10);
  for (let x = 10; x < W; x += 40) fill(g, '#6a4220', x, 350, 6, 30);
  // Tentes.
  for (const x of [60, 330]) {
    poly(g, [x - 40, 470, x + 40, 470, x, 400], '#e8e0d0');
    for (let k = -30; k < 40; k += 20) poly(g, [x + k, 470, x + k + 10, 470, x, 400], '#c0392b');
    fill(g, '#3a2a1a', x - 1, 386, 2, 16);
    poly(g, [x + 1, 386, x + 18, 391, x + 1, 396], '#ffd45c');
  }
  // Sable de la lice.
  fill(g, vgrad(g, 480, H, [[0, '#c8a46a'], [1, '#8a6a3a']]), 0, 480, W, H - 480);
}

function dungeon(g: G, rand: R): void {
  bricks(g, rand, 0, 0, W, H, 54, 34, '#3a3e44', '#2c3036', '#16181c');
  // Soupirail et rai de lune.
  fill(g, '#9ab0c8', 170, 60, 60, 40);
  g.fillStyle = '#16181c';
  for (let x = 178; x < 230; x += 12) g.fillRect(x, 60, 4, 40);
  rays(g, rand, '180,200,230', 2, 0.14, 200);
  // Chaînes et anneaux.
  g.strokeStyle = '#5a5e66';
  g.lineWidth = 3;
  for (const x of [90, 310]) {
    for (let y = 200; y < 300; y += 10) {
      g.beginPath();
      g.ellipse(x, y, 3, 6, 0, 0, TAU);
      g.stroke();
    }
    g.beginPath();
    g.arc(x, 310, 10, 0, TAU);
    g.stroke();
  }
  // Mousse et suintements.
  g.fillStyle = 'rgba(70,110,60,0.45)';
  for (let i = 0; i < 20; i++) g.fillRect(rand() * W, rand() * H, 6 + rand() * 20, 3);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 6; i++) g.fillRect(rand() * W, rand() * 200, 3, 60 + rand() * 120);
  fill(g, vgrad(g, 0, H, [[0, 'rgba(10,20,40,0.2)'], [1, 'rgba(0,0,0,0.5)']]));
}

function dragonLair(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#2a1a20'], [1, '#120a0c']]));
  // Voûte rocheuse.
  for (let i = 0; i < 30; i++) disc(g, rand() * W, rand() * 240, 30 + rand() * 50, rand() < 0.5 ? '#3a2428' : '#2e1c20');
  // Montagne d'or.
  ridge(g, rand, 520, 120, 50, '#c8901a');
  halo(g, 200, 520, 220, 'rgba(255,200,80,0.35)');
  g.fillStyle = '#ffe27a';
  for (let i = 0; i < 80; i++) disc(g, rand() * W, 460 + rand() * 240, 2 + rand() * 4, rand() < 0.3 ? '#fff3c0' : '#e0b030');
  // Ossements.
  g.strokeStyle = '#d8d0c0';
  g.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const x = 40 + rand() * 320;
    const y = 560 + rand() * 80;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 30, y - 6);
    g.stroke();
  }
}

// ————————————————————————————————————— Cité Vapeur

function steamStation(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#c8b8a0'], [0.5, '#8a7a6a'], [1, '#3a2e26']]));
  // Verrière en arc.
  g.strokeStyle = '#3a2a22';
  g.lineWidth = 6;
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.arc(200, 320, 260 - k * 60, Math.PI, 0);
    g.stroke();
  }
  g.lineWidth = 3;
  for (let a = 0; a <= 12; a++) {
    const ang = Math.PI + (a / 12) * Math.PI;
    g.beginPath();
    g.moveTo(200 + Math.cos(ang) * 80, 320 + Math.sin(ang) * 80);
    g.lineTo(200 + Math.cos(ang) * 260, 320 + Math.sin(ang) * 260);
    g.stroke();
  }
  // Fumée accrochée sous la verrière.
  clouds(g, rand, 6, 120, 300, 'rgba(240,235,225,0.35)', 1.3);
  // Horloge du hall.
  disc(g, 200, 200, 34, '#2a1a12');
  disc(g, 200, 200, 28, '#f0e6d0');
  g.strokeStyle = '#2a1a12';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(200, 200);
  g.lineTo(200, 180);
  g.moveTo(200, 200);
  g.lineTo(214, 206);
  g.stroke();
  // Quai et locomotive.
  fill(g, '#4a3a30', 0, 400, W, 20);
  const lx = rand() < 0.5 ? 30 : 170;
  fill(g, '#1e1a1a', lx, 330, 200, 70);
  fill(g, '#2a2424', lx + 140, 300, 50, 100);
  fill(g, '#3a3434', lx + 20, 300, 26, 30);
  disc(g, lx + 40, 405, 22, '#141010');
  disc(g, lx + 100, 405, 22, '#141010');
  disc(g, lx + 160, 405, 22, '#141010');
  fill(g, '#b87333', lx, 360, 200, 6);
  bricks(g, rand, 0, 420, W, H - 420, 50, 22, '#6a4a38', '#5a3e30', '#2a1e18');
}

function pipeWall(g: G, rand: R): void {
  plates(g, rand, 0, 0, W, H, 100, 70, '#4a5a52', '#2a332e', '#8a9a90');
  // Faisceau de tuyaux.
  // Tuyaux de fond sourds et fins : ils ne doivent pas ressembler aux tubes
  // pneumatiques, qui sont jouables.
  const cols = ['#5a4a3a', '#4a4440', '#3e4a46'];
  for (let i = 0; i < 6; i++) {
    const vertical = rand() < 0.5;
    const pos = 30 + rand() * (vertical ? W - 60 : H - 60);
    const r = 3 + rand() * 4;
    const c = cols[i % 3]!;
    g.lineCap = 'butt';
    g.strokeStyle = '#1a1410';
    g.lineWidth = r * 2 + 4;
    g.beginPath();
    if (vertical) {
      g.moveTo(pos, 0);
      g.lineTo(pos, H);
    } else {
      g.moveTo(0, pos);
      g.lineTo(W, pos);
    }
    g.stroke();
    g.strokeStyle = c;
    g.lineWidth = r * 2;
    g.stroke();
    g.strokeStyle = 'rgba(255,230,200,0.12)';
    g.lineWidth = r * 0.5;
    g.beginPath();
    if (vertical) {
      g.moveTo(pos - r * 0.4, 0);
      g.lineTo(pos - r * 0.4, H);
    } else {
      g.moveTo(0, pos - r * 0.4);
      g.lineTo(W, pos - r * 0.4);
    }
    g.stroke();
    // Brides et vannes.
    for (let d = 40 + rand() * 60; d < (vertical ? H : W); d += 140) {
      g.fillStyle = '#3a2a1a';
      if (vertical) g.fillRect(pos - r - 4, d, r * 2 + 8, 8);
      else g.fillRect(d, pos - r - 4, 8, r * 2 + 8);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = 60 + rand() * 280;
    const y = 80 + rand() * 400;
    g.strokeStyle = '#5a2a22';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, 14, 0, TAU);
    g.moveTo(x - 14, y);
    g.lineTo(x + 14, y);
    g.moveTo(x, y - 14);
    g.lineTo(x, y + 14);
    g.stroke();
  }
}

function factoryFloor(g: G, rand: R): void {
  bricks(g, rand, 0, 0, W, H, 36, 16, '#8a4a34', '#6a3626', '#2e1810');
  // Hautes fenêtres d'usine.
  for (const x of [50, 230]) {
    fill(g, '#2a1a12', x - 4, 40, 128, 220);
    fill(g, vgrad(g, 44, 256, [[0, '#d8c8a0'], [1, '#a89070']]), x, 44, 120, 212);
    g.fillStyle = '#2a1a12';
    for (let k = 1; k < 4; k++) g.fillRect(x + k * 30 - 2, 44, 4, 212);
    for (let k = 1; k < 5; k++) g.fillRect(x, 44 + k * 42, 120, 4);
  }
  rays(g, rand, '255,220,160', 4, 0.12, 200);
  // Engrenages géants.
  for (let i = 0; i < 3; i++) {
    const x = 60 + rand() * 280;
    const y = 320 + rand() * 200;
    const r = 40 + rand() * 40;
    g.save();
    g.translate(x, y);
    g.fillStyle = '#4a4040';
    g.beginPath();
    for (let k = 0; k < 28; k++) {
      const rr = k % 2 ? r * 0.85 : r;
      const a = (k / 28) * TAU;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.fill();
    disc(g, 0, 0, r * 0.35, '#2a2424');
    g.restore();
  }
  // Tapis roulant.
  fill(g, '#2a2424', 0, 560, W, 24);
  g.fillStyle = '#5a5050';
  for (let x = 0; x < W; x += 20) g.fillRect(x, 564, 12, 4);
}

function airshipSky(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#4a7ab8'], [0.6, '#a8c8e0'], [1, '#e8d8c0']]));
  clouds(g, rand, 5, 380, 640, 'rgba(255,255,255,0.85)', 1.6);
  clouds(g, rand, 3, 40, 200, 'rgba(255,255,255,0.5)');
  // Enveloppe du dirigeable au-dessus.
  g.fillStyle = '#c8a070';
  g.beginPath();
  g.ellipse(200, 20, 240, 110, 0, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(90,60,30,0.5)';
  g.lineWidth = 2;
  for (let k = -3; k <= 3; k++) {
    g.beginPath();
    g.ellipse(200, 20, Math.abs(k) * 40 + 4, 110, 0, 0, Math.PI);
    g.stroke();
  }
  // Haubans.
  g.strokeStyle = '#5a3a1e';
  g.lineWidth = 1.5;
  for (const x of [40, 120, 280, 360]) {
    g.beginPath();
    g.moveTo(x, 100);
    g.lineTo(200 + (x - 200) * 0.6, 300);
    g.stroke();
  }
  // Autre dirigeable au loin.
  const fx = 60 + rand() * 280;
  g.fillStyle = 'rgba(90,70,60,0.5)';
  g.beginPath();
  g.ellipse(fx, 300, 44, 14, 0, 0, TAU);
  g.fill();
  g.fillRect(fx - 10, 312, 20, 6);
  // Pont de bois.
  fill(g, vgrad(g, 470, H, [[0, '#8a5a30'], [1, '#4a2e18']]), 0, 470, W, H - 470);
  g.fillStyle = 'rgba(40,20,10,0.4)';
  for (let x = 0; x < W; x += 30) g.fillRect(x, 470, 2, H - 470);
  fill(g, '#5a3a1e', 0, 460, W, 10);
}

function boilerRoom(g: G, rand: R): void {
  plates(g, rand, 0, 0, W, H, 80, 120, '#5a4a40', '#2e241e', '#c88a3a');
  // Deux chaudières rondes.
  for (const x of [90, 310]) {
    const gr = g.createLinearGradient(x - 60, 0, x + 60, 0);
    gr.addColorStop(0, '#2a2018');
    gr.addColorStop(0.4, '#6a5444');
    gr.addColorStop(1, '#1a140e');
    g.fillStyle = gr;
    g.beginPath();
    g.roundRect(x - 60, 160, 120, 300, 50);
    g.fill();
    for (let y = 190; y < 450; y += 40) fill(g, '#b87333', x - 60, y, 120, 4);
    disc(g, x, 380, 24, '#1a0a04');
    halo(g, x, 380, 70, 'rgba(255,110,30,0.6)');
    disc(g, x, 380, 16, '#ff7a20');
    disc(g, x, 230, 18, '#c88a3a');
    disc(g, x, 230, 13, '#f0e6d0');
  }
  clouds(g, rand, 4, 40, 140, 'rgba(230,220,210,0.25)', 1.2);
  fill(g, vgrad(g, 500, H, [[0, 'rgba(255,110,30,0)'], [1, 'rgba(255,110,30,0.25)']]), 0, 500, W, 200);
}

// ————————————————————————————————————— Néo-Orbite

function orbitView(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#04060e'], [1, '#0a1028']]));
  stars(g, rand, 220);
  // Nébuleuse.
  halo(g, 100 + rand() * 200, 200, 220, 'rgba(120,60,200,0.35)');
  halo(g, 200 + rand() * 150, 120, 160, 'rgba(40,160,220,0.3)');
  // Planète et son croissant éclairé.
  const px = 300;
  const py = 520;
  disc(g, px, py, 160, '#1a3a6a');
  const gr = g.createRadialGradient(px - 80, py - 90, 20, px, py, 160);
  gr.addColorStop(0, 'rgba(120,220,255,0.8)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  disc(g, px, py, 160, gr);
  halo(g, px, py, 190, 'rgba(90,200,255,0.25)');
  // Montants du hublot de la station.
  g.strokeStyle = '#1a1e2a';
  g.lineWidth = 18;
  g.beginPath();
  g.roundRect(30, 40, 340, 520, 60);
  g.stroke();
  g.strokeStyle = '#3a4258';
  g.lineWidth = 4;
  g.stroke();
}

function lunarGreenhouse(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#06101a'], [0.5, '#0e2a2a'], [1, '#14321e']]));
  stars(g, rand, 80, 300);
  // La Terre dans le ciel noir.
  disc(g, 90 + rand() * 220, 110, 30, '#2a6ab8');
  disc(g, 95 + rand() * 210, 105, 12, 'rgba(90,200,120,0.7)');
  // Dôme en verre à alvéoles.
  g.strokeStyle = 'rgba(150,255,220,0.35)';
  g.lineWidth = 2;
  for (let y = 40; y < 520; y += 46) {
    for (let x = (y / 46) % 2 ? 23 : 0; x < W; x += 46) {
      g.beginPath();
      for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos((k / 6) * TAU) * 24, y + Math.sin((k / 6) * TAU) * 24);
      g.closePath();
      g.stroke();
    }
  }
  // Plantes et bacs hydroponiques.
  for (let i = 0; i < 5; i++) {
    const x = 20 + i * 80;
    fill(g, '#2a3a40', x, 480, 64, 30);
    fill(g, '#5fe8c8', x, 480, 64, 3);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = k % 2 ? '#3aaa5a' : '#5ac87a';
      g.beginPath();
      g.ellipse(x + 8 + k * 10, 470 - rand() * 30, 6, 18 + rand() * 14, (rand() - 0.5) * 0.8, 0, TAU);
      g.fill();
    }
  }
  halo(g, 200, 300, 260, 'rgba(120,255,180,0.12)');
  fill(g, '#16241e', 0, 510, W, H - 510);
}

function quantumLattice(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#0e0820'], [1, '#04020c']]));
  // Grille en perspective (sol de calcul).
  g.strokeStyle = 'rgba(190,120,255,0.3)';
  g.lineWidth = 1.5;
  const hz = 300;
  for (let k = -10; k <= 10; k++) {
    g.beginPath();
    g.moveTo(200 + k * 12, hz);
    g.lineTo(200 + k * 80, H);
    g.stroke();
  }
  for (let y = hz; y < H; y += (y - hz) * 0.25 + 6) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  // Treillis d'atomes reliés.
  const pts: [number, number][] = [];
  for (let i = 0; i < 16; i++) pts.push([rand() * W, 30 + rand() * 260]);
  g.strokeStyle = 'rgba(95,232,255,0.25)';
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[j]!;
      if (Math.hypot(ax - bx, ay - by) > 110) continue;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
    }
  for (const [x, y] of pts) {
    halo(g, x, y, 16, 'rgba(200,130,255,0.6)');
    disc(g, x, y, 2.5, '#f0e0ff');
  }
  halo(g, 200, hz, 260, 'rgba(160,80,255,0.25)');
}

function neonCity(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#0a0620'], [0.5, '#2a0e3a'], [1, '#0a0410']]));
  stars(g, rand, 40, 200);
  halo(g, 200, 330, 300, 'rgba(255,60,180,0.25)');
  // Trois plans d'immeubles.
  const layers: [number, string, number][] = [
    [260, '#1a1030', 0.25],
    [340, '#140a24', 0.45],
    [440, '#0c0618', 0.7],
  ];
  for (const [base, col, lit] of layers) {
    let x = -10;
    while (x < W) {
      const w = 30 + rand() * 50;
      const h = 80 + rand() * 180;
      fill(g, col, x, base - h, w, H);
      for (let wy = base - h + 8; wy < base + 200; wy += 10)
        for (let wx = x + 5; wx < x + w - 5; wx += 8)
          if (rand() < lit * 0.5) fill(g, rand() < 0.5 ? 'rgba(95,232,255,0.6)' : 'rgba(255,200,120,0.55)', wx, wy, 4, 5);
      if (rand() < 0.35) {
        // Enseigne verticale.
        const c = rand() < 0.5 ? '#ff4dd8' : '#5fe8ff';
        fill(g, c, x + w / 2 - 4, base - h + 20, 8, 50);
        halo(g, x + w / 2, base - h + 45, 40, c === '#ff4dd8' ? 'rgba(255,77,216,0.5)' : 'rgba(95,232,255,0.5)');
      }
      x += w + 4;
    }
  }
  // Pluie fine.
  g.strokeStyle = 'rgba(180,200,255,0.18)';
  g.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const x = rand() * W;
    const y = rand() * H;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 4, y + 16);
    g.stroke();
  }
}

function energyCore(g: G, rand: R): void {
  fill(g, vgrad(g, 0, H, [[0, '#120614'], [1, '#04020a']]));
  plates(g, rand, 0, 0, W, H, 66, 66, 'rgba(60,40,80,0.6)', 'rgba(20,10,30,0.6)', 'rgba(255,77,216,0.25)');
  const cy = 260;
  halo(g, 200, cy, 260, 'rgba(255,60,120,0.45)');
  for (let k = 0; k < 5; k++) {
    g.strokeStyle = k % 2 ? 'rgba(255,77,216,0.5)' : 'rgba(95,232,255,0.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(200, cy, 60 + k * 34, 20 + k * 12, (k * 0.4) % Math.PI, 0, TAU);
    g.stroke();
  }
  disc(g, 200, cy, 40, '#ffd0f0');
  halo(g, 200, cy, 80, 'rgba(255,255,255,0.6)');
  // Conduits d'énergie vers le bas.
  for (const x of [60, 340]) {
    fill(g, '#1a1020', x - 12, 0, 24, H);
    fill(g, 'rgba(255,77,216,0.6)', x - 2, 0, 4, H);
  }
}

// ————————————————————————————————————— Répartition

const SCENES: Record<Ambience, (g: G, rand: R) => void> = {
  dawn: (g, r) => jungleTemple(g, r, ['#f0a8a0', '#f8d0a0', '#a8c8a0'], 'rgba(255,220,160,0.9)', 'rgba(255,230,210,0.25)', ['#1e4a2a', '#2a6a3a', '#5a8a6a', '#8a8a72', '#a8a088'], false),
  jungle: (g, r) => jungleTemple(g, r, ['#8ac8d8', '#c8e8c0', '#6aa86a'], 'rgba(255,255,220,0.85)', 'rgba(220,255,230,0.3)', ['#123a1e', '#1e5a2a', '#3a7a4a', '#6a7a5a', '#8a9a78'], false),
  dusk: (g, r) => jungleTemple(g, r, ['#2a1a4a', '#8a4a7a', '#e08a6a'], 'rgba(255,170,120,0.8)', 'rgba(180,120,200,0.2)', ['#141a28', '#1e2a32', '#3a3a52', '#4a4058', '#5a5068'], true),
  lagoon: cenote,
  obsidian: (g, r) => volcano(g, r, false),
  blaze: (g, r) => volcano(g, r, true),
  market: aztecMarket,
  desert: (g, r) => desertDay(g, r, false),
  sunset: (g, r) => desertDay(g, r, true),
  tomb: tombFrescoes,
  nile: nileBanks,
  rampart: castleRamparts,
  forge: forgeInterior,
  joust: joustField,
  dungeon,
  lair: dragonLair,
  station: steamStation,
  pipes: pipeWall,
  factory: factoryFloor,
  airship: airshipSky,
  boiler: boilerRoom,
  orbit: orbitView,
  greenhouse: lunarGreenhouse,
  quantum: quantumLattice,
  neon: neonCity,
  core: energyCore,
};

/** Peint le tableau de fond d'une salle. */
export function paintBackdrop(g: G, ambience: Ambience, room: RuntimeRoom, levelId: string, pal: Palette): void {
  let s = (room.index * 7919 + levelId.length * 131 + 7) >>> 0 || 1;
  const rand: R = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
  g.save();
  (SCENES[ambience] ?? SCENES.jungle)(g, rand);
  g.restore();
  // Les piliers aztèques encadrent les scènes de leurs temples.
  if (ambience === 'dawn' || ambience === 'jungle' || ambience === 'dusk' || ambience === 'market') {
    g.save();
    g.globalAlpha = 0.9;
    aztecPillars(g, pal.wallDark, pal.wallLight);
    g.restore();
  }
}
