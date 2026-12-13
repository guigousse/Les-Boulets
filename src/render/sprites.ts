/// <reference types="vite/client" />
/**
 * Images du jeu (générées par tools/art/gen.py) : chaque ère a ses images dans
 * src/assets/art/<ère>/ et un manifeste (taille à l'écran en unités du jeu,
 * point d'ancrage). Un élément qui a son image est dessiné avec elle ; sinon
 * le dessin en code prend le relais : on peut ajouter les images une à une.
 */
import { Automaton, BonusCoin, Bumper, Cage, Coin, Crossbowman, Guard, Jar, Lever, Mage, Mirror, Portal, Roamer, Swordsman, Target } from '../game/entities';
import type { Entity } from '../game/entities';

export interface SpriteInfo {
  w: number;
  h: number;
  anchor: 'feet' | 'center';
}

const urls = import.meta.glob('../assets/art/*/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const manifests = import.meta.glob('../assets/art/*/manifest.json', { eager: true, import: 'default' }) as Record<string, Record<string, SpriteInfo>>;

interface Sprite extends SpriteInfo {
  img: HTMLImageElement;
}

const cache = new Map<string, Sprite | null>();

/** Image `id` de l'ère, prête à dessiner (ou `null` : absente ou pas encore chargée). */
export function sprite(era: string, id: string): Sprite | null {
  const k = `${era}/${id}`;
  let s = cache.get(k);
  if (s === undefined) {
    const info = manifests[`../assets/art/${era}/manifest.json`]?.[id];
    const url = urls[`../assets/art/${era}/${id}.png`];
    s = null;
    if (info && url && typeof Image !== 'undefined') {
      const img = new Image();
      img.src = url;
      s = { ...info, img };
    }
    cache.set(k, s);
  }
  return s && s.img.complete && s.img.naturalWidth > 0 ? s : null;
}

/** Charge d'avance toutes les images d'une ère (pas de trou au premier affichage). */
export function preloadArt(era: string): void {
  for (const id of Object.keys(manifests[`../assets/art/${era}/manifest.json`] ?? {})) sprite(era, id);
}

/** Une ère a-t-elle des images ? */
export function hasArt(era: string): boolean {
  return !!manifests[`../assets/art/${era}/manifest.json`];
}

/**
 * Dessine une image : `(x, y)` est son centre, ou ses pieds (ancrage `feet`).
 * `flip` : miroir horizontal (les personnages sont dessinés tournés vers la droite).
 */
export function drawSprite(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, o: { flip?: boolean; scale?: number; alpha?: number; rot?: number } = {}): void {
  const k = o.scale ?? 1;
  const w = s.w * k;
  const h = s.h * k;
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.flip) ctx.scale(-1, 1);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.drawImage(s.img, -w / 2, s.anchor === 'feet' ? -h : -h / 2, w, h);
  ctx.restore();
}

/** Ce qu'il faut dessiner pour une entité : image, position d'ancrage, miroir, éclat. */
export interface ArtFrame {
  id: string;
  x: number;
  y: number;
  flip?: boolean;
  scale?: number;
  /** Éclair blanc d'un coup reçu (0..1). */
  flash?: number;
  /**
   * Animation posée sur l'image fixe : `swirl` (le centre tourne : portail,
   * miroir), `flame` (la flamme vacille au-dessus du foyer), `coin` (la pièce
   * tourne sur elle-même), `swing` (se balance depuis son point d'attache).
   */
  anim?: 'swirl' | 'flame' | 'coin' | 'swing';
}

const cycle = (t: number, fps: number, n: number) => Math.floor(t * fps) % n;

/**
 * Bumper : seulement l'image simplifiée (`bumper.simple`) ; les premières,
 * trop chargées, ne se lisaient pas en petit : le dessin en code en attendant.
 */
function bumperFrame(e: Bumper): ArtFrame {
  return { id: e.flash > 0 ? 'bumper.simple.lit' : 'bumper.simple', x: e.x, y: e.y, scale: e.r / 22 };
}

/** Image médiévale d'une entité (null : pas d'image prévue, dessin en code). */
export function medievalFrame(e: Entity, t: number): ArtFrame | null {
  const flash = e.flash > 0 ? Math.min(1, e.flash / 0.2) : 0;
  if (e instanceof Bumper) return bumperFrame(e);
  if (e instanceof Target) {
    if (e.variant !== 'crest' && e.variant !== 'bell' && e.variant !== 'brazier') return null;
    const anim = !e.lit ? undefined : e.variant === 'brazier' ? 'flame' : e.variant === 'bell' ? 'swing' : undefined;
    return { id: e.lit ? `${e.variant}.lit` : e.variant, x: e.x, y: e.y + (e.variant === 'brazier' ? 16 : 0), flash, anim };
  }
  if (e instanceof Lever) return { id: e.tilt > 0 ? 'lever.right' : 'lever.left', x: e.x, y: e.y, flash };
  if (e instanceof Jar) return { id: 'jar', x: e.x, y: e.y, flash };
  if (e instanceof Cage) return { id: 'cage', x: e.x, y: e.y, flash };
  if (e instanceof Portal) return { id: e.active ? 'portal' : 'portal.off', x: e.x, y: e.y, anim: e.active ? 'swirl' : undefined };
  // Les pièces éphémères (pluie, pièces lâchées) gardent leur dessin animé.
  if (e instanceof Coin) return e instanceof BonusCoin ? null : { id: 'coin', x: e.x, y: e.y, anim: 'coin' };
  if (e instanceof Mirror) return { id: 'mirror', x: e.x, y: e.y, flash, anim: 'swirl' };
  // Ennemis : pieds au bas du corps ; images tournées vers la droite.
  if (e instanceof Guard) return { id: e.hurt > 0 ? 'guard.hurt' : `guard.walk.${cycle(t, 7, 4)}`, x: e.x, y: e.y + 22, flip: e.dir < 0, flash };
  if (e instanceof Swordsman) {
    const id = e.state === 'windup' ? 'knight.windup' : e.state === 'swing' ? 'knight.strike' : 'knight.idle';
    return { id, x: e.x, y: e.y + 24, flip: e.dir < 0, flash };
  }
  if (e instanceof Crossbowman) return { id: e.aim > 0.85 ? 'archer.shoot' : e.aim > 0 ? 'archer.aim' : 'archer.idle', x: e.x, y: e.y + 20, flash };
  // Geôlier encore enfermé : ses yeux derrière les barreaux (dessin en code).
  if (e instanceof Roamer) return !e.released ? null : { id: `jailer.walk.${cycle(t, 6, 4)}`, x: e.x, y: e.y + 26, flip: e.dir < 0, flash };
  if (e instanceof Mage) {
    const base = e.spell === 'frost' ? 'mageFrost' : 'mageConfuse';
    const id = e.bolt >= 0 ? `${base}.cast` : e.charge > 0 ? `${base}.charge` : `${base}.float.${cycle(t, 2.5, 2)}`;
    return { id, x: e.x, y: e.y + 24 + Math.sin(t * 2.2) * 2, flip: e.dir < 0, flash };
  }
  return null;
}

/**
 * Image d'une entité dans une ère (null : pas d'image prévue, dessin en code).
 * Toutes les ères partagent les pièces du flipper (bumper, cage, jarre, portail,
 * pièce, miroir) ; chacune a ses cibles et ses ennemis.
 */
export function artFrame(era: string, e: Entity, t: number): ArtFrame | null {
  if (era === 'medieval') return medievalFrame(e, t);
  const flash = e.flash > 0 ? Math.min(1, e.flash / 0.2) : 0;
  if (e instanceof Bumper) return bumperFrame(e);
  if (e instanceof Jar) return { id: 'jar', x: e.x, y: e.y, flash };
  if (e instanceof Cage) return { id: 'cage', x: e.x, y: e.y, flash };
  if (e instanceof Portal) return { id: e.active ? 'portal' : 'portal.off', x: e.x, y: e.y, anim: e.active ? 'swirl' : undefined };
  if (e instanceof Coin) return e instanceof BonusCoin ? null : { id: 'coin', x: e.x, y: e.y, anim: 'coin' };
  if (e instanceof Mirror) return { id: 'mirror', x: e.x, y: e.y, flash, anim: 'swirl' };
  if (e instanceof Target) {
    const v = e.variant;
    const own = era === 'aztec' ? ['crystal', 'flame', 'glyph'] : era === 'egypt' ? ['ankh'] : era === 'steam' ? ['gauge'] : [];
    if (!own.includes(v)) return null;
    return { id: e.lit ? `${v}.lit` : v, x: e.x, y: e.y + (v === 'flame' ? 16 : 0), flash, anim: e.lit && v === 'flame' ? 'flame' : undefined };
  }
  if (e instanceof Guard) {
    if (era === 'egypt') return { id: e.hurt > 0 ? 'mummy.hurt' : `mummy.walk.${cycle(t, 6, 5)}`, x: e.x, y: e.y + 22, flip: e.dir < 0, flash };
    if (era === 'steam') return { id: e.hurt > 0 ? 'automaton.hurt' : `automaton.walk.${cycle(t, 6, 4)}`, x: e.x, y: e.y + 22, flip: e.dir < 0, flash };
    if (era === 'future') {
      const id = e.hurt > 0 ? 'drone.hurt' : `drone.fly.${cycle(t, 8, 2)}`;
      return { id, x: e.x, y: e.y + Math.sin(t * 4 + e.x) * 3, flip: e.dir < 0, flash };
    }
    return null;
  }
  if (era === 'steam' && e instanceof Automaton) {
    const id = e.state === 'walk' ? `blower.walk.${cycle(t, 5, 2)}` : `blower.${e.state}`;
    return { id, x: e.x, y: e.y + 22, flip: e.dir < 0, flash };
  }
  if (era === 'future' && e instanceof Crossbowman) {
    return { id: e.aim > 0.85 ? 'turret.shoot' : e.aim > 0 ? 'turret.aim' : 'turret.idle', x: e.x, y: e.y + 20, flash };
  }
  return null;
}
