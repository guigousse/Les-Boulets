/**
 * Les cinq boss, dessinés en couches : volumes ombrés, contour franc, regard
 * qui suit le boulet, respiration au repos, fissures qui gagnent à chaque
 * coup, colère rouge en dernière phase. Chaque boss a ses animations propres.
 */
import type { BossEntity } from '../game/entities';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Ce qu'un boss montre de la partie en cours. */
export interface BossLook {
  t: number;
  /** Garde ouverte (vulnérable). */
  open: boolean;
  /** Direction du boulet, vue du boss (vecteur unitaire). */
  lookX: number;
  lookY: number;
  /** Il attaque (souffle, jet, laser) : la gueule ou le foyer s'ouvre. */
  attack: number;
}

// ————————————————————————————————————— Outils

function glow(g: G, x: number, y: number, r: number, color: string): void {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

/** Dégradé radial « volume » : lumière en haut à gauche. */
function vol(g: G, x: number, y: number, r: number, light: string, mid: string, dark: string): CanvasGradient {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.08, x, y, r * 1.1);
  gr.addColorStop(0, light);
  gr.addColorStop(0.55, mid);
  gr.addColorStop(1, dark);
  return gr;
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Fissures qui gagnent avec les dégâts (déterministes). */
function cracks(g: G, b: BossEntity, seed: number, rx: number, ry: number, cx = 0, cy = 0, color = 'rgba(20,10,4,0.75)'): void {
  const n = Math.floor((1 - b.hp / b.def.hp) * 7);
  if (n <= 0) return;
  const r = rng(seed);
  g.save();
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    let x = cx + Math.cos(a) * rx * (0.55 + r() * 0.35);
    let y = cy + Math.sin(a) * ry * (0.55 + r() * 0.35);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      const da = a + Math.PI + (r() - 0.5) * 1.6;
      const l = 5 + r() * 7;
      x += Math.cos(da) * l;
      y += Math.sin(da) * l;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();
}

/** Clignement : fermé un court instant toutes les ~4 s. */
function blink(t: number, offset = 0): number {
  const p = (t + offset) % 4.2;
  return p < 0.14 ? Math.sin((p / 0.14) * Math.PI) : 0;
}

/** Œil : globe, iris qui suit le boulet, pupille (fente ou ronde), paupière. */
function eye(
  g: G,
  x: number,
  y: number,
  rx: number,
  ry: number,
  o: { iris: string; look: BossLook; slit?: boolean; shut?: number; tilt?: number; rage?: boolean; lid?: string },
): void {
  g.save();
  g.translate(x, y);
  g.rotate(o.tilt ?? 0);
  if (o.rage) glow(g, 0, 0, rx * 2.4, 'rgba(255,40,20,0.55)');
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, TAU);
  g.save();
  g.clip();
  g.fillStyle = o.rage ? '#ff5a3a' : o.iris;
  g.fillRect(-rx, -ry, rx * 2, ry * 2);
  const px = o.look.lookX * rx * 0.35;
  const py = o.look.lookY * ry * 0.3;
  g.fillStyle = '#120804';
  g.beginPath();
  if (o.slit) g.ellipse(px, py, rx * 0.16, ry * 0.85, 0, 0, TAU);
  else g.arc(px, py, Math.min(rx, ry) * 0.5, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.arc(px - rx * 0.25, py - ry * 0.3, Math.min(rx, ry) * 0.18, 0, TAU);
  g.fill();
  // Paupière.
  const shut = o.shut ?? 0;
  if (shut > 0) {
    g.fillStyle = o.lid ?? '#3a2a1a';
    g.fillRect(-rx, -ry, rx * 2, ry * 2 * shut);
  }
  g.restore();
  g.strokeStyle = '#120804';
  g.lineWidth = 1.8;
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, TAU);
  g.stroke();
  g.restore();
}

/** Respiration : léger gonflement vertical. */
function breathe(g: G, t: number, k = 0.025, speed = 2): void {
  const s = 1 + Math.sin(t * speed) * k;
  g.scale(1 + (s - 1) * 0.4, s);
}

function rivet(g: G, x: number, y: number, r: number): void {
  g.fillStyle = '#3a2410';
  g.beginPath();
  g.arc(x + 0.6, y + 0.8, r, 0, TAU);
  g.fill();
  g.fillStyle = '#f0c880';
  g.beginPath();
  g.arc(x, y, r * 0.8, 0, TAU);
  g.fill();
}

function gear(g: G, x: number, y: number, r: number, teeth: number, a: number, fill: string, stroke: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = fill;
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const rr = i % 2 ? r : r * 0.78;
    const aa = (i / (teeth * 2)) * TAU;
    g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = stroke;
  g.beginPath();
  g.arc(0, 0, r * 0.3, 0, TAU);
  g.fill();
  g.restore();
}

/** Secousse et flash d'un coup reçu. */
function hurtShake(g: G, b: BossEntity): void {
  if (b.hurt > 0) g.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 3);
}

function hurtFlash(g: G, b: BossEntity, r: number): void {
  if (b.hurt > 0) glow(g, 0, 0, r, `rgba(255,255,255,${(b.hurt / 0.4) * 0.7})`);
}

const rage = (b: BossEntity): boolean => b.phase >= 3 || b.enraged > 0;

// ————————————————————————————————————— Le Serpent de Jade

export function drawSerpent(g: G, b: BossEntity, v: BossLook): void {
  const t = v.t;
  const jade = ['#9df0c4', '#3fa078', '#164a34'];
  g.save();
  g.translate(b.x, b.y + Math.sin(t * 1.6) * 3);
  hurtShake(g, b);
  // Anneaux du corps qui ondulent derrière la tête.
  const body: [number, number][] = [];
  for (let i = 0; i <= 26; i++) {
    const k = i / 26;
    const x = -40 - k * 150 * Math.cos(k * 1.2);
    const y = 10 + Math.sin(t * 2.2 - k * 6) * (10 + k * 10) + Math.sin(k * 5) * 26;
    body.push([x, y]);
  }
  for (let i = body.length - 1; i >= 0; i--) {
    const [x, y] = body[i]!;
    const r = 22 - (i / body.length) * 12;
    g.fillStyle = vol(g, x, y, r, jade[0]!, jade[1]!, jade[2]!);
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    // Écaille de ventre, crème, et chevron d'or tous les trois anneaux.
    g.fillStyle = 'rgba(255,240,200,0.55)';
    g.beginPath();
    g.ellipse(x, y + r * 0.55, r * 0.6, r * 0.28, 0, 0, TAU);
    g.fill();
    if (i % 3 === 0) {
      g.strokeStyle = '#ffd45c';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - r * 0.5, y - r * 0.3);
      g.lineTo(x, y - r * 0.7);
      g.lineTo(x + r * 0.5, y - r * 0.3);
      g.stroke();
    }
  }
  // Panache de plumes de quetzal, qui ondoie.
  const feathers = 9;
  for (let i = 0; i < feathers; i++) {
    const k = i / (feathers - 1) - 0.5;
    const a = -Math.PI / 2 + k * 2.3 + Math.sin(t * 2.4 + i * 0.7) * 0.08;
    const len = 62 + Math.cos(k * 3) * 16;
    g.save();
    g.translate(0, -18);
    g.rotate(a + Math.PI / 2);
    const gr = g.createLinearGradient(0, 0, 0, -len);
    gr.addColorStop(0, '#1f7a4a');
    gr.addColorStop(0.6, i % 2 ? '#3fe0b0' : '#2fb6d9');
    gr.addColorStop(1, i % 3 === 0 ? '#e0473c' : '#ffd45c');
    g.fillStyle = gr;
    g.strokeStyle = '#0c2a1c';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(-12, -len * 0.55, 0, -len);
    g.quadraticCurveTo(12, -len * 0.55, 0, 0);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(255,240,200,0.7)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, -4);
    g.lineTo(0, -len + 6);
    g.stroke();
    // Œil de la plume.
    g.fillStyle = '#ffd45c';
    g.beginPath();
    g.arc(0, -len * 0.78, 3.2, 0, TAU);
    g.fill();
    g.restore();
  }
  breathe(g, t, 0.02, 2.2);
  // Tête : large crâne, mâchoire qui s'ouvre quand la garde tombe.
  const jaw = v.open ? 16 + Math.sin(t * 8) * 2 : 0;
  // Mâchoire inférieure.
  g.fillStyle = vol(g, 0, 22 + jaw, 40, jade[0]!, jade[1]!, jade[2]!);
  g.strokeStyle = '#0c2a1c';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-38, 8);
  g.quadraticCurveTo(-34, 34 + jaw, 0, 38 + jaw);
  g.quadraticCurveTo(34, 34 + jaw, 38, 8);
  g.closePath();
  g.fill();
  g.stroke();
  if (v.open) {
    // Gueule : gorge rougeoyante, crochets, langue fourchue.
    g.fillStyle = '#5a0f12';
    g.beginPath();
    g.ellipse(0, 18 + jaw * 0.5, 30, 8 + jaw * 0.6, 0, 0, TAU);
    g.fill();
    glow(g, 0, 20 + jaw * 0.5, 26, 'rgba(255,90,60,0.55)');
    g.fillStyle = '#fff6e0';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * 20, 10);
      g.lineTo(s * 15, 26);
      g.lineTo(s * 12, 10);
      g.fill();
    }
  }
  // Langue fourchue, qui fouette de temps en temps.
  const flick = ((t * 0.9) % 2.4) < 0.4 ? Math.sin((((t * 0.9) % 2.4) / 0.4) * Math.PI) : 0;
  if (flick > 0 || v.open) {
    const l = 14 + (v.open ? 18 : 0) + flick * 22;
    const y0 = 30 + jaw;
    g.strokeStyle = '#e0304a';
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, y0 - 6);
    g.lineTo(0, y0 + l);
    g.moveTo(0, y0 + l);
    g.lineTo(-6, y0 + l + 8 + Math.sin(t * 30) * 2);
    g.moveTo(0, y0 + l);
    g.lineTo(6, y0 + l + 8 - Math.sin(t * 30) * 2);
    g.stroke();
  }
  // Crâne.
  g.fillStyle = vol(g, 0, -4, 50, jade[0]!, jade[1]!, jade[2]!);
  g.beginPath();
  g.moveTo(-46, 10);
  g.quadraticCurveTo(-52, -26, -22, -40);
  g.quadraticCurveTo(0, -46, 22, -40);
  g.quadraticCurveTo(52, -26, 46, 10);
  g.quadraticCurveTo(0, 22, -46, 10);
  g.closePath();
  g.fill();
  g.strokeStyle = '#0c2a1c';
  g.lineWidth = 3;
  g.stroke();
  // Écailles du crâne.
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(12,42,28,0.35)';
  g.lineWidth = 1.5;
  for (let row = 0; row < 5; row++)
    for (let i = -5; i <= 5; i++) {
      const x = i * 10 + (row % 2) * 5;
      const y = -36 + row * 9;
      g.beginPath();
      g.arc(x, y, 6, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
    }
  cracks(g, b, 11, 44, 30, 0, -10, 'rgba(8,30,18,0.8)');
  g.restore();
  // Arcades d'or et ornements d'oreilles (turquoise).
  for (const s of [-1, 1]) {
    g.strokeStyle = '#ffd45c';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(s * 8, -22);
    g.quadraticCurveTo(s * 22, -32, s * 36, -20);
    g.stroke();
    g.fillStyle = '#ffd45c';
    g.beginPath();
    g.arc(s * 46, -4, 9, 0, TAU);
    g.fill();
    g.strokeStyle = '#8a5a14';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#3fb6c9';
    g.beginPath();
    g.arc(s * 46, -4, 4.5, 0, TAU);
    g.fill();
    eye(g, s * 22, -12, 9, 6.5, { iris: '#ffd45c', look: v, slit: true, shut: blink(t, s * 0.05), tilt: s * 0.25, rage: rage(b), lid: '#2f7a5a' });
  }
  // Naseaux.
  g.fillStyle = '#0c2a1c';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 7, 4, 2.4, 1.6, s * 0.4, 0, TAU);
    g.fill();
  }
  if (!v.open) {
    // Muselière de pierre gravée : la garde.
    g.fillStyle = vol(g, 0, 18, 34, '#d8ccb0', '#a89c80', '#6a604a');
    g.strokeStyle = '#4a4030';
    g.lineWidth = 2.5;
    g.beginPath();
    g.roundRect(-30, 10, 60, 20, 5);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(74,64,48,0.8)';
    g.lineWidth = 2;
    for (let x = -20; x <= 20; x += 10) {
      g.beginPath();
      g.moveTo(x - 3, 14);
      g.lineTo(x, 26);
      g.lineTo(x + 3, 14);
      g.stroke();
    }
  }
  hurtFlash(g, b, 60);
  g.restore();
}

// ————————————————————————————————————— Le Sphinx Mécanique

export function drawSphinx(g: G, b: BossEntity, v: BossLook): void {
  const t = v.t;
  const stone = ['#f4d8a0', '#c8965a', '#6a4620'];
  g.save();
  g.translate(b.x, b.y);
  hurtShake(g, b);
  // Queue à houppe qui balaie derrière.
  g.strokeStyle = '#8a6030';
  g.lineWidth = 6;
  g.lineCap = 'round';
  const sw = Math.sin(t * 1.8) * 16;
  g.beginPath();
  g.moveTo(60, 30);
  g.quadraticCurveTo(96, 20 + sw, 92 + sw * 0.4, -12);
  g.stroke();
  g.fillStyle = '#5a3a18';
  g.beginPath();
  g.ellipse(92 + sw * 0.4, -16, 7, 10, 0.3, 0, TAU);
  g.fill();
  // Ailes repliées de faucon, qui se soulèvent en respirant.
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 30, -6);
    g.rotate(s * (-0.2 + Math.sin(t * 1.4) * 0.05 - (rage(b) ? 0.15 : 0)));
    for (let row = 0; row < 3; row++) {
      g.fillStyle = row === 0 ? '#2a4a9a' : row === 1 ? '#ffd45c' : '#3fb6c9';
      g.strokeStyle = '#1a1209';
      g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const x = s * (10 + i * 9);
        const y = -6 - row * 10 + i * 4;
        g.beginPath();
        g.ellipse(x, y, 5, 13 - row * 2, s * 0.7, 0, TAU);
        g.fill();
        g.stroke();
      }
    }
    g.restore();
  }
  // Corps de lion, plaques de pierre rivetées.
  g.save();
  breathe(g, t, 0.02, 1.6);
  g.fillStyle = vol(g, 0, 24, 80, stone[0]!, stone[1]!, stone[2]!);
  g.strokeStyle = '#3a2410';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(0, 24, 76, 24, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.strokeStyle = 'rgba(58,36,16,0.45)';
  g.lineWidth = 1.5;
  for (const x of [-48, -24, 24, 48]) {
    g.beginPath();
    g.moveTo(x, 4);
    g.lineTo(x * 1.05, 44);
    g.stroke();
  }
  for (const x of [-60, -36, 36, 60]) rivet(g, x, 18, 2.2);
  // Pattes avant, griffes.
  for (const s of [-1, 1]) {
    g.fillStyle = vol(g, s * 46, 40, 22, stone[0]!, stone[1]!, stone[2]!);
    g.beginPath();
    g.roundRect(s * 46 - 18, 30, 36, 18, 9);
    g.fill();
    g.strokeStyle = '#3a2410';
    g.lineWidth = 2.5;
    g.stroke();
    g.fillStyle = '#f4ecd8';
    for (let k = 0; k < 3; k++) {
      const x = s * 46 - 10 + k * 10;
      g.beginPath();
      g.moveTo(x - 3, 47);
      g.lineTo(x, 53);
      g.lineTo(x + 3, 47);
      g.fill();
    }
  }
  // Poitrail : trappe de bronze qui coulisse sur l'engrenage-cœur.
  g.save();
  g.translate(0, 26);
  const slide = v.open ? 1 : 0;
  g.fillStyle = '#2a1a0a';
  g.beginPath();
  g.arc(0, 0, 18, 0, TAU);
  g.fill();
  gear(g, 0, 0, 15, 10, t * (v.open ? 5 : 1), v.open ? '#ff8a3a' : '#a87a40', '#3a2410');
  if (v.open) glow(g, 0, 0, 28, 'rgba(255,140,60,0.6)');
  for (const s of [-1, 1]) {
    g.fillStyle = vol(g, s * 9, 0, 16, '#ffe0a0', '#c8964a', '#6a4620');
    g.beginPath();
    g.rect(s * (9 + slide * 20) - 9, -18, 18, 36);
    g.fill();
    g.strokeStyle = '#3a2410';
    g.lineWidth = 2;
    g.stroke();
  }
  g.restore();
  cracks(g, b, 23, 66, 16, 0, 24, 'rgba(58,36,16,0.8)');
  g.restore();
  // Sable qui s'écoule des fissures.
  const dmg = 1 - b.hp / b.def.hp;
  if (dmg > 0.2) {
    g.fillStyle = 'rgba(232,200,140,0.8)';
    for (let i = 0; i < 6; i++) {
      const k = (t * 1.4 + i / 6) % 1;
      g.fillRect(-50 + i * 20 + Math.sin(i * 3) * 6, 40 + k * 26, 2, 3);
    }
  }
  // Tête : némès rayé, visage sculpté.
  g.save();
  g.translate(0, Math.sin(t * 1.6) * 1.5);
  const nemes = g.createLinearGradient(-42, 0, 42, 0);
  nemes.addColorStop(0, '#1a2e6a');
  nemes.addColorStop(0.5, '#3a5ab8');
  nemes.addColorStop(1, '#1a2e6a');
  g.fillStyle = nemes;
  g.strokeStyle = '#0c1430';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-42, 14);
  g.lineTo(-32, -38);
  g.quadraticCurveTo(0, -62, 32, -38);
  g.lineTo(42, 14);
  g.lineTo(22, 14);
  g.lineTo(22, -12);
  g.lineTo(-22, -12);
  g.lineTo(-22, 14);
  g.closePath();
  g.fill();
  g.stroke();
  g.save();
  g.clip();
  g.strokeStyle = '#ffd45c';
  g.lineWidth = 3.5;
  for (let k = -4; k <= 4; k++) {
    g.beginPath();
    g.moveTo(k * 8, -60);
    g.quadraticCurveTo(k * 10, -20, k * 13, 16);
    g.stroke();
  }
  g.restore();
  // Visage.
  g.fillStyle = vol(g, 0, -12, 30, '#ffe8b8', '#d8a868', '#8a5a28');
  g.beginPath();
  g.roundRect(-21, -36, 42, 46, 12);
  g.fill();
  g.strokeStyle = '#3a2410';
  g.lineWidth = 2.5;
  g.stroke();
  // Bandeau d'or et uræus au rubis.
  g.fillStyle = '#ffd45c';
  g.fillRect(-22, -38, 44, 5);
  g.fillStyle = '#e8b040';
  g.beginPath();
  g.moveTo(-5, -38);
  g.quadraticCurveTo(-8, -52, 0, -54);
  g.quadraticCurveTo(8, -52, 5, -38);
  g.fill();
  g.fillStyle = '#e0304a';
  g.beginPath();
  g.arc(0, -47, 2.8, 0, TAU);
  g.fill();
  if (rage(b)) glow(g, 0, -47, 12, 'rgba(255,60,60,0.8)');
  // Yeux fardés de khôl.
  for (const s of [-1, 1]) {
    eye(g, s * 9, -18, 6.5, 4, { iris: v.open ? '#ff8a3a' : '#7ad8ff', look: v, shut: blink(t, 1.3), rage: rage(b), lid: '#c8965a' });
    g.strokeStyle = '#120804';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(s * 2.5, -18);
    g.quadraticCurveTo(s * 12, -23, s * 20, -17);
    g.lineTo(s * 22, -14);
    g.stroke();
    g.beginPath();
    g.moveTo(s * 4, -26);
    g.quadraticCurveTo(s * 10, -29, s * 16, -26);
    g.stroke();
  }
  // Nez, bouche, barbe postiche tressée.
  g.strokeStyle = 'rgba(58,36,16,0.6)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, -14);
  g.lineTo(-2, -4);
  g.lineTo(2, -4);
  g.stroke();
  g.strokeStyle = '#3a2410';
  g.beginPath();
  g.moveTo(-7, 2);
  g.quadraticCurveTo(0, rage(b) ? -1 : 4, 7, 2);
  g.stroke();
  g.fillStyle = '#2a4a9a';
  g.beginPath();
  g.roundRect(-5, 10, 10, 16, 3);
  g.fill();
  g.strokeStyle = '#ffd45c';
  g.lineWidth = 1.5;
  for (let y = 13; y < 26; y += 4) {
    g.beginPath();
    g.moveTo(-5, y);
    g.lineTo(5, y);
    g.stroke();
  }
  g.save();
  g.beginPath();
  g.roundRect(-21, -36, 42, 46, 12);
  g.clip();
  cracks(g, b, 31, 18, 20, 0, -12, 'rgba(58,36,16,0.75)');
  g.restore();
  g.restore();
  hurtFlash(g, b, 70);
  g.restore();
}

// ————————————————————————————————————— Le Dragon d'Airain

export function drawDragon(g: G, b: BossEntity, v: BossLook): void {
  const t = v.t;
  const bronze = ['#ffe0a0', '#c88a3a', '#4a2a10'];
  const flap = Math.sin(t * (rage(b) ? 5 : 3));
  g.save();
  g.translate(b.x, b.y + flap * 4);
  hurtShake(g, b);
  // Queue qui s'enroule sous le corps, fer de lance au bout.
  g.strokeStyle = '#8a5a24';
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 30);
  const tx = Math.sin(t * 1.7) * 30;
  g.bezierCurveTo(40, 70, -60 + tx, 80, -50 + tx, 50);
  g.stroke();
  g.strokeStyle = '#c88a3a';
  g.lineWidth = 7;
  g.stroke();
  g.fillStyle = '#e8d8b0';
  g.beginPath();
  g.moveTo(-50 + tx, 50);
  g.lineTo(-62 + tx, 40);
  g.lineTo(-48 + tx, 32);
  g.lineTo(-40 + tx, 44);
  g.closePath();
  g.fill();
  // Ailes : bras d'os riveté, membrane tendue entre les doigts.
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 26, -14);
    g.rotate(s * flap * 0.22);
    const tips: [number, number][] = [
      [s * 104, -58],
      [s * 118, -8],
      [s * 92, 34],
    ];
    const elbow: [number, number] = [s * 54, -44];
    const mem = g.createLinearGradient(0, -50, 0, 40);
    mem.addColorStop(0, '#a0582a');
    mem.addColorStop(1, '#5a2a12');
    g.fillStyle = mem;
    g.strokeStyle = '#2a1408';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(...elbow);
    g.lineTo(...tips[0]!);
    g.quadraticCurveTo(s * 96, -30, ...tips[1]!);
    g.quadraticCurveTo(s * 86, 12, ...tips[2]!);
    g.quadraticCurveTo(s * 40, 24, 0, 22);
    g.closePath();
    g.fill();
    g.stroke();
    // Nervures lumineuses (forge intérieure).
    g.strokeStyle = 'rgba(255,170,80,0.25)';
    g.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) {
      g.beginPath();
      g.moveTo(s * 20 * k, 18 - k * 2);
      g.quadraticCurveTo(s * (30 + k * 16), -10, s * (60 + k * 10), -30 + k * 14);
      g.stroke();
    }
    // Os du bras et des doigts.
    g.strokeStyle = '#e0b070';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(...elbow);
    for (const tp of tips) {
      g.moveTo(...elbow);
      g.lineTo(...tp);
    }
    g.stroke();
    rivet(g, elbow[0], elbow[1], 3);
    g.fillStyle = '#f4ecd8';
    g.beginPath();
    g.moveTo(elbow[0], elbow[1] - 4);
    g.lineTo(elbow[0] + s * 6, elbow[1] - 14);
    g.lineTo(elbow[0] + s * 8, elbow[1] - 2);
    g.fill();
    g.restore();
  }
  // Corps : plastron de plaques, foyer qui luit entre les côtes.
  g.save();
  breathe(g, t, 0.03, 2.4);
  g.fillStyle = vol(g, 0, 10, 50, bronze[0]!, bronze[1]!, bronze[2]!);
  g.strokeStyle = '#2a1408';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(0, 12, 42, 40, 0, 0, TAU);
  g.fill();
  g.stroke();
  const heat = 0.35 + v.attack * 0.65 + Math.sin(t * 6) * 0.08;
  glow(g, 0, 24, 34, `rgba(255,120,40,${0.5 * heat})`);
  for (let i = 0; i < 4; i++) {
    const y = 6 + i * 9;
    const w = 28 - Math.abs(i - 1.5) * 5;
    g.fillStyle = `rgba(255,${150 + i * 20},60,${0.5 + heat * 0.5})`;
    g.beginPath();
    g.roundRect(-w, y, w * 2, 3, 2);
    g.fill();
    g.strokeStyle = '#4a2a10';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-w - 2, y - 2);
    g.quadraticCurveTo(0, y + 2, w + 2, y - 2);
    g.stroke();
  }
  cracks(g, b, 43, 36, 30, 0, 12, 'rgba(40,16,4,0.85)');
  g.restore();
  // Cou et tête.
  g.save();
  g.translate(v.lookX * 4, -24 + Math.sin(t * 2.4) * 2);
  const jaw = Math.max(v.open ? 8 : 0, v.attack * 18);
  // Mâchoire.
  g.fillStyle = vol(g, 0, 20 + jaw, 30, bronze[0]!, bronze[1]!, bronze[2]!);
  g.strokeStyle = '#2a1408';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-22, 6);
  g.quadraticCurveTo(-18, 24 + jaw, 0, 28 + jaw);
  g.quadraticCurveTo(18, 24 + jaw, 22, 6);
  g.closePath();
  g.fill();
  g.stroke();
  if (jaw > 2) {
    g.fillStyle = '#3a0a06';
    g.beginPath();
    g.ellipse(0, 14 + jaw * 0.5, 17, 4 + jaw * 0.5, 0, 0, TAU);
    g.fill();
    glow(g, 0, 16 + jaw * 0.5, 22, 'rgba(255,170,60,0.8)');
    g.fillStyle = '#f4ecd8';
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(i * 7 - 3, 8);
      g.lineTo(i * 7, 14);
      g.lineTo(i * 7 + 3, 8);
      g.fill();
    }
  }
  // Crâne au museau allongé.
  g.fillStyle = vol(g, 0, -6, 34, bronze[0]!, bronze[1]!, bronze[2]!);
  g.beginPath();
  g.moveTo(-28, 4);
  g.quadraticCurveTo(-34, -26, -12, -32);
  g.quadraticCurveTo(0, -36, 12, -32);
  g.quadraticCurveTo(34, -26, 28, 4);
  g.quadraticCurveTo(18, 14, 0, 14);
  g.quadraticCurveTo(-18, 14, -28, 4);
  g.closePath();
  g.fill();
  g.stroke();
  // Cornes torsadées.
  for (const s of [-1, 1]) {
    g.fillStyle = vol(g, s * 26, -44, 20, '#fff6e0', '#e8d8b0', '#8a7a5a');
    g.strokeStyle = '#4a3a20';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(s * 14, -28);
    g.quadraticCurveTo(s * 40, -44, s * 34, -70);
    g.quadraticCurveTo(s * 30, -48, s * 6, -32);
    g.closePath();
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(74,58,32,0.5)';
    for (let k = 1; k < 4; k++) {
      g.beginPath();
      g.moveTo(s * (14 + k * 5), -30 - k * 6);
      g.lineTo(s * (8 + k * 6), -33 - k * 7);
      g.stroke();
    }
    // Arcade et œil de braise.
    eye(g, s * 13, -14, 7, 5, { iris: '#ffd45c', look: v, slit: true, shut: blink(t, 2.1), tilt: s * 0.35, rage: rage(b) || v.attack > 0.5, lid: '#a8742e' });
    g.strokeStyle = '#2a1408';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(s * 4, -20);
    g.lineTo(s * 22, rage(b) ? -24 : -20);
    g.stroke();
  }
  // Naseaux fumants.
  g.fillStyle = '#2a1408';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 6, 4, 2.5, 1.8, 0, 0, TAU);
    g.fill();
    const k = (t * 0.9 + (s > 0 ? 0.5 : 0)) % 1;
    g.fillStyle = `rgba(${v.attack > 0 ? '255,160,80' : '200,200,200'},${0.45 * (1 - k)})`;
    g.beginPath();
    g.arc(s * (6 + k * 10), 2 - k * 26, 3 + k * 6, 0, TAU);
    g.fill();
    g.fillStyle = '#2a1408';
  }
  g.restore();
  hurtFlash(g, b, 70);
  g.restore();
  // Braises qui s'échappent.
  if (Math.sin(t * 13) > 0.6) glow(g, b.x + Math.sin(t * 7) * 30, b.y - 30 - ((t * 40) % 40), 4, 'rgba(255,170,60,0.9)');
}

// ————————————————————————————————————— Le Colosse

export function drawColossus(g: G, b: BossEntity, v: BossLook): void {
  const t = v.t;
  const steel = ['#c8ccd6', '#6a6a74', '#22222a'];
  g.save();
  g.translate(b.x, b.y);
  hurtShake(g, b);
  const pump = Math.sin(t * 3 * (rage(b) ? 1.8 : 1));
  // Cheminées et panaches.
  for (const s of [-1, 1]) {
    g.fillStyle = vol(g, s * 24, -66, 16, '#5a5a64', '#2a2a30', '#101014');
    g.beginPath();
    g.rect(s * 24 - 7, -78, 14, 36);
    g.fill();
    g.fillStyle = '#c88a3a';
    g.fillRect(s * 24 - 9, -80, 18, 5);
    g.fillRect(s * 24 - 8, -60, 16, 3);
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.8 + i / 4 + (s > 0 ? 0.12 : 0)) % 1;
      const c = rage(b) ? '90,80,80' : '225,225,230';
      g.fillStyle = `rgba(${c},${0.5 * (1 - k)})`;
      g.beginPath();
      g.arc(s * 24 + Math.sin(k * 5 + s) * 6, -84 - k * 46, 5 + k * 12, 0, TAU);
      g.fill();
    }
  }
  // Bras-pistons et pinces.
  for (const s of [-1, 1]) {
    const ext = 10 + (s > 0 ? pump : -pump) * 8 + v.attack * 6;
    g.fillStyle = '#3a3a42';
    g.strokeStyle = '#101014';
    g.lineWidth = 2;
    g.beginPath();
    g.rect(s * 52 - 7, -8, 14, 26);
    g.fill();
    g.stroke();
    g.fillStyle = vol(g, s * 52, 22 + ext, 10, '#f0f0f4', '#b0b4bc', '#5a5a64');
    g.beginPath();
    g.rect(s * 52 - 4, 14, 8, ext + 8);
    g.fill();
    // Pince.
    g.save();
    g.translate(s * 52, 24 + ext);
    const open = 0.3 + Math.sin(t * 4 + s) * 0.15;
    for (const k of [-1, 1]) {
      g.save();
      g.rotate(k * open);
      g.fillStyle = '#c88a3a';
      g.strokeStyle = '#4a2a10';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(k * 12, 8, k * 4, 18);
      g.lineTo(k * 2, 8);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }
    g.restore();
    // Bouffée de vapeur au bout de la course.
    if ((s > 0 ? pump : -pump) > 0.85) glow(g, s * 64, 10, 14, 'rgba(240,240,240,0.5)');
    gear(g, s * 50, -16, 15, 9, t * s * 2.2, '#c88a3a', '#3a2410');
  }
  // Chaudière : coque rivetée en dégradé d'acier.
  g.save();
  breathe(g, t, 0.015, 3);
  g.fillStyle = vol(g, 0, -2, 60, steel[0]!, steel[1]!, steel[2]!);
  g.strokeStyle = '#101014';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(-44, -42, 88, 82, 20);
  g.fill();
  g.stroke();
  // Cerclages de cuivre et rivets.
  for (const y of [-30, 26]) {
    g.fillStyle = '#b87333';
    g.fillRect(-44, y - 3, 88, 6);
    for (let x = -38; x <= 38; x += 11) rivet(g, x, y, 1.8);
  }
  // Manomètre : l'aiguille grimpe quand il prépare son jet.
  g.save();
  g.translate(30, -12);
  g.fillStyle = '#f4ecd8';
  g.strokeStyle = '#b87333';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, 8, 0, TAU);
  g.fill();
  g.stroke();
  g.strokeStyle = '#e0304a';
  g.lineWidth = 1.6;
  const needle = -2.4 + Math.min(1, v.attack + (b.phase - 1) * 0.25) * 2.6 + Math.sin(t * 9) * 0.05;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(Math.cos(needle) * 6, Math.sin(needle) * 6);
  g.stroke();
  g.restore();
  cracks(g, b, 57, 40, 36, 0, -2, 'rgba(10,10,14,0.85)');
  g.restore();
  // Tête-dôme : visière et deux hublots qui suivent le boulet.
  g.save();
  g.translate(0, -40 + Math.sin(t * 2) * 1.5);
  g.fillStyle = vol(g, 0, -4, 24, '#e0b070', '#b87333', '#5a3412');
  g.strokeStyle = '#2a1408';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, 22, Math.PI, 0);
  g.lineTo(22, 6);
  g.lineTo(-22, 6);
  g.closePath();
  g.fill();
  g.stroke();
  for (const s of [-1, 1]) {
    g.fillStyle = '#c88a3a';
    g.beginPath();
    g.arc(s * 10, -2, 8, 0, TAU);
    g.fill();
    g.stroke();
    eye(g, s * 10, -2, 5.5, 5.5, { iris: v.attack > 0 ? '#ff5a2a' : '#ffd45c', look: v, shut: blink(t, 0.7), rage: rage(b), lid: '#6a6a74' });
  }
  rivet(g, 0, -16, 2);
  g.restore();
  // Porte du foyer : grille fermée, ou foyer ouvert.
  g.save();
  g.translate(0, 8);
  if (v.open) {
    glow(g, 0, 10, 44, 'rgba(255,120,40,0.75)');
    g.fillStyle = '#5a0f08';
    g.beginPath();
    g.roundRect(-20, -4, 40, 28, 6);
    g.fill();
    for (let i = 0; i < 4; i++) {
      const fh = 12 + Math.sin(t * 11 + i * 1.7) * 5;
      g.fillStyle = i % 2 ? '#ffd45c' : '#ff8a2a';
      g.beginPath();
      g.moveTo(-14 + i * 9, 22);
      g.quadraticCurveTo(-12 + i * 9, 22 - fh, -10 + i * 9, 22);
      g.fill();
    }
  } else {
    g.fillStyle = '#16161a';
    g.beginPath();
    g.roundRect(-20, -4, 40, 28, 6);
    g.fill();
    glow(g, 0, 12, 20, `rgba(255,110,40,${0.25 + v.attack * 0.4})`);
    g.strokeStyle = '#8a5a2a';
    g.lineWidth = 3;
    for (let x = -12; x <= 12; x += 8) {
      g.beginPath();
      g.moveTo(x, -2);
      g.lineTo(x, 22);
      g.stroke();
    }
  }
  g.strokeStyle = '#b87333';
  g.lineWidth = 2.5;
  g.beginPath();
  g.roundRect(-20, -4, 40, 28, 6);
  g.stroke();
  g.restore();
  hurtFlash(g, b, 64);
  g.restore();
}

// ————————————————————————————————————— L'Intelligence Geôlière

export function drawWarden(g: G, b: BossEntity, v: BossLook, laser: number | null): void {
  const t = v.t;
  const accent = rage(b) ? '#ff3a5a' : '#5fe8ff';
  g.save();
  g.translate(b.x, b.y + Math.sin(t * 1.3) * 4);
  hurtShake(g, b);
  // Câbles qui pendent et ondulent, embouts lumineux.
  for (let i = 0; i < 5; i++) {
    const x0 = -28 + i * 14;
    const len = 46 + (i % 2) * 14;
    const sway = Math.sin(t * 2 + i) * 10;
    g.strokeStyle = '#1a1e28';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, 30);
    g.quadraticCurveTo(x0 + sway, 30 + len * 0.6, x0 + sway * 1.4, 30 + len);
    g.stroke();
    g.strokeStyle = 'rgba(95,232,255,0.35)';
    g.lineWidth = 1.5;
    g.stroke();
    const pulse = (t * 1.5 + i * 0.3) % 1;
    glow(g, x0 + sway * 1.4, 30 + len, 8 + pulse * 4, rage(b) ? 'rgba(255,58,90,0.8)' : 'rgba(95,232,255,0.8)');
  }
  // Anneaux orbitaux, avec leurs satellites.
  for (let i = 0; i < 3; i++) {
    g.save();
    g.rotate(t * (0.5 + i * 0.35) * (i % 2 ? -1 : 1) * (rage(b) ? 1.8 : 1));
    const rx = 66 - i * 6;
    const ry = 18 + i * 9;
    g.strokeStyle = i === 1 ? 'rgba(255,77,216,0.75)' : 'rgba(95,232,255,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.stroke();
    const a = t * (1.6 + i);
    g.fillStyle = i === 1 ? '#ff4dd8' : '#c8fbff';
    g.beginPath();
    g.arc(Math.cos(a) * rx, Math.sin(a) * ry, 3, 0, TAU);
    g.fill();
    g.restore();
  }
  // Coque : verre fumé, jointures de panneaux qui pulsent.
  g.save();
  breathe(g, t, 0.012, 3);
  g.fillStyle = vol(g, 0, 0, 46, '#f0f4fa', '#6a7488', '#0c1018');
  g.beginPath();
  g.arc(0, 0, 44, 0, TAU);
  g.fill();
  g.strokeStyle = '#0a0e16';
  g.lineWidth = 3;
  g.stroke();
  g.save();
  g.beginPath();
  g.arc(0, 0, 44, 0, TAU);
  g.clip();
  const beat = 0.35 + Math.max(0, Math.sin(t * 4)) * 0.5;
  g.strokeStyle = rage(b) ? `rgba(255,58,90,${beat})` : `rgba(95,232,255,${beat})`;
  g.lineWidth = 1.5;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + t * 0.1;
    g.beginPath();
    g.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
    g.lineTo(Math.cos(a) * 50, Math.sin(a) * 50);
    g.stroke();
  }
  g.beginPath();
  g.arc(0, 0, 30, 0, TAU);
  g.stroke();
  // Lignes de balayage.
  g.fillStyle = 'rgba(200,240,255,0.08)';
  const sy = ((t * 40) % 100) - 50;
  g.fillRect(-44, sy, 88, 6);
  cracks(g, b, 71, 40, 40, 0, 0, 'rgba(255,255,255,0.55)');
  g.restore();
  g.restore();
  // Œil : diaphragme à lamelles qui tourne, pupille qui vise.
  const look = laser ?? Math.atan2(v.lookY, v.lookX);
  const ex = Math.cos(look) * 7;
  const ey = Math.sin(look) * 5;
  g.fillStyle = '#05080e';
  g.beginPath();
  g.ellipse(0, 0, 25, 20, 0, 0, TAU);
  g.fill();
  const ec = v.open ? '#7dff8a' : accent;
  glow(g, ex, ey, 28, v.open ? 'rgba(125,255,138,0.55)' : rage(b) ? 'rgba(255,58,90,0.6)' : 'rgba(95,232,255,0.5)');
  g.save();
  g.translate(ex, ey);
  g.rotate(t * (v.attack > 0 ? 3 : 0.8));
  const aperture = v.open ? 0.95 : 0.55 + Math.sin(t * 2) * 0.1;
  for (let k = 0; k < 8; k++) {
    g.rotate(TAU / 8);
    g.fillStyle = k % 2 ? '#1a2232' : '#232c40';
    g.beginPath();
    g.moveTo(0, -16);
    g.lineTo(9, -16);
    g.lineTo(4 * aperture, -7 * aperture);
    g.closePath();
    g.fill();
  }
  g.restore();
  g.fillStyle = ec;
  g.beginPath();
  g.arc(ex, ey, 7 * aperture + 2, 0, TAU);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(ex - 2.5, ey - 2.5, 2.2, 0, TAU);
  g.fill();
  // Paupière électronique (clignement : deux volets).
  const sh = blink(t, 0.4);
  if (sh > 0) {
    g.fillStyle = '#3a4458';
    g.fillRect(-26, -20, 52, 20 * sh);
    g.fillRect(-26, 20 - 20 * sh, 52, 20 * sh);
  }
  hurtFlash(g, b, 60);
  g.restore();
}
