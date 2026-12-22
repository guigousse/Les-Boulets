/**
 * Rendu 3D cartoon du monde (Three.js). Même contrat que `WorldRenderer` :
 * lecture seule de l'état de jeu. La physique reste celle du plateau 2D ; le
 * plateau est posé à plat (x → x, y → z) et vu d'une caméra inclinée.
 */
import * as THREE from 'three';
import type { Ambience, Theme } from '../data/types';
import { characterFor } from '../data/boulets';
import { Block, BonusCoin, BossEntity, Bumper, Cage, Coin, CrackedWall, Diverter, Door, DragonBoss, Enemy, ExitGate, Hazard, Jar, Lever, Portal, WallPipe, SectionPassage, Sling, Sluice, Target } from '../game/entities';
import type { AnyEntity, FxKind } from '../game/entities';
import type { Flipper } from '../core/physics';
import type { Current, LevelRuntime } from '../game/level-runtime';
import { ALLY_TIME, CANNON_INTRO, SHIELD_Y } from '../game/session';
import type { GameSession } from '../game/session';
import { fireLevel } from '../game/scoring';
import { FONT, PALETTES } from '../render/ambience';
import type { Palette } from '../render/ambience';
import { bake, ball, bar, box, contact, dispose, glow, halo, toon } from './kit';
import type { Part } from './kit';
import * as M from './models';
import type { BouletModel } from './models';
import { Lights, moodOf } from './moods';
import { Title } from './title';
import { LIFT, gadget, makeZone, tubeHeight } from './gadgets';
import type { Ctx } from './gadgets';
import { outdoor } from './props';
import { styleOf } from './style';
import type { Style } from './style';
import { buildRoom, solidsOf } from './scenery';
import type { Solids } from './scenery';
import { grow, minus, move, poly, rect, solid, strokes } from './volumes';
import type { Area } from './volumes';

const KINDS = new Set(['bumper', 'sling', 'target', 'cage', 'coin', 'jar', 'crackedWall', 'door', 'exitGate', 'passage', 'portal', 'sluice', 'block', 'hazard', 'diverter', 'lever',
  'redCoin', 'mirror', 'boss', 'guard', 'swordsman', 'crossbow', 'mage', 'roamer', 'gateButton', 'sideGate', 'keyPickup', 'vortex', 'sunSource', 'scarab', 'sunGlyph', 'hourglass', 'sandGate',
  'steamVent', 'pipe', 'gear', 'train', 'automaton', 'piston', 'fan', 'antigrav', 'forceField', 'booster', 'ramp']);
const VARIANTS = new Set(['glyph', 'flame', 'crystal', 'ankh', 'eye', 'bell', 'crest', 'brazier', 'gauge', 'node']);
const TILT = 0.86;
const FOV = 36;
const FX: Record<string, string[]> = {
  spark: ['#fff6c8', '#ffd45c', '#ff9a3a'],
  stone: ['#c8b48e', '#a08a68', '#e8d8b0'],
  leaf: ['#4fc04a', '#8ae04c', '#2f9a4a'],
  gold: ['#ffd45c', '#fff0a0', '#ffae2e'],
  free: ['#ffd45c', '#7dff8a', '#ffffff', '#ff8ac0'],
  flame: ['#ff7a2a', '#ffd45c', '#ff3d1f'],
  coin: ['#ffe27a', '#fff6c8', '#ffc23a'],
  water: ['#8fe8ff', '#ffffff', '#4ac0e8'],
  sand: ['#ffe0a0', '#e8b45c', '#fff2c8'],
  steam: ['#ffffff', '#f0e8e0', '#e0d6cc'],
  neon: ['#5ffcff', '#ff6ad8', '#ffffff'],
  warp: ['#c08aff', '#f0e0ff', '#8a5ae0'],
  jam: ['#c08aff', '#ff6ad8', '#ffffff'],
  ember: ['#ff8a2a', '#ffd45c', '#ff3d1f'],
};
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; max: number; s: number; c: THREE.Color; }

/** Particules : petits cubes toon qui retombent et rebondissent sur le plateau. */
class Bits {
  readonly mesh: THREE.InstancedMesh;
  private list: Bit[] = [];
  constructor(private cap = 220) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), cap);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color());
  }
  emit(kind: FxKind, x: number, y: number, n: number): void {
    const pal = FX[kind] ?? FX.spark!;
    for (let i = 0; i < n; i++) {
      if (this.list.length >= this.cap) this.list.shift();
      const a = Math.random() * 6.283;
      const v = 60 + Math.random() * 150;
      const max = 0.45 + Math.random() * 0.5;
      this.list.push({ x, y: 18, z: y, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 110 + Math.random() * 190, t: 0, max, s: 2 + Math.random() * 3, c: new THREE.Color(pal[i % pal.length]) });
    }
  }
  clear(): void {
    this.list = [];
  }
  update(dt: number): void {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    this.list = this.list.filter((b) => (b.t += dt) < b.max);
    this.list.forEach((b, i) => {
      b.vy -= 620 * dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y += b.vy * dt;
      if (b.y < 2) (b.y = 2), (b.vy *= -0.45);
      const s = b.s * (1 - (b.t / b.max) ** 3);
      m.compose(new THREE.Vector3(b.x, b.y, b.z), q.setFromEuler(e.set(b.t * 9, b.t * 7, 0)), new THREE.Vector3(s, s, s));
      this.mesh.setMatrixAt(i, m);
      this.mesh.setColorAt(i, b.c);
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Caméra inclinée : elle cadre toute la salle entre le bandeau et les boutons. */
class TiltCamera {
  readonly cam = new THREE.PerspectiveCamera(FOV, 1, 60, 5200);
  w = 1;
  h = 1;
  dist = 1500;
  private dy = 0;
  resize(w: number, h: number, top = 0, bottom = 0): void {
    this.w = w;
    this.h = h;
    const c = this.cam;
    c.aspect = w / h;
    c.clearViewOffset();
    const v = new THREE.Vector3();
    const px = (x: number, z: number): THREE.Vector3 => {
      v.set(x, 0, z).project(c);
      return new THREE.Vector3((v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h, 0);
    };
    let lo = 400;
    let hi = 9000;
    let mid = 0;
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2;
      this.aim(200, 350, d);
      c.updateProjectionMatrix();
      const a = px(0, 0).y;
      const b = px(0, 676).y;
      const ok = px(4, 640).x >= 0 && b - a <= h - top - bottom;
      mid = (a + b) / 2;
      if (ok) hi = d;
      else lo = d;
    }
    this.dist = hi;
    this.dy = mid - (top + h - bottom) / 2;
    c.setViewOffset(w, h, 0, this.dy, w, h);
  }
  aim(x: number, z: number, d = this.dist, sx = 0, sy = 0): void {
    const c = this.cam;
    c.position.set(x + sx, Math.sin(TILT) * d + sy, z + Math.cos(TILT) * d);
    c.rotation.set(-TILT, 0, 0);
    c.updateMatrixWorld();
  }
}

/** Bande droite, aux bouts carrés, entre deux points du plateau. */
function quad(ax: number, az: number, bx: number, bz: number, w: number): Area {
  const l = Math.hypot(bx - ax, bz - az) || 1;
  const nx = (-(bz - az) / l) * (w / 2);
  const nz = ((bx - ax) / l) * (w / 2);
  return poly([ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz]);
}

function heroShade(r: number): THREE.Mesh {
  const m = contact(r * 1.05);
  m.position.y = -r - 0.4;
  return m;
}

/** Rayon au sol des objets ronds, pour leur ombre de contact. */
function footprint(e: AnyEntity): number {
  if (e instanceof Bumper) return e.r * 1.08;
  if (e instanceof Cage) return 28;
  if (e instanceof Lever || e instanceof Sluice) return 19;
  if (e instanceof Target || e instanceof Jar) return 16;
  return 0;
}

interface View {
  root: THREE.Object3D;
  /** Accrochée à la scène. */
  shown: boolean;
  tick: (dt: number, s: GameSession) => void;
}

export class World3D {
  readonly camera = new TiltCamera();
  readonly particles = new Bits();
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private level = new THREE.Group();
  private lights = new Lights(this.scene);
  private fresh = true;
  private solids: Solids | null = null;
  private title = new Title(TILT);
  /** Salles dont la consigne a déjà défilé. */
  private told = new Set<number>();
  private veil = document.getElementById('veil');
  private veilKey = '';
  /** Finesse d'affichage : baisse d'elle-même si le téléphone ne suit pas. */
  private fine = 2;
  private pace = { last: 0, sum: 0, n: 0, before: 0, locked: false };
  private rt: LevelRuntime | null = null;
  private views = new Map<AnyEntity, View>();
  private rooms: THREE.Group[] = [];
  private flippers: { f: Flipper; m: THREE.Group }[] = [];
  private flames: THREE.Group[] = [];
  private hero: BouletModel | null = null;
  private allies: BouletModel[] = [];
  private cannon = M.makeCannon();
  private shield = bake([[bar(112, 0, 288, 0, 7, 16), '#ffe27a']], true);
  private dots: THREE.InstancedMesh;
  private aimRing: THREE.Mesh;
  private trail: THREE.InstancedMesh;
  private trailPts: { x: number; z: number }[] = [];
  private arrows: { m: THREE.Mesh; u: LevelRuntime['updrafts'][number]; k: number }[] = [];
  private waters: { c: Current; m: THREE.Mesh; flow: THREE.Texture; still: THREE.Texture; dir: string }[] = [];
  private zones: { room: number; root: THREE.Group; tick: (dt: number) => void }[] = [];
  /** Rayons de Râ : cœur blanc et gaine dorée, réutilisés d'une image à l'autre. */
  private rays: THREE.Group[] = [];
  private zc = 0;
  private xc = 200;
  private time = 0;
  private squash = 0;
  private lastSpeed = 0;
  private size = '';

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    if (new URLSearchParams(location.search).has('dev')) (window as unknown as { __gl: unknown }).__gl = this.gl;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = new THREE.Fog('#8fe0e6', 1000, 3000);
    const basic = (color: string, opacity: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#fffbe0' }), 80);
    this.trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), basic('#ffd68a', 0.32), 16);
    this.dots.frustumCulled = this.trail.frustumCulled = false;
    this.aimRing = new THREE.Mesh(new THREE.TorusGeometry(12, 2.4, 8, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff4a2a' }));
    this.scene.add(this.title.root, this.level, this.particles.mesh, this.dots, this.trail, this.aimRing, this.cannon.root, this.shield);
  }

  /** Vrai si tout ce que contient le niveau a déjà son modèle 3D. */
  static supports(rt: LevelRuntime): boolean {
    return rt.entities.every((e) => KINDS.has(e.kind) && (!(e instanceof Target) || VARIANTS.has(e.variant)));
  }

  setTheme(_t: Theme): void {}
  invalidate(): void {
    this.rt = null;
  }
  reset(): void {
    this.rt = null;
  }

  private pal(rt: LevelRuntime, room: number): [Palette, Ambience] {
    const a = rt.sections[rt.rooms[room]!.sectionIndex]?.def.ambience ?? 'dawn';
    return [PALETTES[a], a];
  }

  private style(rt: LevelRuntime, room: number): Style {
    return styleOf(this.pal(rt, room)[1]);
  }

  /** De quoi construire un objet d'une salle. */
  private ctx(s: GameSession, room: number, root: THREE.Group): Ctx {
    const st = this.style(s.runtime, room);
    return {
      s, root, st, tilt: TILT, pal: this.pal(s.runtime, room)[0], time: () => this.time,
      cut: (a, e) => this.cut(a, e),
      emit: (k, x, y, n) => this.particles.emit(k, x, y, n),
      flame: () => {
        const f = M.makeFlame(st.flame);
        this.flames.push(f);
        return f;
      },
    };
  }

  private build(s: GameSession): void {
    const rt = s.runtime;
    this.rt = rt;
    dispose(this.level);
    for (const v of this.views.values()) if (!v.shown) dispose(v.root);
    this.level.clear();
    this.views.clear();
    this.flames = [];
    this.arrows = [];
    for (const w of this.waters) w.flow.dispose(), w.still.dispose();
    this.waters = [];
    this.zones = [];
    this.fresh = true;
    this.solids = solidsOf(rt);
    this.told.clear();
    this.title.clear();
    this.trailPts = [];
    this.particles.clear();
    this.rooms = rt.rooms.map((r) => {
      const [pal, amb] = this.pal(rt, r.index);
      const g = buildRoom(r, rt, pal, amb, this.solids!);
      for (const x of [4, 396]) {
        const f = M.makeFlame(styleOf(amb).flame);
        f.position.set(x, 41, 284);
        g.add(f);
        this.flames.push(f);
      }
      this.level.add(g);
      return g;
    });
    this.flippers = rt.world.flippers.map((f) => {
      const m = M.makeFlipper(f, this.style(rt, rt.flipperRoom.get(f) ?? 0));
      m.position.set(f.px, 0, f.py);
      this.level.add(m);
      return { f, m };
    });
    const chev = new THREE.Shape([[-13, 6], [0, -7], [13, 6], [13, 13], [0, 0], [-13, 13]].map(([x, y]) => new THREE.Vector2(x, y)));
    const cg = new THREE.ShapeGeometry(chev).rotateX(Math.PI / 2);
    for (const u of rt.updrafts)
      if (!u.lane)
        for (let k = 0; k < 3; k++) {
          const m = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, side: THREE.DoubleSide, depthWrite: false }));
          this.level.add(m);
          this.arrows.push({ m, u, k });
        }
    for (const c of rt.currents) this.addWater(rt, c);
    for (const [list, kind] of [[rt.quicksands, 'sand'], [rt.forges, 'forge']] as const)
      for (const q of list) {
        const root = new THREE.Group();
        root.position.set((q.x0 + q.x1) / 2, 0, (q.y0 + q.y1) / 2);
        this.level.add(root);
        this.zones.push({ room: q.room, root, tick: makeZone(q, kind, this.ctx(s, q.room, root)) });
      }
    this.hero = M.makeBoulet(s.ball.r, s.skin, s.knightColor);
    this.hero.root.add(heroShade(s.ball.r));
    this.level.add(this.hero.root);
    this.allies = [];
    this.zc = rt.rooms[s.currentRoom]!.originY + 350;
    // Tout est fabriqué maintenant : aucun à-coup en entrant dans une salle.
    for (const e of rt.entities) this.views.set(e, this.view(e, s));
    this.warm();
  }

  /** Envoie formes et textures à la puce graphique avant le premier coup de flipper. */
  private warm(): void {
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible) hidden.push(o), (o.visible = true);
    });
    const culled: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (o.frustumCulled) culled.push(o), (o.frustumCulled = false);
    });
    const rt = new THREE.WebGLRenderTarget(8, 8);
    this.gl.setRenderTarget(rt);
    this.gl.render(this.scene, this.camera.cam);
    this.gl.setRenderTarget(null);
    rt.dispose();
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
  }

  /** Emprise d'un objet, découpée par le décor fixe et ramenée à son origine. */
  private cut(a: Area, e: AnyEntity): Area {
    return move(minus(a, this.solids!.all), -e.x, -e.y);
  }

  /** Une pièce posée contre un mur ou dans un poteau flotte au-dessus. */
  private coinHeight(e: Coin, rt: LevelRuntime): number {
    const near = (s: { ax: number; ay: number; bx: number; by: number }): boolean => {
      const dx = s.bx - s.ax;
      const dy = s.by - s.ay;
      const t = Math.max(0, Math.min(1, ((e.x - s.ax) * dx + (e.y - s.ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(e.x - s.ax - dx * t, e.y - s.ay - dy * t) < 14;
    };
    return rt.statics.some((q) => q.role !== 'dropGate' && near(q)) || rt.entities.some((q) => q instanceof Sling && near(q.seg)) ? 39 : 16;
  }

  private view(e: AnyEntity, s: GameSession): View {
    const [pal] = this.pal(s.runtime, e.room);
    const st = this.style(s.runtime, e.room);
    const root = new THREE.Group();
    let tick: View['tick'] = () => {};
    const own = gadget(e, this.ctx(s, e.room, root));
    if (own) tick = own;
    else if (e instanceof Bumper) {
      const g = M.makeBumper(e.r, pal, Math.round(e.x) > 200, st);
      root.add(g);
      tick = () => {
        const k = e.flash / 0.18;
        g.scale.set(1 + k * 0.16, 1 - k * 0.22, 1 + k * 0.16);
        glow(g, '#ffb050', k * 0.8);
      };
    } else if (e instanceof Sling) {
      const a = move(minus(strokes([[e.seg.ax, e.seg.ay, e.seg.bx, e.seg.by]], 9), this.solids!.rails), -e.x, -e.y);
      const g = bake([solid(a, 21, st.sling), solid(grow(a, -2.4), 0.8, st.slingTop, { y: 21, bevel: 0, ink: 0 })], true);
      const inx = e.x < 200 ? 1 : -1;
      root.add(g);
      tick = () => {
        g.position.x = (e.flash / 0.15) * 7 * inx;
        glow(g, '#ffd060', (e.flash / 0.15) * 0.9);
      };
    } else if (e instanceof Cage) {
      const c = M.makeCage(st);
      root.add(c.base, c.bars);
      const b = e.life ? null : M.makeBoulet(12, characterFor(s.def.id, e.bouletId).look);
      const h = e.life ? M.makeHeart() : b!.root;
      h.position.y = 18;
      root.add(h);
      tick = () => {
        const k = e.flash / 0.2;
        c.bars.rotation.z = Math.sin(this.time * 60) * 0.12 * k;
        glow(c.bars, '#ffffff', k * 0.6);
        c.bars.scale.y = 0.8 + 0.2 * (e.hp / e.maxHp);
        h.position.y = 18 + Math.abs(Math.sin(this.time * 5 + e.x)) * 5;
        if (b) this.look(b, s.ball.x - e.x, s.ball.y - e.y);
        else h.rotation.y = this.time * 2;
      };
    } else if (e instanceof Coin) {
      const g = M.makeCoin();
      const h = this.coinHeight(e, s.runtime);
      root.add(g);
      tick = () => {
        g.rotation.y = this.time * 3 + e.x * 0.03;
        g.position.y = h + Math.sin(this.time * 3 + e.x * 0.05) * 2;
      };
    } else if (e instanceof Jar) {
      root.add(M.makeJar(st));
      tick = () => void (root.rotation.z = Math.sin(this.time * 9) * Math.max(0, Math.sin(this.time * 1.1)) * 0.06);
    } else if (e instanceof CrackedWall) {
      const q = e.seg;
      const crack = st.era === 'future' ? ['#8f9df0', '#6a76d0'] as const : st.era === 'medieval' ? ['#b4bccc', '#8d96aa'] as const : ['#d8a070', '#b87a4e'] as const;
      const n = Math.max(2, Math.round(Math.hypot(q.bx - q.ax, q.by - q.ay) / 24));
      const p: Part[] = [];
      for (let i = 0; i < n; i++) {
        const at = (k: number): [number, number] => [q.ax + (q.bx - q.ax) * k, q.ay + (q.by - q.ay) * k];
        p.push(solid(this.cut(quad(...at(i / n), ...at((i + 1) / n), 14), e), 19 + (i % 2) * 3, i % 2 ? crack[0] : crack[1], { bevel: 1.8 }));
        const [wx, wz] = at((i + 0.5) / n);
        const [x, z] = [wx - e.x, wz - e.y];
        p.push([box(2, 1.6, 10, x, 19 + (i % 2) * 3, z, 0.7), '#4a2410', 0]);
      }
      const g = bake(p, true);
      root.add(g);
      tick = () => {
        g.position.x = Math.sin(this.time * 70) * e.flash * 12;
        g.scale.y = 0.65 + 0.35 * (e.hp / e.maxHp);
        glow(g, '#fff', e.flash * 2.5);
      };
    } else if (e instanceof Door || e instanceof ExitGate) {
      const q = e.seg;
      const g = bake([
        solid(this.cut(quad(q.ax, q.ay, q.bx, q.by, 10), e), 22, st.door),
        solid(this.cut(quad(q.ax, q.ay, q.bx, q.by, 13), e), 5, st.metal, { y: 8, ink: 1 }),
        [ball(6.5, 0, 23, 1), st.metal, 1.1],
      ]);
      root.add(g);
      tick = () => {
        g.position.y = -38 * e.open;
        g.visible = e.open < 1;
      };
    } else if (e instanceof SectionPassage) {
      if (e.side !== 'center') {
        // La trappe monte du sol et recouvre le couloir d'arrivée.
        const X = (x: number): number => (e.side === 'left' ? x : 400 - x);
        const oy = e.originY;
        const lip = strokes([[X(20), 500 + oy, X(60), 543.5 + oy]], 8);
        const g = bake([
          solid(this.cut(minus(poly([X(20), 500 + oy, X(60), 543.5 + oy, X(60), 700 + oy, X(20), 700 + oy]), lip), e), 21, pal.wallLight),
          solid(this.cut(lip, e), 23, st.rail),
        ]);
        root.add(g);
        tick = () => {
          g.position.y = -32 * (1 - e.shut) ** 3;
          g.visible = e.shut > 0;
        };
      }
    } else if (e instanceof Sluice) {
      const v = M.makeSluice(pal);
      const sign = M.makeFlowSign(pal);
      sign.root.position.set(0, 44, -6);
      root.add(v.root, sign.root);
      const linked = s.runtime.currents.find((c) => c.sluice === e.id);
      tick = () => {
        const k = e.flash / 0.3;
        v.wheel.rotation.y = -e.turn * 2;
        v.wheel.scale.setScalar(1 + k * 0.12);
        glow(v.wheel, '#9fe8ff', k * 0.8);
        const dir = linked ? s.runtime.currentDir(linked) : 'off';
        sign.arrow.visible = dir !== 'off';
        sign.cross.visible = dir === 'off';
        sign.arrow.rotation.z = { up: Math.PI / 2, down: -Math.PI / 2, left: Math.PI, right: 0, off: 0 }[dir];
        sign.root.position.y = 44 + Math.sin(this.time * 3 + e.x) * 2;
      };
    } else if (e instanceof Block) {
      const poly = e.poly && e.poly.map((v, i) => v - (i % 2 ? e.y : e.x));
      const g = M.makeBlock(poly, e.geom.w, st);
      root.add(g);
      tick = () => {
        // Enfoncé, il descend sous le plateau.
        g.position.y = -27 * (1 - e.up);
        g.visible = e.up > 0.02;
      };
    } else if (e instanceof Hazard) {
      const g = M.makeHazard(move(minus(strokes(e.segs, 8), this.solids!.rails), -e.x, -e.y), e.segs, e.x, e.y);
      root.add(g);
      tick = () => glow(g, '#ff5a10', 0.45 + Math.sin(this.time * 5 + e.x * 0.1) * 0.12 + e.burn * 1.2);
    } else if (e instanceof Diverter) {
      const g = M.makeDiverter(e.len, pal);
      root.add(g);
      tick = () => void (g.rotation.y = -e.angle);
    } else if (e instanceof Lever) {
      const l = M.makeLever(pal);
      root.add(l.root);
      tick = () => {
        const k = e.flash / 0.3;
        l.arm.rotation.z = -e.tilt * 0.7;
        glow(l.arm, '#fff0b0', k * 0.9);
      };
    } else if (e instanceof Portal) {
      const o = M.makePortal(pal, st);
      root.add(o.root);
      tick = () => {
        o.swirl.rotation.z = -this.time * 3;
        (o.swirl.material as THREE.MeshBasicMaterial).color.set(e.active ? '#ffffff' : '#4a3a4a');
        o.root.scale.setScalar(0.86 * (e.active ? 1 + Math.sin(this.time * 5) * 0.03 : 0.96));
      };
    }
    const r = footprint(e);
    if (r) root.add(contact(r));
    this.level.add(root);
    return { root, tick, shown: true };
  }

  /** Canal d'eau d'un courant : plan animé dans un bassin de pierre. */
  private addWater(rt: LevelRuntime, c: Current): void {
    const [pal] = this.pal(rt, c.room);
    const flow = M.waterTexture(pal, true);
    const still = M.waterTexture(pal, false);
    const w = c.x1 - c.x0;
    const d = c.y1 - c.y0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate((c.x0 + c.x1) / 2, 1.2, (c.y0 + c.y1) / 2), toon({ map: flow, vertexColors: false, transparent: true, opacity: 0.9 }));
    m.receiveShadow = true;
    const bed = rect(c.x0, c.y0, c.x1, c.y1);
    const rim = bake([solid(minus(grow(bed, 4), bed, this.solids!.all), 4, pal.wallLight, { ink: 0.9 })]);
    this.level.add(m, rim);
    this.waters.push({ c, m, flow, still, dir: '' });
  }

  /** Les chevrons de l'eau suivent le sens du courant, qui change avec la vanne. */
  private updateWaters(dt: number, rt: LevelRuntime): void {
    const T = 88;
    for (const w of this.waters) {
      const dir = rt.currentDir(w.c);
      const mat = w.m.material as THREE.MeshToonMaterial;
      if (dir !== w.dir) {
        w.dir = dir;
        mat.map = dir === 'off' ? w.still : w.flow;
        mat.needsUpdate = true;
        // UV : u le long du courant, v en travers.
        const uv = w.m.geometry.attributes.uv as THREE.BufferAttribute;
        const pos = w.m.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) {
          const x = pos.getX(i) / T;
          const z = pos.getZ(i) / T;
          const [u, v] = dir === 'left' ? [-x, z] : dir === 'up' ? [-z, x] : dir === 'down' ? [z, x] : [x, z];
          uv.setXY(i, u, v);
        }
        uv.needsUpdate = true;
      }
      if (dir !== 'off') w.flow.offset.x -= dt * (w.c.strength / 1600) * 1.6;
    }
  }

  private updateRays(s: GameSession): void {
    let n = 0;
    for (const { pts } of s.beams)
      for (let k = 2; k < pts.length; k += 2) {
        const [ax, az, bx, bz] = [pts[k - 2]!, pts[k - 1]!, pts[k]!, pts[k + 1]!];
        let g = this.rays[n];
        if (!g) {
          g = new THREE.Group();
          const geo = new THREE.BoxGeometry(1, 1, 1);
          g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fffbe0' })), new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffb52a', transparent: true, opacity: 0.45, depthWrite: false })));
          this.scene.add(g);
          this.rays.push(g);
        }
        const w = 1 + Math.sin(this.time * 12) * 0.15;
        g.visible = true;
        g.position.set((ax + bx) / 2, 25, (az + bz) / 2);
        g.rotation.y = -Math.atan2(bz - az, bx - ax);
        const l = Math.hypot(bx - ax, bz - az);
        g.children[0]!.scale.set(l, 3.4, 3.4 * w);
        g.children[1]!.scale.set(l, 9, 12 * w);
        n++;
      }
    for (; n < this.rays.length; n++) this.rays[n]!.visible = false;
  }

  private look(b: BouletModel, dx: number, dy: number): void {
    const l = Math.hypot(dx, dy) || 1;
    b.face.rotation.set(M.FACE_TILT + (dy / l) * 0.3, (dx / l) * 0.42, 0, 'XYZ');
    b.pupils.position.set((dx / l) * 1.1, (-dy / l) * 1, 0);
    b.lids.visible = (this.time + b.root.id * 0.7) % 3.4 < 0.11;
  }

  private moveBoulet(m: BouletModel, b: { x: number; y: number; vx: number; vy: number; r: number }, dt: number, frozen: boolean, lift = 0): void {
    m.root.position.set(b.x, b.r + 1 + lift, b.y);
    const v = Math.hypot(b.vx, b.vy);
    if (!frozen && v > 5) {
      // Il roule sans glisser : axe perpendiculaire à la vitesse.
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(b.vy / v, 0, -b.vx / v), Math.min(0.9, (v * dt) / b.r));
      m.fur.quaternion.premultiply(q);
    }
    this.look(m, b.vx, b.vy + 40);
  }

  update(dt: number, s: GameSession): void {
    this.time += dt;
    if (this.rt !== s.runtime) this.build(s);
    const rt = s.runtime;
    this.particles.update(dt);
    const cur = s.currentRoom;
    this.rooms.forEach((g, i) => (g.visible = Math.abs(i - cur) < 2));

    // Entités.
    const live = new Set<AnyEntity>();
    for (const e of rt.entities) {
      if (!e.alive || e.room < cur - 1 || e.room > cur + 1) continue;
      live.add(e);
      let v = this.views.get(e);
      if (!v) this.views.set(e, (v = this.view(e, s)));
      v.root.position.set(e.x, 0, e.y);
      v.tick(dt, s);
    }
    for (const [e, v] of this.views) {
      const on = live.has(e);
      if (on !== v.shown) v.root.removeFromParent(), on && this.level.add(v.root), (v.shown = on);
      // Pièces éphémères ramassées : leur vue ne resservira pas.
      if (!on && !e.alive && e instanceof BonusCoin) this.views.delete(e);
    }
    for (const { f, m } of this.flippers) {
      m.rotation.y = -f.angle;
      // Sort de mage : givre bleu ou confusion violette.
      const bad = s.curse?.spell;
      if (bad) glow(m, bad === 'frost' ? '#3ab0ff' : '#c030ff', 0.7 + Math.sin(this.time * 10) * 0.2);
      else glow(m, '#fff0a0', f.pressed ? 0.3 : 0);
    }
    this.flames.forEach((f, i) => {
      const t = this.time * 11 + i * 2;
      f.children.forEach((c, k) => {
        c.scale.set(1 + Math.sin(t + k) * 0.1, 1 + Math.sin(t * 1.3 + k * 2) * 0.18, 1);
        c.rotation.z = Math.sin(t * 0.6 + k) * 0.12;
      });
    });
    this.updateWaters(dt, rt);
    for (const z of this.zones) {
      z.root.visible = Math.abs(z.room - cur) < 2;
      if (z.root.visible) z.tick(dt);
    }
    this.updateRays(s);
    for (const a of this.arrows) {
      const on = rt.updraftActive(a.u) && Math.abs(a.u.room - cur) < 2;
      const k = (this.time * 0.7 + a.k / 3) % 1;
      a.m.visible = on;
      a.m.position.set(a.u.zone.cx, 6, a.u.zone.y1 - 20 - k * 190);
      (a.m.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.95;
    }

    // Boulet.
    const b = s.ball;
    const h = this.hero!;
    const sp = Math.hypot(b.vx, b.vy);
    if (this.lastSpeed - sp > 420) this.squash = 0.2;
    this.lastSpeed = sp;
    this.squash = Math.max(0, this.squash - dt);
    // Sur une rampe ou dans un tube, il passe au-dessus du plateau.
    const lift = s.riding ? s.riding.ramp.height(s.riding.d, s.riding.route) * LIFT + 5 : s.piping && !(s.piping.from instanceof WallPipe) ? tubeHeight(s.piping.d, s.piping.len) + 5 : 0;
    this.moveBoulet(h, b, dt, b.frozen && !s.riding && !s.piping, lift);
    const q = Math.sin((this.squash / 0.2) * Math.PI) * 0.22;
    h.root.scale.set(1.12 + q, 1.12 - q, 1.12 + q);
    if (s.cannon && s.cannon.fired < 0) this.look(h, Math.cos(s.cannon.aim), Math.sin(s.cannon.aim));
    const fire = s.status === 'playing' ? Math.max(fireLevel(s.run.multiplier), s.heat > 0 ? 1 : 0) : 0;
    glow(h.fur, fire === 2 ? '#3a8aff' : '#ff6a10', fire ? 0.5 + Math.sin(this.time * 14) * 0.15 : 0);
    if (fire && !b.frozen && Math.random() < 0.5) this.particles.emit('ember', b.x, b.y, 1);
    while (this.allies.length < s.allies.length) {
      const m = M.makeBoulet(b.r, characterFor(s.def.id, s.allies[this.allies.length]!.bouletId).look);
      this.level.add(m.root);
      this.allies.push(m);
    }
    this.allies.forEach((m, i) => {
      const al = s.allies[i];
      m.root.visible = !!al && !(al.t < 3 && Math.sin(this.time * 18) < -0.2);
      if (al) this.moveBoulet(m, al.ball, dt, false);
    });

    // Traînée.
    if (b.frozen && !s.riding && !s.piping) this.trailPts = [];
    else this.trailPts.push({ x: b.x, z: b.y });
    if (this.trailPts.length > 14) this.trailPts.shift();
    const mt = new THREE.Matrix4();
    this.trailPts.forEach((p, i) => {
      const r = b.r * 0.85 * (i / this.trailPts.length);
      this.trail.setMatrixAt(i, mt.makeScale(r, r * 0.6, r).setPosition(p.x, b.r * 0.8 + lift, p.z));
    });
    this.trail.count = sp > 350 ? this.trailPts.length : 0;
    this.trail.instanceMatrix.needsUpdate = true;
    (this.trail.material as THREE.MeshBasicMaterial).color.set(fire === 2 ? '#7cc4ff' : fire ? '#ff8a30' : '#ffe0a0');

    this.updateCannon(s);
    const oy = rt.rooms[cur]!.originY;
    this.tell(dt, s, oy);
    this.shield.visible = s.shieldTime > 0 || s.shieldCharge > 0;
    this.shield.position.z = oy + SHIELD_Y + 10;
    glow(this.shield, '#ffb020', 0.5 + Math.sin(this.time * 8) * 0.3);

    // Caméra : elle suit la salle, et penche un peu avec le boulet.
    this.zc += (oy + 350 - this.zc) * Math.min(1, dt * 5.5);
    this.xc += (200 + (b.x - 200) * 0.05 - this.xc) * Math.min(1, dt * 4);
    const k = s.shake * 0.7;
    this.camera.aim(this.xc, this.zc, this.camera.dist, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
    const O = outdoor(this.pal(rt, cur)[1]);
    const fog = this.scene.fog as THREE.Fog;
    const m = this.fresh ? 1 : Math.min(1, dt * 1.8);
    this.fresh = false;
    this.lights.update(moodOf(this.pal(rt, cur)[1]), m, this.zc, oy, this.time, this.style(rt, cur).glow);
    fog.color.lerp(new THREE.Color(O.sky), m);
    fog.near = this.camera.dist + 120;
    fog.far = this.camera.dist + 1500;
    this.scene.background = fog.color;
  }

  /** Consigne de la salle : elle attend la fin des bandeaux et l'arrivée de la caméra. */
  private tell(dt: number, s: GameSession, oy: number): void {
    const cur = s.currentRoom;
    if (!this.told.has(cur)) {
      if (this.title.busy) this.title.clear();
      if (!s.banners.length && s.status === 'playing' && Math.abs(oy + 350 - this.zc) < 40) {
        this.told.add(cur);
        const h = this.rt!.hints.find((q) => q.room === cur);
        if (h) this.title.show(h.text);
      }
    }
    this.title.update(dt, this.xc, this.zc + 118);
  }

  /** Mesure la cadence réelle et ajuste la finesse, sans jamais osciller. */
  private adapt(): void {
    const p = this.pace;
    const now = performance.now();
    const d = now - p.last;
    p.last = now;
    if (p.locked || d > 120) return;
    p.sum += d;
    if (++p.n < 90) return;
    const avg = p.sum / p.n;
    p.sum = p.n = 0;
    if (p.before && avg > p.before * 0.94) {
      // Aucun gain : la limite est ailleurs (économie d'énergie…), on rend la finesse.
      this.fine = Math.min(2, this.fine / 0.85);
      p.locked = true;
    } else if (avg > 18.5 && this.fine > 1.3) {
      p.before = avg;
      this.fine *= 0.85;
    } else p.before = 0;
  }

  private updateCannon(s: GameSession): void {
    const c = s.cannon;
    const { root, barrel } = this.cannon;
    root.visible = !!c;
    this.dots.count = 0;
    this.aimRing.visible = false;
    if (!c) return;
    const since = c.fired < 0 ? -1 : c.t - c.fired;
    const drop = since < 0 ? (1 - Math.min(1, c.t / CANNON_INTRO)) ** 3 * 60 : since > 0.6 ? Math.min(1, (since - 0.6) / 0.6) ** 2 * 60 : 0;
    root.position.set(c.x, -drop, c.y);
    barrel.rotation.y = -c.aim;
    const rec = since >= 0 && since < 0.25 ? Math.sin((since / 0.25) * Math.PI) * 9 : 0;
    barrel.position.set(-Math.cos(c.aim) * rec, 0, -Math.sin(c.aim) * rec);
    if (c.fired >= 0 || c.t < CANNON_INTRO * 0.6) return;
    const { pts, hit } = s.aimPreview();
    const m = new THREE.Matrix4();
    let n = 0;
    pts.forEach((p, i) => {
      if (i < 2 || n >= 80) return;
      const r = 2.4 + (1 - i / pts.length) * 2;
      this.dots.setMatrixAt(n++, m.makeScale(r, r, r).setPosition(p.x, 13, p.y));
    });
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;
    const end = pts[pts.length - 1];
    if (hit && end) {
      this.aimRing.visible = true;
      this.aimRing.position.set(end.x, 14, end.y);
      this.aimRing.scale.setScalar(1.1 + Math.sin(this.time * 8) * 0.15);
    }
  }

  private project(x: number, y: number, h = 20): { x: number; y: number } {
    const v = new THREE.Vector3(x, h, y).project(this.camera.cam);
    return { x: (v.x * 0.5 + 0.5) * this.camera.w, y: (0.5 - v.y * 0.5) * this.camera.h };
  }

  /** Dessine la scène 3D, puis les textes de jeu sur le canvas du HUD. */
  draw(ctx: CanvasRenderingContext2D, dpr: number, s: GameSession): void {
    const { w, h } = this.camera;
    this.adapt();
    const pr = Math.min(dpr, this.fine);
    const key = `${w}x${h}@${pr}`;
    if (key !== this.size) {
      this.size = key;
      this.gl.setPixelRatio(pr);
      this.gl.setSize(w, h, false);
    }
    this.gl.render(this.scene, this.camera.cam);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Voile coloré sur les bords : la teinte de l'heure du jour, posée en CSS.
    const hz = this.lights.haze;
    const veil = [hz.r, hz.g, hz.b].map((v) => Math.round(v / 4) * 4).join(',');
    if (this.veil && veil !== this.veilKey) {
      this.veilKey = veil;
      this.veil.style.background = `radial-gradient(circle at 50% 52%, rgba(${veil},0) 44%, rgba(${veil},0.42) 100%)`;
    }
    // Points de vie : barre au-dessus des ennemis, grande barre à crans pour le boss.
    const bar = (x: number, y: number, up: number, W: number, H: number, k: number, col: string, notches: number[] = []): { x: number; y: number } => {
      const p = this.project(x, y, up);
      p.x = Math.max(W / 2 + 8, Math.min(w - W / 2 - 8, p.x));
      ctx.fillStyle = '#2a1006';
      ctx.beginPath();
      ctx.roundRect(p.x - W / 2 - 2.5, p.y - H / 2 - 2.5, W + 5, H + 5, H / 2 + 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(p.x - W / 2, p.y - H / 2, Math.max(H, W * k), H, H / 2);
      if (k > 0) ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      if (k > 0) ctx.fillRect(p.x - W / 2 + H / 2, p.y - H / 2 + 1, Math.max(0, W * k - H), H * 0.3);
      ctx.fillStyle = '#2a1006';
      for (const n of notches) ctx.fillRect(p.x - W / 2 + W * n - 1, p.y - H / 2, 2.5, H);
      return p;
    };
    for (const [e, v] of this.views) {
      if (!v.shown || e.room !== s.currentRoom) continue;
      if (e instanceof Enemy) bar(e.x, e.y, 78, 34, 5, e.hp / e.maxHp, e.hp / e.maxHp > 0.4 ? '#6ee05a' : '#ff6a3a');
      if (!(e instanceof BossEntity)) continue;
      const at = bar(e.x, e.y - 30, 120, 118, 9, e.hp / e.def.hp, '#ff4a3a', [1 / 3, 2 / 3]);
      if (!(e instanceof DragonBoss) || s.isHot()) continue;
      ctx.font = `11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#2a1006';
      ctx.strokeText('SEUL LE FEU L’ENTAME', at.x, at.y - 17);
      ctx.fillStyle = '#ffb070';
      ctx.fillText('SEUL LE FEU L’ENTAME', at.x, at.y - 17);
    }
    const arc = (x: number, y: number, r: number, k: number, col: string): void => {
      const p = this.project(x, y, 30);
      for (const [lw, c, f] of [[8, 'rgba(40,16,6,0.75)', 1], [4.5, col, k]] as const) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
        ctx.stroke();
      }
    };
    for (const z of s.runtime.puzzles.values()) {
      if (z.remaining === null) continue;
      const k = Math.max(0, z.remaining / z.window);
      for (const e of s.runtime.entities) if (e instanceof Target && z.owns(e.id)) arc(e.x, e.y, 27, k, k < 0.33 ? '#ff5a5a' : '#ffd45c');
    }
    for (const al of s.allies) arc(al.ball.x, al.ball.y, 17, Math.max(0, al.t / ALLY_TIME), '#7dff8a');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of s.popups) {
      const k = p.t / 1.1;
      const at = this.project(p.x, p.y, 34 + k * 60);
      ctx.globalAlpha = Math.max(0, 1 - k * k * k);
      ctx.font = `${19 + (k < 0.15 ? (0.15 - k) * 90 : 0)}px ${FONT}`;
      const half = Math.min(w / 2 - 6, ctx.measureText(p.text).width / 2 + 4);
      const x = Math.max(half + 4, Math.min(w - half - 4, at.x));
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#2a1006';
      ctx.strokeText(p.text, x, at.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, at.y);
    }
    ctx.globalAlpha = 1;
  }
}
