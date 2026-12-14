/**
 * Construit un niveau jouable à partir de sa définition : empile les
 * sous-zones, crée les colliders et les entités en coordonnées monde, et
 * tient l'état des énigmes, des sections et des courants ascendants.
 */
import { makeFlipper, PhysicsWorld, segment } from '../core/physics';
import { TABLE_TUNING } from './difficulty';
import type { TableTuning } from './difficulty';
import type { Flipper } from '../core/physics';
import { buildShell, PASSAGE_CENTER_SEAL, PASSAGE_SIDE_SEAL, ROOM_H, ROOM_W } from '../data/geometry';
import { coinPositions, GEAR_COINS, JAR_COINS } from '../data/coins';
import type { RoomShell, ShellRole, Zone } from '../data/geometry';
import type { ElementDef, FlowDir, HintIcon, LevelDef, RoomDef, SectionDef, Side } from '../data/types';
import { RedCoin, routeOf,
  Coin,
  Jar,
  BossEntity,
  Bumper,
  Cage,
  CrackedWall,
  Diverter,
  Door,
  ExitGate,
  SectionPassage,
  Lever,
  Mirror,
  Hourglass,
  SandGate,
  Scarab,
  SunGlyph,
  SunSource,
  Vortex,
  Jammer,
  Portal,
  ShieldBearer,
  Sling,
  Sluice,
  Target,
  Totem,
  Guard,
  Swordsman,
  Crossbowman,
  DragonBoss,
  GateButton,
  SideGate,
  KeyPickup,
  Roamer,
  SteamVent,
  PipeMouth,
  WallPipe,
  Mage,
  WALL_PIPE_X,
  CEILING_PIPE_Y,
  Automaton,
  Gear,
  Train,
  Ramp,
  Piston,
  Fan,
  AntiGrav,
  ForceField,
  Block,
  Booster,
  ColossusBoss,
  WardenBoss,
  Hazard,
} from './entities';
import type { AnyEntity } from './entities';
import { PuzzleState } from './puzzles';

export const BOSS_DEFEATED = 'boss-defeated';

/**
 * Vitesse d'entrée exigée par une rampe : de plus en plus haute au fil des
 * ères (il faut frapper franc). Un rail en demande moins.
 */
export function rampMinSpeed(levelId: string, rail: boolean): number {
  const era = ['aztec', 'egypt', 'medieval', 'steam', 'future'].indexOf(levelId.split('-')[0]!);
  const base = 560 + Math.max(0, era) * 45;
  return rail ? base - 160 : base;
}

export interface RuntimeRoom {
  index: number;
  def: RoomDef;
  sectionIndex: number;
  /** Ordonnée monde du haut de la salle. */
  originY: number;
  shell: RoomShell;
  entry: Side | undefined;
  /** Salle la plus basse de sa section : la bille y est perdue en passant sous les flippers. */
  isBase: boolean;
  /** Arrivée depuis la section du dessous (salle de base des sections suivantes). */
  passage: SectionPassage | null;
}

export interface RuntimeSection {
  index: number;
  def: SectionDef;
  baseRoom: number;
  topRoom: number;
}

export interface StaticSeg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  role: ShellRole | 'element';
  room: number;
}

export interface Updraft {
  zone: Zone;
  room: number;
  gate: ExitGate | null;
  /** Couloir d'entrée (côté) ; null pour l'aspiration d'une sortie au plafond. */
  lane: Side | null;
  /** Courant d'arrivée d'un passage entre sections : il s'arrête une fois le passage refermé. */
  passage?: SectionPassage;
}

export interface Current {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  dir: FlowDir;
  altDir: FlowDir | 'off';
  sluice: string | undefined;
  strength: number;
  room: number;
}

/** Sables mouvants (monde). */
export interface Quicksand {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  room: number;
}

export interface Hint {
  x: number;
  y: number;
  text: string;
  icon: HintIcon;
  room: number;
}

export const roomOriginY = (index: number): number => -index * ROOM_H;

export function roomIndexAt(y: number, count: number): number {
  const k = Math.floor((ROOM_H - y) / ROOM_H);
  return Math.max(0, Math.min(count - 1, k));
}

export interface RuntimeOptions {
  /** Sections déjà franchies (reprise au checkpoint) : énigmes résolues, portes ouvertes. */
  startSection?: number;
  /** Boulets déjà libérés : leurs cages ne sont pas recréées. */
  freed?: ReadonlySet<string>;
  /** Pièces et jarres déjà ramassées pendant la partie : elles ne reviennent pas. */
  taken?: ReadonlySet<string>;
  /** Boulets déjà sauvés (parties précédentes) : leur cage renferme une vie bonus. */
  lives?: ReadonlySet<string>;
}

export class LevelRuntime {
  readonly world = new PhysicsWorld();
  readonly rooms: RuntimeRoom[] = [];
  readonly sections: RuntimeSection[] = [];
  readonly puzzles = new Map<string, PuzzleState>();
  readonly entities: AnyEntity[] = [];
  readonly statics: StaticSeg[] = [];
  readonly updrafts: Updraft[] = [];
  readonly flipperRoom = new Map<Flipper, number>();
  readonly currents: Current[] = [];
  /** État des vannes : `true` = basculée. */
  readonly sluices = new Map<string, boolean>();
  /** État des leviers à plume (false = position de départ des aiguillages). */
  readonly levers = new Map<string, boolean>();
  readonly hints: Hint[] = [];
  readonly quicksands: Quicksand[] = [];
  /** Forges : zones qui chauffent le boulet. */
  readonly forges: Quicksand[] = [];
  /** Sabliers : temps de sable restant et durée totale, par id. */
  readonly hourglasses = new Map<string, { left: number; time: number }>();
  /** Tous les boulets du niveau (cages + boss). */
  readonly bouletIds: string[] = [];
  /** Boutons secrets du niveau (cibles « secret »). */
  readonly secretIds: string[] = [];
  private readonly taken: ReadonlySet<string>;
  private readonly lives: ReadonlySet<string>;

  /** Réglages de la table (flippers, pesanteur), les mêmes pour tout le jeu. */
  readonly tuning: TableTuning;

  constructor(
    readonly def: LevelDef,
    opts: RuntimeOptions = {},
  ) {
    const freed = opts.freed ?? new Set<string>();
    this.tuning = TABLE_TUNING;
    this.world.gravity = this.tuning.gravity;
    this.taken = opts.taken ?? new Set<string>();
    this.lives = opts.lives ?? new Set<string>();
    const flat: { room: RoomDef; section: number }[] = [];
    def.sections.forEach((s, si) => s.rooms.forEach((room) => flat.push({ room, section: si })));

    def.sections.forEach((s, si) => {
      const base = flat.findIndex((f) => f.section === si);
      this.sections.push({ index: si, def: s, baseRoom: base, topRoom: base + s.rooms.length - 1 });
      for (const p of s.puzzles ?? []) this.puzzles.set(p.id, new PuzzleState(p));
    });
    this.puzzles.set(BOSS_DEFEATED, new PuzzleState({ id: BOSS_DEFEATED, kind: 'all', targets: [BOSS_DEFEATED] }));

    const start = opts.startSection ?? 0;
    for (const s of this.sections) {
      if (s.index < start) for (const p of s.def.puzzles ?? []) this.puzzles.get(p.id)?.forceSolve();
    }

    flat.forEach((f, i) => {
      const below = flat[i - 1];
      const above = flat[i + 1];
      const from = below?.room.exit?.side;
      const sameBelow = !!below && below.section === f.section;
      // Dans une section, on monte par un couloir latéral ; d'une section à
      // la suivante, par un passage qui se referme derrière le boulet.
      const entry = sameBelow && from !== 'center' ? from : undefined;
      const passage = !sameBelow ? from : undefined;
      const sameAbove = !!above && above.section === f.section;
      const exit = f.room.exit;
      const shell = buildShell({
        entry,
        passage,
        exit: exit?.side,
        dropHole: sameAbove,
        exitGated: !!exit && (!!exit.requires || !sameAbove),
      });
      const room: RuntimeRoom = {
        index: i,
        def: f.room,
        sectionIndex: f.section,
        originY: roomOriginY(i),
        shell,
        entry,
        isBase: !below || below.section !== f.section,
        passage: null,
      };
      this.rooms.push(room);
      this.buildRoom(room, freed, f.section <= start);
    });
    // La porte du plafond de la salle du dessous est scellée avec le passage.
    for (const r of this.rooms) {
      if (!r.passage) continue;
      const gate = this.entities.find((e): e is ExitGate => e instanceof ExitGate && e.room === r.index - 1) ?? null;
      r.passage.gate = gate;
      if (gate && r.passage.sealed) gate.sealed = true;
    }

    for (const e of this.entities) for (const c of e.colliders) this.world.colliders.push(c);
  }

  private addStatic(room: number, ax: number, ay: number, bx: number, by: number, role: StaticSeg['role'], oneWayUp = false): void {
    this.statics.push({ ax, ay, bx, by, role, room });
    this.world.colliders.push(
      segment(ax, ay, bx, by, {
        thickness: role === 'element' ? 4 : 3,
        // Trou central : franchissable en tombant, solide par en dessous.
        oneWayNormal: oneWayUp ? { x: 0, y: 1 } : null,
      }),
    );
  }

  /** Les tuyaux muraux ouverts vont par paires aller-retour : la sortie mène aussi à l'entrée. */
  private pairWallPipes(room: number): void {
    const pipes = this.entities.filter((e): e is WallPipe => e instanceof WallPipe && e.room === room);
    for (const p of pipes) {
      if (!p.to) continue;
      const back = pipes.find((o) => o.id === p.to);
      if (back && back.mode === 'open' && !back.to) {
        back.to = p.id;
        back.sensor.active = true;
      }
    }
  }

  private buildRoom(room: RuntimeRoom, freed: ReadonlySet<string>, passed: boolean): void {
    const oy = room.originY;
    const i = room.index;
    let gate: ExitGate | null = null;
    const p = room.shell.passage;
    if (p) {
      const door = room.shell.segments.find((s) => s.role === 'door');
      const sealY = p.side === 'center' ? PASSAGE_CENTER_SEAL : PASSAGE_SIDE_SEAL;
      // Une reprise au checkpoint de cette section : le passage est déjà franchi.
      room.passage = new SectionPassage(i, p.side, oy, sealY, door ? [door.ax, door.ay + oy, door.bx, door.by + oy] : null, passed);
      this.entities.push(room.passage);
      this.updrafts.push({ zone: { ...p.updraft, y0: p.updraft.y0 + oy, y1: p.updraft.y1 + oy }, room: i, gate: null, lane: null, passage: room.passage });
    }
    for (const s of room.shell.segments) {
      if (s.role === 'door') continue;
      if (s.role === 'sling') this.entities.push(new Sling(i, s.ax, s.ay + oy, s.bx, s.by + oy));
      else if (s.role === 'exitGate') {
        gate = new ExitGate(i, s.ax, s.ay + oy, s.bx, s.by + oy, room.def.exit?.requires, !!room.def.exit?.startOpen);
        this.entities.push(gate);
      } else this.addStatic(i, s.ax, s.ay + oy, s.bx, s.by + oy, s.role, s.role === 'dropGate');
    }
    for (const f of room.shell.flippers) {
      const fl = makeFlipper(f.side, f.x, f.y + oy, null, { length: this.tuning.flipperLength, rest: this.tuning.flipperRest });
      this.world.flippers.push(fl);
      this.flipperRoom.set(fl, i);
    }
    const toWorld = (z: Zone): Zone => ({ ...z, y0: z.y0 + oy, y1: z.y1 + oy });
    if (room.shell.exitUpdraft) this.updrafts.push({ zone: toWorld(room.shell.exitUpdraft), room: i, gate, lane: null });
    if (room.shell.laneUpdraft) this.updrafts.push({ zone: toWorld(room.shell.laneUpdraft), room: i, gate: null, lane: room.entry ?? null });
    for (const el of room.def.elements) {
      const n = this.entities.length;
      this.buildElement(room, el, freed);
      const m = el.move;
      if (m && (m.dx || m.dy))
        for (let k = n; k < this.entities.length; k++)
          this.entities[k]!.mover = { dx: m.dx ?? 0, dy: m.dy ?? 0, period: Math.max(0.3, m.period ?? 4), phase: m.phase ?? 0, ox: 0, oy: 0, vx: 0, vy: 0 };
    }
    this.pairWallPipes(room.index);
  }

  private buildElement(room: RuntimeRoom, el: ElementDef, freed: ReadonlySet<string>): void {
    const i = room.index;
    const oy = room.originY;
    switch (el.type) {
      case 'bumper':
        this.entities.push(new Bumper(i, el.x, el.y + oy, el.r));
        break;
      case 'wall':
        for (let k = 0; k + 3 < el.points.length; k += 2) {
          const [ax, ay, bx, by] = el.points.slice(k, k + 4) as [number, number, number, number];
          this.addStatic(i, ax, ay + oy, bx, by + oy, 'element');
        }
        break;
      case 'target':
        {
          const tg = new Target(i, el.x, el.y + oy, el.id, el.variant, el.variant === 'secret' ? 12 : 15);
          if (el.dx) tg.patrol(el.dx, el.period ?? 4);
          this.entities.push(tg);
        }
        if (el.variant === 'secret') this.secretIds.push(el.id);
        break;
      case 'ramp': {
        const rail = el.style === 'rail';
        const route = (path: number[], out: number | undefined, power: number | undefined) => {
          const pts: number[] = [el.x, el.y + oy];
          for (let k = 0; k + 1 < path.length; k += 2) pts.push(path[k]!, path[k + 1]! + oy);
          const n = pts.length;
          const last = Math.atan2(pts[n - 1]! - pts[n - 3]!, pts[n - 2]! - pts[n - 4]!);
          return routeOf(pts, out !== undefined ? (out * Math.PI) / 180 : last, power ?? 650);
        };
        const routes = [route(el.path, el.out, el.power)];
        if (el.alt) routes.push(route(el.alt.path, el.alt.out, el.alt.power));
        if (el.lever && !this.levers.has(el.lever)) this.levers.set(el.lever, false);
        this.entities.push(
          new Ramp(
            i,
            el.x,
            el.y + oy,
            el.id ?? null,
            rail ? 'rail' : 'ramp',
            (el.angle * Math.PI) / 180,
            routes,
            el.minSpeed ?? rampMinSpeed(this.def.id, rail),
            el.lever ?? null,
            el.requires ?? null,
          ),
        );
        (this.entities[this.entities.length - 1] as Ramp).startOpen = !!el.startOpen;
        break;
      }
      case 'totem':
        this.entities.push(new Totem(i, el.x, el.y + oy));
        break;
      case 'shieldBearer': {
        const sb = new ShieldBearer(i, el.x, el.y + oy, el.trigger.x, el.trigger.y + oy);
        this.entities.push(sb, sb.trigger);
        break;
      }
      case 'jammer':
        this.entities.push(new Jammer(i, el.x, el.y + oy, el.dx, el.dy, el.period));
        break;
      case 'coins': {
        const k0 = room.def.elements.indexOf(el);
        coinPositions(el.path, el.n).forEach((p, k) => {
          const id = `${room.def.id}/${k0}/${k}`;
          if (!this.taken.has(id)) this.entities.push(new Coin(i, p.x, p.y + oy, id));
        });
        break;
      }
      case 'redCoin': {
        const id = `${room.def.id}/${room.def.elements.indexOf(el)}`;
        this.entities.push(new RedCoin(i, el.x, el.y + oy, id, el.n ?? 14, el.time ?? 10));
        break;
      }
      case 'jar': {
        const id = `${room.def.id}/${room.def.elements.indexOf(el)}`;
        if (!this.taken.has(id)) this.entities.push(new Jar(i, el.x, el.y + oy, id, el.coins ?? JAR_COINS));
        break;
      }
      case 'cage':
        this.bouletIds.push(el.bouletId);
        if (!freed.has(el.bouletId)) {
          const cage = new Cage(i, el.x, el.y + oy, el.bouletId, el.hp);
          cage.life = this.lives.has(el.bouletId);
          this.entities.push(cage);
        }
        break;
      case 'hazard':
        this.entities.push(new Hazard(i, el.points.map((v, k) => (k % 2 ? v + oy : v))));
        break;
      case 'crackedWall':
        this.entities.push(new CrackedWall(i, el.x1, el.y1 + oy, el.x2, el.y2 + oy, el.hp));
        break;
      case 'door':
        this.entities.push(new Door(i, el.puzzle, el.x1, el.y1 + oy, el.x2, el.y2 + oy, !!el.secret, !!el.startOpen));
        break;
      case 'portal':
        this.entities.push(new Portal(i, el.x, el.y + oy, el.requires, !!el.startOpen));
        break;
      case 'current':
        this.currents.push({
          x0: el.x,
          y0: el.y + oy,
          x1: el.x + el.w,
          y1: el.y + el.h + oy,
          dir: el.dir,
          altDir: el.altDir ?? 'off',
          sluice: el.sluice,
          strength: el.strength ?? 1600,
          room: i,
        });
        if (el.sluice && !this.sluices.has(el.sluice)) this.sluices.set(el.sluice, false);
        break;
      case 'sluice':
        if (!this.sluices.has(el.id)) this.sluices.set(el.id, false);
        this.entities.push(new Sluice(i, el.x, el.y + oy, el.id));
        break;
      case 'mirror':
        this.entities.push(new Mirror(i, el.x, el.y + oy, el.id, el.to));
        break;
      case 'diverter':
        if (!this.levers.has(el.id)) this.levers.set(el.id, false);
        this.entities.push(new Diverter(i, el.x, el.y + oy, el.id, el.len, (el.a * Math.PI) / 180, (el.b * Math.PI) / 180));
        break;
      case 'lever':
        if (!this.levers.has(el.id)) this.levers.set(el.id, false);
        this.entities.push(new Lever(i, el.x, el.y + oy, el.id));
        break;
      case 'quicksand':
        this.quicksands.push({ x0: el.x, y0: el.y + oy, x1: el.x + el.w, y1: el.y + el.h + oy, room: i });
        break;
      case 'vortex':
        this.entities.push(new Vortex(i, el.x, el.y + oy, el.out, el.power ?? 1250, el.r ?? 34));
        break;
      case 'sunbeam':
        this.entities.push(new SunSource(i, el.x, el.y + oy, el.angle));
        break;
      case 'scarab':
        this.entities.push(new Scarab(i, el.x, el.y + oy, el.angles));
        break;
      case 'sunGlyph':
        this.entities.push(new SunGlyph(i, el.x, el.y + oy, el.id));
        break;
      case 'hourglass':
        if (!this.hourglasses.has(el.id)) this.hourglasses.set(el.id, { left: 0, time: el.time ?? 6 });
        this.entities.push(new Hourglass(i, el.x, el.y + oy, el.id, el.time ?? 6));
        break;
      case 'sandGate':
        if (!this.hourglasses.has(el.id)) this.hourglasses.set(el.id, { left: 0, time: 6 });
        this.entities.push(new SandGate(i, el.id, el.x1, el.y1 + oy, el.x2, el.y2 + oy));
        break;
      case 'forge':
        this.forges.push({ x0: el.x, y0: el.y + oy, x1: el.x + el.w, y1: el.y + el.h + oy, room: i });
        break;
      case 'guard':
        {
          const gd = new Guard(i, el.x, el.y + oy, el.id, el.dx, el.period ?? 5, el.hp ?? 6);
          gd.respawn = el.respawn ?? 0;
          this.entities.push(gd);
        }
        break;
      case 'mage': {
        const mg = new Mage(i, el.x, el.y + oy, el.id, el.spell, el.dx ?? 0, el.period ?? 7, el.duration ?? 5, el.hp ?? 6);
        mg.respawn = el.respawn ?? 0;
        this.entities.push(mg);
        break;
      }
      case 'gateButton':
        this.entities.push(new GateButton(i, el.x, el.y + oy, el.id));
        break;
      case 'sideGate':
        this.entities.push(new SideGate(i, el.id, el.side, el.y + oy));
        break;
      case 'roamer': {
        const zone = { x0: el.x, y0: el.y + oy, x1: el.x + el.w, y1: el.y + el.h + oy };
        const gate = el.gate ? room.def.elements.find((g) => g.type === 'sideGate' && g.id === el.gate) : undefined;
        const caged = gate?.type === 'sideGate';
        const x = caged ? (gate.side === 'left' ? 34 : 366) : (zone.x0 + zone.x1) / 2;
        const y = caged ? gate.y + oy : (zone.y0 + zone.y1) / 2;
        const r = new Roamer(i, x, y, el.id, el.hp ?? 12, el.speed ?? 150, zone, caged ? el.gate! : null);
        if (el.key) {
          r.keyItem = new KeyPickup(i, x, y, el.key);
          r.keyRoomY = oy;
          this.entities.push(r.keyItem);
        }
        this.entities.push(r);
        break;
      }
      case 'swordsman':
        {
          const sw = new Swordsman(i, el.x, el.y + oy, el.id, el.dx, el.hp ?? 12);
          sw.respawn = el.respawn ?? 0;
          this.entities.push(sw);
        }
        break;
      case 'crossbow':
        {
          const cb = new Crossbowman(i, el.x, el.y + oy, el.id, el.period ?? 3.5, el.hp ?? 4);
          cb.respawn = el.respawn ?? 0;
          this.entities.push(cb);
        }
        break;
      case 'steamVent':
        this.entities.push(
          new SteamVent(i, el.x, el.y + oy, el.x + el.w, el.y + el.h + oy, el.dir ?? 'up', el.period ?? 3, el.on ?? 1.1, el.phase ?? 0, el.power ?? 2600),
        );
        break;
      case 'pipe': {
        const p = new PipeMouth(i, el.x, el.y + oy, el.id, el.out, el.power ?? 1300, el.to ?? null);
        const via = el.via ?? [];
        for (let k = 0; k + 1 < via.length; k += 2) p.via.push(via[k]!, via[k + 1]! + oy);
        this.entities.push(p);
        break;
      }
      case 'wallPipe': {
        const power = el.power ?? (el.mode === 'open' ? 1150 : el.mode === 'steam' ? 2700 : 2000);
        const reach = el.reach ?? (el.mode === 'steam' ? 190 : 150);
        const px = el.side === 'left' ? WALL_PIPE_X : el.side === 'right' ? ROOM_W - WALL_PIPE_X : (el.x ?? ROOM_W / 2);
        const py = (el.side === 'top' ? CEILING_PIPE_Y : (el.y ?? 300)) + oy;
        const wp = new WallPipe(i, el.side, px, py, el.id, el.mode, el.to ?? null, el.period ?? 3.4, el.on ?? 1.2, el.phase ?? 0, power, reach, el.angle ?? 0);
        this.entities.push(wp);
        break;
      }
      case 'gear': {
        const k0 = room.def.elements.indexOf(el);
        const teeth = el.teeth ?? 7;
        const n = Math.min(el.coins ?? GEAR_COINS, teeth);
        const coins: { coin: Coin; slot: number }[] = [];
        for (let k = 0; k < n; k++) {
          const id = `${room.def.id}/${k0}/${k}`;
          if (this.taken.has(id)) continue;
          const coin = new Coin(i, el.x, el.y + oy, id);
          // Une pièce dans un creux sur deux (ou plus s'il en faut).
          coins.push({ coin, slot: Math.floor((k * teeth) / n) });
          this.entities.push(coin);
        }
        this.entities.splice(this.entities.length - coins.length, 0, new Gear(i, el.x, el.y + oy, el.r ?? 70, teeth, el.speed ?? 0.15, coins));
        break;
      }
      case 'train': {
        this.bouletIds.push(el.bouletId);
        const tr = new Train(i, el.y + oy, el.y2 + oy, freed.has(el.bouletId) ? null : el.bouletId, el.hp ?? 10, el.period ?? 2.5, el.speed ?? 130);
        tr.life = this.lives.has(el.bouletId);
        this.entities.push(tr);
        break;
      }
      case 'automaton': {
        const au = new Automaton(i, el.x, el.y + oy, el.id, el.dx, el.period ?? 3.5, el.hp ?? 5, el.power ?? 1700, 200, oy + 690);
        au.respawn = el.respawn ?? 0;
        this.entities.push(au);
        break;
      }
      case 'piston':
        this.entities.push(new Piston(i, el.x, el.y + oy, el.angle, el.len ?? 60, el.period ?? 2.6, el.phase ?? 0));
        break;
      case 'fan':
        this.entities.push(new Fan(i, el.x, el.y + oy, el.angles, el.range ?? 220, el.power ?? 2400));
        break;
      case 'antigrav':
        this.entities.push(new AntiGrav(i, el.x, el.y + oy, el.x + el.w, el.y + el.h + oy, el.period ?? 4.5, el.on ?? 2.8, el.phase ?? 0));
        break;
      case 'forceField':
        this.entities.push(new ForceField(i, el.x1, el.y1 + oy, el.x2, el.y2 + oy, el.period ?? 3, el.on ?? 1.8, el.phase ?? 0));
        break;
      case 'block':
        this.entities.push(new Block(i, { shape: el.shape, x: el.x, y: el.y + oy, w: el.w, h: el.h, angle: el.angle }, null));
        break;
      case 'phaseBlock':
        this.entities.push(
          new Block(i, { shape: el.shape, x: el.x, y: el.y + oy, w: el.w, h: el.h, angle: el.angle }, {
            period: el.period ?? 4,
            on: el.on ?? 2.5,
            phase: el.phase ?? 0,
            by: el.by ?? null,
            startOpen: !!el.startOpen,
          }),
        );
        break;
      case 'booster':
        this.entities.push(new Booster(i, el.x, el.y + oy, el.angle, el.power ?? 1500));
        break;
      case 'hint':
        this.hints.push({ x: el.x, y: el.y + oy, text: el.text, icon: el.icon, room: i });
        break;
      case 'boss':
        this.bouletIds.push(el.boss.bouletId);
        if (!freed.has(el.boss.bouletId))
          this.entities.push(
            el.boss.id === 'dragon'
              ? new DragonBoss(i, el.x, el.y + oy, el.boss)
              : el.boss.id === 'colossus'
                ? new ColossusBoss(i, el.x, el.y + oy, el.boss)
                : el.boss.id === 'warden'
                  ? new WardenBoss(i, el.x, el.y + oy, el.boss)
                  : new BossEntity(i, el.x, el.y + oy, el.boss),
          );
        else this.puzzles.get(BOSS_DEFEATED)?.forceSolve();
        break;
    }
  }

  get totalBoulets(): number {
    return this.bouletIds.length;
  }

  /** Haut du niveau (ordonnée monde). */
  get topY(): number {
    return roomOriginY(this.rooms.length - 1);
  }

  roomAt(y: number): RuntimeRoom {
    return this.rooms[roomIndexAt(y, this.rooms.length)]!;
  }

  /** Rampe fermée (énigme ou levier pas encore actionné, ou actionné si elle commence ouverte). */
  rampLocked(r: Ramp): boolean {
    return !!r.requires && this.isSolved(r.requires) === r.startOpen;
  }

  /** Énigme résolue, ou levier basculé (un levier peut commander porte, portail, sortie…). */
  isSolved(id: string): boolean {
    return this.puzzles.get(id)?.solved ?? this.levers.get(id) ?? false;
  }

  /** Point d'apparition de la bille pour une section (monde). */
  spawnFor(sectionIndex: number): { x: number; y: number } {
    const s = this.sections[sectionIndex] ?? this.sections[0]!;
    const room = this.rooms[s.baseRoom]!;
    const sp = room.def.spawn ?? { x: 200, y: 200 };
    return { x: sp.x, y: sp.y + room.originY };
  }

  /** Direction effective d'un courant selon sa vanne. */
  currentDir(c: Current): FlowDir | 'off' {
    return c.sluice && this.sluices.get(c.sluice) ? c.altDir : c.dir;
  }

  toggleLever(id: string): void {
    this.levers.set(id, !this.levers.get(id));
  }

  toggleSluice(id: string): void {
    this.sluices.set(id, !this.sluices.get(id));
  }

  updraftActive(u: Updraft): boolean {
    return (!u.gate || u.gate.isOpen) && (!u.passage || !u.passage.sealed);
  }
}
