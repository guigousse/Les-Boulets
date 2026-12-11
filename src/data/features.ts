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

/**
 * Ennemi d'ère (momie, automate, drone…) : il patrouille sur ±dx. Ses points de
 * vie grandissent d'une ère à l'autre.
 */
function foe(room: string, id: string, x: number, y: number, dx: number, hp: number): Feature {
  return { room, elements: [{ type: 'guard', id, x, y, dx, period: 4 + dx / 40, hp }] };
}

const hint = (text: string, icon: 'ramp' | 'secret', y = 450): ElementDef => ({ type: 'hint', x: 200, y, text, icon });

/**
 * Relief ajouté aux niveaux. Pour ne pas surcharger les tables : au plus une
 * rampe (ou un rail) et une pièce rouge par niveau, jamais dans la même salle.
 * Les secrets sont retirés pour l'instant (`nook` reste disponible).
 */
export const FEATURES: Record<string, Feature[]> = {
  // ——— Ère 1 : deux niveaux plats, puis la première rampe et la pièce rouge.
  'aztec-3': [{ room: '3B', elements: [loop(290, 320, 'left', { exitY: 330 }), hint('Rampe : frappe franc !', 'ramp')] }],
  'aztec-4': [red('4', 245, 250, 'aztec'), { room: '1', elements: [outside(330, 290, 'left', { top: 64, backY: 300, backX: 86 })] }],

  // ——— Ère 2 : rails et rampes d'ascension.
  'egypt-1': [foe('1', 'foe-momie-1', 200, 200, 50, 2), red('2', 245, 250, 'egypt'), { room: '3A', elements: [climb(330, 330, 'right')] }],
  'egypt-2': [foe('3B', 'foe-momie-2', 120, 250, 50, 2), red('3A', 177, 250, 'egypt'), { room: '1', elements: [climb(300, 380, 'right')] }],
  'egypt-3': [foe('3A', 'foe-momie-3', 160, 250, 90, 3), red('2', 211, 250, 'egypt'), { room: '3B', elements: [spiral(240, 190, 60, 330, 'right', { style: 'rail' })] }],
  'egypt-4': [foe('3B', 'foe-momie-4', 130, 150, 50, 4), red('3A', 194, 286, 'egypt'), { room: '1', elements: [express(320, 300, 'right', 2, [330, 214])] }],
  'egypt-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 210 })] }],

  // ——— Ère 3 : l'aiguillage à levier.
  'medieval-1': [
    red('3B', 177, 250, 'medieval'),
    { room: '3A', elements: [tee(300, 300, { down: [82, 300] }, { express: 'right', rooms: 1, land: [330, 286] }, { id: 'm1-r', lever: 'lv-m1' }), lever('lv-m1', 160, 286)] },
  ],
  'medieval-2': [red('3B', 177, 250, 'medieval'), { room: '2', elements: [outside(110, 330, 'right', { style: 'rail', top: 80, backY: 250, backX: 300 })] }],
  'medieval-3': [
    red('4', 211, 250, 'medieval'),
    { room: '3A', elements: [tee(330, 330, { down: [90, 250] }, { express: 'right', rooms: 1, land: [330, 214] }, { id: 'm3-r', lever: 'lv-m3' }), lever('lv-m3', 177, 250)] },
  ],
  'medieval-4': [red('2', 245, 250, 'medieval'), { room: '1', elements: [express(330, 330, 'right', 2, [330, 286])] }],
  'medieval-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 345, exitY: 205 })] }],

  // ——— Ère 4.
  'steam-1': [foe('2', 'foe-automate-1a', 120, 230, 50, 10), foe('4', 'foe-automate-1b', 200, 250, 80, 10), red('3B', 211, 250, 'steam'), { room: '1', elements: [spiral(105, 180, 55, 300, 'right')] }],
  'steam-2': [foe('3A', 'foe-automate-2a', 190, 180, 120, 11), foe('4', 'foe-automate-2b', 190, 260, 60, 11), red('2', 177, 250, 'steam'), { room: '3B', elements: [loop(330, 300, 'left', { style: 'rail', top: 180, exitX: 90, exitY: 300 })] }],
  'steam-3': [foe('2', 'foe-automate-3a', 240, 180, 90, 12), foe('3A', 'foe-automate-3b', 200, 360, 110, 12), red('3B', 211, 250, 'steam'), { room: '1', elements: [express(110, 330, 'left', 2, [75, 250])] }],
  'steam-4': [
    foe('2', 'foe-automate-4a', 160, 330, 90, 13),
    foe('3A', 'foe-automate-4b', 240, 220, 90, 13),
    red('3B', 211, 250, 'steam'),
    { room: '1', elements: [tee(250, 300, { down: [90, 300] }, { climb: 'right' }, { lever: 'lv-s4' }), lever('lv-s4', 160, 286)] },
  ],
  'steam-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 230 })] }],

  // ——— Ère 5.
  'future-1': [
    foe('3B', 'foe-drone-1', 130, 150, 60, 15),
    red('2', 211, 250, 'future'),
    { room: '3A', elements: [tee(200, 360, { down: [90, 240] }, { express: 'right', rooms: 1, land: [330, 286] }, { id: 'f1-r', lever: 'lv-f1', style: 'rail', top: 160 }), lever('lv-f1', 245, 250)] },
  ],
  'future-2': [foe('2', 'foe-drone-2a', 190, 250, 100, 16), foe('3B', 'foe-drone-2b', 270, 150, 60, 16), red('4', 211, 250, 'future'), { room: '3A', elements: [outside(130, 330, 'right', { id: 'f2-b', top: 70, backY: 300, backX: 318 })] }],
  'future-3': [foe('2', 'foe-drone-3a', 150, 310, 80, 17), foe('4', 'foe-drone-3b', 170, 370, 100, 17), red('3B', 211, 250, 'future'), { room: '1', elements: [express(330, 280, 'right', 2, [330, 286])] }],
  'future-4': [foe('3A', 'foe-drone-4', 150, 250, 80, 18), red('4', 177, 250, 'future'), { room: '2', elements: [outside(200, 250, 'left', { id: 'f4-r', style: 'rail', top: 60, backY: 300, backX: 80 })] }],
  'future-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 230 })] }],
};

/** Objets au plus par salle (hors murs, plaques, portail, cages, portes et pièces). */
export const MAX_ITEMS = 8;
const FIXTURES = new Set(['wall', 'hint', 'portal', 'cage', 'door', 'coins']);
/** Ce qu'on retire d'abord d'une salle trop chargée (rien dont une énigme dépend). */
const TRINKETS = ['totem', 'jar', 'jammer'];

export function itemCount(elements: ElementDef[]): number {
  return elements.filter((e) => !FIXTURES.has(e.type)).length;
}

function declutter(elements: ElementDef[]): void {
  for (const kind of TRINKETS) {
    while (itemCount(elements) > MAX_ITEMS) {
      const i = elements.findIndex((e) => e.type === kind);
      if (i < 0) break;
      elements.splice(i, 1);
    }
  }
}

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
    // Pas de table surchargée : au-delà de MAX_ITEMS objets, les bibelots partent.
    for (const sec of def.sections) for (const room of sec.rooms) declutter(room.elements);
    return def;
  };
}
