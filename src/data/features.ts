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
    { room: '1', elements: [loop(330, 290, 'left', { exitX: 232, exitY: 110, top: 64 })] },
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
    { room: '3B', elements: [loop(300, 320, 'left', { top: 140, exitY: 300, style: 'rail' })] },
    nook('4', 'sec-e3a', { x: 130, y: 240 }, 'left', { w: 80, h: 110 }),
    nook('3A', 'sec-e3b', { x: 200, y: 260 }, 'left', { w: 80, h: 100 }),
  ],
  'egypt-4': [
    red('3A', 194, 286, 'egypt'),
    { room: '1', elements: [climb(320, 300, 'right')] },
    { room: '3B', elements: [loop(150, 390, 'left', { top: 90, exitY: 190, style: 'rail' })] },
    nook('4', 'sec-e4', { x: 150, y: 250 }, 'right', { w: 75, h: 110 }),
  ],
  'egypt-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 210 })] }],

  // ——— Ère 3 : deux rampes et un rail ; un secret demande de prendre la rampe.
  'medieval-1': [
    red('1', 211, 250, 'medieval'),
    { room: '1', elements: [climb(330, 380, 'right')] },
    { room: '2', elements: [loop(130, 280, 'right', { style: 'rail', exitX: 330, exitY: 250 })] },
    { room: '3A', elements: [loop(300, 300, 'left', { id: 'm1-r', exitY: 300 })] },
    nook('3A', 'sec-m1a', { x: 110, y: 250 }, 'left', { w: 80, h: 100, also: ['m1-r'] }),
    nook('4', 'sec-m1b', { x: 110, y: 220 }, 'left', { w: 80, h: 95 }),
  ],
  'medieval-2': [
    red('3B', 177, 250, 'medieval'),
    { room: '1', elements: [climb(335, 330, 'right')] },
    { room: '2', elements: [loop(110, 330, 'right', { style: 'rail', exitX: 270, exitY: 260 })] },
    { room: '3A', elements: [loop(250, 330, 'left', { id: 'm2-r', exitY: 300 })] },
    nook('4', 'sec-m2b', { x: 300, y: 250 }, 'left', { w: 75, h: 90 }),
  ],
  'medieval-3': [
    red('4', 211, 250, 'medieval'),
    { room: '1', elements: [climb(240, 300, 'right')] },
    { room: '2', elements: [loop(330, 300, 'left', { style: 'rail', top: 60, exitX: 120, exitY: 250 })] },
    { room: '3A', elements: [loop(330, 330, 'left', { id: 'm3-r', exitX: 90, exitY: 250 })] },
    nook('3A', 'sec-m3a', { x: 300, y: 220 }, 'left', { w: 80, h: 100, also: ['m3-r'] }),
    nook('2', 'sec-m3b', { x: 150, y: 230 }, 'right', { w: 80, h: 100 }),
  ],
  'medieval-4': [
    red('2', 245, 250, 'medieval'),
    { room: '1', elements: [climb(330, 330, 'right')] },
    { room: '2', elements: [loop(130, 250, 'right', { style: 'rail', exitX: 300, exitY: 290 })] },
    { room: '3A', elements: [loop(300, 300, 'left', { exitY: 280 })] },
  ],
  'medieval-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 230 })] }],

  // ——— Ère 4 : tables chargées, énigmes à rampes.
  'steam-1': [
    red('4', 177, 250, 'steam'),
    { room: '1', elements: [loop(150, 300, 'right', { exitX: 330, exitY: 230 })] },
    { room: '2', elements: [climb(110, 300, 'left')] },
    { room: '3A', elements: [loop(200, 260, 'left', { id: 's1-r', style: 'rail', top: 60, exitX: 90, exitY: 230 })] },
    nook('3A', 'sec-s1a', { x: 300, y: 240 }, 'left', { w: 80, h: 100, also: ['s1-r'] }),
    nook('4', 'sec-s1b', { x: 110, y: 300 }, 'left', { w: 75, h: 95 }),
  ],
  'steam-2': [
    red('2', 177, 250, 'steam'),
    { room: '3A', elements: [loop(250, 240, 'left', { id: 's2-a', exitX: 90, exitY: 200 })] },
    { room: '3B', elements: [loop(330, 300, 'left', { style: 'rail', top: 180, exitX: 90, exitY: 300 })] },
    nook('3A', 'sec-s2a', { x: 180, y: 420 }, 'left', { w: 75, h: 90, also: ['s2-a'] }),
  ],
  'steam-3': [
    red('3B', 211, 250, 'steam'),
    { room: '1', elements: [climb(110, 330, 'left')] },
    { room: '2', elements: [loop(200, 330, 'right', { style: 'rail', top: 200, exitX: 330, exitY: 260 })] },
    { room: '3A', elements: [loop(110, 300, 'right', { id: 's3-a', exitY: 260 })] },
    nook('4', 'sec-s3', { x: 130, y: 330 }, 'left', { w: 70, h: 85 }),
  ],
  'steam-4': [
    red('3B', 211, 250, 'steam'),
    { room: '1', elements: [climb(250, 300, 'right')] },
    { room: '2', elements: [climb(140, 320, 'left')] },
    { room: '3A', elements: [loop(200, 280, 'left', { style: 'rail', exitX: 110, exitY: 300 })] },
    nook('4', 'sec-s4', { x: 300, y: 280 }, 'left', { w: 75, h: 90 }),
  ],
  'steam-5': [{ room: 'B', elements: [loop(64, 380, 'right', { style: 'rail', top: 44, exitX: 338, exitY: 230 })] }],

  // ——— Ère 5 : le grand jeu.
  'future-1': [
    red('2', 211, 250, 'future'),
    { room: '1', elements: [loop(130, 300, 'right', { exitX: 300, exitY: 220 })] },
    { room: '2', elements: [climb(140, 260, 'left')] },
    { room: '3A', elements: [loop(200, 360, 'left', { id: 'f1-r', style: 'rail', top: 160, exitX: 90, exitY: 240 })] },
    nook('3A', 'sec-f1a', { x: 290, y: 230 }, 'left', { w: 80, h: 100, also: ['f1-r'] }),
    nook('4', 'sec-f1b', { x: 320, y: 250 }, 'left', { w: 75, h: 90 }),
  ],
  'future-2': [
    red('4', 211, 250, 'future'),
    { room: '1', elements: [loop(250, 240, 'left', { top: 150, exitX: 82, exitY: 250 })] },
    { room: '2', elements: [loop(200, 290, 'left', { style: 'rail', top: 200, exitX: 120, exitY: 250 })] },
    { room: '3A', elements: [loop(130, 330, 'right', { id: 'f2-b', exitX: 318, exitY: 300 })] },
    nook('1', 'sec-f2', { x: 60, y: 240 }, 'right', { w: 75, h: 90 }),
  ],
  'future-3': [
    red('3B', 211, 250, 'future'),
    { room: '1', elements: [climb(330, 280, 'right')] },
    { room: '2', elements: [climb(110, 300, 'left')] },
    { room: '3A', elements: [loop(200, 330, 'left', { id: 'f3-r', style: 'rail', exitY: 280 })] },
    nook('3A', 'sec-f3a', { x: 300, y: 250 }, 'left', { w: 75, h: 90, also: ['f3-r'] }),
    nook('4', 'sec-f3b', { x: 60, y: 260 }, 'right', { w: 75, h: 95 }),
  ],
  'future-4': [
    red('4', 177, 250, 'future'),
    red('3B', 177, 250, 'future'),
    { room: '1', elements: [loop(130, 360, 'right', { id: 'f4-a', exitX: 330, exitY: 330 })] },
    { room: '2', elements: [loop(200, 250, 'left', { id: 'f4-r', style: 'rail', exitX: 80, exitY: 200 })] },
    { room: '3A', elements: [loop(110, 330, 'right', { style: 'rail', top: 200, exitY: 240 })] },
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
      room.elements.push(...f.elements.map((e) => structuredClone(e)));
      if (f.puzzles) (sec.puzzles ??= []).push(...f.puzzles.map((p) => structuredClone(p)));
    }
    return def;
  };
}
