/**
 * Carte de l'aventure : un seul chemin qui remonte le temps, des ruines
 * aztèques (en bas) jusqu'à la Néo-Orbite (en haut). Ce module calcule la mise
 * en page (positions des niveaux et des failles temporelles entre les ères),
 * le tracé du chemin, le récit de chaque ère et peint le décor de chaque niveau
 * avec les tableaux de fond du jeu : on voit le lieu qu'on va visiter.
 */
import type { Ambience, LevelEntry, WorldDef } from '../data/types';
import type { RuntimeRoom } from '../game/level-runtime';
import { paintBackdrop } from '../render/backdrops';
import { PALETTES } from '../render/ambience';
import { ROOM_H, ROOM_W } from '../data/geometry';

/** Hauteur réservée à un niveau sur la carte (px). */
export const SLOT = 150;
/** Hauteur d'une faille temporelle (entrée d'une ère, avec son récit). */
export const GATE = 330;
/** Marges : départ en bas, fin du voyage en haut. */
export const FOOT = 120;
export const CAP = 230;

/** Le récit, ère par ère : ce que raconte chaque faille temporelle. */
export const ERA_STORY: Record<string, string> = {
  aztec:
    'Il était une fois de petites créatures rondes et poilues : les boulets. Une nuit, ils ont été enlevés et dispersés à travers les âges. Le voyage commence dans la jungle, au pied des temples.',
  egypt:
    'Le Serpent de Jade vaincu, une faille s’ouvre dans le temps. De l’autre côté : le sable, le Nil et les tombeaux du Sphinx Mécanique, qui garde jalousement ses captifs.',
  medieval:
    'Le miroir du Sphinx vous jette au pied d’une citadelle. Gardes, épéistes et arbalétriers y servent le Dragon d’Airain, qui couve les boulets au fond de son antre.',
  steam:
    'La fumée remplace les bannières : dans la Cité Vapeur, les usines tournent à la force des boulets enfermés. Au bout de la gare, le Colosse veille sur ses chaudières.',
  future:
    'Dernier saut, jusqu’aux étoiles. Sur la Néo-Orbite, une Intelligence Geôlière retient les ultimes boulets. Libérez-les, et le voyage sera terminé.',
};

/** Ambiance du lieu d'un niveau (sa première section) : le décor de la carte. */
export function levelAmbience(lvl: LevelEntry): Ambience {
  return lvl.load?.().sections[0]?.ambience ?? 'jungle';
}

/** Peint le tableau de fond d'un niveau (400 × 700, mis à l'échelle de l'écran). */
export function paintLevelScene(canvas: HTMLCanvasElement, lvl: LevelEntry): void {
  const amb = levelAmbience(lvl);
  const k = Math.min(2, window.devicePixelRatio || 1) * 0.75;
  canvas.width = Math.round(ROOM_W * k);
  canvas.height = Math.round(ROOM_H * k);
  const g = canvas.getContext('2d');
  if (!g) return;
  g.scale(k, k);
  paintBackdrop(g, amb, { index: lvl.number } as RuntimeRoom, lvl.id, PALETTES[amb]);
}

export interface MapNode {
  world: WorldDef;
  lvl: LevelEntry;
  /** Abscisse en % de la largeur ; ordonnée en px depuis le haut de la carte. */
  x: number;
  y: number;
}

export interface MapEra {
  world: WorldDef;
  /** Bornes verticales du chapitre (px depuis le haut), faille comprise. */
  top: number;
  bottom: number;
  /** Centre de la faille temporelle. */
  gateY: number;
}

export interface MapLayout {
  height: number;
  nodes: MapNode[];
  eras: MapEra[];
}

/**
 * Les niveaux serpentent d'un bord à l'autre ; un boss est toujours au centre,
 * juste sous la faille qui mène à l'ère suivante.
 */
export function mapLayout(worlds: WorldDef[]): MapLayout {
  const chapter = GATE + 5 * SLOT;
  const height = FOOT + worlds.length * chapter + CAP;
  const nodes: MapNode[] = [];
  const eras: MapEra[] = [];
  let g = 0;
  worlds.forEach((world, e) => {
    const base = FOOT + e * chapter; // depuis le bas
    eras.push({ world, bottom: height - base, top: height - base - chapter, gateY: height - base - GATE / 2 });
    world.levels.forEach((lvl, l) => {
      const fromBottom = base + GATE + l * SLOT + SLOT / 2;
      const x = lvl.isBoss ? 50 : 50 + 24 * Math.sin(((g + 1) * Math.PI) / 2);
      nodes.push({ world, lvl, x: Math.round(x), y: height - fromBottom });
      g++;
    });
  });
  return { height, nodes, eras };
}

/** Courbe douce entre deux points (tangentes verticales). */
function curve(x0: number, y0: number, x1: number, y1: number): string {
  const my = (y0 + y1) / 2;
  return `M${x0} ${y0}C${x0} ${my} ${x1} ${my} ${x1} ${y1}`;
}

/**
 * Le chemin, du départ (en bas) à la fin du voyage, en passant par chaque
 * faille. Un tronçon est « parcouru » quand le niveau d'où il part est terminé.
 */
export function pathSvg(layout: MapLayout, done: (lvl: LevelEntry) => boolean): string {
  const pts: { x: number; y: number; done: boolean }[] = [];
  let ei = 0;
  for (const era of layout.eras) {
    // La faille d'entrée de l'ère : parcourue si le boss précédent est vaincu (ou s'il s'agit du départ).
    const prevBoss = ei > 0 ? layout.nodes.filter((n) => n.world === layout.eras[ei - 1]!.world).at(-1) : undefined;
    if (ei === 0) pts.push({ x: 50, y: layout.height - 20, done: true });
    pts.push({ x: 50, y: era.gateY, done: !prevBoss || done(prevBoss.lvl) });
    for (const n of layout.nodes) if (n.world === era.world) pts.push({ x: n.x, y: n.y, done: done(n.lvl) });
    ei++;
  }
  pts.push({ x: 50, y: CAP / 2, done: false });
  const solid: string[] = [];
  const dashed: string[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    (a.done ? solid : dashed).push(curve(a.x, a.y, b.x, b.y));
  }
  return `<svg class="adv-path" viewBox="0 0 100 ${layout.height}" preserveAspectRatio="none" aria-hidden="true">
    <path class="bed" d="${[...solid, ...dashed].join('')}"/>
    <path class="todo" d="${dashed.join('')}"/>
    <path class="glow" d="${solid.join('')}"/>
    <path class="done" d="${solid.join('')}"/>
  </svg>`;
}

/** Angle (degrés) de la k-ième des n étoiles, en arc au-dessus du cercle. */
export function starAngle(k: number, n: number): number {
  return -150 + (120 * k) / Math.max(1, n - 1);
}
