/**
 * Rendu du monde : décor des sous-zones (mis en cache), jungle latérale,
 * courants d'eau, torches, entités sculptées, flippers en jade, bille et
 * effets. Lecture seule de l'état de jeu.
 */
import { drawHazard } from './hazard';
import { flipperTip } from '../core/physics';
import type { Flipper } from '../core/physics';
import { CEILING_Y, FLIPPER_Y, LANE_TOP, ROOM_H, ROOM_W } from '../data/geometry';
import type { Ambience, Theme } from '../data/types';
import { BOSS_PHASES, SLAM_RANGE, SLAM_WINDUP,
  BossEntity,
  Bumper,
  Cage,
  CrackedWall,
  Door,
  ExitGate,
  SectionPassage,
  JAMMER_CHARGED,
  JAMMER_CYCLE,
  Jammer,
  Portal,
  ShieldBearer,
  ShieldTrigger,
  Sling,
  Sluice,
  Mirror,
  Diverter,
  Lever,
  Target,
  Totem,
  Vortex,
  BonusCoin,
  SpilledCoin,
  Coin,
  Jar,
  RedCoin,
  SunSource,
  Scarab,
  SunGlyph,
  Hourglass,
  SandGate,
  SCARAB_MIRROR,
  Guard,
  Swordsman,
  GateButton,
  SideGate,
  KeyPickup,
  Roamer,
  Crossbowman,
  DragonBoss,
  ColossusBoss,
  WardenBoss,
  BLAST_WINDUP,
  SteamVent,
  PipeMouth,
  WallPipe,
  Mage,
  Automaton,
  Gear,
  Train,
  TRAIN_CAR,
  TRAIN_HALF,
  Ramp,
  Piston,
  Fan,
  AntiGrav,
  Hazard,
  ForceField,
  Block,
  Booster,
  Enemy,
  SWORD_REACH,
  SWORD_WINDUP,
  BREATH_WINDUP,
  BREATH_LEN,
  BREATH_HALF_ANGLE,
} from '../game/entities';
import type { AnyEntity } from '../game/entities';
import type { Current, LevelRuntime, Quicksand, RuntimeRoom } from '../game/level-runtime';
import { ALLY_TIME, CANNON_INTRO, CANNON_LEN, SHIELD_Y } from '../game/session';
import { HOLE_X0, HOLE_X1, WALL_L, WALL_R } from '../data/geometry';
import { MAGNET_RADIUS } from '../data/shop';
import type { GameSession } from '../game/session';
import { FONT, PALETTES } from './ambience';
import type { Palette } from './ambience';
import { characterFor } from '../data/boulets';
import { drawBoulet, finishTrail } from './boulet';
import { drawLauncher } from './launchers';
import { drawBallFire, drawHeart } from './fire';
import { fireLevel, SKIN_TRAIL_MULT } from '../game/scoring';
import type { Mood } from './boulet';
import type { Finish } from '../data/boulets';
import { Camera } from './camera';
import { castleTile, desertTile, isEgyptLevel, isMedievalLevel, jungleTile, laneSide, leaf, paintRoom, rng, stoneWall } from './decor';
import type { Kind } from './decor';
import { drawRampDeck, drawRampMouth, drawSecret } from './ramps';
import * as B from './bosses';
import * as A from './aztec';
import type { BossLook } from './bosses';
import { drawStar, Particles } from './particles';
import * as M from './modern';
import { drawBlock } from './blocks';
import { drawCursedFlipper, drawMage, drawMageBolt } from './mages';
import { artFrame, drawSprite, hasArt, preloadArt, sprite } from './sprites';
import type { ArtFrame } from './sprites';
import type { ModernEra } from './modern';

const TAU = Math.PI * 2;
/** Cibles de forme ronde : les autres (flamme, cloche, blason, brasero…) n'ont pas de socle. */
const ROUND_TARGETS = new Set<string>(['glyph', 'eclipse', 'ankh', 'eye', 'crystal', 'switch', 'gauge', 'node']);

export class WorldRenderer {
  readonly camera = new Camera();
  readonly particles = new Particles();
  private bgCache = new Map<string, HTMLCanvasElement>();
  private jungleCache = new Map<string, HTMLCanvasElement>();
  private bgScale = 0;
  private runtimeRef: LevelRuntime | null = null;
  private trail: { x: number; y: number }[] = [];
  private time = 0;
  private hitMood = 0;
  private lastSpeed = 0;
  private lastWarps = 0;
  /** Niveau de l'ère égyptienne : décor et éléments au style des pharaons. */
  private egypt = false;
  /** Dernière rampe empruntée, et quand le boulet l'a quittée. */
  private lastRamp: Ramp | null = null;
  private leftRampAt = -1;
  private castle = false;
  /** Cité Vapeur ou Néo-Orbite (ères 4 et 5). */
  private era: ModernEra | null = null;

  constructor(private theme: Theme) {}

  setTheme(theme: Theme): void {
    this.theme = theme;
    this.invalidate();
  }

  /** Oublie les décors en cache (changement de police, de thème, de taille). */
  invalidate(): void {
    this.bgCache.clear();
    this.jungleCache.clear();
  }

  reset(): void {
    this.trail = [];
    this.invalidate();
    this.runtimeRef = null;
  }

  private pal(rt: LevelRuntime, room: RuntimeRoom): Palette {
    const amb: Ambience = rt.sections[room.sectionIndex]?.def.ambience ?? 'dawn';
    return PALETTES[amb];
  }

  update(dt: number, session: GameSession): void {
    this.time += dt;
    this.particles.update(dt);
    const rt = session.runtime;
    if (rt !== this.runtimeRef) {
      this.runtimeRef = rt;
      this.bgCache.clear();
      this.trail = [];
      this.camera.snap(rt.rooms[session.currentRoom]!.originY);
    }
    const room = rt.rooms[session.currentRoom]!;
    this.camera.follow(room.originY, dt, session.shake);
    const b = session.ball;
    const sp = Math.hypot(b.vx, b.vy);
    if (this.lastSpeed - sp > 500) this.hitMood = 0.22;
    this.lastSpeed = sp;
    this.hitMood = Math.max(0, this.hitMood - dt);
    if (session.warps !== this.lastWarps) {
      this.lastWarps = session.warps;
      this.trail = [];
    }
    if (!b.frozen) {
      this.trail.push({ x: b.x, y: b.y });
      if (this.trail.length > 28) this.trail.shift();
    } else this.trail = [];
  }

  draw(ctx: CanvasRenderingContext2D, dpr: number, session: GameSession): void {
    const rt = session.runtime;
    const cam = this.camera;
    this.egypt = isEgyptLevel(rt);
    this.castle = isMedievalLevel(rt);
    this.era = M.modernEra(rt.def.id);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0806';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    cam.apply(ctx, dpr);

    const bgScale = cam.scale * Math.min(dpr, 1.5);
    if (Math.abs(bgScale - this.bgScale) > 0.01) {
      this.invalidate();
      this.bgScale = bgScale;
    }

    const top = cam.y - 10;
    const bottom = cam.y + cam.viewH + 10;
    const visible = rt.rooms.filter((r) => r.originY < bottom && r.originY + ROOM_H > top);

    for (const r of visible) {
      const pal = this.pal(rt, r);
      this.drawJungle(ctx, r, pal);
      ctx.drawImage(this.background(r, rt), 0, r.originY, ROOM_W, ROOM_H);
    }
    if (top < rt.topY) {
      const pal = this.pal(rt, rt.rooms[rt.rooms.length - 1]!);
      ctx.fillStyle = pal.jungle;
      ctx.fillRect(-cam.offX - 5, top, cam.viewW + 10, rt.topY - top);
    }

    for (const c of rt.currents) if (c.y1 > top && c.y0 < bottom) this.drawCurrent(ctx, rt, c);
    for (const q of rt.quicksands) if (q.y1 > top && q.y0 < bottom) this.drawQuicksand(ctx, q, this.pal(rt, rt.rooms[q.room]!));
    for (const f of rt.forges) if (f.y1 > top && f.y0 < bottom) this.drawForge(ctx, f);
    for (const r of visible) {
      const pal = this.pal(rt, r);
      this.drawUpdrafts(ctx, rt, r, pal);
      this.drawTorches(ctx, r, pal);
      this.drawMotes(ctx, r, pal);
    }
    this.drawCheckpoints(ctx, session, visible);

    const onScreen = rt.entities.filter((e) => e.y > top - 80 && e.y < bottom + 80);
    if (this.era) this.drawTubes(ctx, session, top, bottom);
    for (const e of onScreen) this.drawPlinth(ctx, e, session);
    for (const e of onScreen) this.drawEntity(ctx, e, session, this.pal(rt, rt.rooms[e.room]!));
    this.drawPuzzleTimers(ctx, rt);
    this.drawBeams(ctx, session);
    for (const f of rt.world.flippers) if (f.py > top && f.py < bottom) this.drawFlipper(ctx, f);
    if (session.curse)
      for (const f of rt.world.flippers) if (f.py > top && f.py < bottom) drawCursedFlipper(ctx, f, session.curse.spell, session.curse.left, this.time);
    // Rampes et rails : au-dessus du plateau, de ses éléments et du boulet qui
    // roule dessous. Le boulet ne passe devant que la rampe qu'il emprunte.
    // Juste à la sortie, le boulet tombe encore du bec : il reste devant.
    if (session.riding) {
      this.lastRamp = session.riding.ramp;
      this.leftRampAt = this.time;
    }
    const ridden = session.riding?.ramp ?? (this.time - this.leftRampAt < 0.3 ? this.lastRamp : null);
    this.drawShield(ctx, session);
    if (session.cannon) this.drawCannon(ctx, session);
    this.drawAllies(ctx, session);
    if (!ridden) this.drawBall(ctx, session);
    const decks = rt.entities.filter((e): e is Ramp => e instanceof Ramp && e !== ridden);
    if (ridden) decks.push(ridden);
    for (const e of decks) {
      // Un parcours peut monter jusqu'aux salles du dessus.
      let y0 = e.y;
      let y1 = e.y;
      for (const r of e.routes) for (let k = 1; k < r.path.length; k += 2) (y0 = Math.min(y0, r.path[k]!)), (y1 = Math.max(y1, r.path[k]!));
      if (y1 < top - 60 || y0 > bottom + 60) continue;
      drawRampDeck(ctx, e, this.kind, this.pal(rt, rt.rooms[e.room]!), this.time, {
        ridden: e === ridden ? (session.riding?.route ?? null) : null,
        locked: this.rampLocked(e, rt),
      });
    }
    if (ridden) this.drawBall(ctx, session);
    else if (decks.length && !session.ball.frozen) {
      // Sous une rampe, on devine encore le boulet : un fin contour.
      const b = session.ball;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,244,214,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 1, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    if (session.magnetTime > 0) this.drawMagnet(ctx, session);
    this.particles.draw(ctx);
    this.drawPopups(ctx, session);
  }

  // ————————————————————————————————————— Décor
  private background(room: RuntimeRoom, rt: LevelRuntime): HTMLCanvasElement {
    // Le décor change quand le passage d'arrivée se referme.
    const key = `${room.index}${room.passage?.sealed ? 's' : ''}`;
    const hit = this.bgCache.get(key);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = Math.ceil(ROOM_W * this.bgScale);
    c.height = Math.ceil(ROOM_H * this.bgScale);
    const g = c.getContext('2d')!;
    g.scale(this.bgScale, this.bgScale);
    paintRoom(g, room, rt, this.pal(rt, room));
    this.bgCache.set(key, c);
    return c;
  }

  private drawJungle(ctx: CanvasRenderingContext2D, room: RuntimeRoom, pal: Palette): void {
    const cam = this.camera;
    const key = `${this.era ?? (this.castle ? 'castle' : this.egypt ? 'desert' : 'jungle')}${pal.jungle}`;
    let tile = this.jungleCache.get(key);
    if (!tile) {
      const seed = pal.jungle.length * 97 + pal.jungleLeaf.charCodeAt(3);
      tile = this.era
        ? M.modernTile(this.era, pal, this.bgScale, rng(seed))
        : this.castle
        ? castleTile(pal, this.bgScale, seed)
        : this.egypt
          ? desertTile(pal, this.bgScale, seed)
          : jungleTile(pal, this.bgScale, seed);
      this.jungleCache.set(key, tile);
    }
    const w = 260;
    const par = (cam.y - room.originY) * 0.18;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-cam.offX - 2, room.originY, cam.offX + 2, ROOM_H);
    ctx.rect(ROOM_W, room.originY, cam.offX + 2, ROOM_H);
    ctx.clip();
    ctx.drawImage(tile, -w, room.originY + par, w, ROOM_H);
    ctx.drawImage(tile, -w, room.originY + par - ROOM_H, w, ROOM_H);
    ctx.save();
    ctx.translate(ROOM_W * 2, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(tile, ROOM_W - w, room.originY - par, w, ROOM_H);
    ctx.drawImage(tile, ROOM_W - w, room.originY - par + ROOM_H, w, ROOM_H);
    ctx.restore();
    // Ombre portée du temple sur la jungle.
    for (const [x0, dir] of [[0, -1], [ROOM_W, 1]] as const) {
      const g = ctx.createLinearGradient(x0, 0, x0 + dir * 60, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(Math.min(x0, x0 + dir * 60), room.originY, 60, ROOM_H);
    }
    ctx.restore();
  }

  private drawTorches(ctx: CanvasRenderingContext2D, r: RuntimeRoom, pal: Palette): void {
    for (const x of [20, 380]) this.flame(ctx, x, r.originY + 284, 1, pal);
  }

  private flame(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, pal: Palette): void {
    if (this.era === 'future') return this.neonLamp(ctx, x, y, size, pal);
    const t = this.time * 12 + x;
    const f = 1 + Math.sin(t) * 0.12 + Math.sin(t * 2.3) * 0.08;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 70 * size * f);
    glow.addColorStop(0, 'rgba(255,170,70,0.38)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 70 * size * f, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff6a1f';
    ctx.beginPath();
    ctx.ellipse(x, y - 4 * size, 6 * size * f, 12 * size * f, Math.sin(t * 0.7) * 0.15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe07a';
    ctx.beginPath();
    ctx.ellipse(x, y - 1 * size, 3 * size, 6 * size * f, 0, 0, TAU);
    ctx.fill();
  }

  /** Néo-Orbite : lampe à plasma à la place des flammes. */
  private neonLamp(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, pal: Palette): void {
    const f = 1 + Math.sin(this.time * 4 + x) * 0.1;
    this.glow(ctx, x, y, 60 * size * f, 'rgba(95,232,255,0.3)');
    ctx.fillStyle = pal.turquoise;
    ctx.beginPath();
    ctx.ellipse(x, y - 4 * size, 4 * size, 9 * size, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e8ffff';
    ctx.beginPath();
    ctx.ellipse(x, y - 4 * size, 2 * size, 5 * size * f, 0, 0, TAU);
    ctx.fill();
  }

  /** Poussières qui dansent dans les rayons de lumière. */
  private drawMotes(ctx: CanvasRenderingContext2D, r: RuntimeRoom, pal: Palette): void {
    const amb = this.runtimeRef?.sections[r.sectionIndex]?.def.ambience ?? 'jungle';
    const rand = rng(r.index + 3);
    const t = this.time;
    const y0 = r.originY + 20;
    ctx.save();
    const loop = (v: number, m: number): number => ((v % m) + m) % m;
    switch (amb) {
      case 'jungle':
      case 'dawn':
      case 'dusk':
      case 'lagoon':
      case 'market': {
        // Lucioles qui errent, et feuilles qui tombent en virevoltant.
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 10; i++) {
          const x = rand() * ROOM_W + Math.sin(t * 0.7 + i * 2) * 24;
          const y = y0 + rand() * 520 + Math.cos(t * 0.5 + i) * 18;
          const a = 0.4 + 0.4 * Math.sin(t * 3 + i * 1.7);
          this.glow(ctx, x, y, 9, `rgba(210,255,120,${a * 0.7})`);
        }
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 5; i++) {
          const sp = 18 + rand() * 14;
          const x = rand() * ROOM_W + Math.sin(t * 1.3 + i) * 30;
          const y = y0 + loop(rand() * 540 + t * sp, 560);
          leaf(ctx, x, y, 6, t * 2 + i, i % 2 ? pal.jungleLeaf : pal.moss);
        }
        break;
      }
      case 'desert':
      case 'sunset':
      case 'nile': {
        // Grains de sable portés par le vent.
        ctx.fillStyle = 'rgba(255,225,160,0.55)';
        for (let i = 0; i < 26; i++) {
          const sp = 60 + rand() * 80;
          const x = loop(rand() * ROOM_W + t * sp, ROOM_W + 20) - 10;
          const y = y0 + rand() * 540 + Math.sin(t * 2 + i) * 6;
          ctx.fillRect(x, y, 2.5, 1.2);
        }
        break;
      }
      case 'forge':
      case 'blaze':
      case 'lair':
      case 'boiler':
      case 'obsidian': {
        // Braises qui montent.
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 18; i++) {
          const sp = 30 + rand() * 50;
          const x = rand() * ROOM_W + Math.sin(t * 2 + i) * 10;
          const y = y0 + 540 - loop(rand() * 540 + t * sp, 540);
          const a = 0.5 + 0.5 * Math.sin(t * 6 + i);
          ctx.fillStyle = `rgba(255,${120 + (i % 3) * 40},40,${a})`;
          ctx.fillRect(x, y, 2, 2);
        }
        break;
      }
      case 'station':
      case 'pipes':
      case 'factory':
      case 'airship': {
        // Volutes de vapeur qui dérivent.
        for (let i = 0; i < 6; i++) {
          const sp = 8 + rand() * 10;
          const x = loop(rand() * ROOM_W + t * sp, ROOM_W + 120) - 60;
          const y = y0 + rand() * 500 - loop(t * 6 + i * 40, 60);
          const g = ctx.createRadialGradient(x, y, 2, x, y, 40);
          g.addColorStop(0, 'rgba(240,235,225,0.13)');
          g.addColorStop(1, 'rgba(240,235,225,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, 40, 0, TAU);
          ctx.fill();
        }
        break;
      }
      case 'neon': {
        // Pluie oblique.
        ctx.strokeStyle = 'rgba(170,200,255,0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 40; i++) {
          const x = loop(rand() * ROOM_W - t * 80, ROOM_W);
          const y = y0 + loop(rand() * 560 + t * 520, 560);
          ctx.moveTo(x, y);
          ctx.lineTo(x - 3, y + 12);
        }
        ctx.stroke();
        break;
      }
      case 'orbit':
      case 'greenhouse':
      case 'quantum':
      case 'core': {
        // Étincelles de données qui montent et scintillent.
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 16; i++) {
          const sp = 14 + rand() * 20;
          const x = rand() * ROOM_W;
          const y = y0 + 540 - loop(rand() * 540 + t * sp, 540);
          const a = 0.3 + 0.6 * Math.abs(Math.sin(t * 2.5 + i * 1.3));
          ctx.fillStyle = i % 2 ? `rgba(95,232,255,${a})` : `rgba(255,120,230,${a})`;
          ctx.fillRect(x, y, 2, 2);
        }
        break;
      }
      default: {
        // Poussières dans les rayons de lumière.
        ctx.fillStyle = `rgba(${pal.light},0.7)`;
        for (let i = 0; i < 14; i++) {
          const sp = 6 + rand() * 10;
          const x = rand() * ROOM_W + Math.sin(t * 0.4 + i) * 14;
          const y = y0 + loop(rand() * 520 + t * sp, 540);
          ctx.globalAlpha = 0.25 + Math.sin(t * 2 + i) * 0.2;
          ctx.beginPath();
          ctx.arc(x, y, 1.2 + (i % 3) * 0.5, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }


  private drawCurrent(ctx: CanvasRenderingContext2D, rt: LevelRuntime, c: Current): void {
    const pal = this.pal(rt, rt.rooms[c.room]!);
    const dir = rt.currentDir(c);
    const w = c.x1 - c.x0;
    const h = c.y1 - c.y0;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(c.x0, c.y0, w, h, 14);
    if (dir === 'off') {
      // Lit à sec : pierres mouillées et flaques.
      ctx.fillStyle = 'rgba(20,30,30,0.35)';
      ctx.fill();
      ctx.clip();
      const rand = rng(Math.floor(c.x0 * 7 + c.y0));
      ctx.fillStyle = 'rgba(160,230,230,0.25)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(c.x0 + rand() * w, c.y0 + rand() * h, 6 + rand() * 8, 3 + rand() * 3, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    const grad =
      dir === 'up' || dir === 'down'
        ? ctx.createLinearGradient(c.x0, 0, c.x1, 0)
        : ctx.createLinearGradient(0, c.y0, 0, c.y1);
    grad.addColorStop(0, `${pal.water}cc`);
    grad.addColorStop(0.5, `${pal.water}88`);
    grad.addColorStop(1, `${pal.water}cc`);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();
    // Filets d'eau qui défilent dans le sens du courant.
    const speed = 140 * (c.strength / 1600);
    const vertical = dir === 'up' || dir === 'down';
    const sign = dir === 'down' || dir === 'right' ? 1 : -1;
    const span = vertical ? h : w;
    const across = vertical ? w : h;
    ctx.strokeStyle = pal.waterLight;
    ctx.lineCap = 'round';
    const lanes = Math.max(2, Math.floor(across / 12));
    for (let l = 0; l < lanes; l++) {
      const off = (l + 0.5) * (across / lanes);
      const phase = (this.time * speed * sign + l * 37) % 46;
      for (let s = -46; s < span + 46; s += 46) {
        const p = s + phase;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (vertical) {
          const x = c.x0 + off + Math.sin(p * 0.08 + l) * 2;
          ctx.moveTo(x, c.y0 + p);
          ctx.lineTo(x, c.y0 + p + 18);
        } else {
          const y = c.y0 + off + Math.sin(p * 0.08 + l) * 2;
          ctx.moveTo(c.x0 + p, y);
          ctx.lineTo(c.x0 + p + 18, y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(c.x0 + 1, c.y0 + 1, w - 2, h - 2, 13);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawUpdrafts(ctx: CanvasRenderingContext2D, rt: LevelRuntime, r: RuntimeRoom, pal: Palette): void {
    for (const u of rt.updrafts) {
      if (u.room !== r.index) continue;
      const active = rt.updraftActive(u);
      // Passage encore fermé : rien ne l'annonce.
      if (!active) continue;
      const cx = u.zone.cx;
      const y0 = Math.max(u.zone.y0, r.originY + CEILING_Y);
      const y1 = Math.min(u.zone.y1, r.originY + (u.gate ? 260 : ROOM_H));
      const span = y1 - y0;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const n = Math.max(2, Math.floor(span / 46));
      for (let i = 0; i < n; i++) {
        const phase = (((this.time * (active ? 1.6 : 0.15) + i / n) % 1) + 1) % 1;
        const y = y1 - phase * span;
        const a = active ? Math.sin(phase * Math.PI) * 0.9 : 0.15;
        ctx.strokeStyle = active ? `rgba(255,220,110,${a})` : `rgba(120,100,80,${a})`;
        ctx.beginPath();
        ctx.moveTo(cx - 11, y + 8);
        ctx.lineTo(cx, y - 3);
        ctx.lineTo(cx + 11, y + 8);
        ctx.stroke();
      }
    }
    const lane = laneSide(r);
    if (lane) {
      const x = lane === 'left' ? 40 : 360;
      ctx.fillStyle = pal.gold;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(x - 18, r.originY + LANE_TOP - 4, 36, 4);
      ctx.globalAlpha = 1;
    }
  }

  private drawCheckpoints(ctx: CanvasRenderingContext2D, s: GameSession, rooms: RuntimeRoom[]): void {
    for (const r of rooms) {
      const sec = s.runtime.sections[r.sectionIndex]!;
      if (!sec.def.checkpoint || sec.baseRoom !== r.index) continue;
      const reached = s.currentSection >= sec.index;
      const pal = this.pal(s.runtime, r);
      for (const x of [40, 360]) {
        const lane = laneSide(r);
        if (lane && ((lane === 'left' && x < 200) || (lane === 'right' && x > 200))) continue;
        const y = r.originY + 462;
        // Brasero de pierre.
        ctx.fillStyle = pal.wallDark;
        ctx.fillRect(x - 4, y, 8, 18);
        ctx.fillStyle = pal.gold;
        ctx.beginPath();
        ctx.moveTo(x - 11, y - 3);
        ctx.lineTo(x + 11, y - 3);
        ctx.lineTo(x + 7, y + 4);
        ctx.lineTo(x - 7, y + 4);
        ctx.closePath();
        ctx.fill();
        if (reached) this.flame(ctx, x, y - 8, 0.9, pal);
      }
    }
  }

  // ————————————————————————————————————— Entités
  /**
   * Socle de lisibilité : ombre portée, contour encré et, pour les objectifs
   * encore à atteindre, un halo pulsé. Peint sous l'élément lui-même.
   */
  /** Éléments dessinés comme un disque (bumpers, cibles rondes, roues, boutons). */
  private isRound(e: AnyEntity): boolean {
    if (e instanceof Target) return ROUND_TARGETS.has(e.variant);
    return e instanceof Bumper || e instanceof Sluice || e instanceof GateButton || e instanceof ShieldTrigger;
  }

  private drawPlinth(ctx: CanvasRenderingContext2D, e: AnyEntity, s: GameSession): void {
    if (!e.alive && !(e instanceof Portal)) return;
    const c = e.colliders.find((k) => k.kind === 'circle');
    if (!c || c.kind !== 'circle' || (c.sensor && !(e instanceof Portal)) || c.active === false) return;
    const r = c.r;
    const objective =
      (e instanceof Target && !e.lit) || e instanceof Cage || e instanceof Sluice || (e instanceof Portal && e.active);
    ctx.save();
    ctx.translate(e.x, e.y);
    // Socle (ombre ronde, anneau sombre, liseré clair) : seulement pour les
    // éléments ronds. Jarres, ennemis, totems, cages… ont leur propre ombre,
    // un disque noir autour d'eux ferait tache.
    if (!(e instanceof Portal) && this.isRound(e)) {
      const sh = ctx.createRadialGradient(5, 9, r * 0.4, 5, 9, r + 12);
      sh.addColorStop(0, 'rgba(0,0,0,0.6)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.arc(5, 9, r + 12, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#120904';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, TAU);
      ctx.stroke();
      // Liseré clair : l'élément se découpe net sur le décor.
      ctx.strokeStyle = 'rgba(255,246,225,0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4.6, 0, TAU);
      ctx.stroke();
    }
    if (!(e instanceof Portal)) {
      // Onde de choc quand on le touche.
      if (e.flash > 0) {
        const k = Math.min(1, e.flash / 0.2);
        ctx.strokeStyle = `rgba(255,250,230,${k * 0.8})`;
        ctx.lineWidth = 3 * k + 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, r + 6 + (1 - k) * 22, 0, TAU);
        ctx.stroke();
      }
    }
    if (objective) {
      const k = 0.5 + 0.5 * Math.sin(this.time * 4 + e.x * 0.05);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, r, 0, 0, r + 18 + k * 6);
      g.addColorStop(0, `rgba(255,214,120,${0.35 + k * 0.25})`);
      g.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r + 24, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(255,236,170,${0.55 + k * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 6 + k * 2, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    void s;
  }

  /** Tubes pneumatiques (sous les éléments), d'une bouche d'entrée à sa jumelle. */
  private drawTubes(ctx: CanvasRenderingContext2D, s: GameSession, top: number, bottom: number): void {
    const rt = s.runtime;
    for (const e of rt.entities) {
      if (!(e instanceof PipeMouth) || !e.to || e instanceof WallPipe) continue;
      // La bouche jumelle (même identifiant possible d'une section à l'autre : la plus proche).
      let to: PipeMouth | null = null;
      for (const o of rt.entities)
        if (o instanceof PipeMouth && o.id === e.to && (!to || Math.abs(o.y - e.y) < Math.abs(to.y - e.y))) to = o;
      if (!to || Math.max(e.y, to.y) < top - 40 || Math.min(e.y, to.y) > bottom + 40) continue;
      M.drawPipeTube(ctx, e, to, this.era ?? 'steam');
    }
  }

  private drawEntity(ctx: CanvasRenderingContext2D, e: AnyEntity, s: GameSession, pal: Palette): void {
    const t = this.time;
    if (e instanceof Target && e.hidden) return;
    if (e instanceof Target && e.shown < 0.35) {
      // Éclosion d'une borne de séquence : elle surgit en rebondissant.
      const k = e.shown / 0.35;
      const sc = Math.max(0.05, 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2));
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.scale(sc, sc);
      ctx.translate(-e.x, -e.y);
      e.shown += 1e3;
      this.drawEntity(ctx, e, s, pal);
      e.shown -= 1e3;
      ctx.restore();
      this.glow(ctx, e.x, e.y, 60 * (1 - k), 'rgba(166,255,240,0.6)');
      return;
    }
    if (e instanceof Hazard) return drawHazard(ctx, e, this.artEra, t);
    if (e instanceof Ramp) return drawRampMouth(ctx, e, this.kind, t, this.rampLocked(e, s.runtime));
    if (e instanceof Target && e.variant === 'secret') return drawSecret(ctx, e, pal, t);
    if (e instanceof Block) return drawBlock(ctx, e, pal, this.era ?? (this.egypt ? 'egypt' : this.castle ? 'medieval' : 'aztec'), t);
    if (e instanceof SteamVent) return M.drawSteamVent(ctx, e, t);
    if (e instanceof WallPipe) return M.drawWallPipe(ctx, e, t);
    if (e instanceof Gear) {
      M.drawGear(ctx, e, t, s.geared?.g === e);
      return;
    }
    if (e instanceof Train) return this.drawTrain(ctx, e, s);
    if (e instanceof Automaton) return e.alive ? this.drawEnemy(ctx, e, () => M.drawBlower(ctx, e, t)) : undefined;
    if (e instanceof PipeMouth) return M.drawPipeMouth(ctx, e, t, this.era ?? 'steam');
    if (e instanceof Piston) return M.drawPiston(ctx, e, t);
    if (e instanceof Fan) return M.drawFan(ctx, e, t);
    if (e instanceof AntiGrav) return M.drawAntiGrav(ctx, e, t);
    if (e instanceof ForceField) return M.drawForceField(ctx, e, t);
    if (e instanceof Booster) return M.drawBooster(ctx, e, t);
    // Pièce lâchée par le boulet frappé : elle clignote avant de s'évanouir.
    if (e instanceof SpilledCoin) {
      if (!e.alive) return;
      if (e.life < 1 && Math.floor(this.time * 12) % 2 === 0) return;
      const sp = sprite(this.artEra, 'coin');
      if (sp) return drawSprite(ctx, sp, e.x, e.y + Math.sin(this.time * 3 + e.x) * 1.5);
      return this.drawCoin(ctx, e);
    }
    const era = this.artEra;
    if (hasArt(era)) {
      if (!this.preloaded.has(era)) {
        this.preloaded.add(era);
        preloadArt(era);
      }
      const f = artFrame(era, e, t);
      const sp = f && sprite(era, f.id);
      if (f && sp) {
        if (!e.alive) return;
        if (e instanceof Cage) return this.drawCageArt(ctx, e, s, f);
        // Ce qui accompagne le corps : mire et tirs, zone et alerte du coup d'épée,
        // cône de souffle, lueur du miroir.
        if (e instanceof Crossbowman) {
          if (era === 'future') M.drawTurretShots(ctx, e);
          else this.drawCrossbowShots(ctx, e, pal);
        }
        if (e instanceof Swordsman) this.drawSwordZone(ctx, e);
        if (e instanceof Automaton) M.drawBlowerCone(ctx, e, t);
        if (e instanceof Mirror) {
          const k = e.flash > 0 ? e.flash / 0.4 : 0;
          this.glow(ctx, e.x, e.y, 50 + k * 30, `rgba(170,120,255,${(0.35 + k * 0.4) * (s.mirrorBlur > 0 ? 0.4 : 1)})`);
        }
        if (e instanceof Enemy) this.drawEnemy(ctx, e, () => this.drawArt(ctx, f));
        else this.drawArt(ctx, f);
        if (e instanceof Swordsman) this.drawSwordAlert(ctx, e);
        if (e instanceof Target && e.variant === 'gauge') M.drawGaugeNeedle(ctx, e, t);
        if (e instanceof Mage) drawMageBolt(ctx, e, 200, s.runtime.rooms[e.room]!.originY + FLIPPER_Y, t);
        return;
      }
    }
    if (e instanceof Mage) {
      if (!e.alive) return;
      this.drawEnemy(ctx, e, () => drawMage(ctx, e, t));
      return drawMageBolt(ctx, e, 200, s.runtime.rooms[e.room]!.originY + FLIPPER_Y, t);
    }
    if (this.era === 'future' && e instanceof Guard) return e.alive ? this.drawEnemy(ctx, e, () => M.drawDrone(ctx, e, t)) : undefined;
    if (this.era === 'steam' && e instanceof Guard) return e.alive ? this.drawEnemy(ctx, e, () => M.drawAutomaton(ctx, e, t)) : undefined;
    if (this.egypt && e instanceof Guard) return e.alive ? this.drawEnemy(ctx, e, () => this.drawMummy(ctx, e)) : undefined;
    if (this.era === 'future' && e instanceof Crossbowman) return this.drawEnemy(ctx, e, () => M.drawTurret(ctx, e, t));
    if (e instanceof Target && e.variant === 'gauge') return M.drawGauge(ctx, e, t);
    if (e instanceof Target && e.variant === 'node') return this.drawNodeTarget(ctx, e, s);
    if (e instanceof Bumper) return this.drawBumper(ctx, e, pal);
    if (e instanceof Sling) return this.drawSling(ctx, e, pal);
    if (e instanceof ExitGate) return this.drawGate(ctx, e, pal);
    if (e instanceof SectionPassage) return this.drawPassage(ctx, e, pal);
    if (e instanceof Door) return this.drawDoor(ctx, e, pal);
    if (e instanceof Portal) return this.drawPortal(ctx, e, pal);
    if (e instanceof Sluice) return this.drawSluice(ctx, e, s, pal);
    if (e instanceof Mirror) return this.drawMirror(ctx, e, s);
    if (e instanceof Diverter) return this.drawDiverter(ctx, e, pal);
    if (e instanceof Lever) return this.drawLever(ctx, e, pal);
    if (e instanceof BonusCoin) return e.alive ? this.drawBonusCoin(ctx, e, s) : undefined;
    if (e instanceof Coin) return e.alive ? this.drawCoin(ctx, e) : undefined;
    if (e instanceof RedCoin) return e.alive ? this.drawRedCoin(ctx, e) : undefined;
    if (e instanceof Jar) return e.alive ? this.drawJar(ctx, e, pal) : undefined;
    if (e instanceof Vortex) return this.drawVortex(ctx, e, s, pal);
    if (e instanceof SunSource) return this.drawSunSource(ctx, e, pal);
    if (e instanceof Scarab) return this.drawScarab(ctx, e, pal);
    if (e instanceof SunGlyph) return this.drawSunGlyph(ctx, e, pal);
    if (e instanceof Hourglass) return this.drawHourglass(ctx, e, s, pal);
    if (e instanceof SandGate) return this.drawSandGate(ctx, e, s, pal);
    if (!e.alive) return;
    if (e instanceof Roamer) return this.drawRoamer(ctx, e, s, pal);
    if (e instanceof GateButton) return this.drawGateButton(ctx, e, pal);
    if (e instanceof SideGate) return this.drawSideGate(ctx, e);
    if (e instanceof KeyPickup) return this.drawKey(ctx, e);
    if (e instanceof Guard) return this.drawEnemy(ctx, e, () => this.drawGuard(ctx, e, pal));
    if (e instanceof Swordsman) return this.drawEnemy(ctx, e, () => this.drawSwordsman(ctx, e, pal));
    if (e instanceof Crossbowman) return this.drawEnemy(ctx, e, () => this.drawCrossbow(ctx, e, pal));
    if (e instanceof Target) return this.drawTarget(ctx, e, pal);
    if (e instanceof Totem) return this.drawTotem(ctx, e, pal);
    if (e instanceof ShieldBearer) return this.drawShieldBearer(ctx, e, pal);
    if (e instanceof ShieldTrigger) return this.drawTrigger(ctx, e);
    if (e instanceof Jammer) return this.drawJammer(ctx, e);
    if (e instanceof Cage) return this.drawCage(ctx, e, s, pal);
    if (e instanceof CrackedWall) return this.drawCracked(ctx, e, pal);
    if (e instanceof BossEntity) {
      this.drawBossFx(ctx, e, 'under');
      this.drawBoss(ctx, e, s);
      return this.drawBossFx(ctx, e, 'over');
    }
  }

  /**
   * Lanceur (relance et boost) : il surgit du bas au centre de la salle, pivote
   * pour viser (trajectoire prévue affichée), tire, recule puis repart.
   */
  private drawCannon(ctx: CanvasRenderingContext2D, s: GameSession): void {
    const c = s.cannon!;
    const ang = c.aim;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    let drop: number;
    let recoil = 0;
    if (c.fired < 0) {
      const k = Math.min(1, c.t / CANNON_INTRO);
      drop = (1 - (1 - Math.pow(1 - k, 3))) * 110;
    } else {
      const tf = c.t - c.fired;
      recoil = tf < 0.25 ? Math.sin((tf / 0.25) * Math.PI) * 12 : 0;
      drop = tf > 0.6 ? Math.pow(Math.min(1, (tf - 0.6) / 0.6), 2) * 140 : 0;
    }
    const waiting = c.fired < 0 && c.t >= CANNON_INTRO * 0.6;
    if (waiting) this.drawAimPath(ctx, s);
    // Pivot sur le socle ; la bouche (et le boulet) à CANNON_LEN dans l'axe.
    const px = c.x - ux * recoil;
    const py = c.y + drop - uy * recoil;
    const mx = px + ux * CANNON_LEN;
    const my = py + uy * CANNON_LEN;
    ctx.save();
    if (waiting) this.glow(ctx, mx, my, 40 + Math.sin(this.time * 6) * 6, 'rgba(255,210,90,0.35)');
    ctx.restore();
    // Lanceur propre à l'ère (lance-pierre, lotus, arbalète, canon à vapeur, laser).
    drawLauncher(ctx, this.kind, {
      px,
      py,
      bx: c.x,
      by: c.y + drop,
      ang,
      t: this.time,
      since: c.fired >= 0 ? c.t - c.fired : -1,
      waiting,
    });
  }

  /** Trajectoire prévue du canon : pointillés jusqu'au premier obstacle, cible à l'impact. */
  private drawAimPath(ctx: CanvasRenderingContext2D, s: GameSession): void {
    const { pts, hit } = s.aimPreview();
    if (!pts.length) return;
    ctx.save();
    ctx.fillStyle = '#fff6c8';
    pts.forEach((p, i) => {
      if (i < 2) return;
      const k = 1 - i / pts.length;
      ctx.globalAlpha = 0.35 + k * 0.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2 + k * 1.8, 0, TAU);
      ctx.fill();
    });
    const end = pts[pts.length - 1]!;
    ctx.globalAlpha = 1;
    if (hit) {
      const pulse = 1 + Math.sin(this.time * 8) * 0.15;
      ctx.strokeStyle = '#ffd45c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(end.x, end.y, 11 * pulse, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(end.x - 16 * pulse, end.y);
      ctx.lineTo(end.x - 6, end.y);
      ctx.moveTo(end.x + 6, end.y);
      ctx.lineTo(end.x + 16 * pulse, end.y);
      ctx.moveTo(end.x, end.y - 16 * pulse);
      ctx.lineTo(end.x, end.y - 6);
      ctx.moveTo(end.x, end.y + 6);
      ctx.lineTo(end.x, end.y + 16 * pulse);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Miroir d'obsidienne : disque noir poli, cerclé d'or, tourbillon violet. */
  private drawMirror(ctx: CanvasRenderingContext2D, m: Mirror, s: GameSession): void {
    const f = m.flash > 0 ? m.flash / 0.4 : 0;
    const r = 20;
    // Troublé (garde-fou anti-boucle) : le miroir pâlit.
    const dim = s.mirrorBlur > 0 ? 0.4 + Math.sin(this.time * 20) * 0.1 : 1;
    this.glow(ctx, m.x, m.y, 50 + f * 30, `rgba(170,120,255,${(0.35 + f * 0.4) * dim})`);
    ctx.save();
    ctx.globalAlpha = dim;
    ctx.translate(m.x, m.y);
    if (this.castle) {
      // Portail magique : anneau de pierre gravé de runes qui tournent.
      ctx.fillStyle = '#5a5662';
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#1e1a24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      ctx.rotate(this.time * 0.8);
      ctx.strokeStyle = `rgba(210,170,255,${0.7 + f * 0.3})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(r + 4.5, 0);
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(0, 3);
        ctx.moveTo(0, i % 2 ? -3 : 3);
        ctx.lineTo(2.5, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    } else {
      // Cadre doré à rayons.
      ctx.fillStyle = '#e8c05a';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const rr = i % 2 ? r + 5 : r + 9;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3a2008';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Miroir.
    const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, r);
    g.addColorStop(0, '#6a5a8a');
    g.addColorStop(0.5, '#1a1424');
    g.addColorStop(1, '#050308');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    // Tourbillon.
    ctx.strokeStyle = `rgba(200,160,255,${0.6 + f * 0.4})`;
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      const a0 = this.time * 3 + (k * TAU) / 3;
      for (let t = 0; t < 1; t += 0.1) ctx.lineTo(Math.cos(a0 + t * 4) * r * (0.85 - t * 0.7), Math.sin(a0 + t * 4) * r * (0.85 - t * 0.7));
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Aiguillage : planche de bois cerclée d'or, pivot en jade, plume au bout. */
  private drawDiverter(ctx: CanvasRenderingContext2D, d: Diverter, pal: Palette): void {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.roundRect(2, -3, d.len, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#120904';
    ctx.beginPath();
    ctx.roundRect(-4, -9, d.len + 8, 18, 8);
    ctx.fill();
    const g = ctx.createLinearGradient(0, -7, 0, 7);
    g.addColorStop(0, '#c88a4a');
    g.addColorStop(1, '#7a4a20');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-2, -7, d.len + 4, 14, 7);
    ctx.fill();
    ctx.fillStyle = pal.gold;
    for (let x = 14; x < d.len - 6; x += 18) ctx.fillRect(x, -7, 4, 14);
    // Plume à l'extrémité.
    ctx.fillStyle = pal.red;
    ctx.beginPath();
    ctx.ellipse(d.len + 2, 0, 9, 4, 0.5, 0, TAU);
    ctx.fill();
    // Pivot.
    ctx.fillStyle = '#2fbf8a';
    ctx.strokeStyle = '#120904';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** Levier à plume : manche de bois incliné, grand panache coloré. */
  private drawLever(ctx: CanvasRenderingContext2D, l: Lever, pal: Palette): void {
    const f = l.flash > 0 ? l.flash / 0.3 : 0;
    ctx.save();
    ctx.translate(l.x, l.y);
    // Socle.
    const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
    g.addColorStop(0, pal.wallLight);
    g.addColorStop(1, pal.wallDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = f > 0 ? '#fff6c8' : pal.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Manche et panache.
    ctx.rotate(l.tilt * 0.7);
    ctx.strokeStyle = this.kind === 'steam' ? '#c8924a' : this.kind === 'future' ? '#9ab8c8' : this.kind === 'medieval' ? '#4a3a2a' : '#5a3418';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -16);
    ctx.stroke();
    this.leverHead(ctx);
    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Tête du levier, selon l'ère : panache de plumes (Aztèques), lotus
   * (Égypte), pommeau de fer (Moyen Âge), boule rouge (vapeur), bille de
   * lumière (futur).
   */
  private leverHead(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(0, -16);
    switch (this.kind) {
      case 'aztec': {
        const cols = ['#2fbf5a', '#ffc23a', '#d8402a'];
        for (let k = 0; k < 3; k++) {
          ctx.save();
          ctx.rotate((k - 1) * 0.45);
          ctx.fillStyle = cols[k]!;
          ctx.beginPath();
          ctx.ellipse(0, -9, 4, 10, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'egypt': {
        for (let k = 0; k < 3; k++) {
          ctx.save();
          ctx.rotate((k - 1) * 0.5);
          ctx.fillStyle = k === 1 ? '#2a9a96' : '#4ab8a8';
          ctx.beginPath();
          ctx.ellipse(0, -7, 3.5, 8, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#e8c85a';
        ctx.beginPath();
        ctx.arc(0, -2, 3, 0, TAU);
        ctx.fill();
        break;
      }
      case 'medieval': {
        ctx.fillStyle = '#2a2a30';
        ctx.beginPath();
        ctx.arc(0, -4, 6, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#8a8a96';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        break;
      }
      case 'steam': {
        const g = ctx.createRadialGradient(-2, -6, 1, 0, -4, 7);
        g.addColorStop(0, '#ff9a8a');
        g.addColorStop(1, '#a01c14');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, -4, 7, 0, TAU);
        ctx.fill();
        break;
      }
      default: {
        ctx.shadowColor = '#7ff0ff';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#c8fbff';
        ctx.beginPath();
        ctx.arc(0, -4, 6, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Bumper : tête de pierre sculptée aux yeux-lunettes (esprit de la pluie). */
  /** Nœud du futur : numéroté s'il appartient à une séquence. */
  private drawNodeTarget(ctx: CanvasRenderingContext2D, t: Target, s: GameSession): void {
    let order = -1;
    let next = false;
    for (const p of s.runtime.puzzles.values()) {
      if (p.def.kind !== 'sequence' || !p.owns(t.id)) continue;
      order = p.order(t.id) - 1;
      next = p.next === t.id;
    }
    M.drawNode(ctx, t, this.time, order, next);
  }

  /** Refonte : chaque ère a ses pièces de flipper (mêmes formes, couleurs de l'ère). */
  private get kit(): A.Kit {
    return A.KITS[this.era ?? (this.castle ? 'medieval' : this.egypt ? 'egypt' : 'aztec')];
  }

  private drawBumper(ctx: CanvasRenderingContext2D, b: Bumper, pal: Palette): void {
    return A.popBumper(ctx, b, this.time, this.kit);
    if (this.era === 'steam') return M.drawGearBumper(ctx, b, this.time);
    if (this.era === 'future') return M.drawNeonBumper(ctx, b, this.time);
    if (this.egypt) return this.drawBumperEgypt(ctx, b, pal);
    if (this.castle) return this.drawBumperCastle(ctx, b, pal);
    const f = b.flash > 0 ? b.flash / 0.18 : 0;
    const r = b.r * (1 + f * 0.14);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(3, 6, r, r * 0.9, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, 2, 0, 0, r);
    g.addColorStop(0, pal.wallLight);
    g.addColorStop(1, pal.wallDark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = f > 0 ? '#fff6c8' : pal.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Bandeau turquoise.
    ctx.strokeStyle = pal.turquoise;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // Yeux-lunettes.
    for (const side of [-1, 1]) {
      const ex = side * r * 0.36;
      const ey = -r * 0.12;
      ctx.fillStyle = f > 0 ? '#fff6c8' : '#1b130b';
      ctx.beginPath();
      ctx.arc(ex, ey, r * 0.26, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = pal.turquoise;
      ctx.lineWidth = r * 0.1;
      ctx.stroke();
      ctx.fillStyle = f > 0 ? pal.gold : '#fff3d0';
      ctx.beginPath();
      ctx.arc(ex + r * 0.05, ey - r * 0.04, r * (f > 0 ? 0.14 : 0.07), 0, TAU);
      ctx.fill();
    }
    // Bouche à crocs.
    ctx.fillStyle = pal.red;
    ctx.beginPath();
    ctx.roundRect(-r * 0.42, r * 0.28, r * 0.84, r * 0.3, 3);
    ctx.fill();
    ctx.fillStyle = '#fff3d0';
    for (let k = -1; k <= 1; k += 2) {
      ctx.beginPath();
      ctx.moveTo(k * r * 0.25 - 3, r * 0.28);
      ctx.lineTo(k * r * 0.25 + 3, r * 0.28);
      ctx.lineTo(k * r * 0.25, r * 0.46);
      ctx.closePath();
      ctx.fill();
    }
    if (f > 0) {
      ctx.strokeStyle = `rgba(255,236,160,${f})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 10 * (1 - f) + 3, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSling(ctx: CanvasRenderingContext2D, s: Sling, pal: Palette): void {
    const g = s.seg;
    const f = s.flash > 0;
    if (this.egypt) pal = { ...pal, red: pal.turquoise };
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1a1209';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(g.ax, g.ay);
    ctx.lineTo(g.bx, g.by);
    ctx.stroke();
    ctx.strokeStyle = f ? '#fff2a8' : pal.red;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = pal.gold;
    for (const t of [0.2, 0.5, 0.8]) {
      ctx.beginPath();
      ctx.arc(g.ax + (g.bx - g.ax) * t, g.ay + (g.by - g.ay) * t, 2.5, 0, TAU);
      ctx.fill();
    }
  }

  private rampLocked(r: Ramp, rt: LevelRuntime): boolean {
    return rt.rampLocked(r);
  }

  private glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawTarget(ctx: CanvasRenderingContext2D, t: Target, pal: Palette): void {
    if (A.KIT_TARGETS.has(t.variant)) return A.kitTarget(ctx, t, this.time, this.kit);
    const lit = t.lit;
    const pulse = 0.5 + Math.sin(this.time * 6 + t.x) * 0.5;
    switch (t.variant) {
      case 'glyph': {
        if (lit) this.glow(ctx, t.x, t.y, 44, 'rgba(255,210,90,0.55)');
        ctx.save();
        ctx.translate(t.x, t.y);
        // Rayons (tournent une fois allumé).
        ctx.rotate(lit ? this.time * 1.5 : 0);
        ctx.fillStyle = lit ? pal.gold : `rgba(255,210,90,${0.3 + pulse * 0.45})`;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - 0.22) * 15, Math.sin(a - 0.22) * 15);
          ctx.lineTo(Math.cos(a) * 25, Math.sin(a) * 25);
          ctx.lineTo(Math.cos(a + 0.22) * 15, Math.sin(a + 0.22) * 15);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        ctx.fillStyle = lit ? '#ffe27a' : '#c88a3a';
        ctx.beginPath();
        ctx.arc(t.x, t.y, 15, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#1a1209';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Visage solaire.
        ctx.fillStyle = lit ? pal.red : '#5a2a10';
        ctx.fillRect(t.x - 7, t.y - 4, 4, 3);
        ctx.fillRect(t.x + 3, t.y - 4, 4, 3);
        ctx.beginPath();
        ctx.arc(t.x, t.y + 3, 4, 0, Math.PI);
        ctx.fill();
        break;
      }
      case 'eclipse': {
        if (lit) this.glow(ctx, t.x, t.y, 40, 'rgba(255,210,90,0.5)');
        ctx.fillStyle = lit ? pal.gold : '#1c1a24';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r + 2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = lit ? '#fff6c8' : '#3a3550';
        ctx.beginPath();
        ctx.arc(t.x + (lit ? 0 : 6 - pulse * 3), t.y - 2, t.r * 0.8, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = lit ? '#fff' : '#9e98c8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r + 6, 0, TAU);
        ctx.stroke();
        break;
      }
      case 'flame': {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(t.x + 2, t.y + 14, 16, 5, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = pal.gold;
        ctx.beginPath();
        ctx.moveTo(t.x - 16, t.y - 2);
        ctx.lineTo(t.x + 16, t.y - 2);
        ctx.lineTo(t.x + 9, t.y + 13);
        ctx.lineTo(t.x - 9, t.y + 13);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#5a3008';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = pal.red;
        ctx.fillRect(t.x - 12, t.y + 2, 24, 3);
        if (lit) this.flame(ctx, t.x, t.y - 10, 1.4, pal);
        else {
          ctx.fillStyle = '#4a3a2a';
          ctx.beginPath();
          ctx.ellipse(t.x, t.y - 3, 10, 3, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = `rgba(255,140,60,${0.3 + pulse * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 22, 0, TAU);
          ctx.stroke();
        }
        break;
      }
      case 'lotus': {
        if (lit) this.glow(ctx, t.x, t.y, 40, 'rgba(255,150,220,0.5)');
        ctx.fillStyle = '#2f7a3a';
        ctx.beginPath();
        ctx.arc(t.x, t.y + 3, 17, 0.4, TAU - 0.1);
        ctx.lineTo(t.x, t.y + 3);
        ctx.fill();
        const open = lit ? 1 : 0.45 + pulse * 0.1;
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i - 2.5) * 0.45 * open;
          ctx.save();
          ctx.translate(t.x, t.y);
          ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = lit ? '#ffb3e0' : '#c98ab0';
          ctx.beginPath();
          ctx.ellipse(0, -9, 4.5, 10, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = lit ? '#ffe27a' : '#b89a40';
        ctx.beginPath();
        ctx.arc(t.x, t.y - 1, 4, 0, TAU);
        ctx.fill();
        break;
      }
      case 'ankh': {
        if (lit) this.glow(ctx, t.x, t.y, 42, 'rgba(255,214,110,0.55)');
        ctx.fillStyle = lit ? '#fff2b0' : '#2a4a9a';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r + 2, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = lit ? '#fff' : `rgba(255,214,120,${0.4 + pulse * 0.5})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        this.ankh(ctx, t.x, t.y, 1, lit ? pal.red : pal.gold);
        break;
      }
      case 'eye': {
        if (lit) this.glow(ctx, t.x, t.y, 42, 'rgba(120,200,255,0.5)');
        ctx.fillStyle = lit ? pal.gold : '#3a2a18';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r + 2, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = lit ? '#fff' : `rgba(255,214,120,${0.4 + pulse * 0.5})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        const open = lit ? 1 : 0.35 + pulse * 0.15;
        ctx.fillStyle = '#f4e6c0';
        ctx.beginPath();
        ctx.moveTo(t.x - 12, t.y);
        ctx.quadraticCurveTo(t.x, t.y - 11 * open, t.x + 12, t.y);
        ctx.quadraticCurveTo(t.x, t.y + 8 * open, t.x - 12, t.y);
        ctx.fill();
        ctx.fillStyle = lit ? pal.turquoise : '#1a1209';
        ctx.beginPath();
        ctx.arc(t.x, t.y - 1, 3.5 * open + 1, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#1a1209';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(t.x - 2, t.y + 4);
        ctx.lineTo(t.x - 4, t.y + 11);
        ctx.stroke();
        break;
      }
      case 'lever': {
        ctx.fillStyle = pal.wallDark;
        ctx.fillRect(t.x - t.r, t.y + 2, t.r * 2, 8);
        ctx.strokeStyle = lit ? '#7dff8a' : '#c0a060';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        const a = lit ? -0.6 : -2.5;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y + 4);
        ctx.lineTo(t.x + Math.cos(a) * t.r * 1.5, t.y + 4 + Math.sin(a) * t.r * 1.5);
        ctx.stroke();
        ctx.fillStyle = lit ? '#7dff8a' : pal.gold;
        ctx.beginPath();
        ctx.arc(t.x + Math.cos(a) * t.r * 1.5, t.y + 4 + Math.sin(a) * t.r * 1.5, 6, 0, TAU);
        ctx.fill();
        break;
      }
      case 'bell': {
        if (lit) this.glow(ctx, t.x, t.y, 44, 'rgba(255,210,90,0.55)');
        const swing = lit ? Math.sin(this.time * 9) * 0.25 : t.flash * 2;
        ctx.save();
        ctx.translate(t.x, t.y - t.r - 4);
        // Potence.
        ctx.strokeStyle = '#4a3020';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-t.r - 4, 0);
        ctx.lineTo(t.r + 4, 0);
        ctx.stroke();
        ctx.rotate(swing);
        const g = ctx.createLinearGradient(-t.r, 0, t.r, 0);
        g.addColorStop(0, lit ? '#fff0a0' : '#b8862a');
        g.addColorStop(0.5, lit ? '#ffd45c' : '#e0a93a');
        g.addColorStop(1, lit ? '#e0a92e' : '#6a4a14');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-5, 2);
        ctx.quadraticCurveTo(-t.r * 0.9, 6, -t.r, t.r * 2);
        ctx.lineTo(t.r, t.r * 2);
        ctx.quadraticCurveTo(t.r * 0.9, 6, 5, 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3a2408';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#3a2408';
        ctx.beginPath();
        ctx.arc(0, t.r * 2 + 2, 4, 0, TAU);
        ctx.fill();
        ctx.restore();
        if (!lit) {
          ctx.strokeStyle = `rgba(255,220,120,${0.25 + pulse * 0.4})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.r + 6, 0, TAU);
          ctx.stroke();
        }
        break;
      }
      case 'brazier': {
        if (lit) this.glow(ctx, t.x, t.y - 10, 50, 'rgba(255,140,50,0.6)');
        ctx.save();
        ctx.translate(t.x, t.y);
        // Coupe de fer sur trépied.
        ctx.strokeStyle = '#2a2e36';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, 2);
        ctx.lineTo(-14, 20);
        ctx.moveTo(10, 2);
        ctx.lineTo(14, 20);
        ctx.moveTo(0, 4);
        ctx.lineTo(0, 20);
        ctx.stroke();
        ctx.fillStyle = t.flash > 0 ? '#ffffff' : '#4a4f58';
        ctx.beginPath();
        ctx.moveTo(-t.r - 2, -6);
        ctx.lineTo(t.r + 2, -6);
        ctx.quadraticCurveTo(t.r, 6, 0, 7);
        ctx.quadraticCurveTo(-t.r, 6, -t.r - 2, -6);
        ctx.fill();
        ctx.strokeStyle = pal.gold;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (lit) {
          for (let i = 0; i < 3; i++) {
            const fx = -8 + i * 8;
            const fh = 16 + Math.sin(this.time * 10 + i * 2) * 5;
            ctx.fillStyle = i === 1 ? '#ffe27a' : '#ff7a2a';
            ctx.beginPath();
            ctx.moveTo(fx - 6, -6);
            ctx.quadraticCurveTo(fx, -6 - fh * 1.6, fx + 6, -6);
            ctx.fill();
          }
        } else {
          // Cendres froides et une volute : il attend une flamme.
          ctx.fillStyle = '#3a3634';
          ctx.beginPath();
          ctx.ellipse(0, -6, t.r - 2, 3, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = `rgba(255,170,90,${0.3 + pulse * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, -4, t.r + 8, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
        break;
      }
      case 'crest': {
        if (lit) this.glow(ctx, t.x, t.y, 44, 'rgba(255,120,90,0.5)');
        ctx.save();
        ctx.translate(t.x, t.y);
        const R = t.r + 2;
        ctx.beginPath();
        ctx.moveTo(-R, -R);
        ctx.lineTo(R, -R);
        ctx.lineTo(R, 0);
        ctx.quadraticCurveTo(R, R * 0.8, 0, R * 1.2);
        ctx.quadraticCurveTo(-R, R * 0.8, -R, 0);
        ctx.closePath();
        ctx.fillStyle = lit ? '#e0473c' : '#5a3a3a';
        ctx.fill();
        ctx.strokeStyle = lit ? '#ffd45c' : `rgba(255,200,120,${0.4 + pulse * 0.4})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = lit ? '#ffd45c' : '#8a6a4a';
        ctx.beginPath();
        ctx.moveTo(-R, 2);
        ctx.lineTo(0, -8);
        ctx.lineTo(R, 2);
        ctx.lineTo(R, 8);
        ctx.lineTo(0, -2);
        ctx.lineTo(-R, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'crystal':
      case 'switch': {
        if (lit) this.glow(ctx, t.x, t.y, 40, 'rgba(120,255,200,0.5)');
        ctx.fillStyle = lit ? '#7dffc0' : '#2f7a5a';
        ctx.beginPath();
        ctx.moveTo(t.x, t.y - t.r - 6);
        ctx.lineTo(t.x + t.r, t.y);
        ctx.lineTo(t.x, t.y + t.r + 6);
        ctx.lineTo(t.x - t.r, t.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = lit ? '#fff' : `rgba(160,255,210,${0.3 + pulse * 0.5})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.moveTo(t.x, t.y - t.r - 4);
        ctx.lineTo(t.x + t.r * 0.4, t.y - 2);
        ctx.lineTo(t.x, t.y);
        ctx.closePath();
        ctx.fill();
        break;
      }
    }
  }

  private drawPuzzleTimers(ctx: CanvasRenderingContext2D, rt: LevelRuntime): void {
    for (const p of rt.puzzles.values()) {
      if (p.remaining === null) continue;
      const frac = Math.max(0, p.remaining / p.window);
      for (const e of rt.entities) {
        if (!(e instanceof Target) || !p.owns(e.id)) continue;
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 16, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = frac < 0.33 ? '#ff5a5a' : '#ffd45c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 16, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
        ctx.stroke();
      }
    }
  }

  /** Totem-Compteur : petit mât peint, coiffé de plumes. */
  private drawTotem(ctx: CanvasRenderingContext2D, t: Totem, pal: Palette): void {
    if (this.egypt) return this.drawCanopic(ctx, t, pal);
    if (this.castle) return this.drawBrazier(ctx, t, pal);
    if (this.era) return M.drawBoilerTotem(ctx, t, this.time, this.era === 'future');
    const wob = Math.sin(t.t * 3 + t.x) * 0.07;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 20, 15, 5, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(wob);
    // Plumes.
    const feathers = [pal.red, pal.gold, pal.turquoise, pal.gold, pal.red];
    feathers.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(-12 + i * 6, -26, 3.5, 10, (i - 2) * 0.3, 0, TAU);
      ctx.fill();
    });
    // Corps en trois blocs.
    const blocks: [number, string][] = [
      [-20, pal.turquoise],
      [-6, '#8a5a2a'],
      [8, pal.red],
    ];
    for (const [y, c] of blocks) {
      ctx.fillStyle = c;
      ctx.fillRect(-13, y, 26, 13);
      ctx.strokeStyle = '#1a1209';
      ctx.lineWidth = 2;
      ctx.strokeRect(-13, y, 26, 13);
    }
    ctx.fillStyle = pal.gold;
    ctx.fillRect(-15, -8, 30, 3);
    ctx.fillRect(-15, 6, 30, 3);
    // Visage.
    ctx.fillStyle = '#fff3d0';
    ctx.fillRect(-9, -3, 6, 5);
    ctx.fillRect(3, -3, 6, 5);
    ctx.fillStyle = '#1a1209';
    ctx.fillRect(-7, -2, 3, 3);
    ctx.fillRect(5, -2, 3, 3);
    ctx.fillStyle = '#fff3d0';
    ctx.fillRect(-6, 11, 12, 3);
    ctx.restore();
  }

  private drawSluice(ctx: CanvasRenderingContext2D, s: Sluice, session: GameSession, pal: Palette): void {
    const rt = session.runtime;
    const linked = rt.currents.find((c) => c.sluice === s.id);
    const dir = linked ? rt.currentDir(linked) : 'off';
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(3, 5, 18, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.rotate(s.turn * 2);
    ctx.fillStyle = s.flash > 0 ? '#d8a868' : '#8a5a2a';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3a2210';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#5a3818';
    ctx.lineWidth = 4;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(-Math.cos(a) * 14, -Math.sin(a) * 14);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    ctx.fill();
    // Pastille indiquant le sens actuel du courant relié.
    ctx.translate(0, -30);
    ctx.fillStyle = pal.water;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (dir === 'off') {
      ctx.moveTo(-5, -5);
      ctx.lineTo(5, 5);
      ctx.moveTo(5, -5);
      ctx.lineTo(-5, 5);
    } else {
      const a = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[dir];
      ctx.moveTo(-Math.cos(a) * 6, -Math.sin(a) * 6);
      ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6);
      ctx.moveTo(Math.cos(a) * 6 + Math.cos(a + 2.5) * 5, Math.sin(a) * 6 + Math.sin(a + 2.5) * 5);
      ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6);
      ctx.lineTo(Math.cos(a) * 6 + Math.cos(a - 2.5) * 5, Math.sin(a) * 6 + Math.sin(a - 2.5) * 5);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawShieldBearer(ctx: CanvasRenderingContext2D, e: ShieldBearer, pal: Palette): void {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 18, 20, 6, 0, 0, TAU);
    ctx.fill();
    // Guerrier-jaguar : casque à crocs.
    ctx.fillStyle = '#d8a040';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5a3010';
    for (const [x, y] of [[-10, -8], [8, -12], [12, 6], [-12, 8], [0, 12]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3d0';
    ctx.fillRect(-9, -4, 6, 5);
    ctx.fillRect(3, -4, 6, 5);
    ctx.fillStyle = '#1a0d05';
    ctx.fillRect(-7, -3, 3, 3);
    ctx.fillRect(5, -3, 3, 3);
    ctx.fillStyle = pal.red;
    ctx.fillRect(-14, -21, 28, 6);
    ctx.restore();
    const down = e.shieldDown > 0;
    const flick = down && e.shieldDown < 1.2 && Math.floor(this.time * 10) % 2 === 0;
    if (!down || flick) {
      ctx.strokeStyle = down ? 'rgba(160,200,230,0.4)' : '#a9c4dc';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 28, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = pal.turquoise;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 28, -Math.PI / 2, -Math.PI / 2 + (e.shieldDown / 5) * TAU);
      ctx.stroke();
    }
    if (e.trigger.alive && !down) {
      ctx.strokeStyle = 'rgba(169,196,220,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.trigger.x, e.trigger.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private drawTrigger(ctx: CanvasRenderingContext2D, t: ShieldTrigger): void {
    const on = t.bearer.shieldDown > 0;
    ctx.fillStyle = on ? '#7dff8a' : '#a9c4dc';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 14);
    ctx.lineTo(t.x + 12, t.y);
    ctx.lineTo(t.x, t.y + 14);
    ctx.lineTo(t.x - 12, t.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1c2630';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private drawJammer(ctx: CanvasRenderingContext2D, j: Jammer): void {
    const charged = j.charged;
    const col = charged ? '#ff3d5a' : '#5fa8ff';
    if (charged) this.glow(ctx, j.x, j.y, 36, 'rgba(255,60,90,0.45)');
    ctx.save();
    ctx.translate(j.x, j.y);
    ctx.rotate(j.t * (charged ? 6 : 1.5));
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 10 : 18 + (charged ? Math.random() * 3 : 0);
      const a = (i / 16) * TAU;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1a0a10';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(j.x, j.y, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(j.x, j.y, 3, 0, TAU);
    ctx.fill();
    const phase = j.t % JAMMER_CYCLE;
    const frac = charged ? 1 - phase / JAMMER_CHARGED : 1 - (phase - JAMMER_CHARGED) / (JAMMER_CYCLE - JAMMER_CHARGED);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(j.x, j.y, 24, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** Train vu de dessus : deux voies d'un mur à l'autre, le convoi, et les tunnels dans les murs. */
  private drawTrain(ctx: CanvasRenderingContext2D, tr: Train, s: GameSession): void {
    const t = this.time;
    // Voies : traverses et rails, d'un mur à l'autre.
    for (const y of [tr.yTop, tr.yBottom]) {
      ctx.fillStyle = 'rgba(40,26,14,0.5)';
      for (let x = WALL_L + 4; x < WALL_R; x += 14) ctx.fillRect(x, y - 21, 6, 42);
      ctx.strokeStyle = '#8a8a92';
      ctx.lineWidth = 3;
      for (const dy of [-12, 12]) {
        ctx.beginPath();
        ctx.moveTo(WALL_L, y + dy);
        ctx.lineTo(WALL_R, y + dy);
        ctx.stroke();
      }
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(WALL_L, tr.yTop - 40, WALL_R - WALL_L, tr.yBottom - tr.yTop + 80);
    ctx.clip();
    for (const c of tr.cars) {
      if (!c.visible) continue;
      ctx.save();
      ctx.translate(c.cx, c.cy);
      if (tr.dir < 0) ctx.rotate(Math.PI);
      const L = TRAIN_CAR / 2;
      const H = TRAIN_HALF;
      if (!c.alive) {
        // Wagon détruit : un châssis vide qui suit le convoi.
        ctx.strokeStyle = '#3a2a1a';
        ctx.lineWidth = 3;
        ctx.strokeRect(-L + 4, -H + 3, TRAIN_CAR - 8, H * 2 - 6);
        ctx.restore();
        continue;
      }
      if (c.flash > 0) ctx.translate((Math.random() - 0.5) * 3, 0);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-L + 3, -H + 4, TRAIN_CAR, H * 2);
      if (c.loco) {
        // Locomotive (vers +x) : châssis, chaudière ronde cerclée de laiton, cheminée, cabine.
        ctx.fillStyle = c.flash > 0 ? '#ffffff' : '#2e2a2e';
        ctx.beginPath();
        ctx.roundRect(-L, -H, TRAIN_CAR, H * 2, 9);
        ctx.fill();
        const gr = ctx.createLinearGradient(0, -12, 0, 12);
        gr.addColorStop(0, '#6a6a78');
        gr.addColorStop(0.5, '#3a3a44');
        gr.addColorStop(1, '#16161a');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.roundRect(-L + 18, -12, TRAIN_CAR - 20, 24, 10);
        ctx.fill();
        ctx.fillStyle = '#c8963c';
        for (const k of [8, 20, 32]) ctx.fillRect(L - k - 1.5, -12, 3, 24);
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(L - 14, 0, 5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#7a2a1e';
        ctx.fillRect(-L + 2, -H + 2, 16, H * 2 - 4);
        ctx.fillStyle = '#ffe9a0';
        ctx.beginPath();
        ctx.arc(L - 3, 0, 3.5, 0, TAU);
        ctx.fill();
        this.glow(ctx, L + 14, 0, 26, 'rgba(255,230,150,0.4)');
      } else {
        ctx.fillStyle = c.flash > 0 ? '#ffffff' : c.cargo ? '#6a3a1e' : '#5a4630';
        ctx.beginPath();
        ctx.roundRect(-L, -H, TRAIN_CAR, H * 2, 4);
        ctx.fill();
        ctx.strokeStyle = '#c8963c';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1;
        for (let k = 1; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(-L + (TRAIN_CAR / 4) * k, -H + 2);
          ctx.lineTo(-L + (TRAIN_CAR / 4) * k, H - 2);
          ctx.stroke();
        }
        if (!c.cargo) {
          ctx.fillStyle = '#1a1a1e';
          ctx.beginPath();
          ctx.roundRect(-L + 8, -11, TRAIN_CAR - 16, 22, 6);
          ctx.fill();
        }
      }
      ctx.restore();
      if (c.cargo) {
        // Le boulet captif derrière ses barreaux (toujours à l'endroit), et sa jauge.
        const b = s.ball;
        this.glow(ctx, c.cx, c.cy, 34, 'rgba(255,210,120,0.3)');
        if (tr.life) drawHeart(ctx, c.cx + 2, c.cy + 2, 11, true);
        else
          drawBoulet(ctx, c.cx, c.cy, 12, {
            mood: Math.hypot(b.x - c.cx, b.y - c.cy) < 110 ? 'happy' : 'captive',
            lookX: b.x - c.cx,
            lookY: b.y - c.cy,
            t: t + c.cx,
            character: characterFor(s.def.id, tr.bouletId ?? '').look,
          });
        const bars = Math.max(2, Math.round(5 * (c.hp / tr.maxHp)));
        ctx.strokeStyle = '#5a5a62';
        ctx.lineWidth = 3;
        for (let i = 0; i < bars; i++) {
          const bx = c.cx - 16 + (32 / (bars - 1 || 1)) * i;
          ctx.beginPath();
          ctx.moveTo(bx, c.cy - 13);
          ctx.lineTo(bx, c.cy + 13);
          ctx.stroke();
        }
        const k = c.hp / tr.maxHp;
        const bw = 34;
        const by = c.cy - TRAIN_HALF - 10;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.beginPath();
        ctx.roundRect(c.cx - bw / 2 - 2, by - 2, bw + 4, 8, 3);
        ctx.fill();
        ctx.fillStyle = k > 0.5 ? '#7ae06a' : k > 0.25 ? '#ffd23a' : '#ff5a4a';
        ctx.fillRect(c.cx - bw / 2, by, bw * k, 4);
      }
    }
    ctx.restore();
    // Tunnels dans les murs, aux deux bouts de chaque voie ; le signal clignote à l'entrée.
    for (const [y, track] of [[tr.yTop, 0], [tr.yBottom, 1]] as const) {
      for (const side of [-1, 1] as const) {
        const x = side < 0 ? WALL_L : WALL_R;
        ctx.fillStyle = '#2a2622';
        ctx.beginPath();
        ctx.roundRect(x - 10, y - 26, 20, 52, 5);
        ctx.fill();
        ctx.fillStyle = '#0a0806';
        ctx.fillRect(x - 4, y - 20, 8, 40);
        const entry = (track === 0) === (side < 0);
        if (!entry) continue;
        const lit = tr.warning && tr.nextTrack === track && Math.sin(t * 22) > 0;
        const lx = x - side * 16;
        const ly = y - 30;
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath();
        ctx.arc(lx, ly, 6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = lit ? '#ff4a3a' : '#4a1a16';
        ctx.beginPath();
        ctx.arc(lx, ly, 4, 0, TAU);
        ctx.fill();
        if (lit) this.glow(ctx, lx, ly, 16, 'rgba(255,80,60,0.5)');
      }
    }
  }

  /** Ères dont les images sont déjà demandées. */
  private readonly preloaded = new Set<string>();

  /** Ère des images (src/assets/art/<ère>). */
  private get artEra(): string {
    return this.era ?? (this.castle ? 'medieval' : this.egypt ? 'egypt' : 'aztec');
  }

  /**
   * Cage en image : le captif (ou le cœur d'une vie bonus) derrière les
   * barreaux, une jauge de solidité qui se vide au fil des coups, et le « ! ».
   */
  private drawCageArt(ctx: CanvasRenderingContext2D, c: Cage, s: GameSession, f: ArtFrame): void {
    const b = s.ball;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const shake = c.flash > 0 ? (Math.random() - 0.5) * 4 : 0;
    this.glow(ctx, c.x, c.y, 46, 'rgba(255,210,120,0.22)');
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(c.x + 3, c.y + 24, 22, 6, 0, 0, TAU);
    ctx.fill();
    // Cage dessinée avec son captif (ou son cœur) dedans, quand l'ère en a les images.
    const near = Math.hypot(dx, dy) < 120;
    const whole = c.life ? 'cage.heart' : c.flash > 0 ? 'cage.hit' : near ? 'cage.happy' : 'cage.captive';
    if (sprite(this.artEra, 'cage.captive')) {
      this.drawArt(ctx, { ...f, id: sprite(this.artEra, whole) ? whole : 'cage.captive', x: f.x + shake });
      this.drawCageState(ctx, c);
      return;
    }
    // Sinon : la cage, le captif devant son fond, puis les barreaux en transparence par-dessus.
    this.drawArt(ctx, { ...f, x: f.x + shake });
    if (c.life) drawHeart(ctx, c.x + shake + 2, c.y + 4 + Math.sin(this.time * 3 + c.x) * 1.5, 11, true);
    else
      drawBoulet(ctx, c.x + shake, c.y + 4, 12, {
        mood: Math.hypot(dx, dy) < 120 ? 'happy' : 'captive',
        lookX: dx,
        lookY: dy,
        t: this.time + c.x,
        character: characterFor(s.def.id, c.bouletId).look,
      });
    const sp = sprite(this.artEra, f.id);
    if (sp) drawSprite(ctx, sp, f.x + shake, f.y, { alpha: 0.45 });
    this.drawCageState(ctx, c);
  }

  /** Solidité de la cage (crans dorés qui s'éteignent un à un) et « ! » clignotant. */
  private drawCageState(ctx: CanvasRenderingContext2D, c: Cage): void {
    const n = Math.min(8, c.maxHp);
    const on = Math.ceil((c.hp / c.maxHp) * n);
    for (let i = 0; i < n; i++) {
      const x = c.x + (i - (n - 1) / 2) * 7;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      ctx.arc(x, c.y + 34, 3.4, 0, TAU);
      ctx.fill();
      if (i < on) {
        ctx.fillStyle = '#ffd45c';
        ctx.beginPath();
        ctx.arc(x, c.y + 34, 2.3, 0, TAU);
        ctx.fill();
      }
    }
    if (Math.sin(this.time * 4 + c.x) > 0.5) {
      ctx.font = `18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1a1209';
      ctx.strokeText('!', c.x, c.y - 36);
      ctx.fillStyle = '#ffd45c';
      ctx.fillText('!', c.x, c.y - 36);
    }
  }

  private drawCage(ctx: CanvasRenderingContext2D, c: Cage, s: GameSession, pal: Palette): void {
    const b = s.ball;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const shake = c.flash > 0 ? (Math.random() - 0.5) * 4 : 0;
    this.glow(ctx, c.x, c.y, 46, 'rgba(255,210,120,0.22)');
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(c.x + 3, c.y + 22, 22, 6, 0, 0, TAU);
    ctx.fill();
    if (c.life) {
      // Boulet déjà sauvé : une vie bonus à la place.
      drawHeart(ctx, c.x + shake + 2, c.y + 2 + Math.sin(this.time * 3 + c.x) * 1.5, 12, true);
    } else {
      drawBoulet(ctx, c.x + shake, c.y + 2, 13, {
        mood: Math.hypot(dx, dy) < 120 ? 'happy' : 'captive',
        lookX: dx,
        lookY: dy,
        t: this.time + c.x,
        character: characterFor(s.def.id, c.bouletId).look,
      });
    }
    const bars = Math.max(2, Math.round(7 * (c.hp / c.maxHp)));
    ctx.strokeStyle =
      this.era === 'steam' ? '#5a5a62' : this.era === 'future' ? '#5fe8ff' : this.castle ? '#6a707a' : this.egypt ? '#b8874a' : '#2f6a22';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < bars; i++) {
      const a = (i / bars) * Math.PI - Math.PI;
      const x = c.x + shake + Math.cos(a) * 22;
      ctx.beginPath();
      ctx.moveTo(x, c.y - 22);
      ctx.quadraticCurveTo(x + Math.sin(this.time * 2 + i) * 3, c.y, x, c.y + 22);
      ctx.stroke();
    }
    ctx.strokeStyle = this.era === 'future' ? '#ff4dd8' : this.egypt || this.castle || this.era ? pal.gold : '#6b4a24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(c.x + shake, c.y, 24, 0, TAU);
    ctx.stroke();
    if (this.egypt) {
      // Anneau de lapis clouté d'or.
      ctx.strokeStyle = '#2a4a9a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = pal.gold;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.arc(c.x + shake + Math.cos(a) * 24, c.y + Math.sin(a) * 24, 3, 0, TAU);
        ctx.fill();
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.3;
        leaf(ctx, c.x + Math.cos(a) * 24, c.y + Math.sin(a) * 24, 7, a + Math.PI / 2, i % 2 ? pal.moss : '#2f6a2a');
      }
    }
    if (Math.sin(this.time * 4 + c.x) > 0.5) {
      ctx.font = `18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1a1209';
      ctx.strokeText('!', c.x, c.y - 32);
      ctx.fillStyle = pal.gold;
      ctx.fillText('!', c.x, c.y - 32);
    }
  }

  private drawCracked(ctx: CanvasRenderingContext2D, w: CrackedWall, pal: Palette): void {
    const s = w.seg;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1a1209';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.bx, s.by);
    ctx.stroke();
    ctx.strokeStyle = w.flash > 0 ? '#fff' : pal.wallLight;
    ctx.lineWidth = 12;
    ctx.stroke();
    const dmg = 1 - w.hp / w.maxHp;
    const n = 3 + Math.floor(dmg * 8);
    const rand = rng(Math.floor(w.x * 13 + w.y));
    ctx.strokeStyle = '#2a1608';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < n; i++) {
      const t = rand();
      const x = s.ax + (s.bx - s.ax) * t;
      const y = s.ay + (s.by - s.ay) * t;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 4);
      ctx.lineTo(x + 2, y);
      ctx.lineTo(x - 3, y + 6);
      ctx.stroke();
    }
  }

  /** Style des murs de l'ère en cours. */
  private get kind(): Kind {
    return this.era ?? (this.egypt ? 'egypt' : this.castle ? 'medieval' : 'aztec');
  }

  private drawDoor(ctx: CanvasRenderingContext2D, d: Door, pal: Palette): void {
    if (d.open >= 1) return;
    const s = d.seg;
    if (d.secret) {
      // Passage dérobé : un pan de mur comme les autres, qui s'efface en s'ouvrant.
      ctx.save();
      ctx.globalAlpha = 1 - d.open;
      stoneWall(ctx, s.ax, s.ay, s.bx, s.by, pal, false, this.kind);
      ctx.restore();
      return;
    }
    const by = s.ay + (s.by - s.ay) * (1 - d.open);
    ctx.strokeStyle = '#2a1e14';
    ctx.lineWidth = 12;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.bx, by);
    ctx.stroke();
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 2;
    for (let y = s.ay + 10; y < by; y += 16) {
      ctx.beginPath();
      ctx.moveTo(s.ax - 6, y);
      ctx.lineTo(s.ax + 6, y);
      ctx.stroke();
    }
  }

  private drawGate(ctx: CanvasRenderingContext2D, g: ExitGate, pal: Palette): void {
    const s = g.seg;
    const open = g.open;
    const cx = (s.ax + s.bx) / 2;
    if (open < 1) {
      ctx.globalAlpha = 1 - open;
      ctx.fillStyle = pal.wallDark;
      ctx.fillRect(s.ax - 2, s.ay - 9, s.bx - s.ax + 4, 18);
      ctx.strokeStyle = '#1a1209';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.ax - 2, s.ay - 9, s.bx - s.ax + 4, 18);
      ctx.fillStyle = pal.gold;
      ctx.beginPath();
      ctx.arc(cx, s.ay, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = pal.red;
      ctx.beginPath();
      ctx.arc(cx, s.ay, 3, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (open > 0) {
      this.glow(ctx, cx, s.ay + 10, 40 * open, 'rgba(255,212,92,0.5)');
      ctx.fillStyle = `rgba(255,240,180,${open})`;
      ctx.beginPath();
      ctx.moveTo(cx, s.ay + 14);
      ctx.lineTo(cx + 9, s.ay + 26);
      ctx.lineTo(cx - 9, s.ay + 26);
      ctx.closePath();
      ctx.fill();
    }
  }

  /** Trappe d'un passage latéral : elle glisse depuis le mur et complète la pente. */
  private drawPassage(ctx: CanvasRenderingContext2D, p: SectionPassage, pal: Palette): void {
    const d = p.door;
    if (!d || p.shut <= 0) return;
    const k = 1 - Math.pow(1 - p.shut, 3);
    stoneWall(ctx, d.ax, d.ay, d.ax + (d.bx - d.ax) * k, d.ay + (d.by - d.ay) * k, pal, false, this.kind);
    if (p.shut < 1) this.glow(ctx, (d.ax + d.bx) / 2, (d.ay + d.by) / 2, 50 * (1 - p.shut), 'rgba(255,212,92,0.55)');
  }

  /** Portail : porte du soleil à rayons, tourbillon doré une fois éveillée. */
  private drawPortal(ctx: CanvasRenderingContext2D, p: Portal, pal: Palette): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.active) this.glow(ctx, 0, 0, 90, 'rgba(255,200,80,0.55)');
    ctx.save();
    ctx.rotate(p.active ? this.time * 0.6 : 0);
    ctx.fillStyle = p.active ? pal.gold : pal.wallDark;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.14) * 36, Math.sin(a - 0.14) * 36);
      ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
      ctx.lineTo(Math.cos(a + 0.14) * 36, Math.sin(a + 0.14) * 36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#1a1209';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = p.active ? pal.gold : pal.wallLight;
    ctx.lineWidth = 9;
    ctx.stroke();
    if (p.active) {
      for (let i = 0; i < 4; i++) {
        ctx.rotate(this.time * 2 + i);
        ctx.strokeStyle = i % 2 ? '#ffd45c' : '#fff6c8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 26 - i * 6, 0, Math.PI * 1.2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#1f160e';
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, TAU);
      ctx.fill();
      // Soleil éteint : disque et huit rayons, dessinés.
      ctx.strokeStyle = pal.wallDark;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, TAU);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Phases d'un boss : colère rouge, onde de choc annoncée (anneau qui se
   * resserre), puis l'onde qui s'étend ; dès la phase 2, son point faible luit.
   */
  private drawBossFx(ctx: CanvasRenderingContext2D, b: BossEntity, layer: 'under' | 'over'): void {
    const t = this.time;
    if (layer === 'under') {
      if (b.enraged > 0) this.glow(ctx, b.x, b.y, 110 + Math.sin(t * 30) * 8, `rgba(255,60,40,${0.55 * Math.min(1, b.enraged)})`);
      if (b.slamT > 0) {
        const k = b.slamT / SLAM_WINDUP;
        ctx.save();
        ctx.strokeStyle = `rgba(255,70,50,${0.25 + k * 0.6})`;
        ctx.lineWidth = 3 + k * 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, SLAM_RANGE * (1.15 - k * 0.15), 0, TAU);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = `rgba(255,70,50,${0.08 + k * 0.12})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, SLAM_RANGE, 0, TAU);
        ctx.fill();
      }
      return;
    }
    if (b.wave > 0) {
      const k = b.wave / (SLAM_RANGE + 30);
      ctx.strokeStyle = `rgba(255,230,190,${0.9 * (1 - k)})`;
      ctx.lineWidth = 10 * (1 - k) + 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.wave, 0, TAU);
      ctx.stroke();
    }
    if (b.phase >= 2 && b.alive) {
      // Point faible : un cœur doré sous le ventre, et une flèche qui y mène.
      const p = 0.5 + Math.sin(t * 6) * 0.5;
      const y = b.y + 46;
      this.glow(ctx, b.x, y, 26 + p * 8, `rgba(255,212,92,${0.55 + p * 0.3})`);
      ctx.fillStyle = '#fff3c0';
      ctx.strokeStyle = '#a0651a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x, y - 9);
      ctx.lineTo(b.x + 8, y);
      ctx.lineTo(b.x, y + 9);
      ctx.lineTo(b.x - 8, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const ay = y + 26 + Math.sin(t * 5) * 4;
      ctx.fillStyle = `rgba(255,212,92,${0.6 + p * 0.4})`;
      ctx.beginPath();
      ctx.moveTo(b.x, ay - 8);
      ctx.lineTo(b.x + 7, ay + 2);
      ctx.lineTo(b.x - 7, ay + 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D, b: BossEntity, s: GameSession): void {
    const open = s.runtime.isSolved(b.guard);
    const dx = s.ball.x - b.x;
    const dy = s.ball.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const look: BossLook = { t: this.time, open, lookX: dx / d, lookY: dy / d, attack: 0 };
    if (b instanceof DragonBoss) {
      look.open = b.breathT > 0 || s.isHot();
      look.attack = b.breathing ? 1 : b.breathT > 0 ? b.breathT / BREATH_WINDUP : 0;
      if (b.breathing) this.drawBreath(ctx, b);
      B.drawDragon(ctx, b, look);
      this.drawBossBar(ctx, b, s, false);
      if (!s.isHot()) {
        ctx.font = `12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1a0d05';
        ctx.strokeText('SEUL LE FEU L’ENTAME', b.x, b.y - 96);
        ctx.fillStyle = '#ffb070';
        ctx.fillText('SEUL LE FEU L’ENTAME', b.x, b.y - 96);
      }
      return;
    }
    if (b instanceof ColossusBoss) {
      look.attack = b.blastT > 0 ? Math.min(1, b.blastT / BLAST_WINDUP) : 0;
      M.drawColossusFx(ctx, b, this.time);
      B.drawColossus(ctx, b, look);
    } else if (b instanceof WardenBoss) {
      look.attack = b.laserOn ? 1 : 0;
      M.drawWardenFx(ctx, b, this.time, open, 'under');
      B.drawWarden(ctx, b, look, b.laserOn ? b.laser : null);
      M.drawWardenFx(ctx, b, this.time, open, 'over');
    } else if (b.def.id === 'sphinx') B.drawSphinx(ctx, b, look);
    else B.drawSerpent(ctx, b, look);
    this.drawBossBar(ctx, b, s, open);
  }

  /** Jauge de vie du boss, et temps de garde ouverte restant. */
  private drawBossBar(ctx: CanvasRenderingContext2D, b: BossEntity, s: GameSession, open: boolean): void {
    const w = 120;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(b.x - w / 2, b.y - 82, w, 10);
    ctx.fillStyle = '#e0473c';
    ctx.fillRect(b.x - w / 2 + 2, b.y - 80, (w - 4) * (b.hp / b.def.hp), 6);
    // Crans des phases.
    ctx.fillStyle = '#fff3c0';
    for (const k of BOSS_PHASES) ctx.fillRect(b.x - w / 2 + 2 + (w - 4) * k - 1, b.y - 83, 2, 12);
    const p = s.runtime.puzzles.get(b.guard);
    if (open && p) {
      const total = p.def.kind !== 'all' ? (p.def.rearmAfter ?? 1) : 1;
      ctx.fillStyle = '#ffd45c';
      ctx.fillRect(b.x - w / 2 + 2, b.y - 70, (w - 4) * (p.rearmRemaining / total), 3);
    }
  }

  // ————————————————————————————————————— Ère médiévale
  /** Ennemi : silhouette, flammes s'il brûle, jauge de PV. */
  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, body: () => void): void {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(e.x + 3, e.y + 22, 18, 5, 0, 0, TAU);
    ctx.fill();
    body();
    if (e.burn > 0) {
      this.glow(ctx, e.x, e.y - 6, 34, 'rgba(255,120,40,0.45)');
      for (let i = 0; i < 4; i++) {
        const fx = e.x - 15 + i * 10;
        const fh = 14 + Math.sin(this.time * 11 + i * 1.9) * 6;
        ctx.fillStyle = i % 2 ? 'rgba(255,212,92,0.9)' : 'rgba(255,110,40,0.9)';
        ctx.beginPath();
        ctx.moveTo(fx - 5, e.y + 4);
        ctx.quadraticCurveTo(fx, e.y + 4 - fh * 1.4, fx + 5, e.y + 4);
        ctx.fill();
      }
    }
    // Jauge de PV (et chiffre) au-dessus de la tête.
    const w = 34;
    const y = e.y - 46;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.beginPath();
    ctx.roundRect(e.x - w / 2 - 2, y - 2, w + 4, 8, 3);
    ctx.fill();
    const k = e.hp / e.maxHp;
    ctx.fillStyle = k > 0.5 ? '#7dff8a' : k > 0.25 ? '#ffd45c' : '#ff5a5a';
    ctx.fillRect(e.x - w / 2, y, w * k, 4);
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1a0d05';
    ctx.strokeText(String(e.hp), e.x - w / 2 - 4, y + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(e.hp), e.x - w / 2 - 4, y + 2);
  }

  /** Chevalier à l'épée : armure complète, écu, et la lame qui se lève avant le coup. */
  private drawSwordsman(ctx: CanvasRenderingContext2D, k: Swordsman, pal: Palette): void {
    const d = k.dir;
    this.drawSwordZone(ctx, k);
    ctx.save();
    ctx.translate(k.x, k.y);
    if (k.hurt > 0) ctx.translate((Math.random() - 0.5) * 4, 0);
    const steel = k.flash > 0 ? '#ffffff' : '#8a93a2';
    // Épée : levée en préparation, balayée pendant le coup.
    let a = d > 0 ? -0.5 : Math.PI + 0.5;
    if (k.state === 'windup') a = d > 0 ? -1.9 : Math.PI + 1.9;
    if (k.state === 'swing') {
      const t = Math.min(1, k.stateT / 0.2);
      a = d > 0 ? -1.9 + t * 3.0 : Math.PI + 1.9 - t * 3.0;
      ctx.strokeStyle = 'rgba(230,240,255,0.55)';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(0, -4, SWORD_REACH - 18, d > 0 ? -1.9 : Math.PI + 1.9 - t * 3.0, d > 0 ? -1.9 + t * 3.0 : Math.PI + 1.9, false);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(d * 12, -4);
    ctx.rotate(a);
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(-2, -3, 10, 6);
    ctx.fillStyle = pal.gold;
    ctx.fillRect(8, -8, 4, 16);
    ctx.fillStyle = k.state === 'windup' ? '#ffffff' : '#d8dee8';
    ctx.beginPath();
    ctx.moveTo(12, -3.5);
    ctx.lineTo(58, -2);
    ctx.lineTo(64, 0);
    ctx.lineTo(58, 2);
    ctx.lineTo(12, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Corps.
    ctx.fillStyle = steel;
    ctx.strokeStyle = '#22262e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 19, 16, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // Écu au bras opposé.
    ctx.fillStyle = pal.red;
    ctx.beginPath();
    ctx.moveTo(-d * 22, -6);
    ctx.lineTo(-d * 8, -6);
    ctx.lineTo(-d * 8, 8);
    ctx.quadraticCurveTo(-d * 15, 20, -d * 15, 20);
    ctx.quadraticCurveTo(-d * 22, 14, -d * 22, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.gold;
    ctx.stroke();
    // Heaume à visière.
    ctx.fillStyle = steel;
    ctx.strokeStyle = '#22262e';
    ctx.beginPath();
    ctx.roundRect(-12, -28, 24, 24, [10, 10, 4, 4]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a1c20';
    ctx.fillRect(-9, -19, 18, 3);
    for (let i = -6; i <= 6; i += 4) ctx.fillRect(i - 0.75, -14, 1.5, 6);
    ctx.fillStyle = pal.gold;
    ctx.beginPath();
    ctx.ellipse(0, -32, 9, 4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    this.drawSwordAlert(ctx, k);
  }

  /** Zone de portée du chevalier pendant la préparation (avec ou sans image). */
  private drawSwordZone(ctx: CanvasRenderingContext2D, k: Swordsman): void {
    if (k.state !== 'windup') return;
    const p = k.stateT / SWORD_WINDUP;
    ctx.fillStyle = `rgba(255,80,60,${0.08 + p * 0.18})`;
    ctx.beginPath();
    ctx.arc(k.x, k.y, SWORD_REACH, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,120,90,${0.4 + p * 0.5})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** « ! » au-dessus du chevalier qui va frapper. */
  private drawSwordAlert(ctx: CanvasRenderingContext2D, k: Swordsman): void {
    if (k.state !== 'windup') return;
    ctx.font = `20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1a0d05';
    ctx.strokeText('!', k.x + k.dir * 26, k.y - 58);
    ctx.fillStyle = '#ff5a5a';
    ctx.fillText('!', k.x + k.dir * 26, k.y - 58);
  }

  /** Arbalétrier : capuche et arbalète ; ligne de mire rouge puis carreaux en vol. */
  private drawCrossbow(ctx: CanvasRenderingContext2D, c: Crossbowman, pal: Palette): void {
    this.drawCrossbowShots(ctx, c, pal);
    const aim = Math.atan2(c.aimY - c.y || 1, c.aimX - c.x);
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.hurt > 0) ctx.translate((Math.random() - 0.5) * 4, 0);
    // Corps (capuche verte) et visage dans l'ombre.
    ctx.fillStyle = c.flash > 0 ? '#ffffff' : '#3a5a32';
    ctx.strokeStyle = '#16220f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-15, 16);
    ctx.quadraticCurveTo(-16, -18, 0, -22);
    ctx.quadraticCurveTo(16, -18, 15, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a1410';
    ctx.beginPath();
    ctx.ellipse(0, -8, 8, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = c.aim > 0 ? '#ff5a5a' : '#ffd45c';
    ctx.fillRect(-5, -10, 3, 2);
    ctx.fillRect(2, -10, 3, 2);
    // Arbalète pointée vers la cible.
    ctx.rotate(c.aim > 0 ? aim : Math.PI / 2);
    ctx.fillStyle = '#6a4a24';
    ctx.fillRect(0, -2.5, 26, 5);
    ctx.strokeStyle = '#c8ced8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(20, 0, 11, -1.4, 1.4);
    ctx.stroke();
    ctx.restore();
  }

  /** Ligne de mire de l'arbalétrier et carreaux en vol (avec ou sans image). */
  private drawCrossbowShots(ctx: CanvasRenderingContext2D, c: Crossbowman, pal: Palette): void {
    if (c.aim > 0) {
      ctx.strokeStyle = `rgba(255,60,60,${0.25 + c.aim * 0.55})`;
      ctx.lineWidth = 1 + c.aim * 1.5;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.aimX, c.aimY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,60,60,${0.5 + c.aim * 0.5})`;
      ctx.beginPath();
      ctx.arc(c.aimX, c.aimY, 16 - c.aim * 6, 0, TAU);
      ctx.stroke();
    }
    for (const q of c.bolts) {
      const a = Math.atan2(q.vy, q.vx);
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      // Traînée claire derrière le carreau, pour le voir filer.
      const tr = ctx.createLinearGradient(q.x - ux * 50, q.y - uy * 50, q.x, q.y);
      tr.addColorStop(0, 'rgba(255,240,200,0)');
      tr.addColorStop(1, 'rgba(255,240,200,0.7)');
      ctx.strokeStyle = tr;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(q.x - ux * 50, q.y - uy * 50);
      ctx.lineTo(q.x - ux * 16, q.y - uy * 16);
      ctx.stroke();
      // Carreau au trait épais du jeu : tige de bois, pointe d'acier, empennage rouge.
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(a);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#2a1b14';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.strokeStyle = '#a8743c';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = pal.red;
      ctx.strokeStyle = '#2a1b14';
      ctx.lineWidth = 2;
      for (const sy of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(-24, sy * 7);
        ctx.lineTo(-13, sy * 2);
        ctx.lineTo(-11, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#dfe4ec';
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(6, -6);
      ctx.lineTo(8, 0);
      ctx.lineTo(6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  /** Bumper médiéval : rondache écartelée à umbo de bronze. */
  private drawBumperCastle(ctx: CanvasRenderingContext2D, b: Bumper, pal: Palette): void {
    const f = b.flash > 0 ? b.flash / 0.18 : 0;
    const r = b.r * (1 + f * 0.14);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(3, 6, r, r * 0.9, 0, 0, TAU);
    ctx.fill();
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = q % 2 ? pal.red : pal.turquoise;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = f > 0 ? '#fff6c8' : pal.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#d8d8d8';
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2), 1.8, 0, TAU);
      ctx.fill();
    }
    const g = ctx.createRadialGradient(-r * 0.15, -r * 0.15, 1, 0, 0, r * 0.4);
    g.addColorStop(0, f > 0 ? '#ffffff' : '#ffe8a0');
    g.addColorStop(1, '#a8742a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** Totem médiéval : brasero de fer sur une colonne de pierre. */
  private drawBrazier(ctx: CanvasRenderingContext2D, t: Totem, pal: Palette): void {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 20, 15, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = t.flash > 0 ? '#ffffff' : pal.wallLight;
    ctx.strokeStyle = pal.grout;
    ctx.lineWidth = 2;
    ctx.fillRect(-9, -4, 18, 24);
    ctx.strokeRect(-9, -4, 18, 24);
    ctx.fillRect(-12, 16, 24, 5);
    ctx.fillStyle = '#3a3e46';
    ctx.beginPath();
    ctx.moveTo(-15, -12);
    ctx.lineTo(15, -12);
    ctx.lineTo(9, -3);
    ctx.lineTo(-9, -3);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const fx = -7 + i * 7;
      const fh = 12 + Math.sin(this.time * 9 + i * 2 + t.x) * 4;
      ctx.fillStyle = i === 1 ? '#ffd45c' : '#ff7a2a';
      ctx.beginPath();
      ctx.moveTo(fx - 5, -12);
      ctx.quadraticCurveTo(fx, -12 - fh * 1.2, fx + 5, -12);
      ctx.fill();
    }
    ctx.restore();
    this.glow(ctx, t.x, t.y - 18, 34, 'rgba(255,150,60,0.3)');
  }
  /** Bouton mural : écusson de pierre, bouton rouge qui s'enfonce une fois frappé. */
  private drawGateButton(ctx: CanvasRenderingContext2D, b: GateButton, pal: Palette): void {
    const f = b.flash > 0 ? b.flash / 0.3 : 0;
    ctx.save();
    ctx.translate(b.x, b.y);
    if (!b.pressed) this.glow(ctx, 0, 0, 34 + Math.sin(this.time * 5) * 4, 'rgba(255,90,60,0.35)');
    ctx.fillStyle = '#6e6a66';
    ctx.strokeStyle = '#2a2622';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const r = b.pressed ? 8 : 11;
    const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, r);
    g.addColorStop(0, b.pressed ? '#8a6a5a' : '#ff9a7a');
    g.addColorStop(1, b.pressed ? '#4a2a22' : pal.red);
    ctx.fillStyle = f > 0 ? '#ffffff' : g;
    ctx.beginPath();
    ctx.arc(0, b.pressed ? 1 : 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#1a0d05';
    ctx.stroke();
    ctx.restore();
  }

  /** Herse dans le mur : alcôve sombre, barreaux de fer qui remontent. */
  private drawSideGate(ctx: CanvasRenderingContext2D, g: SideGate): void {
    const d = g.side === 'left' ? 1 : -1;
    const H = 44;
    const W = 40;
    const x0 = g.x;
    ctx.save();
    // Alcôve.
    ctx.fillStyle = '#0c0806';
    ctx.beginPath();
    ctx.moveTo(x0, g.y + H);
    ctx.lineTo(x0 + d * W * 0.6, g.y + H);
    ctx.quadraticCurveTo(x0 + d * W, g.y + H, x0 + d * W, g.y + H - 10);
    ctx.lineTo(x0 + d * W, g.y - H + 10);
    ctx.quadraticCurveTo(x0 + d * W, g.y - H, x0 + d * W * 0.6, g.y - H);
    ctx.lineTo(x0, g.y - H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a8278';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
    this.drawGateBars(ctx, g);
  }

  /** Barreaux de la herse (dessinés aussi par-dessus le geôlier enfermé). */
  private drawGateBars(ctx: CanvasRenderingContext2D, g: SideGate): void {
    if (g.open >= 1) return;
    const d = g.side === 'left' ? 1 : -1;
    const H = 44;
    const W = 40;
    const lift = g.open * H * 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.min(g.x, g.x + d * W) - 2, g.y - H, W + 4, H * 2);
    ctx.clip();
    ctx.translate(0, -lift);
    ctx.strokeStyle = '#4a4e56';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      const y = g.y - H + 8 + k * 19;
      ctx.beginPath();
      ctx.moveTo(g.x, y);
      ctx.lineTo(g.x + d * W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#9aa0aa';
    for (let k = 0; k < 3; k++) {
      const x = g.x + d * (9 + k * 12);
      ctx.beginPath();
      ctx.moveTo(x, g.y - H);
      ctx.lineTo(x, g.y + H - 2);
      ctx.stroke();
      ctx.fillStyle = '#9aa0aa';
      ctx.beginPath();
      ctx.moveTo(x - 3, g.y + H - 4);
      ctx.lineTo(x, g.y + H + 3);
      ctx.lineTo(x + 3, g.y + H - 4);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Geôlier : brute en cuir, trousseau au cou ; dans l'ombre de sa herse tant qu'il est enfermé. */
  private drawRoamer(ctx: CanvasRenderingContext2D, r: Roamer, s: GameSession, pal: Palette): void {
    if (!r.released) {
      // Deux yeux qui luisent derrière les barreaux.
      const blink = Math.sin(this.time * 1.3 + r.x) > 0.95 ? 0.2 : 1;
      ctx.fillStyle = `rgba(255,70,40,${0.9 * blink})`;
      ctx.beginPath();
      ctx.arc(r.x - 5, r.y - 6, 2.6, 0, TAU);
      ctx.arc(r.x + 5, r.y - 6, 2.6, 0, TAU);
      ctx.fill();
      this.glow(ctx, r.x, r.y - 6, 16, 'rgba(255,60,30,0.25)');
      const gate = s.runtime.entities.find((e): e is SideGate => e instanceof SideGate && e.id === r.gateId);
      if (gate) this.drawGateBars(ctx, gate);
      return;
    }
    this.drawEnemy(ctx, r, () => {
      ctx.save();
      ctx.translate(r.x, r.y);
      if (r.hurt > 0) ctx.translate((Math.random() - 0.5) * 4, 0);
      const skin = r.flash > 0 ? '#ffffff' : '#c8906a';
      // Corps trapu, tablier de cuir.
      ctx.fillStyle = r.flash > 0 ? '#ffffff' : '#5a3a22';
      ctx.strokeStyle = '#1a0d05';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 6, 21, 17, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      // Bras.
      ctx.fillStyle = skin;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(sx * 21, 4 + Math.sin(this.time * 8 + sx) * 3, 6, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      // Tête rasée, cagoule noire.
      ctx.fillStyle = '#1e1a1a';
      ctx.beginPath();
      ctx.arc(0, -14, 11, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffdd88';
      ctx.fillRect(r.dir * 2 - 6, -16, 4, 2.5);
      ctx.fillRect(r.dir * 2 + 2, -16, 4, 2.5);
      // Chaîne et clé au cou.
      if (r.keyItem) {
        ctx.strokeStyle = '#c8ced8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-8, -4);
        ctx.quadraticCurveTo(0, 6, 8, -4);
        ctx.stroke();
        ctx.translate(0, 6);
        ctx.rotate(Math.PI / 2 + Math.sin(this.time * 6) * 0.3);
        this.keyShape(ctx, 0.7);
      }
      ctx.restore();
    });
    void pal;
  }

  /** Silhouette de clé dorée, l'anneau à l'origine, la tige vers +x. */
  private keyShape(ctx: CanvasRenderingContext2D, k: number): void {
    ctx.save();
    ctx.scale(k, k);
    ctx.fillStyle = '#ffd45c';
    ctx.strokeStyle = '#5a3a08';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, TAU);
    ctx.moveTo(4, 0);
    ctx.arc(0, 0, 3, 0, TAU, true);
    ctx.fill('evenodd');
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(6, -2, 16, 4);
    ctx.rect(16, 2, 3, 5);
    ctx.rect(20, 2, 2, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** Clé lâchée : elle flotte et scintille en attendant le boulet. */
  private drawKey(ctx: CanvasRenderingContext2D, k: KeyPickup): void {
    const bob = Math.sin(this.time * 4) * 4;
    this.glow(ctx, k.x, k.y + bob, 40 + Math.sin(this.time * 6) * 6, 'rgba(255,212,92,0.55)');
    ctx.save();
    ctx.translate(k.x - 14, k.y + bob);
    ctx.rotate(-0.4);
    this.keyShape(ctx, 1.3);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,220,0.9)';
    for (let i = 0; i < 3; i++) {
      const a = this.time * 2 + (i * TAU) / 3;
      ctx.beginPath();
      ctx.arc(k.x + Math.cos(a) * 22, k.y + bob + Math.sin(a) * 14, 1.8, 0, TAU);
      ctx.fill();
    }
  }

  /** Momie : bandelettes défaites qui flottent, yeux de braise. */
  private drawMummy(ctx: CanvasRenderingContext2D, g: Guard): void {
    const t = this.time;
    ctx.save();
    ctx.translate(g.x, g.y + Math.abs(Math.sin(t * 5)) * -2);
    if (g.hurt > 0) ctx.translate((Math.random() - 0.5) * 4, 0);
    const linen = g.flash > 0 ? '#ffffff' : '#e2d6b4';
    const shade = '#9a8a62';
    // Bras tendus en avant.
    ctx.strokeStyle = linen;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(g.dir * 6, -2 + k * 4);
      ctx.lineTo(g.dir * 24, -6 + k * 4 + Math.sin(t * 4 + k) * 2);
      ctx.stroke();
    }
    // Corps.
    ctx.fillStyle = linen;
    ctx.strokeStyle = '#5a4a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 14, 16, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // Tête.
    ctx.beginPath();
    ctx.arc(0, -15, 11, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // Bandelettes.
    ctx.strokeStyle = shade;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const y = -22 + i * 7;
      const w = y < -4 ? 10 : 13;
      ctx.beginPath();
      ctx.moveTo(-w, y + 2);
      ctx.lineTo(w, y - 1);
      ctx.stroke();
    }
    // Bout de bandelette qui flotte.
    ctx.strokeStyle = linen;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-g.dir * 10, -14);
    ctx.quadraticCurveTo(-g.dir * 22, -18 + Math.sin(t * 6) * 5, -g.dir * 30, -10 + Math.sin(t * 6 + 1) * 6);
    ctx.stroke();
    // Yeux de braise.
    ctx.fillStyle = '#1a1208';
    ctx.fillRect(-8 + g.dir * 2, -18, 16, 5);
    ctx.fillStyle = '#ffb43a';
    for (const ex of [-3.5, 3.5]) {
      ctx.beginPath();
      ctx.arc(ex + g.dir * 2, -15.5, 1.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    this.glow(ctx, g.x + g.dir * 2, g.y - 15, 12, 'rgba(255,180,58,0.35)');
  }

  /** Garde en armure : heaume, plastron et hallebarde ; ses points de vie en écus. */
  private drawGuard(ctx: CanvasRenderingContext2D, g: Guard, pal: Palette): void {
    ctx.save();
    ctx.translate(g.x, g.y);
    if (g.hurt > 0) ctx.translate((Math.random() - 0.5) * 4, 0);
    const steel = g.flash > 0 ? '#ffffff' : '#a8b0bc';
    // Hallebarde.
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(g.dir * 22, 18);
    ctx.lineTo(g.dir * 22, -34);
    ctx.stroke();
    ctx.fillStyle = '#c8ced8';
    ctx.beginPath();
    ctx.moveTo(g.dir * 22, -42);
    ctx.lineTo(g.dir * 30, -30);
    ctx.lineTo(g.dir * 22, -26);
    ctx.closePath();
    ctx.fill();
    // Corps (plastron).
    ctx.fillStyle = steel;
    ctx.strokeStyle = '#2a2e36';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 17, 15, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.red;
    ctx.fillRect(-4, -4, 8, 22);
    // Heaume.
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.arc(0, -12, 13, Math.PI, 0);
    ctx.lineTo(13, -2);
    ctx.lineTo(-13, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a1c20';
    ctx.fillRect(-9 + g.dir * 2, -12, 18, 3);
    // Plumet.
    ctx.fillStyle = pal.red;
    ctx.beginPath();
    ctx.ellipse(-g.dir * 4, -27, 4, 8, -g.dir * 0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** Forge : lit de braises qui rougeoie, flammes dansantes. */
  private drawForge(ctx: CanvasRenderingContext2D, f: Quicksand): void {
    const w = f.x1 - f.x0;
    const h = f.y1 - f.y0;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(f.x0, f.y0, w, h, 12);
    const g = ctx.createLinearGradient(0, f.y0, 0, f.y1);
    g.addColorStop(0, '#5a1a0a');
    g.addColorStop(1, '#ff7a2a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#2a1410';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.clip();
    const r = rng(Math.round(f.x0 * 7 + f.y0));
    for (let i = 0; i < w * h * 0.006; i++) {
      const cx = f.x0 + r() * w;
      const cy = f.y0 + h * 0.4 + r() * h * 0.6;
      const k = 0.5 + Math.sin(this.time * 4 + i) * 0.5;
      ctx.fillStyle = `rgba(255,${150 + k * 90},${40 + k * 60},${0.5 + k * 0.5})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 2 + r() * 3, 0, TAU);
      ctx.fill();
    }
    // Flammes.
    for (let i = 0; i < 5; i++) {
      const fx = f.x0 + ((i + 0.5) / 5) * w;
      const fh = h * (0.45 + Math.sin(this.time * 7 + i * 1.7) * 0.15);
      ctx.fillStyle = 'rgba(255,170,60,0.75)';
      ctx.beginPath();
      ctx.moveTo(fx - 8, f.y1);
      ctx.quadraticCurveTo(fx - 6, f.y1 - fh * 0.6, fx, f.y1 - fh);
      ctx.quadraticCurveTo(fx + 6, f.y1 - fh * 0.6, fx + 8, f.y1);
      ctx.fill();
    }
    ctx.restore();
    this.glow(ctx, f.x0 + w / 2, f.y0 + h / 2, Math.max(w, h) * 0.8, 'rgba(255,120,40,0.35)');
  }

  /** Souffle du dragon : cône de flammes vers le bas. */
  private drawBreath(ctx: CanvasRenderingContext2D, d: DragonBoss): void {
    const ox = d.x;
    const oy = d.y + 30;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(ox, oy, 10, ox, oy, BREATH_LEN);
    g.addColorStop(0, 'rgba(255,240,160,0.85)');
    g.addColorStop(0.4, 'rgba(255,140,40,0.6)');
    g.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, BREATH_LEN, Math.PI / 2 - BREATH_HALF_ANGLE, Math.PI / 2 + BREATH_HALF_ANGLE);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 10; i++) {
      const k = (this.time * 1.6 + i / 10) % 1;
      const a = Math.PI / 2 + Math.sin(i * 7.3) * BREATH_HALF_ANGLE * 0.8;
      const r = k * BREATH_LEN;
      ctx.fillStyle = `rgba(255,${Math.round(180 - k * 100)},60,${0.7 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(ox + Math.cos(a) * r, oy + Math.sin(a) * r, 6 + k * 18, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ————————————————————————————————————— Ère égyptienne
  /** Sables mouvants : cuvette de sable qui ondule lentement. */
  private drawQuicksand(ctx: CanvasRenderingContext2D, q: Quicksand, pal: Palette): void {
    const w = q.x1 - q.x0;
    const h = q.y1 - q.y0;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(q.x0, q.y0, w, h, 16);
    const g = ctx.createLinearGradient(0, q.y0, 0, q.y1);
    g.addColorStop(0, this.castle ? '#6a4a2a' : '#e8c27a');
    g.addColorStop(1, this.castle ? '#2e1e10' : '#a8743a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    // Rides concentriques qui s'enfoncent vers le centre.
    const cx = q.x0 + w / 2;
    const cy = q.y0 + h / 2;
    ctx.strokeStyle = 'rgba(110,70,30,0.45)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const p = (k / 5 + this.time * 0.18) % 1;
      const s = 1 - p;
      ctx.globalAlpha = 0.25 + p * 0.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, (w / 2) * s + 4, (h / 2) * s + 3, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const r = rng(Math.round(q.x0 * 13 + q.y0));
    if (this.castle) {
      // Bulles de boue qui gonflent et crèvent.
      for (let i = 0; i < 6; i++) {
        const bx = q.x0 + 12 + r() * (w - 24);
        const by = q.y0 + 10 + r() * (h - 20);
        const p = (this.time * 0.6 + r()) % 1;
        ctx.strokeStyle = `rgba(160,120,80,${0.8 * (1 - p)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, 2 + p * 6, Math.PI, 0);
        ctx.stroke();
      }
    }
    // Grains clairs.
    ctx.fillStyle = this.castle ? 'rgba(150,110,70,0.5)' : 'rgba(255,240,200,0.55)';
    for (let i = 0; i < w * h * 0.004; i++) {
      const gx = q.x0 + r() * w;
      const gy = q.y0 + ((r() * h + this.time * 6) % h);
      ctx.fillRect(gx, gy, 1.6, 1.6);
    }
    ctx.restore();
    ctx.strokeStyle = this.castle ? '#7a5a3a' : pal.gold;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(q.x0, q.y0, w, h, 16);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /** Tourbillon de sable : spirale qui tourne, bec doré vers la sortie. */
  private drawVortex(ctx: CanvasRenderingContext2D, v: Vortex, s: GameSession, pal: Palette): void {
    const active = s.spinning?.v === v;
    const speed = active ? 9 : v.rest > 0 ? 1.5 : 3.5;
    ctx.save();
    ctx.translate(v.x, v.y);
    const magic = this.castle;
    if (magic) this.glow(ctx, 0, 0, v.r + 34, 'rgba(150,110,255,0.35)');
    ctx.fillStyle = magic ? 'rgba(30,20,60,0.5)' : 'rgba(60,35,10,0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, v.r + 6, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, v.r + 4);
    g.addColorStop(0, magic ? '#1a1040' : '#5a3814');
    g.addColorStop(1, magic ? '#8a7aff' : '#e0b46a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, v.r + 2, 0, TAU);
    ctx.fill();
    ctx.rotate(-this.time * speed);
    ctx.strokeStyle = magic ? 'rgba(220,210,255,0.85)' : 'rgba(255,236,180,0.8)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let t = 0; t <= 1.001; t += 0.08) {
        const a = arm * (TAU / 3) + t * 3.2;
        const rr = 4 + t * v.r;
        if (t === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.stroke();
    }
    if (magic) {
      // Étincelles arrachées par la tornade.
      ctx.fillStyle = 'rgba(230,220,255,0.9)';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + this.time * 1.7;
        const rr = v.r + 6 + Math.sin(this.time * 3 + i) * 6;
        ctx.fillRect(Math.cos(a) * rr - 1, Math.sin(a) * rr - 1, 2.4, 2.4);
      }
    }
    ctx.restore();
    if (active) this.drawVortexAim(ctx, v, s.spinning!.aim);
    // Bec (direction de départ de la flèche), gravé dans l'anneau.
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.out);
    ctx.globalAlpha = active ? 0.35 : 1;
    ctx.fillStyle = magic ? '#c8b8ff' : pal.gold;
    ctx.beginPath();
    ctx.moveTo(v.r + 10, 0);
    ctx.lineTo(v.r - 2, -8);
    ctx.lineTo(v.r - 2, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = active ? '#fff6c8' : magic ? '#a898ff' : pal.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(v.x, v.y, v.r + 4, 0, TAU);
    ctx.stroke();
  }

  /** Flèche de visée qui tourne autour du tourbillon. */
  private drawVortexAim(ctx: CanvasRenderingContext2D, v: Vortex, aim: number): void {
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(aim);
    const tip = v.r + 26;
    ctx.beginPath();
    ctx.moveTo(tip, 0);
    ctx.lineTo(tip - 18, -12);
    ctx.lineTo(tip - 13, 0);
    ctx.lineTo(tip - 18, 12);
    ctx.closePath();
    ctx.fillStyle = '#ffd45c';
    ctx.strokeStyle = '#3a2208';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  /** Pointillés de visée (coup de canon). */
  /** Pièce d'or qui tourne sur elle-même, frappée de l'emblème de l'ère. */
  private drawCoin(ctx: CanvasRenderingContext2D, c: Coin): void {
    const spin = Math.cos(this.time * 4 + c.x * 0.05 + c.y * 0.03);
    const w = Math.max(0.18, Math.abs(spin));
    const bob = Math.sin(this.time * 3 + c.x) * 1.5;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    this.glow(ctx, 0, 0, 16, 'rgba(255,214,90,0.35)');
    ctx.scale(w, 1);
    ctx.fillStyle = '#a8701a';
    ctx.beginPath();
    ctx.arc(0, 1.5, 9, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 9);
    g.addColorStop(0, '#fff6c0');
    g.addColorStop(0.5, '#ffd45c');
    g.addColorStop(1, '#d8962a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#8a5a10';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (spin > 0.3) {
      ctx.strokeStyle = 'rgba(140,90,16,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (this.egypt) {
        // Scarabée stylisé.
        ctx.ellipse(0, 1, 3.2, 4.2, 0, 0, TAU);
        ctx.moveTo(0, -3);
        ctx.lineTo(0, 5);
        ctx.moveTo(-5, -1);
        ctx.lineTo(5, -1);
      } else {
        // Petit soleil.
        ctx.arc(0, 0, 3, 0, TAU);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          ctx.moveTo(Math.cos(a) * 4.5, Math.sin(a) * 4.5);
          ctx.lineTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Pièce éphémère : elle jaillit (petit bond), porte un liseré rouge qui la
   * distingue des pièces du niveau, et clignote de plus en plus vite avant de
   * s'évanouir.
   */
  private drawBonusCoin(ctx: CanvasRenderingContext2D, c: BonusCoin, s: GameSession): void {
    if (c.delay > 0) return;
    const left = s.rush?.t ?? 0;
    if (left < 3) {
      const rate = left < 1.2 ? 12 : 6;
      if (Math.floor(this.time * rate) % 2 === 0) ctx.globalAlpha = 0.25;
    }
    const age = Math.min(1, c.t * 4);
    const pop = age < 1 ? Math.sin(age * Math.PI) * 10 : 0;
    ctx.save();
    ctx.translate(c.x, c.y - pop);
    const k = 0.4 + 0.6 * age;
    ctx.scale(k, k);
    ctx.strokeStyle = 'rgba(255,80,70,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, TAU);
    ctx.stroke();
    ctx.translate(-c.x, -c.y);
    this.drawCoin(ctx, c);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Pièce rouge : plus grosse, auréolée, avec une étoile ; elle appelle le coup. */
  private drawRedCoin(ctx: CanvasRenderingContext2D, c: RedCoin): void {
    const spin = Math.cos(this.time * 3 + c.x * 0.05);
    const w = Math.max(0.2, Math.abs(spin));
    const beat = 1 + Math.max(0, Math.sin(this.time * 5)) * 0.08;
    ctx.save();
    ctx.translate(c.x, c.y + Math.sin(this.time * 2.4) * 2);
    this.glow(ctx, 0, 0, 30 * beat, 'rgba(255,70,60,0.45)');
    // Anneau qui s'élargit : « touche-moi ».
    const ph = (this.time * 0.8) % 1;
    ctx.strokeStyle = `rgba(255,120,100,${0.6 * (1 - ph)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + ph * 16, 0, TAU);
    ctx.stroke();
    ctx.scale(w * beat, beat);
    ctx.fillStyle = '#7a1410';
    ctx.beginPath();
    ctx.arc(0, 1.8, 12, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(-4, -5, 1, 0, 0, 12);
    g.addColorStop(0, '#ffd0c0');
    g.addColorStop(0.45, '#ff4a3a');
    g.addColorStop(1, '#a81c14');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#5a0c08';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (spin > 0.25) {
      ctx.fillStyle = '#ffe9a0';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * TAU;
        const rad = i % 2 ? 2.6 : 6;
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /** Jarre (vase de terre cuite en Égypte, panier tressé chez les Aztèques). */
  private drawJar(ctx: CanvasRenderingContext2D, j: Jar, pal: Palette): void {
    const wob = j.flash > 0 ? Math.sin(this.time * 60) * 0.1 : Math.sin(this.time * 2 + j.x) * 0.03;
    ctx.save();
    ctx.translate(j.x, j.y);
    ctx.rotate(wob);
    if (this.egypt) {
      const g = ctx.createLinearGradient(-15, 0, 15, 0);
      g.addColorStop(0, '#e08a4a');
      g.addColorStop(1, '#8a4a20');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.lineTo(6, -16);
      ctx.quadraticCurveTo(7, -10, 13, -6);
      ctx.quadraticCurveTo(19, 6, 8, 16);
      ctx.lineTo(-8, 16);
      ctx.quadraticCurveTo(-19, 6, -13, -6);
      ctx.quadraticCurveTo(-7, -10, -6, -16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3a1a08';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = pal.turquoise;
      ctx.fillRect(-13, -2, 26, 3);
      ctx.fillStyle = '#1a0d05';
      ctx.fillRect(-12, 3, 24, 1.5);
    } else {
      ctx.fillStyle = '#c8944a';
      ctx.beginPath();
      ctx.moveTo(-15, -8);
      ctx.lineTo(15, -8);
      ctx.lineTo(11, 15);
      ctx.lineTo(-11, 15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#4a2a10';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(74,42,16,0.7)';
      ctx.lineWidth = 1.5;
      for (let y = -3; y < 14; y += 5) {
        ctx.beginPath();
        ctx.moveTo(-14 + (y + 8) * 0.15, y);
        ctx.lineTo(14 - (y + 8) * 0.15, y);
        ctx.stroke();
      }
      ctx.fillStyle = pal.red;
      ctx.fillRect(-15, -10, 30, 4);
    }
    // Pièces qui dépassent.
    ctx.fillStyle = '#ffd45c';
    ctx.strokeStyle = '#8a5a10';
    ctx.lineWidth = 1;
    for (const [x, y] of [[-4, -18], [3, -20], [0, -15]] as const) {
      ctx.beginPath();
      ctx.ellipse(x, y, 4.5, 2.5, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Bouclier du Soleil : barrière de lumière au-dessus du trou de la salle de base. */
  private drawShield(ctx: CanvasRenderingContext2D, s: GameSession): void {
    // Bouclier emporté et pas encore servi : barrière calme et plus discrète.
    const armed = s.shieldTime <= 0 && s.shieldCharge > 0;
    if (s.shieldTime <= 0 && !armed) return;
    const fade = armed ? 0.55 + 0.15 * Math.sin(this.time * 3) : Math.min(1, s.shieldTime / 3);
    const blink = !armed && s.shieldTime < 3 ? 0.5 + 0.5 * Math.sin(this.time * 20) : 1;
    for (const r of s.runtime.rooms) {
      if (!r.isBase) continue;
      const y = r.originY + SHIELD_Y + 6;
      ctx.save();
      ctx.globalAlpha = fade * blink;
      ctx.globalCompositeOperation = 'lighter';
      for (const [w, c] of [
        [14, 'rgba(255,190,60,0.25)'],
        [6, 'rgba(255,220,120,0.6)'],
        [2, 'rgba(255,250,220,1)'],
      ] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(HOLE_X0 - 40, y);
        for (let x = HOLE_X0 - 40; x <= HOLE_X1 + 40; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.15 + this.time * 8) * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /** Soleil de Râ gravé : disque d'or rayonnant d'où part le rayon. */
  private drawSunSource(ctx: CanvasRenderingContext2D, src: SunSource, pal: Palette): void {
    this.glow(ctx, src.x, src.y, 46, 'rgba(255,220,120,0.55)');
    ctx.save();
    ctx.translate(src.x, src.y);
    ctx.rotate(this.time * 0.6);
    ctx.fillStyle = pal.gold;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.15) * 12, Math.sin(a - 0.15) * 12);
      ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 21);
      ctx.lineTo(Math.cos(a + 0.15) * 12, Math.sin(a + 0.15) * 12);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath();
    ctx.arc(src.x, src.y, 12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = pal.red;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  /** Rayons de Râ : traits de lumière qui rebondissent sur les scarabées. */
  private drawBeams(ctx: CanvasRenderingContext2D, s: GameSession): void {
    if (!s.beams.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const flick = 0.85 + Math.sin(this.time * 23) * 0.08;
    for (const b of s.beams) {
      const p = b.pts;
      if (p.length < 4) continue;
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(p[0]!, p[1]!);
        for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i]!, p[i + 1]!);
      };
      for (const [w, c] of [
        [16, `rgba(255,170,40,${0.16 * flick})`],
        [8, `rgba(255,210,90,${0.4 * flick})`],
        [3, `rgba(255,250,220,${0.95 * flick})`],
      ] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        path();
        ctx.stroke();
      }
      // Étincelles qui filent le long du rayon.
      ctx.fillStyle = 'rgba(255,250,220,0.9)';
      for (let i = 0; i + 3 < p.length; i += 2) {
        const len = Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!);
        for (let d = (this.time * 240) % 40; d < len; d += 40) {
          const k = d / len;
          ctx.beginPath();
          ctx.arc(p[i]! + (p[i + 2]! - p[i]!) * k, p[i + 1]! + (p[i + 3]! - p[i + 1]!) * k, 2.2, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /** Scarabée-miroir : carapace de lapis, dos d'or poli qui renvoie le rayon. */
  private drawScarab(ctx: CanvasRenderingContext2D, sc: Scarab, pal: Palette): void {
    const f = sc.flash > 0;
    ctx.save();
    ctx.translate(sc.x, sc.y);
    // Socle tournant (repère des positions possibles).
    ctx.strokeStyle = 'rgba(255,220,140,0.35)';
    ctx.lineWidth = 2;
    for (const a of sc.angles) {
      ctx.beginPath();
      ctx.arc(0, 0, 21, a - 0.12, a + 0.12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 21, a + Math.PI - 0.12, a + Math.PI + 0.12);
      ctx.stroke();
    }
    ctx.rotate(sc.angle);
    // Pattes.
    ctx.strokeStyle = '#1a1209';
    ctx.lineWidth = 2.5;
    for (const k of [-1, 0, 1]) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(k * 7, side * 6);
        ctx.lineTo(k * 9 + 3, side * 15);
        ctx.stroke();
      }
    }
    // Corps (le miroir est la tranche le long de l'axe).
    ctx.fillStyle = f ? '#9ec4ff' : '#2a4a9a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 10, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    // Tête.
    ctx.fillStyle = '#1a2a5a';
    ctx.beginPath();
    ctx.arc(15, 0, 4.5, 0, TAU);
    ctx.fill();
    // Lame-miroir dorée.
    ctx.strokeStyle = '#fff0b0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-SCARAB_MIRROR, 0);
    ctx.lineTo(SCARAB_MIRROR, 0);
    ctx.globalAlpha = 0.75;
    ctx.stroke();
    ctx.restore();
  }

  /** Glyphe solaire : s'illumine quand le rayon de Râ l'atteint. */
  private drawSunGlyph(ctx: CanvasRenderingContext2D, gl: SunGlyph, pal: Palette): void {
    const pulse = 0.5 + Math.sin(this.time * 5 + gl.x) * 0.5;
    if (gl.lit) this.glow(ctx, gl.x, gl.y, 44, 'rgba(255,214,110,0.6)');
    else {
      ctx.strokeStyle = `rgba(255,214,120,${0.35 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gl.x, gl.y, 22, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = gl.lit ? '#fff2b0' : '#5a4630';
    ctx.beginPath();
    ctx.arc(gl.x, gl.y, 14, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = gl.lit ? pal.gold : '#2a1a0a';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Ânkh gravé.
    this.ankh(ctx, gl.x, gl.y + 1, 0.75, gl.lit ? pal.red : '#c8a060');
  }

  private ankh(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, color: string): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, -7, 5, 6.5, 0, 0, TAU);
    ctx.moveTo(-9, 1);
    ctx.lineTo(9, 1);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();
  }

  /** Sablier : le sable du haut file tant que les portes sont ouvertes. */
  private drawHourglass(ctx: CanvasRenderingContext2D, h: Hourglass, s: GameSession, pal: Palette): void {
    const st = s.runtime.hourglasses.get(h.id);
    const frac = st && st.time > 0 ? st.left / st.time : 0;
    if (frac > 0) this.glow(ctx, h.x, h.y, 36, 'rgba(255,214,120,0.35)');
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.turn);
    // Montants de bois.
    ctx.fillStyle = '#6b4a24';
    ctx.fillRect(-14, -19, 28, 5);
    ctx.fillRect(-14, 14, 28, 5);
    ctx.fillStyle = pal.gold;
    ctx.fillRect(-12, -14, 3, 28);
    ctx.fillRect(9, -14, 3, 28);
    // Verre.
    const bulb = () => {
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.lineTo(8, -14);
      ctx.quadraticCurveTo(8, -4, 1.5, 0);
      ctx.quadraticCurveTo(8, 4, 8, 14);
      ctx.lineTo(-8, 14);
      ctx.quadraticCurveTo(-8, 4, -1.5, 0);
      ctx.quadraticCurveTo(-8, -4, -8, -14);
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(200,230,255,0.25)';
    bulb();
    ctx.fill();
    ctx.save();
    bulb();
    ctx.clip();
    ctx.fillStyle = '#e8b860';
    // Haut : le sable restant ; bas : le sable écoulé.
    const top = frac * 13;
    ctx.fillRect(-9, -top, 18, top);
    ctx.fillRect(-9, 14 - (1 - frac) * 13, 18, (1 - frac) * 13);
    if (frac > 0) ctx.fillRect(-0.8, 0, 1.6, 14);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.2;
    bulb();
    ctx.stroke();
    ctx.restore();
    if (h.flash > 0) {
      ctx.strokeStyle = `rgba(255,236,160,${h.flash / 0.3})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 22 + (1 - h.flash / 0.3) * 10, 0, TAU);
      ctx.stroke();
    }
  }

  /** Porte de sable : dalle gravée qui s'enfonce tant que le sablier coule. */
  private drawSandGate(ctx: CanvasRenderingContext2D, d: SandGate, s: GameSession, pal: Palette): void {
    const st = s.runtime.hourglasses.get(d.id);
    const g = d.seg;
    ctx.lineCap = 'round';
    if (d.open >= 1) {
      ctx.strokeStyle = 'rgba(255,214,120,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.ax, g.ay);
      ctx.lineTo(g.bx, g.by);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.globalAlpha = 1 - d.open * 0.8;
      ctx.strokeStyle = '#1a1209';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(g.ax, g.ay);
      ctx.lineTo(g.bx, g.by);
      ctx.stroke();
      ctx.strokeStyle = '#d8a860';
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    // Petit sablier peint au milieu, qui indique le temps restant.
    const frac = st && st.time > 0 ? st.left / st.time : 0;
    if (frac > 0) {
      ctx.strokeStyle = '#ffd45c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 9, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
      ctx.stroke();
    }
  }

  /** Vase canope à tête de chacal (remplace le totem dans le désert). */
  private drawCanopic(ctx: CanvasRenderingContext2D, t: Totem, pal: Palette): void {
    const wob = Math.sin(t.t * 3 + t.x) * 0.06;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 20, 15, 5, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(wob);
    // Panse.
    const g = ctx.createLinearGradient(-14, 0, 14, 0);
    g.addColorStop(0, '#f0dcb0');
    g.addColorStop(1, '#b08a58');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-9, 20);
    ctx.quadraticCurveTo(-17, 4, -11, -8);
    ctx.lineTo(11, -8);
    ctx.quadraticCurveTo(17, 4, 9, 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1a1209';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = pal.turquoise;
    ctx.fillRect(-13, 0, 26, 3);
    ctx.fillStyle = pal.gold;
    ctx.fillRect(-12, 6, 24, 2);
    // Tête de chacal.
    ctx.fillStyle = '#1e1a2a';
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(-9, -22);
    ctx.lineTo(-5, -30);
    ctx.lineTo(-2, -20);
    ctx.lineTo(2, -20);
    ctx.lineTo(5, -30);
    ctx.lineTo(9, -22);
    ctx.lineTo(13, -16);
    ctx.lineTo(10, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.gold;
    ctx.fillRect(-4, -17, 3, 2);
    ctx.fillRect(3, -17, 3, 2);
    ctx.restore();
  }

  /** Bumper du désert : masque doré sur disque de lapis, œil d'Horus. */
  private drawBumperEgypt(ctx: CanvasRenderingContext2D, b: Bumper, pal: Palette): void {
    const f = b.flash > 0 ? b.flash / 0.18 : 0;
    const r = b.r * (1 + f * 0.14);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(3, 6, r, r * 0.9, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, 2, 0, 0, r);
    g.addColorStop(0, f > 0 ? '#bcd6ff' : '#4a72d0');
    g.addColorStop(1, '#141e5a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = f > 0 ? '#fff6c8' : pal.gold;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    // Rayures du némès.
    ctx.strokeStyle = pal.gold;
    ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const a = Math.PI * (1.08 + k * 0.17);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
      ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
    // Œil d'Horus.
    ctx.fillStyle = '#f4e6c0';
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, 0);
    ctx.quadraticCurveTo(0, -r * 0.42, r * 0.5, 0);
    ctx.quadraticCurveTo(0, r * 0.3, -r * 0.5, 0);
    ctx.fill();
    ctx.fillStyle = f > 0 ? pal.red : '#1a1209';
    ctx.beginPath();
    ctx.arc(0, -r * 0.05, r * (f > 0 ? 0.2 : 0.15), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#1a1209';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, r * 0.18);
    ctx.lineTo(-r * 0.2, r * 0.55);
    ctx.moveTo(r * 0.15, r * 0.16);
    ctx.quadraticCurveTo(r * 0.3, r * 0.5, r * 0.5, r * 0.42);
    ctx.stroke();
    if (f > 0) {
      ctx.strokeStyle = `rgba(255,236,160,${f})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 10 * (1 - f) + 3, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Flipper en jade cerclé d'or. */
  /** Image d'une entité, avec l'éclair blanc d'un coup reçu. */
  private drawArt(ctx: CanvasRenderingContext2D, f: ArtFrame): void {
    const sp = sprite(this.artEra, f.id);
    if (!sp) return;
    const o = { flip: f.flip, scale: f.scale };
    if (f.anim) this.drawAnimatedArt(ctx, sp, f);
    else drawSprite(ctx, sp, f.x, f.y, o);
    if (f.flash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawSprite(ctx, sp, f.x, f.y, { ...o, alpha: f.flash * 0.55 });
      ctx.restore();
    }
  }

  /** Image fixe animée par le rendu : tourbillon, flamme, pièce qui tourne, balancement. */
  private drawAnimatedArt(ctx: CanvasRenderingContext2D, sp: NonNullable<ReturnType<typeof sprite>>, f: ArtFrame): void {
    const k = f.scale ?? 1;
    const w = sp.w * k;
    const h = sp.h * k;
    const t = this.time + f.x * 0.013;
    // Centre de l'image (les images « feet » ont leur ancre en bas).
    const cy = sp.anchor === 'feet' ? f.y - h / 2 : f.y;
    const o = { flip: f.flip, scale: f.scale };
    switch (f.anim) {
      case 'coin': {
        // La pièce tourne sur elle-même : elle s'amincit puis se retourne.
        const turn = Math.max(0.2, Math.abs(Math.cos(t * 4)));
        ctx.save();
        ctx.translate(f.x, f.y + Math.sin(t * 3) * 1.5);
        ctx.scale(turn, 1);
        drawSprite(ctx, sp, 0, 0, o);
        ctx.restore();
        return;
      }
      case 'swing': {
        // Se balance depuis son point d'attache, en haut.
        ctx.save();
        ctx.translate(f.x, cy - h / 2);
        ctx.rotate(Math.sin(t * 7) * 0.22);
        drawSprite(ctx, sp, 0, h / 2 + (sp.anchor === 'feet' ? h / 2 : 0), o);
        ctx.restore();
        return;
      }
      case 'swirl': {
        // Le cadre reste immobile, le centre tourbillonne et respire.
        drawSprite(ctx, sp, f.x, f.y, o);
        const r = Math.min(w, h) * 0.27;
        ctx.save();
        ctx.beginPath();
        ctx.arc(f.x, cy, r, 0, TAU);
        ctx.clip();
        ctx.translate(f.x, cy);
        ctx.rotate(t * 1.6);
        ctx.scale(1 + Math.sin(t * 2.4) * 0.04, 1 + Math.sin(t * 2.4) * 0.04);
        drawSprite(ctx, sp, 0, sp.anchor === 'feet' ? h / 2 : 0, o);
        ctx.restore();
        return;
      }
      case 'flame': {
        // Le foyer (bas) reste fixe ; la flamme (haut) vacille, s'étire et ondule.
        const top = cy - h / 2;
        const cut = top + h * 0.5;
        ctx.save();
        ctx.beginPath();
        ctx.rect(f.x - w, cut, w * 2, h);
        ctx.clip();
        drawSprite(ctx, sp, f.x, f.y, o);
        ctx.restore();
        const sy = 1 + Math.sin(t * 13) * 0.07 + Math.sin(t * 21) * 0.04;
        const sx = 1 - (sy - 1) * 0.6;
        const skew = Math.sin(t * 9) * 0.08;
        ctx.save();
        ctx.beginPath();
        ctx.rect(f.x - w, top - h, w * 2, cut - top + h);
        ctx.clip();
        ctx.translate(f.x, cut);
        ctx.transform(sx, 0, skew, sy, 0, 0);
        drawSprite(ctx, sp, 0, f.y - cut, o);
        ctx.restore();
        this.glow(ctx, f.x, top + h * 0.3, w * (0.7 + Math.sin(t * 17) * 0.08), 'rgba(255,150,50,0.28)');
        return;
      }
    }
  }

  private drawFlipper(ctx: CanvasRenderingContext2D, f: Flipper): void {
    const tip = flipperTip(f);
    const a = f.angle;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const path = () => {
      ctx.beginPath();
      ctx.arc(f.px, f.py, f.r0, a + Math.PI / 2, a - Math.PI / 2);
      ctx.lineTo(tip.x - nx * f.r1, tip.y - ny * f.r1);
      ctx.arc(tip.x, tip.y, f.r1, a - Math.PI / 2, a + Math.PI / 2);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(3, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    path();
    ctx.fill();
    ctx.restore();
    const g = ctx.createLinearGradient(f.px - nx * 12, f.py - ny * 12, f.px + nx * 12, f.py + ny * 12);
    if (this.era === 'steam') {
      g.addColorStop(0, f.pressed ? '#ffd8a0' : '#c88a4a');
      g.addColorStop(1, '#4a2a10');
    } else if (this.era === 'future') {
      g.addColorStop(0, f.pressed ? '#e0f8ff' : '#9aa8c0');
      g.addColorStop(1, '#1a2030');
    } else if (this.egypt) {
      // Lapis-lazuli cerclé d'or.
      g.addColorStop(0, f.pressed ? '#9ec4ff' : '#4a78d8');
      g.addColorStop(1, '#14246a');
    } else {
      g.addColorStop(0, f.pressed ? '#9dffd0' : '#5fd6a0');
      g.addColorStop(1, '#0f5a3c');
    }
    ctx.fillStyle = g;
    path();
    ctx.fill();
    ctx.strokeStyle = '#f4c34a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Gravure.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(f.px + (tip.x - f.px) * 0.25, f.py + (tip.y - f.py) * 0.25 - 2);
    ctx.lineTo(f.px + (tip.x - f.px) * 0.85, f.py + (tip.y - f.py) * 0.85 - 2);
    ctx.stroke();
    ctx.fillStyle = '#f4c34a';
    ctx.beginPath();
    ctx.arc(f.px, f.py, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c23b26';
    ctx.beginPath();
    ctx.arc(f.px, f.py, 2.5, 0, TAU);
    ctx.fill();
  }

  /** Aimant : anneau qui pulse autour du boulet. */
  private drawMagnet(ctx: CanvasRenderingContext2D, s: GameSession): void {
    const b = s.ball;
    const k = (this.time * 1.5) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - k) * Math.min(1, s.magnetTime / 2) * 0.6;
    ctx.strokeStyle = '#ffd45c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, MAGNET_RADIUS * (1 - k) + b.r, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  /** Boulets libérés en renfort : halo vert et anneau du temps qui leur reste. */
  private drawAllies(ctx: CanvasRenderingContext2D, s: GameSession): void {
    for (const al of s.allies) {
      const b = al.ball;
      const k = Math.max(0, al.t / ALLY_TIME);
      // Les dernières secondes, il clignote.
      if (al.t < 3 && Math.sin(this.time * 18) < -0.2) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(b.x + 4, b.y + 7, b.r, b.r * 0.8, 0, 0, TAU);
      ctx.fill();
      this.glow(ctx, b.x, b.y, b.r + 16, 'rgba(125,255,138,0.35)');
      drawBoulet(ctx, b.x, b.y, b.r, {
        vx: b.vx,
        vy: b.vy,
        spin: b.spin,
        t: this.time + b.r,
        mood: Math.hypot(b.vx, b.vy) > 1100 ? 'fast' : 'happy',
        character: characterFor(s.def.id, al.bouletId).look,
      });
      ctx.strokeStyle = 'rgba(125,255,138,0.9)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * k);
      ctx.stroke();
    }
  }

  /** Traînée d'une apparence exclusive : ruban large à sa couleur, et paillettes. */
  private drawSkinTrail(ctx: CanvasRenderingContext2D, r: number, finish: Finish): void {
    const trail = this.trail;
    if (trail.length < 3) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';
    const n = trail.length;
    for (let i = 1; i < n; i++) {
      const p0 = trail[i - 1]!;
      const p1 = trail[i]!;
      const k = i / n;
      const c = finishTrail(finish, k, this.time, i);
      ctx.strokeStyle = c.ribbon;
      ctx.lineWidth = r * 2.2 * (0.15 + k * 0.85);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    // Paillettes qui scintillent le long de la traînée.
    for (let i = 2; i < n - 2; i += 2) {
      const p = trail[i]!;
      const k = i / n;
      const tw = Math.abs(Math.sin(this.time * 9 + i * 1.3));
      if (tw < 0.35) continue;
      const c = finishTrail(finish, k, this.time, i);
      const off = Math.sin(i * 2.7) * r * 0.9;
      const sz = r * 0.32 * tw * (0.4 + k * 0.6);
      ctx.fillStyle = c.spark;
      ctx.globalAlpha = tw * k;
      ctx.beginPath();
      ctx.moveTo(p.x + off, p.y - sz);
      ctx.lineTo(p.x + off + sz * 0.3, p.y);
      ctx.lineTo(p.x + off, p.y + sz);
      ctx.lineTo(p.x + off - sz * 0.3, p.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D, s: GameSession): void {
    const b = s.ball;
    // Dans le tunnel d'une rampe (hors du cadre), le boulet est caché.
    if ((s.riding && (b.x < WALL_L - 4 || b.x > WALL_R + 4))) {
      this.trail.length = 0;
      return;
    }
    const fire = s.status === 'playing' ? fireLevel(s.run.multiplier) : 0;
    const trailRgb = fire === 2 ? '110,190,255' : fire === 1 ? '255,140,40' : '255,200,120';
    const finish = s.skin?.finish;
    if (finish && s.status === 'playing' && s.run.multiplier >= SKIN_TRAIL_MULT) {
      // Apparence exclusive au combo élevé : longue traînée à sa couleur, pailletée.
      this.drawSkinTrail(ctx, b.r, finish);
    } else if (this.trail.length > 2) {
      const trail = this.trail.slice(-14);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < trail.length; i++) {
        const p0 = trail[i - 1]!;
        const p1 = trail[i]!;
        const k = i / trail.length;
        ctx.strokeStyle = `rgba(${trailRgb},${k * k * (fire ? 0.75 : 0.45)})`;
        ctx.lineWidth = b.r * 2 * (0.2 + k * 0.75);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Hauteur sur une rampe : le boulet se rapproche (plus gros), son ombre
    // s'éloigne sur le plateau et s'estompe.
    const lift = s.riding ? s.riding.ramp.height(s.riding.d, s.riding.route) : 0;
    ctx.fillStyle = `rgba(0,0,0,${0.35 - lift * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(b.x + 4 + lift * 15, b.y + 7 + lift * 24, b.r * (1 - lift * 0.1), b.r * 0.8 * (1 - lift * 0.1), 0, 0, TAU);
    ctx.fill();
    // Contre-jour : le boulet se détache toujours du décor.
    this.glow(ctx, b.x, b.y, b.r + 16, 'rgba(255,236,200,0.28)');
    const speed = Math.hypot(b.vx, b.vy);
    let mood: Mood = 'idle';
    if (s.status === 'complete') mood = 'happy';
    else if (this.hitMood > 0) mood = 'hit';
    else if (s.stun > 0) mood = 'dizzy';
    else if (s.jamFlash > 0) mood = 'scared';
    // En feu (combo ×5, puis ×10) : le boulet s'énerve, puis devient furieux.
    else if (fire === 2) mood = 'furious';
    else if (fire === 1) mood = 'angry';
    else if (speed > 1100) mood = 'fast';
    let scale = 1;
    if (b.frozen && s.spawnTimer > 0) scale = 1 + Math.sin(s.spawnTimer * 20) * 0.15;
    if (s.riding) scale = 1 + lift * 0.42;
    if (fire) drawBallFire(ctx, b.x, b.y, b.r * scale, b.vx, b.vy, fire, this.time);
    if (s.heat > 0) {
      const k = Math.min(1, s.heat / 2);
      this.glow(ctx, b.x, b.y, b.r + 22 + Math.sin(this.time * 14) * 3, `rgba(255,120,40,${0.75 * k})`);
      if (Math.random() < 0.35 * k) this.particles.emit('ember', b.x, b.y, 1);
    }
    drawBoulet(ctx, b.x, b.y, b.r * scale, {
      vx: b.vx,
      vy: b.vy,
      spin: b.spin,
      t: this.time,
      mood,
      squash: this.hitMood > 0 ? this.hitMood * 4 : 0,
      halo: true,
      knightColor: s.knightColor ?? undefined,
      character: s.skin ?? undefined,
    });
    if (s.stun > 0) {
      // Étourdi : trois étoiles tournent au-dessus de sa tête.
      ctx.save();
      ctx.globalAlpha = Math.min(1, s.stun / 0.3);
      ctx.fillStyle = '#ffd45c';
      ctx.strokeStyle = '#2a1b14';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const a = this.time * 6 + (i * TAU) / 3;
        drawStar(ctx, b.x + Math.cos(a) * b.r * 1.3, b.y - b.r * 1.15 + Math.sin(a) * b.r * 0.4, 5, a);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    if (b.frozen && s.spawnTimer > 0) {
      ctx.strokeStyle = `rgba(255,212,92,${s.spawnTimer})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 20 * s.spawnTimer, 0, TAU);
      ctx.stroke();
    }
  }

  private drawPopups(ctx: CanvasRenderingContext2D, s: GameSession): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of s.popups) {
      const k = p.t / 1.1;
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      const size = 17 + (k < 0.15 ? (0.15 - k) * 50 : 0);
      ctx.font = `${size}px ${FONT}`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#1a0d05';
      ctx.strokeText(p.text, p.x, p.y - k * 40);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - k * 40);
    }
    ctx.globalAlpha = 1;
  }
}
