/**
 * Relief des tables : rampes, rails et passages secrets, posés par-dessus les
 * niveaux (comme les pièces de coin-layout.ts). La complexité monte avec le
 * jeu : le premier niveau reste plat ; puis un secret, une première rampe,
 * les rails en Égypte, et des tables de plus en plus chargées jusqu'au futur,
 * où des énigmes demandent d'enfiler des rampes.
 *
 * Coordonnées locales de salle (x ∈ [0, 400], y ∈ [0, 700]).
 */
import type { ElementDef, LevelDef, PuzzleDef } from './types';

interface Feature {
  /** Salle (identifiant `RoomDef.id`). */
  room: string;
  elements: ElementDef[];
  /** Énigmes ajoutées à la section de la salle. */
  puzzles?: PuzzleDef[];
}

/** Arrondit les coudes d'une ligne brisée (rayon `r`). */
export function smooth(pts: number[], r = 30): number[] {
  const out = [pts[0]!, pts[1]!];
  for (let k = 2; k + 2 < pts.length; k += 2) {
    const [px, py, cx, cy, nx, ny] = [pts[k - 2]!, pts[k - 1]!, pts[k]!, pts[k + 1]!, pts[k + 2]!, pts[k + 3]!];
    const l0 = Math.hypot(cx - px, cy - py) || 1;
    const l1 = Math.hypot(nx - cx, ny - cy) || 1;
    const rr = Math.min(r, l0 / 2, l1 / 2);
    const ax = cx - ((cx - px) / l0) * rr;
    const ay = cy - ((cy - py) / l0) * rr;
    const bx = cx + ((nx - cx) / l1) * rr;
    const by = cy + ((ny - cy) / l1) * rr;
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const u = 1 - t;
      out.push(Math.round(u * u * ax + 2 * u * t * cx + t * t * bx), Math.round(u * u * ay + 2 * u * t * cy + t * t * by));
    }
  }
  out.push(pts[pts.length - 2]!, pts[pts.length - 1]!);
  return out;
}

interface RampOpts {
  id?: string;
  /** Hauteur du tablier (y du passage en haut). */
  top?: number;
  /** Abscisse et hauteur de la sortie. */
  exitX?: number;
  exitY?: number;
  style?: 'ramp' | 'rail';
  /** Direction d'entrée (degrés), -90 par défaut (vers le haut). */
  angle?: number;
}

/**
 * Rampe en boucle : la bouche en (x, y) avale un tir vers le haut ; le tablier
 * monte, traverse la table au-dessus des éléments et redescend côté `to`, où
 * il dépose le boulet vers le flipper.
 */
export function loop(x: number, y: number, to: 'left' | 'right', o: RampOpts = {}): ElementDef {
  const top = o.top ?? 70;
  const ex = o.exitX ?? (to === 'left' ? 82 : 318);
  const ey = o.exitY ?? 380;
  const a = ((o.angle ?? -90) * Math.PI) / 180;
  // Premier tronçon dans l'axe de la bouche, puis à la verticale du haut.
  const k = Math.max(0, (y - top) / Math.max(0.2, -Math.sin(a)));
  const sx = x + Math.cos(a) * Math.min(60, k);
  const sy = y + Math.sin(a) * Math.min(60, k);
  const path = smooth([sx, sy, sx, top, ex, top, ex, ey], o.style === 'rail' ? 24 : 34).slice(2);
  return { type: 'ramp', ...(o.id ? { id: o.id } : {}), x, y, angle: o.angle ?? -90, path: [sx, sy, ...path], out: 90, power: 420, style: o.style ?? 'ramp' };
}

/**
 * Rampe d'ascension : elle mène droit à l'ouverture du plafond (côté `side`),
 * raccourci vers la salle du dessus.
 */
export function climb(x: number, y: number, side: 'left' | 'right', o: RampOpts = {}): ElementDef {
  const top = o.top ?? 80;
  const lx = side === 'left' ? 40 : 360;
  const path = smooth([x, y, x, top, lx, top, lx, 52], 30).slice(2);
  return { type: 'ramp', ...(o.id ? { id: o.id } : {}), x, y, angle: o.angle ?? -90, path, out: -90, power: 900, style: o.style ?? 'ramp' };
}

/** Abscisse d'un passage hors du cadre, derrière le mur `side`. */
const OUT = { left: -34, right: 434 } as const;

/**
 * Rampe en spirale : la bouche file droit vers le haut, le tablier fait trois
 * quarts de tour autour de (cx, cy), repasse au-dessus de sa montée et
 * redescend en biais. `side` : côté de la montée (et de la sortie).
 */
export function spiral(cx: number, cy: number, r: number, y: number, side: 'left' | 'right', o: { id?: string; style?: 'ramp' | 'rail' } = {}): ElementDef {
  const pts: number[] = [cx + r, cy];
  for (let i = 1; i <= 24; i++) {
    const t = -(i / 24) * 1.5 * Math.PI;
    pts.push(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)));
  }
  pts.push(cx + r + 20, cy + r, cx + r + 44, cy + r + 46);
  const mx = (v: number): number => (side === 'right' ? v : 2 * cx - v);
  const path = pts.map((v, i) => (i % 2 ? v : mx(v)));
  const n = path.length;
  const out = (Math.atan2(path[n - 1]! - path[n - 3]!, path[n - 2]! - path[n - 4]!) * 180) / Math.PI;
  return { type: 'ramp', ...(o.id ? { id: o.id } : {}), x: mx(cx + r), y, angle: -90, path, out, power: 460, style: o.style ?? 'ramp' };
}

/**
 * Rampe qui sort du cadre : elle monte, traverse le haut de la table, plonge
 * dans le mur `to` par un tunnel et ressort plus bas en (backX, backY).
 */
export function outside(x: number, y: number, to: 'left' | 'right', o: { id?: string; top?: number; backY?: number; backX?: number; style?: 'ramp' | 'rail' } = {}): ElementDef {
  const top = o.top ?? 70;
  const by = o.backY ?? 300;
  const bx = o.backX ?? (to === 'left' ? 80 : 320);
  const wx = OUT[to];
  const path = smooth([x, y, x, top, wx, top, wx, by - 40, bx, by], o.style === 'rail' ? 24 : 32).slice(2);
  const out = (Math.atan2(40, bx - wx) * 180) / Math.PI;
  return { type: 'ramp', ...(o.id ? { id: o.id } : {}), x, y, angle: -90, path, out, power: 420, style: o.style ?? 'ramp' };
}

/** Branche d'aiguillage (points d'angle après le sommet de la montée). */
type Branch =
  /** Redescend sur le plateau en (x, y). */
  | { down: [number, number] }
  /** Monte à l'ouverture du plafond (salle du dessus). */
  | { climb: 'left' | 'right' }
  /** Rampe express : par le mur `side`, jusqu'à `rooms` salles plus haut, posée en `land`. */
  | { express: 'left' | 'right'; rooms: number; land: [number, number] };

function branch(b: Branch, top: number): { pts: number[]; out: number; power: number } {
  if ('down' in b) return { pts: [b.down[0], top, b.down[0], b.down[1]], out: 90, power: 420 };
  if ('climb' in b) {
    const lx = b.climb === 'left' ? 40 : 360;
    return { pts: [lx, top, lx, 52], out: -90, power: 900 };
  }
  const wx = OUT[b.express];
  const ly = b.land[1] - 700 * b.rooms;
  return { pts: [wx, top, wx, ly - 40, b.land[0], ly], out: (Math.atan2(40, b.land[0] - wx) * 180) / Math.PI, power: 380 };
}

/**
 * Rampe à aiguillage : la montée part de (x, y) jusqu'à `top`, puis le levier
 * `lever` choisit la branche `a` (au départ) ou `b`.
 */
export function tee(x: number, y: number, a: Branch, b: Branch, o: { lever: string; top?: number; id?: string; style?: 'ramp' | 'rail' }): ElementDef {
  const top = o.top ?? 70;
  const r = o.style === 'rail' ? 24 : 30;
  const A = branch(a, top);
  const B = branch(b, top);
  return {
    type: 'ramp',
    ...(o.id ? { id: o.id } : {}),
    x,
    y,
    angle: -90,
    path: smooth([x, y, x, top, ...A.pts], r).slice(2),
    out: A.out,
    power: A.power,
    alt: { path: smooth([x, y, x, top, ...B.pts], r).slice(2), out: B.out, power: B.power },
    lever: o.lever,
    style: o.style ?? 'ramp',
  };
}

/**
 * Rampe express : par le mur `side`, elle monte de `rooms` salles et dépose le
 * boulet en `land`. Fermée tant que la sortie de la salle reste close
 * (`requires: EXIT`), elle permet alors de sauter des salles.
 */
export function express(x: number, y: number, side: 'left' | 'right', rooms: number, land: [number, number], o: { id?: string; top?: number; style?: 'ramp' | 'rail' } = {}): ElementDef {
  const top = o.top ?? 70;
  const B = branch({ express: side, rooms, land }, top);
  return {
    type: 'ramp',
    ...(o.id ? { id: o.id } : {}),
    x,
    y,
    angle: -90,
    path: smooth([x, y, x, top, ...B.pts], 30).slice(2),
    out: B.out,
    power: B.power,
    requires: EXIT,
    style: o.style ?? 'ramp',
  };
}

/** `requires` spécial : l'énigme qui ouvre la sortie de la salle. */
const EXIT = '@exit';

const lever = (id: string, x: number, y: number): ElementDef => ({ type: 'lever', id, x, y });

/**
 * Recoin secret dans un coin du haut (`corner`) : muré de deux côtés, fermé en
 * bas par un pan de mur dérobé que le bouton `button` fait tomber. Dedans,
 * trois pièces de bonus.
 */
export function secretNook(
  id: string,
  button: { x: number; y: number },
  corner: 'left' | 'right',
  o: { w?: number; h?: number; also?: string[] } = {},
): { elements: ElementDef[]; puzzles: PuzzleDef[] } {
  const w = o.w ?? 90;
  const h = o.h ?? 100;
  const x0 = corner === 'left' ? 20 : 380 - w;
  const x1 = corner === 'left' ? 20 + w : 380;
  const inner = corner === 'left' ? x1 : x0;
  const elements: ElementDef[] = [
    { type: 'wall', points: [inner, 20, inner, h] },
    { type: 'door', puzzle: `p-${id}`, x1: x0, y1: h, x2: x1, y2: h, secret: true },
    { type: 'target', id, x: button.x, y: button.y, variant: 'secret' },
    { type: 'coins', path: [x0 + 22, h - 34, x1 - 22, h - 34], n: 3 },
  ];
  return { elements, puzzles: [{ id: `p-${id}`, kind: 'all', targets: [...(o.also ?? []), id] }] };
}

function nook(room: string, ...args: Parameters<typeof secretNook>): Feature {
  return { room, ...secretNook(...args) };
}

/**
 * Pièce rouge : la pluie de pièces dure moins longtemps et compte plus de
 * pièces au fil des ères.
 */
const RUSH: Record<string, { n: number; time: number }> = {
  aztec: { n: 12, time: 12 },
  egypt: { n: 14, time: 11 },
  medieval: { n: 14, time: 10 },
  steam: { n: 16, time: 9 },
  future: { n: 18, time: 8 },
};
function red(room: string, x: number, y: number, era: keyof typeof RUSH): Feature {
  return { room, elements: [{ type: 'redCoin', x, y, ...RUSH[era]! }] };
}

const hint = (text: string, icon: 'ramp' | 'secret', y = 450): ElementDef => ({ type: 'hint', x: 200, y, text, icon });

export const FEATURES: Record<string, Feature[]> = {
  // ——— Ère 1 : le premier niveau reste plat ; un secret, puis une rampe.
  'aztec-2': [nook('1', 'sec-a2', { x: 330, y: 250 }, 'left', { w: 75, h: 100 })],
  'aztec-3': [
    { room: '3B', elements: [loop(290, 320, 'left', { exitY: 330 }), hint('Rampe : frappe franc !', 'ramp')] },
    nook('4', 'sec-a3', { x: 150, y: 230 }, 'right', { w: 75, h: 100 }),
  ],
  'aztec-4': [
    red('4', 245, 250, 'aztec'),
    { room: '1', elements: [outside(330, 290, 'left', { top: 64, backY: 300, backX: 86 })] },
    nook('3B', 'sec-a4', { x: 330, y: 250 }, 'left', { w: 90, h: 105 }),
  ],

  // ——— Ère 2 : arrivée des rails et des rampes d'ascension.
  'egypt-1': [
    red('2', 245, 250, 'egypt'),
    { room: '3A', elements: [climb(330, 330, 'right')] },
    nook('1', 'sec-e1', { x: 210, y: 250 }, 'left', { w: 80, h: 100 }),
  ],
  'egypt-2': [
    red('3A', 177, 250, 'egypt'),
    { room: '1', elements: [climb(300, 380, 'right')] },
    { room: '3B', elements: [loop(150, 400, 'right', { style: 'rail', exitX: 330, exitY: 260 }), hint('Rail : il se prend en douceur', 'ramp')] },
    nook('4', 'sec-e2', { x: 150, y: 220 }, 'right', { w: 70, h: 95 }),
  ],
  'egypt-3': [
    red('2', 211, 250, 'egypt'),
    { room: '1', elements: [climb(240, 380, 'right')] },
    { room: '3B', elements: [spiral(240, 190, 60, 330, 'right', { style: 'rail' })] },
    nook('4', 'sec-e3a', { x: 130, y: 240 }, 'left', { w: 80, h: 110 }),
    nook('3A', 'sec-e3b', { x: 200, y: 260 }, 'left', { w: 80, h: 100 }),
  ],
  'egypt-4': [
    red('3A', 194, 286, 'egypt'),
    { room: '1', elements: [express(320, 300, 'right', 2, [330, 214])] },
    { room: '3B', elements: [loop(150, 390, 'left', { top: 90, exitY: 190, style: 'rail' })] },
    nook('4', 'sec-e4', { x: 150, y: 250 }, 'right', { w: 75, h: 110 }),
  ],
  'egypt-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 210 })] }],

  // ——— Ère 3 : deux rampes et un rail ; un secret demande de prendre la rampe.
  'medieval-1': [
    red('3B', 177, 250, 'medieval'),
    { room: '1', elements: [climb(330, 380, 'right')] },
    { room: '2', elements: [loop(130, 280, 'right', { style: 'rail', exitX: 300, exitY: 290 })] },
    { room: '3A', elements: [tee(300, 300, { down: [82, 300] }, { express: 'right', rooms: 1, land: [330, 286] }, { id: 'm1-r', lever: 'lv-m1' }), lever('lv-m1', 160, 286)] },
    nook('3A', 'sec-m1a', { x: 110, y: 250 }, 'left', { w: 80, h: 100, also: ['m1-r'] }),
    nook('4', 'sec-m1b', { x: 110, y: 220 }, 'left', { w: 80, h: 95 }),
  ],
  'medieval-2': [
    red('3B', 177, 250, 'medieval'),
    { room: '1', elements: [climb(335, 330, 'right')] },
    { room: '2', elements: [outside(110, 330, 'right', { style: 'rail', top: 80, backY: 250, backX: 300 })] },
    { room: '3A', elements: [spiral(190, 190, 60, 330, 'left', { id: 'm2-r' })] },
    nook('4', 'sec-m2b', { x: 300, y: 250 }, 'left', { w: 75, h: 90 }),
  ],
  'medieval-3': [
    red('4', 211, 250, 'medieval'),
    { room: '1', elements: [climb(240, 300, 'right')] },
    { room: '2', elements: [outside(330, 300, 'left', { style: 'rail', top: 60, backY: 280, backX: 90 })] },
    { room: '3A', elements: [tee(330, 330, { down: [90, 250] }, { express: 'right', rooms: 1, land: [330, 214] }, { id: 'm3-r', lever: 'lv-m3' }), lever('lv-m3', 177, 250)] },
    nook('3A', 'sec-m3a', { x: 300, y: 220 }, 'left', { w: 80, h: 100, also: ['m3-r'] }),
    nook('2', 'sec-m3b', { x: 150, y: 230 }, 'right', { w: 80, h: 100 }),
  ],
  'medieval-4': [
    red('2', 245, 250, 'medieval'),
    { room: '1', elements: [express(330, 330, 'right', 2, [330, 286])] },
    { room: '2', elements: [loop(130, 250, 'right', { style: 'rail', exitX: 300, exitY: 290 })] },
    { room: '3A', elements: [spiral(240, 180, 60, 300, 'right')] },
  ],
  'medieval-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 345, exitY: 205 })] }],

  // ——— Ère 4 : tables chargées, énigmes à rampes.
  'steam-1': [
    red('3B', 211, 250, 'steam'),
    { room: '1', elements: [spiral(105, 180, 55, 300, 'right')] },
    { room: '2', elements: [climb(110, 300, 'left')] },
    { room: '3A', elements: [tee(200, 260, { down: [90, 230] }, { express: 'right', rooms: 1, land: [330, 214] }, { id: 's1-r', lever: 'lv-s1', style: 'rail', top: 60 }), lever('lv-s1', 245, 250)] },
    nook('3A', 'sec-s1a', { x: 300, y: 240 }, 'left', { w: 80, h: 100, also: ['s1-r'] }),
    nook('4', 'sec-s1b', { x: 110, y: 300 }, 'left', { w: 75, h: 95 }),
  ],
  'steam-2': [
    red('2', 177, 250, 'steam'),
    { room: '3A', elements: [outside(250, 240, 'left', { id: 's2-a', top: 60, backY: 220, backX: 90 })] },
    { room: '3B', elements: [loop(330, 300, 'left', { style: 'rail', top: 180, exitX: 90, exitY: 300 })] },
    nook('3A', 'sec-s2a', { x: 180, y: 420 }, 'left', { w: 75, h: 90, also: ['s2-a'] }),
  ],
  'steam-3': [
    red('3B', 211, 250, 'steam'),
    { room: '1', elements: [express(110, 330, 'left', 2, [75, 250])] },
    { room: '2', elements: [spiral(140, 200, 60, 330, 'right', { style: 'rail' })] },
    { room: '3A', elements: [loop(110, 300, 'right', { id: 's3-a', exitY: 260 })] },
    nook('4', 'sec-s3', { x: 130, y: 330 }, 'left', { w: 70, h: 85 }),
  ],
  'steam-4': [
    red('3B', 211, 250, 'steam'),
    { room: '1', elements: [tee(250, 300, { down: [90, 300] }, { climb: 'right' }, { lever: 'lv-s4' }), lever('lv-s4', 160, 286)] },
    { room: '2', elements: [climb(140, 320, 'left')] },
    { room: '3A', elements: [spiral(160, 160, 50, 280, 'right', { style: 'rail' })] },
    nook('4', 'sec-s4', { x: 300, y: 280 }, 'left', { w: 75, h: 90 }),
  ],
  'steam-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 230 })] }],

  // ——— Ère 5 : le grand jeu.
  'future-1': [
    red('2', 211, 250, 'future'),
    { room: '1', elements: [spiral(100, 180, 50, 300, 'right')] },
    { room: '2', elements: [climb(140, 260, 'left')] },
    { room: '3A', elements: [tee(200, 360, { down: [90, 240] }, { express: 'right', rooms: 1, land: [330, 286] }, { id: 'f1-r', lever: 'lv-f1', style: 'rail', top: 160 }), lever('lv-f1', 245, 250)] },
    nook('3A', 'sec-f1a', { x: 290, y: 230 }, 'left', { w: 80, h: 100, also: ['f1-r'] }),
    nook('4', 'sec-f1b', { x: 320, y: 250 }, 'left', { w: 75, h: 90 }),
  ],
  'future-2': [
    red('4', 211, 250, 'future'),
    { room: '1', elements: [loop(250, 240, 'left', { top: 150, exitX: 120, exitY: 250 })] },
    { room: '2', elements: [loop(200, 290, 'left', { style: 'rail', top: 200, exitX: 120, exitY: 250 })] },
    { room: '3A', elements: [outside(130, 330, 'right', { id: 'f2-b', top: 70, backY: 300, backX: 318 })] },
    nook('1', 'sec-f2', { x: 60, y: 240 }, 'right', { w: 75, h: 90 }),
  ],
  'future-3': [
    red('3B', 211, 250, 'future'),
    { room: '1', elements: [express(330, 280, 'right', 2, [330, 286])] },
    { room: '2', elements: [climb(110, 300, 'left')] },
    { room: '3A', elements: [loop(200, 330, 'left', { id: 'f3-r', style: 'rail', exitY: 280 })] },
    nook('3A', 'sec-f3a', { x: 300, y: 250 }, 'left', { w: 75, h: 90, also: ['f3-r'] }),
    nook('4', 'sec-f3b', { x: 60, y: 260 }, 'right', { w: 75, h: 95 }),
  ],
  'future-4': [
    red('4', 177, 250, 'future'),
    red('3B', 177, 250, 'future'),
    { room: '1', elements: [tee(130, 360, { down: [330, 330] }, { express: 'left', rooms: 2, land: [75, 250] }, { id: 'f4-a', lever: 'lv-f4' }), lever('lv-f4', 228, 286)] },
    { room: '2', elements: [outside(200, 250, 'left', { id: 'f4-r', style: 'rail', top: 60, backY: 300, backX: 80 })] },
    { room: '3A', elements: [spiral(170, 190, 60, 330, 'left', { style: 'rail' })] },
    nook('2', 'sec-f4a', { x: 260, y: 220 }, 'left', { w: 80, h: 100, also: ['f4-r'] }),
    nook('1', 'sec-f4b', { x: 130, y: 200 }, 'right', { w: 75, h: 95, also: ['f4-a'] }),
  ],
  'future-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 230 })] }],
};

/** Ajoute le relief d'un niveau (rampes, rails, secrets) à sa définition. */
export function withFeatures(load: () => LevelDef): () => LevelDef {
  return () => {
    const def = load();
    for (const f of FEATURES[def.id] ?? []) {
      const sec = def.sections.find((s) => s.rooms.some((r) => r.id === f.room));
      const room = sec?.rooms.find((r) => r.id === f.room);
      if (!sec || !room) throw new Error(`${def.id} : salle ${f.room} introuvable`);
      for (const e of f.elements.map((x) => structuredClone(x))) {
        if (e.type === 'ramp' && e.requires === EXIT) {
          if (room.exit?.requires) e.requires = room.exit.requires;
          else delete e.requires;
        }
        room.elements.push(e);
      }
      if (f.puzzles) (sec.puzzles ??= []).push(...f.puzzles.map((p) => structuredClone(p)));
    }
    // Une salle à pièce rouge n'a pas d'autres pièces : seule la pluie y en sème.
    for (const sec of def.sections)
      for (const room of sec.rooms)
        if (room.elements.some((e) => e.type === 'redCoin')) room.elements = room.elements.filter((e) => e.type !== 'coins');
    return def;
  };
}
