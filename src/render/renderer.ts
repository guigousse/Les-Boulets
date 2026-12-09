/**
 * Rendu du monde : décor des sous-zones (mis en cache), murs, entités,
 * flippers, courants, bille et effets. Lecture seule de l'état de jeu.
 */
import { flipperTip } from '../core/physics';
import type { Flipper } from '../core/physics';
import { CEILING_Y, LANE_TOP, ROOM_H, ROOM_W } from '../data/geometry';
import type { Theme } from '../data/types';
import {
  BossEntity,
  Bumper,
  Cage,
  CrackedWall,
  Door,
  ExitGate,
  JAMMER_CHARGED,
  JAMMER_CYCLE,
  Jammer,
  Portal,
  ShieldBearer,
  ShieldTrigger,
  Sling,
  Target,
  Totem,
} from '../game/entities';
import type { AnyEntity } from '../game/entities';
import type { LevelRuntime, RuntimeRoom } from '../game/level-runtime';
import type { GameSession } from '../game/session';
import { drawBoulet } from './boulet';
import type { Mood } from './boulet';
import { Camera } from './camera';
import { Particles } from './particles';

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

const TAU = Math.PI * 2;

export class WorldRenderer {
  readonly camera = new Camera();
  readonly particles = new Particles();
  private bgCache = new Map<number, HTMLCanvasElement>();
  private bgScale = 0;
  private runtimeRef: LevelRuntime | null = null;
  private trail: { x: number; y: number }[] = [];
  private time = 0;
  private hitMood = 0;
  private lastSpeed = 0;

  constructor(private theme: Theme) {}

  setTheme(theme: Theme): void {
    this.theme = theme;
    this.bgCache.clear();
  }

  reset(): void {
    this.trail = [];
    this.bgCache.clear();
    this.runtimeRef = null;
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
    if (!b.frozen) {
      this.trail.push({ x: b.x, y: b.y });
      if (this.trail.length > 14) this.trail.shift();
    } else this.trail = [];
  }

  draw(ctx: CanvasRenderingContext2D, dpr: number, session: GameSession): void {
    const rt = session.runtime;
    const cam = this.camera;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#120d0a';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    cam.apply(ctx, dpr);

    const bgScale = cam.scale * Math.min(dpr, 1.5);
    if (Math.abs(bgScale - this.bgScale) > 0.01) {
      this.bgCache.clear();
      this.bgScale = bgScale;
    }

    const top = cam.y - 10;
    const bottom = cam.y + cam.viewH + 10;
    const visible = rt.rooms.filter((r) => r.originY < bottom && r.originY + ROOM_H > top);
    // Débord latéral : jungle sombre.
    ctx.fillStyle = this.theme.sky;
    ctx.fillRect(-cam.offX - 5, top, cam.viewW + 10, bottom - top);
    for (const r of visible) ctx.drawImage(this.background(r, rt), 0, r.originY, ROOM_W, ROOM_H);
    // Au-dessus du sommet du niveau : ciel.
    if (top < rt.topY) {
      ctx.fillStyle = this.theme.sky;
      ctx.fillRect(0, top, ROOM_W, rt.topY - top);
    }

    for (const r of visible) this.drawUpdrafts(ctx, rt, r.index);
    this.drawCheckpoints(ctx, session, visible);

    for (const e of rt.entities) {
      if (e.y < top - 80 || e.y > bottom + 80) continue;
      this.drawEntity(ctx, e, session);
    }
    this.drawPuzzleTimers(ctx, rt);
    for (const f of rt.world.flippers) if (f.py > top && f.py < bottom) this.drawFlipper(ctx, f);

    this.drawBall(ctx, session);
    this.particles.draw(ctx);
    this.drawPopups(ctx, session);
  }

  // ————————————————————————————————————— Décor
  private background(room: RuntimeRoom, rt: LevelRuntime): HTMLCanvasElement {
    const hit = this.bgCache.get(room.index);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = Math.ceil(ROOM_W * this.bgScale);
    c.height = Math.ceil(ROOM_H * this.bgScale);
    const g = c.getContext('2d')!;
    g.scale(this.bgScale, this.bgScale);
    this.paintRoom(g, room, rt);
    this.bgCache.set(room.index, c);
    return c;
  }

  private paintRoom(g: CanvasRenderingContext2D, room: RuntimeRoom, rt: LevelRuntime): void {
    const th = this.theme;
    const rand = rng(room.index * 7919 + 17);
    const grad = g.createLinearGradient(0, 0, 0, ROOM_H);
    grad.addColorStop(0, th.stone);
    grad.addColorStop(1, th.stoneDark);
    g.fillStyle = grad;
    g.fillRect(0, 0, ROOM_W, ROOM_H);

    // Appareil de pierres.
    const bw = 44;
    const bh = 26;
    for (let row = 0; row * bh < ROOM_H; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -off; x < ROOM_W; x += bw) {
        const shade = rand() * 0.18 - 0.09;
        g.fillStyle = shade > 0 ? `rgba(255,240,210,${shade})` : `rgba(0,0,0,${-shade})`;
        g.fillRect(x + 1.5, row * bh + 1.5, bw - 3, bh - 3);
        if (rand() < 0.05) this.carveGlyph(g, x + bw / 2, row * bh + bh / 2, rand);
      }
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, row * bh, ROOM_W, 1.5);
    }
    // Grand soleil gravé, discret.
    g.save();
    g.globalAlpha = 0.09;
    g.strokeStyle = th.accent;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(200, 300, 110, 0, TAU);
    g.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      g.beginPath();
      g.moveTo(200 + Math.cos(a) * 120, 300 + Math.sin(a) * 120);
      g.lineTo(200 + Math.cos(a) * 150, 300 + Math.sin(a) * 150);
      g.stroke();
    }
    g.restore();

    // Assombrissement du plancher.
    const fl = g.createLinearGradient(0, 520, 0, ROOM_H);
    fl.addColorStop(0, 'rgba(0,0,0,0)');
    fl.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = fl;
    g.fillRect(0, 520, ROOM_W, 180);

    // Libellé de la sous-zone.
    g.fillStyle = 'rgba(255,240,200,0.10)';
    g.font = 'bold 120px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(room.def.label, 200, 470);

    // Lierres qui pendent.
    for (let i = 0; i < 5; i++) {
      const x = 30 + rand() * 340;
      const len = 60 + rand() * 160;
      this.vine(g, x, CEILING_Y, len, rand);
    }

    // Murs statiques de la salle.
    const segs = rt.statics.filter((s) => s.room === room.index);
    for (const s of segs) {
      const ax = s.ax;
      const ay = s.ay - room.originY;
      const bx = s.bx;
      const by = s.by - room.originY;
      if (s.role === 'dropGate') {
        g.strokeStyle = 'rgba(255,212,92,0.35)';
        g.lineWidth = 3;
        g.setLineDash([6, 6]);
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.stroke();
        g.setLineDash([]);
        continue;
      }
      g.lineCap = 'round';
      g.strokeStyle = '#2a2219';
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
      g.strokeStyle = s.role === 'element' ? '#9a8a68' : '#b3a37c';
      g.lineWidth = 6;
      g.stroke();
      g.strokeStyle = 'rgba(255,250,230,0.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(ax, ay - 2);
      g.lineTo(bx, by - 2);
      g.stroke();
    }
    // Zones hors jeu (derrière les murs) : masse sombre.
    g.fillStyle = 'rgba(10,8,6,0.82)';
    g.fillRect(0, 0, 17, ROOM_H);
    g.fillRect(383, 0, 17, ROOM_H);
    g.fillRect(0, 0, ROOM_W, 17);
  }

  private carveGlyph(g: CanvasRenderingContext2D, x: number, y: number, rand: () => number): void {
    g.save();
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 1.6;
    const k = Math.floor(rand() * 3);
    g.beginPath();
    if (k === 0) {
      for (let a = 0; a < 10; a += 0.3) g.lineTo(x + Math.cos(a) * a * 0.9, y + Math.sin(a) * a * 0.9);
    } else if (k === 1) {
      g.rect(x - 7, y - 7, 14, 14);
      g.moveTo(x - 3, y - 3);
      g.lineTo(x + 3, y + 3);
    } else {
      g.arc(x, y, 6, 0, TAU);
      g.moveTo(x - 10, y);
      g.lineTo(x + 10, y);
    }
    g.stroke();
    g.restore();
  }

  private vine(g: CanvasRenderingContext2D, x: number, y: number, len: number, rand: () => number): void {
    g.strokeStyle = this.theme.vine;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x, y);
    const sway = (rand() - 0.5) * 40;
    g.bezierCurveTo(x + sway, y + len * 0.3, x - sway, y + len * 0.7, x + sway * 0.5, y + len);
    g.stroke();
    for (let t = 0.15; t < 1; t += 0.14) {
      const px = x + sway * 0.5 * t + Math.sin(t * 6) * sway * 0.3;
      const py = y + len * t;
      g.fillStyle = rand() < 0.5 ? '#4f9a3f' : '#2f6a2a';
      g.beginPath();
      g.ellipse(px + (rand() < 0.5 ? -5 : 5), py, 6, 3, rand() * 3, 0, TAU);
      g.fill();
    }
  }

  // ————————————————————————————————————— Éléments dynamiques
  private drawUpdrafts(ctx: CanvasRenderingContext2D, rt: LevelRuntime, room: number): void {
    for (const u of rt.updrafts) {
      if (u.room !== room) continue;
      const active = rt.updraftActive(u);
      const cx = u.zone.cx;
      const y0 = Math.max(u.zone.y0, rt.rooms[room]!.originY + CEILING_Y);
      const y1 = u.zone.y1 === undefined ? y0 : Math.min(u.zone.y1, rt.rooms[room]!.originY + (u.gate ? 260 : ROOM_H));
      const span = y1 - y0;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      const n = Math.max(2, Math.floor(span / 46));
      for (let i = 0; i < n; i++) {
        const phase = ((this.time * (active ? 1.6 : 0.2) + i / n) % 1 + 1) % 1;
        const y = y1 - phase * span;
        const a = active ? Math.sin(phase * Math.PI) * 0.75 : 0.12;
        ctx.strokeStyle = `rgba(255,212,92,${a})`;
        ctx.beginPath();
        ctx.moveTo(cx - 10, y + 7);
        ctx.lineTo(cx, y - 3);
        ctx.lineTo(cx + 10, y + 7);
        ctx.stroke();
      }
    }
    // Couloirs d'entrée : flèche « remonter ici » en haut du couloir.
    const r = rt.rooms[room]!;
    if (r.entry) {
      const x = r.entry === 'left' ? 40 : 360;
      ctx.fillStyle = 'rgba(255,212,92,0.25)';
      ctx.fillRect(x - 18, r.originY + LANE_TOP - 4, 36, 4);
    }
  }

  private drawCheckpoints(ctx: CanvasRenderingContext2D, s: GameSession, rooms: RuntimeRoom[]): void {
    for (const r of rooms) {
      const sec = s.runtime.sections[r.sectionIndex]!;
      if (!sec.def.checkpoint || sec.baseRoom !== r.index) continue;
      const reached = s.currentSection >= sec.index;
      for (const x of [34, 366]) {
        if (r.entry && ((r.entry === 'left' && x < 200) || (r.entry === 'right' && x > 200))) continue;
        const y = r.originY + 455;
        ctx.fillStyle = '#4a3a28';
        ctx.fillRect(x - 3, y, 6, 22);
        ctx.fillStyle = '#6b5236';
        ctx.fillRect(x - 7, y - 4, 14, 6);
        if (reached) {
          const f = 1 + Math.sin(this.time * 14 + x) * 0.15;
          ctx.fillStyle = '#ff9a3c';
          ctx.beginPath();
          ctx.ellipse(x, y - 11, 5 * f, 10 * f, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#ffe27a';
          ctx.beginPath();
          ctx.ellipse(x, y - 8, 2.5, 5, 0, 0, TAU);
          ctx.fill();
        }
      }
    }
  }

  private drawEntity(ctx: CanvasRenderingContext2D, e: AnyEntity, s: GameSession): void {
    if (e instanceof Bumper) return this.drawBumper(ctx, e);
    if (e instanceof Sling) return this.drawSling(ctx, e);
    if (e instanceof ExitGate) return this.drawGate(ctx, e);
    if (e instanceof Door) return this.drawDoor(ctx, e);
    if (e instanceof Portal) return this.drawPortal(ctx, e);
    if (!e.alive) return;
    if (e instanceof Target) return this.drawTarget(ctx, e, s);
    if (e instanceof Totem) return this.drawTotem(ctx, e);
    if (e instanceof ShieldBearer) return this.drawShieldBearer(ctx, e);
    if (e instanceof ShieldTrigger) return this.drawTrigger(ctx, e);
    if (e instanceof Jammer) return this.drawJammer(ctx, e);
    if (e instanceof Cage) return this.drawCage(ctx, e, s);
    if (e instanceof CrackedWall) return this.drawCracked(ctx, e);
    if (e instanceof BossEntity) return this.drawBoss(ctx, e, s);
  }

  private drawBumper(ctx: CanvasRenderingContext2D, b: Bumper): void {
    const f = b.flash > 0 ? b.flash / 0.18 : 0;
    const r = b.r * (1 + f * 0.12);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(b.x + 3, b.y + 5, r, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(b.x - r * 0.3, b.y - r * 0.4, 2, b.x, b.y, r);
    g.addColorStop(0, '#d8ccab');
    g.addColorStop(1, '#7a6c50');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = f > 0 ? '#fff6c8' : this.theme.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.72, 0, TAU);
    ctx.stroke();
    // Soleil central.
    ctx.fillStyle = f > 0 ? '#ffffff' : this.theme.accent;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.3, 0, TAU);
    ctx.fill();
    if (f > 0) {
      ctx.strokeStyle = `rgba(255,246,200,${f})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r + 8 * (1 - f) + 2, 0, TAU);
      ctx.stroke();
    }
  }

  private drawSling(ctx: CanvasRenderingContext2D, s: Sling): void {
    const g = s.seg;
    const f = s.flash > 0;
    ctx.lineCap = 'round';
    ctx.strokeStyle = f ? '#fff2a8' : '#d4572a';
    ctx.lineWidth = f ? 9 : 7;
    ctx.beginPath();
    ctx.moveTo(g.ax, g.ay);
    ctx.lineTo(g.bx, g.by);
    ctx.stroke();
  }

  private drawTarget(ctx: CanvasRenderingContext2D, t: Target, _s: GameSession): void {
    const lit = t.lit;
    const pulse = 0.5 + Math.sin(this.time * 6) * 0.5;
    const glow = this.theme.glow;
    ctx.save();
    if (lit) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 18;
    }
    switch (t.variant) {
      case 'glyph': {
        ctx.fillStyle = lit ? '#ffd45c' : '#5a5040';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = lit ? '#fff6c8' : `rgba(255,212,92,${0.35 + pulse * 0.4})`;
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + this.time * (lit ? 1 : 0);
          ctx.beginPath();
          ctx.moveTo(t.x + Math.cos(a) * (t.r + 2), t.y + Math.sin(a) * (t.r + 2));
          ctx.lineTo(t.x + Math.cos(a) * (t.r + 8), t.y + Math.sin(a) * (t.r + 8));
          ctx.stroke();
        }
        ctx.fillStyle = lit ? '#fff' : '#2a241a';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * 0.45, 0, TAU);
        ctx.fill();
        break;
      }
      case 'eclipse': {
        ctx.fillStyle = lit ? '#ffd45c' : '#1c1a24';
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
        ctx.fillStyle = '#4a3a28';
        ctx.beginPath();
        ctx.moveTo(t.x - t.r, t.y - 2);
        ctx.lineTo(t.x + t.r, t.y - 2);
        ctx.lineTo(t.x + t.r * 0.6, t.y + t.r);
        ctx.lineTo(t.x - t.r * 0.6, t.y + t.r);
        ctx.closePath();
        ctx.fill();
        const h = lit ? 1.25 + Math.sin(this.time * 18 + t.x) * 0.15 : 0.45;
        ctx.fillStyle = lit ? '#ff7a2a' : '#5c4c3c';
        ctx.beginPath();
        ctx.ellipse(t.x, t.y - t.r * 0.6 * h, t.r * 0.6, t.r * h, 0, 0, TAU);
        ctx.fill();
        if (lit) {
          ctx.fillStyle = '#ffe27a';
          ctx.beginPath();
          ctx.ellipse(t.x, t.y - t.r * 0.4, t.r * 0.3, t.r * 0.6, 0, 0, TAU);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(255,140,60,${0.3 + pulse * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.r + 5, 0, TAU);
          ctx.stroke();
        }
        break;
      }
      case 'lever': {
        ctx.fillStyle = '#4a3a28';
        ctx.fillRect(t.x - t.r, t.y + 2, t.r * 2, 8);
        ctx.strokeStyle = lit ? '#7dff8a' : '#c0a060';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        const a = lit ? -0.6 : -2.5;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y + 4);
        ctx.lineTo(t.x + Math.cos(a) * t.r * 1.5, t.y + 4 + Math.sin(a) * t.r * 1.5);
        ctx.stroke();
        ctx.fillStyle = lit ? '#7dff8a' : '#e0a92e';
        ctx.beginPath();
        ctx.arc(t.x + Math.cos(a) * t.r * 1.5, t.y + 4 + Math.sin(a) * t.r * 1.5, 6, 0, TAU);
        ctx.fill();
        break;
      }
      case 'crystal':
      case 'switch': {
        ctx.fillStyle = lit ? '#7dffc0' : '#2f7a5a';
        ctx.beginPath();
        ctx.moveTo(t.x, t.y - t.r - 4);
        ctx.lineTo(t.x + t.r, t.y);
        ctx.lineTo(t.x, t.y + t.r + 4);
        ctx.lineTo(t.x - t.r, t.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = lit ? '#fff' : `rgba(160,255,210,${0.3 + pulse * 0.5})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  private drawPuzzleTimers(ctx: CanvasRenderingContext2D, rt: LevelRuntime): void {
    for (const p of rt.puzzles.values()) {
      if (p.remaining === null) continue;
      const frac = Math.max(0, p.remaining / p.window);
      for (const e of rt.entities) {
        if (!(e instanceof Target) || !p.owns(e.id)) continue;
        ctx.strokeStyle = frac < 0.33 ? '#ff5a5a' : '#ffd45c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 14, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
        ctx.stroke();
      }
    }
  }

  private drawTotem(ctx: CanvasRenderingContext2D, t: Totem): void {
    const wob = Math.sin(t.t * 3 + t.x) * 0.06;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(wob);
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(-13, -19, 26, 38);
    ctx.fillStyle = '#c98a3a';
    ctx.fillRect(-15, -21, 30, 8);
    ctx.fillRect(-15, 13, 30, 8);
    // Visage.
    ctx.fillStyle = '#2a1a0a';
    ctx.fillRect(-8, -9, 5, 5);
    ctx.fillRect(3, -9, 5, 5);
    ctx.fillRect(-6, 2, 12, 4);
    ctx.fillStyle = '#7fffd4';
    ctx.fillRect(-7, -8, 2, 2);
    ctx.fillRect(4, -8, 2, 2);
    ctx.restore();
  }

  private drawShieldBearer(ctx: CanvasRenderingContext2D, e: ShieldBearer): void {
    ctx.fillStyle = '#5a4a3a';
    ctx.beginPath();
    ctx.arc(e.x, e.y, 20, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(e.x - 14, e.y - 22, 28, 7);
    ctx.fillStyle = '#ffe0a0';
    ctx.fillRect(e.x - 9, e.y - 6, 6, 6);
    ctx.fillRect(e.x + 3, e.y - 6, 6, 6);
    ctx.fillStyle = '#1a0d05';
    ctx.fillRect(e.x - 7, e.y - 4, 3, 3);
    ctx.fillRect(e.x + 5, e.y - 4, 3, 3);
    const down = e.shieldDown > 0;
    const flick = down && e.shieldDown < 1.2 && Math.floor(this.time * 10) % 2 === 0;
    if (!down || flick) {
      ctx.strokeStyle = down ? 'rgba(160,200,230,0.4)' : '#a9c4dc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 27, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 27, -2.4, -1.2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 27, -Math.PI / 2, -Math.PI / 2 + (e.shieldDown / 5) * TAU);
      ctx.stroke();
    }
    // Lien vers le déclencheur.
    if (e.trigger.alive && !down) {
      ctx.setLineDash([4, 7]);
      ctx.lineDashOffset = -this.time * 20;
      ctx.strokeStyle = 'rgba(169,196,220,0.45)';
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
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(j.x, j.y, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(j.x, j.y, 3, 0, TAU);
    ctx.fill();
    // Anneau de phase : temps avant changement.
    const phase = j.t % JAMMER_CYCLE;
    const frac = charged ? 1 - phase / JAMMER_CHARGED : 1 - (phase - JAMMER_CHARGED) / (JAMMER_CYCLE - JAMMER_CHARGED);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(j.x, j.y, 24, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private drawCage(ctx: CanvasRenderingContext2D, c: Cage, s: GameSession): void {
    const b = s.ball;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const shake = c.flash > 0 ? (Math.random() - 0.5) * 4 : 0;
    drawBoulet(ctx, c.x + shake, c.y + 2, 13, {
      mood: Math.hypot(dx, dy) < 120 ? 'happy' : 'captive',
      lookX: dx,
      lookY: dy,
      t: this.time + c.x,
    });
    const bars = Math.max(2, Math.round(7 * (c.hp / c.maxHp)));
    ctx.strokeStyle = '#3f8a3a';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < bars; i++) {
      const a = (i / bars) * Math.PI - Math.PI;
      const x = c.x + shake + Math.cos(a) * 22;
      ctx.beginPath();
      ctx.moveTo(x, c.y - 22);
      ctx.quadraticCurveTo(x + Math.sin(this.time * 2 + i) * 3, c.y, x, c.y + 22);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6b4a24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(c.x + shake, c.y, 24, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#2f6a2a';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      ctx.beginPath();
      ctx.ellipse(c.x + Math.cos(a) * 24, c.y + Math.sin(a) * 24, 6, 3, a, 0, TAU);
      ctx.fill();
    }
    // Indice « libère-moi ».
    if (Math.sin(this.time * 4) > 0.6) {
      ctx.fillStyle = '#ffd45c';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', c.x, c.y - 30);
    }
  }

  private drawCracked(ctx: CanvasRenderingContext2D, w: CrackedWall): void {
    const s = w.seg;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5a5040';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.bx, s.by);
    ctx.stroke();
    ctx.strokeStyle = w.flash > 0 ? '#fff' : '#a89c80';
    ctx.lineWidth = 9;
    ctx.stroke();
    // Fissures.
    const dmg = 1 - w.hp / w.maxHp;
    const n = 2 + Math.floor(dmg * 8);
    const rand = rng(Math.floor(w.x * 13 + w.y));
    ctx.strokeStyle = '#2a2219';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < n; i++) {
      const t = rand();
      const x = s.ax + (s.bx - s.ax) * t;
      const y = s.ay + (s.by - s.ay) * t;
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 4);
      ctx.lineTo(x + 2, y);
      ctx.lineTo(x - 3, y + 5);
      ctx.stroke();
    }
  }

  private drawDoor(ctx: CanvasRenderingContext2D, d: Door): void {
    if (d.open >= 1) return;
    const s = d.seg;
    const len = 1 - d.open;
    const by = s.ay + (s.by - s.ay) * len;
    ctx.strokeStyle = '#4a4036';
    ctx.lineWidth = 12;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#c0a060';
    ctx.lineWidth = 2;
    for (let y = s.ay + 10; y < by; y += 16) {
      ctx.beginPath();
      ctx.moveTo(s.ax - 6, y);
      ctx.lineTo(s.ax + 6, y);
      ctx.stroke();
    }
  }

  private drawGate(ctx: CanvasRenderingContext2D, g: ExitGate): void {
    const s = g.seg;
    const open = g.open;
    if (open < 1) {
      ctx.globalAlpha = 1 - open;
      ctx.fillStyle = '#5a4a38';
      ctx.fillRect(s.ax - 2, s.ay - 8, s.bx - s.ax + 4, 16);
      ctx.fillStyle = this.theme.accent;
      ctx.beginPath();
      ctx.arc((s.ax + s.bx) / 2, s.ay, 6, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (open > 0) {
      const cx = (s.ax + s.bx) / 2;
      const glow = 0.5 + Math.sin(this.time * 5) * 0.3;
      ctx.fillStyle = `rgba(255,212,92,${glow * open * 0.5})`;
      ctx.fillRect(s.ax, s.ay - 4, s.bx - s.ax, 8);
      ctx.fillStyle = `rgba(255,240,180,${open})`;
      ctx.beginPath();
      ctx.moveTo(cx, s.ay + 14);
      ctx.lineTo(cx + 9, s.ay + 26);
      ctx.lineTo(cx - 9, s.ay + 26);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawPortal(ctx: CanvasRenderingContext2D, p: Portal): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = '#6b5a40';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, TAU);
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
      ctx.fillStyle = 'rgba(255,212,92,0.3)';
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = '#2a241a';
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#5a5040';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☼', 0, 1);
    }
    ctx.restore();
  }

  private drawBoss(ctx: CanvasRenderingContext2D, b: BossEntity, s: GameSession): void {
    const open = s.runtime.isSolved(b.def.vulnerableWhen);
    const hurt = b.hurt > 0;
    ctx.save();
    ctx.translate(b.x, b.y);
    if (hurt) ctx.translate((Math.random() - 0.5) * 6, 0);
    // Corps de serpent ondulant derrière la tête.
    ctx.strokeStyle = '#2f7a5a';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const x = -60 - i * 14;
      ctx.lineTo(x, Math.sin(this.time * 3 + i * 0.7) * 14 - 10);
    }
    ctx.stroke();
    // Tête.
    ctx.fillStyle = hurt ? '#ffffff' : '#3fa078';
    ctx.beginPath();
    ctx.ellipse(0, 0, 50, 42, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2f7a5a';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(-36 + i * 12, -30, 6, 0, TAU);
      ctx.fill();
    }
    // Plumes.
    const feathers = ['#e0473c', '#ffd45c', '#3fb6c9', '#e0473c', '#ffd45c'];
    feathers.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(-30 + i * 15, -50, 6, 18, (i - 2) * 0.3, 0, TAU);
      ctx.fill();
    });
    // Yeux.
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ffd45c';
      ctx.beginPath();
      ctx.ellipse(side * 20, -8, 10, 7, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.fillRect(side * 20 - 2, -14, 4, 12);
    }
    // Garde (masque) ou gueule ouverte vulnérable.
    if (open) {
      ctx.fillStyle = '#5a0f12';
      ctx.beginPath();
      ctx.ellipse(0, 18, 26, 16 + Math.sin(this.time * 10) * 2, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath();
      ctx.arc(0, 18, 8 + Math.sin(this.time * 12) * 2, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = '#a89c80';
      ctx.fillRect(-30, 8, 60, 20);
      ctx.strokeStyle = '#5a5040';
      ctx.lineWidth = 2;
      for (let x = -24; x <= 24; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 8);
        ctx.lineTo(x, 28);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Barre de vie.
    const w = 120;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(b.x - w / 2, b.y - 82, w, 10);
    ctx.fillStyle = '#e0473c';
    ctx.fillRect(b.x - w / 2 + 2, b.y - 80, (w - 4) * (b.hp / b.def.hp), 6);
    const p = s.runtime.puzzles.get(b.def.vulnerableWhen);
    if (open && p) {
      ctx.fillStyle = '#ffd45c';
      ctx.fillRect(b.x - w / 2 + 2, b.y - 70, (w - 4) * (p.rearmRemaining / Math.max(1, p.def.kind === 'timed' ? (p.def.rearmAfter ?? 1) : 1)), 3);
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
    ctx.translate(2, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    path();
    ctx.fill();
    ctx.restore();
    const g = ctx.createLinearGradient(f.px, f.py - 12, f.px, f.py + 12);
    g.addColorStop(0, f.pressed ? '#fff0a0' : '#f0c75a');
    g.addColorStop(1, '#a86a1a');
    ctx.fillStyle = g;
    path();
    ctx.fill();
    ctx.strokeStyle = '#4a2a08';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#4a2a08';
    ctx.beginPath();
    ctx.arc(f.px, f.py, 4, 0, TAU);
    ctx.fill();
  }

  private drawBall(ctx: CanvasRenderingContext2D, s: GameSession): void {
    const b = s.ball;
    // Traînée.
    for (let i = 0; i < this.trail.length; i++) {
      const p = this.trail[i]!;
      const k = i / this.trail.length;
      ctx.fillStyle = `rgba(255,190,110,${k * 0.35})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.r * (0.35 + k * 0.6), 0, TAU);
      ctx.fill();
    }
    const speed = Math.hypot(b.vx, b.vy);
    let mood: Mood = 'idle';
    if (s.status === 'complete') mood = 'happy';
    else if (this.hitMood > 0) mood = 'hit';
    else if (s.jamFlash > 0) mood = 'scared';
    else if (speed > 1100) mood = 'fast';
    let scale = 1;
    if (b.frozen && s.spawnTimer > 0) scale = 1 + Math.sin(s.spawnTimer * 20) * 0.15;
    drawBoulet(ctx, b.x, b.y, b.r * scale, {
      vx: b.vx,
      vy: b.vy,
      spin: b.spin,
      t: this.time,
      mood,
      squash: this.hitMood > 0 ? this.hitMood * 4 : 0,
      halo: true,
      knightColor: s.knightColor ?? undefined,
    });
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
    for (const p of s.popups) {
      const k = p.t / 1.1;
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      const size = 15 + (k < 0.15 ? (0.15 - k) * 40 : 0);
      ctx.font = `900 ${size}px system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(p.text, p.x, p.y - k * 40);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - k * 40);
    }
    ctx.globalAlpha = 1;
  }
}
