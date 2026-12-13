/**
 * Physique de pinball : une bille, des segments (murs, portes, lance-pierres),
 * des cercles (bumpers, cibles, ennemis), des capteurs et des flippers.
 *
 * Anti-tunneling : chaque pas fixe est découpé en sous-pas pour que ni la bille
 * ni la pointe d'un flipper ne parcourent plus d'un tiers du rayon de la bille
 * par sous-pas. Aucune dépendance au rendu ou au jeu : les collisions sont
 * rapportées sous forme de `Contact`, que la couche de jeu interprète.
 */
import { approach, clamp, closestOnSegment, lerp } from './vec';

export const GRAVITY = 1250;
export const MAX_SPEED = 2500;
/** Sous cette vitesse d'impact (px/s), la bille ne rebondit plus sur un flipper : elle roule. */
export const FLIPPER_ROLL = 160;
export const BALL_RADIUS = 13;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Rotation visuelle (radians), pour la fourrure. */
  spin: number;
  /** Bille gelée (apparition, téléportation) : ni gravité ni collisions. */
  frozen: boolean;
}

interface ColliderBase {
  active: boolean;
  /** Restitution (0 = mou, 1 = élastique). */
  restitution: number;
  /** Vitesse de rebond imposée le long de la normale (bumpers, kickers). */
  kick: number;
  /** Impact minimal pour déclencher le `kick`. */
  kickThreshold: number;
  /** Ne réagit que si la bille arrive par ce côté (porte à sens unique). */
  oneWayNormal: { x: number; y: number } | null;
  /** Capteur : détecte la bille sans la repousser. */
  sensor: boolean;
  /** Donnée opaque pour la couche de jeu (entité propriétaire). */
  owner: unknown;
}

export interface SegmentCollider extends ColliderBase {
  kind: 'segment';
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Épaisseur (demi-largeur) du segment. */
  thickness: number;
}

export interface CircleCollider extends ColliderBase {
  kind: 'circle';
  x: number;
  y: number;
  r: number;
  /** Vitesse du cercle (ennemis mobiles) pour une réponse relative. */
  vx: number;
  vy: number;
}

export type Collider = SegmentCollider | CircleCollider;

export interface Contact {
  collider: Collider;
  /** Vitesse d'impact le long de la normale (≥ 0). */
  impact: number;
  nx: number;
  ny: number;
}

export interface Flipper {
  px: number;
  py: number;
  length: number;
  r0: number;
  r1: number;
  restAngle: number;
  activeAngle: number;
  angle: number;
  angVel: number;
  pressed: boolean;
  /** Vitesse angulaire maximale (rad/s). */
  speed: number;
  side: 'left' | 'right';
  owner: unknown;
}

const defaults = (): ColliderBase => ({
  active: true,
  restitution: 0.45,
  kick: 0,
  kickThreshold: 0,
  oneWayNormal: null,
  sensor: false,
  owner: null,
});

export function segment(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  opts: Partial<Omit<SegmentCollider, 'kind' | 'ax' | 'ay' | 'bx' | 'by'>> = {},
): SegmentCollider {
  return { ...defaults(), thickness: 3, ...opts, kind: 'segment', ax, ay, bx, by };
}

export function circle(
  x: number,
  y: number,
  r: number,
  opts: Partial<Omit<CircleCollider, 'kind' | 'x' | 'y' | 'r'>> = {},
): CircleCollider {
  return { ...defaults(), vx: 0, vy: 0, ...opts, kind: 'circle', x, y, r };
}

export function makeFlipper(
  side: 'left' | 'right',
  px: number,
  py: number,
  owner: unknown = null,
  tune: { length?: number; rest?: number } = {},
): Flipper {
  const rest = tune.rest ?? 0.5;
  const active = -0.45;
  const restAngle = side === 'left' ? rest : Math.PI - rest;
  const activeAngle = side === 'left' ? active : Math.PI - active;
  return {
    px,
    py,
    length: tune.length ?? 64,
    r0: 12,
    r1: 6.5,
    restAngle,
    activeAngle,
    angle: restAngle,
    angVel: 0,
    pressed: false,
    speed: 26,
    side,
    owner,
  };
}

export function flipperTip(f: Flipper): { x: number; y: number } {
  return { x: f.px + Math.cos(f.angle) * f.length, y: f.py + Math.sin(f.angle) * f.length };
}

export class PhysicsWorld {
  readonly ball: Ball = { x: 0, y: 0, vx: 0, vy: 0, r: BALL_RADIUS, spin: 0, frozen: true };
  /**
   * Boulets alliés (multiball) : ils rebondissent sur tout ce qui est solide et
   * sur les flippers, mais ignorent les capteurs (rampes, tourbillons, tubes…).
   */
  extras: Ball[] = [];
  /** Balle en cours de résolution. */
  private cur: Ball = this.ball;
  private extraContacts: { ball: Ball; contact: Contact }[] = [];
  colliders: Collider[] = [];
  flippers: Flipper[] = [];
  gravity = GRAVITY;
  /** Accélération supplémentaire appliquée ce pas (courants ascendants…). */
  extraAx = 0;
  extraAy = 0;
  private contacts = new Map<Collider, Contact>();
  private flipperContacts = new Set<Flipper>();

  /** Avance la simulation de `dt` secondes ; renvoie les contacts (un par collider). */
  step(dt: number): { contacts: Contact[]; flippers: Flipper[]; extra: { ball: Ball; contact: Contact }[] } {
    this.contacts.clear();
    this.flipperContacts.clear();
    this.extraContacts = [];
    const b = this.ball;
    let speed = Math.hypot(b.vx, b.vy);
    for (const e of this.extras) speed = Math.max(speed, Math.hypot(e.vx, e.vy));
    let maxTip = 0;
    for (const f of this.flippers) maxTip = Math.max(maxTip, f.speed * (f.length + f.r1));
    const maxTravel = b.r * 0.33;
    const n = clamp(Math.ceil(((speed + maxTip) * dt) / maxTravel), 1, 40);
    const h = dt / n;
    for (let i = 0; i < n; i++) this.substep(h);
    this.extraAx = 0;
    this.extraAy = 0;
    return { contacts: [...this.contacts.values()], flippers: [...this.flipperContacts], extra: this.extraContacts };
  }

  private substep(h: number): void {
    for (const f of this.flippers) {
      const target = f.pressed ? f.activeAngle : f.restAngle;
      const prev = f.angle;
      f.angle = approach(f.angle, target, f.speed * h);
      f.angVel = (f.angle - prev) / h;
    }
    this.moveBall(this.ball, h);
    for (const e of this.extras) this.moveBall(e, h);
    this.cur = this.ball;
    if (this.extras.length) this.collideBalls();
  }

  private moveBall(b: Ball, h: number): void {
    if (b.frozen) return;
    this.cur = b;
    const main = b === this.ball;
    b.vy += (this.gravity + (main ? this.extraAy : 0)) * h;
    if (main) b.vx += this.extraAx * h;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > MAX_SPEED) {
      b.vx *= MAX_SPEED / sp;
      b.vy *= MAX_SPEED / sp;
    }
    b.x += b.vx * h;
    b.y += b.vy * h;
    b.spin += (b.vx / b.r) * h;

    for (const c of this.colliders) {
      if (!c.active) continue;
      if (b !== this.ball && c.sensor) continue;
      if (c.kind === 'segment') this.collideSegment(c);
      else this.collideCircle(c);
    }
    for (const f of this.flippers) this.collideFlipper(f);
  }

  /** Chocs élastiques entre boulets (masses égales). */
  private collideBalls(): void {
    const all = [this.ball, ...this.extras].filter((b) => !b.frozen);
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i]!;
        const c = all[j]!;
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const min = a.r + c.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const push = (min - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        c.x += nx * push;
        c.y += ny * push;
        const vn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
        if (vn >= 0) continue;
        const k = vn * 0.95;
        a.vx += nx * k;
        a.vy += ny * k;
        c.vx -= nx * k;
        c.vy -= ny * k;
      }
  }

  private record(c: Collider, impact: number, nx: number, ny: number): void {
    if (this.cur !== this.ball) {
      this.extraContacts.push({ ball: this.cur, contact: { collider: c, impact, nx, ny } });
      return;
    }
    const prev = this.contacts.get(c);
    if (!prev || prev.impact < impact) this.contacts.set(c, { collider: c, impact, nx, ny });
  }

  private resolve(
    c: Collider,
    cx: number,
    cy: number,
    radius: number,
    svx: number,
    svy: number,
  ): void {
    const b = this.cur;
    const dx = b.x - cx;
    const dy = b.y - cy;
    const d2 = dx * dx + dy * dy;
    const minD = b.r + radius;
    if (d2 >= minD * minD) return;
    const d = Math.sqrt(d2) || 0.0001;
    const nx = d2 > 0 ? dx / d : 0;
    const ny = d2 > 0 ? dy / d : -1;
    const rvx = b.vx - svx;
    const rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (c.oneWayNormal) {
      const side = nx * c.oneWayNormal.x + ny * c.oneWayNormal.y;
      // Traversée dans le sens permis : ni poussée ni rebond.
      if (side <= 0 || vn >= 0) return;
    }
    if (c.sensor) {
      this.record(c, Math.max(0, -vn), nx, ny);
      return;
    }
    // Sortie de pénétration.
    b.x = cx + nx * minD;
    b.y = cy + ny * minD;
    if (vn < 0) {
      const impact = -vn;
      let nvx = rvx - (1 + c.restitution) * vn * nx;
      let nvy = rvy - (1 + c.restitution) * vn * ny;
      // Frottement tangentiel léger.
      const tn = nvx * -ny + nvy * nx;
      nvx -= -ny * tn * 0.015;
      nvy -= nx * tn * 0.015;
      if (c.kick > 0 && impact >= c.kickThreshold) {
        const out = nvx * nx + nvy * ny;
        const add = Math.max(0, c.kick - out);
        nvx += nx * add;
        nvy += ny * add;
      }
      b.vx = nvx + svx;
      b.vy = nvy + svy;
      this.record(c, impact, nx, ny);
    }
  }

  private collideSegment(s: SegmentCollider): void {
    const b = this.cur;
    const minX = Math.min(s.ax, s.bx) - b.r - s.thickness;
    const maxX = Math.max(s.ax, s.bx) + b.r + s.thickness;
    const minY = Math.min(s.ay, s.by) - b.r - s.thickness;
    const maxY = Math.max(s.ay, s.by) + b.r + s.thickness;
    if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) return;
    const p = closestOnSegment(b.x, b.y, s.ax, s.ay, s.bx, s.by);
    this.resolve(s, p.x, p.y, s.thickness, 0, 0);
  }

  private collideCircle(c: CircleCollider): void {
    const b = this.cur;
    const reach = b.r + c.r;
    if (Math.abs(b.x - c.x) > reach || Math.abs(b.y - c.y) > reach) return;
    this.resolve(c, c.x, c.y, c.r, c.vx, c.vy);
  }

  private collideFlipper(f: Flipper): void {
    const b = this.cur;
    const tip = flipperTip(f);
    const p = closestOnSegment(b.x, b.y, f.px, f.py, tip.x, tip.y);
    const radius = lerp(f.r0, f.r1, p.t);
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d2 = dx * dx + dy * dy;
    const minD = b.r + radius;
    if (d2 >= minD * minD) return;
    const d = Math.sqrt(d2) || 0.0001;
    const nx = dx / d;
    const ny = dy / d;
    // Vitesse de surface du flipper au point de contact : ω × r.
    const rx = p.x - f.px;
    const ry = p.y - f.py;
    const svx = -f.angVel * ry;
    const svy = f.angVel * rx;
    b.x = p.x + nx * minD;
    b.y = p.y + ny * minD;
    const rvx = b.vx - svx;
    const rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      // Contact lent : la bille colle et roule le long du flipper (pas de
      // micro-rebonds), sinon la visée dépendrait du hasard d'un rebond.
      const e = vn > -FLIPPER_ROLL ? 0 : 0.28;
      let nvx = rvx - (1 + e) * vn * nx;
      let nvy = rvy - (1 + e) * vn * ny;
      const tn = nvx * -ny + nvy * nx;
      nvx -= -ny * tn * 0.01;
      nvy -= nx * tn * 0.01;
      b.vx = nvx + svx;
      b.vy = nvy + svy;
      if (b === this.ball) this.flipperContacts.add(f);
    }
  }
}
