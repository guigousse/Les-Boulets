/**
 * Poignées de l'éditeur : les points qu'on attrape au doigt pour déplacer un
 * élément, l'un de ses sommets, sa taille ou son orientation. Tout est en
 * coordonnées locales de salle (400 × 700).
 */
import type { ElementDef } from '../data/types';
import { CEILING_PIPE_Y, WALL_PIPE_X } from '../game/entities';
import { ROOM_W } from '../data/geometry';
import { blockDistance, blockH } from '../game/blocks';

export type HandleKind = 'move' | 'point' | 'alt' | 'size' | 'p1' | 'p2' | 'trigger' | 'y2' | 'dx' | 'angle' | 'a' | 'bsize' | 'rot' | 'mv';

export interface Handle {
  kind: HandleKind;
  /** Index du sommet (`point`, `alt`). */
  i?: number;
  x: number;
  y: number;
}

type Rec = Record<string, unknown>;
const num = (v: unknown): v is number => typeof v === 'number';

const rad = (d: number) => (d * Math.PI) / 180;
const ANGLE_LEN = 44;

/** Clé d'orientation d'un élément (degrés), s'il en a une. */
function angleKey(el: Rec): string | null {
  if (el.type === 'vortex' || el.type === 'pipe') return 'out';
  if (num(el.angle)) return 'angle';
  return null;
}

function pairs(p: number[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i + 1 < p.length; i += 2) out.push({ x: p[i]!, y: p[i + 1]! });
  return out;
}

function centroid(p: number[]): { x: number; y: number } {
  const pts = pairs(p);
  const x = pts.reduce((s, q) => s + q.x, 0) / Math.max(1, pts.length);
  const y = pts.reduce((s, q) => s + q.y, 0) / Math.max(1, pts.length);
  return { x, y };
}

/** Position du tuyau mural (bouche) dans la salle. */
export function wallPipePos(el: Extract<ElementDef, { type: 'wallPipe' }>): { x: number; y: number } {
  if (el.side === 'top') return { x: el.x ?? 200, y: CEILING_PIPE_Y };
  if (el.side === 'free') return { x: el.x ?? 200, y: el.y ?? 300 };
  return { x: el.side === 'left' ? WALL_PIPE_X : ROOM_W - WALL_PIPE_X, y: el.y ?? 300 };
}

export function handlesFor(def: ElementDef): Handle[] {
  const hs = baseHandles(def);
  // Va-et-vient : une poignée violette au bout du trajet.
  const m = def.move;
  const c = hs[0];
  if (c && m && (m.dx || m.dy)) hs.push({ kind: 'mv', x: c.x + (m.dx ?? 0), y: c.y + (m.dy ?? 0) });
  return hs;
}

function baseHandles(def: ElementDef): Handle[] {
  const el = def as unknown as Rec;
  const hs: Handle[] = [];
  switch (def.type) {
    case 'wall':
    case 'hazard':
    case 'coins': {
      const p = def.type === 'coins' ? def.path : def.points;
      const c = centroid(p);
      hs.push({ kind: 'move', x: c.x, y: c.y });
      pairs(p).forEach((q, i) => hs.push({ kind: 'point', i, ...q }));
      return hs;
    }
    case 'wallPipe': {
      const p = wallPipePos(def);
      const out: Handle[] = [{ kind: 'move', ...p }];
      if (def.side === 'free') {
        const a = rad(def.angle ?? 0);
        out.push({ kind: 'angle', x: p.x + Math.cos(a) * ANGLE_LEN, y: p.y + Math.sin(a) * ANGLE_LEN });
      }
      return out;
    }
    case 'sideGate':
      return [{ kind: 'move', x: def.side === 'left' ? 20 : 380, y: def.y }];
    case 'train':
      return [
        { kind: 'move', x: 200, y: def.y },
        { kind: 'y2', x: 200, y: def.y2 },
      ];
    case 'block':
    case 'phaseBlock': {
      // Centre, coin (taille) et poignée de rotation au-dessus.
      const a = rad(def.angle ?? 0);
      const hw = def.w / 2;
      const hh = blockH(def) / 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const out: Handle[] = [
        { kind: 'move', x: def.x, y: def.y },
        { kind: 'bsize', x: def.x + hw * c - hh * sn, y: def.y + hw * sn + hh * c },
      ];
      if (def.shape !== 'circle') out.push({ kind: 'rot', x: def.x + (hh + 22) * sn, y: def.y - (hh + 22) * c });
      return out;
    }
    default:
      break;
  }
  if (num(el.x1) && num(el.y1) && num(el.x2) && num(el.y2)) {
    hs.push({ kind: 'move', x: (el.x1 + el.x2) / 2, y: (el.y1 + el.y2) / 2 });
    hs.push({ kind: 'p1', x: el.x1, y: el.y1 }, { kind: 'p2', x: el.x2, y: el.y2 });
    return hs;
  }
  if (!num(el.x) || !num(el.y)) return hs;
  if (num(el.w) && num(el.h)) {
    hs.push({ kind: 'move', x: el.x + el.w / 2, y: el.y + el.h / 2 });
    hs.push({ kind: 'size', x: el.x + el.w, y: el.y + el.h });
    return hs;
  }
  hs.push({ kind: 'move', x: el.x, y: el.y });
  if (num(el.dx) && el.dx !== 0) hs.push({ kind: 'dx', x: el.x + el.dx, y: el.y });
  const ak = angleKey(el);
  if (ak && num(el[ak])) {
    const a = rad(el[ak]);
    hs.push({ kind: 'angle', x: el.x + Math.cos(a) * ANGLE_LEN, y: el.y + Math.sin(a) * ANGLE_LEN });
  }
  if (def.type === 'diverter') {
    hs.push({ kind: 'a', x: def.x + Math.cos(rad(def.a)) * def.len, y: def.y + Math.sin(rad(def.a)) * def.len });
  }
  if (def.type === 'shieldBearer') hs.push({ kind: 'trigger', ...def.trigger });
  if (def.type === 'ramp') {
    pairs(def.path).forEach((q, i) => hs.push({ kind: 'point', i, ...q }));
    if (def.alt) pairs(def.alt.path).forEach((q, i) => hs.push({ kind: 'alt', i, ...q }));
  }
  return hs;
}

const shift = (p: number[], dx: number, dy: number) => p.map((v, i) => (i % 2 ? v + dy : v + dx));
const r1 = (v: number) => Math.round(v);

/**
 * Applique le glisser d'une poignée : `orig` est l'élément au début du geste,
 * (x, y) la position (déjà aimantée) du doigt. Renvoie l'élément modifié.
 */
export function dragHandle(orig: ElementDef, h: Handle, x: number, y: number): ElementDef {
  const el = structuredClone(orig) as unknown as Rec;
  const dx = r1(x - h.x);
  const dy = r1(y - h.y);
  switch (h.kind) {
    case 'move':
      moveBy(el, orig, dx, dy, x, y);
      break;
    case 'point':
    case 'alt': {
      const p = (h.kind === 'alt' ? (el.alt as Rec).path : (el.points ?? el.path)) as number[];
      p[h.i! * 2] = r1(x);
      p[h.i! * 2 + 1] = r1(y);
      break;
    }
    case 'size':
      el.w = Math.max(10, r1(x - (el.x as number)));
      el.h = Math.max(10, r1(y - (el.y as number)));
      break;
    case 'p1':
      el.x1 = r1(x);
      el.y1 = r1(y);
      break;
    case 'p2':
      el.x2 = r1(x);
      el.y2 = r1(y);
      break;
    case 'trigger':
      el.trigger = { x: r1(x), y: r1(y) };
      break;
    case 'y2':
      el.y2 = r1(y);
      break;
    case 'dx':
      el.dx = r1(x - (el.x as number)) || 1;
      break;
    case 'angle': {
      const k = angleKey(el)!;
      el[k] = Math.round((Math.atan2(y - (el.y as number), x - (el.x as number)) * 180) / Math.PI / 5) * 5;
      break;
    }
    case 'mv': {
      const c = baseHandles(orig)[0]!;
      el.move = { ...(el.move as Rec), dx: r1(x - c.x), dy: r1(y - c.y) };
      break;
    }
    case 'bsize': {
      // Coin du bloc, ramené dans son repère (il peut être tourné).
      const a = rad((el.angle as number) ?? 0);
      const dx2 = x - (el.x as number);
      const dy2 = y - (el.y as number);
      const lx = dx2 * Math.cos(a) + dy2 * Math.sin(a);
      const ly = -dx2 * Math.sin(a) + dy2 * Math.cos(a);
      if (el.shape === 'square' || el.shape === 'circle') {
        el.w = Math.max(10, r1(Math.max(Math.abs(lx), Math.abs(ly)) * 2));
      } else {
        el.w = Math.max(10, r1(Math.abs(lx) * 2));
        el.h = Math.max(10, r1(Math.abs(ly) * 2));
      }
      break;
    }
    case 'rot': {
      const deg = (Math.atan2(y - (el.y as number), x - (el.x as number)) * 180) / Math.PI + 90;
      el.angle = ((Math.round(deg / 5) * 5) % 360 + 360) % 360;
      break;
    }
    case 'a': {
      el.a = Math.round((Math.atan2(y - (el.y as number), x - (el.x as number)) * 180) / Math.PI / 5) * 5;
      el.len = Math.max(20, r1(Math.hypot(x - (el.x as number), y - (el.y as number))));
      break;
    }
  }
  return el as unknown as ElementDef;
}

function moveBy(el: Rec, orig: ElementDef, dx: number, dy: number, x: number, y: number): void {
  switch (orig.type) {
    case 'wall':
    case 'hazard':
      el.points = shift(orig.points, dx, dy);
      return;
    case 'coins':
      el.path = shift(orig.path, dx, dy);
      return;
    case 'wallPipe': {
      // Près du plafond (entre les coins arrondis) : tuyau au plafond ; près
      // d'un mur : il y colle ; ailleurs, il est posé sur le terrain.
      const was = orig.side;
      if (y < 60 && x > 70 && x < 330) {
        el.side = 'top';
        el.x = r1(x);
        delete el.y;
        delete el.angle;
      } else if (x < 55 || x > ROOM_W - 55) {
        el.side = x < 200 ? 'left' : 'right';
        el.y = r1(Math.max(60, Math.min(560, y)));
        delete el.x;
        delete el.angle;
      } else {
        el.side = 'free';
        el.x = r1(x);
        el.y = r1(Math.max(40, Math.min(580, y)));
        if (was !== 'free') el.angle = was === 'right' ? 180 : was === 'top' ? 90 : 0;
      }
      return;
    }
    case 'sideGate':
      el.side = x < 200 ? 'left' : 'right';
      el.y = r1(y);
      return;
    case 'train': {
      const gap = orig.y2 - orig.y;
      el.y = r1(y);
      el.y2 = r1(y) + gap;
      return;
    }
    default:
      break;
  }
  const o = orig as unknown as Rec;
  if (num(o.x1)) {
    el.x1 = (o.x1 as number) + dx;
    el.y1 = (o.y1 as number) + dy;
    el.x2 = (o.x2 as number) + dx;
    el.y2 = (o.y2 as number) + dy;
    return;
  }
  if (num(o.x) && num(o.y)) {
    el.x = (o.x as number) + dx;
    el.y = (o.y as number) + dy;
  }
  if (orig.type === 'shieldBearer') el.trigger = { x: orig.trigger.x + dx, y: orig.trigger.y + dy };
  if (orig.type === 'ramp') {
    el.path = shift(orig.path, dx, dy);
    if (orig.alt) (el.alt as Rec).path = shift(orig.alt.path, dx, dy);
  }
}

/** Distance du point (px, py) au segment [a, b]. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const l = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l));
  return Math.hypot(px - ax - vx * t, py - ay - vy * t);
}

/** Distance du doigt au corps de l'élément (pour le sélectionner). */
export function bodyDistance(def: ElementDef, x: number, y: number): number {
  const el = def as unknown as Rec;
  if (def.type === 'wall' || def.type === 'hazard' || def.type === 'coins') {
    const p = pairs(def.type === 'coins' ? def.path : def.points);
    let d = Infinity;
    for (let i = 0; i + 1 < p.length; i++) d = Math.min(d, segDist(x, y, p[i]!.x, p[i]!.y, p[i + 1]!.x, p[i + 1]!.y));
    if (p.length === 1) d = Math.hypot(x - p[0]!.x, y - p[0]!.y);
    return d;
  }
  if (def.type === 'train') return Math.min(Math.abs(y - def.y), Math.abs(y - def.y2));
  if (def.type === 'block' || def.type === 'phaseBlock') return Math.max(0, blockDistance(def, x, y));
  if (def.type === 'gear') return Math.max(0, Math.hypot(x - def.x, y - def.y) - (def.r ?? 70));
  if (num(el.x1)) return segDist(x, y, el.x1 as number, el.y1 as number, el.x2 as number, el.y2 as number);
  if (num(el.w) && num(el.h) && num(el.x) && num(el.y)) {
    const ex = Math.max((el.x as number) - x, 0, x - (el.x as number) - (el.w as number));
    const ey = Math.max((el.y as number) - y, 0, y - (el.y as number) - (el.h as number));
    return Math.hypot(ex, ey);
  }
  const m = handlesFor(def)[0];
  if (!m) return Infinity;
  const r = num(el.r) ? (el.r as number) : 16;
  return Math.max(0, Math.hypot(x - m.x, y - m.y) - r);
}
