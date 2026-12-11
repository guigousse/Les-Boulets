/**
 * Rampes surélevées, voies étroites et boutons secrets.
 *
 * Une rampe se lit comme un ouvrage posé AU-DESSUS du plateau : elle monte
 * depuis sa bouche, file en palier puis redescend. Plus elle est haute, plus
 * elle est large (plus proche du joueur), plus son ombre portée s'éloigne, et
 * des piliers la relient au sol. Sa bouche est annoncée par trois flèches qui
 * clignotent en cascade (comme les inserts d'un vrai flipper).
 *
 * Chaque ère a ses matériaux : pierre taillée chez les Aztèques, grès peint en
 * Égypte, planches et charpente au Moyen Âge, cuivre riveté et fils d'acier à
 * l'ère vapeur, verre et néon dans le futur. Une voie étroite (« rail ») est
 * une rigole de pierre, une goulotte de cèdre, deux poutres, deux fils
 * d'acier ou deux rails de lumière selon l'époque.
 *
 * Un aiguillage montre ses deux voies : l'inactive est estompée, une lame
 * pivote vers celle que le levier a choisie. Une rampe qui sort du cadre entre
 * dans le mur par un tunnel.
 */
import type { Ramp, RampRoute, Target } from '../game/entities';
import { WALL_L, WALL_R } from '../data/geometry';
import type { Palette } from './ambience';
import type { Kind } from './decor';

const TAU = Math.PI * 2;
type C = CanvasRenderingContext2D;

interface Deck {
  /** Flanc (épaisseur du tablier). */
  body: string;
  /** Chaussée : deux teintes alternées (blocs, planches, panneaux). */
  top: [string, string];
  /** Intervalle des joints le long du tracé, et leur couleur. */
  joint: number;
  jointColor: string;
  /** Joints en travers serrés (planches) plutôt que blocs. */
  planks?: boolean;
  /** Bordures : couleur, largeur ; motif posé dessus. */
  rim: string;
  rimW: number;
  studs?: 'fret' | 'band' | 'nails' | 'rivets' | 'neon';
  /** Piliers. */
  pillar: string;
  pillarW: number;
  /** Flèches de la chaussée : gravées (sombres) ou lumineuses (rgb). */
  arrow: string;
  arrowLit: string;
  /** Lampes de la bouche. */
  lamp: string;
  glass?: boolean;
}

interface Narrow {
  kind: 'channel' | 'twin';
  /** Rigole / goulotte : corps, fond ; voie double : couleur des rails, contour. */
  a: string;
  b: string;
  /** Traverses (voie double) ou ligatures (goulotte). */
  tie: string;
  /** Lueur (néon). */
  glow?: string;
  pillar: string;
}

const DECKS: Record<Kind, Deck> = {
  // Pierre calcaire taillée, frise à degrés sur les bords.
  aztec: {
    body: '#3e3020',
    top: ['#b3a585', '#a19271'],
    joint: 24,
    jointColor: 'rgba(40,28,14,0.6)',
    rim: '#6d5e40',
    rimW: 5,
    studs: 'fret',
    pillar: '#6a5a40',
    pillarW: 9,
    arrow: 'rgba(50,34,16,0.45)',
    arrowLit: '255,205,90',
    lamp: '255,200,80',
  },
  // Grès en blocs, bandes peintes turquoise et rouge.
  egypt: {
    body: '#6e4e22',
    top: ['#e0c088', '#d4b073'],
    joint: 28,
    jointColor: 'rgba(110,74,30,0.5)',
    rim: '#2a9a96',
    rimW: 4,
    studs: 'band',
    pillar: '#c8a464',
    pillarW: 9,
    arrow: 'rgba(160,60,40,0.55)',
    arrowLit: '90,220,255',
    lamp: '90,210,255',
  },
  // Planches cloutées, bordures de poutres.
  medieval: {
    body: '#2e1c0c',
    top: ['#8b5c30', '#7c5028'],
    joint: 9,
    jointColor: 'rgba(30,16,6,0.55)',
    planks: true,
    rim: '#4a2e16',
    rimW: 5,
    studs: 'nails',
    pillar: '#4a2e18',
    pillarW: 7,
    arrow: 'rgba(230,200,150,0.35)',
    arrowLit: '255,170,70',
    lamp: '255,170,70',
  },
  // Tôle de cuivre rivetée sur poutrelles.
  steam: {
    body: '#3e220e',
    top: ['#c27a3c', '#b26c32'],
    joint: 32,
    jointColor: 'rgba(60,30,10,0.6)',
    rim: '#7a4a1e',
    rimW: 4,
    studs: 'rivets',
    pillar: '#2e2e34',
    pillarW: 6,
    arrow: 'rgba(255,220,150,0.5)',
    arrowLit: '255,190,90',
    lamp: '255,190,90',
  },
  // Verre fumé et liserés de néon.
  future: {
    body: '#061420',
    top: ['#123a52', '#10344a'],
    joint: 40,
    jointColor: 'rgba(120,240,255,0.25)',
    rim: '#7ff0ff',
    rimW: 2,
    studs: 'neon',
    pillar: 'rgba(120,240,255,0.35)',
    pillarW: 3,
    arrow: 'rgba(120,240,255,0.45)',
    arrowLit: '160,250,255',
    lamp: '120,240,255',
    glass: true,
  },
};

const NARROWS: Record<Kind, Narrow> = {
  aztec: { kind: 'channel', a: '#7a6a4c', b: '#3a2c1a', tie: '#5a4a30', pillar: '#6a5a40' },
  egypt: { kind: 'channel', a: '#9a6636', b: '#5a3818', tie: '#e0cc90', pillar: '#c8a464' },
  medieval: { kind: 'twin', a: '#7a4c22', b: '#2a180a', tie: '#4a2e16', pillar: '#4a2e18' },
  steam: { kind: 'twin', a: '#e8ecf2', b: '#2a2a30', tie: '#4a2810', pillar: '#2e2e34' },
  future: { kind: 'twin', a: '#c8fbff', b: '#0a3a4a', tie: 'rgba(120,240,255,0.35)', glow: 'rgba(120,240,255,0.5)', pillar: 'rgba(120,240,255,0.3)' },
};

/** Point et direction à la distance `d` le long du tracé. */
function along(pts: number[], d: number): { x: number; y: number; a: number } {
  let left = d;
  for (let k = 2; k < pts.length; k += 2) {
    const ax = pts[k - 2]!;
    const ay = pts[k - 1]!;
    const seg = Math.hypot(pts[k]! - ax, pts[k + 1]! - ay);
    if (left <= seg || k === pts.length - 2) {
      const t = seg ? Math.min(1, left / seg) : 0;
      return { x: ax + (pts[k]! - ax) * t, y: ay + (pts[k + 1]! - ay) * t, a: Math.atan2(pts[k + 1]! - ay, pts[k]! - ax) };
    }
    left -= seg;
  }
  return { x: pts[0]!, y: pts[1]!, a: 0 };
}

/** Bouche et flèches d'approche : dessinées au ras du plateau, sous les éléments. */
export function drawRampMouth(ctx: C, r: Ramp, kind: Kind, time: number, locked = false): void {
  const deck = DECKS[kind];
  const ca = Math.cos(r.entry);
  const sa = Math.sin(r.entry);
  for (let i = 0; i < 3; i++) {
    const dist = 38 + i * 20;
    const x = r.x - ca * dist;
    const y = r.y - sa * dist;
    const phase = (time * 2.2 - i * 0.33) % 1;
    const on = locked ? 0.15 : r.flash > 0 ? 1 : phase < 0.45 ? 1 - phase / 0.45 : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r.entry);
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -9);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 9);
    ctx.closePath();
    ctx.fillStyle = `rgba(${r.miss > 0 || locked ? '255,80,60' : deck.lamp},${0.22 + on * 0.7})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

interface Sample {
  x: number;
  y: number;
  /** Normale unitaire (gauche du sens de marche). */
  nx: number;
  ny: number;
  a: number;
  /** Hauteur 0..1 au-dessus du plateau. */
  h: number;
  d: number;
}

function sample(r: Ramp, route: RampRoute, step = 5): Sample[] {
  const out: Sample[] = [];
  for (let d = 0; ; d = Math.min(route.len, d + step)) {
    const p = along(route.path, d);
    out.push({ x: p.x, y: p.y, nx: -Math.sin(p.a), ny: Math.cos(p.a), a: p.a, h: r.height(d, route), d });
    if (d >= route.len) break;
  }
  return out;
}

/**
 * Découpe un tracé là où il repasse au-dessus de lui-même (spirale) : chaque
 * morceau est peint entier (flancs puis chaussée), le suivant passe dessus.
 */
function chunks(ss: Sample[]): Sample[][] {
  const out: Sample[][] = [];
  let start = 0;
  for (let i = 1; i < ss.length; i++) {
    const p = ss[i]!;
    for (let j = start; j < i; j++) {
      const q = ss[j]!;
      if (p.d - q.d > 140 && Math.hypot(p.x - q.x, p.y - q.y) < 46) {
        const cut = Math.max(start + 1, i - 8);
        out.push(ss.slice(start, cut + 1));
        start = cut;
        break;
      }
    }
  }
  out.push(ss.slice(start));
  return out;
}

/** Décalage de l'ombre au sol pour une hauteur `h` (lumière en haut à gauche). */
const SHADOW_X = 17;
const SHADOW_Y = 27;
/** Grossissement au sommet (plus proche du joueur). */
const NEAR = 0.3;

const quad = (ctx: C, s0: Sample, s1: Sample, w0: number, w1: number, dy0 = 0, dy1 = 0): void => {
  ctx.beginPath();
  ctx.moveTo(s0.x + s0.nx * w0, s0.y + s0.ny * w0 + dy0);
  ctx.lineTo(s1.x + s1.nx * w1, s1.y + s1.ny * w1 + dy1);
  ctx.lineTo(s1.x - s1.nx * w1, s1.y - s1.ny * w1 + dy1);
  ctx.lineTo(s0.x - s0.nx * w0, s0.y - s0.ny * w0 + dy0);
  ctx.closePath();
};

function ribbon(ctx: C, ss: Sample[], w: (s: Sample) => number, dx: (s: Sample) => number, dy: (s: Sample) => number): void {
  ctx.beginPath();
  for (const s of ss) ctx.lineTo(s.x + dx(s) + s.nx * w(s), s.y + dy(s) + s.ny * w(s));
  for (let i = ss.length - 1; i >= 0; i--) {
    const s = ss[i]!;
    ctx.lineTo(s.x + dx(s) - s.nx * w(s), s.y + dy(s) - s.ny * w(s));
  }
  ctx.closePath();
}

/** Piliers : poteaux du tablier jusqu'à son ombre là où il est haut. */
function pillars(ctx: C, ss: Sample[], half: (s: Sample) => number, color: string, w: number, kind: Kind): void {
  ctx.lineCap = 'butt';
  let next = 30;
  for (const s of ss) {
    if (s.d < next) continue;
    next = s.d + 56;
    if (s.h < 0.45 || s.x < WALL_L || s.x > WALL_R) continue;
    const ox = s.h * SHADOW_X;
    const oy = s.h * SHADOW_Y;
    for (const side of [-1, 1]) {
      const x = s.x + s.nx * half(s) * side * 0.75;
      const y = s.y + s.ny * half(s) * side * 0.75;
      if (kind !== 'future') {
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = w + 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + ox, y + oy);
        ctx.stroke();
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ox, y + oy);
      ctx.stroke();
      // Socle (pierre, bois) ou rivet (métal) au pied.
      if (kind === 'steam') {
        ctx.strokeStyle = 'rgba(200,200,210,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 3, y);
        ctx.lineTo(x + ox + 3, y + oy);
        ctx.stroke();
      } else if (kind !== 'future') {
        ctx.fillStyle = color;
        ctx.fillRect(x + ox - w * 0.8, y + oy - 2, w * 1.6, 4);
      }
    }
  }
}

export interface DeckState {
  /** Parcours où roule le boulet (sinon null). */
  ridden: RampRoute | null;
  /** Bouche fermée (énigme non résolue). */
  locked: boolean;
}

/** Le tracé surélevé : dessiné au-dessus des éléments (le boulet passe dessus). */
export function drawRampDeck(ctx: C, r: Ramp, kind: Kind, pal: Palette, time: number, st: DeckState): void {
  const active = r.routes.length > 1 && r.blade > 0.5 ? 1 : 0;
  ctx.save();
  // Hors du cadre, la rampe passe derrière le mur.
  ctx.beginPath();
  ctx.rect(WALL_L, -1e6, WALL_R - WALL_L, 2e6);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Voie inactive d'un aiguillage d'abord, estompée.
  const order = r.routes.map((_, i) => i).sort((a, b) => (a === active ? 1 : 0) - (b === active ? 1 : 0));
  for (const i of order) {
    const route = r.routes[i]!;
    const dim = r.routes.length > 1 && i !== active;
    ctx.globalAlpha = dim ? 0.5 : st.ridden && st.ridden !== route ? 0.8 : 1;
    if (r.style === 'rail') drawNarrow(ctx, r, route, kind);
    else drawWide(ctx, r, route, kind, time);
  }
  ctx.globalAlpha = 1;
  if (r.routes.length > 1) drawFork(ctx, r, kind, pal, time);
  if (r.style !== 'rail') drawLip(ctx, r, pal);
  // Sorties : un bec qui verse le boulet sur le plateau.
  for (const route of r.routes) {
    const n = route.path.length;
    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.arc(route.path[n - 2]!, route.path[n - 1]!, r.style === 'rail' ? 5 : 7, 0, TAU);
    ctx.fill();
  }
  if (st.locked) drawLock(ctx, r, kind);
  ctx.restore();
  // Tunnels : là où un parcours traverse un mur.
  for (const route of r.routes) drawTunnels(ctx, route, kind, r.style === 'rail' ? 13 : 20);
}

function drawWide(ctx: C, r: Ramp, route: RampRoute, kind: Kind, time: number): void {
  const m = DECKS[kind];
  const ss = sample(r, route);
  const half = (s: Sample): number => 14 * (1 + s.h * NEAR);
  // Ombre portée.
  ctx.fillStyle = m.glass ? 'rgba(0,30,50,0.32)' : 'rgba(0,0,0,0.36)';
  ribbon(ctx, ss, (s) => half(s) + s.h * 3, (s) => s.h * SHADOW_X, (s) => s.h * SHADOW_Y);
  ctx.fill();
  pillars(ctx, ss, half, m.pillar, m.pillarW, kind);
  for (const part of chunks(ss)) {
    // Flanc : l'épaisseur du tablier, visible sous la chaussée.
    ctx.fillStyle = m.body;
    ctx.strokeStyle = m.body;
    ctx.lineWidth = 0.8;
    for (let i = 1; i < part.length; i++) {
      const s0 = part[i - 1]!;
      const s1 = part[i]!;
      quad(ctx, s0, s1, half(s0) + 3, half(s1) + 3, 2 + s0.h * 8, 2 + s1.h * 8);
      ctx.fill();
      ctx.stroke();
    }
    // Chaussée : blocs, planches ou panneaux en teintes alternées.
    for (let i = 1; i < part.length; i++) {
      const s0 = part[i - 1]!;
      const s1 = part[i]!;
      const block = Math.floor(s0.d / m.joint);
      const col = m.top[block % 2]!;
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      quad(ctx, s0, s1, half(s0), half(s1));
      ctx.fill();
      ctx.stroke();
      // Ombrage : sombre là où la rampe plonge vers le plateau, clair au sommet.
      const h = (s0.h + s1.h) / 2;
      const dark = (1 - h) * 0.42;
      const light = Math.max(0, h - 0.6) * 0.3;
      if (dark > light) ctx.fillStyle = `rgba(0,0,0,${dark})`;
      else ctx.fillStyle = `rgba(255,255,255,${light})`;
      quad(ctx, s0, s1, half(s0), half(s1));
      ctx.fill();
      // Joints en travers.
      if (Math.floor(s1.d / m.joint) !== block) {
        ctx.strokeStyle = m.jointColor;
        ctx.lineWidth = m.planks ? 1.2 : 1.6;
        ctx.beginPath();
        ctx.moveTo(s1.x + s1.nx * half(s1), s1.y + s1.ny * half(s1));
        ctx.lineTo(s1.x - s1.nx * half(s1), s1.y - s1.ny * half(s1));
        ctx.stroke();
        // Blocs : joint longitudinal décalé (appareil en quinconce).
        if (!m.planks && !m.glass) {
          const k = block % 2 ? 0.35 : -0.35;
          const p0 = part[Math.max(0, i - Math.round(m.joint / 5))]!;
          ctx.beginPath();
          ctx.moveTo(p0.x + p0.nx * half(p0) * k, p0.y + p0.ny * half(p0) * k);
          ctx.lineTo(s1.x + s1.nx * half(s1) * k, s1.y + s1.ny * half(s1) * k);
          ctx.stroke();
        }
      }
      // Bordures, et leur motif.
      for (const side of [-1, 1]) {
        const w0 = half(s0) - m.rimW / 2;
        const w1 = half(s1) - m.rimW / 2;
        ctx.strokeStyle = m.rim;
        ctx.lineWidth = m.rimW;
        if (m.studs === 'neon') {
          ctx.shadowColor = m.rim;
          ctx.shadowBlur = 6;
        }
        ctx.beginPath();
        ctx.moveTo(s0.x + s0.nx * w0 * side, s0.y + s0.ny * w0 * side);
        ctx.lineTo(s1.x + s1.nx * w1 * side, s1.y + s1.ny * w1 * side);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      studs(ctx, m, s1, half(s1), i);
    }
  }
  // Flèches qui défilent vers la sortie, à l'échelle du tablier.
  const step = 34;
  const shift = (time * 55) % step;
  ctx.fillStyle = r.flash > 0 ? `rgba(${m.arrowLit},0.9)` : m.arrow;
  for (let d = 26 + shift; d < route.len - 18; d += step) {
    const p = along(route.path, d);
    if (p.x < WALL_L || p.x > WALL_R) continue;
    const k = (1 + r.height(d, route) * NEAR) * 0.9;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -7);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Motifs de bordure : frise à degrés, bandes peintes, clous, rivets. */
function studs(ctx: C, m: Deck, s: Sample, half: number, i: number): void {
  if (!m.studs || m.studs === 'neon') return;
  const every = m.studs === 'fret' ? 3 : m.studs === 'band' ? 2 : m.studs === 'nails' ? 2 : 4;
  if (i % every) return;
  for (const side of [-1, 1]) {
    const w = half - m.rimW / 2;
    const x = s.x + s.nx * w * side;
    const y = s.y + s.ny * w * side;
    if (m.studs === 'fret') {
      ctx.fillStyle = (i / every) % 2 ? '#4e4028' : '#8c7c58';
      ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
    } else if (m.studs === 'band') {
      ctx.fillStyle = (i / every) % 3 === 0 ? '#b8402a' : '#e8d8a8';
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, TAU);
      ctx.fill();
    } else if (m.studs === 'nails') {
      if ((i / every) % 2) continue;
      ctx.fillStyle = '#1e1e22';
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffd2a0';
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#5a3010';
      ctx.beginPath();
      ctx.arc(x + 0.5, y + 0.5, 0.8, 0, TAU);
      ctx.fill();
    }
  }
}

/** Voie étroite : rigole de pierre, goulotte de bois, poutres, fils, néon. */
function drawNarrow(ctx: C, r: Ramp, route: RampRoute, kind: Kind): void {
  const m = NARROWS[kind];
  const ss = sample(r, route);
  const half = (s: Sample): number => (m.kind === 'channel' ? 9 : 8) * (1 + s.h * NEAR);
  if (m.kind === 'channel') {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ribbon(ctx, ss, (s) => half(s) + 1, (s) => s.h * SHADOW_X, (s) => s.h * SHADOW_Y);
    ctx.fill();
    pillars(ctx, ss, half, m.pillar, 7, kind);
    for (const part of chunks(ss)) {
      for (let i = 1; i < part.length; i++) {
        const s0 = part[i - 1]!;
        const s1 = part[i]!;
        ctx.fillStyle = m.b;
        ctx.strokeStyle = m.b;
        ctx.lineWidth = 0.8;
        quad(ctx, s0, s1, half(s0) + 2, half(s1) + 2, 2 + s0.h * 6, 2 + s1.h * 6);
        ctx.fill();
        ctx.stroke();
      }
      for (let i = 1; i < part.length; i++) {
        const s0 = part[i - 1]!;
        const s1 = part[i]!;
        // Les deux lèvres de la rigole, et son fond creusé.
        ctx.fillStyle = m.a;
        ctx.strokeStyle = m.a;
        quad(ctx, s0, s1, half(s0), half(s1));
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = m.b;
        quad(ctx, s0, s1, half(s0) * 0.45, half(s1) * 0.45);
        ctx.fill();
        const dark = (1 - (s0.h + s1.h) / 2) * 0.38;
        ctx.fillStyle = `rgba(0,0,0,${dark})`;
        quad(ctx, s0, s1, half(s0), half(s1));
        ctx.fill();
        // Ligatures (goulotte de cèdre) ou joints de pierre.
        if (i % (kind === 'egypt' ? 5 : 4) === 0) {
          ctx.strokeStyle = m.tie;
          ctx.lineWidth = kind === 'egypt' ? 2 : 1.2;
          ctx.beginPath();
          ctx.moveTo(s1.x + s1.nx * half(s1), s1.y + s1.ny * half(s1));
          ctx.lineTo(s1.x - s1.nx * half(s1), s1.y - s1.ny * half(s1));
          ctx.stroke();
        }
      }
    }
    return;
  }
  // Voie double.
  const wire = (pts: Sample[], side: number, ox: (s: Sample) => number, oy: (s: Sample) => number): void => {
    ctx.beginPath();
    for (const s of pts) ctx.lineTo(s.x + ox(s) + s.nx * half(s) * side, s.y + oy(s) + s.ny * half(s) * side);
  };
  const wood = kind === 'medieval';
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = wood ? 6 : 4;
  for (const side of [-1, 1]) {
    wire(ss, side, (s) => 3 + s.h * SHADOW_X, (s) => 4 + s.h * SHADOW_Y);
    ctx.stroke();
  }
  pillars(ctx, ss, half, m.pillar, wood ? 7 : 4, kind);
  const zero = (): number => 0;
  for (const part of chunks(ss)) {
    // Traverses.
    ctx.strokeStyle = m.tie;
    let next = 6;
    for (const s of part) {
      if (s.d < next) continue;
      next = s.d + (wood ? 16 : 22);
      const w = half(s) + (wood ? 4 : 2);
      ctx.lineWidth = (wood ? 4 : 3) * (1 + s.h * NEAR);
      ctx.beginPath();
      ctx.moveTo(s.x - s.nx * w, s.y - s.ny * w);
      ctx.lineTo(s.x + s.nx * w, s.y + s.ny * w);
      ctx.stroke();
    }
    for (const side of [-1, 1]) {
      if (m.glow) {
        ctx.shadowColor = m.glow;
        ctx.shadowBlur = 10;
      }
      ctx.strokeStyle = m.b;
      ctx.lineWidth = wood ? 7 : 5;
      wire(part, side, zero, zero);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = m.a;
      ctx.lineWidth = wood ? 4.5 : 2.2;
      wire(part, side, zero, zero);
      ctx.stroke();
      if (wood) {
        // Veinage de la poutre.
        ctx.strokeStyle = 'rgba(255,220,170,0.25)';
        ctx.lineWidth = 1;
        wire(part, side * 0.86, zero, zero);
        ctx.stroke();
      }
    }
  }
}

/** Lèvre de la bouche : l'ouverture sombre où le boulet s'engouffre. */
function drawLip(ctx: C, r: Ramp, pal: Palette): void {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.entry);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 17, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 17, Math.PI / 2, -Math.PI / 2);
  ctx.stroke();
  ctx.restore();
}

/** Bouche fermée : barreaux (ou dalle) en travers, tant que l'énigme résiste. */
function drawLock(ctx: C, r: Ramp, kind: Kind): void {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.entry + Math.PI / 2);
  const w = r.style === 'rail' ? 14 : 20;
  if (kind === 'future') {
    ctx.strokeStyle = 'rgba(255,80,120,0.85)';
    ctx.shadowColor = 'rgba(255,80,120,0.8)';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3;
    for (const k of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(-w, k);
      ctx.lineTo(w, k);
      ctx.stroke();
    }
  } else {
    const bar = kind === 'steam' ? '#2e2e34' : kind === 'medieval' ? '#3a3a40' : '#4a3a24';
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(-w, -4, w * 2, 12);
    ctx.fillStyle = bar;
    ctx.fillRect(-w, -6, w * 2, 6);
    ctx.fillRect(-w, 3, w * 2, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-w, -6, w * 2, 1.5);
  }
  ctx.restore();
}

/**
 * Aiguillage : là où les deux voies se séparent, une lame pivote vers la voie
 * choisie par le levier, et une lampe la montre.
 */
function drawFork(ctx: C, r: Ramp, kind: Kind, pal: Palette, time: number): void {
  const [a, b] = r.routes as [RampRoute, RampRoute];
  let k = 0;
  while (k + 1 < Math.min(a.path.length, b.path.length) && a.path[k] === b.path[k] && a.path[k + 1] === b.path[k + 1]) k += 2;
  if (k < 2) return;
  const fx = a.path[k - 2]!;
  const fy = a.path[k - 1]!;
  const da = Math.atan2(a.path[k + 1]! - fy, a.path[k]! - fx);
  let db = Math.atan2(b.path[k + 1]! - fy, b.path[k]! - fx);
  if (db - da > Math.PI) db -= TAU;
  if (da - db > Math.PI) db += TAU;
  const ang = da + (db - da) * r.blade;
  const scale = 1 + NEAR;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(scale, scale);
  // Lame.
  ctx.rotate(ang);
  ctx.fillStyle = kind === 'future' ? '#c8fbff' : kind === 'steam' ? '#d8a060' : kind === 'medieval' ? '#3a3a40' : '#5a4a30';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.lineTo(22, -2);
  ctx.lineTo(22, 2);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.rotate(-ang);
  // Pivot et lampe qui pulse.
  const pulse = 0.6 + Math.sin(time * 6) * 0.4;
  ctx.fillStyle = pal.gold;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = r.blade > 0.5 ? `rgba(125,255,138,${pulse})` : `rgba(255,214,92,${pulse})`;
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Tunnel : la rampe entre dans le mur (ou en ressort) par une arche. */
function drawTunnels(ctx: C, route: RampRoute, kind: Kind, size: number): void {
  const p = route.path;
  for (let k = 2; k < p.length; k += 2) {
    const ax = p[k - 2]!;
    const bx = p[k]!;
    for (const wx of [WALL_L, WALL_R]) {
      if ((ax - wx) * (bx - wx) >= 0 || ax === bx) continue;
      const t = (wx - ax) / (bx - ax);
      const y = p[k - 1]! + (p[k + 1]! - p[k - 1]!) * t;
      ctx.save();
      ctx.translate(wx, y);
      const s = size * (1 + NEAR);
      // Ouverture sombre.
      ctx.fillStyle = '#050302';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, s * 0.9, 0, 0, TAU);
      ctx.fill();
      // Encadrement selon l'ère.
      if (kind === 'future') {
        ctx.strokeStyle = '#7ff0ff';
        ctx.shadowColor = '#7ff0ff';
        ctx.shadowBlur = 8;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, s, 0, 0, TAU);
        ctx.stroke();
      } else if (kind === 'steam') {
        ctx.strokeStyle = '#c8924a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, s, 0, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = '#ffd2a0';
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 8, Math.sin(a) * s, 1.2, 0, TAU);
          ctx.fill();
        }
      } else {
        // Voussoirs de pierre (ou cadre de poutres au Moyen Âge).
        const n = 7;
        for (let i = 0; i < n; i++) {
          const a0 = (i / n) * TAU;
          const a1 = ((i + 0.82) / n) * TAU;
          ctx.fillStyle = kind === 'medieval' ? (i % 2 ? '#5a3a1c' : '#4a2e16') : i % 2 ? '#8c7c58' : '#a49470';
          ctx.beginPath();
          ctx.ellipse(0, 0, 13, s + 6, 0, a0, a1);
          ctx.ellipse(0, 0, 8, s, 0, a1, a0, true);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}

/**
 * Bouton secret : une pierre marquée d'une fêlure, presque fondue dans le sol.
 * Un éclat la trahit toutes les quelques secondes. Trouvé, il brille d'or.
 */
export function drawSecret(ctx: C, t: Target, pal: Palette, time: number): void {
  ctx.save();
  ctx.translate(t.x, t.y);
  if (t.lit) {
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    g.addColorStop(0, 'rgba(255,220,120,0.8)');
    g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(time * 0.8);
    ctx.fillStyle = pal.gold;
    starPath(ctx, 11, 5);
    ctx.fill();
    ctx.strokeStyle = '#3a1d0c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    return;
  }
  // Dalle à peine plus sombre que le sol, et sa fêlure.
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(-2, 1);
  ctx.lineTo(1, -4);
  ctx.lineTo(6, 3);
  ctx.stroke();
  // L'éclat qui le trahit (toutes les 4 s, décalé selon la position).
  const ph = (time + t.x * 0.013 + t.y * 0.007) % 4;
  if (ph < 0.5) {
    const k = Math.sin((ph / 0.5) * Math.PI);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,235,170,${0.7 * k})`;
    ctx.rotate(ph);
    starPath(ctx, 4 + k * 8, 1.5);
    ctx.fill();
  }
  ctx.restore();
}

function starPath(ctx: C, R: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const rad = i % 2 ? r : R;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
}
