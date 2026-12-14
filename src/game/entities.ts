/**
 * Entités de jeu : chacune possède ses colliders physiques et réagit aux
 * contacts via `onHit`. Elles ne connaissent la partie qu'à travers `Hooks`.
 */
import { circle, segment } from '../core/physics';
import type { CircleCollider, Collider, Contact, SegmentCollider } from '../core/physics';
import type { BossDef, FlowDir, MageSpell, TargetVariant } from '../data/types';
import type { HitOptions } from './scoring';
import { blockDistance, blockPolygon } from './blocks';
import type { BlockGeom } from './blocks';

export type FxKind = 'coin' | 'spark' | 'stone' | 'leaf' | 'gold' | 'jam' | 'free' | 'shock' | 'flame' | 'water' | 'warp' | 'feather' | 'sand' | 'ember' | 'steam' | 'neon';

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
  | 'ramp'
  | 'rampMiss'
  | 'secret'
  | 'beam'
  | 'hourglass'
  | 'coin'
  | 'jar'
  | 'shield'
  | 'boost'
  | 'forge'
  | 'armor'
  | 'sword'
  | 'bolt'
  | 'burn'
  | 'key'
  | 'steam'
  | 'pipe'
  | 'piston'
  | 'fan'
  | 'zap'
  | 'dash'
  | 'float'
  | 'node'
  | 'error';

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
  ballPos(): { x: number; y: number; r: number; frozen?: boolean };
  /** Vitesse du boulet. */
  ballVel(): { x: number; y: number };
  /** Multiplicateur de dégâts (Chevalier Brise-Roc). */
  damage(): number;
  popup(text: string, x: number, y: number, color?: string): void;
  /** Une pièce est ramassée. */
  coin(c: Coin): void;
  /** Une jarre se brise. */
  jar(j: Jar): void;
  /** Le boulet est en feu (forge, brasero, souffle du dragon ou combo en feu). */
  isHot(): boolean;
  /** Met le boulet en feu (forge, brasero allumé, souffle du dragon). */
  heatBall(): void;
  /** Dégâts d'un coup sur un ennemi : le multiplicateur de combo, ×2 en feu. */
  enemyDamage(): number;
  /** Projette le boulet (coup d'épée, carreau d'arbalète). */
  pushBall(vx: number, vy: number): void;
  /** Une attaque ennemie touche le boulet : combo −1, pièces lâchées, étourdi. */
  ballHit(x: number, y: number): void;
  /** Un bouton mural lève la herse `id` (et libère ce qu'elle retient). */
  openGate(id: string): void;
  /** Accélération ajoutée au boulet pendant ce pas (jets de vapeur, souffleries, apesanteur). */
  accelBall(ax: number, ay: number): void;
  /** Gravité du monde (px/s²). */
  gravity(): number;
  /** Le boulet est-il dans cette salle ? (pour ne pas entendre les machines lointaines) */
  near(room: number): boolean;
  /** Le boulet touche une paroi mortelle : il est perdu. */
  killBall(x: number, y: number): void;
  /** Le boulet plonge dans un tube pneumatique. */
  enterPipe(p: PipeMouth): void;
  /** Le boulet se coince dans un creux d'engrenage. */
  catchGear(g: Gear): void;
  /** Le boulet arrive dans la bouche d'une rampe (ou d'un rail). */
  rampShot(r: Ramp): void;
  /** Un bouton secret est découvert. */
  secretFound(t: Target): void;
  /** La pièce rouge est touchée : pluie de pièces éphémères. */
  redCoin(r: RedCoin): void;
  /** Le boss passe à la phase suivante (colère). */
  bossPhase(b: BossEntity): void;
  /** Un mage jette son sort sur les flippers. */
  curse(m: Mage): void;
}

const TAU = Math.PI * 2;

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

  /** Va-et-vient imposé par le niveau (`move`) : amplitude, cadence et décalage appliqué. */
  mover: { dx: number; dy: number; period: number; phase: number; ox: number; oy: number; vx: number; vy: number } | null = null;

  /** Déplace l'entité et ses colliders. */
  shift(dx: number, dy: number): void {
    if (!dx && !dy) return;
    this.x += dx;
    this.y += dy;
    for (const c of this.colliders) {
      if (c.kind === 'circle') {
        c.x += dx;
        c.y += dy;
      } else {
        c.ax += dx;
        c.bx += dx;
        c.ay += dy;
        c.by += dy;
      }
    }
  }

  /**
   * Mise à jour avec le va-et-vient : l'entité se met à jour à sa place
   * d'origine (ses propres mouvements restent valables), puis elle est décalée.
   */
  step(dt: number, h: Hooks): void {
    const m = this.mover;
    if (!m) return this.update(dt, h);
    this.shift(-m.ox, -m.oy);
    for (const c of this.colliders)
      if (c.kind === 'circle') {
        c.vx -= m.vx;
        c.vy -= m.vy;
      }
    this.update(dt, h);
    const s = Math.sin((this.t / m.period + m.phase) * TAU);
    const ox = s * m.dx;
    const oy = s * m.dy;
    m.vx = dt > 0 ? (ox - m.ox) / dt : 0;
    m.vy = dt > 0 ? (oy - m.oy) / dt : 0;
    m.ox = ox;
    m.oy = oy;
    this.shift(ox, oy);
    for (const c of this.colliders)
      if (c.kind === 'circle') {
        c.vx += m.vx;
        c.vy += m.vy;
      }
  }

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
  /** Borne de séquence qui n'est pas (ou plus) en jeu : invisible et intangible. */
  hidden = false;
  /** Secondes depuis son apparition (animation d'éclosion). */
  shown = 1;
  constructor(room: number, x: number, y: number, public id: string, public variant: TargetVariant, public r = 15) {
    super(room, x, y);
    this.own(circle(x, y, r, { restitution: 0.55, kick: 300, kickThreshold: 60 }));
  }
  /** Montre ou cache la borne (séquences : une seule à la fois). */
  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    if (!hidden) this.shown = 0;
    for (const c of this.colliders) c.active = !hidden && this.alive;
  }
  private x0 = 0;
  private dx = 0;
  private period = 4;
  /** Cible mobile : va et vient de ±dx. */
  patrol(dx: number, period: number): void {
    this.x0 = this.x;
    this.dx = dx;
    this.period = period;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.shown += dt;
    if (this.dx) {
      this.x = this.x0 + Math.sin((this.t / this.period) * TAU) * this.dx;
      for (const c of this.colliders) if (c.kind === 'circle') c.x = this.x;
    }
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.25;
    if (this.variant === 'brazier') {
      // Brasero : seul un boulet en feu l'allume ; allumé, il rallume le boulet.
      if (this.lit) {
        h.heatBall();
        return;
      }
      if (!h.isHot()) {
        if (this.cooldown <= 0) h.popup('IL FAUT DU FEU', this.x, this.y - 30, '#ffb050');
        this.cooldown = 0.6;
        h.sfx('clank', 0.5);
        return;
      }
      h.targetHit(this.id);
      h.fx('ember', this.x, this.y - 10, 16);
      return;
    }
    if (this.variant === 'secret') {
      // Bouton secret : discret tant qu'on ne l'a pas trouvé.
      if (!this.lit) {
        this.lit = true;
        h.secretFound(this);
      }
      h.targetHit(this.id);
      return;
    }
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

/** Pièce éphémère d'une pluie de pièces : ne compte pas dans le total du niveau. */
export class BonusCoin extends Coin {
  constructor(room: number, x: number, y: number, id: string, public delay: number) {
    super(room, x, y, id);
  }
}

/** Pièce lâchée par le boulet frappé : à rattraper avant qu'elle s'évanouisse. */
export class SpilledCoin extends BonusCoin {
  constructor(room: number, x: number, y: number, id: string, public life: number) {
    super(room, x, y, id, 0);
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.life -= dt;
    if (this.life <= 0 && this.alive) {
      this.kill();
      h.fx('spark', this.x, this.y, 4);
    }
  }
}

/** Pièce rouge : une fois touchée, des pièces éphémères envahissent la salle. */
export class RedCoin extends Entity {
  readonly kind = 'redCoin';
  constructor(room: number, x: number, y: number, public id: string, public n: number, public time: number) {
    super(room, x, y);
    this.own(circle(x, y, 13, { sensor: true }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    if (!this.alive) return;
    this.kill();
    h.redCoin(this);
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

/**
 * Paroi mortelle : une ligne brisée solide qui détruit le boulet au contact.
 * Elle ne fait aucun cadeau : ni ange gardien ni bouclier.
 */
export class Hazard extends Entity {
  readonly kind = 'hazard';
  /** Segments en coordonnées monde : x0, y0, x1, y1 par segment. */
  readonly segs: [number, number, number, number][] = [];
  /** Lueur d'impact (s). */
  burn = 0;
  constructor(room: number, points: number[]) {
    let sx = 0;
    let sy = 0;
    const n = Math.floor(points.length / 2);
    for (let k = 0; k < n; k++) {
      sx += points[2 * k]!;
      sy += points[2 * k + 1]!;
    }
    super(room, sx / Math.max(1, n), sy / Math.max(1, n));
    for (let k = 0; k + 3 < points.length; k += 2) {
      const seg = points.slice(k, k + 4) as [number, number, number, number];
      this.segs.push(seg);
      this.own(segment(seg[0], seg[1], seg[2], seg[3], { thickness: 5, restitution: 0.2 }));
    }
  }
  /** Le boulet (x, y, rayon r) touche-t-il la paroi ? */
  touches(x: number, y: number, r: number): boolean {
    for (const [ax, ay, bx, by] of this.segs) {
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < r + 6) return true;
    }
    return false;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.burn = Math.max(0, this.burn - dt);
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.burn = 0.6;
    const b = h.ballPos();
    h.killBall(b.x, b.y);
  }
}

export class Door extends Entity {
  readonly kind = 'door';
  open = 0;
  readonly seg: SegmentCollider;
  constructor(
    room: number,
    public puzzle: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    /** Passage dérobé : il a l'air d'un pan de mur ordinaire. */
    public secret = false,
    /** Ouverte au départ : l'énigme (ou le levier) la ferme. */
    public startOpen = false,
  ) {
    super(room, (x1 + x2) / 2, (y1 + y2) / 2);
    this.seg = this.own(segment(x1, y1, x2, y2, { thickness: 6, restitution: 0.3 }));
    if (startOpen) {
      this.open = 1;
      this.seg.active = false;
    }
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const want = h.isSolved(this.puzzle) !== this.startOpen;
    if (!want) {
      if (this.open <= 0) return;
      // Elle se referme, mais jamais sur le boulet.
      const b = h.ballPos();
      const s = this.seg;
      const lx = s.bx - s.ax;
      const ly = s.by - s.ay;
      const k = Math.max(0, Math.min(1, ((b.x - s.ax) * lx + (b.y - s.ay) * ly) / (lx * lx + ly * ly || 1)));
      if (Math.hypot(b.x - s.ax - lx * k, b.y - s.ay - ly * k) < b.r + s.thickness + 4) return;
      if (this.open >= 1) {
        h.sfx('gate');
        h.shake(2);
      }
      this.seg.active = true;
      this.open = Math.max(0, this.open - dt * 2.5);
      return;
    }
    if (this.open < 1) {
      if (this.open === 0) {
        h.sfx('gate');
        h.shake(3);
        // Le pan de mur s'effondre.
        if (this.secret) for (let k = 0; k <= 4; k++) h.fx('stone', this.seg.ax + (this.seg.bx - this.seg.ax) * (k / 4), this.seg.ay + (this.seg.by - this.seg.ay) * (k / 4), 6);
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
  /** Passage vers la section suivante franchi : la porte se referme pour de bon. */
  sealed = false;
  readonly seg: SegmentCollider;
  constructor(room: number, ax: number, ay: number, bx: number, by: number, public requires: string | undefined, public startOpen = false) {
    super(room, (ax + bx) / 2, (ay + by) / 2);
    this.seg = this.own(segment(ax, ay, bx, by, { thickness: 5, restitution: 0.4 }));
  }
  get isOpen(): boolean {
    return this.open > 0;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const shouldOpen = !this.sealed && (!this.requires || h.isSolved(this.requires) !== this.startOpen);
    if (!shouldOpen && this.open > 0) {
      // Elle se referme (énigme ou levier qui l'inverse).
      if (this.open >= 1) h.sfx('gate');
      this.open = Math.max(0, this.open - dt * 2);
      this.seg.oneWayNormal = null;
      this.seg.kick = 0;
      this.seg.restitution = 0.4;
      return;
    }
    if (shouldOpen && this.open < 1) {
      if (this.open === 0 && this.requires && this.t > 0.1) {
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

/**
 * Passage vers une nouvelle section, côté salle d'arrivée. Ouvert tant que le
 * boulet ne l'a pas franchi ; dès qu'il est passé, il se referme derrière lui :
 * sur le côté, la trappe complète la pente (le plateau redevient symétrique) ;
 * au centre, l'entonnoir redevient la vidange. La porte du plafond de la
 * salle du dessous est scellée.
 */
export class SectionPassage extends Entity {
  readonly kind = 'passage';
  /** Fermeture (0 → 1), pour l'animation. */
  shut = 0;
  /** Porte du plafond de la salle du dessous. */
  gate: ExitGate | null = null;
  readonly door: SegmentCollider | null;
  constructor(
    room: number,
    public side: 'left' | 'right' | 'center',
    /** Ordonnée monde du haut de la salle d'arrivée. */
    public originY: number,
    /** Ordonnée locale au-dessus de laquelle le boulet est passé. */
    public sealY: number,
    door: [number, number, number, number] | null,
    public sealed: boolean,
  ) {
    super(room, side === 'left' ? 40 : side === 'right' ? 360 : 200, originY + sealY);
    this.door = door ? this.own(segment(door[0], door[1], door[2], door[3], { thickness: 4, restitution: 0.4 })) : null;
    if (sealed) this.shut = 1;
    if (this.door) this.door.active = sealed;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (this.sealed) {
      this.shut = Math.min(1, this.shut + dt * 3);
      return;
    }
    const b = h.ballPos();
    const ly = b.y - this.originY;
    if (b.frozen || ly < 0 || ly > this.sealY) return;
    this.seal();
    h.sfx('gate');
    h.shake(3);
  }
  seal(): void {
    this.sealed = true;
    if (this.door) this.door.active = true;
    if (this.gate) this.gate.sealed = true;
  }
}

export class Portal extends Entity {
  readonly kind = 'portal';
  active = false;
  readonly sensor: CircleCollider;
  constructor(room: number, x: number, y: number, public requires: string | undefined, public startOpen = false) {
    super(room, x, y);
    this.sensor = this.own(circle(x, y, 30, { sensor: true }));
    this.active = !requires || startOpen;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const was = this.active;
    this.active = !this.requires || h.isSolved(this.requires) !== this.startOpen;
    if (this.active && !was && this.requires) {
      h.sfx('portal');
      h.popup('LE PORTAIL S’ÉVEILLE !', this.x, this.y + 70, '#ffd45c');
    }
    this.sensor.active = this.active;
  }
}

/** Phases d'un boss : seuils de PV (fraction) sous lesquels il passe en phase 2, puis 3. */
export const BOSS_PHASES = [2 / 3, 1 / 3];
/** Cadence des attaques selon la phase. */
export const BOSS_TEMPO = [1, 1.3, 1.65];
/** Onde de choc (dès la phase 2) : préparation annoncée, portée, recharge (s). */
export const SLAM_WINDUP = 1.1;
export const SLAM_RANGE = 190;
export const SLAM_CYCLE = 7;
/** Invulnérabilité pendant la colère d'un changement de phase (s). */
export const ENRAGE_TIME = 1.4;

export class BossEntity extends Entity {
  readonly kind = 'boss';
  hp: number;
  readonly body: CircleCollider;
  private readonly x0: number;
  defeated = false;
  hurt = 0;
  /** Phase en cours (1 à 3). */
  phase = 1;
  /** Colère d'un changement de phase : invulnérable, il rugit. */
  enraged = 0;
  /** Onde de choc : >0 pendant la préparation (0 → SLAM_WINDUP), puis l'onde s'étend. */
  slamT = 0;
  /** Rayon de l'onde lancée (0 : aucune). */
  wave = 0;
  private slamClock = 0;
  private sway = 0;
  constructor(room: number, x: number, y: number, public def: BossDef) {
    super(room, x, y);
    this.x0 = x;
    this.hp = def.hp;
    this.body = this.own(circle(x, y, 44, { restitution: 0.5, kick: 520 }));
  }
  /** Cadence des attaques (accélère à chaque phase). */
  get tempo(): number {
    return BOSS_TEMPO[this.phase - 1] ?? 1;
  }
  /** Énigme qui ouvre sa garde pendant la phase en cours. */
  get guard(): string {
    return this.def.phases?.[this.phase - 1] ?? this.def.vulnerableWhen;
  }
  vulnerable(h: Hooks): boolean {
    return h.isSolved(this.guard);
  }
  /** Phase correspondant aux PV restants. */
  protected phaseFor(hp: number): number {
    const k = hp / this.def.hp;
    return 1 + BOSS_PHASES.filter((t) => k <= t).length;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.hurt = Math.max(0, this.hurt - dt);
    this.enraged = Math.max(0, this.enraged - dt);
    const next = this.phaseFor(this.hp);
    if (next > this.phase && this.hp > 0) {
      this.phase = next;
      this.enraged = ENRAGE_TIME;
      this.slamClock = 0;
      this.slamT = 0;
      this.wave = 1;
      h.bossPhase(this);
    }
    this.sway += dt * 0.9 * this.tempo;
    const nx = this.x0 + Math.sin(this.sway) * this.def.sweep;
    this.body.vx = (nx - this.x) / Math.max(dt, 1e-6);
    this.x = this.body.x = nx;
    // Onde de choc : annoncée (l'anneau rougit), puis elle repousse le boulet.
    if (this.wave > 0) {
      this.wave += dt * 520;
      const b = h.ballPos();
      const dx = b.x - this.x;
      const dy = b.y - this.y;
      const d = Math.hypot(dx, dy) || 1;
      if (Math.abs(d - this.wave) < 18 && d < SLAM_RANGE + 20) {
        h.pushBall((dx / d) * 760, (dy / d) * 760);
        h.ballHit(b.x, b.y);
        h.popup('BOUM !', b.x, b.y - 30, '#ff8a6a');
        this.wave = SLAM_RANGE + 40;
      }
      if (this.wave > SLAM_RANGE + 30) this.wave = 0;
    }
    if (this.phase < 2) return;
    if (this.slamT > 0) {
      this.slamT += dt;
      if (this.slamT >= SLAM_WINDUP) {
        this.slamT = 0;
        this.wave = 1;
        h.sfx('break', 1);
        h.shake(6);
        h.fx('stone', this.x, this.y + 40, 16);
      }
      return;
    }
    this.slamClock += dt * this.tempo;
    if (this.slamClock >= SLAM_CYCLE) {
      this.slamClock = 0;
      this.slamT = 0.0001;
      h.sfx('tick', 1);
    }
  }
  /** Point faible (dès la phase 2) : le ventre, touché par en dessous. */
  weakSpot(c: Contact): boolean {
    return this.phase >= 2 && c.ny > 0.6;
  }
  /** Coup qui rebondit sur un boss en colère (changement de phase). */
  protected shrug(h: Hooks): boolean {
    if (this.enraged <= 0) return false;
    h.sfx('clank');
    h.fx('spark', this.x, this.y + 30, 6);
    return true;
  }
  override onHit(c: Contact, h: Hooks): void {
    this.flash = 0.2;
    if (this.shrug(h)) return;
    if (!this.vulnerable(h)) {
      h.sfx('clank');
      h.fx('spark', this.x, this.y + 30, 6);
      h.score(50, this.x, this.y + 50);
      return;
    }
    this.cooldown = 0.35;
    this.hurt = 0.4;
    let d = h.damage() > 1 ? 2 : 1;
    if (this.weakSpot(c)) {
      d *= 2;
      h.popup('CRITIQUE !', this.x, this.y + 70, '#ffd45c');
    }
    this.hp = Math.max(0, this.hp - d);
    h.sfx('bossHit');
    h.fx('stone', this.x, this.y, 20);
    h.shake(8);
    h.hitstop(0.1);
    h.score(2500, this.x, this.y - 50, { comboGain: 3 });
    if (this.hp <= 0) this.defeat(h);
  }
  protected defeat(h: Hooks): void {
    this.defeated = true;
    this.kill();
    h.fx('free', this.x, this.y, 50);
    h.freeBoulet(this.def.bouletId, this.x, this.y, this.def.rewardKnight);
    h.bossDefeated(this);
  }
}

// ————————————————————————————————————— Médiéval

/** Durée de la brûlure d'un ennemi frappé par un boulet en feu. */
export const BURN_TIME = 3;

/**
 * Ennemi à points de vie. Chaque coup retire autant de PV que le
 * multiplicateur de combo (doublé si le boulet est en feu) ; un boulet en feu
 * l'enflamme aussi : il brûle encore quelques secondes. Renversé, il compte
 * pour l'énigme qui porte son id.
 */
export abstract class Enemy extends Entity {
  hp: number;
  readonly maxHp: number;
  /** Renversé, il se relève au bout de `respawn` secondes (0 : jamais). */
  respawn = 0;
  /** Secondes passées à terre. */
  down = 0;
  hurt = 0;
  /** Secondes de brûlure restantes. */
  burn = 0;
  private burnTick = 0;
  readonly body: CircleCollider;
  constructor(room: number, x: number, y: number, public id: string, hp: number, r: number, kick: number) {
    super(room, x, y);
    this.hp = this.maxHp = hp;
    this.body = this.own(circle(x, y, r, { restitution: 0.5, kick }));
  }
  /** Points rapportés au renversement. */
  protected abstract readonly bounty: number;
  /** Il se relève, tous ses PV retrouvés. */
  revive(): void {
    this.alive = true;
    this.hp = this.maxHp;
    this.down = 0;
    this.burn = 0;
    for (const c of this.colliders) c.active = true;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.burn > 0) {
      this.burn = Math.max(0, this.burn - dt);
      this.burnTick += dt;
      if (this.burnTick >= 1) {
        this.burnTick -= 1;
        this.wound(1, h, true);
      }
      if (Math.random() < dt * 12) h.fx('ember', this.x + (Math.random() - 0.5) * 20, this.y - 10, 1);
    }
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.2;
    this.cooldown = 0.25;
    const hot = h.isHot();
    if (hot && this.burn <= 0) h.popup('EN FEU !', this.x, this.y - 48, '#ff8a2a');
    if (hot) this.burn = BURN_TIME;
    this.wound(h.enemyDamage(), h, false);
  }
  protected wound(d: number, h: Hooks, fromBurn: boolean): void {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - d);
    this.hurt = 0.3;
    h.popup(`-${d}`, this.x + (Math.random() - 0.5) * 16, this.y - 30, fromBurn ? '#ff8a2a' : d >= 5 ? '#ff5a5a' : '#fff2b0');
    if (!fromBurn) {
      h.sfx('armor', Math.min(1, 0.5 + d / 10));
      h.fx('spark', this.x, this.y, 6 + d * 2);
      h.shake(2 + Math.min(6, d));
    } else h.sfx('burn', 0.5);
    if (this.hp > 0) {
      if (!fromBurn) h.score(150 * d, this.x, this.y - 50);
      return;
    }
    this.kill();
    h.score(this.bounty, this.x, this.y - 30, { comboGain: 3 });
    h.fx('stone', this.x, this.y, 20);
    h.fx('spark', this.x, this.y, 20);
    h.shake(7);
    h.hitstop(0.08);
    h.sfx('break', 1);
    h.targetHit(this.id);
  }
}

/** Soldat : il patrouille d'un mur à l'autre et renvoie le boulet. */
export class Guard extends Enemy {
  readonly kind = 'guard';
  protected readonly bounty = 1500;
  private readonly x0: number;
  /** Sens de marche (pour le rendu). */
  dir = 1;
  constructor(room: number, x: number, y: number, id: string, public dx: number, public period: number, hp: number) {
    super(room, x, y, id, hp, 19, 460);
    this.x0 = x;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const nx = this.x0 + Math.sin((this.t / this.period) * Math.PI * 2) * this.dx;
    this.body.vx = (nx - this.x) / Math.max(dt, 1e-6);
    if (Math.abs(nx - this.x) > 1e-4) this.dir = nx > this.x ? 1 : -1;
    this.x = this.body.x = nx;
  }
}

/** Portée du coup d'épée (centre du chevalier → centre du boulet). */
export const SWORD_REACH = 88;
export const SWORD_WINDUP = 0.3;

/**
 * Chevalier à l'épée : il patrouille, et quand le boulet passe à portée il
 * lève l'épée (on a le temps de le voir venir) puis frappe : le boulet part
 * n'importe où, très vite.
 */
export class Swordsman extends Enemy {
  readonly kind = 'swordsman';
  protected readonly bounty = 3000;
  private readonly x0: number;
  private walk = 0;
  dir = 1;
  /** 'walk' → 'windup' (épée levée) → 'swing' → 'rest'. */
  state: 'walk' | 'windup' | 'swing' | 'rest' = 'walk';
  stateT = 0;
  /** Angle du coup (pour le rendu de la trainée). */
  swingDir = 1;
  private struck = false;
  constructor(room: number, x: number, y: number, id: string, public dx: number, hp: number) {
    super(room, x, y, id, hp, 21, 320);
    this.x0 = x;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const b = h.ballPos();
    const d = Math.hypot(b.x - this.x, b.y - this.y);
    this.stateT += dt;
    if (this.state === 'walk') {
      this.walk += dt;
      const nx = this.x0 + Math.sin(this.walk * 0.9) * this.dx;
      this.body.vx = (nx - this.x) / Math.max(dt, 1e-6);
      if (Math.abs(nx - this.x) > 1e-4) this.dir = nx > this.x ? 1 : -1;
      this.x = this.body.x = nx;
      if (d < SWORD_REACH + 30 && this.stateT > 0.12) {
        this.state = 'windup';
        this.stateT = 0;
        this.dir = b.x >= this.x ? 1 : -1;
        h.sfx('sword', 0.4);
      }
      return;
    }
    this.body.vx = 0;
    if (this.state === 'windup') {
      this.dir = b.x >= this.x ? 1 : -1;
      if (this.stateT >= SWORD_WINDUP) {
        this.state = 'swing';
        this.stateT = 0;
        this.struck = false;
        this.swingDir = this.dir;
        h.sfx('sword', 1);
      }
      return;
    }
    if (this.state === 'swing') {
      if (!this.struck && d < SWORD_REACH) {
        this.struck = true;
        // Coup anarchique : n'importe quelle direction vers le haut ou le côté.
        const a = -Math.PI * (0.05 + Math.random() * 0.9);
        const v = 1000 + Math.random() * 500;
        h.pushBall(Math.cos(a) * v, Math.sin(a) * v);
        h.ballHit(b.x, b.y);
        h.popup('TCHAC !', b.x, b.y - 30, '#e8eef8');
        h.fx('spark', b.x, b.y, 14);
        h.shake(6);
        h.hitstop(0.06);
      }
      if (this.stateT >= 0.2) {
        this.state = 'rest';
        this.stateT = 0;
      }
      return;
    }
    if (this.stateT >= 0.55) {
      this.state = 'walk';
      this.stateT = 0;
    }
  }
}

export interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
}

export const BOLT_SPEED = 480;

/**
 * Arbalétrier : posté en hauteur, il vise le boulet puis tire un carreau.
 * Le carreau qui touche le boulet le dévie violemment dans sa direction.
 */
export class Crossbowman extends Enemy {
  readonly kind = 'crossbow';
  protected readonly bounty = 1200;
  bolts: Bolt[] = [];
  /** Visée en cours (0..1), pour le rendu de la ligne de mire. */
  aim = 0;
  aimX = 0;
  aimY = 0;
  private clock: number;
  constructor(room: number, x: number, y: number, id: string, public period: number, hp: number) {
    super(room, x, y, id, hp, 17, 300);
    this.clock = period * 0.5;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const b = h.ballPos();
    this.clock += dt;
    const aimStart = this.period - 0.7;
    this.aim = this.clock > aimStart ? (this.clock - aimStart) / 0.7 : 0;
    if (this.aim > 0) {
      this.aimX = b.x;
      this.aimY = b.y;
    }
    if (this.clock >= this.period) {
      this.clock = 0;
      const dx = b.x - this.x;
      const dy = b.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 30 && d < 520) {
        this.bolts.push({ x: this.x, y: this.y, vx: (dx / d) * BOLT_SPEED, vy: (dy / d) * BOLT_SPEED, t: 0 });
        h.sfx('bolt', 0.8);
      }
    }
    for (const q of this.bolts) {
      q.t += dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (Math.hypot(q.x - b.x, q.y - b.y) < b.r + 5) {
        q.t = 99;
        h.pushBall(q.vx * 1.6 + (Math.random() - 0.5) * 200, q.vy * 1.6);
        h.ballHit(b.x, b.y);
        h.popup('AÏE !', b.x, b.y - 30, '#ff9a8a');
        h.fx('spark', b.x, b.y, 10);
        h.shake(3);
        h.sfx('clank', 0.8);
      }
    }
    this.bolts = this.bolts.filter((q) => q.t < 1.4 && q.x > 20 && q.x < 380);
  }
  override kill(): void {
    super.kill();
    this.bolts = [];
  }
}

/** Bouton mural : un coup ouvre la herse latérale qui porte son id. */
/** Préparation visible d'un sort de mage (s), puis vol du sortilège jusqu'aux flippers. */
export const MAGE_CHARGE = 1.3;
export const MAGE_BOLT = 0.45;

/**
 * Mage : il flotte de ±dx et, toutes les `period` secondes, prépare un sort
 * (son bâton s'illumine) puis le lance sur les flippers : gel (ils ralentissent)
 * ou confusion (gauche et droite inversées). Frappé pendant la préparation, il
 * perd son sort ; renversé, le sort se dissipe.
 */
export class Mage extends Enemy {
  readonly kind = 'mage';
  protected readonly bounty = 2500;
  private readonly x0: number;
  dir = 1;
  /** Temps dans le cycle du sort. */
  clock: number;
  /** Préparation (0..1) ; vol du sortilège (0..1, -1 : aucun). */
  charge = 0;
  bolt = -1;
  constructor(room: number, x: number, y: number, id: string, public spell: MageSpell, public dx: number, public period: number, public duration: number, hp: number) {
    super(room, x, y, id, hp, 18, 420);
    this.x0 = x;
    // Premier sort après un moment, pour laisser le temps d'entrer dans la salle.
    this.clock = -1.5;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (this.dx) {
      const nx = this.x0 + Math.sin((this.t / 6) * TAU) * this.dx;
      this.body.vx = (nx - this.x) / Math.max(dt, 1e-6);
      if (Math.abs(nx - this.x) > 1e-4) this.dir = nx > this.x ? 1 : -1;
      this.x = this.body.x = nx;
    }
    if (this.bolt >= 0) {
      this.bolt += dt / MAGE_BOLT;
      if (this.bolt >= 1) {
        this.bolt = -1;
        h.curse(this);
      }
    }
    // Il ne prépare son sort que si le boulet joue dans sa salle (pas dans le canon).
    if (!h.near(this.room) || h.ballPos().frozen) {
      this.charge = 0;
      return;
    }
    this.clock += dt;
    const start = this.period - MAGE_CHARGE;
    if (this.clock >= start) {
      if (this.charge === 0) h.sfx('zap', 0.4);
      this.charge = Math.min(1, (this.clock - start) / MAGE_CHARGE);
      if (Math.random() < dt * 18) h.fx(this.spell === 'frost' ? 'water' : 'warp', this.x + this.dir * 16, this.y - 30, 1);
    }
    if (this.clock >= this.period) {
      this.clock = 0;
      this.charge = 0;
      this.bolt = 0;
      h.sfx('warp', 0.6);
    }
  }
  override onHit(c: Contact, h: Hooks): void {
    if (this.charge > 0) {
      this.charge = 0;
      this.clock = Math.min(this.clock, 0);
      h.popup('SORT ROMPU !', this.x, this.y - 54, '#ffffff');
    }
    super.onHit(c, h);
  }
}

export class GateButton extends Entity {
  readonly kind = 'gateButton';
  pressed = false;
  constructor(room: number, x: number, y: number, public id: string) {
    super(room, x, y);
    this.own(circle(x, y, 15, { restitution: 0.5, kick: 320, kickThreshold: 40 }));
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.3;
    if (this.pressed) return;
    this.pressed = true;
    h.openGate(this.id);
    h.sfx('lever', 1);
    h.score(300, this.x, this.y - 26);
    h.fx('spark', this.x, this.y, 10);
  }
}

/** Herse dans le mur latéral : elle se lève quand son bouton est frappé. */
export class SideGate extends Entity {
  readonly kind = 'sideGate';
  /** 0 = baissée, 1 = levée. */
  open = 0;
  opening = false;
  constructor(room: number, public id: string, public side: 'left' | 'right', y: number) {
    super(room, side === 'left' ? 20 : 380, y);
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (this.opening) this.open = Math.min(1, this.open + dt * 1.4);
  }
}

/** Clé tombée du cou d'un geôlier : le boulet la ramasse, la porte s'ouvre. */
export class KeyPickup extends Entity {
  readonly kind = 'keyPickup';
  readonly sensor: CircleCollider;
  /** Temps depuis la chute (animation). */
  shown = false;
  constructor(room: number, x: number, y: number, public id: string) {
    super(room, x, y);
    this.sensor = this.own(circle(x, y, 18, { sensor: true }));
    this.alive = false;
    this.sensor.active = false;
  }
  drop(x: number, y: number): void {
    this.x = this.sensor.x = x;
    this.y = this.sensor.y = y;
    this.alive = true;
    this.sensor.active = true;
    this.shown = true;
    this.t = 0;
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.kill();
    h.sfx('key', 1);
    h.fx('gold', this.x, this.y, 18);
    h.popup('CLÉ !', this.x, this.y - 30, '#ffd45c');
    h.score(800, this.x, this.y - 50, { comboGain: 2 });
    h.targetHit(this.id);
  }
}

/**
 * Geôlier : enfermé derrière une herse latérale, il sort quand on frappe le
 * bouton, puis arpente la salle en long et en large. Il porte une clé au cou :
 * renversé, il la lâche.
 */
export class Roamer extends Enemy {
  readonly kind = 'roamer';
  protected readonly bounty = 2500;
  released: boolean;
  vx: number;
  vy: number;
  dir = 1;
  /** Clé lâchée à sa chute. */
  keyItem: KeyPickup | null = null;
  /** Entrée en scène : il quitte la herse avant de rôder. */
  private entering = 0;
  constructor(
    room: number,
    x: number,
    y: number,
    id: string,
    hp: number,
    public speed: number,
    public zone: { x0: number; y0: number; x1: number; y1: number },
    /** Herse qui le retient (null : libre dès le départ). */
    public gateId: string | null,
  ) {
    const caged = gateId !== null;
    super(room, x, y, id, hp, 22, 420);
    this.released = !caged;
    if (caged) this.body.active = false;
    const a = Math.random() * Math.PI * 2;
    this.vx = Math.cos(a) * speed;
    this.vy = Math.sin(a) * speed;
  }
  release(): void {
    if (this.released || !this.alive) return;
    this.released = true;
    this.body.active = true;
    this.entering = 0.9;
    // Il sort en biais, puis rebondit d'un bord à l'autre de sa zone.
    const cx = (this.zone.x0 + this.zone.x1) / 2;
    const a = (0.45 + Math.random() * 0.35) * (Math.random() < 0.5 ? -1 : 1);
    this.vx = Math.sign(cx - this.x) * Math.cos(a) * this.speed;
    this.vy = Math.sin(a) * this.speed;
  }
  override update(dt: number, h: Hooks): void {
    if (!this.released) {
      this.t += dt;
      return;
    }
    super.update(dt, h);
    if (this.entering > 0) this.entering -= dt;
    if (this.entering <= 0) {
      // Petits changements de cap : il ne suit jamais deux fois le même chemin.
      const turn = (Math.random() - 0.5) * dt * 2.2;
      const c = Math.cos(turn);
      const sn = Math.sin(turn);
      [this.vx, this.vy] = [this.vx * c - this.vy * sn, this.vx * sn + this.vy * c];
      const z = this.zone;
      if (this.x < z.x0 && this.vx < 0) this.vx = -this.vx;
      if (this.x > z.x1 && this.vx > 0) this.vx = -this.vx;
      if (this.y < z.y0 && this.vy < 0) this.vy = -this.vy;
      if (this.y > z.y1 && this.vy > 0) this.vy = -this.vy;
    }
    if (Math.abs(this.vx) > 1) this.dir = this.vx > 0 ? 1 : -1;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.body.x = this.x;
    this.body.y = this.y;
    this.body.vx = this.vx;
    this.body.vy = this.vy;
  }
  override kill(): void {
    super.kill();
    if (this.keyItem && !this.keyItem.shown) this.keyItem.drop(this.x, Math.min(this.y, 470 + this.keyRoomY));
  }
  /** Origine verticale de la salle (pour garder la clé à portée). */
  keyRoomY = 0;
}

/** Souffle du dragon : cycle, attente, durée et portée. */
export const BREATH_CYCLE = 5;
export const BREATH_WINDUP = 0.8;
export const BREATH_TIME = 1.6;
export const BREATH_LEN = 300;
export const BREATH_HALF_ANGLE = 0.42;

/**
 * Le Dragon d'Airain : ses écailles de bronze ne craignent que le feu. Il
 * souffle régulièrement un cône de flammes vers le bas ; le boulet qui le
 * traverse ressort en feu, prêt à frapper. Ses PV fondent avec le combo.
 */
export class DragonBoss extends BossEntity {
  /** Phase du souffle : 0 au repos, >0 pendant la préparation et le jet. */
  breathT = 0;
  private cycle = 0;
  get breathing(): boolean {
    return this.breathT > BREATH_WINDUP;
  }
  /** Le feu de son souffle l'entame ; renverser sa garde aussi. */
  override vulnerable(h: Hooks): boolean {
    return h.isHot() || super.vulnerable(h);
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.cycle += dt * this.tempo;
    if (this.cycle >= BREATH_CYCLE) {
      this.cycle = 0;
      this.breathT = 0.0001;
      h.sfx('forge', 0.6);
    }
    if (this.breathT > 0) {
      this.breathT += dt;
      if (this.breathT > BREATH_WINDUP + BREATH_TIME) this.breathT = 0;
    }
    if (!this.breathing) return;
    if (Math.random() < dt * 30) h.fx('ember', this.x + (Math.random() - 0.5) * 60, this.y + 60 + Math.random() * 180, 1);
    const b = h.ballPos();
    const dx = b.x - this.x;
    const dy = b.y - (this.y + 30);
    const d = Math.hypot(dx, dy);
    if (d < BREATH_LEN && dy > 0 && Math.abs(Math.atan2(dx, dy)) < BREATH_HALF_ANGLE) h.heatBall();
  }
  override onHit(c: Contact, h: Hooks): void {
    this.flash = 0.2;
    if (this.shrug(h)) return;
    if (!this.vulnerable(h)) {
      h.sfx('clank');
      h.fx('spark', this.x, this.y + 30, 6);
      h.score(50, this.x, this.y + 50);
      if (this.cooldown <= 0) h.popup('SA GARDE OU LE FEU !', this.x, this.y + 70, '#ffb050');
      this.cooldown = 0.6;
      return;
    }
    this.cooldown = 0.3;
    this.hurt = 0.4;
    let d = h.enemyDamage();
    if (this.weakSpot(c)) {
      d *= 2;
      h.popup('CRITIQUE !', this.x, this.y + 70, '#ffd45c');
    }
    this.hp = Math.max(0, this.hp - d);
    h.popup(`-${d}`, this.x + (Math.random() - 0.5) * 30, this.y - 50, d >= 5 ? '#ff5a5a' : '#fff2b0');
    h.sfx('bossHit');
    h.fx('ember', this.x, this.y, 20);
    h.shake(8);
    h.hitstop(0.1);
    h.score(400 * d, this.x, this.y - 50, { comboGain: 2 });
    if (this.hp <= 0) this.defeat(h);
  }
}

// ————————————————————————————————————— Cité Vapeur

/** Cycle d'un appareil intermittent : au repos, il prévient, puis il agit. */
export type CycleState = 'idle' | 'warn' | 'on';

/** Avertissement avant qu'un jet, une bulle ou une barrière ne s'allume (s). */
export const CYCLE_WARN = 0.6;

function cycleState(t: number, period: number, on: number, phase: number): { state: CycleState; k: number } {
  const p = (((t + phase) % period) + period) % period;
  const off = period - on;
  if (p >= off) return { state: 'on', k: (p - off) / on };
  if (p >= off - CYCLE_WARN) return { state: 'warn', k: (p - (off - CYCLE_WARN)) / CYCLE_WARN };
  return { state: 'idle', k: p / Math.max(0.01, off - CYCLE_WARN) };
}

/** Vecteur unitaire d'une direction de flux. */
function flowVec(dir: FlowDir): { x: number; y: number } {
  return dir === 'up' ? { x: 0, y: -1 } : dir === 'down' ? { x: 0, y: 1 } : dir === 'left' ? { x: -1, y: 0 } : { x: 1, y: 0 };
}

/**
 * Jet de vapeur : une grille au sol qui siffle, puis souffle un panache qui
 * projette le boulet. On le voit venir : il fume et siffle avant de souffler.
 */
export class SteamVent extends Entity {
  readonly kind = 'steamVent';
  state: CycleState = 'idle';
  /** Avancement dans l'état courant (0..1). */
  k = 0;
  readonly dx: number;
  readonly dy: number;
  constructor(
    room: number,
    public x0: number,
    public y0: number,
    public x1: number,
    public y1: number,
    public dir: FlowDir,
    public period: number,
    public on: number,
    public phase: number,
    public power: number,
  ) {
    super(room, (x0 + x1) / 2, (y0 + y1) / 2);
    const v = flowVec(dir);
    this.dx = v.x;
    this.dy = v.y;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const was = this.state;
    const c = cycleState(this.t, this.period, this.on, this.phase);
    this.state = c.state;
    this.k = c.k;
    if (this.state === 'on' && was !== 'on' && h.near(this.room)) h.sfx('steam', 0.7);
    if (this.state !== 'on') return;
    const b = h.ballPos();
    if (b.x < this.x0 || b.x > this.x1 || b.y < this.y0 || b.y > this.y1) return;
    const g = h.gravity();
    // Le panache porte le boulet : la gravité est compensée dans son sens.
    const lift = this.dy < 0 ? g : this.dy === 0 ? g * 0.85 : 0;
    h.accelBall(this.dx * this.power, this.dy * this.power - lift);
    if (Math.random() < dt * 20) h.fx('steam', b.x, b.y + 8, 1);
  }
}

/** Rayon de l'embouchure d'un tube pneumatique. */
export const PIPE_RADIUS = 17;

/**
 * Bouche de tube pneumatique : elle aspire le boulet, qui file dans le tube et
 * ressort par la bouche jumelle, propulsé dans la direction de son bec.
 */
export class PipeMouth extends Entity {
  readonly kind = 'pipe';
  readonly sensor: CircleCollider;
  readonly out: number;
  /** Repos après un passage : la bouche ne reprend pas aussitôt le boulet. */
  rest = 0;
  /** Coudes du tube vers `to` (monde). */
  via: number[] = [];
  constructor(room: number, x: number, y: number, public id: string, outDeg: number, public power: number, public to: string | null) {
    super(room, x, y);
    this.out = (outDeg * Math.PI) / 180;
    this.sensor = this.own(circle(x, y, PIPE_RADIUS * 0.7, { sensor: true }));
    // Une simple sortie n'aspire rien.
    if (!to) this.sensor.active = false;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.rest = Math.max(0, this.rest - dt);
  }
  override onHit(_c: Contact, h: Hooks): void {
    if (this.rest > 0 || !this.to) return;
    h.enterPipe(this);
  }
}

/** Abscisse d'une bouche de tuyau mural (côté gauche ; à droite : 400 - x). */
export const WALL_PIPE_X = 27;
/** Ordonnée locale d'une bouche au plafond. */
export const CEILING_PIPE_Y = 27;
/** Vitesse de sortie d'un tuyau mural. */
export const WALL_PIPE_EXIT = 1150;
/** Rayon de capture d'une bouche murale. */
export const WALL_PIPE_SENSOR = 18;
/** Demi-hauteur du jet d'un tuyau mural cracheur. */
export const WALL_STEAM_HALF = 30;

/**
 * Tuyau mural, de part et d'autre du terrain :
 *  - ouvert : il avale le boulet, qui ressort par son jumeau de l'autre côté ;
 *  - cracheur : il souffle ponctuellement un jet de vapeur à l'horizontale ;
 *  - aspirant : il aspire ponctuellement l'air et attire le boulet.
 */
export class WallPipe extends PipeMouth {
  state: CycleState = 'idle';
  /** Avancement dans l'état courant (0..1). */
  k = 0;
  /** Sens vers le terrain (+1 depuis le mur gauche, -1 depuis le droit, 0 au plafond). */
  readonly dirX: number;
  /** Direction de la bouche (radians) : vers le terrain. */
  readonly angle: number;
  constructor(
    room: number,
    public side: 'left' | 'right' | 'top' | 'free',
    x: number,
    y: number,
    id: string,
    public mode: 'open' | 'steam' | 'suck',
    to: string | null,
    public period: number,
    public onTime: number,
    public phase: number,
    power: number,
    public reach: number,
    angleDeg = 0,
  ) {
    super(room, x, y, id, side === 'left' ? -14 : side === 'right' ? 194 : side === 'top' ? 90 : angleDeg, power, to);
    this.angle = side === 'left' ? 0 : side === 'right' ? Math.PI : side === 'top' ? Math.PI / 2 : (angleDeg * Math.PI) / 180;
    this.dirX = side === 'left' ? 1 : side === 'right' ? -1 : side === 'top' ? 0 : Math.cos(this.angle);
    // Sur le terrain, le corps du tuyau est solide (derrière la bouche).
    if (side === 'free') this.own(circle(x - Math.cos(this.angle) * 16, y - Math.sin(this.angle) * 16, 14, { restitution: 0.45 }));
    // Une bouche murale avale tout ce qui longe ou frappe le mur à sa hauteur.
    this.sensor.r = WALL_PIPE_SENSOR;
    if (mode !== 'open') this.sensor.active = false;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (this.mode === 'open') return;
    const was = this.state;
    const c = cycleState(this.t, this.period, this.onTime, this.phase);
    this.state = c.state;
    this.k = c.k;
    const on = this.state === 'on';
    if (this.mode === 'suck') this.sensor.active = on && !!this.to;
    if (on && was !== 'on' && h.near(this.room)) h.sfx('steam', this.mode === 'steam' ? 0.7 : 0.35);
    if (!on) return;
    const b = h.ballPos();
    const g = h.gravity();
    if (this.mode === 'steam') {
      // Le jet part de la bouche, dans sa direction, sur `reach` pixels.
      const ux = Math.cos(this.angle);
      const uy = Math.sin(this.angle);
      const rx = b.x - this.x;
      const ry = b.y - this.y;
      const d = rx * ux + ry * uy;
      if (this.side !== 'free' && this.side !== 'top') {
        if (d < -b.r || d > this.reach || Math.abs(b.y - this.y) > WALL_STEAM_HALF + b.r) return;
        h.accelBall(this.dirX * this.power, -g * 0.85);
      } else {
        if (d < -b.r || d > this.reach || Math.abs(rx * uy - ry * ux) > WALL_STEAM_HALF + b.r) return;
        // Le panache porte le boulet : la gravité est compensée, sauf s'il souffle vers le bas.
        h.accelBall(ux * this.power, uy * this.power - (uy < 0.3 ? g * 0.85 : 0));
      }
      if (Math.random() < dt * 20) h.fx('steam', b.x, b.y, 1);
      return;
    }
    // Aspiration : le boulet est attiré vers la bouche, d'autant plus qu'il est proche.
    const dx = this.x - b.x;
    const dy = this.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d > this.reach || d < 1) return;
    const f = this.power * (0.35 + 0.65 * (1 - d / this.reach));
    h.accelBall((dx / d) * f, (dy / d) * f - g * 0.6);
    if (Math.random() < dt * 14) h.fx('steam', b.x, b.y, 1);
  }
  override onHit(c: Contact, h: Hooks): void {
    if (this.mode === 'steam' || (this.mode === 'suck' && this.state !== 'on')) return;
    super.onHit(c, h);
  }
}

/** Bords du plateau (murs latéraux). */
const TRACK_L = 20;
const TRACK_R = 380;

/** Engrenage : rayon des dents (cercles) et profondeur des creux. */
export const GEAR_TOOTH = 11;
export const GEAR_DEPTH = 29;

/**
 * Engrenage solide : ses dents tournent et repoussent le boulet ; ses creux
 * l'accueillent. Le boulet qui s'y loge reste coincé et tourne avec lui
 * jusqu'à ce que le joueur appuie sur ÉJECTER. Des pièces dorment dans les creux.
 */
export class Gear extends Entity {
  readonly kind = 'gear';
  angle = 0;
  /** Repos après une éjection : il ne reprend pas aussitôt le boulet. */
  rest = 0;
  readonly hub: CircleCollider;
  readonly teethC: CircleCollider[] = [];
  constructor(
    room: number,
    x: number,
    y: number,
    /** Rayon en bout de dents. */
    public r: number,
    public teeth: number,
    /** Tours par seconde (négatif : sens inverse). */
    public speed: number,
    /** Pièces logées dans les creux (indice du creux). */
    public coins: { coin: Coin; slot: number }[],
  ) {
    super(room, x, y);
    this.hub = this.own(circle(x, y, this.hubR, { restitution: 0.3, kick: 0 }));
    for (let i = 0; i < teeth; i++) this.teethC.push(this.own(circle(x, y, GEAR_TOOTH, { restitution: 0.5, kick: 0 })));
    this.place(0);
  }
  /** Rayon du moyeu (fond des creux). */
  get hubR(): number {
    return this.r - GEAR_DEPTH;
  }
  /** Distance au centre d'un boulet logé dans un creux. */
  get slotR(): number {
    return this.hubR + 13;
  }
  /** Angle (monde) du creux `i`, entre deux dents. */
  slotAngle(i: number): number {
    return this.angle + ((i + 0.5) / this.teeth) * Math.PI * 2;
  }
  /** Vitesse angulaire (rad/s). */
  get omega(): number {
    return this.speed * Math.PI * 2;
  }
  private place(dt: number): void {
    const w = this.omega;
    const rr = this.r - GEAR_TOOTH;
    this.teethC.forEach((c, i) => {
      const a = this.angle + (i / this.teeth) * Math.PI * 2;
      const nx = this.x + Math.cos(a) * rr;
      const ny = this.y + Math.sin(a) * rr;
      c.vx = dt > 0 ? -Math.sin(a) * rr * w : 0;
      c.vy = dt > 0 ? Math.cos(a) * rr * w : 0;
      c.x = nx;
      c.y = ny;
    });
    for (const c of this.coins) {
      if (!c.coin.alive) continue;
      const a = this.slotAngle(c.slot);
      c.coin.moveTo(this.x + Math.cos(a) * this.slotR, this.y + Math.sin(a) * this.slotR);
    }
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.rest = Math.max(0, this.rest - dt);
    this.angle += this.omega * dt;
    this.place(dt);
    if (this.rest > 0) return;
    // Le boulet descendu au fond d'un creux s'y coince ; poussé hors du terrain
    // par une dent (engrenage à cheval sur un bord), il est repris dans un creux.
    const b = h.ballPos();
    const d = Math.hypot(b.x - this.x, b.y - this.y);
    const out = b.x < TRACK_L + 2 || b.x > TRACK_R - 2;
    if (d < this.slotR + 4 || (out && d < this.r + b.r)) h.catchGear(this);
  }
}

/** Train : longueur des voitures, écart entre elles, demi-largeur. */
export const TRAIN_CAR = 58;
export const TRAIN_GAP = 10;
export const TRAIN_HALF = 17;
export const TRAIN_CARS = 4;

export interface TrainCar {
  /** Distance du nez de la voiture à celui de la locomotive. */
  off: number;
  seg: SegmentCollider;
  loco: boolean;
  cargo: boolean;
  hp: number;
  alive: boolean;
  flash: number;
  /** Centre de la voiture (monde), visible ou non. */
  cx: number;
  cy: number;
  visible: boolean;
}

/**
 * Train vu de dessus : il entre par la gauche sur la voie du haut, sort à
 * droite, réapparaît à droite sur la voie du bas et repart vers la gauche.
 * Un wagon emporte un boulet : il faut le détruire.
 */
export class Train extends Entity {
  readonly kind = 'train';
  readonly cars: TrainCar[] = [];
  /** Avance du nez de la locomotive depuis l'entrée (px) ; < 0 : à l'arrêt hors de l'écran. */
  head = -1;
  /** Voie courante : 0 en haut (vers la droite), 1 en bas (vers la gauche). */
  track: 0 | 1 = 1;
  private clock: number;
  readonly maxHp: number;
  /** Boulet déjà sauvé : le wagon renferme une vie bonus. */
  life = false;
  private cool = 0;
  constructor(
    room: number,
    /** Voies du haut et du bas (monde). */
    public yTop: number,
    public yBottom: number,
    public bouletId: string | null,
    hp: number,
    /** Attente hors de l'écran entre deux passages. */
    public period: number,
    public speed: number,
  ) {
    super(room, (TRACK_L + TRACK_R) / 2, (yTop + yBottom) / 2);
    this.maxHp = hp;
    for (let i = 0; i < TRAIN_CARS; i++) {
      const cargo = i === 2 && bouletId !== null;
      this.cars.push({
        off: i * (TRAIN_CAR + TRAIN_GAP),
        seg: this.own(segment(0, yTop, 0, yTop, { thickness: TRAIN_HALF, restitution: 0.45, kick: 0 })),
        loco: i === 0,
        cargo,
        hp: cargo ? hp : 0,
        alive: true,
        flash: 0,
        cx: -999,
        cy: yTop,
        visible: false,
      });
    }
    this.clock = period - 1.5;
    this.place();
  }
  get length(): number {
    return TRAIN_CARS * TRAIN_CAR + (TRAIN_CARS - 1) * TRAIN_GAP;
  }
  /** Sens de marche sur la voie courante. */
  get dir(): 1 | -1 {
    return this.track === 0 ? 1 : -1;
  }
  get trackY(): number {
    return this.track === 0 ? this.yTop : this.yBottom;
  }
  /** La voie où le train va surgir (pendant le signal). */
  get nextTrack(): 0 | 1 {
    return this.head < 0 ? (this.track === 0 ? 1 : 0) : this.track;
  }
  /** Le train va surgir : le signal clignote. */
  get warning(): boolean {
    return this.head < 0 && this.clock > this.period - 1.5;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.cool = Math.max(0, this.cool - dt);
    for (const c of this.cars) c.flash = Math.max(0, c.flash - dt);
    if (this.head < 0) {
      this.clock += dt;
      if (this.clock >= this.period) {
        this.clock = 0;
        this.head = 0;
        this.track = this.track === 0 ? 1 : 0;
        if (h.near(this.room)) h.sfx('steam', 0.6);
      }
    } else {
      this.head += this.speed * dt;
      const l = this.cars[0]!;
      if (l.visible && Math.random() < dt * 8) h.fx('steam', l.cx - this.dir * 14, l.cy, 1);
      if (this.head > TRACK_R - TRACK_L + this.length) this.head = -1;
    }
    this.place();
  }
  /** Place les voitures ; seules les parties sur le plateau sont solides. */
  private place(): void {
    const y = this.trackY;
    for (const c of this.cars) {
      const nose = this.head - c.off;
      // Étendue de la voiture en x (monde).
      const lo = this.dir > 0 ? TRACK_L + nose - TRAIN_CAR : TRACK_R - nose;
      const hi = lo + TRAIN_CAR;
      c.cx = (lo + hi) / 2;
      c.cy = y;
      c.visible = this.head >= 0 && hi > TRACK_L && lo < TRACK_R;
      const a = Math.max(lo + TRAIN_HALF, TRACK_L + 2);
      const b = Math.min(hi - TRAIN_HALF, TRACK_R - 2);
      const on = c.alive && c.visible && b > a;
      c.seg.active = on;
      if (!on) continue;
      c.seg.ax = a;
      c.seg.bx = b;
      c.seg.ay = c.seg.by = y;
    }
  }
  override onHit(ct: Contact, h: Hooks): void {
    const c = this.cars.find((k) => k.seg === ct.collider);
    if (!c) return;
    c.flash = 0.15;
    if (!c.cargo) {
      h.sfx('clank', 0.6);
      return;
    }
    if (this.cool > 0) return;
    this.cool = 0.15;
    c.hp = Math.max(0, c.hp - h.damage());
    h.fx('spark', c.cx, c.cy, 8);
    if (c.hp > 0) {
      h.sfx('crack');
      h.score(200, c.cx, c.cy - 30);
      h.popup(`${c.hp}`, c.cx, c.cy - 34, '#fff2b0');
      h.shake(2);
      return;
    }
    c.alive = false;
    c.seg.active = false;
    h.sfx('free');
    h.fx('free', c.cx, c.cy, 30);
    h.fx('stone', c.cx, c.cy, 16);
    h.shake(7);
    h.hitstop(0.09);
    if (this.bouletId) h.freeBoulet(this.bouletId, c.cx, c.cy, undefined, this.life);
  }
}

/** Automate souffleur : temps de gonflage, de souffle, portée et demi-ouverture du cône. */
export const BLOW_CHARGE = 0.9;
export const BLOW_TIME = 1.4;
export const BLOW_RANGE = 280;
export const BLOW_HALF = 0.5;

/**
 * Automate souffleur : il patrouille, gonfle son soufflet (on le voit venir),
 * puis souffle un cône d'air vers le trou pour y pousser le boulet.
 */
export class Automaton extends Enemy {
  readonly kind = 'automaton';
  protected readonly bounty = 2000;
  private readonly x0: number;
  private walk = 0;
  dir = 1;
  state: 'walk' | 'charge' | 'blow' = 'walk';
  stateT = 0;
  /** Direction du souffle (radians). */
  aim = Math.PI / 2;
  constructor(
    room: number,
    x: number,
    y: number,
    id: string,
    public dx: number,
    public period: number,
    hp: number,
    public power: number,
    /** Le trou visé (monde). */
    private readonly drainX: number,
    private readonly drainY: number,
  ) {
    super(room, x, y, id, hp, 20, 420);
    this.x0 = x;
    this.aim = Math.atan2(drainY - y, drainX - x);
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    if (!this.alive) {
      this.state = 'walk';
      this.stateT = 0;
      return;
    }
    this.stateT += dt;
    if (this.state === 'walk') {
      this.walk += dt;
      const nx = this.x0 + Math.sin((this.walk / this.period) * Math.PI * 2) * this.dx;
      this.body.vx = (nx - this.x) / Math.max(dt, 1e-6);
      if (Math.abs(nx - this.x) > 1e-4) this.dir = nx > this.x ? 1 : -1;
      this.x = this.body.x = nx;
      if (this.stateT >= this.period) {
        this.state = 'charge';
        this.stateT = 0;
        if (h.near(this.room)) h.sfx('steam', 0.3);
      }
      return;
    }
    this.body.vx = 0;
    this.aim = Math.atan2(this.drainY - this.y, this.drainX - this.x);
    if (this.state === 'charge') {
      if (this.stateT >= BLOW_CHARGE) {
        this.state = 'blow';
        this.stateT = 0;
        if (h.near(this.room)) h.sfx('steam', 0.8);
      }
      return;
    }
    // Souffle : le cône pousse le boulet vers le trou.
    const b = h.ballPos();
    const ox = b.x - this.x;
    const oy = b.y - this.y;
    const d = Math.hypot(ox, oy);
    if (d < BLOW_RANGE && d > 1) {
      let da = Math.atan2(oy, ox) - this.aim;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) < BLOW_HALF) {
        const f = this.power * (1 - (d / BLOW_RANGE) * 0.55);
        h.accelBall(Math.cos(this.aim) * f, Math.sin(this.aim) * f);
        if (Math.random() < dt * 16) h.fx('steam', b.x, b.y, 1);
      }
    }
    if (this.stateT >= BLOW_TIME) {
      this.state = 'walk';
      this.stateT = 0;
    }
  }
}

/** Piston : course, vitesse de sortie, temps de maintien et de retour. */
export const PISTON_OUT = 0.13;
export const PISTON_HOLD = 0.35;
export const PISTON_BACK = 0.55;
export const PISTON_HEAD = 15;

/**
 * Piston à vapeur : il jaillit de son socle à intervalles réguliers et projette
 * le boulet qu'il cueille. Sa tête et sa tige sont solides.
 */
export class Piston extends Entity {
  readonly kind = 'piston';
  readonly head: CircleCollider;
  readonly rod: SegmentCollider;
  readonly dx: number;
  readonly dy: number;
  /** Sortie de la tête (0 = rentrée, 1 = sortie). */
  ext = 0;
  phaseName: 'idle' | 'warn' | 'out' | 'hold' | 'back' = 'idle';
  private clock: number;
  constructor(room: number, public bx: number, public by: number, angleDeg: number, public len: number, public period: number, phase: number) {
    super(room, bx, by);
    const a = (angleDeg * Math.PI) / 180;
    this.dx = Math.cos(a);
    this.dy = Math.sin(a);
    this.clock = phase;
    this.head = this.own(circle(bx + this.dx * PISTON_HEAD, by + this.dy * PISTON_HEAD, PISTON_HEAD, { restitution: 0.45, kick: 380, kickThreshold: 80 }));
    this.rod = this.own(segment(bx, by, bx, by, { thickness: 5, restitution: 0.4 }));
    this.place(0);
  }
  /** Position de la tête. */
  get hx(): number {
    return this.bx + this.dx * (PISTON_HEAD + this.ext * this.len);
  }
  get hy(): number {
    return this.by + this.dy * (PISTON_HEAD + this.ext * this.len);
  }
  private place(dt: number): void {
    const nx = this.hx;
    const ny = this.hy;
    this.head.vx = dt > 0 ? (nx - this.head.x) / dt : 0;
    this.head.vy = dt > 0 ? (ny - this.head.y) / dt : 0;
    this.head.x = this.x = nx;
    this.head.y = this.y = ny;
    this.rod.ax = this.bx;
    this.rod.ay = this.by;
    this.rod.bx = nx - this.dx * PISTON_HEAD * 0.6;
    this.rod.by = ny - this.dy * PISTON_HEAD * 0.6;
    // En rentrant, la tête recule vers le mur : solide, elle y écraserait le
    // boulet. Elle ne repousse donc rien pendant le retour.
    const back = this.phaseName === 'back';
    this.head.active = !back;
    this.rod.active = this.ext > 0.15 && !back;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.clock = (this.clock + dt) % this.period;
    const c = this.clock;
    const fire = this.period - (PISTON_OUT + PISTON_HOLD + PISTON_BACK);
    const was = this.phaseName;
    if (c < fire - 0.45) {
      this.phaseName = 'idle';
      this.ext = 0;
    } else if (c < fire) {
      this.phaseName = 'warn';
      this.ext = 0;
    } else if (c < fire + PISTON_OUT) {
      this.phaseName = 'out';
      this.ext = (c - fire) / PISTON_OUT;
    } else if (c < fire + PISTON_OUT + PISTON_HOLD) {
      this.phaseName = 'hold';
      this.ext = 1;
    } else {
      this.phaseName = 'back';
      this.ext = 1 - (c - fire - PISTON_OUT - PISTON_HOLD) / PISTON_BACK;
    }
    if (this.phaseName === 'out' && was !== 'out' && h.near(this.room)) h.sfx('piston', 0.8);
    this.place(dt);
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.2;
    if (this.phaseName !== 'out') {
      h.score(50, this.x, this.y - 20);
      return;
    }
    // Cueilli par la tête qui jaillit : le boulet part dans l'axe du piston.
    h.pushBall(this.dx * 1250 + (Math.random() - 0.5) * 120, this.dy * 1250 - 80);
    h.score(300, this.x, this.y - 24);
    h.popup('PAF !', this.x, this.y - 30, '#ffc16b');
    h.fx('steam', this.x, this.y, 8);
    h.shake(4);
    h.hitstop(0.04);
  }
}

/** Demi-largeur du souffle d'une soufflerie. */
export const FAN_HALF = 30;

/**
 * Soufflerie orientable : son hélice souffle un courant d'air devant elle.
 * Chaque coup la fait pivoter vers l'orientation suivante.
 */
export class Fan extends Entity {
  readonly kind = 'fan';
  readonly angles: number[];
  index = 0;
  angle: number;
  /** Rotation de l'hélice (rendu). */
  spin = 0;
  constructor(room: number, x: number, y: number, anglesDeg: number[], public range: number, public power: number) {
    super(room, x, y);
    this.angles = anglesDeg.map((a) => (a * Math.PI) / 180);
    this.angle = this.angles[0] ?? 0;
    this.own(circle(x, y, 16, { restitution: 0.5, kick: 340, kickThreshold: 40 }));
  }
  get aim(): number {
    return this.angles[this.index] ?? 0;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    let d = this.aim - this.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.angle += Math.sign(d) * Math.min(Math.abs(d), dt * 7);
    this.spin += dt * 18;
    const b = h.ballPos();
    const ux = Math.cos(this.angle);
    const uy = Math.sin(this.angle);
    const rx = b.x - this.x;
    const ry = b.y - this.y;
    const along = rx * ux + ry * uy;
    const across = Math.abs(rx * -uy + ry * ux);
    if (along < 18 || along > this.range || across > FAN_HALF + 6) return;
    const f = this.power * (1 - (0.6 * along) / this.range);
    // L'air porte le boulet : la gravité est en partie compensée.
    h.accelBall(ux * f, uy * f - h.gravity() * 0.55);
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.3;
    this.cooldown = 0.45;
    this.index = (this.index + 1) % Math.max(1, this.angles.length);
    h.score(200, this.x, this.y - 24);
    h.sfx('fan');
    h.fx('steam', this.x, this.y, 8);
    h.shake(2);
  }
}

// ————————————————————————————————————— Néo-Orbite

/**
 * Bulle d'apesanteur : allumée, le boulet y flotte lentement vers le haut. Elle
 * clignote avant de s'éteindre, et le boulet retombe.
 */
export class AntiGrav extends Entity {
  readonly kind = 'antigrav';
  state: CycleState = 'idle';
  k = 0;
  private inside = false;
  constructor(room: number, public x0: number, public y0: number, public x1: number, public y1: number, public period: number, public on: number, public phase: number) {
    super(room, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  /** La bulle porte-t-elle le boulet ? (allumée ou sur le point de s'éteindre) */
  get active(): boolean {
    return this.state === 'on';
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const c = cycleState(this.t, this.period, this.on, this.phase);
    this.state = c.state;
    this.k = c.k;
    const b = h.ballPos();
    const inside = this.active && b.x > this.x0 && b.x < this.x1 && b.y > this.y0 && b.y < this.y1;
    if (inside && !this.inside) h.sfx('float', 0.6);
    this.inside = inside;
    if (!inside) return;
    const v = h.ballVel();
    const g = h.gravity();
    // Gravité inversée et douce, mouvement amorti : le boulet flotte.
    h.accelBall(-v.x * 1.3, -g * 1.32 - v.y * 1.3);
    if (Math.random() < dt * 6) h.fx('neon', b.x, b.y, 1);
  }
}

/**
 * Champ de force : barrière d'énergie entre deux bornes, solide `on` secondes
 * toutes les `period` secondes. Elle ne se rallume jamais sur le boulet.
 */
export class ForceField extends Entity {
  readonly kind = 'forceField';
  readonly seg: SegmentCollider;
  state: CycleState = 'idle';
  k = 0;
  constructor(room: number, public x1: number, public y1: number, public x2: number, public y2: number, public period: number, public on: number, public phase: number) {
    super(room, (x1 + x2) / 2, (y1 + y2) / 2);
    this.seg = this.own(segment(x1, y1, x2, y2, { thickness: 4, restitution: 0.6, kick: 260, kickThreshold: 60 }));
    this.seg.active = false;
  }
  get solid(): boolean {
    return this.seg.active;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    const c = cycleState(this.t, this.period, this.on, this.phase);
    this.state = c.state;
    this.k = c.k;
    if (this.state !== 'on') {
      this.seg.active = false;
      return;
    }
    if (this.seg.active) return;
    // Elle attend que le boulet soit passé pour se rallumer.
    const b = h.ballPos();
    const dx = this.x2 - this.x1;
    const dy = this.y2 - this.y1;
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((b.x - this.x1) * dx + (b.y - this.y1) * dy) / l2));
    const d = Math.hypot(b.x - (this.x1 + dx * t), b.y - (this.y1 + dy * t));
    if (d < b.r + 10) return;
    this.seg.active = true;
    if (h.near(this.room)) h.sfx('zap', 0.3);
  }
  override onHit(_c: Contact, h: Hooks): void {
    this.flash = 0.2;
    h.score(30, h.ballPos().x, h.ballPos().y - 20);
    h.sfx('zap', 0.6);
    h.fx('neon', h.ballPos().x, h.ballPos().y, 6);
  }
}

/** Anneau d'accélération : le boulet qui le traverse file dans sa direction. */
export class Booster extends Entity {
  readonly kind = 'booster';
  readonly sensor: CircleCollider;
  readonly angle: number;
  rest = 0;
  constructor(room: number, x: number, y: number, angleDeg: number, public power: number) {
    super(room, x, y);
    this.angle = (angleDeg * Math.PI) / 180;
    this.sensor = this.own(circle(x, y, 18, { sensor: true }));
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.rest = Math.max(0, this.rest - dt);
  }
  override onHit(_c: Contact, h: Hooks): void {
    if (this.rest > 0) return;
    this.rest = 0.35;
    this.flash = 0.4;
    const v = h.ballVel();
    const ux = Math.cos(this.angle);
    const uy = Math.sin(this.angle);
    const sp = Math.max(this.power, Math.hypot(v.x, v.y));
    h.pushBall(ux * sp, uy * sp);
    h.score(150, this.x, this.y - 26);
    h.sfx('dash', 1);
    h.fx('neon', this.x, this.y, 12);
    h.shake(2);
  }
}

/** Jet du Colosse : cycle, préparation, durée, portée et demi-largeur. */
export const BLAST_CYCLE = 4.5;
export const BLAST_WINDUP = 0.8;
export const BLAST_TIME = 1.1;
export const BLAST_LEN = 250;
export const BLAST_HALF = 34;

/**
 * Le Colosse à Vapeur : un automate géant. Ses deux manomètres font monter la
 * pression et ouvrent la porte de sa chaudière, son seul point faible. Il
 * crache régulièrement un jet de vapeur vers le bas qui plaque le boulet.
 */
export class ColossusBoss extends BossEntity {
  blastT = 0;
  private cycle = 0;
  get blasting(): boolean {
    return this.blastT > BLAST_WINDUP;
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.cycle += dt * this.tempo;
    if (this.cycle >= BLAST_CYCLE) {
      this.cycle = 0;
      this.blastT = 0.0001;
      h.sfx('steam', 0.9);
    }
    if (this.blastT > 0) {
      this.blastT += dt;
      if (this.blastT > BLAST_WINDUP + BLAST_TIME) this.blastT = 0;
    }
    if (!this.blasting) return;
    if (Math.random() < dt * 30) h.fx('steam', this.x + (Math.random() - 0.5) * 50, this.y + 60 + Math.random() * 160, 1);
    const b = h.ballPos();
    const dy = b.y - (this.y + 40);
    if (dy > 0 && dy < BLAST_LEN && Math.abs(b.x - this.x) < BLAST_HALF) h.accelBall(0, 2600);
  }
}

/** Balayage laser de l'Intelligence : vitesse (rad/s) et longueur. */
export const LASER_SPEED = 1.1;
export const LASER_LEN = 330;
export const LASER_REST = 2.6;

/**
 * L'Intelligence Geôlière : un cœur de calcul derrière un bouclier. Ses trois
 * nœuds, allumés dans l'ordre, coupent le bouclier quelques secondes. Un laser
 * tournant balaie l'arène et repousse le boulet.
 */
export class WardenBoss extends BossEntity {
  /** Angle du laser (radians), et laser allumé ou non. */
  laser = Math.PI / 2;
  laserOn = false;
  private clock = 0;
  private zapped = 0;
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.zapped = Math.max(0, this.zapped - dt);
    this.clock += dt * this.tempo;
    // Un demi-tour de balayage, puis une pause.
    const sweep = Math.PI / LASER_SPEED;
    const c = this.clock % (sweep + LASER_REST);
    this.laserOn = c < sweep;
    this.laser = Math.PI * 0.05 + (this.laserOn ? c * LASER_SPEED : Math.PI) * 0.9;
    if (!this.laserOn || this.zapped > 0) return;
    const b = h.ballPos();
    const ux = Math.cos(this.laser);
    const uy = Math.sin(this.laser);
    const rx = b.x - this.x;
    const ry = b.y - this.y;
    const along = rx * ux + ry * uy;
    const across = Math.abs(rx * -uy + ry * ux);
    if (along < 40 || along > LASER_LEN || across > b.r + 3) return;
    // Repoussé de part et d'autre du rayon.
    const side = rx * -uy + ry * ux > 0 ? 1 : -1;
    h.pushBall(-uy * side * 900, ux * side * 900 - 200);
    h.ballHit(b.x, b.y);
    h.popup('ZAP !', b.x, b.y - 30, '#ff4fd8');
    h.sfx('zap', 1);
    h.fx('neon', b.x, b.y, 12);
    h.shake(3);
    this.zapped = 0.5;
  }
}

/**
 * Bloc de construction (carré, rectangle, cercle, triangle rectangle), plein
 * ou à éclipse : levé, il arrête le boulet ; enfoncé, il passe dans le fond.
 */
export class Block extends Entity {
  readonly kind = 'block';
  /** Contour (monde), ou `null` pour un cercle. */
  readonly poly: number[] | null;
  readonly geom: BlockGeom;
  /** Levé (solide) ? */
  solid = true;
  /** Hauteur visuelle : 1 levé, 0 enfoncé (glisse vers l'état). */
  up = 1;
  /** Cycle des blocs à éclipse sans levier : état et avancement. */
  state: CycleState = 'on';
  k = 0;
  constructor(
    room: number,
    geom: BlockGeom,
    readonly phase: { period: number; on: number; phase: number; by: string | null; startOpen?: boolean } | null,
  ) {
    super(room, geom.x, geom.y);
    this.geom = geom;
    this.poly = blockPolygon(geom);
    const opts = { restitution: 0.45, thickness: 3 };
    if (this.poly) {
      const p = this.poly;
      const n = p.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.own(segment(p[i * 2]!, p[i * 2 + 1]!, p[j * 2]!, p[j * 2 + 1]!, opts));
      }
    } else this.own(circle(geom.x, geom.y, geom.w / 2, { restitution: 0.45 }));
    if (phase) this.update(0, null);
  }
  override shift(dx: number, dy: number): void {
    if (!dx && !dy) return;
    super.shift(dx, dy);
    this.geom.x += dx;
    this.geom.y += dy;
    const p = this.poly;
    if (p)
      for (let i = 0; i < p.length; i += 2) {
        p[i] = p[i]! + dx;
        p[i + 1] = p[i + 1]! + dy;
      }
  }
  override update(dt: number, h: Hooks | null): void {
    if (h) super.update(dt, h);
    const ph = this.phase;
    if (!ph) return;
    let want: boolean;
    if (ph.by) {
      this.state = 'on';
      want = !(h && (h.leverState(ph.by) || h.isSolved(ph.by)));
      if (ph.startOpen) want = !want;
    } else {
      const c = cycleState(this.t, ph.period, ph.on, ph.phase);
      this.state = c.state;
      this.k = c.k;
      want = (c.state === 'on') !== !!ph.startOpen;
    }
    // Il ne se relève pas sous le boulet : il attend qu'il soit passé.
    if (want && !this.solid && h) {
      const b = h.ballPos();
      if (blockDistance(this.geom, b.x, b.y) < b.r + 4) want = false;
      else if (h.near(this.room)) h.sfx('piston', 0.25);
    }
    this.solid = want;
    for (const c of this.colliders) c.active = want;
    this.up += ((want ? 1 : 0) - this.up) * Math.min(1, dt * 10);
    if (!h) this.up = want ? 1 : 0;
  }
  override onHit(c: Contact, h: Hooks): void {
    if (c.impact > 260) h.sfx('wall', Math.min(1, c.impact / 1200));
  }
}

export type AnyEntity =
  | Hazard
  | Block
  | Ramp
  | RedCoin
  | SteamVent
  | PipeMouth
  | WallPipe
  | Automaton
  | Gear
  | Train
  | Piston
  | Fan
  | AntiGrav
  | ForceField
  | Booster
  | GateButton
  | SideGate
  | KeyPickup
  | Roamer
  | Guard
  | Mage
  | Swordsman
  | Crossbowman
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
  | SectionPassage
  | Portal
  | BossEntity;

// ————————————————————————————————————— Rampes et rails
/** Rayon de la bouche d'une rampe (celle d'un rail est plus étroite). */
export const RAMP_MOUTH = 20;
export const RAIL_MOUTH = 15;

/** Un parcours de rampe : tracé (coordonnées du monde), sortie. */
export interface RampRoute {
  path: number[];
  /** Direction de sortie (rad) et vitesse donnée au boulet. */
  out: number;
  power: number;
  len: number;
}

export function routeOf(path: number[], out: number, power: number): RampRoute {
  let len = 0;
  for (let k = 2; k < path.length; k += 2) len += Math.hypot(path[k]! - path[k - 2]!, path[k + 1]! - path[k - 1]!);
  return { path, out, power, len };
}

/**
 * Rampe surélevée (ou voie étroite) : une bouche au ras du plateau (capteur),
 * un tracé qui passe au-dessus des éléments, une sortie. Le boulet n'y monte
 * que s'il arrive assez vite dans le bon sens ; sinon il redescend.
 *
 * Avec un aiguillage, un levier choisit entre deux parcours. Une rampe peut
 * être fermée tant qu'une énigme n'est pas résolue.
 */
export class Ramp extends Entity {
  /** Ouverte au départ : l'énigme (ou le levier) la ferme. */
  startOpen = false;
  readonly kind = 'ramp';
  readonly sensor: CircleCollider;
  /** Repos après un passage (ou un échec) : pas de reprise immédiate. */
  rest = 0;
  /** Éclair d'échec (le boulet retombe de la rampe). */
  miss = 0;
  /** Passages réussis pendant la partie. */
  shots = 0;
  /** Aiguillage visuel : 0 = parcours principal, 1 = bis (suit le levier en douceur). */
  blade = 0;
  constructor(
    room: number,
    x: number,
    y: number,
    public id: string | null,
    public style: 'ramp' | 'rail',
    /** Direction d'entrée (rad). */
    public entry: number,
    /** Parcours principal, puis parcours bis (aiguillage). */
    public routes: RampRoute[],
    public minSpeed: number,
    /** Levier de l'aiguillage. */
    public lever: string | null = null,
    /** Énigme qui ouvre la bouche. */
    public requires: string | null = null,
  ) {
    super(room, x, y);
    this.sensor = this.own(circle(x, y, style === 'rail' ? RAIL_MOUTH : RAMP_MOUTH, { sensor: true }));
  }
  get path(): number[] {
    return this.routes[0]!.path;
  }
  get length(): number {
    return this.routes[0]!.len;
  }
  /**
   * Hauteur au-dessus du plateau (0 à la bouche, 1 au sommet) à la distance `d`
   * d'un parcours. La rampe monte, file en palier puis redescend vers sa
   * sortie ; une sortie vers le haut (ascension) reste haute jusqu'au bout.
   */
  height(d: number, route: RampRoute = this.routes[0]!): number {
    const len = route.len;
    const ease = (t: number): number => {
      const u = Math.max(0, Math.min(1, t));
      return u * u * (3 - 2 * u);
    };
    const up = ease(d / Math.min(140, len * 0.35));
    if (Math.sin(route.out) < -0.3) return up;
    return Math.min(up, ease((len - d) / Math.min(110, len * 0.3)));
  }
  get exit(): { x: number; y: number } {
    const n = this.path.length;
    return { x: this.path[n - 2]!, y: this.path[n - 1]! };
  }
  override update(dt: number, h: Hooks): void {
    super.update(dt, h);
    this.rest = Math.max(0, this.rest - dt);
    this.miss = Math.max(0, this.miss - dt);
    const want = this.lever && h.leverState(this.lever) ? 1 : 0;
    this.blade += (want - this.blade) * Math.min(1, dt * 8);
  }
  override onHit(_c: Contact, h: Hooks): void {
    if (this.rest > 0) return;
    h.rampShot(this);
  }
}

