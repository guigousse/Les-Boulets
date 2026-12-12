/**
 * Rendu des deux dernières ères : la Cité Vapeur (cuivre, laiton, fonte,
 * fumée) et Néo-Orbite (verre, chrome, néons). Éléments propres aux ères,
 * habillages des éléments anciens, et paysages en parallaxe.
 */
import { ROOM_H } from '../data/geometry';
import type { HintIcon } from '../data/types';
import type {
  AntiGrav,
  Booster,
  BossEntity,
  Bumper,
  Crossbowman,
  Fan,
  ForceField,
  Guard,
  Piston,
  PipeMouth,
  SteamVent,
  Target,
  WallPipe,
  Automaton,
  Gear,
  Totem,
} from '../game/entities';
import { BLAST_HALF, BLAST_LEN, BLAST_WINDUP, BLOW_CHARGE, BLOW_HALF, BLOW_RANGE, BLOW_TIME, ColossusBoss, WALL_STEAM_HALF, FAN_HALF, LASER_LEN, PIPE_RADIUS, PISTON_HEAD, WardenBoss } from '../game/entities';
import type { Palette } from './ambience';

const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

export type ModernEra = 'steam' | 'future';

/** Ère moderne d'un niveau (d'après son identifiant), ou null. */
export function modernEra(levelId: string): ModernEra | null {
  if (levelId.startsWith('steam')) return 'steam';
  if (levelId.startsWith('future')) return 'future';
  return null;
}

function glow(g: G, x: number, y: number, r: number, color: string): void {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(x, y, 2, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.restore();
}

function rivet(g: G, x: number, y: number, r = 2.2): void {
  g.fillStyle = '#e8c27a';
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.arc(x + r * 0.3, y + r * 0.3, r * 0.6, 0, TAU);
  g.fill();
}

/** Roue dentée. */
function gear(g: G, x: number, y: number, r: number, teeth: number, rot: number, fill: string, stroke: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * TAU;
    const a1 = ((i + 1) / (teeth * 2)) * TAU;
    const rr = i % 2 ? r * 0.82 : r;
    g.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    g.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}

/** Trait néon (halo, puis cœur clair). */
function neonLine(g: G, pts: number[], color: string, width = 3, alpha = 1): void {
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [w, a] of [
    [width * 4, 0.18],
    [width * 2, 0.4],
    [width, 1],
  ] as const) {
    g.strokeStyle = color;
    g.globalAlpha = alpha * a;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i + 1 < pts.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, pts[i]!, pts[i + 1]!);
    g.stroke();
  }
  g.globalAlpha = alpha * 0.9;
  g.strokeStyle = '#ffffff';
  g.lineWidth = Math.max(1, width * 0.35);
  g.stroke();
  g.restore();
}

// ————————————————————————————————————— Cité Vapeur

/** Panache de fumée animé (rendu immédiat, sans particules). */
function plume(g: G, x: number, y: number, dx: number, dy: number, len: number, half: number, t: number, alpha: number): void {
  g.save();
  for (let i = 0; i < 9; i++) {
    const k = ((t * 1.6 + i / 9) % 1 + 1) % 1;
    const d = k * len;
    const w = half * (0.45 + k * 0.8);
    const wob = Math.sin(t * 5 + i * 2.1) * half * 0.25;
    const px = x + dx * d - dy * wob;
    const py = y + dy * d + dx * wob;
    g.globalAlpha = alpha * (1 - k) * 0.55;
    g.fillStyle = i % 2 ? '#f4efe6' : '#d8d2c8';
    g.beginPath();
    g.arc(px, py, w * 0.6, 0, TAU);
    g.fill();
  }
  g.restore();
}

export function drawSteamVent(g: G, v: SteamVent, t: number): void {
  // Grille de bouche dans le sens opposé au souffle.
  const w = v.x1 - v.x0;
  const h = v.y1 - v.y0;
  let gx: number, gy: number, gw: number, gh: number;
  if (v.dy !== 0) {
    gw = Math.min(w, 70);
    gh = 12;
    gx = v.x - gw / 2;
    gy = v.dy < 0 ? v.y1 - gh : v.y0;
  } else {
    gw = 12;
    gh = Math.min(h, 70);
    gx = v.dx > 0 ? v.x0 : v.x1 - gw;
    gy = v.y - gh / 2;
  }
  // Zone d'effet en pointillés quand elle va souffler.
  if (v.state !== 'idle') {
    g.save();
    g.strokeStyle = v.state === 'warn' ? `rgba(255,200,120,${0.3 + Math.sin(t * 24) * 0.2})` : 'rgba(255,240,220,0.22)';
    g.lineWidth = 2;
    g.setLineDash([6, 8]);
    g.strokeRect(v.x0, v.y0, w, h);
    g.restore();
  }
  // Grille de laiton.
  g.fillStyle = '#2a1c12';
  g.fillRect(gx - 3, gy - 3, gw + 6, gh + 6);
  g.fillStyle = v.state === 'warn' ? '#e09a4a' : '#b87333';
  g.fillRect(gx, gy, gw, gh);
  g.fillStyle = '#1a120a';
  if (v.dy !== 0) for (let x = gx + 5; x < gx + gw - 3; x += 8) g.fillRect(x, gy + 2, 3, gh - 4);
  else for (let y = gy + 5; y < gy + gh - 3; y += 8) g.fillRect(gx + 2, y, gw - 4, 3);
  rivet(g, gx + 2, gy + 2, 1.6);
  rivet(g, gx + gw - 2, gy + gh - 2, 1.6);
  // Fumée : quelques volutes au repos, sifflement, puis panache.
  const ox = gx + gw / 2;
  const oy = gy + gh / 2;
  const len = v.dy !== 0 ? h : w;
  const half = (v.dy !== 0 ? w : h) / 2;
  if (v.state === 'on') plume(g, ox, oy, v.dx, v.dy, len, half, t, 1 - v.k * 0.3);
  else if (v.state === 'warn') plume(g, ox, oy, v.dx, v.dy, len * 0.25, half * 0.5, t * 2, 0.8);
  else plume(g, ox, oy, v.dx, v.dy, 24, 8, t * 0.5, 0.35);
}

/** Couleur de bague partagée par deux tuyaux muraux jumeaux. */
const PAIR_COLORS = ['#4fd0ff', '#ff6a8a', '#9cff6a', '#ffcf4a', '#c58aff'];
function pairColor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return PAIR_COLORS[Math.abs(h) % PAIR_COLORS.length]!;
}

/** Tuyau mural : il sort du mur, bride de laiton ; ouvert, cracheur ou aspirant. */
export function drawWallPipe(g: G, p: WallPipe, t: number): void {
  const on = p.state === 'on';
  const warn = p.state === 'warn';
  g.save();
  g.translate(p.x, p.y);
  g.scale(p.dirX, 1);
  // Effets d'air sous le tuyau.
  if (p.mode === 'steam') {
    if (warn) {
      g.save();
      g.strokeStyle = `rgba(255,200,120,${0.3 + Math.sin(t * 24) * 0.2})`;
      g.lineWidth = 2;
      g.setLineDash([6, 8]);
      g.strokeRect(8, -WALL_STEAM_HALF, p.reach - 8, WALL_STEAM_HALF * 2);
      g.restore();
      plume(g, 10, 0, 1, 0, 40, 10, t * 2, 0.8);
    } else if (on) plume(g, 10, 0, 1, 0, p.reach, WALL_STEAM_HALF, t, 1 - p.k * 0.3);
    else plume(g, 10, 0, 1, 0.2, 18, 6, t * 0.5, 0.25);
  } else if (p.mode === 'suck' && (on || warn)) {
    // Volutes d'air qui convergent vers la bouche.
    g.save();
    g.strokeStyle = on ? 'rgba(190,235,255,0.55)' : `rgba(190,235,255,${0.2 + Math.sin(t * 20) * 0.12})`;
    g.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const k = 1 - (((t * (on ? 1.8 : 0.8) + i / 4) % 1) + 1) % 1;
      const r = 14 + k * (p.reach - 14);
      g.globalAlpha = 0.25 + (1 - k) * 0.6;
      g.beginPath();
      g.arc(4, 0, r, -0.9 + Math.sin(t * 3 + i) * 0.1, 0.9);
      g.stroke();
    }
    g.restore();
  }
  // Tronçon qui sort du mur.
  const gr = g.createLinearGradient(0, -13, 0, 13);
  gr.addColorStop(0, '#f2b878');
  gr.addColorStop(0.45, '#b06a2c');
  gr.addColorStop(1, '#5a3010');
  g.fillStyle = '#2a1a0e';
  g.fillRect(-30, -15, 34, 30);
  g.fillStyle = gr;
  g.fillRect(-30, -13, 32, 26);
  // Bague colorée : les deux tuyaux jumeaux ont la même.
  if (p.mode === 'open') {
    g.fillStyle = pairColor(p.to ?? p.id);
    g.fillRect(-14, -13, 6, 26);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(-14, -13, 6, 5);
  }
  // Bride de laiton.
  const fl = p.flash > 0 ? '#fff4d8' : warn ? '#f0aa5a' : '#c8963c';
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.roundRect(-1, -20, 11, 40, 3);
  g.fill();
  g.fillStyle = fl;
  g.beginPath();
  g.roundRect(0, -19, 9, 38, 3);
  g.fill();
  rivet(g, 4.5, -14, 1.6);
  rivet(g, 4.5, 14, 1.6);
  // Bouche.
  g.fillStyle = '#120a06';
  g.beginPath();
  g.ellipse(8, 0, 4.5, 12, 0, 0, TAU);
  g.fill();
  if (p.mode === 'suck') {
    g.strokeStyle = '#8a6a3a';
    g.lineWidth = 1.5;
    for (const y of [-7, 0, 7]) {
      g.beginPath();
      g.moveTo(5, y);
      g.lineTo(11, y);
      g.stroke();
    }
  }
  if (p.mode === 'open') {
    // Flèches : là où ça entre, là où ça sort.
    const inlet = p.to !== null;
    const k = (t * 1.6) % 1;
    g.strokeStyle = `rgba(255,236,200,${0.7 * (1 - k)})`;
    g.lineWidth = 2.5;
    const ax = inlet ? 40 - k * 22 : 16 + k * 22;
    const s = inlet ? -1 : 1;
    g.beginPath();
    g.moveTo(ax - 5 * s, -6);
    g.lineTo(ax, 0);
    g.lineTo(ax - 5 * s, 6);
    g.stroke();
  }
  // Voyant : vapeur (orange) ou aspiration (bleu), qui clignote avant d'agir.
  if (p.mode !== 'open') {
    const lit = on ? 1 : warn ? 0.5 + Math.sin(t * 30) * 0.5 : 0.15;
    const c = p.mode === 'steam' ? '255,140,40' : '110,200,255';
    g.fillStyle = '#2a1a0e';
    g.beginPath();
    g.arc(-10, -19, 5, 0, TAU);
    g.fill();
    g.fillStyle = `rgba(${c},${0.25 + lit * 0.75})`;
    g.beginPath();
    g.arc(-10, -19, 3.5, 0, TAU);
    g.fill();
    if (lit > 0.5) glow(g, -10, -19, 12, `rgba(${c},0.45)`);
  }
  g.restore();
}

/**
 * Tube d'un tuyau mural, sous la table. Quand le boulet y file, le tube gonfle
 * à l'endroit où il passe.
 */
export function drawWallTube(g: G, from: WallPipe, to: WallPipe, bulge: { x: number; y: number } | null): void {
  const pts = [from.x - from.dirX * 4, from.y, ...from.via, to.x - to.dirX * 4, to.y];
  const path = () => {
    g.beginPath();
    for (let i = 0; i + 1 < pts.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, pts[i]!, pts[i + 1]!);
  };
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.globalAlpha = 0.55;
  g.strokeStyle = '#2a1a0e';
  g.lineWidth = 18;
  path();
  g.stroke();
  g.strokeStyle = '#8a5428';
  g.lineWidth = 13;
  path();
  g.stroke();
  g.strokeStyle = 'rgba(255,210,150,0.5)';
  g.lineWidth = 3;
  g.translate(-2, -2);
  path();
  g.stroke();
  g.restore();
  // Bague colorée au milieu : le même repère que les deux bouches.
  const c = pairColor(from.to ?? from.id);
  const mx = (pts[0]! + pts[pts.length - 2]!) / 2;
  const my = (pts[1]! + pts[pts.length - 1]!) / 2;
  if (!from.via.length) {
    g.save();
    g.globalAlpha = 0.6;
    g.fillStyle = c;
    g.beginPath();
    g.arc(mx, my, 5, 0, TAU);
    g.fill();
    g.restore();
  }
  if (!bulge) return;
  // Le renflement : le tube se dilate autour du boulet caché.
  g.save();
  const gr = g.createRadialGradient(bulge.x - 4, bulge.y - 5, 2, bulge.x, bulge.y, 18);
  gr.addColorStop(0, '#ffd8a0');
  gr.addColorStop(0.55, '#b06a2c');
  gr.addColorStop(1, '#4a2a10');
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.arc(bulge.x, bulge.y, 19, 0, TAU);
  g.fill();
  g.fillStyle = gr;
  g.beginPath();
  g.arc(bulge.x, bulge.y, 17, 0, TAU);
  g.fill();
  glow(g, bulge.x, bulge.y, 30, 'rgba(255,190,110,0.35)');
  g.restore();
}

/** Engrenage au sol : dents, moyeu et trous où tournent les pièces. */
export function drawGear(g: G, e: Gear, t: number): void {
  const r = e.r;
  const teeth = Math.max(10, Math.round(r / 4.2));
  g.save();
  g.translate(e.x, e.y);
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.arc(3, 4, r + 4, 0, TAU);
  g.fill();
  g.rotate(e.angle);
  // Couronne dentée.
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * TAU;
    const a1 = a0 + (TAU / teeth) * 0.5;
    g.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    g.lineTo(Math.cos(a0 + 0.04) * (r + 6), Math.sin(a0 + 0.04) * (r + 6));
    g.lineTo(Math.cos(a1 - 0.04) * (r + 6), Math.sin(a1 - 0.04) * (r + 6));
    g.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
  }
  g.closePath();
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r + 6);
  gr.addColorStop(0, '#e8b064');
  gr.addColorStop(0.7, '#a8662a');
  gr.addColorStop(1, '#5a3412');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = '#2a1a0e';
  g.lineWidth = 2;
  g.stroke();
  // Jante intérieure.
  g.strokeStyle = 'rgba(42,26,14,0.6)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, r * 0.84, 0, TAU);
  g.stroke();
  // Trous (les pièces y sont logées).
  for (let i = 0; i < e.holes; i++) {
    const a = (i / e.holes) * TAU;
    g.fillStyle = '#1a100a';
    g.beginPath();
    g.arc(Math.cos(a) * e.holeR, Math.sin(a) * e.holeR, 11, 0, TAU);
    g.fill();
    g.strokeStyle = '#d8a050';
    g.lineWidth = 1.5;
    g.stroke();
  }
  // Moyeu.
  g.fillStyle = '#3a2614';
  g.beginPath();
  g.arc(0, 0, 9, 0, TAU);
  g.fill();
  g.fillStyle = '#d8a050';
  g.beginPath();
  g.arc(0, 0, 5, 0, TAU);
  g.fill();
  rivet(g, 0, 0, 2);
  g.restore();
  // Flèche de sens de rotation, discrète.
  const k = (t * 0.8) % 1;
  g.save();
  g.translate(e.x, e.y);
  g.strokeStyle = `rgba(255,230,180,${0.25 + 0.15 * Math.sin(t * 3)})`;
  g.lineWidth = 2;
  const s = Math.sign(e.speed) || 1;
  const a0 = e.angle * 0.2 + k * 0.2;
  g.beginPath();
  g.arc(0, 0, r + 12, a0, a0 + s * 0.8, s < 0);
  g.stroke();
  g.restore();
}

/** Automate souffleur : chaudière sur roue, soufflet dans le dos, pavillon vers le trou. */
export function drawBlower(g: G, a: Automaton, t: number): void {
  const charge = a.state === 'charge' ? a.stateT / BLOW_CHARGE : 0;
  const blow = a.state === 'blow' ? a.stateT / BLOW_TIME : 0;
  // Cône de souffle (sous le corps).
  if (a.state !== 'walk') {
    g.save();
    g.translate(a.x, a.y);
    g.rotate(a.aim);
    const len = a.state === 'blow' ? BLOW_RANGE : BLOW_RANGE * 0.35 * charge;
    const grd = g.createLinearGradient(0, 0, len, 0);
    const al = a.state === 'blow' ? 0.28 * (1 - blow * 0.5) : 0.12 + Math.sin(t * 26) * 0.06;
    grd.addColorStop(0, `rgba(220,240,255,${al})`);
    grd.addColorStop(1, 'rgba(220,240,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(16, 0);
    g.arc(0, 0, len, -BLOW_HALF, BLOW_HALF);
    g.closePath();
    g.fill();
    if (a.state === 'blow') {
      g.strokeStyle = 'rgba(240,250,255,0.5)';
      g.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const k = ((t * 2.4 + i / 5) % 1 + 1) % 1;
        const r = 26 + k * (len - 26);
        const sp = (i - 2) * 0.17;
        g.globalAlpha = 1 - k;
        g.beginPath();
        g.moveTo(Math.cos(sp) * r, Math.sin(sp) * r);
        g.lineTo(Math.cos(sp) * (r + 22), Math.sin(sp) * (r + 22));
        g.stroke();
      }
    }
    g.restore();
  }
  // Soufflet dans le dos : il gonfle, puis se vide.
  const inflate = a.state === 'charge' ? charge : a.state === 'blow' ? 1 - blow : 0.15 + Math.sin(t * 2) * 0.05;
  g.save();
  g.translate(a.x - a.dir * 18, a.y - 4);
  g.fillStyle = '#5a3a1e';
  g.strokeStyle = '#2a1a0e';
  g.lineWidth = 1.5;
  const bw = 7 + inflate * 7;
  g.beginPath();
  g.moveTo(0, -12);
  g.quadraticCurveTo(-a.dir * bw * 1.6, 0, 0, 12);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = '#8a6036';
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.moveTo(0, i * 6);
    g.lineTo(-a.dir * bw * (1 - Math.abs(i) * 0.4), i * 6);
    g.stroke();
  }
  g.restore();
  drawAutomaton(g, a, t);
  // Pavillon (trompe) orienté vers le trou.
  g.save();
  g.translate(a.x, a.y);
  g.rotate(a.aim);
  const sh = a.state === 'blow' ? Math.sin(t * 60) * 1.2 : 0;
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.moveTo(8, -5 + sh);
  g.lineTo(30, -11);
  g.lineTo(30, 11);
  g.lineTo(8, 5 + sh);
  g.closePath();
  g.fill();
  const hg = g.createLinearGradient(0, -10, 0, 10);
  hg.addColorStop(0, '#ffd890');
  hg.addColorStop(1, '#a0661e');
  g.fillStyle = a.flash > 0 ? '#ffffff' : hg;
  g.beginPath();
  g.moveTo(9, -3.5 + sh);
  g.lineTo(29, -9);
  g.lineTo(29, 9);
  g.lineTo(9, 3.5 + sh);
  g.closePath();
  g.fill();
  g.fillStyle = '#120a06';
  g.beginPath();
  g.ellipse(29, 0, 2.5, 8, 0, 0, TAU);
  g.fill();
  g.restore();
  // Avertissement : « ! » au-dessus quand il gonfle.
  if (a.state === 'charge') {
    g.save();
    g.fillStyle = `rgba(255,220,120,${0.6 + Math.sin(t * 30) * 0.4})`;
    g.font = 'bold 18px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('!', a.x, a.y - 54);
    g.restore();
  }
}

/** Tube pneumatique (dessiné une fois, depuis la bouche d'entrée). */
export function drawPipeTube(g: G, from: PipeMouth, to: PipeMouth, era: ModernEra): void {
  const pts = [from.x, from.y, ...from.via, to.x, to.y];
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const path = () => {
    g.beginPath();
    for (let i = 0; i + 1 < pts.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, pts[i]!, pts[i + 1]!);
  };
  if (era === 'future') {
    g.globalAlpha = 0.5;
    g.strokeStyle = '#0a2a3a';
    g.lineWidth = 22;
    path();
    g.stroke();
    g.globalAlpha = 1;
    g.restore();
    neonLine(g, pts, '#5fe8ff', 2, 0.45);
    return;
  }
  g.globalAlpha = 0.85;
  g.strokeStyle = '#2a1a0e';
  g.lineWidth = 24;
  path();
  g.stroke();
  g.strokeStyle = '#8a5428';
  g.lineWidth = 18;
  path();
  g.stroke();
  g.strokeStyle = 'rgba(255,210,150,0.35)';
  g.lineWidth = 5;
  g.translate(-3, -3);
  path();
  g.stroke();
  g.restore();
  // Colliers de cuivre aux coudes.
  for (let i = 2; i + 3 < pts.length; i += 2) {
    g.fillStyle = '#c88a3a';
    g.beginPath();
    g.arc(pts[i]!, pts[i + 1]!, 12, 0, TAU);
    g.fill();
    rivet(g, pts[i]!, pts[i + 1]!, 2.5);
  }
}

export function drawPipeMouth(g: G, p: PipeMouth, t: number, era: ModernEra): void {
  const inlet = p.to !== null;
  const r = PIPE_RADIUS;
  g.save();
  g.translate(p.x, p.y);
  if (era === 'future') {
    // Portail de téléportation.
    const c = inlet ? '#5fe8ff' : '#ff4dd8';
    glow(g, 0, 0, r * 2.2, inlet ? 'rgba(95,232,255,0.35)' : 'rgba(255,77,216,0.3)');
    g.fillStyle = '#06101a';
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.rotate(t * (inlet ? 3 : -3));
    g.strokeStyle = c;
    g.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(0, 0, r - 2 - i * 4, i, i + Math.PI * 1.2);
      g.stroke();
    }
    g.restore();
    return;
  }
  // Pavillon de cuivre orienté vers la sortie.
  g.rotate(p.out);
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.ellipse(4, 0, r + 4, r + 3, 0, 0, TAU);
  g.fill();
  const gr = g.createLinearGradient(0, -r, 0, r);
  gr.addColorStop(0, '#f0b070');
  gr.addColorStop(1, '#7a4418');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(2, 0, r + 1, r, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#120a06';
  g.beginPath();
  g.ellipse(6, 0, r * 0.55, r * 0.7, 0, 0, TAU);
  g.fill();
  if (inlet) {
    // Aspiration : petites flèches qui rentrent.
    g.strokeStyle = `rgba(255,230,190,${0.4 + Math.sin(t * 8) * 0.3})`;
    g.lineWidth = 2;
    const k = (t * 2) % 1;
    g.beginPath();
    g.arc(6, 0, r * 0.55 * (1 - k) + 2, 0, TAU);
    g.stroke();
  }
  for (let i = 0; i < 6; i++) rivet(g, 2 + Math.cos((i / 6) * TAU) * (r - 1), Math.sin((i / 6) * TAU) * (r - 2), 1.5);
  g.restore();
}

export function drawPiston(g: G, p: Piston, t: number): void {
  const ang = Math.atan2(p.dy, p.dx);
  const reach = PISTON_HEAD + p.ext * p.len;
  g.save();
  g.translate(p.bx, p.by);
  g.rotate(ang);
  // Cylindre (socle).
  g.fillStyle = '#3a2a1a';
  g.fillRect(-14, -16, 18, 32);
  g.fillStyle = '#8a5a2a';
  g.fillRect(-12, -14, 14, 28);
  rivet(g, -6, -9);
  rivet(g, -6, 9);
  // Avertissement : le cylindre fume et la diode rougit.
  if (p.phaseName === 'warn') {
    glow(g, 0, 0, 30, `rgba(255,120,40,${0.3 + Math.sin(t * 30) * 0.2})`);
    plume(g, 0, -14, 0, -1, 18, 6, t * 3, 0.7);
  }
  // Tige d'acier.
  g.fillStyle = '#c8ced8';
  g.fillRect(0, -4, Math.max(0, reach - PISTON_HEAD * 0.6), 8);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(0, -3, Math.max(0, reach - PISTON_HEAD * 0.6), 2);
  // Tête : tampon de fonte cerclé de laiton.
  g.translate(reach, 0);
  g.fillStyle = p.flash > 0 ? '#ffffff' : '#4a4a52';
  g.beginPath();
  g.roundRect(-PISTON_HEAD * 0.6, -PISTON_HEAD, PISTON_HEAD * 1.4, PISTON_HEAD * 2, 4);
  g.fill();
  g.strokeStyle = '#c88a3a';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = p.phaseName === 'out' || p.phaseName === 'hold' ? '#ff8a3a' : '#e8c27a';
  g.fillRect(PISTON_HEAD * 0.5, -PISTON_HEAD + 3, 3, PISTON_HEAD * 2 - 6);
  g.restore();
}

export function drawFan(g: G, f: Fan, t: number): void {
  const ux = Math.cos(f.angle);
  const uy = Math.sin(f.angle);
  // Courant d'air : traits qui filent dans le souffle.
  g.save();
  g.strokeStyle = 'rgba(230,240,255,0.32)';
  g.lineWidth = 2;
  g.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const k = ((t * 1.3 + i * 0.37) % 1 + 1) % 1;
    const along = 20 + k * (f.range - 20);
    const across = (((i * 0.618) % 1) - 0.5) * FAN_HALF * 1.8;
    const x = f.x + ux * along - uy * across;
    const y = f.y + uy * along + ux * across;
    g.globalAlpha = 1 - k;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + ux * 16, y + uy * 16);
    g.stroke();
  }
  g.restore();
  // Indicateur de la prochaine orientation.
  if (f.angles.length > 1) {
    const nxt = f.angles[(f.index + 1) % f.angles.length]!;
    g.strokeStyle = 'rgba(255,220,140,0.4)';
    g.lineWidth = 2;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(f.x + Math.cos(nxt) * 22, f.y + Math.sin(nxt) * 22);
    g.lineTo(f.x + Math.cos(nxt) * 36, f.y + Math.sin(nxt) * 36);
    g.stroke();
    g.setLineDash([]);
  }
  g.save();
  g.translate(f.x, f.y);
  g.rotate(f.angle);
  // Carter en laiton (cône ouvert vers le souffle).
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.moveTo(-14, -14);
  g.lineTo(14, -22);
  g.lineTo(14, 22);
  g.lineTo(-14, 14);
  g.closePath();
  g.fill();
  g.fillStyle = f.flash > 0 ? '#ffffff' : '#b87333';
  g.beginPath();
  g.moveTo(-12, -12);
  g.lineTo(12, -19);
  g.lineTo(12, 19);
  g.lineTo(-12, 12);
  g.closePath();
  g.fill();
  // Hélice vue de profil (pales qui défilent).
  g.fillStyle = '#e8e0d0';
  for (let i = 0; i < 3; i++) {
    const s = Math.sin(f.spin + (i * TAU) / 3);
    g.fillRect(12, s * 16 - 2, 4, 5);
  }
  rivet(g, -6, 0, 3);
  g.restore();
}

/** Cible de l'ère vapeur : manomètre dont l'aiguille monte en zone rouge. */
export function drawGauge(g: G, tg: Target, t: number): void {
  const r = tg.r + 2;
  if (tg.lit) glow(g, tg.x, tg.y, r * 2.4, 'rgba(255,150,60,0.5)');
  g.save();
  g.translate(tg.x, tg.y);
  g.fillStyle = '#2a1a0e';
  g.beginPath();
  g.arc(0, 0, r + 4, 0, TAU);
  g.fill();
  g.fillStyle = tg.flash > 0 ? '#ffffff' : '#c88a3a';
  g.beginPath();
  g.arc(0, 0, r + 2, 0, TAU);
  g.fill();
  g.fillStyle = '#f4ead4';
  g.beginPath();
  g.arc(0, 0, r - 2, 0, TAU);
  g.fill();
  // Zone rouge.
  g.strokeStyle = '#c0392b';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, r - 5, -0.4, 0.75);
  g.stroke();
  g.strokeStyle = '#3a2a1a';
  g.lineWidth = 1.2;
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 0.75 + (i / 6) * Math.PI * 1.5;
    g.beginPath();
    g.moveTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
    g.lineTo(Math.cos(a) * (r - 7), Math.sin(a) * (r - 7));
    g.stroke();
  }
  const a = tg.lit ? 0.35 + Math.sin(t * 20) * 0.08 : Math.PI * 0.8 + Math.sin(t * 2 + tg.x) * 0.15;
  g.strokeStyle = '#c0392b';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
  g.stroke();
  rivet(g, 0, 0, 2.5);
  g.restore();
}

/** Bumper vapeur : roue dentée de laiton autour d'un moyeu de fonte. */
export function drawGearBumper(g: G, b: Bumper, t: number): void {
  const f = b.flash > 0 ? b.flash / 0.18 : 0;
  const r = b.r * (1 + f * 0.12);
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(b.x + 4, b.y + 6, r, r * 0.9, 0, 0, TAU);
  g.fill();
  if (f > 0) glow(g, b.x, b.y, r * 2, `rgba(255,170,80,${f * 0.6})`);
  gear(g, b.x, b.y, r + 3, 12, t * 0.4 + b.x, f > 0 ? '#ffe0a0' : '#c88a3a', '#3a2010');
  g.fillStyle = '#3a3a42';
  g.beginPath();
  g.arc(b.x, b.y, r * 0.62, 0, TAU);
  g.fill();
  g.strokeStyle = '#e8c27a';
  g.lineWidth = 2;
  g.stroke();
  for (let i = 0; i < 6; i++) rivet(g, b.x + Math.cos((i / 6) * TAU) * r * 0.45, b.y + Math.sin((i / 6) * TAU) * r * 0.45, 1.8);
  g.fillStyle = f > 0 ? '#fff3d0' : '#e85a2a';
  g.beginPath();
  g.arc(b.x, b.y, r * 0.22, 0, TAU);
  g.fill();
}

/** Totem vapeur : chaudière-compteur, une colonne de pression qui se remplit. */
export function drawBoilerTotem(g: G, tt: Totem, t: number, neon: boolean): void {
  g.save();
  g.translate(tt.x, tt.y);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(3, 20, 15, 5, 0, 0, TAU);
  g.fill();
  if (neon) {
    // Pylône holographique.
    g.fillStyle = tt.flash > 0 ? '#ffffff' : '#1a2a3a';
    g.beginPath();
    g.moveTo(-12, 18);
    g.lineTo(-7, -18);
    g.lineTo(7, -18);
    g.lineTo(12, 18);
    g.closePath();
    g.fill();
    g.strokeStyle = '#5fe8ff';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
    neonLine(g, [tt.x - 4, tt.y + 12, tt.x - 2, tt.y - 14], '#ff4dd8', 2, 0.8);
    neonLine(g, [tt.x + 4, tt.y + 12, tt.x + 2, tt.y - 14], '#5fe8ff', 2, 0.8);
    glow(g, tt.x, tt.y - 24, 18, 'rgba(95,232,255,0.6)');
    g.fillStyle = '#e8ffff';
    g.beginPath();
    g.arc(tt.x, tt.y - 24, 4 + Math.sin(t * 5 + tt.x) * 1.2, 0, TAU);
    g.fill();
    return;
  }
  g.fillStyle = tt.flash > 0 ? '#ffffff' : '#5a3a1e';
  g.beginPath();
  g.roundRect(-13, -20, 26, 38, 8);
  g.fill();
  g.strokeStyle = '#c88a3a';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#c88a3a';
  g.fillRect(-15, -6, 30, 3);
  g.fillRect(-15, 8, 30, 3);
  g.fillStyle = '#e8c27a';
  g.fillRect(-3, -30, 6, 10);
  plume(g, 0, -30, 0, -1, 20, 5, t, 0.6);
  rivet(g, -8, -13);
  rivet(g, 8, -13);
  rivet(g, -8, 1);
  rivet(g, 8, 1);
  g.restore();
}

/** Le Colosse à Vapeur : automate-chaudière à deux cheminées. */
/** Jet de vapeur du Colosse (préparation pointillée, puis panache). */
export function drawColossusFx(g: G, b: BossEntity, t: number): void {
  const c = b instanceof ColossusBoss ? b : null;
  if (c && c.blastT > 0) {
    const wind = c.blastT < BLAST_WINDUP;
    if (wind) {
      g.save();
      g.strokeStyle = `rgba(255,120,60,${0.35 + Math.sin(t * 30) * 0.2})`;
      g.lineWidth = 2;
      g.setLineDash([6, 6]);
      g.strokeRect(b.x - BLAST_HALF, b.y + 40, BLAST_HALF * 2, BLAST_LEN);
      g.restore();
    } else plume(g, b.x, b.y + 40, 0, 1, BLAST_LEN, BLAST_HALF, t * 1.5, 1);
  }
}

/** Laser (sous le corps) ou bouclier hexagonal (par-dessus) de l'Intelligence. */
export function drawWardenFx(g: G, b: BossEntity, t: number, open: boolean, layer: 'under' | 'over'): void {
  const w = b instanceof WardenBoss ? b : null;
  if (layer === 'under') {
    if (w?.laserOn) {
      const x2 = b.x + Math.cos(w.laser) * LASER_LEN;
      const y2 = b.y + Math.sin(w.laser) * LASER_LEN;
      neonLine(g, [b.x + Math.cos(w.laser) * 40, b.y + Math.sin(w.laser) * 40, x2, y2], '#ff3a5a', 4, 0.95);
      glow(g, x2, y2, 18, 'rgba(255,58,90,0.7)');
    } else if (w) glow(g, b.x, b.y + 30, 22, `rgba(255,58,90,${0.2 + Math.sin(t * 8) * 0.1})`);
    return;
  }
  if (!open) {
    const pts: number[] = [];
    for (let i = 0; i <= 6; i++) pts.push(b.x + Math.cos((i / 6) * TAU + t * 0.3) * 58, b.y + Math.sin((i / 6) * TAU + t * 0.3) * 58);
    neonLine(g, pts, '#5fe8ff', 2.5, 0.75 + Math.sin(t * 4) * 0.15);
  }
}

// ————————————————————————————————————— Néo-Orbite

export function drawAntiGrav(g: G, a: AntiGrav, t: number): void {
  const w = a.x1 - a.x0;
  const h = a.y1 - a.y0;
  const on = a.state === 'on';
  const blink = on && a.k > 0.8 ? 0.5 + 0.5 * Math.sin(t * 30) : 1;
  const alpha = (on ? 0.9 : a.state === 'warn' ? 0.45 + Math.sin(t * 20) * 0.2 : 0.2) * blink;
  g.save();
  g.globalAlpha = alpha;
  const gr = g.createLinearGradient(0, a.y1, 0, a.y0);
  gr.addColorStop(0, 'rgba(120,160,255,0.05)');
  gr.addColorStop(1, 'rgba(180,120,255,0.28)');
  g.fillStyle = gr;
  g.beginPath();
  g.roundRect(a.x0, a.y0, w, h, 26);
  g.fill();
  g.strokeStyle = '#b48aff';
  g.lineWidth = 2;
  g.setLineDash(on ? [] : [8, 8]);
  g.stroke();
  g.setLineDash([]);
  // Bulles qui montent.
  if (on) {
    g.fillStyle = 'rgba(220,200,255,0.6)';
    for (let i = 0; i < 10; i++) {
      const k = ((t * 0.35 + i * 0.173) % 1 + 1) % 1;
      const x = a.x0 + 10 + (((i * 0.618) % 1) * (w - 20)) + Math.sin(t * 2 + i) * 4;
      const y = a.y1 - 8 - k * (h - 16);
      g.beginPath();
      g.arc(x, y, 2 + (i % 3), 0, TAU);
      g.fill();
    }
  }
  g.restore();
  // Émetteurs au sol.
  for (const x of [a.x0 + 12, a.x1 - 12]) {
    g.fillStyle = '#1a1a2a';
    g.fillRect(x - 8, a.y1 - 4, 16, 6);
    g.fillStyle = on ? '#d0b0ff' : '#5a4a7a';
    g.fillRect(x - 5, a.y1 - 3, 10, 2);
  }
}

export function drawForceField(g: G, f: ForceField, t: number): void {
  // Bornes.
  for (const [x, y] of [
    [f.x1, f.y1],
    [f.x2, f.y2],
  ] as const) {
    g.fillStyle = '#1a2230';
    g.beginPath();
    g.arc(x, y, 8, 0, TAU);
    g.fill();
    g.strokeStyle = '#8ab0d0';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = f.state === 'on' ? '#5fe8ff' : f.state === 'warn' ? '#ffd45c' : '#2a4a5a';
    g.beginPath();
    g.arc(x, y, 3.5, 0, TAU);
    g.fill();
  }
  if (f.state === 'idle') return;
  if (f.state === 'warn') {
    g.save();
    g.strokeStyle = `rgba(95,232,255,${0.25 + Math.sin(t * 25) * 0.15})`;
    g.lineWidth = 2;
    g.setLineDash([4, 7]);
    g.beginPath();
    g.moveTo(f.x1, f.y1);
    g.lineTo(f.x2, f.y2);
    g.stroke();
    g.restore();
    return;
  }
  // Barrière : un trait qui ondule (pointillé tant qu'elle attend le boulet).
  if (!f.solid) {
    neonLine(g, [f.x1, f.y1, f.x2, f.y2], '#5fe8ff', 1.5, 0.4);
    return;
  }
  const pts: number[] = [];
  const n = 14;
  const dx = f.x2 - f.x1;
  const dy = f.y2 - f.y1;
  const l = Math.hypot(dx, dy) || 1;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const wob = i === 0 || i === n ? 0 : Math.sin(t * 22 + i * 1.7) * 3;
    pts.push(f.x1 + dx * k - (dy / l) * wob, f.y1 + dy * k + (dx / l) * wob);
  }
  neonLine(g, pts, f.flash > 0 ? '#ffffff' : '#5fe8ff', 3, 0.95);
}

export function drawBooster(g: G, b: Booster, t: number): void {
  const ux = Math.cos(b.angle);
  const uy = Math.sin(b.angle);
  const f = b.flash > 0 ? b.flash / 0.4 : 0;
  glow(g, b.x, b.y, 40 + f * 20, `rgba(255,140,40,${0.25 + f * 0.4})`);
  // Chevrons qui défilent dans le sens de la poussée.
  for (let i = 0; i < 3; i++) {
    const k = ((t * 2 + i / 3) % 1 + 1) % 1;
    const d = -14 + k * 40;
    const cx = b.x + ux * d;
    const cy = b.y + uy * d;
    g.save();
    g.globalAlpha = 1 - k;
    g.strokeStyle = '#ffb040';
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - ux * 6 - uy * 8, cy - uy * 6 + ux * 8);
    g.lineTo(cx, cy);
    g.lineTo(cx - ux * 6 + uy * 8, cy - uy * 6 - ux * 8);
    g.stroke();
    g.restore();
  }
  // Anneau (vu de biais, perpendiculaire à la poussée).
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.angle);
  g.strokeStyle = '#1a1a24';
  g.lineWidth = 8;
  g.beginPath();
  g.ellipse(0, 0, 8, 20, 0, 0, TAU);
  g.stroke();
  g.strokeStyle = f > 0 ? '#ffffff' : '#ff8a2a';
  g.lineWidth = 4;
  g.stroke();
  g.restore();
}

/** Cible de l'ère du futur : nœud lumineux, numéroté dans les séquences. */
export function drawNode(g: G, tg: Target, t: number, order: number, next: boolean): void {
  const r = tg.r;
  const c = tg.lit ? '#7dff8a' : next ? '#5fe8ff' : '#ff4dd8';
  glow(g, tg.x, tg.y, r * (tg.lit ? 3 : 2.2), tg.lit ? 'rgba(125,255,138,0.5)' : next ? 'rgba(95,232,255,0.45)' : 'rgba(255,77,216,0.25)');
  g.save();
  g.translate(tg.x, tg.y);
  g.fillStyle = tg.flash > 0 ? '#ffffff' : '#0c1220';
  g.beginPath();
  for (let i = 0; i < 6; i++) g.lineTo(Math.cos((i / 6) * TAU + Math.PI / 6) * (r + 3), Math.sin((i / 6) * TAU + Math.PI / 6) * (r + 3));
  g.closePath();
  g.fill();
  g.strokeStyle = c;
  g.lineWidth = 2.5;
  g.stroke();
  g.rotate(t * (tg.lit ? 2 : 0.6));
  g.strokeStyle = c;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(0, 0, r - 4, 0, Math.PI * 1.3);
  g.stroke();
  g.restore();
  if (order >= 0) {
    g.font = `bold 14px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = tg.lit ? '#0c1220' : '#ffffff';
    if (tg.lit) {
      g.fillStyle = '#7dff8a';
      g.beginPath();
      g.arc(tg.x, tg.y, r - 6, 0, TAU);
      g.fill();
      g.fillStyle = '#0c1220';
    }
    g.fillText(String(order + 1), tg.x, tg.y + 1);
  } else {
    g.fillStyle = tg.lit ? '#7dff8a' : c;
    g.beginPath();
    g.arc(tg.x, tg.y, 4, 0, TAU);
    g.fill();
  }
}

/** Bumper néon : anneau de chrome et cœur de plasma. */
export function drawNeonBumper(g: G, b: Bumper, t: number): void {
  const f = b.flash > 0 ? b.flash / 0.18 : 0;
  const r = b.r * (1 + f * 0.14);
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.ellipse(b.x + 4, b.y + 6, r, r * 0.9, 0, 0, TAU);
  g.fill();
  glow(g, b.x, b.y, r * 1.9, `rgba(255,77,216,${0.25 + f * 0.5})`);
  const gr = g.createRadialGradient(b.x - r * 0.3, b.y - r * 0.3, 2, b.x, b.y, r);
  gr.addColorStop(0, '#f0f4ff');
  gr.addColorStop(0.6, '#8a94b0');
  gr.addColorStop(1, '#2a3040');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(b.x, b.y, r, 0, TAU);
  g.fill();
  g.fillStyle = '#0c1220';
  g.beginPath();
  g.arc(b.x, b.y, r * 0.62, 0, TAU);
  g.fill();
  const ring: number[] = [];
  for (let i = 0; i <= 24; i++) ring.push(b.x + Math.cos((i / 24) * TAU) * r * 0.62, b.y + Math.sin((i / 24) * TAU) * r * 0.62);
  neonLine(g, ring, f > 0 ? '#ffffff' : '#ff4dd8', 2.5);
  g.fillStyle = f > 0 ? '#ffffff' : '#5fe8ff';
  g.beginPath();
  g.arc(b.x, b.y, r * 0.22 + Math.sin(t * 6 + b.x) * 1.2, 0, TAU);
  g.fill();
}

/** Garde de l'ère du futur : drone de sécurité à hélices. */
export function drawDrone(g: G, d: Guard, t: number): void {
  g.save();
  g.translate(d.x, d.y + Math.sin(t * 4 + d.x) * 3);
  if (d.hurt > 0) g.translate((Math.random() - 0.5) * 4, 0);
  for (const s of [-1, 1]) {
    g.strokeStyle = '#3a4050';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(s * 8, -6);
    g.lineTo(s * 20, -16);
    g.stroke();
    g.fillStyle = 'rgba(200,220,255,0.5)';
    g.beginPath();
    g.ellipse(s * 20, -18, 11 * Math.abs(Math.cos(t * 30 + s)), 2.5, 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = d.flash > 0 ? '#ffffff' : '#c8d0dc';
  g.strokeStyle = '#1a1e28';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(0, 2, 18, 14, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = '#0c1220';
  g.beginPath();
  g.roundRect(-12, -4, 24, 10, 5);
  g.fill();
  g.fillStyle = '#ff3a5a';
  g.beginPath();
  g.arc(d.dir * 5, 1, 3.5, 0, TAU);
  g.fill();
  glow(g, d.dir * 5, 1, 10, 'rgba(255,58,90,0.6)');
  g.restore();
}

/** Arbalétrier de l'ère du futur : tourelle à plasma. */
export function drawTurret(g: G, c: Crossbowman, t: number): void {
  if (c.aim > 0) {
    neonLine(g, [c.x, c.y, c.aimX, c.aimY], '#ff3a5a', 1, 0.2 + c.aim * 0.5);
    g.strokeStyle = `rgba(255,58,90,${0.5 + c.aim * 0.5})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(c.aimX, c.aimY, 16 - c.aim * 6, 0, TAU);
    g.stroke();
  }
  for (const q of c.bolts) {
    glow(g, q.x, q.y, 14, 'rgba(255,77,216,0.7)');
    g.fillStyle = '#ffe0ff';
    g.beginPath();
    g.arc(q.x, q.y, 4, 0, TAU);
    g.fill();
  }
  const aim = c.aim > 0 ? Math.atan2(c.aimY - c.y || 1, c.aimX - c.x) : Math.PI / 2 + Math.sin(t * 1.5 + c.x) * 0.6;
  g.save();
  g.translate(c.x, c.y);
  if (c.hurt > 0) g.translate((Math.random() - 0.5) * 4, 0);
  g.fillStyle = '#2a3040';
  g.beginPath();
  g.moveTo(-16, 18);
  g.lineTo(-10, 4);
  g.lineTo(10, 4);
  g.lineTo(16, 18);
  g.closePath();
  g.fill();
  g.fillStyle = c.flash > 0 ? '#ffffff' : '#a8b4c8';
  g.beginPath();
  g.arc(0, 0, 13, 0, TAU);
  g.fill();
  g.strokeStyle = '#1a1e28';
  g.lineWidth = 2;
  g.stroke();
  g.rotate(aim);
  g.fillStyle = '#3a4050';
  g.fillRect(4, -4, 20, 8);
  g.fillStyle = c.aim > 0 ? '#ff3a5a' : '#ff4dd8';
  g.fillRect(20, -3, 4, 6);
  g.restore();
  g.fillStyle = c.aim > 0 ? '#ff3a5a' : '#5fe8ff';
  g.beginPath();
  g.arc(c.x, c.y, 4, 0, TAU);
  g.fill();
}

// ————————————————————————————————————— Décor

/** Décor des bords de l'écran : toits et cheminées, ou gratte-ciel et étoiles. */
export function modernTile(era: ModernEra, pal: Palette, scale: number, rand: () => number): HTMLCanvasElement {
  const W = 260;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * scale);
  c.height = Math.ceil(ROOM_H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const sky = g.createLinearGradient(0, 0, 0, ROOM_H);
  sky.addColorStop(0, pal.jungle);
  sky.addColorStop(1, pal.jungleLeaf);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, ROOM_H);
  if (era === 'future') {
    g.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 60; i++) g.fillRect(rand() * W, rand() * ROOM_H, 1.5, 1.5);
  }
  for (let bandI = 0; bandI < 3; bandI++) {
    const base = 230 + bandI * 233;
    for (let i = 0; i < 5; i++) {
      const bx = rand() * W;
      const bw = 22 + rand() * 30;
      const bh = 60 + rand() * 110;
      g.fillStyle = i % 2 ? pal.jungleLeaf2 : pal.jungleLeaf;
      g.fillRect(bx - bw / 2, base - bh, bw, bh + 60);
      if (era === 'steam') {
        // Cheminée qui fume.
        g.fillRect(bx + bw / 4, base - bh - 26, 7, 26);
        g.fillStyle = 'rgba(220,210,200,0.25)';
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.arc(bx + bw / 4 + 4 + k * 6, base - bh - 34 - k * 14, 6 + k * 3, 0, TAU);
          g.fill();
        }
        g.fillStyle = 'rgba(255,200,110,0.55)';
        for (let k = 0; k < 3; k++) g.fillRect(bx - bw / 2 + 5 + k * 8, base - bh + 14, 4, 6);
      } else {
        g.fillStyle = rand() < 0.5 ? 'rgba(95,232,255,0.6)' : 'rgba(255,77,216,0.6)';
        for (let k = 0; k < 6; k++) g.fillRect(bx - bw / 2 + 4, base - bh + 10 + k * 14, bw - 8, 2);
      }
    }
  }
  return c;
}

/** Icônes d'indice propres aux deux ères. Renvoie false si l'icône n'est pas d'elles. */
export function modernHintIcon(g: G, icon: HintIcon): boolean {
  switch (icon) {
    case 'steam':
      g.moveTo(-6, 7);
      g.lineTo(6, 7);
      for (const x of [-4, 0, 4]) {
        g.moveTo(x, 4);
        g.quadraticCurveTo(x - 3, 0, x, -3);
        g.quadraticCurveTo(x + 3, -6, x, -8);
      }
      g.stroke();
      return true;
    case 'pipe':
      g.moveTo(-7, 6);
      g.lineTo(-7, -3);
      g.quadraticCurveTo(-7, -6, -3, -6);
      g.lineTo(7, -6);
      g.moveTo(-3, 6);
      g.lineTo(-3, 0);
      g.lineTo(7, 0);
      g.stroke();
      return true;
    case 'piston':
      g.rect(-7, -6, 5, 12);
      g.moveTo(-2, 0);
      g.lineTo(4, 0);
      g.rect(4, -5, 3, 10);
      g.stroke();
      return true;
    case 'fan':
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        g.moveTo(0, 0);
        g.quadraticCurveTo(Math.cos(a + 0.6) * 8, Math.sin(a + 0.6) * 8, Math.cos(a) * 7, Math.sin(a) * 7);
      }
      g.stroke();
      return true;
    case 'float':
      g.arc(0, 1, 6, 0, TAU);
      g.moveTo(-3, -1);
      g.lineTo(0, -4);
      g.lineTo(3, -1);
      g.stroke();
      return true;
    case 'laser':
      g.moveTo(-7, 6);
      g.lineTo(7, -6);
      g.stroke();
      g.beginPath();
      g.arc(-7, 6, 2.5, 0, TAU);
      g.fill();
      return true;
    case 'sequence':
      g.font = 'bold 9px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('123', 0, 1);
      return true;
    case 'boost':
      for (const x of [-5, 1]) {
        g.moveTo(x, -6);
        g.lineTo(x + 5, 0);
        g.lineTo(x, 6);
      }
      g.stroke();
      return true;
    default:
      return false;
  }
}

/** Ennemi de la Cité Vapeur : automate de laiton sur roue, chaudière au ventre. */
export function drawAutomaton(g: G, d: Pick<Guard, 'x' | 'y' | 'hurt' | 'flash' | 'dir'>, t: number): void {
  g.save();
  g.translate(d.x, d.y);
  if (d.hurt > 0) g.translate((Math.random() - 0.5) * 4, 0);
  const brass = d.flash > 0 ? '#ffffff' : '#c8963c';
  const dark = '#4a3214';
  // Roue.
  g.fillStyle = '#2e2a26';
  g.beginPath();
  g.arc(0, 16, 8, 0, TAU);
  g.fill();
  g.strokeStyle = '#8a7a5a';
  g.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    const a = t * 6 * d.dir + (k * Math.PI) / 2;
    g.beginPath();
    g.moveTo(0, 16);
    g.lineTo(Math.cos(a) * 7, 16 + Math.sin(a) * 7);
    g.stroke();
  }
  // Bras-pinces.
  g.strokeStyle = dark;
  g.lineWidth = 4;
  for (const s of [-1, 1]) {
    const sw = Math.sin(t * 5 + s) * 0.3;
    g.beginPath();
    g.moveTo(s * 13, -2);
    g.lineTo(s * 22, 6 + sw * 10);
    g.stroke();
  }
  // Chaudière (corps).
  g.fillStyle = brass;
  g.strokeStyle = dark;
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(-14, -12, 28, 24, 6);
  g.fill();
  g.stroke();
  g.fillStyle = dark;
  for (const [rx, ry] of [[-10, -8], [10, -8], [-10, 8], [10, 8]] as const) {
    g.beginPath();
    g.arc(rx, ry, 1.6, 0, TAU);
    g.fill();
  }
  // Foyer rougeoyant.
  const f = 0.6 + Math.sin(t * 9) * 0.25;
  g.fillStyle = `rgba(255,${110 + f * 60},40,${f})`;
  g.beginPath();
  g.roundRect(-6, 0, 12, 7, 2);
  g.fill();
  glow(g, 0, 4, 14, 'rgba(255,140,40,0.4)');
  // Tête : hublot.
  g.fillStyle = brass;
  g.beginPath();
  g.arc(0, -20, 9, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = '#1a2a30';
  g.beginPath();
  g.arc(d.dir * 2, -20, 5, 0, TAU);
  g.fill();
  g.fillStyle = '#9fe8ff';
  g.beginPath();
  g.arc(d.dir * 3, -21, 1.8, 0, TAU);
  g.fill();
  // Cheminée et panache.
  g.fillStyle = '#3a3430';
  g.fillRect(-d.dir * 6 - 2, -34, 4, 8);
  const p = (t * 1.5) % 1;
  g.fillStyle = `rgba(230,230,230,${0.5 * (1 - p)})`;
  g.beginPath();
  g.arc(-d.dir * 6, -38 - p * 12, 3 + p * 5, 0, TAU);
  g.fill();
  g.restore();
}
