/**
 * Boucle de jeu d'un niveau : pas fixe, hitstop, entrées, contacts → règles,
 * sections/checkpoints, vidange, fin de niveau. Indépendante du rendu : les
 * effets passent par `FxSink` (particules, son), no-op en test.
 */
import { DRAIN_Y, FLIPPER_Y, HOLE_X0, HOLE_X1, LANE_TOP, ROOM_H, ROOM_W, WALL_L, WALL_R } from '../data/geometry';
import type { KnightPower, LevelDef, MageSpell } from '../data/types';
import { atLevel, KNIGHT_STATS, knightById } from '../data/knights';
import { BALL_RADIUS } from '../core/physics';
import type { Ball, Contact } from '../core/physics';
import type { FxKind, Hooks, RampRoute, SfxName } from './entities';
import { Mage, BonusCoin, SpilledCoin, BossEntity, Bumper, Cage, Coin, CrackedWall, GateButton, Jar, Sling, RedCoin, Crossbowman, Enemy, Guard, Jammer, KeyPickup, Mirror, Roamer, SideGate, Swordsman, MIRROR_RADIUS, SCARAB_MIRROR, Scarab, ShieldBearer, SunGlyph, SunSource, Target, Totem, Vortex, PipeMouth, WallPipe, WALL_PIPE_EXIT, Train, Gear, PIPE_RADIUS, Ramp, RAMP_MOUTH, RAIL_MOUTH, Hazard } from './entities';
import type { AnyEntity } from './entities';
import { levelCoinTotal } from '../data/coins';
import { MAGNET_RADIUS } from '../data/shop';
import type { BoostId } from '../data/shop';
import { COIN_SENSE_RADIUS, FANFARE_SHIELD, LONG_COMBO_TIME, QUICK_NUDGE_FACTOR } from '../data/rewards';
import type { Perks } from '../data/rewards';
import type { CharacterLook } from '../data/boulets';
import { BOSS_DEFEATED, LevelRuntime } from './level-runtime';
import type { Updraft } from './level-runtime';
import { COMBO_PER_LEVEL, fireDamage, fireLevel, RunState } from './scoring';
import type { HitOptions, RunSnapshot } from './scoring';
import type { LevelResult } from './progress';

export const STEP = 1 / 120;
const SPAWN_DELAY = 0.9;
/** Durée de la chauffe à la forge (s). */
/** Barrière de « balle sauvée » après chaque tir du canon (s). */
export const BALL_SAVE_TIME = 4;
export const HEAT_TIME = 6;
/** Vitesse angulaire normale d'un flipper, et part qu'il en garde gelé par un mage. */
export const FLIPPER_SPEED = 26;
export const FROST_SLOW = 0.4;
/** Coup d'ennemi : durée de l'étourdissement, répit avant le coup suivant, vie des pièces lâchées. */
export const STUN_TIME = 1.2;
export const HIT_GRACE = 1;
export const SPILL_TIME = 2.5;
const NUDGE_RECHARGE = 4;
const STUCK_TIME = 4;
/** Garde-fou : au-delà de ce nombre de passages rapprochés, les miroirs se troublent un instant. */
const WARP_CHAIN_MAX = 4;
const WARP_CHAIN_WINDOW = 2;
const WARP_BLUR = 1.5;

/**
 * Canon (relance et boost) : il surgit en bas au centre de la salle, pivot
 * entre les flippers (coordonnées locales), bouche à CANNON_LEN au-dessus. Le joueur l'oriente avec les
 * flèches (gauche / droite) puis TIRE.
 */
export const CANNON = { x: 200, y: 600 };
/** Distance du pivot (socle) à la bouche, où attend le boulet. */
export const CANNON_LEN = 44;
/** Vitesse du tir. */
export const AIM_CANNON_SPEED = 1400;
/** Écart maximal de la visée de part et d'autre de la verticale. */
export const AIM_CANNON_SWEEP = 1.1;
/** Rotation du fût : lente au premier appui (visée fine), puis plus rapide. */
export const CANNON_TURN_SLOW = 0.5;
export const CANNON_TURN_FAST = 1.6;
export const CANNON_TURN_RAMP = 0.3;
/** Bouclier du Soleil : hauteur de la barrière qui ferme le trou (salle de base). */
export const SHIELD_Y = 648;
/** Sous les flippers, le bouclier laisse le boulet descendre jusqu'ici pour rouler sous leur pointe. */
const SHIELD_ROLL_Y = 662;
/** Durée de l'entrée en scène du canon (s). */
export const CANNON_INTRO = 0.55;

/** Temps à battre (étoile) : `timeGoal` du niveau, sinon son temps « par ». */
export function timeGoal(def: LevelDef): number {
  return def.timeGoal ?? def.parTime;
}

/** Durée d'un tour de tourbillon avant l'éjection (s). */
/** Durée de l'aspiration vers le centre du tourbillon. */
const VORTEX_SPIN = 0.6;
/** Vitesse de rotation de la flèche de visée autour du tourbillon (rad/s). */
export const VORTEX_AIM_SPEED = 2.6;
/** Vitesse latérale donnée au boulet qui sort du couloir d'entrée (px/s). */
const LANE_KICK = 330;
/** Anti-boucle : fenêtre d'observation et pas d'échantillonnage (s). */
const LOOP_WINDOW = 4;
const LOOP_SAMPLE = 0.25;
/** Longueur du bout aval d'un courant horizontal où il lâche le boulet. */
const CURRENT_RELEASE = 30;
/** Vitesse du boulet dans un tube pneumatique (px/s). */
export const PIPE_SPEED = 1300;
/** Vitesse d'éjection d'un creux d'engrenage. */
export const GEAR_EJECT = 950;
/** Points d'un passage de rampe (× le nombre de rampes enchaînées). */
export const RAMP_POINTS = 500;
/** Délai pour enchaîner deux rampes. */
export const RAMP_CHAIN = 6;
/** Durée de jeu d'un boulet libéré qui rejoint la partie (s). */
export const ALLY_TIME = 20;
/** Boulets alliés en jeu au plus. */
export const MAX_ALLIES = 3;

/** Boulet libéré en renfort : une balle de plus, sans vie en jeu. */
export interface Ally {
  ball: Ball;
  bouletId: string;
  /** Secondes restantes. */
  t: number;
  /** Secondes passées hors de la salle du boulet principal. */
  away: number;
}

/** Points d'un bouton secret. */
export const SECRET_POINTS = 2500;
/** Pièce rouge touchée, chaque pièce éphémère, et le grand chelem. */
export const RED_COIN_POINTS = 300;
export const RUSH_COIN_POINTS = 40;
export const RUSH_ALL_POINTS = 2000;
/** Chevalier Vapeur : secousse rechargée deux fois plus vite, et plus haute. */

/** Un rayon de Râ : sa ligne brisée et l'œil qu'il touche éventuellement. */
export interface Beam {
  pts: number[];
  glyph: string | null;
}

export interface SessionOptions {
  knightId?: string | null;
  /** Niveau d'entraînement du chevalier (1 à 3). */
  knightLevel?: number;
  /** Talents débloqués par les étoiles. */
  perks?: Perks;
  /** Apparence de la bille. */
  skin?: CharacterLook | null;
  /** Boosts emportés, choisis dans la fiche du niveau. */
  boosts?: BoostId[];
  /** Un boost emporté vient de servir (à retirer du stock). */
  onBoostSpent?: (id: BoostId) => void;
  /** Boulets du niveau déjà sauvés : ils ne reviennent pas, leur cage donne une vie. */
  collected?: Iterable<string>;
  /** Chevaliers déjà délivrés : les relibérer ne les annonce plus. */
  knownKnights?: Iterable<string>;
  /** Score de l'or (étoile « score ») : le HUD colore le score selon le palier atteint. */
  scoreGoal?: number;
  /** Section de départ (le mode test de l'éditeur démarre dans la salle éditée). */
  startSection?: number;
}

export interface FxSink {
  fx(kind: FxKind, x: number, y: number, count: number): void;
  sfx(name: SfxName, intensity: number): void;
  haptic?(ms: number): void;
  /** Vibration forte et saccadée (secousse). */
  rumble?(): void;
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
  /** Instants des derniers passages (garde-fou anti-boucle). */
  private warpTimes: number[] = [];
  /** Miroirs troublés (inactifs) pendant encore ce temps. */
  mirrorBlur = 0;
  /** Canon de relance : présent après un boulet perdu, jusqu'au tir. */
  /** Canon : de relance (tir fixe) ou coup de canon (boost, `aim` = angle de la flèche). */
  cannon: { t: number; fired: number; x: number; y: number; aim: number; hold: number } | null = null;
  /** Boosts utilisés pendant ce niveau (chacun une fois au plus). */
  readonly boostsUsed = new Set<BoostId>();
  /** Temps restant des boosts à durée (s). */
  shieldTime = 0;
  /** Sort de mage sur les flippers : gel (ralentis) ou confusion (inversés). */
  curse: { spell: MageSpell; left: number; total: number; src: Mage } | null = null;
  magnetTime = 0;
  /** Bouclier du Soleil emporté : sauve le boulet une fois. */
  shieldCharge = 0;
  /** Canon emporté, pas encore tiré (bouton en bas à droite). */
  cannonReady = false;
  private readonly onBoostSpent: (id: BoostId) => void;
  /** Temps à battre pour l'étoile (s). */
  readonly timeGoal: number;
  /** Score de l'or (0 = inconnu). */
  readonly scoreGoal: number;
  /** Tourbillon qui tient le boulet. */
  /**
   * Boulet retenu dans un tourbillon : il y reste jusqu'à ce que le joueur
   * appuie sur ÉJECTER ; il part alors dans la direction de la flèche (`aim`).
   */
  spinning: { v: Vortex; t: number; a0: number; aim: number } | null = null;
  /** Le boulet coincé dans un creux d'engrenage (ÉJECTER pour en sortir). */
  geared: { g: Gear; slot: number; t: number } | null = null;
  /** Boulet en route dans un tube pneumatique : ligne brisée (monde), distance parcourue. */
  piping: { from: PipeMouth; to: PipeMouth; pts: number[]; len: number; d: number } | null = null;
  /** Le boulet roule sur une rampe ou un rail (au-dessus du plateau). */
  riding: { ramp: Ramp; route: RampRoute; len: number; d: number; speed: number } | null = null;
  /** Rampes enchaînées (dans le délai RAMP_CHAIN) et moment du dernier passage. */
  rampChain = 0;
  private lastRamp = -99;
  /** Boutons secrets trouvés pendant la partie. */
  readonly secrets = new Set<string>();
  /** Pluie de pièces en cours (pièce rouge) : temps restant et butin. */
  rush: { t: number; time: number; n: number; got: number } | null = null;
  /** Boulets libérés qui jouent avec nous quelques secondes (multiball). */
  allies: Ally[] = [];
  private bossIntroduced = false;
  /** Rayons de Râ du pas courant (pour le rendu). */
  beams: Beam[] = [];
  private inSand = false;
  /** Feu de la forge, d'un brasero ou du dragon (s restantes) : dégâts ×2, ennemis brûlés. */
  heat = 0;
  /** Sorties récentes du couloir d'entrée (anti-boucle). */
  private laneExits: number[] = [];
  private lastLaneExit = -1;
  private loopTrail: { x: number; y: number }[] = [];
  private loopClock = 0;
  /** Nombre de pichenettes anti-boucle données (tests). */
  loopKicks = 0;
  private mirrorRest = 0;
  currentRoom = 0;
  checkpoint: Checkpoint;
  readonly popups: Popup[] = [];
  readonly banners: Banner[] = [];
  readonly knightsFreed: string[] = [];
  readonly knightPower: KnightPower | null;
  /** Niveau d'entraînement du chevalier (1 à 3). */
  readonly knightLevel: number;
  readonly knightColor: string | null;
  readonly perks: Perks;
  /** Boulets déjà sauvés lors de parties précédentes. */
  readonly collected: ReadonlySet<string>;
  readonly knownKnights: ReadonlySet<string>;
  readonly skin: CharacterLook | null;
  /** Ange gardien : une chute rattrapée par niveau. */
  guardianLeft = 0;
  /** Durée restante du gel de la simulation (impacts). */
  hitstop = 0;
  /** Intensité du tremblement d'écran (lue par la caméra). */
  shake = 0;
  nudgeCharge = 1;
  spawnTimer = 0;
  /** Éclair rouge quand un Brouilleur frappe. */
  jamFlash = 0;
  /** Étourdi par un coup d'ennemi : flippers ralentis (secondes restantes). */
  stun = 0;
  /** Répit après un coup : un même assaut ne punit qu'une fois. */
  private hitGrace = 0;
  /** Le boulet a touché une paroi mortelle pendant ce pas. */
  private burned: { x: number; y: number } | null = null;
  completion: CompletionBreakdown | null = null;
  /** Billes sorties du terrain (ne devrait jamais arriver : anti-tunneling). */
  escapes = 0;
  private accumulator = 0;
  private coinChain = 0;
  private lastCoin = -9;
  /** Pulsation du compteur de pièces dans le HUD. */
  coinPulse = 0;
  /** Nombre total de pièces du niveau. */
  readonly coinTotal: number;
  private stuckTimer = 0;
  private inWater = false;
  private prevNudge = false;
  private readonly hooks: Hooks;

  constructor(
    readonly def: LevelDef,
    private readonly sink: FxSink = noFx,
    opts: SessionOptions = {},
  ) {
    this.perks = opts.perks ?? {};
    this.collected = new Set(opts.collected ?? []);
    this.knownKnights = new Set(opts.knownKnights ?? []);
    this.scoreGoal = opts.scoreGoal ?? 0;
    this.skin = opts.skin ?? null;
    this.timeGoal = timeGoal(def);
    if (this.perks.extraBall) this.run.balls += 1;
    if (this.perks.guardian) this.guardianLeft = 1;
    if (this.perks.longCombo) this.run.comboBonus = LONG_COMBO_TIME;
    if (this.perks.fanfare) this.shieldTime = FANFARE_SHIELD;
    this.knightLevel = opts.knightLevel ?? 1;
    if (knightById(opts.knightId ?? null)?.power === 'nova') {
      this.run.comboFloor = (this.kstat(KNIGHT_STATS.novaFloor) - 1) * COMBO_PER_LEVEL;
      this.run.combo = (this.kstat(KNIGHT_STATS.novaStart) - 1) * COMBO_PER_LEVEL;
    }
    this.onBoostSpent = opts.onBoostSpent ?? (() => {});
    const kit = new Set(opts.boosts ?? []);
    if (kit.has('shield')) this.shieldCharge = 1;
    if (kit.has('cannon')) this.cannonReady = true;
    if (kit.has('magnet')) {
      this.magnetTime = Infinity;
      this.onBoostSpent('magnet');
    }
    const knight = knightById(opts.knightId ?? null);
    this.knightPower = knight?.power ?? null;
    this.knightColor = knight?.color ?? null;
    this.hooks = this.makeHooks();
    this.coinTotal = levelCoinTotal(def);
    const first = opts.startSection ?? 0;
    this.build(first, new Set());
    this.checkpoint = { section: first, run: this.run.snapshot() };
    this.banner(def.sections[first]?.name ?? def.name, `Section ${first + 1} / ${def.sections.length}`, 'section');
    // Chaque partie commence par un tir de canon (on vise, puis TIRER).
    this.loadCannon();
  }

  private build(section: number, freed: ReadonlySet<string>): void {
    this.runtime = new LevelRuntime(this.def, { startSection: section, freed, taken: this.run.coinIds, lives: this.collected });
    this.currentSection = section;
    this.currentRoom = this.runtime.sections[section]?.baseRoom ?? 0;
    this.heat = 0;
    this.rush = null;
    this.allies = [];
    this.syncSequences(true);
  }

  get ball() {
    return this.runtime.world.ball;
  }

  // ————————————————————————————————————— Hooks pour les entités
  private makeHooks(): Hooks {
    return {
      score: (base, x, y, opts?: HitOptions) => {
        const before = fireLevel(this.run.multiplier);
        const pts = this.run.hit(base, opts);
        this.popup(`+${pts}`, x, y, this.run.multiplier > 1 ? '#ffd45c' : '#ffffff');
        const fire = fireLevel(this.run.multiplier);
        if (fire > before) {
          const b = this.ball;
          this.popup(fire === 2 ? 'FLAMME BLEUE ! DÉGÂTS ×5' : 'EN FEU ! DÉGÂTS ×2', b.x, b.y - 40, fire === 2 ? '#8fdcff' : '#ffa040');
          this.sink.fx('gold', b.x, b.y, 18);
          this.shake = Math.min(14, this.shake + 4);
          this.sink.haptic?.(30);
        }
      },
      fx: (kind, x, y, count = 8) => this.sink.fx(kind, x, y, count),
      shake: (a) => (this.shake = Math.min(14, this.shake + a)),
      hitstop: (s) => (this.hitstop = Math.max(this.hitstop, s)),
      sfx: (name, i = 1) => this.sink.sfx(name, i),
      targetHit: (id) => this.onTarget(id),
      freeBoulet: (id, x, y, knight, life) => this.onFree(id, x, y, knight, life),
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
      vortex: (v) => this.captureVortex(v),
      flipHourglass: (id, time) => {
        const hg = this.runtime.hourglasses.get(id);
        if (!hg) return;
        hg.time = time;
        hg.left = time;
        this.popup('LE SABLE COULE !', this.ball.x, this.ball.y - 40, '#ffe29a');
      },
      coin: (c) => {
        this.run.coins++;
        if (c instanceof SpilledCoin) {
          // Pièce lâchée et rattrapée : elle revient dans la bourse, sans plus.
        } else if (c instanceof BonusCoin) {
          // Pièce éphémère : elle remplit la bourse, pas le total du niveau.
          this.run.score += RUSH_COIN_POINTS;
          if (this.rush && ++this.rush.got === this.rush.n) this.rushComplete(c);
        } else {
          this.run.coinIds.add(c.id);
          this.run.score += 10;
        }
        // Les pièces enchaînées montent dans les aigus.
        this.coinChain = this.run.time - this.lastCoin < 0.7 ? Math.min(this.coinChain + 1, 12) : 0;
        this.lastCoin = this.run.time;
        this.sink.sfx('coin', this.coinChain / 12);
        this.sink.fx('coin', c.x, c.y, 5);
        this.coinPulse = 0.25;
      },
      jar: (j) => {
        const jar = this.perks.richJars ? j.coins * 2 : j.coins;
        this.run.coins += jar;
        this.run.coinIds.add(j.id);
        this.run.score += 10 * j.coins;
        this.popup(`+${jar} PIÈCES`, j.x, j.y - 26, "#ffd45c");
        this.sink.sfx('coin', 1);
        this.coinPulse = 0.4;
      },
      hourglass: (id) => {
        const hg = this.runtime.hourglasses.get(id);
        return hg && hg.time > 0 ? hg.left / hg.time : 0;
      },
      ballPos: () => this.ball,
      damage: () => (this.knightPower === 'breaker' ? this.kstat(KNIGHT_STATS.breakerDamage) : 1) * fireDamage(this.run.multiplier) * (this.heat > 0 ? 2 : 1),
      popup: (text, x, y, color) => this.popup(text, x, y, color),
      isHot: () => this.isHot(),
      heatBall: () => this.heatBall(),
      killBall: (x, y) => {
        if (!this.burned) this.burned = { x, y };
      },
      enemyDamage: () => (this.knightPower === 'breaker' ? this.kstat(KNIGHT_STATS.breakerEnemy) : 1) * this.run.multiplier * (this.isHot() ? 2 : 1),
      openGate: (id) => {
        for (const e of this.runtime.entities) {
          if (e instanceof SideGate && e.id === id && !e.opening) {
            e.opening = true;
            this.sink.sfx('gate', 1);
            this.shake = Math.min(14, this.shake + 4);
            this.popup('LA HERSE SE LÈVE !', e.side === 'left' ? 90 : 310, e.y - 40, '#ffd45c');
          }
          if (e instanceof Roamer && e.gateId === id) e.release();
        }
      },
      ballHit: (x, y) => this.onBallHit(x, y),
      pushBall: (vx, vy) => {
        const b = this.ball;
        if (b.frozen) return;
        b.vx = vx;
        b.vy = vy;
      },
      accelBall: (ax, ay) => {
        if (this.ball.frozen) return;
        this.runtime.world.extraAx += ax;
        this.runtime.world.extraAy += ay;
      },
      gravity: () => this.runtime.world.gravity,
      near: (room) => room === this.currentRoom,
      ballVel: () => ({ x: this.ball.vx, y: this.ball.vy }),
      enterPipe: (p) => this.enterPipe(p),
      catchGear: (g) => this.catchGear(g),
      rampShot: (r) => this.rampShot(r),
      secretFound: (t) => this.onSecret(t),
      redCoin: (r) => this.onRedCoin(r),
      bossPhase: (b) => this.onBossPhase(b),
      curse: (m) => {
        // Le sort ne touche que les flippers de la salle où joue le boulet.
        if (m.room !== this.currentRoom) return;
        this.curse = { spell: m.spell, left: m.duration, total: m.duration, src: m };
        this.popup(m.spell === 'frost' ? 'FLIPPERS GELÉS !' : 'FLIPPERS INVERSÉS !', 200, this.runtime.rooms[this.currentRoom]!.originY + 470, m.spell === 'frost' ? '#9fe6ff' : '#d79bff');
        this.shake = Math.min(14, this.shake + 3);
        this.sink.sfx('zap', 1);
      },
    };
  }

  /**
   * Téléporte le boulet d'un miroir d'obsidienne au centre de son jumeau, en
   * conservant sa vitesse telle quelle. Le jumeau reste désarmé tant que le
   * boulet ne l'a pas quitté : pas d'aller-retour immédiat entre les deux.
   */
  private warp(from: Mirror): void {
    if (!from.armed || this.mirrorBlur > 0) return;
    const to = this.runtime.entities.find((e): e is Mirror => e instanceof Mirror && e.id === from.to);
    if (!to) return;
    const b = this.ball;
    // Garde-fou : trop de passages rapprochés (boulet coincé entre deux miroirs).
    const now = this.run.time;
    this.warpTimes = this.warpTimes.filter((t) => now - t < WARP_CHAIN_WINDOW);
    if (this.warpTimes.length >= WARP_CHAIN_MAX) {
      this.mirrorBlur = WARP_BLUR;
      this.warpTimes.length = 0;
      this.popup('LE MIROIR SE TROUBLE…', b.x, b.y - 40, '#c8a0ff');
      return;
    }
    this.warpTimes.push(now);
    this.sink.fx('warp', b.x, b.y, 14);
    b.x = to.x;
    b.y = to.y;
    from.armed = false;
    to.armed = false;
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

  /**
   * Séquences : seule la borne attendue est en jeu. Touchée, elle disparaît et
   * la suivante surgit ; la séquence finie, toutes restent cachées (jusqu'au
   * réarmement d'un boss).
   */
  private syncSequences(quiet = false): void {
    // Boss à phases : seules les cibles de la garde en cours sont en jeu.
    const phased = new Set<string>();
    const current = new Set<string>();
    for (const e of this.runtime.entities) {
      if (!(e instanceof BossEntity) || !e.def.phases) continue;
      for (const id of [e.def.vulnerableWhen, ...e.def.phases]) phased.add(id);
      if (e.alive) current.add(e.guard);
    }
    const puzzles = [...this.runtime.puzzles.values()];
    for (const e of this.runtime.entities) {
      if (!(e instanceof Target)) continue;
      const owners = puzzles.filter((p) => p.owns(e.id));
      if (!owners.length) continue;
      let show: boolean | null = null;
      if (owners.some((p) => phased.has(p.def.id))) {
        const p = owners.find((q) => current.has(q.def.id));
        show = !p ? false : p.def.kind === 'sequence' ? p.next === e.id : true;
      } else if (owners.some((p) => p.def.kind === 'sequence')) {
        show = owners.some((p) => p.def.kind === 'sequence' && p.next === e.id);
      }
      if (show === null) continue;
      if (show && e.hidden && !quiet) {
        this.sink.fx('neon', e.x, e.y, 14);
        if (e.room === this.currentRoom) this.sink.sfx('spawn', 0.6);
      }
      e.setHidden(!show);
    }
  }

  /** Ennemis qui se relèvent (mécaniciens du Colosse…). */
  private updateRespawns(dt: number): void {
    for (const e of this.runtime.entities) {
      if (!(e instanceof Enemy) || e.alive || e.respawn <= 0) continue;
      e.down += dt;
      if (e.down < e.respawn) continue;
      e.revive();
      this.sink.fx('steam', e.x, e.y, 16);
      if (e.room === this.currentRoom) {
        this.popup('IL SE RELÈVE !', e.x, e.y - 40, '#ffb070');
        this.sink.sfx('spawn', 0.7);
      }
    }
  }

  private onTarget(id: string): void {
    for (const p of this.runtime.puzzles.values()) {
      if (!p.owns(id)) continue;
      const ev = p.hit(id);
      const target = this.runtime.entities.find(
        (e): e is Target | SunGlyph | Guard | Swordsman | Crossbowman | Roamer | KeyPickup =>
          (e instanceof Target || e instanceof SunGlyph || e instanceof Enemy || e instanceof KeyPickup) && e.id === id,
      );
      const ramp = target ? null : this.runtime.entities.find((e): e is Ramp => e instanceof Ramp && e.id === id);
      const x = target?.x ?? ramp?.x ?? 200;
      const y = target?.y ?? ramp?.y ?? 0;
      if (ev === 'lit') {
        this.hooks.score(250, x, y - 22);
        if (p.def.kind === 'sequence') {
          this.sink.sfx('node', p.lit.size / p.def.targets.length);
          this.popup(`${p.lit.size} / ${p.def.targets.length}`, x, y - 44, '#a6fff0');
        } else this.sink.sfx('target', p.lit.size / p.def.targets.length);
      } else if (ev === 'broken') {
        this.sink.sfx('error', 1);
        this.popup('MAUVAIS ORDRE !', x, y - 30, '#ff4fd8');
        this.shake = Math.min(14, this.shake + 3);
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
    this.syncSequences();
  }

  private onFree(id: string, x: number, y: number, knight?: string, life = false): void {
    const pts = this.run.freeBoulet(id);
    this.spawnAlly(id, x, y);
    if (pts > 0) this.popup(`+${pts}`, x, y - 34, '#ffd45c');
    if (life) {
      // Boulet déjà sauvé : sa cage renfermait une vie bonus.
      this.popup('+1 VIE', x, y - 8, '#7dff8a');
      this.banner('VIE BONUS !', `${this.run.balls} vies`, 'boulet');
      this.sink.haptic?.(40);
      return;
    }
    this.popup('+1 BOULET', x, y - 8, '#7dff8a');
    const n = this.run.freed.size;
    if (knight && !this.knownKnights.has(knight)) {
      this.knightsFreed.push(knight);
      const k = knightById(knight);
      this.banner('CHEVALIER LIBÉRÉ !', k?.name ?? knight, 'knight');
    } else {
      this.banner('BOULET LIBÉRÉ !', `${n} / ${this.runtime.totalBoulets}`, 'boulet');
    }
    this.sink.haptic?.(40);
  }

  // ————————————————————————————————————— Multiball : les boulets libérés
  /** Le boulet libéré bondit hors de sa cage et joue avec nous ALLY_TIME secondes. */
  private spawnAlly(bouletId: string, x: number, y: number): void {
    if (this.allies.length >= MAX_ALLIES || this.status !== 'playing') return;
    const a = -Math.PI / 2 + (this.allies.length % 2 ? 0.5 : -0.5);
    const ball: Ball = { x, y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, r: BALL_RADIUS, spin: 0, frozen: false };
    this.allies.push({ ball, bouletId, t: ALLY_TIME, away: 0 });
    this.runtime.world.extras.push(ball);
    this.popup('RENFORT !', x, y - 56, '#7dff8a');
  }

  /** Ce que les renforts touchent : bumpers, cibles, ennemis, cages, jarres… */
  private allyContacts(list: { ball: Ball; contact: Contact }[]): void {
    for (const { contact } of list) {
      const o = contact.collider.owner;
      const ok =
        o instanceof Bumper ||
        o instanceof Sling ||
        (o instanceof Target && o.variant !== 'secret' && o.variant !== 'brazier') ||
        o instanceof Totem ||
        o instanceof Jar ||
        o instanceof Cage ||
        o instanceof Train ||
        o instanceof CrackedWall ||
        o instanceof GateButton ||
        o instanceof Enemy;
      if (!ok || !o.alive || o.cooldown > 0) continue;
      o.cooldown = 0.08;
      o.onHit(contact, this.hooks);
    }
  }

  private updateAllies(dt: number): void {
    if (!this.allies.length) return;
    const rt = this.runtime;
    const keep: Ally[] = [];
    for (const al of this.allies) {
      const b = al.ball;
      al.t -= dt;
      const room = rt.roomAt(b.y);
      al.away = room.index === this.currentRoom ? 0 : al.away + dt;
      // Il ramasse les pièces qu'il frôle.
      for (const e of rt.entities)
        if (e instanceof Coin && e.alive && Math.abs(e.x - b.x) < 24 && Math.abs(e.y - b.y) < 24 && Math.hypot(e.x - b.x, e.y - b.y) < b.r + e.sensor.r)
          e.onHit({} as Contact, this.hooks);
      const burnt = rt.entities.some((e) => e instanceof Hazard && e.room === room.index && e.touches(b.x, b.y, b.r));
      const drained = burnt || (room.isBase && b.y - room.originY > DRAIN_Y);
      const lost = !Number.isFinite(b.x) || !Number.isFinite(b.y) || b.x < -20 || b.x > ROOM_W + 20 || b.y > ROOM_H + 40;
      if (al.t > 0 && !drained && !lost && al.away < 1 && this.status === 'playing') {
        keep.push(al);
        continue;
      }
      // Il rentre au village : petit nuage, sans perte de vie.
      if (Number.isFinite(b.x) && Number.isFinite(b.y)) this.sink.fx('free', b.x, Math.min(b.y, room.originY + DRAIN_Y), 14);
      if (al.t <= 0) this.popup('À PLUS !', b.x, b.y - 30, '#a6ffb0');
    }
    if (keep.length !== this.allies.length) {
      this.allies = keep;
      rt.world.extras = keep.map((a) => a.ball);
    }
  }

  /** Changement de phase : le boss rugit, referme sa garde et accélère. */
  private onBossPhase(b: BossEntity): void {
    // La garde se referme ; celle de la nouvelle phase part de zéro.
    const before = b.def.phases?.[b.phase - 2] ?? b.def.vulnerableWhen;
    this.runtime.puzzles.get(before)?.reset();
    this.runtime.puzzles.get(b.guard)?.reset();
    const hint = b.def.phaseHints?.[b.phase - 1];
    this.banner(`PHASE ${b.phase}`, hint ?? (b.phase === 2 ? 'Son point faible brille : vise dessous !' : 'Dernière phase : il est furieux !'), 'warning');
    this.sink.sfx('boss', 0.7);
    this.shake = 14;
    this.hitstop = Math.max(this.hitstop, 0.2);
    this.sink.haptic?.(60);
  }

  /** Arrivée dans l'arène : le boss se présente. */
  private introBoss(): void {
    if (this.bossIntroduced) return;
    const boss = this.runtime.entities.find((e): e is BossEntity => e instanceof BossEntity && e.alive && e.room === this.currentRoom);
    if (!boss) return;
    this.bossIntroduced = true;
    this.banner(boss.def.name, 'Trois phases : tiens bon !', 'warning');
    this.sink.sfx('boss', 0.5);
  }

  private onBossDefeated(b: BossEntity): void {
    this.banner('VICTOIRE !', `${b.def.name} est vaincu`, 'knight');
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
    this.stun = Math.max(0, this.stun - dt);
    this.hitGrace = Math.max(0, this.hitGrace - dt);
    this.coinPulse = Math.max(0, this.coinPulse - dt);
    for (const p of this.popups) p.t += dt;
    while (this.popups.length && this.popups[0]!.t > 1.1) this.popups.shift();
    for (const b of this.banners) b.t += dt;
    while (this.banners.length && this.banners[0]!.t > 2.2) this.banners.shift();
    if (this.status !== 'playing') return;
    if (this.rush) this.updateRush(dt);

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
    this.mirrorBlur = Math.max(0, this.mirrorBlur - dt);
    const wasShielded = this.shieldTime > 0;
    this.shieldTime = Math.max(0, this.shieldTime - dt);
    // Le bouclier ne s'éteint pas sous un boulet coincé sous les flippers :
    // il le raccompagne d'abord jusqu'à l'ouverture centrale.
    if (wasShielded && this.shieldTime === 0 && !b.frozen && this.underFlippers()) this.shieldTime = 0.05;
    this.magnetTime = Math.max(0, this.magnetTime - dt);
    if (this.magnetTime > 0) this.pullCoins(dt, MAGNET_RADIUS);
    else if (this.perks.coinMagnet) this.pullCoins(dt, COIN_SENSE_RADIUS);
    this.rearmMirrors(dt);

    if (this.curse) {
      this.curse.left -= dt;
      if (this.curse.left <= 0 || !this.curse.src.alive) this.curse = null;
    }
    const confused = this.curse?.spell === 'confuse';
    const frozen = this.curse?.spell === 'frost' || this.stun > 0;
    for (const f of w.flippers) {
      // Gel : les flippers ne battent plus qu'au ralenti.
      f.speed = frozen ? FLIPPER_SPEED * FROST_SLOW : FLIPPER_SPEED;
      const side = confused ? (f.side === 'left' ? 'right' : 'left') : f.side;
      const pressed = (side === 'left' ? input.left : input.right) && !this.awaitingLaunch;
      if (pressed && !f.pressed && rt.flipperRoom.get(f) === this.currentRoom) this.sink.sfx('flipper', 1);
      f.pressed = pressed;
    }

    // Secousse, ou tir du canon quand il attend (bouton TIRER).
    this.nudgeCharge = Math.min(
      1,
      this.nudgeCharge +
        (dt / NUDGE_RECHARGE) * (this.perks.quickNudge ? QUICK_NUDGE_FACTOR : 1) * (this.knightPower === 'steam' ? this.kstat(KNIGHT_STATS.steamRecharge) : 1),
    );
    const pressed = input.nudge && !this.prevNudge;
    this.prevNudge = input.nudge;
    if (this.cannon) {
      this.updateCannon(dt, input);
      if (pressed) this.launch();
    } else if (pressed) {
      if (this.spinning) this.ejectVortex();
      else if (this.geared) {
        if (!this.ejectGear()) this.sink.sfx('clank', 0.4);
      }
      else this.tryNudge();
    }

    // Apparition.
    if (this.spawnTimer > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        b.frozen = false;
        b.vx = (Math.random() - 0.5) * 60;
        b.vy = 40;
      }
    }

    for (const hg of rt.hourglasses.values()) hg.left = Math.max(0, hg.left - dt);
    if (this.heat > 0) {
      this.heat = Math.max(0, this.heat - dt);
      if (this.heat === 0) this.sink.sfx('splash', 0.3);
    }
    if (this.spinning) this.updateVortex(dt);
    if (this.geared) this.updateGear(dt);
    if (this.piping) this.updatePipe(dt);
    if (this.riding) this.updateRide(dt);
    this.applyFields(dt);
    for (const e of rt.entities) if (e.alive) e.step(dt, this.hooks);
    this.traceBeams();

    const { contacts, flippers, extra } = w.step(dt);
    for (const c of contacts) {
      const owner = c.collider.owner as { onHit?: unknown; cooldown: number; alive: boolean } | null;
      if (owner && typeof owner.onHit === 'function' && owner.alive && owner.cooldown <= 0) {
        owner.cooldown = 0.08;
        (owner as unknown as { onHit: (c: unknown, h: Hooks) => void }).onHit(c, this.hooks);
      } else if (!owner && c.impact > 380) {
        this.sink.sfx('wall', Math.min(1, c.impact / 1600));
      }
    }
    this.allyContacts(extra);
    if (flippers.length && Math.hypot(b.vx, b.vy) > 900) this.sink.haptic?.(8);
    // Garde-fou : une pièce mobile (aiguillage, porte) ne pousse jamais le
    // boulet au travers des murs latéraux de la table.
    if (!b.frozen && !this.piping) {
      const lo = WALL_L + b.r;
      const hi = WALL_R - b.r;
      if (b.x < lo) {
        b.x = lo;
        b.vx = Math.abs(b.vx) * 0.5;
      } else if (b.x > hi) {
        b.x = hi;
        b.vx = -Math.abs(b.vx) * 0.5;
      }
    }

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
    for (const e of rt.entities) if (e instanceof Target || e instanceof SunGlyph) e.lit = this.targetLit(e.id);
    this.updateRespawns(dt);
    this.syncSequences();
    this.updateAllies(dt);
    this.introBoss();

    if (this.run.tick(dt)) this.sink.sfx('comboLost', 1);

    this.trackRoom();
    this.checkPortal(contacts.map((c) => c.collider.owner));
    if (this.status !== 'playing') return;
    this.checkDrain();
    this.checkStuck(dt);
    this.checkLoop(dt);
  }

  // ————————————————————————————————————— Égypte
  /** Le tourbillon happe le boulet : il tourne autour du centre, puis part. */
  private captureVortex(v: Vortex): void {
    const b = this.ball;
    if (this.spinning || b.frozen || v.rest > 0) return;
    this.spinning = { v, t: 0, a0: Math.atan2(b.y - v.y, b.x - v.x), aim: v.out };
    b.frozen = true;
    b.vx = b.vy = 0;
    v.flash = 0.4;
    this.sink.sfx('vortex', 1);
    this.sink.fx('sand', b.x, b.y, 14);
    this.hooks.score(150, v.x, v.y - 40);
  }

  private updateVortex(dt: number): void {
    const s = this.spinning!;
    const v = s.v;
    const b = this.ball;
    s.t += dt;
    // La flèche tourne sans fin autour du tourbillon, en partant du bec.
    s.aim = v.out + s.t * VORTEX_AIM_SPEED;
    // Le boulet est aspiré en spirale vers le centre, puis y tourne doucement.
    const k = Math.min(1, s.t / VORTEX_SPIN);
    const a = s.a0 + s.t * 9;
    const rr = v.r * (0.7 * (1 - k) + 0.12 * k);
    b.x = v.x + Math.cos(a) * rr;
    b.y = v.y + Math.sin(a) * rr;
    b.spin += dt * 30;
    this.stuckTimer = 0;
  }

  /** ÉJECTER : le boulet part du centre dans la direction de la flèche. */
  ejectVortex(): boolean {
    const s = this.spinning;
    if (!s) return false;
    const v = s.v;
    const b = this.ball;
    this.spinning = null;
    this.geared = null;
    b.frozen = false;
    b.x = v.x;
    b.y = v.y;
    b.vx = Math.cos(s.aim) * v.power;
    b.vy = Math.sin(s.aim) * v.power;
    v.rest = 0.9;
    v.flash = 0.4;
    this.stuckTimer = 0;
    this.shake = Math.min(14, this.shake + 4);
    this.sink.sfx('nudge', 0.8);
    this.sink.fx('sand', b.x, b.y, 18);
    return true;
  }

  // ————————————————————————————————————— Engrenages
  /** Le boulet descend au fond d'un creux : il s'y coince et tourne avec l'engrenage. */
  private catchGear(g: Gear): void {
    const b = this.ball;
    if (this.geared || this.spinning || this.piping || b.frozen) return;
    const a = Math.atan2(b.y - g.y, b.x - g.x) - g.angle;
    const step = (Math.PI * 2) / g.teeth;
    const slot = (((Math.round(a / step - 0.5) % g.teeth) + g.teeth) % g.teeth);
    this.geared = { g, slot, t: 0 };
    b.frozen = true;
    b.vx = b.vy = 0;
    g.flash = 0.3;
    this.sink.sfx('clank', 1);
    this.sink.fx('spark', b.x, b.y, 10);
    this.shake = Math.min(14, this.shake + 3);
    this.hooks.popup('ÉJECTER !', Math.min(WALL_R - 60, Math.max(WALL_L + 60, g.x)), g.y - g.r - 18, '#ffd23a');
  }

  private updateGear(dt: number): void {
    const s = this.geared!;
    const g = s.g;
    const b = this.ball;
    s.t += dt;
    const a = g.slotAngle(s.slot);
    b.x = g.x + Math.cos(a) * g.slotR;
    b.y = g.y + Math.sin(a) * g.slotR;
    b.spin += g.omega * dt;
    this.stuckTimer = 0;
  }

  /**
   * On ne s'éjecte que si le boulet est au-dessus du terrain, et qu'il en
   * sortirait sans traverser le mur (engrenages à cheval sur les bords).
   */
  canEjectGear(): boolean {
    const s = this.geared;
    if (!s) return false;
    const g = s.g;
    const b = this.ball;
    const a = g.slotAngle(s.slot);
    const ox = g.x + Math.cos(a) * (g.r + b.r + 2);
    const inside = (x: number) => x >= WALL_L + b.r && x <= WALL_R - b.r;
    return inside(b.x) && inside(ox);
  }

  /**
   * Vitesse de sortie si l'on éjecte maintenant : vers l'extérieur, plus l'élan
   * de la rotation ; jamais droit vers le trou (la flèche de visée la montre).
   */
  gearEjectVelocity(): { x: number; y: number } | null {
    const s = this.geared;
    if (!s) return null;
    const g = s.g;
    const a = g.slotAngle(s.slot);
    const out = g.r + this.ball.r + 2;
    const vx = Math.cos(a) * GEAR_EJECT - Math.sin(a) * g.omega * out;
    let vy = Math.sin(a) * GEAR_EJECT + Math.cos(a) * g.omega * out;
    if (vy > 0) vy = -Math.abs(vy) * 0.6 - 300;
    return { x: vx, y: vy };
  }

  /** ÉJECTER : le boulet jaillit de son creux, vers l'extérieur de l'engrenage. */
  ejectGear(): boolean {
    const s = this.geared;
    if (!s || !this.canEjectGear()) return false;
    const g = s.g;
    const b = this.ball;
    const v = this.gearEjectVelocity()!;
    this.geared = null;
    const a = g.slotAngle(s.slot);
    const out = g.r + b.r + 2;
    b.frozen = false;
    b.x = g.x + Math.cos(a) * out;
    b.y = g.y + Math.sin(a) * out;
    b.vx = v.x;
    b.vy = v.y;
    g.rest = 0.8;
    g.flash = 0.3;
    this.stuckTimer = 0;
    this.shake = Math.min(14, this.shake + 4);
    this.sink.sfx('nudge', 0.8);
    this.sink.fx('steam', b.x, b.y, 14);
    return true;
  }

  // ————————————————————————————————————— Rampes, rails et secrets
  /**
   * Le boulet arrive dans la bouche d'une rampe : assez vite et dans le bon
   * sens, il monte ; trop lent, il retombe vers le plateau.
   */
  private rampShot(r: Ramp): void {
    const b = this.ball;
    if (this.riding || this.piping || b.frozen) return;
    const dx = Math.cos(r.entry);
    const dy = Math.sin(r.entry);
    const along = b.vx * dx + b.vy * dy;
    // Il passe devant la bouche sans y entrer (ou en ressort) : rien.
    if (along < 80) return;
    const locked = this.runtime.rampLocked(r);
    if (locked || along < r.minSpeed) {
      const back = along * 0.45 + 160;
      const mouth = r.style === 'rail' ? RAIL_MOUTH : RAMP_MOUTH;
      b.x = r.x - dx * (mouth + b.r * 0.5);
      b.y = r.y - dy * (mouth + b.r * 0.5);
      b.vx = -dx * back + (Math.random() - 0.5) * 60;
      b.vy = -dy * back;
      r.rest = 0.5;
      r.miss = 0.6;
      this.sink.sfx('rampMiss', 1);
      if (r.cooldown <= 0) this.popup(locked ? 'FERMÉE !' : 'PLUS FORT !', r.x, r.y - 30, '#ffb050');
      r.cooldown = 1.2;
      return;
    }
    // Aiguillage : le levier choisit le parcours.
    const route = r.routes[r.lever && this.runtime.levers.get(r.lever) ? 1 : 0] ?? r.routes[0]!;
    this.riding = { ramp: r, route, len: route.len, d: 0, speed: Math.max(650, Math.min(1150, along)) };
    b.frozen = true;
    r.rest = 1;
    r.shots++;
    r.flash = 0.5;
    // Enchaîner les rampes rapporte de plus en plus.
    this.rampChain = this.run.time - this.lastRamp < RAMP_CHAIN ? this.rampChain + 1 : 1;
    this.lastRamp = this.run.time;
    const n = this.rampChain;
    this.hooks.score(RAMP_POINTS * n, r.x, r.y - 30, { comboGain: 2 });
    // Rampe express : elle file vers une salle du dessus.
    const express = this.runtime.roomAt(route.path[route.path.length - 1]!).index > r.room;
    this.popup(n > 1 ? `RAMPES ×${n} !` : express ? 'EXPRESS !' : r.style === 'rail' ? 'RAIL !' : 'RAMPE !', r.x, r.y - 56, n > 1 || express ? '#7dff8a' : '#ffe27a');
    this.sink.sfx('ramp', Math.min(1, 0.5 + n * 0.15));
    this.sink.haptic?.(20);
    this.shake = Math.min(14, this.shake + 2);
    if (r.id) this.onTarget(r.id);
  }

  private updateRide(dt: number): void {
    const p = this.riding!;
    const r = p.ramp;
    const b = this.ball;
    p.d = Math.min(p.len, p.d + p.speed * dt);
    // Le boulet ralentit un peu dans la montée, sans jamais s'arrêter.
    p.speed = Math.max(560, p.speed - 260 * dt);
    let left = p.d;
    const pts = p.route.path;
    for (let k = 2; k < pts.length; k += 2) {
      const ax = pts[k - 2]!;
      const ay = pts[k - 1]!;
      const seg = Math.hypot(pts[k]! - ax, pts[k + 1]! - ay);
      if (left <= seg || k === pts.length - 2) {
        const t = seg > 0 ? Math.min(1, left / seg) : 1;
        const nx = ax + (pts[k]! - ax) * t;
        const ny = ay + (pts[k + 1]! - ay) * t;
        // Vitesse affichée (traînée, humeur) : celle du parcours.
        b.vx = (nx - b.x) / Math.max(dt, 1e-4);
        b.vy = (ny - b.y) / Math.max(dt, 1e-4);
        b.x = nx;
        b.y = ny;
        break;
      }
      left -= seg;
    }
    b.spin += dt * 24;
    this.stuckTimer = 0;
    if (p.d < p.len) return;
    // Sortie : le boulet redescend sur le plateau.
    this.riding = null;
    b.frozen = false;
    b.vx = Math.cos(p.route.out) * p.route.power;
    b.vy = Math.sin(p.route.out) * p.route.power;
    r.rest = 0.6;
    this.sink.sfx('wall', 0.6);
    this.sink.fx('spark', b.x, b.y, 8);
  }

  /** Un bouton secret est trouvé : fanfare, points, et le passage s'ouvre. */
  private onSecret(t: Target): void {
    this.secrets.add(t.id);
    this.hooks.score(SECRET_POINTS, t.x, t.y - 30, { comboGain: 3 });
    this.popup('SECRET !', t.x, t.y - 56, '#ffd45c');
    const n = this.secrets.size;
    const total = this.runtime.secretIds.length;
    this.banner('SECRET TROUVÉ !', `${n} / ${total} dans ce niveau`, 'checkpoint');
    this.sink.sfx('secret', 1);
    this.sink.fx('gold', t.x, t.y, 30);
    this.sink.haptic?.(60);
    this.hitstop = Math.max(this.hitstop, 0.12);
    this.shake = Math.min(14, this.shake + 4);
  }

  // ————————————————————————————————————— Pièce rouge
  /**
   * Pièce rouge : des pièces éphémères surgissent aux quatre coins de la salle,
   * le temps d'un compte à rebours.
   */
  /**
   * Une attaque ennemie touche le boulet : le multiplicateur perd un cran, le
   * boulet lâche quelques pièces (à rattraper vite) et reste étourdi un instant
   * (flippers ralentis). Le bouclier en protège ; un même assaut ne compte qu'une fois.
   */
  private onBallHit(x: number, y: number): void {
    if (this.hitGrace > 0 || this.shieldTime > 0 || this.status !== 'playing') return;
    this.hitGrace = HIT_GRACE;
    const before = this.run.multiplier;
    const lost = this.run.struck();
    this.stun = STUN_TIME;
    const room = this.currentRoom;
    // Les pièces jaillissent autour du boulet, assez loin pour qu'il faille aller les chercher.
    const spots = this.freeSpots(room, 40)
      .filter((p) => Math.hypot(p.x - x, p.y - y) > 45)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      .slice(0, lost);
    const world = this.runtime.world;
    spots.forEach((p, k) => {
      const c = new SpilledCoin(room, p.x, p.y, `spill/${this.run.time.toFixed(2)}/${k}`, SPILL_TIME);
      this.runtime.entities.push(c);
      for (const col of c.colliders) world.colliders.push(col);
    });
    // Pièces sans place libre : perdues pour de bon.
    if (lost) this.sink.fx('coin', x, y, 6 * lost);
    this.popup(before > 1 ? `COMBO ×${this.run.multiplier}` : 'ÉTOURDI !', x, y - 52, '#ffb35c');
    this.sink.sfx('jam', 0.6);
    this.sink.haptic?.(30);
    this.shake = Math.min(14, this.shake + 4);
  }

  private onRedCoin(r: RedCoin): void {
    const spots = this.freeSpots(r.room, r.n);
    const world = this.runtime.world;
    spots.forEach((p, k) => {
      // Elles apparaissent en vague, l'une après l'autre.
      const c = new BonusCoin(r.room, p.x, p.y, `${r.id}/rush/${k}`, 0.04 * k);
      this.runtime.entities.push(c);
      for (const col of c.colliders) world.colliders.push(col);
    });
    this.rush = { t: r.time, time: r.time, n: spots.length, got: 0 };
    this.hooks.score(RED_COIN_POINTS, r.x, r.y - 30, { comboGain: 2 });
    this.popup('PLUIE DE PIÈCES !', r.x, r.y - 56, '#ff6a5a');
    this.sink.sfx('secret', 0.8);
    this.sink.fx('gold', r.x, r.y, 24);
    this.sink.haptic?.(40);
    this.shake = Math.min(14, this.shake + 3);
  }

  private updateRush(dt: number): void {
    const rush = this.rush!;
    rush.t -= dt;
    for (const e of this.runtime.entities) if (e instanceof BonusCoin) e.delay = Math.max(0, e.delay - dt);
    if (rush.t > 0) return;
    // Temps écoulé : les pièces restantes s'évanouissent.
    for (const e of this.runtime.entities) {
      if (!(e instanceof BonusCoin) || e instanceof SpilledCoin || !e.alive) continue;
      e.kill();
      this.sink.fx('spark', e.x, e.y, 4);
    }
    this.rush = null;
  }

  private rushComplete(c: Coin): void {
    this.hooks.score(RUSH_ALL_POINTS, c.x, c.y - 30, { comboGain: 2 });
    this.popup('TOUTES !', c.x, c.y - 56, '#7dff8a');
    this.sink.sfx('secret', 1);
    this.rush = null;
  }

  /**
   * Places libres et accessibles d'une salle : loin des murs et des éléments,
   * hors des recoins fermés et des tabliers de rampe, réparties sur le plateau.
   */
  private freeSpots(room: number, n: number): { x: number; y: number }[] {
    const rt = this.runtime;
    const oy = rt.rooms[room]!.originY;
    const cols = rt.world.colliders.filter((c) => c.active && !c.sensor);
    const segD = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(px - ax - dx * t, py - ay - dy * t);
    };
    const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): boolean => {
      const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
      const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
      const d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
      return d1 * d2 < 0 && d3 * d4 < 0;
    };
    const ramps = rt.entities.filter((e): e is Ramp => e instanceof Ramp && e.room === room);
    const coins = rt.entities.filter((e) => e instanceof Coin && e.alive && e.room === room);
    const hub = { x: ROOM_W / 2, y: oy + 470 };
    const nearRamp = (px: number, py: number): boolean =>
      ramps.some((r) => {
        for (const { path: q } of r.routes) for (let k = 2; k < q.length; k += 2) if (segD(px, py, q[k - 2]!, q[k - 1]!, q[k]!, q[k + 1]!) < 26) return true;
        return false;
      });
    const cand: { x: number; y: number }[] = [];
    for (let row = 0, y = 70; y <= 450; y += 36, row++) {
      for (let x = 58 + (row % 2) * 17; x <= 342; x += 34) {
        const py = y + oy;
        const blocked = cols.some((c) =>
          c.kind === 'circle' ? Math.hypot(x - c.x, py - c.y) < c.r + 22 : segD(x, py, c.ax, c.ay, c.bx, c.by) < c.thickness + 22,
        );
        if (blocked) continue;
        // Accessible : rien ne la sépare du centre du plateau (recoins fermés exclus).
        if (cols.some((c) => c.kind === 'segment' && cross(x, py, hub.x, hub.y, c.ax, c.ay, c.bx, c.by))) continue;
        if (coins.some((c) => Math.hypot(x - c.x, py - c.y) < 22)) continue;
        if (nearRamp(x, py)) continue;
        cand.push({ x, y: py });
      }
    }
    // Choix réparti : chaque nouvelle pièce, le plus loin possible des autres.
    const out: { x: number; y: number }[] = [];
    while (out.length < n && cand.length) {
      let best = 0;
      let bestD = -1;
      cand.forEach((p, i) => {
        const d = out.length ? Math.min(...out.map((q) => Math.hypot(p.x - q.x, p.y - q.y))) : Math.random();
        if (d > bestD) {
          bestD = d;
          best = i;
        }
      });
      out.push(cand.splice(best, 1)[0]!);
    }
    return out;
  }

  // ————————————————————————————————————— Cité Vapeur
  /** Le tube pneumatique aspire le boulet : il file jusqu'à la bouche jumelle. */
  private enterPipe(from: PipeMouth): void {
    const b = this.ball;
    if (this.piping || b.frozen || from.rest > 0) return;
    const to = this.runtime.entities.find((e): e is PipeMouth => e instanceof PipeMouth && e.id === from.to);
    if (!to) return;
    const pts = [from.x, from.y, ...from.via, to.x, to.y];
    let len = 0;
    for (let k = 2; k < pts.length; k += 2) len += Math.hypot(pts[k]! - pts[k - 2]!, pts[k + 1]! - pts[k - 1]!);
    this.piping = { from, to, pts, len, d: 0 };
    b.frozen = true;
    b.x = from.x;
    b.y = from.y;
    b.vx = b.vy = 0;
    from.flash = 0.4;
    this.sink.sfx('pipe', 1);
    this.sink.fx('steam', from.x, from.y, 12);
    this.hooks.score(150, from.x, from.y - 30);
  }

  private updatePipe(dt: number): void {
    const p = this.piping!;
    const b = this.ball;
    // Tuyau mural : le boulet est aussitôt téléporté à l'autre bout.
    p.d = p.from instanceof WallPipe ? p.len : Math.min(p.len, p.d + PIPE_SPEED * dt);
    let left = p.d;
    for (let k = 2; k < p.pts.length; k += 2) {
      const ax = p.pts[k - 2]!;
      const ay = p.pts[k - 1]!;
      const seg = Math.hypot(p.pts[k]! - ax, p.pts[k + 1]! - ay);
      if (left <= seg || k === p.pts.length - 2) {
        const t = seg > 0 ? Math.min(1, left / seg) : 1;
        b.x = ax + (p.pts[k]! - ax) * t;
        b.y = ay + (p.pts[k + 1]! - ay) * t;
        break;
      }
      left -= seg;
    }
    b.spin += dt * 20;
    this.stuckTimer = 0;
    if (p.d < p.len) return;
    // Sortie : le boulet jaillit du bec de la bouche d'arrivée.
    const to = p.to;
    this.piping = null;
    this.riding = null;
    b.frozen = false;
    b.x = to.x + Math.cos(to.out) * (PIPE_RADIUS + 2);
    b.y = to.y + Math.sin(to.out) * (PIPE_RADIUS + 2);
    const speed = to instanceof WallPipe ? WALL_PIPE_EXIT : to.power;
    b.vx = Math.cos(to.out) * speed;
    b.vy = Math.sin(to.out) * speed;
    to.rest = 0.6;
    p.from.rest = 0.6;
    to.flash = 0.4;
    this.shake = Math.min(14, this.shake + 3);
    this.sink.sfx('nudge', 0.7);
    this.sink.fx('steam', b.x, b.y, 14);
  }

  /** Trace les rayons de Râ : ils rebondissent sur les scarabées et allument les yeux solaires. */
  private traceBeams(): void {
    const rt = this.runtime;
    this.beams = [];
    const sources = rt.entities.filter((e): e is SunSource => e instanceof SunSource);
    if (!sources.length) return;
    const glyphs = rt.entities.filter((e): e is SunGlyph => e instanceof SunGlyph);
    for (const g of glyphs) g.beamed = false;
    for (const src of sources) {
      const room = rt.rooms[src.room]!;
      let x = src.x;
      let y = src.y;
      let dx = Math.cos(src.angle);
      let dy = Math.sin(src.angle);
      const pts = [x, y];
      let glyph: SunGlyph | null = null;
      let skip: AnyEntity | null = null;
      for (let bounce = 0; bounce < 8; bounce++) {
        let best = 1400;
        let hit: { kind: 'stop' } | { kind: 'mirror'; s: Scarab } | { kind: 'glyph'; g: SunGlyph } = { kind: 'stop' };
        // Murs de la salle.
        for (const s of rt.statics) {
          if (s.room !== src.room) continue;
          const t = raySeg(x, y, dx, dy, s.ax, s.ay, s.bx, s.by);
          if (t !== null && t > 0.5 && t < best) {
            best = t;
            hit = { kind: 'stop' };
          }
        }
        for (const e of rt.entities) {
          if (!e.alive || e.room !== src.room || e === skip) continue;
          if (e instanceof Scarab) {
            const cx = Math.cos(e.angle) * SCARAB_MIRROR;
            const cy = Math.sin(e.angle) * SCARAB_MIRROR;
            const t = raySeg(x, y, dx, dy, e.x - cx, e.y - cy, e.x + cx, e.y + cy);
            if (t !== null && t > 0.5 && t < best) {
              best = t;
              hit = { kind: 'mirror', s: e };
            }
            continue;
          }
          if (e instanceof SunGlyph) {
            const t = rayCircle(x, y, dx, dy, e.x, e.y, 14);
            if (t !== null && t < best) {
              best = t;
              hit = { kind: 'glyph', g: e };
            }
            continue;
          }
          for (const c of e.colliders) {
            if (!c.active || c.sensor) continue;
            const t = c.kind === 'circle' ? rayCircle(x, y, dx, dy, c.x, c.y, c.r) : raySeg(x, y, dx, dy, c.ax, c.ay, c.bx, c.by);
            if (t !== null && t > 0.5 && t < best) {
              best = t;
              hit = { kind: 'stop' };
            }
          }
        }
        x += dx * best;
        y = Math.max(room.originY, Math.min(room.originY + ROOM_H, y + dy * best));
        pts.push(x, y);
        if (hit.kind === 'mirror') {
          // Réflexion sur le plan du miroir.
          const nx = -Math.sin(hit.s.angle);
          const ny = Math.cos(hit.s.angle);
          const d = dx * nx + dy * ny;
          dx -= 2 * d * nx;
          dy -= 2 * d * ny;
          skip = hit.s;
          continue;
        }
        if (hit.kind === 'glyph') glyph = hit.g;
        break;
      }
      this.beams.push({ pts, glyph: glyph?.id ?? null });
      if (glyph) {
        glyph.beamed = true;
        if (!this.targetLit(glyph.id)) {
          this.onTarget(glyph.id);
          this.sink.sfx('beam', 1);
          this.sink.fx('gold', glyph.x, glyph.y, 16);
        }
      }
    }
  }

  /** Un miroir désarmé se réarme dès que le boulet a quitté son disque. */
  private rearmMirrors(dt: number): void {
    const b = this.ball;
    const reach = MIRROR_RADIUS + BALL_RADIUS + 2;
    // Un boulet immobilisé contre un miroir désarmé (fond de niche) finirait
    // coincé : au bout d'un instant, le miroir se réarme et l'emporte.
    const slow = !b.frozen && Math.hypot(b.vx, b.vy) < 80;
    this.mirrorRest = slow ? this.mirrorRest + dt : 0;
    for (const e of this.runtime.entities) {
      if (!(e instanceof Mirror) || e.armed) continue;
      if (Math.hypot(b.x - e.x, b.y - e.y) > reach || this.mirrorRest > 0.6) e.armed = true;
    }
  }

  private updateCannon(dt: number, input: InputState): void {
    const c = this.cannon!;
    c.t += dt;
    const b = this.ball;
    if (c.fired < 0) {
      // Visée : flèche gauche / droite (ou moitiés de l'écran), lente puis rapide.
      const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (turn !== 0 && c.t >= CANNON_INTRO * 0.6) {
        c.hold += dt;
        const speed = c.hold < CANNON_TURN_RAMP ? CANNON_TURN_SLOW : CANNON_TURN_FAST;
        c.aim = Math.max(-Math.PI / 2 - AIM_CANNON_SWEEP, Math.min(-Math.PI / 2 + AIM_CANNON_SWEEP, c.aim + turn * speed * dt));
      } else c.hold = 0;
      // Le boulet attend dans la gueule du canon, qui surgit du bas.
      const k = Math.min(1, c.t / CANNON_INTRO);
      const slide = (1 - easeOut(k)) * 110;
      const m = this.cannonMouth();
      b.x = m.x;
      b.y = m.y + slide;
    } else if (c.t - c.fired > 1.2) {
      this.cannon = null;
    }
  }

  /** Le canon tire le boulet en attente (bouton TIRER), dans la direction visée. */
  launch(): boolean {
    const c = this.cannon;
    if (!c || c.fired >= 0 || this.status !== 'playing' || c.t < CANNON_INTRO * 0.6) return false;
    const b = this.ball;
    const m = this.cannonMouth();
    b.x = m.x;
    b.y = m.y;
    b.vx = Math.cos(c.aim) * AIM_CANNON_SPEED;
    b.vy = Math.sin(c.aim) * AIM_CANNON_SPEED;
    b.frozen = false;
    c.fired = c.t;
    this.stuckTimer = 0;
    this.shake = Math.min(14, this.shake + 7);
    this.sink.sfx('nudge', 1);
    this.sink.fx('stone', m.x, m.y, 16);
    this.sink.fx('spark', m.x, m.y, 10);
    this.sink.haptic?.(30);
    return true;
  }

  /** Bouche du canon : là où attend le boulet, selon la visée. */
  cannonMouth(): { x: number; y: number } {
    const c = this.cannon!;
    return { x: c.x + Math.cos(c.aim) * CANNON_LEN, y: c.y + Math.sin(c.aim) * CANNON_LEN };
  }

  /** Le canon attend qu’on appuie sur TIRER. */
  get awaitingLaunch(): boolean {
    return !!this.cannon && this.cannon.fired < 0;
  }

  private targetLit(id: string): boolean {
    for (const p of this.runtime.puzzles.values()) if (p.owns(id)) return p.lit.has(id);
    return false;
  }

  /**
   * Sortie du couloir d'entrée : le boulet est dévié vers l'intérieur de la
   * salle. Sans cela, un obstacle plat au-dessus du couloir (planche, porte,
   * mur) le renvoie tout droit dans le couloir, qui le relance : boucle sans fin.
   * Exception : la sortie du plafond est juste au-dessus et ouverte, le boulet
   * file alors tout droit (sauf s'il retombe : le passage est barré).
   */
  private deflectLaneExit(u: Updraft): void {
    const rt = this.runtime;
    const b = rt.world.ball;
    const room = rt.rooms[u.room]!;
    const ly = b.y - room.originY;
    if (ly > LANE_TOP + 14 || b.vy > -100) return;
    const now = this.run.time;
    if (now - this.lastLaneExit > 0.4) {
      this.laneExits = this.laneExits.filter((t) => now - t < 8);
      this.laneExits.push(now);
      this.lastLaneExit = now;
    }
    // Sortie ouverte juste au-dessus : tout droit, sauf si le boulet est déjà
    // retombé dans le couloir (quelque chose barre le passage, ex. une porte).
    const straightUp = rt.updrafts.some(
      (o) => o.room === u.room && !o.lane && rt.updraftActive(o) && b.x >= o.zone.x0 && b.x <= o.zone.x1,
    );
    if (straightUp && this.laneExits.length < 2) return;
    // Si le boulet revient malgré tout dans le couloir, on le pousse plus fort.
    const kick = this.laneExits.length >= 3 ? LANE_KICK * 1.8 : LANE_KICK;
    const inward = u.lane === 'left' ? 1 : -1;
    if (b.vx * inward < kick) b.vx = inward * kick;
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
      if (u.lane) this.deflectLaneExit(u);
    }
    // Courants d'eau : poussée, flottaison et freinage.
    let wet = false;
    for (const c of rt.currents) {
      if (b.x < c.x0 || b.x > c.x1 || b.y < c.y0 || b.y > c.y1) continue;
      const dir = rt.currentDir(c);
      if (dir === 'off') continue;
      // Bout aval d'un courant horizontal : il lâche le boulet, qui retombe,
      // au lieu de le plaquer sans fin contre le mur.
      if (dir === 'left' && b.x < c.x0 + CURRENT_RELEASE) continue;
      if (dir === 'right' && b.x > c.x1 - CURRENT_RELEASE) continue;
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
    // Sables mouvants : le boulet s'enlise (freiné, à peine porté par la gravité).
    let sand = false;
    for (const q of rt.quicksands) {
      if (b.x < q.x0 || b.x > q.x1 || b.y < q.y0 || b.y > q.y1) continue;
      sand = true;
      const w = rt.world;
      w.extraAy -= w.gravity * 0.72;
      w.extraAx -= b.vx * 8;
      w.extraAy -= b.vy * 8;
    }
    // Forge : le boulet qui la traverse prend feu.
    for (const f of rt.forges) {
      if (b.x < f.x0 || b.x > f.x1 || b.y < f.y0 || b.y > f.y1) continue;
      this.heatBall();
    }
    if (sand && !this.inSand) {
      this.sink.sfx('sand', Math.min(1, Math.hypot(b.vx, b.vy) / 1200));
      this.sink.fx('sand', b.x, b.y, 12);
    }
    this.inSand = sand;
    if (this.knightPower === 'magnet') {
      let best: Target | null = null;
      const range = this.kstat(KNIGHT_STATS.magnetRange);
      const force = this.kstat(KNIGHT_STATS.magnetForce);
      let bestD = range;
      for (const e of rt.entities) {
        if (!(e instanceof Target) || e.lit || !e.alive) continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) {
        rt.world.extraAx += ((best.x - b.x) / bestD) * force;
        rt.world.extraAy += ((best.y - b.y) / bestD) * force;
      }
    }
    void dt;
  }

  /** Effet du pouvoir du chevalier à son niveau. */
  private kstat(table: readonly number[]): number {
    return atLevel(table, this.knightLevel);
  }

  tryNudge(): boolean {
    const b = this.ball;
    if (this.nudgeCharge < 1 || b.frozen || this.status !== 'playing') return false;
    this.nudgeCharge = 0;
    b.vy -= this.knightPower === 'steam' ? this.kstat(KNIGHT_STATS.steamLift) : 420;
    b.vx += (b.x < ROOM_W / 2 ? 1 : -1) * 140;
    if (this.knightPower === 'steam') this.sink.fx('steam', b.x, b.y + 10, 12);
    this.shake = Math.min(14, this.shake + 6);
    this.sink.sfx('nudge', 1);
    this.sink.rumble?.();
    if (this.knightPower === 'shockwave') {
      this.sink.fx('shock', b.x, b.y, 30);
      for (const e of this.runtime.entities) {
        if (!e.alive || Math.hypot(e.x - b.x, e.y - b.y) > this.kstat(KNIGHT_STATS.shockRadius)) continue;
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

  /** Le boulet est-il sous les flippers, au-dessus du trou de la salle de base ? */
  private underFlippers(): boolean {
    const b = this.runtime.world.ball;
    const room = this.runtime.roomAt(b.y);
    return room.isBase && b.x > HOLE_X0 - 60 && b.x < HOLE_X1 + 60 && b.y - room.originY > FLIPPER_Y;
  }

  /**
   * Rebond sur le Bouclier du Soleil. Sous un flipper, renvoyer le boulet vers
   * le haut le coincerait contre le dessous de la palette : il roule d'abord
   * jusqu'au centre, puis repart droit dans l'ouverture entre les flippers.
   * Renvoie vrai pour un simple roulement (sans son ni éclat).
   */
  private shieldBounce(b: { x: number; y: number; vx: number; vy: number }, originY: number): boolean {
    const off = b.x - ROOM_W / 2;
    if (Math.abs(off) > 14 && b.y - originY < SHIELD_ROLL_Y + 4) {
      // Assez bas pour passer sous la pointe du flipper.
      b.y = originY + Math.max(b.y - originY, SHIELD_Y) + 0;
      b.y = Math.min(b.y, originY + SHIELD_ROLL_Y);
      b.vy = 40;
      b.vx = -Math.sign(off) * 420;
      return true;
    }
    b.y = originY + SHIELD_Y;
    b.vy = -1150;
    b.vx = (Math.random() - 0.5) * 60;
    return false;
  }

  private checkDrain(): void {
    const rt = this.runtime;
    const b = rt.world.ball;
    const burned = this.burned;
    this.burned = null;
    if (b.frozen) return;
    // Paroi mortelle : le boulet est perdu, sans ange gardien ni bouclier.
    if (burned && this.status === 'playing') {
      this.sink.fx('spark', burned.x, burned.y, 24);
      this.sink.fx('stone', burned.x, burned.y, 10);
      this.popup('BRÛLÉ !', burned.x, burned.y - 30, '#ff6a3a');
      this.hitstop = Math.max(this.hitstop, 0.08);
      this.drain();
      return;
    }
    const room = rt.roomAt(b.y);
    const local = b.y - room.originY;
    const escaped =
      !Number.isFinite(b.x) || !Number.isFinite(b.y) || b.x < -20 || b.x > ROOM_W + 20 || b.y > ROOM_H + 40 || b.y < rt.topY - 60;
    if (escaped) this.escapes++;
    // Le boulet qui remonte par un passage central, entre les flippers, n'est pas perdu.
    const arriving = room.passage?.side === 'center' && !room.passage.sealed;
    const overHole = room.isBase && !arriving && b.x > HOLE_X0 - 60 && b.x < HOLE_X1 + 60;
    // Bouclier du Soleil : la barrière renvoie le boulet vers les flippers.
    if (this.shieldTime > 0 && overHole && local > SHIELD_Y && b.vy > 0) {
      if (this.shieldBounce(b, room.originY)) return;
      this.sink.sfx('shield', 1);
      this.sink.fx('gold', b.x, b.y, 12);
      this.shake = Math.min(14, this.shake + 3);
      return;
    }
    // Bouclier emporté : il sauve le boulet une fois (après l'Ange gardien, gratuit).
    if (this.shieldCharge > 0 && this.guardianLeft <= 0 && overHole && local > SHIELD_Y && b.vy > 0 && !escaped) {
      this.shieldCharge = 0;
      this.shieldTime = Math.max(this.shieldTime, 0.6);
      this.shieldBounce(b, room.originY);
      this.sink.sfx('shield', 1);
      this.sink.fx('gold', b.x, b.y, 16);
      this.shake = Math.min(14, this.shake + 3);
      this.popup('BOUCLIER DU SOLEIL !', b.x, b.y - 40, '#ffd45c');
      this.onBoostSpent('shield');
      return;
    }
    const inDrain = overHole && local > DRAIN_Y;
    // Ange gardien : la première chute du niveau est rattrapée.
    if (inDrain && !escaped && this.guardianLeft > 0) {
      this.guardianLeft = 0;
      b.y = room.originY + SHIELD_Y;
      b.vy = -1050;
      b.vx = (b.x < ROOM_W / 2 ? 1 : -1) * 120;
      this.sink.sfx('shield', 1);
      this.sink.fx('gold', b.x, b.y, 16);
      this.popup('ANGE GARDIEN !', b.x, b.y - 40, '#fff2b0');
      return;
    }
    if (escaped || inDrain) this.drain();
  }

  /**
   * Anti-boucle : un boulet qui fait le yo-yo (rebonds verticaux sans fin sur
   * un bumper, couloir qui le relance contre un plafond, fontaine qui le tient
   * en l'air…) ou qui tourne dans un mouchoir de poche pendant LOOP_WINDOW
   * secondes, loin des flippers, reçoit une pichenette latérale vers le centre.
   */
  private checkLoop(dt: number): void {
    const b = this.ball;
    const room = this.runtime.rooms[this.currentRoom]!;
    if (b.frozen || this.spinning || this.geared || this.piping || this.riding || b.y - room.originY > 520) {
      this.loopTrail = [];
      this.loopClock = 0;
      return;
    }
    // Une aspiration vers la salle du dessus monte tout droit : c'est voulu.
    const rt = this.runtime;
    const lifted = rt.updrafts.some(
      (u) => rt.updraftActive(u) && b.x >= u.zone.x0 && b.x <= u.zone.x1 && b.y >= u.zone.y0 && b.y <= u.zone.y1,
    );
    if (lifted) return;
    this.loopClock += dt;
    if (this.loopClock < LOOP_SAMPLE) return;
    this.loopClock = 0;
    this.loopTrail.push({ x: b.x, y: b.y });
    if (this.loopTrail.length < LOOP_WINDOW / LOOP_SAMPLE) return;
    if (this.loopTrail.length > LOOP_WINDOW / LOOP_SAMPLE) this.loopTrail.shift();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of this.loopTrail) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    const yoyo = x1 - x0 < 26;
    const cramped = x1 - x0 < 70 && y1 - y0 < 70;
    if (!yoyo && !cramped) return;
    this.loopTrail = [];
    const dir = b.x < ROOM_W / 2 ? 1 : -1;
    b.vx = dir * (240 + Math.random() * 120);
    b.vy = Math.min(b.vy, -150);
    this.loopKicks++;
    this.sink.fx('spark', b.x, b.y, 8);
    this.popup('HOP !', b.x, b.y - 20, '#ffffff');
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
    this.heat = 0;
    const dead = this.run.drain();
    this.sink.sfx('drain', 1);
    this.shake = Math.min(14, this.shake + 8);
    this.sink.haptic?.(80);
    if (dead) {
      this.status = 'dead';
      this.ball.frozen = true;
      return;
    }
    const n = this.run.balls;
    this.banner('VIE PERDUE !', `${n} vie${n > 1 ? 's' : ''} restante${n > 1 ? 's' : ''}`, 'warning');
    this.loadCannon();
  }

  /** Un nouveau boulet arrive par le canon, en bas au centre de la salle de base. */
  private loadCannon(): void {
    this.spinning = null;
    this.geared = null;
    this.piping = null;
    this.riding = null;
    this.laneExits = [];
    const rt = this.runtime;
    const room = rt.rooms[rt.sections[this.currentSection]!.baseRoom]!;
    this.placeCannon(room);
  }

  /** La bouche du canon est-elle dégagée à cet endroit ? */
  private cannonClear(x: number, y: number, r = BALL_RADIUS + 8): boolean {
    for (const c of this.runtime.world.colliders) {
      if (c.sensor) continue;
      if (c.kind === 'circle') {
        if (Math.hypot(c.x - x, c.y - y) < c.r + r) return false;
      } else {
        const dx = c.bx - c.ax;
        const dy = c.by - c.ay;
        const l2 = dx * dx + dy * dy || 1;
        const k = Math.max(0, Math.min(1, ((x - c.ax) * dx + (y - c.ay) * dy) / l2));
        if (Math.hypot(c.ax + dx * k - x, c.ay + dy * k - y) < c.thickness + r) return false;
      }
    }
    return true;
  }

  /**
   * Trajectoire prévue du tir (aide à la visée) : chute libre depuis la
   * bouche jusqu'au premier obstacle, ou 0,6 s au plus.
   */
  aimPreview(): { pts: { x: number; y: number }[]; hit: boolean } {
    const c = this.cannon;
    if (!c || c.fired >= 0) return { pts: [], hit: false };
    const g = this.runtime.world.gravity;
    const m = this.cannonMouth();
    let x = m.x;
    let y = m.y;
    let vx = Math.cos(c.aim) * AIM_CANNON_SPEED;
    let vy = Math.sin(c.aim) * AIM_CANNON_SPEED;
    const pts: { x: number; y: number }[] = [];
    const h = 1 / 240;
    for (let i = 1; i <= 144; i++) {
      vy += g * h;
      x += vx * h;
      y += vy * h;
      if (i > 6 && !this.cannonClear(x, y, BALL_RADIUS)) return { pts, hit: true };
      if (i % 4 === 0) pts.push({ x, y });
    }
    return { pts, hit: false };
  }

  /** Installe le canon (vide, visée droite vers le haut) en bas au centre d'une salle. */
  private placeCannon(room: { index: number; originY: number }): void {
    const b = this.ball;
    const x = CANNON.x;
    const y = CANNON.y + room.originY;
    b.x = x;
    b.y = y - CANNON_LEN;
    b.vx = 0;
    b.vy = 0;
    b.frozen = true;
    this.spawnTimer = 0;
    this.stuckTimer = 0;
    this.cannon = { t: 0, fired: -1, x, y, aim: -Math.PI / 2, hold: 0 };
    this.currentRoom = room.index;
    this.sink.sfx('spawn', 1);
  }

  /** Boulet perdu avec une clé : elle retourne à sa place. */
  /** Le boulet est en feu : forge, brasero, souffle du dragon, ou combo en feu. */
  isHot(): boolean {
    return this.heat > 0 || fireLevel(this.run.multiplier) > 0;
  }

  /** Met le boulet en feu pour HEAT_TIME secondes. */
  heatBall(): void {
    const b = this.ball;
    if (this.heat < HEAT_TIME - 0.5) {
      if (this.heat <= 0) {
        this.sink.sfx('forge', 1);
        this.popup('EN FEU !', b.x, b.y - 36, '#ffb050');
      }
      this.sink.fx('ember', b.x, b.y, 10);
    }
    this.heat = HEAT_TIME;
  }

  respawn(): void {
    this.cannon = null;
    this.spinning = null;
    this.geared = null;
    this.piping = null;
    this.riding = null;
    this.laneExits = [];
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

  /** Reprise au dernier checkpoint quand il ne reste plus de boulets (pénalité de score, combo perdu). */
  continueFromCheckpoint(free = false): void {
    if (this.perks.secondWind) free = true;
    this.run.restore(this.checkpoint.run, free ? 0 : undefined);
    this.build(this.checkpoint.section, this.run.freed);
    this.knightsFreed.length = 0;
    this.status = 'playing';
    this.banner('REPRISE AU CHECKPOINT', free ? 'Reprise gratuite : score intact' : `−15 % de score · combo perdu`, 'warning');
    this.loadCannon();
  }

  // ————————————————————————————————————— Boosts
  /** Le boost peut-il servir maintenant ? (une fois par niveau, et selon la situation) */
  canUseBoost(id: BoostId): boolean {
    if (this.boostsUsed.has(id)) return false;
    switch (id) {
      case 'extraBall':
        return this.status === 'dead';
      case 'cannon':
        return (
          this.cannonReady && this.status === 'playing' && !this.ball.frozen && !this.cannon && !this.spinning && !this.geared && !this.piping && !this.riding && this.spawnTimer <= 0
        );
      default:
        return false;
    }
  }

  /** Déclenche un boost (le stock est géré par la progression). */
  useBoost(id: BoostId): boolean {
    if (!this.canUseBoost(id)) return false;
    this.boostsUsed.add(id);
    const b = this.ball;
    this.sink.sfx('boost', 1);
    switch (id) {
      case 'extraBall':
        this.status = 'playing';
        this.run.balls = 1;
        this.loadCannon();
        this.banner('BOULET DE RENFORT !', 'La partie continue', 'section');
        break;
      case 'shield':
      case 'magnet':
        // Emportés au départ du niveau : rien à déclencher.
        return false;
      case 'cannon':
        this.cannonReady = false;
        this.onBoostSpent('cannon');
        {
          // En bas au centre de la salle où il est, sinon de la salle de base.
          const here = this.runtime.roomAt(b.y);
          const base = this.runtime.rooms[this.runtime.sections[this.currentSection]!.baseRoom]!;
          this.spinning = null;
    this.geared = null;
          this.placeCannon(this.cannonClear(CANNON.x, here.originY + CANNON.y - CANNON_LEN) ? here : base);
        }
        break;
    }
    return true;
  }

  /** Aimant : les pièces proches filent vers le boulet. */
  private pullCoins(dt: number, radius: number): void {
    const b = this.ball;
    for (const e of this.runtime.entities) {
      if (!(e instanceof Coin) || !e.alive) continue;
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d > radius || d < 1) continue;
      const step = Math.min(d, (250 + (radius - d) * 6) * dt);
      e.moveTo(e.x + (dx / d) * step, e.y + (dy / d) * step);
    }
  }

  private complete(): void {
    this.status = 'complete';
    this.ball.frozen = true;
    this.cannon = null;
    const rt = this.runtime;
    const base = this.run.score;
    const timeBonus = Math.max(0, Math.round((this.def.parTime - this.run.time) * 25));
    const bouletBonus = this.run.freed.size * 2500;
    // Perfect : niveau terminé sans perdre de vie.
    const perfect = this.run.drains === 0;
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
      secretIds: [...this.secrets],
      coins: this.run.coins,
      coinsTotal: this.coinTotal,
    };
  }

  /** Les cages encore fermées (pour l'affichage). */
  remainingCages(): Cage[] {
    return this.runtime.entities.filter((e): e is Cage => e instanceof Cage && e.alive);
  }
}

function easeOut(k: number): number {
  return 1 - Math.pow(1 - k, 3);
}

/** Distance le long du rayon (unitaire) jusqu'au segment AB, ou null. */
function raySeg(px: number, py: number, dx: number, dy: number, ax: number, ay: number, bx: number, by: number): number | null {
  const ex = bx - ax;
  const ey = by - ay;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((ax - px) * ey - (ay - py) * ex) / den;
  const u = ((ax - px) * dy - (ay - py) * dx) / den;
  return t >= 0 && u >= 0 && u <= 1 ? t : null;
}

/** Distance le long du rayon (unitaire) jusqu'au cercle, ou null. */
function rayCircle(px: number, py: number, dx: number, dy: number, cx: number, cy: number, r: number): number | null {
  const fx = px - cx;
  const fy = py - cy;
  const b = fx * dx + fy * dy;
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}
