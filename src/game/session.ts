/**
 * Boucle de jeu d'un niveau : pas fixe, hitstop, entrées, contacts → règles,
 * sections/checkpoints, vidange, fin de niveau. Indépendante du rendu : les
 * effets passent par `FxSink` (particules, son), no-op en test.
 */
import { DRAIN_Y, HOLE_X0, HOLE_X1, ROOM_H, ROOM_W } from '../data/geometry';
import type { KnightPower, LevelDef } from '../data/types';
import { knightById } from '../data/knights';
import type { BossEntity, FxKind, Hooks, SfxName } from './entities';
import { Cage, Jammer, Mirror, ShieldBearer, Target, Totem } from './entities';
import type { FlowDir } from '../data/types';

const DIRS: Record<FlowDir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
import { BOSS_DEFEATED, LevelRuntime } from './level-runtime';
import { RunState } from './scoring';
import type { HitOptions, RunSnapshot } from './scoring';
import type { LevelResult } from './progress';

export const STEP = 1 / 120;
const SPAWN_DELAY = 0.9;
const NUDGE_RECHARGE = 4;
const STUCK_TIME = 4;

export interface FxSink {
  fx(kind: FxKind, x: number, y: number, count: number): void;
  sfx(name: SfxName, intensity: number): void;
  haptic?(ms: number): void;
}

export const noFx: FxSink = { fx() {}, sfx() {} };

export interface Popup {
  text: string;
  x: number;
  y: number;
  t: number;
  color: string;
}

export interface Banner {
  title: string;
  sub: string;
  t: number;
  tone: 'section' | 'checkpoint' | 'boulet' | 'warning' | 'knight';
}

export interface Checkpoint {
  section: number;
  run: RunSnapshot;
}

export type SessionStatus = 'playing' | 'dead' | 'complete';

export interface InputState {
  left: boolean;
  right: boolean;
  nudge: boolean;
}

export interface CompletionBreakdown {
  base: number;
  timeBonus: number;
  bouletBonus: number;
  perfectBonus: number;
  total: number;
}

export class GameSession {
  runtime!: LevelRuntime;
  readonly run = new RunState();
  status: SessionStatus = 'playing';
  currentSection = 0;
  /** Nombre de passages par un miroir (le rendu coupe la traînée). */
  warps = 0;
  /** Délai après une téléportation, pour éviter les enchaînements de miroirs. */
  private warpLock = 0;
  currentRoom = 0;
  checkpoint: Checkpoint;
  readonly popups: Popup[] = [];
  readonly banners: Banner[] = [];
  readonly knightsFreed: string[] = [];
  readonly knightPower: KnightPower | null;
  readonly knightColor: string | null;
  /** Durée restante du gel de la simulation (impacts). */
  hitstop = 0;
  /** Intensité du tremblement d'écran (lue par la caméra). */
  shake = 0;
  nudgeCharge = 1;
  spawnTimer = 0;
  /** Éclair rouge quand un Brouilleur frappe. */
  jamFlash = 0;
  completion: CompletionBreakdown | null = null;
  /** Billes sorties du terrain (ne devrait jamais arriver : anti-tunneling). */
  escapes = 0;
  private accumulator = 0;
  private stuckTimer = 0;
  private inWater = false;
  private prevNudge = false;
  private readonly hooks: Hooks;

  constructor(
    readonly def: LevelDef,
    private readonly sink: FxSink = noFx,
    knightId: string | null = null,
  ) {
    const knight = knightById(knightId);
    this.knightPower = knight?.power ?? null;
    this.knightColor = knight?.color ?? null;
    this.hooks = this.makeHooks();
    this.build(0, new Set());
    this.checkpoint = { section: 0, run: this.run.snapshot() };
    this.banner(def.sections[0]?.name ?? def.name, `Section 1 / ${def.sections.length}`, 'section');
    this.respawn();
  }

  private build(section: number, freed: ReadonlySet<string>): void {
    this.runtime = new LevelRuntime(this.def, { startSection: section, freed });
    this.currentSection = section;
    this.currentRoom = this.runtime.sections[section]?.baseRoom ?? 0;
  }

  get ball() {
    return this.runtime.world.ball;
  }

  // ————————————————————————————————————— Hooks pour les entités
  private makeHooks(): Hooks {
    return {
      score: (base, x, y, opts?: HitOptions) => {
        const pts = this.run.hit(base, opts);
        this.popup(`+${pts}`, x, y, this.run.multiplier > 1 ? '#ffd45c' : '#ffffff');
      },
      fx: (kind, x, y, count = 8) => this.sink.fx(kind, x, y, count),
      shake: (a) => (this.shake = Math.min(14, this.shake + a)),
      hitstop: (s) => (this.hitstop = Math.max(this.hitstop, s)),
      sfx: (name, i = 1) => this.sink.sfx(name, i),
      targetHit: (id) => this.onTarget(id),
      freeBoulet: (id, x, y, knight) => this.onFree(id, x, y, knight),
      jam: (x, y) => {
        this.run.jam();
        this.jamFlash = 0.5;
        this.sink.sfx('jam', 1);
        this.sink.fx('jam', x, y, 14);
        this.popup('MULTI BROUILLÉ !', x, y - 24, '#ff5a5a');
        this.shake = Math.min(14, this.shake + 5);
      },
      bossDefeated: (b) => this.onBossDefeated(b),
      isSolved: (id) => this.runtime.isSolved(id),
      toggleSluice: (id) => {
        this.runtime.toggleSluice(id);
        this.popup('LE COURANT CHANGE !', this.ball.x, this.ball.y - 40, '#7ff0ff');
      },
      sluiceState: (id) => this.runtime.sluices.get(id) ?? false,
      warp: (m) => this.warp(m),
      toggleLever: (id) => {
        this.runtime.toggleLever(id);
        this.popup('AIGUILLAGE !', this.ball.x, this.ball.y - 40, '#ffe27a');
      },
      leverState: (id) => this.runtime.levers.get(id) ?? false,
      damage: () => (this.knightPower === 'breaker' ? 3 : 1),
      popup: (text, x, y, color) => this.popup(text, x, y, color),
    };
  }

  /** Téléporte le boulet d'un miroir d'obsidienne à son jumeau. */
  private warp(from: Mirror): void {
    const to = this.runtime.entities.find((e): e is Mirror => e instanceof Mirror && e.id === from.to);
    if (!to || this.warpLock > 0) return;
    this.warpLock = 0.35;
    const b = this.ball;
    const speed = Math.max(720, Math.min(1500, Math.hypot(b.vx, b.vy)));
    const [dx, dy] = DIRS[to.exit];
    this.sink.fx('warp', b.x, b.y, 14);
    b.x = to.x + dx * 34;
    b.y = to.y + dy * 34;
    b.vx = dx * speed;
    b.vy = dy * speed;
    from.cooldown = to.cooldown = 0.6;
    from.flash = to.flash = 0.4;
    this.sink.fx('warp', b.x, b.y, 18);
    this.sink.sfx('warp', 1);
    this.hooks.score(150, to.x, to.y - 30);
    this.hitstop = Math.max(this.hitstop, 0.05);
    this.warps++;
  }

  popup(text: string, x: number, y: number, color = '#ffffff'): void {
    this.popups.push({ text, x, y, t: 0, color });
    if (this.popups.length > 30) this.popups.shift();
  }

  banner(title: string, sub: string, tone: Banner['tone']): void {
    this.banners.push({ title, sub, t: 0, tone });
  }

  private onTarget(id: string): void {
    for (const p of this.runtime.puzzles.values()) {
      if (!p.owns(id)) continue;
      const ev = p.hit(id);
      const target = this.runtime.entities.find((e): e is Target => e instanceof Target && e.id === id);
      const x = target?.x ?? 200;
      const y = target?.y ?? 0;
      if (ev === 'lit') {
        this.hooks.score(250, x, y - 22);
        this.sink.sfx('target', p.lit.size / p.def.targets.length);
      } else if (ev === 'solved') {
        this.hooks.score(1000, x, y - 22, { comboGain: 3 });
        this.sink.sfx('puzzle', 1);
        this.sink.fx('gold', x, y, 24);
        this.hitstop = Math.max(this.hitstop, 0.08);
        this.shake = Math.min(14, this.shake + 5);
      } else if (ev === 'ignored') {
        this.hooks.score(25, x, y - 22);
      }
    }
  }

  private onFree(id: string, x: number, y: number, knight?: string): void {
    const pts = this.run.freeBoulet(id);
    if (pts > 0) this.popup(`+${pts}`, x, y - 34, '#ffd45c');
    this.popup('+VIE', x, y - 8, '#7dff8a');
    const n = this.run.freed.size;
    if (knight) {
      this.knightsFreed.push(knight);
      const k = knightById(knight);
      this.banner('CHEVALIER LIBÉRÉ !', k?.name ?? knight, 'knight');
    } else {
      this.banner('BOULET LIBÉRÉ !', `${n} / ${this.runtime.totalBoulets}`, 'boulet');
    }
    this.sink.haptic?.(40);
  }

  private onBossDefeated(_b: BossEntity): void {
    this.runtime.puzzles.get(BOSS_DEFEATED)?.forceSolve();
    this.shake = 14;
    this.hitstop = 0.25;
    this.sink.sfx('boss', 1);
  }

  // ————————————————————————————————————— Boucle
  /** Avance d'un temps réel `dt` (découpé en pas fixes). */
  update(dt: number, input: InputState): void {
    this.shake = Math.max(0, this.shake - dt * 30);
    this.jamFlash = Math.max(0, this.jamFlash - dt);
    for (const p of this.popups) p.t += dt;
    while (this.popups.length && this.popups[0]!.t > 1.1) this.popups.shift();
    for (const b of this.banners) b.t += dt;
    while (this.banners.length && this.banners[0]!.t > 2.2) this.banners.shift();
    if (this.status !== 'playing') return;

    this.accumulator = Math.min(this.accumulator + dt, 0.1);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      if (this.hitstop > 0) {
        this.hitstop -= STEP;
        continue;
      }
      this.fixedStep(STEP, input);
      if (this.status !== 'playing') break;
    }
    this.prevNudge = input.nudge;
  }

  private fixedStep(dt: number, input: InputState): void {
    const rt = this.runtime;
    const w = rt.world;
    const b = w.ball;
    this.warpLock = Math.max(0, this.warpLock - dt);

    for (const f of w.flippers) {
      const pressed = f.side === 'left' ? input.left : input.right;
      if (pressed && !f.pressed && rt.flipperRoom.get(f) === this.currentRoom) this.sink.sfx('flipper', 1);
      f.pressed = pressed;
    }

    // Secousse.
    this.nudgeCharge = Math.min(1, this.nudgeCharge + dt / NUDGE_RECHARGE);
    if (input.nudge && !this.prevNudge) this.tryNudge();
    this.prevNudge = input.nudge;

    // Apparition.
    if (this.spawnTimer > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        b.frozen = false;
        b.vx = (Math.random() - 0.5) * 60;
        b.vy = 40;
      }
    }

    this.applyFields(dt);
    for (const e of rt.entities) if (e.alive) e.update(dt, this.hooks);

    const { contacts, flippers } = w.step(dt);
    for (const c of contacts) {
      const owner = c.collider.owner as { onHit?: unknown; cooldown: number; alive: boolean } | null;
      if (owner && typeof owner.onHit === 'function' && owner.alive && owner.cooldown <= 0) {
        owner.cooldown = 0.08;
        (owner as unknown as { onHit: (c: unknown, h: Hooks) => void }).onHit(c, this.hooks);
      } else if (!owner && c.impact > 380) {
        this.sink.sfx('wall', Math.min(1, c.impact / 1600));
      }
    }
    if (flippers.length && Math.hypot(b.vx, b.vy) > 900) this.sink.haptic?.(8);

    for (const p of rt.puzzles.values()) {
      const ev = p.update(dt);
      if (ev === 'failed') {
        this.sink.sfx('fail', 1);
        const t = rt.entities.find((e) => e instanceof Target && p.owns(e.id));
        if (t) this.popup('TROP TARD !', t.x, t.y - 30, '#ff8a6a');
      }
      if (p.remaining !== null && Math.floor(p.remaining * 4) !== Math.floor((p.remaining + dt) * 4)) {
        this.sink.sfx('tick', 1 - p.remaining / Math.max(0.01, p.window));
      }
    }
    for (const e of rt.entities) if (e instanceof Target) e.lit = this.targetLit(e.id);

    if (this.run.tick(dt)) this.sink.sfx('comboLost', 1);

    this.trackRoom();
    this.checkPortal(contacts.map((c) => c.collider.owner));
    if (this.status !== 'playing') return;
    this.checkDrain();
    this.checkStuck(dt);
  }

  private targetLit(id: string): boolean {
    for (const p of this.runtime.puzzles.values()) if (p.owns(id)) return p.lit.has(id);
    return false;
  }

  private applyFields(dt: number): void {
    const rt = this.runtime;
    const b = rt.world.ball;
    if (b.frozen) return;
    for (const u of rt.updrafts) {
      const z = u.zone;
      if (b.x < z.x0 || b.x > z.x1 || b.y < z.y0 || b.y > z.y1) continue;
      if (!rt.updraftActive(u) || b.vy > 60) continue;
      rt.world.extraAy -= 2700;
      rt.world.extraAx += (z.cx - b.x) * 60 - b.vx * 8;
    }
    // Courants d'eau : poussée, flottaison et freinage.
    let wet = false;
    for (const c of rt.currents) {
      if (b.x < c.x0 || b.x > c.x1 || b.y < c.y0 || b.y > c.y1) continue;
      const dir = rt.currentDir(c);
      if (dir === 'off') continue;
      wet = true;
      const w = rt.world;
      const horizontal = dir === 'left' || dir === 'right';
      w.extraAy -= w.gravity * (horizontal ? 1 : 0.75);
      w.extraAx -= b.vx * 2.2;
      w.extraAy -= b.vy * 2.2;
      if (dir === 'up') w.extraAy -= c.strength;
      else if (dir === 'down') w.extraAy += c.strength;
      else if (dir === 'left') w.extraAx -= c.strength;
      else w.extraAx += c.strength;
      // Recentrage doux sur la ligne médiane du courant.
      if (horizontal) w.extraAy += ((c.y0 + c.y1) / 2 - b.y) * 10;
      else w.extraAx += ((c.x0 + c.x1) / 2 - b.x) * 6;
    }
    if (wet && !this.inWater) {
      this.sink.sfx('splash', Math.min(1, Math.hypot(b.vx, b.vy) / 1200));
      this.sink.fx('water', b.x, b.y, 10);
    }
    this.inWater = wet;
    if (this.knightPower === 'magnet') {
      let best: Target | null = null;
      let bestD = 150;
      for (const e of rt.entities) {
        if (!(e instanceof Target) || e.lit || !e.alive) continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) {
        rt.world.extraAx += ((best.x - b.x) / bestD) * 650;
        rt.world.extraAy += ((best.y - b.y) / bestD) * 650;
      }
    }
    void dt;
  }

  tryNudge(): boolean {
    const b = this.ball;
    if (this.nudgeCharge < 1 || b.frozen || this.status !== 'playing') return false;
    this.nudgeCharge = 0;
    b.vy -= 420;
    b.vx += (b.x < ROOM_W / 2 ? 1 : -1) * 140;
    this.shake = Math.min(14, this.shake + 6);
    this.sink.sfx('nudge', 1);
    if (this.knightPower === 'shockwave') {
      this.sink.fx('shock', b.x, b.y, 30);
      for (const e of this.runtime.entities) {
        if (!e.alive || Math.hypot(e.x - b.x, e.y - b.y) > 160) continue;
        if (e instanceof Totem || e instanceof Jammer) {
          if (e instanceof Jammer) e.neutralize(this.hooks);
          else e.onHit({ collider: e.colliders[0]!, impact: 500, nx: 0, ny: -1 }, this.hooks);
        } else if (e instanceof ShieldBearer) e.dropShield(this.hooks);
      }
    }
    return true;
  }

  private trackRoom(): void {
    const rt = this.runtime;
    const b = rt.world.ball;
    const room = rt.roomAt(b.y);
    this.currentRoom = room.index;
    if (room.sectionIndex > this.currentSection) {
      this.currentSection = room.sectionIndex;
      const s = rt.sections[room.sectionIndex]!;
      const n = rt.sections.length;
      if (s.def.checkpoint) {
        this.checkpoint = { section: s.index, run: this.run.snapshot() };
        this.banner('CHECKPOINT !', `${s.def.name} — section ${s.index + 1} / ${n}`, 'checkpoint');
        this.sink.sfx('checkpoint', 1);
        this.sink.fx('gold', b.x, b.y, 30);
      } else {
        this.banner(s.def.name, `Section ${s.index + 1} / ${n}`, 'section');
      }
    }
  }

  private checkPortal(owners: unknown[]): void {
    for (const o of owners) {
      const p = o as { kind?: string; active?: boolean } | null;
      if (p?.kind === 'portal' && p.active) {
        this.complete();
        return;
      }
    }
  }

  private checkDrain(): void {
    const rt = this.runtime;
    const b = rt.world.ball;
    if (b.frozen) return;
    const room = rt.roomAt(b.y);
    const local = b.y - room.originY;
    const escaped =
      !Number.isFinite(b.x) || !Number.isFinite(b.y) || b.x < -20 || b.x > ROOM_W + 20 || b.y > ROOM_H + 40 || b.y < rt.topY - 60;
    if (escaped) this.escapes++;
    const inDrain = room.isBase && local > DRAIN_Y && b.x > HOLE_X0 - 60 && b.x < HOLE_X1 + 60;
    if (escaped || inDrain) this.drain();
  }

  private checkStuck(dt: number): void {
    const b = this.ball;
    if (b.frozen) return;
    if (Math.hypot(b.vx, b.vy) < 12) this.stuckTimer += dt;
    else this.stuckTimer = 0;
    if (this.stuckTimer > STUCK_TIME) {
      this.stuckTimer = 0;
      b.vy = -500;
      b.vx = (Math.random() - 0.5) * 300;
      this.popup('HOP !', b.x, b.y - 20, '#ffffff');
    }
  }

  private drain(): void {
    const dead = this.run.drain();
    this.sink.sfx('drain', 1);
    this.shake = Math.min(14, this.shake + 8);
    this.sink.haptic?.(80);
    if (dead) {
      this.status = 'dead';
      this.ball.frozen = true;
      return;
    }
    this.banner('BOULET PERDU !', `Vie ${Math.round(this.run.life)} %`, 'warning');
    this.respawn();
  }

  respawn(): void {
    const sp = this.runtime.spawnFor(this.currentSection);
    const b = this.ball;
    b.x = sp.x;
    b.y = sp.y;
    b.vx = 0;
    b.vy = 0;
    b.frozen = true;
    this.spawnTimer = SPAWN_DELAY;
    this.currentRoom = this.runtime.roomAt(b.y).index;
    this.sink.sfx('spawn', 1);
  }

  /** Reprise au dernier checkpoint après une jauge vide (pénalité de score, combo perdu). */
  continueFromCheckpoint(): void {
    this.run.restore(this.checkpoint.run);
    this.build(this.checkpoint.section, this.run.freed);
    this.knightsFreed.length = 0;
    this.status = 'playing';
    this.banner('REPRISE AU CHECKPOINT', `−15 % de score · combo perdu`, 'warning');
    this.respawn();
  }

  private complete(): void {
    this.status = 'complete';
    this.ball.frozen = true;
    const rt = this.runtime;
    const base = this.run.score;
    const timeBonus = Math.max(0, Math.round((this.def.parTime - this.run.time) * 25));
    const bouletBonus = this.run.freed.size * 2500;
    const perfect = this.run.freed.size >= rt.totalBoulets && this.run.drains === 0;
    const perfectBonus = perfect ? 10000 : 0;
    this.completion = { base, timeBonus, bouletBonus, perfectBonus, total: base + timeBonus + bouletBonus + perfectBonus };
    this.sink.sfx('portal', 1);
  }

  result(): LevelResult {
    return {
      levelId: this.def.id,
      score: this.completion?.total ?? this.run.score,
      time: this.run.time,
      boulets: this.run.freed.size,
      freedIds: [...this.run.freed],
      totalBoulets: this.runtime.totalBoulets,
      drains: this.run.drains,
      knightsFreed: [...this.knightsFreed],
    };
  }

  /** Les cages encore fermées (pour l'affichage). */
  remainingCages(): Cage[] {
    return this.runtime.entities.filter((e): e is Cage => e instanceof Cage && e.alive);
  }
}
