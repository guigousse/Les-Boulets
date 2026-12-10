/**
 * Entités de jeu : chacune possède ses colliders physiques et réagit aux
 * contacts via `onHit`. Elles ne connaissent la partie qu'à travers `Hooks`.
 */
import { circle, segment } from '../core/physics';
import type { CircleCollider, Collider, Contact, SegmentCollider } from '../core/physics';
import type { BossDef, TargetVariant } from '../data/types';
import type { HitOptions } from './scoring';

export type FxKind = 'coin' | 'spark' | 'stone' | 'leaf' | 'gold' | 'jam' | 'free' | 'shock' | 'flame' | 'water' | 'warp' | 'feather' | 'sand' | 'ember';

export type SfxName =
  | 'warp'
  | 'lever'
  | 'flipper'
  | 'bumper'
  | 'sling'
  | 'wall'
  | 'target'
  | 'puzzle'
  | 'fail'
  | 'totem'
  | 'break'
  | 'crack'
  | 'clank'
  | 'shieldDown'
  | 'jam'
  | 'free'
  | 'drain'
  | 'checkpoint'
  | 'gate'
  | 'nudge'
  | 'boss'
  | 'bossHit'
  | 'portal'
  | 'tick'
  | 'comboLost'
  | 'spawn'
  | 'splash'
  | 'sluice'
  | 'sand'
  | 'vortex'
  | 'beam'
  | 'hourglass'
  | 'coin'
  | 'jar'
  | 'shield'
  | 'boost'
  | 'winch'
  | 'forge'
  | 'key'
  | 'unlock'
  | 'armor';

export interface Hooks {
  score(base: number, x: number, y: number, opts?: HitOptions): void;
  fx(kind: FxKind, x: number, y: number, count?: number): void;
  shake(amount: number): void;
  hitstop(seconds: number): void;
  sfx(name: SfxName, intensity?: number): void;
  targetHit(targetId: string): void;
  freeBoulet(bouletId: string, x: number, y: number, knightId?: string, life?: boolean): void;
  jam(x: number, y: number): void;
  bossDefeated(boss: BossEntity): void;
  isSolved(puzzleId: string): boolean;
  toggleSluice(id: string): void;
  sluiceState(id: string): boolean;
  /** Le boulet plonge dans un miroir d'obsidienne. */
  warp(from: Mirror): void;
  toggleLever(id: string): void;
  leverState(id: string): boolean;
  /** Le boulet entre dans un tourbillon de sable. */
  vortex(v: Vortex): void;
  /** Un sablier est retourné. */
  flipHourglass(id: string, time: number): void;
  /** Part de sable restante d'un sablier (0 = vide). */
  hourglass(id: string): number;
  ballPos(): { x: number; y: number; r: number };
  /** Multiplicateur de dégâts (Chevalier Brise-Roc). */
  damage(): number;
  popup(text: string, x: number, y: number, color?: string): void;
  /** Une pièce est ramassée. */
  coin(c: Coin): void;
  /** Une jarre se brise. */
  jar(j: Jar): void;
  /** Le boulet sort de la forge, chauffé à blanc. */
  isHot(): boolean;
  /** Clé que porte le boulet (id), ou null. */
  heldKey(): string | null;
  /** Le boulet ramasse une clé. */
  takeKey(k: KeyItem): void;
  /** Le boulet ouvre une serrure avec la clé qu'il porte. */
  useKey(lock: Lock): void;
}

/** Rayon du disque d'un miroir d'obsidienne. */
export const MIRROR_RADIUS = 20;

export abstract class Entity {
  abstract readonly kind: string;
  alive = true;
  colliders: Collider[] = [];
  cooldown = 0;
  /** Éclair visuel après un coup (secondes). */
  flash = 0;
  /** Temps local, pour les animations. */
  t = 0;

  constructor(
    public room: number,
    public x: number,
    public y: number,
  ) {}

  protected own<C extends Collider>(c: C): C {
    c.owner = this;
    this.colliders.push(c);
    return c;
  }

  update(dt: number, _hooks: Hooks): void {
    this.t += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.flash = Math.max(0, this.flash - dt);
  }

  onHit(_c: Contact, _hooks: Hooks): void {}

  kill(): void {
    this.alive = false;
    for (const c of this.colliders) c.active = false;
  }
}

export class Bumper extends Entity {
  readonly kind = 'bumper';
  constructor(room: number, x: number, y: number, public r = 22) {
    super(room, x, y);
    this.own(circle(x, y, r, { restitution: 0, kick: 760 }));
  }
  override onHit(c: Contact, h: Hooks): void {
    this.flash = 0.18;
    h.score(100, this.x, this.y - this.r);
    h.sfx('bumper', Math.min(1, c.impact / 900));
    h.fx('spark', this.x - c.nx * this.r, this.y - c.ny * this.r, 8);
    h.shake(2.5);
    h.hitstop(0.025);
  }
}

export class Sling extends Entity {
  readonly kind = 'sling';
  readonly seg: SegmentCollider;
  constructor(room: number, ax: number, ay: number, bx: number, by: number) {
    super(room, (ax + bx) / 2, (ay + by) / 2);
    this.seg = this.own(segment(ax, ay, bx, by, { thickness: 4, kick: 620, kickThreshold: 140, restitution: 0.5 }));
  }
  override onHit(c: Contact, h: Hooks): void {
    if (c.impact < 140) return;
    this.flash = 0.15;
    h.score(30, this.x, this.y);
    h.sfx('sling');
    h.fx('spark', this.x, this.y, 5);
  }
}

export class Target extends Entity {
  readonly kind = 'target';
  lit = false;
  constructor(room: number, x: number, y: number, public id: string, public variant: TargetVariant, public r = 15) {
    super(room, x, y);
    this.own(circle(x, y, r, { restitution: 0.55, kick: 300, kickThreshold: 60 }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.25;
    h.targetHit(this.id);
    h.fx(this.variant === 'flame' ? 'flame' : 'gold', this.x, this.y, 10);
  }
}

/** Vanne : roue de bois qui bascule les courants reliés à chaque coup. */
export class Sluice extends Entity {
  readonly kind = 'sluice';
  /** Angle visuel de la roue. */
  turn = 0;
  constructor(room: number, x: number, y: number, public id: string) {
    super(room, x, y);
    this.own(circle(x, y, 16, { restitution: 0.5, kick: 320, kickThreshold: 40 }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const target = h.sluiceState(this.id) ? Math.PI : 0;
    this.turn += (target - this.turn) * Math.min(1, dt * 8);
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.3;
    this.cooldown = 0.5;
    h.toggleSluice(this.id);
    h.score(200, this.x, this.y - 24);
    h.sfx('sluice');
    h.fx('water', this.x, this.y, 12);
    h.shake(3);
  }
}

/** Miroir d'obsidienne : téléporteur couplé à un autre miroir. */
export class Mirror extends Entity {
  readonly kind = 'mirror';
  readonly sensor: CircleCollider;
  /**
   * Désarmé quand le boulet vient d'en sortir : il ne se réarme qu'une fois
   * le boulet sorti de son disque, pour ne jamais le renvoyer aussitôt.
   */
  armed = true;
  constructor(room: number, x: number, y: number, public id: string, public to: string) {
    super(room, x, y);
    this.sensor = this.own(circle(x, y, MIRROR_RADIUS, { sensor: true }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    h.warp(this);
  }
}

/** Aiguillage : mur pivotant entre deux angles selon l'état de son levier. */
export class Diverter extends Entity {
  readonly kind = 'diverter';
  angle: number;
  readonly seg: SegmentCollider;
  constructor(room: number, x: number, y: number, public id: string, public len: number, public a: number, public b: number) {
    super(room, x, y);
    this.angle = a;
    // À sens unique : la planche arrête le boulet qui monte, mais le laisse
    // toujours retomber. Un étal ne peut donc jamais l'enfermer.
    const flat = Math.abs(Math.cos(a)) >= Math.abs(Math.cos(b)) ? a : b;
    this.side = Math.cos(flat) >= 0 ? 1 : -1;
    this.seg = this.own(segment(x, y, x, y, { thickness: 6, restitution: 0.35, oneWayNormal: { x: 0, y: 1 } }));
    this.place();
  }
  private readonly side: number;
  private place(): void {
    this.seg.bx = this.x + Math.cos(this.angle) * this.len;
    this.seg.by = this.y + Math.sin(this.angle) * this.len;
    const n = this.seg.oneWayNormal!;
    n.x = -Math.sin(this.angle) * this.side;
    n.y = Math.cos(this.angle) * this.side;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const target = h.leverState(this.id) ? this.b : this.a;
    const d = target - this.angle;
    const step = Math.sign(d) * Math.min(Math.abs(d), dt * 9);
    this.angle += step;
    this.place();
  }
}

/** Levier à plume : chaque coup bascule les aiguillages reliés. */
export class Lever extends Entity {
  readonly kind = 'lever';
  /** Inclinaison visuelle (−1..1). */
  tilt = -1;
  constructor(room: number, x: number, y: number, public id: string) {
    super(room, x, y);
    this.own(circle(x, y, 15, { restitution: 0.5, kick: 340, kickThreshold: 40 }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const target = h.leverState(this.id) ? 1 : -1;
    this.tilt += (target - this.tilt) * Math.min(1, dt * 10);
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.3;
    this.cooldown = 0.5;
    h.toggleLever(this.id);
    h.score(200, this.x, this.y - 24);
    h.sfx('lever');
    h.fx('feather', this.x, this.y, 10);
    h.shake(2);
  }
}

export class Totem extends Entity {
  readonly kind = 'totem';
  constructor(room: number, x: number, y: number) {
    super(room, x, y);
    this.own(circle(x, y, 17, { restitution: 0.35, kick: 380 }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.kill();
    h.score(500, this.x, this.y - 20, { timerBonus: 2, comboGain: 2 });
    h.popup('+2 s COMBO', this.x, this.y + 6, '#7fffd4');
    h.sfx('totem');
    h.fx('stone', this.x, this.y, 16);
    h.shake(4);
    h.hitstop(0.05);
  }
}

export class ShieldBearer extends Entity {
  readonly kind = 'shieldBearer';
  shieldDown = 0;
  readonly trigger: ShieldTrigger;
  constructor(room: number, x: number, y: number, tx: number, ty: number) {
    super(room, x, y);
    this.own(circle(x, y, 21, { restitution: 0.6, kick: 420 }));
    this.trigger = new ShieldTrigger(room, tx, ty, this);
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (this.shieldDown > 0) this.shieldDown = Math.max(0, this.shieldDown - dt);
  }
  dropShield(h: Hooks): void {
    if (this.shieldDown <= 0) h.sfx('shieldDown');
    this.shieldDown = 5;
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.2;
    if (this.shieldDown <= 0) {
      if (h.damage() > 1) {
        // Brise-Roc : le bouclier vole en éclats.
        this.dropShield(h);
        h.fx('stone', this.x, this.y, 12);
        return;
      }
      h.sfx('clank');
      h.fx('spark', this.x, this.y, 4);
      h.popup('BOUCLIER !', this.x, this.y - 30, '#9fb4c8');
      return;
    }
    this.kill();
    this.trigger.kill();
    h.score(1500, this.x, this.y - 24, { comboGain: 3 });
    h.sfx('break');
    h.fx('stone', this.x, this.y, 22);
    h.shake(6);
    h.hitstop(0.07);
  }
}

export class ShieldTrigger extends Entity {
  readonly kind = 'shieldTrigger';
  constructor(room: number, x: number, y: number, public bearer: ShieldBearer) {
    super(room, x, y);
    this.own(circle(x, y, 12, { restitution: 0.5, kick: 280 }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.25;
    this.bearer.dropShield(h);
    h.score(150, this.x, this.y - 16);
    h.fx('gold', this.x, this.y, 6);
  }
}

/** Tourbillon de sable : capteur qui happe le boulet (la session le fait tourner puis le lance). */
export class Vortex extends Entity {
  readonly kind = 'vortex';
  readonly sensor: CircleCollider;
  /** Direction de sortie (radians). */
  readonly out: number;
  /** Repos après une éjection : le boulet qui vient d'en sortir n'est pas repris. */
  rest = 0;
  constructor(room: number, x: number, y: number, outDeg: number, public power: number, public r: number) {
    super(room, x, y);
    this.out = (outDeg * Math.PI) / 180;
    this.sensor = this.own(circle(x, y, r * 0.6, { sensor: true }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.rest = Math.max(0, this.rest - dt);
  }
  override onHit(_c: Contact, h: Hooks): void {
    h.vortex(this);
  }
}

/** Soleil de Râ : source du rayon (aucun collider : il est gravé dans le mur). */
export class SunSource extends Entity {
  readonly kind = 'sunSource';
  readonly angle: number;
  constructor(room: number, x: number, y: number, angleDeg: number) {
    super(room, x, y);
    this.angle = (angleDeg * Math.PI) / 180;
  }
}

/** Demi-longueur du miroir d'un scarabée (rayon). */
export const SCARAB_MIRROR = 17;

/** Scarabée-miroir : pivote à chaque coup ; son dos poli renvoie le rayon de Râ. */
export class Scarab extends Entity {
  readonly kind = 'scarab';
  readonly angles: number[];
  index = 0;
  /** Orientation actuelle du miroir (radians), animée vers la cible. */
  angle: number;
  constructor(room: number, x: number, y: number, anglesDeg: number[]) {
    super(room, x, y);
    this.angles = anglesDeg.map((a) => (a * Math.PI) / 180);
    this.angle = this.angles[0] ?? 0;
    this.own(circle(x, y, 15, { restitution: 0.5, kick: 360, kickThreshold: 40 }));
  }
  get aim(): number {
    return this.angles[this.index] ?? 0;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    let d = this.aim - this.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.angle += Math.sign(d) * Math.min(Math.abs(d), dt * 8);
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.3;
    this.cooldown = 0.45;
    this.index = (this.index + 1) % Math.max(1, this.angles.length);
    h.score(200, this.x, this.y - 24);
    h.sfx('lever');
    h.fx('gold', this.x, this.y, 8);
    h.shake(2);
  }
}

/** Œil solaire : allumé seulement par le rayon de Râ (pas de collider). */
export class SunGlyph extends Entity {
  readonly kind = 'sunGlyph';
  lit = false;
  /** Le rayon le touche en ce moment. */
  beamed = false;
  constructor(room: number, x: number, y: number, public id: string) {
    super(room, x, y);
  }
}

/** Sablier : un coup le retourne et ouvre les portes de sable qui portent son id. */
export class Hourglass extends Entity {
  readonly kind = 'hourglass';
  /** Rotation visuelle (0 → π quand on le retourne). */
  turn = 0;
  constructor(room: number, x: number, y: number, public id: string, public time: number) {
    super(room, x, y);
    this.own(circle(x, y, 16, { restitution: 0.5, kick: 340, kickThreshold: 40 }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.turn = Math.max(0, this.turn - dt * 6);
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.3;
    this.cooldown = 0.5;
    this.turn = Math.PI;
    h.flipHourglass(this.id, this.time);
    h.score(200, this.x, this.y - 24);
    h.sfx('hourglass');
    h.fx('sand', this.x, this.y, 12);
    h.shake(2);
  }
}

/** Porte de sable : dalle qui s'enfonce tant que son sablier coule. */
export class SandGate extends Entity {
  readonly kind = 'sandGate';
  /** 0 = fermée, 1 = enfoncée. */
  open = 0;
  readonly seg: SegmentCollider;
  constructor(room: number, public id: string, public x1: number, public y1: number, public x2: number, public y2: number) {
    super(room, (x1 + x2) / 2, (y1 + y2) / 2);
    // Couchée, elle est à sens unique comme les planches aztèques : fermée,
    // elle arrête le boulet qui monte mais le laisse toujours retomber.
    const flat = Math.abs(y2 - y1) < Math.abs(x2 - x1);
    this.seg = this.own(segment(x1, y1, x2, y2, { thickness: 7, restitution: 0.35, oneWayNormal: flat ? { x: 0, y: 1 } : null }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const want = h.hourglass(this.id) > 0;
    if (want) {
      if (this.open === 0) h.sfx('gate', 0.6);
      this.open = Math.min(1, this.open + dt * 5);
      this.seg.active = false;
      return;
    }
    if (this.open <= 0) return;
    // Elle ne se referme pas sur le boulet : elle attend qu'il soit passé.
    const b = h.ballPos();
    const dx = this.x2 - this.x1;
    const dy = this.y2 - this.y1;
    const l2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((b.x - this.x1) * dx + (b.y - this.y1) * dy) / l2));
    const d = Math.hypot(b.x - (this.x1 + dx * t), b.y - (this.y1 + dy * t));
    if (d < b.r + 12) return;
    this.open = Math.max(0, this.open - dt * 4);
    if (this.open === 0) {
      this.seg.active = true;
      h.sfx('clank', 0.6);
    }
  }
}

export const JAMMER_CHARGED = 2;
export const JAMMER_CYCLE = 3.6;

export class Jammer extends Entity {
  readonly kind = 'jammer';
  readonly body: CircleCollider;
  private readonly x0: number;
  private readonly y0: number;
  constructor(room: number, x: number, y: number, public dx: number, public dy: number, public period: number) {
    super(room, x, y);
    this.x0 = x;
    this.y0 = y;
    this.body = this.own(circle(x, y, 15, { restitution: 0.6, kick: 480 }));
  }
  get charged(): boolean {
    return this.t % JAMMER_CYCLE < JAMMER_CHARGED;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const w = (Math.PI * 2) / this.period;
    const nx = this.x0 + this.dx * Math.sin(this.t * w);
    const ny = this.y0 + this.dy * Math.sin(this.t * w);
    this.body.vx = (nx - this.x) / Math.max(dt, 1e-6);
    this.body.vy = (ny - this.y) / Math.max(dt, 1e-6);
    this.x = this.body.x = nx;
    this.y = this.body.y = ny;
  }
  override onHit(_c: Contact, h: Hooks): void {
    if (this.charged) {
      this.flash = 0.3;
      this.cooldown = 1.2;
      h.jam(this.x, this.y);
      return;
    }
    this.neutralize(h);
  }
  neutralize(h: Hooks): void {
    this.kill();
    h.score(800, this.x, this.y - 20, { comboGain: 2 });
    h.sfx('break');
    h.fx('jam', this.x, this.y, 18);
    h.shake(4);
    h.hitstop(0.05);
  }
}

/** Rayon de ramassage d'une pièce. */
export const COIN_RADIUS = 10;

/** Pièce : traversée par le boulet, elle est ramassée. */
export class Coin extends Entity {
  readonly kind = 'coin';
  readonly sensor: CircleCollider;
  constructor(room: number, x: number, y: number, public id: string) {
    super(room, x, y);
    this.sensor = this.own(circle(x, y, COIN_RADIUS, { sensor: true }));
  }
  /** Déplace la pièce (aimant). */
  moveTo(x: number, y: number): void {
    this.x = this.sensor.x = x;
    this.y = this.sensor.y = y;
  }
  override onHit(_c: Contact, h: Hooks): void {
    if (!this.alive) return;
    this.kill();
    h.coin(this);
  }
}

/** Jarre : se brise au premier coup franc et libère ses pièces. */
export class Jar extends Entity {
  readonly kind = 'jar';
  constructor(room: number, x: number, y: number, public id: string, public coins: number) {
    super(room, x, y);
    this.own(circle(x, y, 15, { restitution: 0.45, kick: 220, kickThreshold: 40 }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    if (!this.alive) return;
    this.kill();
    h.sfx('jar');
    h.fx('stone', this.x, this.y, 12);
    h.fx('coin', this.x, this.y, Math.min(14, this.coins + 4));
    h.shake(3);
    h.jar(this);
  }
}

export class Cage extends Entity {
  readonly kind = 'cage';
  hp: number;
  readonly maxHp: number;
  /** Boulet déjà sauvé dans une partie précédente : la cage renferme une vie bonus. */
  life = false;
  constructor(room: number, x: number, y: number, public bouletId: string, hp = 3, public knightId?: string) {
    super(room, x, y);
    this.hp = this.maxHp = hp;
    this.own(circle(x, y, 24, { restitution: 0.4, kick: 360 }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.2;
    this.hp -= h.damage();
    h.fx('leaf', this.x, this.y, 10);
    if (this.hp > 0) {
      h.sfx('crack');
      h.score(200, this.x, this.y - 30);
      h.shake(2);
      return;
    }
    this.kill();
    h.sfx('free');
    h.fx('free', this.x, this.y, 30);
    h.shake(7);
    h.hitstop(0.09);
    h.freeBoulet(this.bouletId, this.x, this.y, this.knightId, this.life);
  }
}

export class CrackedWall extends Entity {
  readonly kind = 'crackedWall';
  hp: number;
  readonly maxHp: number;
  readonly seg: SegmentCollider;
  constructor(room: number, x1: number, y1: number, x2: number, y2: number, hp = 3) {
    super(room, (x1 + x2) / 2, (y1 + y2) / 2);
    this.hp = this.maxHp = hp;
    this.seg = this.own(segment(x1, y1, x2, y2, { thickness: 7, restitution: 0.4 }));
  }
  override onHit(c: Contact, h: Hooks): void {
    if (c.impact < 160) return;
    this.flash = 0.2;
    this.hp -= h.damage();
    h.fx('stone', this.x, this.y, 10);
    if (this.hp > 0) {
      h.sfx('crack');
      h.shake(3);
      return;
    }
    this.kill();
    h.score(700, this.x, this.y, { comboGain: 2 });
    h.sfx('break');
    h.fx('stone', this.x, this.y, 30);
    h.shake(7);
    h.hitstop(0.07);
  }
}

export class Door extends Entity {
  readonly kind = 'door';
  open = 0;
  readonly seg: SegmentCollider;
  constructor(room: number, public puzzle: string, x1: number, y1: number, x2: number, y2: number) {
    super(room, (x1 + x2) / 2, (y1 + y2) / 2);
    this.seg = this.own(segment(x1, y1, x2, y2, { thickness: 6, restitution: 0.3 }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (h.isSolved(this.puzzle) && this.open < 1) {
      if (this.open === 0) {
        h.sfx('gate');
        h.shake(3);
      }
      this.open = Math.min(1, this.open + dt * 2.5);
      this.seg.active = false;
    }
  }
}

/** Porte du plafond entre deux sections : fermée, puis à sens unique avec rebond (kickback). */
export class ExitGate extends Entity {
  readonly kind = 'exitGate';
  open = 0;
  readonly seg: SegmentCollider;
  constructor(room: number, ax: number, ay: number, bx: number, by: number, public requires: string | undefined) {
    super(room, (ax + bx) / 2, (ay + by) / 2);
    this.seg = this.own(segment(ax, ay, bx, by, { thickness: 5, restitution: 0.4 }));
  }
  get isOpen(): boolean {
    return this.open > 0;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const shouldOpen = !this.requires || h.isSolved(this.requires);
    if (shouldOpen && this.open < 1) {
      if (this.open === 0 && this.requires) {
        h.sfx('gate');
        h.shake(4);
        h.popup('PASSAGE OUVERT !', this.x < 200 ? 110 : 290, this.y + 60, '#ffd45c');
      }
      this.open = Math.min(1, this.open + dt * 2);
      // Traversable vers le haut ; la bille qui retombe dessus est renvoyée.
      this.seg.oneWayNormal = { x: 0, y: -1 };
      this.seg.kick = 950;
      this.seg.restitution = 0;
    }
  }
}

export class Portal extends Entity {
  readonly kind = 'portal';
  active = false;
  readonly sensor: CircleCollider;
  constructor(room: number, x: number, y: number, public requires: string | undefined) {
    super(room, x, y);
    this.sensor = this.own(circle(x, y, 30, { sensor: true }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const was = this.active;
    this.active = !this.requires || h.isSolved(this.requires);
    if (this.active && !was && this.requires) {
      h.sfx('portal');
      h.popup('LE PORTAIL S’ÉVEILLE !', this.x, this.y + 70, '#ffd45c');
    }
    this.sensor.active = this.active;
  }
}

export class BossEntity extends Entity {
  readonly kind = 'boss';
  hp: number;
  readonly body: CircleCollider;
  private readonly x0: number;
  defeated = false;
  hurt = 0;
  constructor(room: number, x: number, y: number, public def: BossDef) {
    super(room, x, y);
    this.x0 = x;
    this.hp = def.hp;
    this.body = this.own(circle(x, y, 44, { restitution: 0.5, kick: 520 }));
  }
  vulnerable(h: Hooks): boolean {
    return h.isSolved(this.def.vulnerableWhen);
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.hurt = Math.max(0, this.hurt - dt);
    const rage = 1 + (1 - this.hp / this.def.hp) * 1.2;
    const nx = this.x0 + Math.sin(this.t * 0.9 * rage) * this.def.sweep;
    this.body.vx = (nx - this.x) / Math.max(dt, 1e-6);
    this.x = this.body.x = nx;
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.2;
    if (!this.vulnerable(h)) {
      h.sfx('clank');
      h.fx('spark', this.x, this.y + 30, 6);
      h.score(50, this.x, this.y + 50);
      return;
    }
    this.cooldown = 0.35;
    this.hurt = 0.4;
    this.hp = Math.max(0, this.hp - (h.damage() > 1 ? 2 : 1));
    h.sfx('bossHit');
    h.fx('stone', this.x, this.y, 20);
    h.shake(8);
    h.hitstop(0.1);
    h.score(2500, this.x, this.y - 50, { comboGain: 3 });
    if (this.hp <= 0) {
      this.defeated = true;
      this.kill();
      h.fx('free', this.x, this.y, 50);
      h.freeBoulet(this.def.bouletId, this.x, this.y, this.def.rewardKnight);
      h.bossDefeated(this);
    }
  }
}

// ————————————————————————————————————— Médiéval

/** Treuil : un coup abaisse les ponts-levis reliés, le temps qu'il se déroule. */
export class Winch extends Entity {
  readonly kind = 'winch';
  /** Rotation visuelle de la manivelle. */
  spin = 0;
  constructor(room: number, x: number, y: number, public id: string, public time: number) {
    super(room, x, y);
    this.own(circle(x, y, 16, { restitution: 0.5, kick: 340, kickThreshold: 40 }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (h.hourglass(this.id) > 0) this.spin += dt * 3;
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.3;
    this.cooldown = 0.5;
    h.flipHourglass(this.id, this.time);
    h.score(200, this.x, this.y - 24);
    h.sfx('winch');
    h.fx('spark', this.x, this.y, 8);
    h.shake(2);
  }
}

/** Pont-levis : relevé il barre le passage ; abaissé (treuil) il le libère. */
export class Drawbridge extends Entity {
  readonly kind = 'drawbridge';
  /** 0 = relevé (fermé), 1 = abaissé. */
  open = 0;
  readonly seg: SegmentCollider;
  constructor(room: number, x: number, y: number, public id: string, public len: number, public a: number, public b: number) {
    super(room, x, y);
    // Couché, il est à sens unique : il arrête le boulet qui monte mais le
    // laisse toujours retomber (on n'est jamais enfermé).
    const flat = Math.abs(Math.sin(a)) < 0.5;
    this.seg = this.own(
      segment(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, {
        thickness: 7,
        restitution: 0.35,
        oneWayNormal: flat ? { x: 0, y: 1 } : null,
      }),
    );
  }
  get angle(): number {
    return this.a + (this.b - this.a) * this.open;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (h.hourglass(this.id) > 0) {
      if (this.open === 0) h.sfx('gate', 0.7);
      this.open = Math.min(1, this.open + dt * 3);
      this.seg.active = false;
      return;
    }
    if (this.open <= 0) return;
    // Il ne se relève pas sur le boulet : il attend qu'il soit passé.
    const b = h.ballPos();
    const ex = this.x + Math.cos(this.a) * this.len;
    const ey = this.y + Math.sin(this.a) * this.len;
    const dx = ex - this.x;
    const dy = ey - this.y;
    const t = Math.max(0, Math.min(1, ((b.x - this.x) * dx + (b.y - this.y) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(b.x - (this.x + dx * t), b.y - (this.y + dy * t)) < b.r + 14) return;
    this.open = Math.max(0, this.open - dt * 2.5);
    if (this.open === 0) {
      this.seg.active = true;
      h.sfx('clank', 0.7);
      h.shake(2);
    }
  }
}

/** Grille de fer : rien ne la fait plier, sauf un boulet chauffé à la forge. */
export class IronGate extends Entity {
  readonly kind = 'ironGate';
  hp: number;
  readonly maxHp: number;
  readonly seg: SegmentCollider;
  constructor(room: number, x1: number, y1: number, x2: number, y2: number, hp = 2) {
    super(room, (x1 + x2) / 2, (y1 + y2) / 2);
    this.hp = this.maxHp = hp;
    // Couchée, elle est à sens unique comme les dalles : jamais on n'est
    // enfermé dessus.
    const flat = Math.abs(y2 - y1) < Math.abs(x2 - x1);
    this.seg = this.own(segment(x1, y1, x2, y2, { thickness: 6, restitution: 0.4, oneWayNormal: flat ? { x: 0, y: 1 } : null }));
  }
  override onHit(c: Contact, h: Hooks): void {
    if (c.impact < 120) return;
    this.flash = 0.2;
    if (!h.isHot()) {
      h.sfx('clank', 0.8);
      h.fx('spark', this.x, this.y, 6);
      if (this.cooldown <= 0) h.popup('TROP FROID !', this.x, this.y - 26, '#9fd4ff');
      this.cooldown = 0.6;
      return;
    }
    this.hp -= 1;
    h.fx('ember', this.x, this.y, 14);
    if (this.hp > 0) {
      h.sfx('crack');
      h.shake(3);
      return;
    }
    this.kill();
    h.score(900, this.x, this.y, { comboGain: 2 });
    h.sfx('break');
    h.fx('ember', this.x, this.y, 30);
    h.shake(7);
    h.hitstop(0.07);
  }
}

/** Clé : ramassée au passage, elle suit le boulet jusqu'à sa serrure. */
export class KeyItem extends Entity {
  readonly kind = 'key';
  readonly sensor: CircleCollider;
  constructor(room: number, x: number, y: number, public id: string) {
    super(room, x, y);
    this.sensor = this.own(circle(x, y, 16, { sensor: true }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    if (h.heldKey()) return;
    h.takeKey(this);
  }
  /** La clé revient à sa place (boulet perdu avant d'ouvrir la serrure). */
  restore(): void {
    this.alive = true;
    this.sensor.active = true;
  }
}

/** Serrure : frappée avec la bonne clé, elle s'ouvre (cible d'énigme). */
export class Lock extends Entity {
  readonly kind = 'lock';
  lit = false;
  constructor(room: number, x: number, y: number, public id: string, public key: string) {
    super(room, x, y);
    this.own(circle(x, y, 17, { restitution: 0.5, kick: 320, kickThreshold: 40 }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.25;
    if (this.lit) return;
    if (h.heldKey() === this.key) {
      h.useKey(this);
      return;
    }
    this.cooldown = 0.6;
    h.sfx('clank', 0.6);
    h.popup('IL FAUT LA CLÉ', this.x, this.y - 28, '#ffd45c');
  }
}

/** Garde en armure : patrouille ; il faut plusieurs coups pour le renverser. */
export class Guard extends Entity {
  readonly kind = 'guard';
  hp: number;
  readonly maxHp: number;
  readonly body: CircleCollider;
  private readonly x0: number;
  hurt = 0;
  /** Sens de marche (pour le rendu). */
  dir = 1;
  constructor(room: number, x: number, y: number, public id: string, public dx: number, public period: number, hp: number) {
    super(room, x, y);
    this.x0 = x;
    this.hp = this.maxHp = hp;
    this.body = this.own(circle(x, y, 19, { restitution: 0.5, kick: 460 }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.hurt = Math.max(0, this.hurt - dt);
    const nx = this.x0 + Math.sin((this.t / this.period) * Math.PI * 2) * this.dx;
    this.body.vx = (nx - this.x) / Math.max(dt, 1e-6);
    if (Math.abs(nx - this.x) > 1e-4) this.dir = nx > this.x ? 1 : -1;
    this.x = this.body.x = nx;
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.2;
    this.cooldown = 0.3;
    this.hurt = 0.3;
    this.hp -= h.damage();
    h.sfx('armor');
    h.fx('spark', this.x, this.y, 10);
    if (this.hp > 0) {
      h.score(250, this.x, this.y - 30);
      h.shake(3);
      return;
    }
    this.kill();
    h.score(1500, this.x, this.y - 30, { comboGain: 3 });
    h.fx('stone', this.x, this.y, 20);
    h.shake(7);
    h.hitstop(0.08);
    h.targetHit(this.id);
  }
}

export type AnyEntity =
  | Winch
  | Drawbridge
  | IronGate
  | KeyItem
  | Lock
  | Guard
  | Coin
  | Jar
  | Vortex
  | SunSource
  | Scarab
  | SunGlyph
  | Hourglass
  | SandGate
  | Bumper
  | Sling
  | Target
  | Totem
  | Sluice
  | Mirror
  | Diverter
  | Lever
  | ShieldBearer
  | ShieldTrigger
  | Jammer
  | Cage
  | CrackedWall
  | Door
  | ExitGate
  | Portal
  | BossEntity;
