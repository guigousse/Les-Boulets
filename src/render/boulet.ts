/**
 * Le boulet : petite boule de poils brune, ronde et expressive.
 * Contour clair + halo chaud pour se détacher nettement du décor de pierre.
 */
import { characterFor, genericCharacter, OUTFITS } from '../data/boulets';
import type { CharacterLook, Finish, WorldTheme } from '../data/boulets';
import { SKINS } from '../data/rewards';
import { drawSprite, preloadArt, sprite } from './sprites';

preloadArt('boulets');

/** `angry` : en feu au combo ×5 ; `furious` : au ×10 ; `dizzy` : étourdi par un coup d'ennemi. */
export type Mood = 'idle' | 'fast' | 'hit' | 'happy' | 'scared' | 'captive' | 'angry' | 'furious' | 'dizzy';

export interface BouletLook {
  vx?: number;
  vy?: number;
  spin?: number;
  t?: number;
  mood?: Mood;
  /** Écrasement 0..1 le long de la vitesse (impacts). */
  squash?: number;
  /** Casque et couleur de chevalier. */
  knightColor?: string;
  halo?: boolean;
  /** Direction du regard forcée (captifs qui suivent la bille). */
  lookX?: number;
  lookY?: number;
  /** Apparence unique d'un boulet captif. */
  character?: CharacterLook;
}

const FUR_BASE = '#6e3f1f';
const FUR_LIGHT_BASE = '#9a6136';
const FUR_DARK_BASE = '#3d2210';

/** Chevaliers captifs : niveau du boss et identifiant du boulet (kb1…kb5). */
const KNIGHT_BOULETS: [string, string][] = [
  ['aztec-5', 'kb1'],
  ['egypt-5', 'kb2'],
  ['medieval-5', 'kb3'],
  ['steam-5', 'kb4'],
  ['future-5', 'kb5'],
];

/** Personnage → jeu d'images (captifs d'ère, chevaliers, apparences exclusives). */
let groups: { byLook: Map<string, string>; byKnightColor: Map<string, string> } | null = null;
function artGroups(): NonNullable<typeof groups> {
  if (groups) return groups;
  const byLook = new Map<string, string>();
  const byKnightColor = new Map<string, string>();
  for (const th of Object.keys(OUTFITS) as WorldTheme[]) byLook.set(JSON.stringify(genericCharacter(th).look), `captive-${th}`);
  for (const [lv, id] of KNIGHT_BOULETS) {
    const look = characterFor(lv, id).look;
    byLook.set(JSON.stringify(look), id);
    // Chevalier équipé : le boulet du joueur prend son allure.
    byKnightColor.set(look.accent, id);
  }
  for (const sk of SKINS) byLook.set(JSON.stringify(sk.look), `skin-${sk.id}`);
  return (groups = { byLook, byKnightColor });
}

/**
 * Image du boulet (générée, src/assets/art/boulets) pour cette humeur, s'il en a ;
 * sinon `null` : le dessin en code prend le relais.
 */
function bouletArt(look: BouletLook): ReturnType<typeof sprite> {
  const g = artGroups();
  const group = look.character
    ? g.byLook.get(JSON.stringify(look.character))
    : look.knightColor
      ? g.byKnightColor.get(look.knightColor)
      : 'player';
  if (!group) return null;
  const t = look.t ?? 0;
  const mood = look.mood ?? 'idle';
  const id =
    mood === 'idle'
      ? `${group}.idle.${t % 3.2 < 0.14 ? 1 : 0}`
      : mood === 'angry' || mood === 'furious'
        ? `${group}.${mood}.${Math.floor(t * 9) % 2}`
        : `${group}.${mood}`;
  return sprite('boulets', id) ?? sprite('boulets', `${group}.idle.0`);
}

/** Taille d'origine du boulet dans son image (rayon de jeu 13). */
const ART_R = 13;

function drawBouletArt(ctx: CanvasRenderingContext2D, art: NonNullable<ReturnType<typeof sprite>>, x: number, y: number, r: number, look: BouletLook): void {
  const vx = look.vx ?? 0;
  const vy = look.vy ?? 0;
  const speed = Math.hypot(vx, vy);
  ctx.save();
  if (look.halo) {
    const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4);
    g.addColorStop(0, 'rgba(255,200,120,0.35)');
    g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Écrasement / étirement le long de la vitesse, comme le dessin en code.
  ctx.translate(x, y);
  const dir = Math.atan2(vy, vx);
  const stretch = Math.min(0.14, speed / 12000) + (look.squash ?? 0) * -0.25;
  ctx.rotate(dir);
  ctx.scale(1 + stretch, 1 - stretch * 0.8);
  ctx.rotate(-dir);
  // Penche un peu dans le sens où il file (mais garde la tête à l'endroit).
  const tilt = Math.max(-0.35, Math.min(0.35, vx / 3000));
  // L'image « fast » a les poils rabattus vers la gauche : elle file vers la droite.
  drawSprite(ctx, art, 0, 0, { scale: r / ART_R, rot: tilt, flip: look.mood === 'fast' && vx < 0 });
  ctx.restore();
}

export function drawBoulet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: BouletLook = {}): void {
  const art = bouletArt(look);
  if (art) return drawBouletArt(ctx, art, x, y, r, look);
  const vx = look.vx ?? 0;
  const vy = look.vy ?? 0;
  const speed = Math.hypot(vx, vy);
  const t = look.t ?? 0;
  const spin = look.spin ?? 0;
  const mood = look.mood ?? 'idle';
  const ch = look.character;
  const fin = ch?.finish ? FINISH[ch.finish] : null;
  const FUR = fin?.mid ?? ch?.fur ?? FUR_BASE;
  const FUR_LIGHT = fin?.light ?? ch?.furLight ?? FUR_LIGHT_BASE;
  const FUR_DARK = fin?.dark ?? ch?.furDark ?? FUR_DARK_BASE;

  ctx.save();
  ctx.translate(x, y);

  if (look.halo) {
    const g = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.4);
    g.addColorStop(0, 'rgba(255,200,120,0.35)');
    g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (fin) finishAura(ctx, r, t, fin);

  // Écrasement/étirement selon la vitesse.
  const dir = Math.atan2(vy, vx);
  const stretch = Math.min(0.14, speed / 12000) + (look.squash ?? 0) * -0.25;
  ctx.rotate(dir);
  ctx.scale(1 + stretch, 1 - stretch * 0.8);
  ctx.rotate(-dir);

  // Silhouette propre au personnage.
  if (ch) {
    const [sx, sy] = SHAPE_SCALE[ch.shape];
    ctx.scale(sx, sy);
    outfitBack(ctx, r, ch, t);
  }

  // Fourrure en deux couches de touffes arrondies, qui tournent avec la bille.
  const style = ch?.furStyle ?? 'spiky';
  drawFur(ctx, r, spin, t, style, fin ? metal(ctx, r, fin.deep, fin.mid, fin.dark) : FUR_DARK, 1);
  ctx.strokeStyle = fin?.outline ?? 'rgba(24,10,2,0.9)';
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.lineJoin = 'round';
  ctx.stroke();
  drawFur(ctx, r * 0.9, spin + 0.12, t, style, fin ? metal(ctx, r, fin.mid, fin.light, fin.deep) : FUR, 0.7);

  // Corps : modelé doux, ombre portée en bas, reflet en haut à gauche.
  const body = ctx.createRadialGradient(-r * 0.32, -r * 0.38, r * 0.05, 0, r * 0.05, r * 0.95);
  if (fin) {
    // Métal / pierre : reflet net, teinte saturée, bords profonds.
    body.addColorStop(0, fin.light);
    body.addColorStop(0.1, fin.mid);
    body.addColorStop(0.6, fin.deep);
    body.addColorStop(1, fin.dark);
  } else {
    body.addColorStop(0, FUR_LIGHT);
    body.addColorStop(0.55, FUR);
    body.addColorStop(1, FUR_DARK);
  }
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
  ctx.fill();
  // Mèches internes, en petites virgules.
  ctx.strokeStyle = 'rgba(30,14,4,0.35)';
  ctx.lineWidth = Math.max(0.8, r * 0.055);
  ctx.lineCap = 'round';
  for (let i = 0; i < (fin ? 0 : 7); i++) {
    const a = spin + i * 0.9;
    const rr = r * (0.5 + (i % 3) * 0.1);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, r * 0.14, a + 0.6, a + 2);
    ctx.stroke();
  }
  const sheen = ctx.createRadialGradient(-r * 0.3, -r * 0.45, 0, -r * 0.3, -r * 0.45, r * 0.5);
  sheen.addColorStop(0, 'rgba(255,240,215,0.35)');
  sheen.addColorStop(1, 'rgba(255,240,215,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
  if (!fin) ctx.fill();
  if (fin) finishSurface(ctx, r, t, spin, fin);
  // L'épi : trois mèches sur le dessus, toujours droites (signature du boulet).
  if (!look.knightColor && !hidesTuft(ch)) drawTuft(ctx, r, t, FUR, FUR_DARK, fin?.outline);
  if (fin) finishSparkles(ctx, r, t, fin);

  if (ch) outfitBody(ctx, r, ch);
  if (look.knightColor) drawHelmet(ctx, r, look.knightColor);

  // Visage : regard dans la direction du mouvement (ou de la cible forcée).
  let lx = look.lookX ?? (speed > 1 ? vx / speed : 0);
  let ly = look.lookY ?? (speed > 1 ? vy / speed : 0.2);
  const ll = Math.hypot(lx, ly) || 1;
  lx /= ll;
  ly /= ll;
  const faceX = lx * r * 0.18;
  const faceY = ly * r * 0.12 - r * 0.05;
  const eyeStyle = ch?.eyes ?? 'round';
  const eyeBase = eyeStyle === 'big' ? 0.36 : eyeStyle === 'tiny' ? 0.22 : 0.3;
  const eyeR = r * (mood === 'fast' || mood === 'scared' ? eyeBase + 0.04 : eyeBase);
  const blink = mood === 'idle' && t % 3.2 < 0.12;
  const INK = '#1a0b03';
  // Joues roses.
  if (r > 7) {
    ctx.fillStyle = 'rgba(255,110,100,0.38)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(faceX + side * r * 0.52, faceY + r * 0.2, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const side of [-1, 1]) {
    const ex = faceX + side * r * 0.3;
    const ey = faceY - r * 0.1;
    if (mood === 'hit' || blink || mood === 'happy') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = r * 0.11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (mood === 'hit') {
        ctx.moveTo(ex - eyeR * 0.7 * side, ey - eyeR * 0.6);
        ctx.lineTo(ex + eyeR * 0.5 * side, ey);
        ctx.lineTo(ex - eyeR * 0.7 * side, ey + eyeR * 0.6);
      } else if (mood === 'happy') {
        // Yeux plissés de joie, en arcs.
        ctx.arc(ex, ey + eyeR * 0.35, eyeR * 0.75, Math.PI * 1.15, Math.PI * 1.85);
      } else {
        ctx.moveTo(ex - eyeR * 0.8, ey);
        ctx.lineTo(ex + eyeR * 0.8, ey);
      }
      ctx.stroke();
      continue;
    }
    // Blanc de l'œil, ombré sous la paupière.
    const wg = ctx.createLinearGradient(ex, ey - eyeR, ex, ey + eyeR);
    wg.addColorStop(0, '#e6dccd');
    wg.addColorStop(0.35, '#ffffff');
    ctx.fillStyle = wg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(ex, ey, eyeR, eyeR * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Iris noisette, pupille, deux reflets.
    const ix = ex + lx * eyeR * 0.35;
    const iy = ey + ly * eyeR * 0.35;
    const ir = eyeR * (mood === 'scared' ? 0.42 : eyeStyle === 'tiny' ? 0.78 : 0.64);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, eyeR, eyeR * 1.15, 0, 0, Math.PI * 2);
    ctx.clip();
    const ig = ctx.createRadialGradient(ix, iy + ir * 0.3, 0, ix, iy, ir);
    ig.addColorStop(0, '#e8a64a');
    ig.addColorStop(1, '#7a4214');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(ix, iy, ir, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ix, iy, ir * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ix - ir * 0.35, iy - ir * 0.4, ir * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix + ir * 0.35, iy + ir * 0.35, ir * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (eyeStyle === 'sleepy' && mood !== 'scared' && mood !== 'fast') {
      // Paupière lourde.
      ctx.fillStyle = FUR_DARK;
      ctx.beginPath();
      ctx.ellipse(ex, ey, eyeR * 1.1, eyeR * 1.22, 0, Math.PI, 0);
      ctx.lineTo(ex + eyeR * 1.1, ey + eyeR * 0.05);
      ctx.fill();
    }
  }
  // Sourcils arrondis.
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.09;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const ex = faceX + side * r * 0.3;
    const ey = faceY - r * 0.1 - eyeR * 1.45;
    const tilt = mood === 'fast' ? 0.3 : mood === 'captive' || mood === 'scared' ? -0.35 : mood === 'happy' ? -0.1 : 0;
    ctx.beginPath();
    ctx.moveTo(ex - eyeR * 0.65, ey + side * tilt * eyeR);
    ctx.quadraticCurveTo(ex, ey - eyeR * 0.25, ex + eyeR * 0.65, ey - side * tilt * eyeR);
    ctx.stroke();
  }
  // Bouche.
  const mx = faceX;
  const my = faceY + r * 0.36;
  ctx.fillStyle = '#3a0f08';
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.08;
  ctx.lineCap = 'round';
  if (mood === 'fast' || mood === 'scared') {
    ctx.beginPath();
    ctx.ellipse(mx, my, r * 0.13, r * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'happy') {
    // Grand sourire ouvert, langue rose.
    ctx.beginPath();
    ctx.moveTo(mx - r * 0.24, my - r * 0.1);
    ctx.quadraticCurveTo(mx, my - r * 0.02, mx + r * 0.24, my - r * 0.1);
    ctx.quadraticCurveTo(mx + r * 0.2, my + r * 0.24, mx, my + r * 0.24);
    ctx.quadraticCurveTo(mx - r * 0.2, my + r * 0.24, mx - r * 0.24, my - r * 0.1);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ff7a8a';
    ctx.beginPath();
    ctx.ellipse(mx, my + r * 0.22, r * 0.14, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (mood === 'captive') {
    ctx.beginPath();
    ctx.arc(mx, my + r * 0.12, r * 0.14, Math.PI + 0.35, -0.35);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(mx, my - r * 0.1, r * 0.15, 0.35, Math.PI - 0.35);
    ctx.stroke();
  }
  if (ch) outfitFace(ctx, r, ch, faceX, faceY, eyeR);
  ctx.restore();
}

const SHAPE_SCALE: Record<CharacterLook['shape'], [number, number]> = {
  round: [1, 1],
  tall: [0.96, 1.04],
  wide: [1.07, 0.95],
  small: [0.88, 0.88],
};

function drawFur(ctx: CanvasRenderingContext2D, r: number, spin: number, t: number, style: CharacterLook['furStyle'], color: string | CanvasGradient, wobble: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (style === 'curly') {
    const n = 13;
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * Math.PI * 2;
      const cx = Math.cos(a) * r * 0.9;
      const cy = Math.sin(a) * r * 0.9;
      ctx.moveTo(cx + r * 0.27, cy);
      ctx.arc(cx, cy, r * 0.27, 0, Math.PI * 2);
    }
    ctx.fill();
    return;
  }
  // Touffes à pointe arrondie (courbes), plus douces que des dents de scie.
  const tufts = style === 'soft' ? 22 : style === 'shaggy' ? 12 : 16;
  const base = r * 0.9;
  for (let i = 0; i < tufts; i++) {
    const a = spin + (i / tufts) * Math.PI * 2;
    const len = style === 'soft' ? 1.1 : style === 'shaggy' ? 1.2 + ((i * 7) % 5) * 0.05 : 1.22;
    const wob = 1 + Math.sin(t * 9 + i * 1.7) * 0.05 * wobble;
    const half = Math.PI / tufts;
    const tip = r * len * wob;
    const a0 = a - half;
    const a1 = a + half;
    if (i === 0) ctx.moveTo(Math.cos(a0) * base, Math.sin(a0) * base);
    // Montée vers la pointe (légèrement couchée dans le sens de rotation), puis retour.
    ctx.quadraticCurveTo(Math.cos(a - half * 0.6) * tip * 0.98, Math.sin(a - half * 0.6) * tip * 0.98, Math.cos(a + half * 0.25) * tip, Math.sin(a + half * 0.25) * tip);
    ctx.quadraticCurveTo(Math.cos(a1) * tip * 0.88, Math.sin(a1) * tip * 0.88, Math.cos(a1) * base, Math.sin(a1) * base);
  }
  ctx.closePath();
  ctx.fill();
}

/** Les coiffes qui couvrent le haut de la tête cachent l'épi. */
function hidesTuft(ch: CharacterLook | undefined): boolean {
  if (!ch) return false;
  return ['plumes', 'nemes', 'hood', 'crown', 'jester', 'tophat', 'knight', 'jaguar', 'priest', 'sun-crown', 'poncho'].includes(ch.outfit);
}

/** L'épi : trois mèches recourbées sur le dessus de la tête. */
function drawTuft(ctx: CanvasRenderingContext2D, r: number, t: number, fur: string, dark: string, outline?: string): void {
  const sway = Math.sin(t * 3) * 0.06;
  ctx.save();
  ctx.translate(0, -r * 0.95);
  ctx.rotate(sway);
  ctx.fillStyle = fur;
  ctx.strokeStyle = outline ?? 'rgba(24,10,2,0.9)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.lineJoin = 'round';
  for (const [dx, h, bend] of [[-0.16, 0.42, -0.5], [0.16, 0.38, 0.55], [0, 0.55, 0.15]] as const) {
    ctx.beginPath();
    ctx.moveTo((dx - 0.17) * r, r * 0.14);
    ctx.quadraticCurveTo((dx + bend * 0.1 - 0.12) * r, -h * r * 0.6, (dx + bend * 0.5) * r, -h * r);
    ctx.quadraticCurveTo((dx + bend * 0.1 + 0.16) * r, -h * r * 0.35, (dx + 0.17) * r, r * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = dark;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.1, r * 0.2, r * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

interface FinishStyle {
  kind: Finish;
  light: string;
  mid: string;
  dark: string;
  /** Entre le ton moyen et le sombre. */
  deep: string;
  outline: string;
  /** Couleur des éclats et du halo. */
  glow: string;
}

const FINISH: Record<Finish, FinishStyle> = {
  gold: { kind: 'gold', light: '#fff6b0', mid: '#ffd21a', deep: '#f0a000', dark: '#8a4e00', outline: '#4a2c02', glow: '#ffe27a' },
  jade: { kind: 'jade', light: '#d8fff0', mid: '#34d08a', deep: '#14905a', dark: '#06402a', outline: '#06301e', glow: '#8affc8' },
  copper: { kind: 'copper', light: '#ffc89a', mid: '#e8782e', deep: '#a84e1a', dark: '#4a1e06', outline: '#3a1606', glow: '#ffb070' },
  holo: { kind: 'holo', light: '#ffffff', mid: '#b8e4ff', deep: '#8a8ae8', dark: '#4a3ab0', outline: '#2a2a6a', glow: '#ff8af0' },
  lava: { kind: 'lava', light: '#6a5450', mid: '#3a2a26', deep: '#221614', dark: '#0e0606', outline: '#0a0404', glow: '#ff7a1a' },
  ice: { kind: 'ice', light: '#ffffff', mid: '#d0f0ff', deep: '#86c4ec', dark: '#3a78b8', outline: '#1e4a7a', glow: '#d8f4ff' },
  cosmic: { kind: 'cosmic', light: '#b49aff', mid: '#4a30b0', deep: '#2a1a70', dark: '#0e0630', outline: '#06021a', glow: '#c8b0ff' },
};

/** Dégradé « métal » en diagonale : clair en haut à gauche, sombre en bas. */
function metal(ctx: CanvasRenderingContext2D, r: number, a: string, b: string, c: string): CanvasGradient {
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, b);
  g.addColorStop(0.45, a);
  g.addColorStop(1, c);
  return g;
}

/** Halo coloré derrière les apparences exclusives. */
function finishAura(ctx: CanvasRenderingContext2D, r: number, t: number, f: FinishStyle): void {
  const pulse = 1 + Math.sin(t * 3) * 0.06;
  const g = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.8 * pulse);
  g.addColorStop(0, hexA(f.glow, 0.45));
  g.addColorStop(1, hexA(f.glow, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.8 * pulse, 0, Math.PI * 2);
  ctx.fill();
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Matière du corps : reflet qui balaie, veines, motifs propres à chaque matière. */
function finishSurface(ctx: CanvasRenderingContext2D, r: number, t: number, spin: number, f: FinishStyle): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
  ctx.clip();
  switch (f.kind) {
    case 'gold':
    case 'copper': {
      // Bandes de métal poli.
      ctx.strokeStyle = hexA(f.light, 0.35);
      ctx.lineWidth = r * 0.08;
      for (const k of [-0.45, 0.1]) {
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.7 + k * 0.2), Math.PI * (1.1 + k), Math.PI * (1.45 + k));
        ctx.stroke();
      }
      break;
    }
    case 'jade': {
      // Veines laiteuses de la pierre.
      ctx.strokeStyle = 'rgba(220,255,235,0.35)';
      ctx.lineWidth = r * 0.06;
      for (let i = 0; i < 3; i++) {
        const a = spin + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.bezierCurveTo(Math.cos(a + 1) * r * 0.3, Math.sin(a + 1) * r * 0.3, Math.cos(a + 2) * r * 0.5, Math.sin(a + 2) * r * 0.2, Math.cos(a + 2.6) * r, Math.sin(a + 2.6) * r);
        ctx.stroke();
      }
      break;
    }
    case 'holo': {
      // Irisation qui défile.
      const g = ctx.createLinearGradient(-r, -r, r, r);
      const hues = [0, 60, 130, 200, 280, 340];
      hues.forEach((h, i) => g.addColorStop(i / (hues.length - 1), `hsla(${(h + t * 90) % 360},100%,65%,0.55)`));
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      break;
    }
    case 'lava': {
      // Fissures incandescentes qui palpitent.
      const glow = 0.65 + Math.sin(t * 4) * 0.25;
      ctx.strokeStyle = `rgba(255,${Math.round(120 + glow * 80)},30,${glow})`;
      ctx.lineWidth = r * 0.09;
      ctx.lineJoin = 'round';
      for (let i = 0; i < 4; i++) {
        const a = spin + i * 1.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
        ctx.lineTo(Math.cos(a + 0.4) * r * 0.55, Math.sin(a + 0.4) * r * 0.55);
        ctx.lineTo(Math.cos(a + 0.1) * r * 0.25, Math.sin(a + 0.1) * r * 0.25);
        ctx.lineTo(Math.cos(a + 0.9) * r * 0.1, Math.sin(a + 0.9) * r * 0.1);
        ctx.stroke();
      }
      break;
    }
    case 'ice': {
      // Givre : petits cristaux blancs.
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = r * 0.04;
      for (let i = 0; i < 5; i++) {
        const a = spin + i * 1.25;
        const cx = Math.cos(a) * r * 0.6;
        const cy = Math.sin(a) * r * 0.6;
        for (let k = 0; k < 3; k++) {
          const b = (k / 3) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(b) * r * 0.12, cy - Math.sin(b) * r * 0.12);
          ctx.lineTo(cx + Math.cos(b) * r * 0.12, cy + Math.sin(b) * r * 0.12);
          ctx.stroke();
        }
      }
      break;
    }
    case 'cosmic': {
      // Ciel étoilé et petite nébuleuse.
      const n = ctx.createRadialGradient(r * 0.3, r * 0.3, 0, r * 0.3, r * 0.3, r * 0.7);
      n.addColorStop(0, 'rgba(255,90,200,0.45)');
      n.addColorStop(1, 'rgba(255,90,200,0)');
      ctx.fillStyle = n;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      for (let i = 0; i < 12; i++) {
        const a = spin * 0.5 + i * 2.39996;
        const d = r * (0.15 + ((i * 37) % 70) / 100);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
        ctx.fillStyle = `rgba(255,255,255,${tw})`;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (i % 4 === 0 ? 0.05 : 0.03), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
  // Reflet qui balaie le corps de gauche à droite, toutes les 2,5 s (éclaircit sans délaver).
  if (f.kind !== 'lava') {
    const p = ((t % 2.5) / 2.5) * 3.6 - 1.8;
    const g = ctx.createLinearGradient((p - 0.18) * r, -r, (p + 0.18) * r, r);
    g.addColorStop(0, hexA(f.light, 0));
    g.addColorStop(0.5, hexA(f.light, 0.5));
    g.addColorStop(1, hexA(f.light, 0));
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  // Liseré de lumière renvoyée en bas, et point de brillance net en haut à gauche.
  ctx.strokeStyle = hexA(f.light, f.kind === 'lava' ? 0.15 : 0.55);
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.4, -r * 0.5, r * 0.2, r * 0.1, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Traînée d'une apparence exclusive (combo élevé) : couleur du ruban à la
 * position k (0 = queue, 1 = tête) et couleur des paillettes.
 */
export function finishTrail(kind: Finish, k: number, t: number, i: number): { ribbon: string; spark: string } {
  const f = FINISH[kind];
  const a = k * k;
  if (kind === 'holo') {
    const h = (i * 24 + t * 240) % 360;
    return { ribbon: `hsla(${h},100%,65%,${a * 0.85})`, spark: `hsl(${(h + 180) % 360},100%,85%)` };
  }
  if (kind === 'lava') {
    // De la braise (queue) au jaune vif (tête).
    return { ribbon: `rgba(255,${Math.round(60 + k * 150)},${Math.round(k * 40)},${a * 0.9})`, spark: '#ffb040' };
  }
  const base = kind === 'cosmic' ? f.mid : kind === 'ice' ? f.deep : f.mid;
  return { ribbon: hexA(base, a * 0.85), spark: kind === 'cosmic' ? '#ffffff' : f.light };
}

/** Éclats en étoile qui scintillent autour du boulet. */
function finishSparkles(ctx: CanvasRenderingContext2D, r: number, t: number, f: FinishStyle): void {
  if (r < 8) return;
  const color = f.kind === 'lava' ? '#ffb040' : f.kind === 'holo' ? `hsl(${(t * 120) % 360},100%,80%)` : '#ffffff';
  for (let i = 0; i < 4; i++) {
    const phase = (t * 0.9 + i * 0.37) % 1.5;
    if (phase > 1) continue;
    const k = Math.sin(phase * Math.PI);
    const a = i * 1.9 + 0.6;
    const d = r * (1.05 + (i % 2) * 0.25);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d - r * 0.1;
    const s = r * 0.22 * k;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s * 0.5, y);
    ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s * 0.5, y);
    ctx.quadraticCurveTo(x, y, x, y - s);
    ctx.fill();
  }
}

function feather(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, rot: number, color: string, tip?: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, w, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  if (tip) {
    ctx.fillStyle = tip;
    ctx.beginPath();
    ctx.ellipse(0, -len * 0.85, w * 0.8, len * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(0.6, w * 0.2);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -len * 0.95);
  ctx.stroke();
  ctx.restore();
}

/** Éléments de tenue placés derrière la tête. */
function outfitBack(ctx: CanvasRenderingContext2D, r: number, ch: CharacterLook, t: number): void {
  const a = ch.accent;
  switch (ch.outfit) {
    case 'plumes': {
      const cols = [a, '#d8402a', '#ffc23a', '#d8402a', a];
      for (let i = 0; i < 5; i++) {
        const rot = (i - 2) * 0.36;
        feather(ctx, Math.sin(rot) * r * 0.4, -r * 0.55, r * 1.25, r * 0.2, rot, cols[i]!, '#1a3a5a');
      }
      break;
    }
    case 'sun-crown': {
      ctx.fillStyle = a;
      ctx.beginPath();
      const n = 14;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + t * 0.3;
        const a0 = ang - 0.13;
        const a1 = ang + 0.13;
        ctx.moveTo(Math.cos(a0) * r * 1.05, Math.sin(a0) * r * 1.05);
        ctx.lineTo(Math.cos(ang) * r * 1.6, Math.sin(ang) * r * 1.6);
        ctx.lineTo(Math.cos(a1) * r * 1.05, Math.sin(a1) * r * 1.05);
      }
      ctx.fill();
      break;
    }
    case 'quetzal':
      feather(ctx, r * 0.35, -r * 0.7, r * 1.25, r * 0.2, 0.7, a, '#1f6ac0');
      feather(ctx, r * 0.15, -r * 0.75, r * 1.0, r * 0.17, 0.35, '#7ad84a');
      break;
    case 'warrior':
      feather(ctx, -r * 0.45, -r * 0.65, r * 1.2, r * 0.2, -0.45, '#f6efe0', '#2a1a10');
      break;
    case 'antenna':
      ctx.strokeStyle = '#c8d0e0';
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.8);
      ctx.lineTo(r * 0.2, -r * 1.55);
      ctx.stroke();
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(r * 0.2, -r * 1.6, r * 0.18 * (1 + Math.sin(t * 6) * 0.15), 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'nemes': {
      // Pans de la coiffe qui tombent derrière les joues.
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.2);
      ctx.lineTo(-r * 1.25, r * 0.9);
      ctx.lineTo(r * 1.25, r * 0.9);
      ctx.lineTo(r * 0.95, -r * 0.2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

/** Tenue portée sur le corps (sous le visage). */
function outfitBody(ctx: CanvasRenderingContext2D, r: number, ch: CharacterLook): void {
  const a = ch.accent;
  const line = Math.max(1, r * 0.08);
  ctx.lineWidth = line;
  ctx.strokeStyle = 'rgba(20,10,4,0.7)';
  switch (ch.outfit) {
    case 'plumes':
    case 'warrior': {
      ctx.fillStyle = ch.outfit === 'plumes' ? '#ffc23a' : a;
      ctx.beginPath();
      ctx.rect(-r * 0.9, -r * 0.72, r * 1.8, r * 0.24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ch.outfit === 'plumes' ? a : '#f6efe0';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.rect(i * r * 0.34 - r * 0.07, -r * 0.67, r * 0.14, r * 0.14);
        ctx.fill();
      }
      break;
    }
    case 'jaguar': {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.02, Math.PI + 0.35, -0.35);
      ctx.quadraticCurveTo(0, -r * 0.62, Math.cos(Math.PI + 0.35) * r * 1.02, Math.sin(Math.PI + 0.35) * r * 1.02);
      ctx.fill();
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * r * 0.62, -r * 0.92, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f3c9a0';
        ctx.beginPath();
        ctx.arc(s * r * 0.62, -r * 0.92, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = a;
      }
      ctx.fillStyle = '#2a1a0a';
      for (const [sx, sy] of [[-0.45, -0.75], [0, -0.85], [0.42, -0.72], [-0.2, -0.68], [0.22, -0.88], [-0.7, -0.48], [0.7, -0.5]] as const) {
        ctx.beginPath();
        ctx.arc(sx * r, sy * r, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'jade':
      necklace(ctx, r, a, 9);
      break;
    case 'poncho': {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
      ctx.clip();
      const y0 = r * 0.42;
      ctx.fillStyle = a;
      ctx.fillRect(-r * 1.1, y0, r * 2.2, r);
      ctx.strokeStyle = '#ffc23a';
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) ctx.lineTo(-r + i * r * 0.2, y0 + r * 0.2 + (i % 2 ? r * 0.1 : -r * 0.04));
      ctx.stroke();
      ctx.strokeStyle = '#2fb5a3';
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) ctx.lineTo(-r + i * r * 0.2, y0 + r * 0.42 + (i % 2 ? r * 0.1 : -r * 0.04));
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'priest': {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.62);
      ctx.lineTo(0, -r * 1.95);
      ctx.lineTo(r * 0.62, -r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffc23a';
      ctx.fillRect(-r * 0.66, -r * 0.74, r * 1.32, r * 0.16);
      for (const [dx, dy] of [[0, -1.5], [-0.18, -1.1], [0.18, -1.1]] as const) {
        ctx.beginPath();
        ctx.arc(dx * r, dy * r, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'sun-crown':
      ctx.fillStyle = '#d8402a';
      ctx.beginPath();
      ctx.arc(0, -r * 0.66, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'nemes': {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 1.0, Math.PI + 0.15, -0.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e0b030';
      ctx.lineWidth = r * 0.09;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(0, -r * 0.1, r * (0.45 + i * 0.16), Math.PI + 0.25, -0.25);
        ctx.stroke();
      }
      break;
    }
    case 'scarab':
      necklace(ctx, r, '#e0b030', 11);
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.86, r * 0.16, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'hood': {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.moveTo(-r * 1.02, r * 0.2);
      ctx.arc(0, 0, r * 1.04, Math.PI - 0.2, -Math.PI / 2 - 0.3);
      ctx.lineTo(r * 0.1, -r * 1.55);
      ctx.arc(0, 0, r * 1.04, -Math.PI / 2 + 0.2, 0.2);
      ctx.quadraticCurveTo(r * 0.75, -r * 0.75, 0, -r * 0.78);
      ctx.quadraticCurveTo(-r * 0.75, -r * 0.75, -r * 1.02, r * 0.2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'crown': {
      ctx.fillStyle = '#ffc23a';
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.65);
      ctx.lineTo(-r * 0.65, -r * 1.25);
      ctx.lineTo(-r * 0.3, -r * 0.95);
      ctx.lineTo(0, -r * 1.4);
      ctx.lineTo(r * 0.3, -r * 0.95);
      ctx.lineTo(r * 0.65, -r * 1.25);
      ctx.lineTo(r * 0.6, -r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(0, -r * 0.85, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'jester':
      for (const s of [-1, 1]) {
        ctx.fillStyle = s < 0 ? a : '#ffc23a';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.62);
        ctx.quadraticCurveTo(s * r * 0.6, -r * 1.6, s * r * 1.25, -r * 1.05);
        ctx.quadraticCurveTo(s * r * 0.7, -r * 0.9, s * r * 0.8, -r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.arc(s * r * 1.25, -r * 1.05, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'tophat':
      ctx.fillStyle = a;
      ctx.fillRect(-r * 0.75, -r * 0.85, r * 1.5, r * 0.16);
      ctx.fillRect(-r * 0.45, -r * 1.65, r * 0.9, r * 0.85);
      ctx.fillStyle = '#b87333';
      ctx.fillRect(-r * 0.45, -r * 1.0, r * 0.9, r * 0.14);
      break;
    case 'goggles':
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-r * 0.95, -r * 0.7, r * 1.9, r * 0.16);
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#b87333';
        ctx.beginPath();
        ctx.arc(s * r * 0.35, -r * 0.65, r * 0.27, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9fe0ff';
        ctx.beginPath();
        ctx.arc(s * r * 0.35, -r * 0.65, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'antenna':
      ctx.fillStyle = '#c8d0e0';
      ctx.fillRect(-r * 0.95, -r * 0.2, r * 0.18, r * 0.4);
      ctx.fillRect(r * 0.77, -r * 0.2, r * 0.18, r * 0.4);
      break;
    case 'knight':
      drawHelmet(ctx, r, a);
      break;
    default:
      break;
  }
}

function necklace(ctx: CanvasRenderingContext2D, r: number, color: string, n: number): void {
  for (let i = 0; i < n; i++) {
    const ang = Math.PI * 0.2 + (i / (n - 1)) * Math.PI * 0.6;
    ctx.fillStyle = i % 2 ? color : '#ffc23a';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * r * 0.78, Math.sin(ang) * r * 0.78, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Détails posés sur le visage (bijoux, peintures, visière). */
function outfitFace(ctx: CanvasRenderingContext2D, r: number, ch: CharacterLook, fx: number, fy: number, eyeR: number): void {
  const a = ch.accent;
  switch (ch.outfit) {
    case 'jade':
    case 'quetzal':
      for (const s of [-1, 1]) {
        ctx.fillStyle = ch.outfit === 'jade' ? a : '#2fb5a3';
        ctx.strokeStyle = '#ffc23a';
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.beginPath();
        ctx.arc(s * r * 0.95, r * 0.12, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'warrior':
      ctx.strokeStyle = '#d8402a';
      ctx.lineWidth = r * 0.08;
      for (const s of [-1, 1])
        for (const k of [0, 1]) {
          ctx.beginPath();
          ctx.moveTo(fx + s * r * 0.5, fy + r * 0.2 + k * r * 0.14);
          ctx.lineTo(fx + s * r * 0.78, fy + r * 0.2 + k * r * 0.14);
          ctx.stroke();
        }
      break;
    case 'kohl':
      ctx.strokeStyle = '#120804';
      ctx.lineWidth = r * 0.08;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(fx + s * (r * 0.33 + eyeR), fy - r * 0.1);
        ctx.lineTo(fx + s * (r * 0.33 + eyeR * 1.8), fy - r * 0.18);
        ctx.stroke();
      }
      ctx.fillStyle = '#e0b030';
      ctx.beginPath();
      ctx.arc(r * 0.95, r * 0.2, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'visor':
      ctx.fillStyle = a;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.roundRect(fx - r * 0.85, fy - r * 0.1 - eyeR * 1.2, r * 1.7, eyeR * 2.4, r * 0.2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#c8d0e0';
      ctx.lineWidth = r * 0.08;
      ctx.stroke();
      break;
    default:
      break;
  }
}

function drawHelmet(ctx: CanvasRenderingContext2D, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = r * 0.08;
  ctx.beginPath();
  ctx.arc(0, -r * 0.15, r * 0.98, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineTo(r * 0.9, -r * 0.35);
  ctx.lineTo(-r * 0.9, -r * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Plumet.
  ctx.fillStyle = '#e8473c';
  ctx.beginPath();
  ctx.ellipse(r * 0.1, -r * 1.2, r * 0.18, r * 0.42, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Icône de boulet pour l'interface DOM (data URL), mise en cache. */
const iconCache = new Map<string, string>();
export function bouletIcon(size: number, mood: Mood = 'happy', knightColor?: string, grey = false): string {
  const key = `${size}|${mood}|${knightColor ?? ''}|${grey}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  const px = size * 2;
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  if (grey) ctx.filter = 'grayscale(1) brightness(0.45)';
  drawBoulet(ctx, px / 2, px / 2 + (knightColor ? px * 0.08 : 0), px * 0.33, { mood, knightColor, t: 1 });
  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}

/**
 * Sprite d'un boulet unique (canvas mis en cache), pour l'interface.
 * En silhouette, seule la forme (corps et tenue) se devine.
 */
const spriteCache = new Map<string, HTMLCanvasElement>();
export function bouletSprite(size: number, look: CharacterLook | undefined, opts: { mood?: Mood; silhouette?: boolean } = {}): HTMLCanvasElement | null {
  const mood = opts.mood ?? 'happy';
  const key = `${size}|${mood}|${opts.silhouette ? 1 : 0}|${JSON.stringify(look ?? null)}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const px = size * 2;
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (!opts.silhouette) {
    drawBoulet(ctx, px / 2, px * 0.57, px * 0.26, { mood, character: look, t: 1, lookY: 0.3, lookX: 0 });
  } else {
    // Forme pleine, puis un liseré clair autour d'une ombre sombre.
    const tint = (color: string): HTMLCanvasElement => {
      const m = document.createElement('canvas');
      m.width = m.height = px;
      const g = m.getContext('2d')!;
      drawBoulet(g, px / 2, px * 0.57, px * 0.26, { mood, character: look, t: 1, lookY: 0.3, lookX: 0 });
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = color;
      g.fillRect(0, 0, px, px);
      return m;
    };
    const rim = tint('rgba(255,226,170,0.75)');
    const d = Math.max(1.5, px * 0.025);
    for (let k = 0; k < 8; k++) ctx.drawImage(rim, Math.cos((k / 8) * Math.PI * 2) * d, Math.sin((k / 8) * Math.PI * 2) * d);
    ctx.drawImage(tint('#22170f'), 0, 0);
  }
  spriteCache.set(key, c);
  return c;
}

const portraitCache = new Map<string, string>();
/** Portrait (data URL) pour les écrans DOM. */
export function bouletPortrait(size: number, look: CharacterLook | undefined, opts: { mood?: Mood; silhouette?: boolean } = {}): string {
  const key = `${size}|${opts.mood ?? 'happy'}|${opts.silhouette ? 1 : 0}|${JSON.stringify(look ?? null)}`;
  const hit = portraitCache.get(key);
  if (hit) return hit;
  const url = bouletSprite(size, look, opts)?.toDataURL() ?? '';
  portraitCache.set(key, url);
  return url;
}
