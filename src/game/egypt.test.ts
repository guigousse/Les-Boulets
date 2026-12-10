/**
 * Mécaniques de l'ère égyptienne : sables mouvants, tourbillons, rayon de Râ,
 * sabliers ; et parties complètes jouées par un bot sur les cinq niveaux.
 */
import { egypt1 } from '../data/egypt/level1';
import { egypt2 } from '../data/egypt/level2';
import { egypt3 } from '../data/egypt/level3';
import { egypt4 } from '../data/egypt/level4';
import { egypt5Boss } from '../data/egypt/level5-boss';
import { ROOM_W } from '../data/geometry';
import type { LevelDef } from '../data/types';
import { Hourglass, SandGate, Scarab, Vortex } from './entities';
import { GameSession, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Bot : tape les flippers quand le boulet descend vers eux ; relance le canon. */
function play(s: GameSession, seconds: number, rand: () => number): boolean {
  const hold = { l: 0, r: 0 };
  let bounds = true;
  for (let i = 0; i < seconds / STEP && s.status === 'playing'; i++) {
    const b = s.ball;
    const room = s.runtime.rooms[s.currentRoom]!;
    const ly = b.y - room.originY;
    if (ly > 520 && b.vy > -50) {
      if (b.x < ROOM_W / 2) hold.l = 10 + Math.floor(rand() * 8);
      else hold.r = 10 + Math.floor(rand() * 8);
    }
    let left = false;
    let right = false;
    if (hold.l > 0) left = --hold.l < 14;
    if (hold.r > 0) right = --hold.r < 14;
    const launch = s.awaitingLaunch && s.cannon!.t > 0.5 && i % 2 === 0;
    // Dans un tourbillon : éjecte quand la flèche pointe vers le haut.
    const eject = !!s.spinning && s.spinning.t > 0.6 && Math.sin(s.spinning.aim) < -0.6 && i % 2 === 0 && rand() < 0.3;
    s.update(STEP, { left, right, nudge: launch || eject || (!s.awaitingLaunch && !s.spinning && rand() < 0.002) });
    if (!Number.isFinite(b.x) || b.x < 10 || b.x > ROOM_W - 10) bounds = false;
  }
  return bounds;
}

/** Place le boulet en mouvement libre. */
function throwBall(s: GameSession, x: number, y: number, vx: number, vy: number): void {
  s.spawnTimer = 0;
  const b = s.ball;
  b.frozen = false;
  b.x = x;
  b.y = y;
  b.vx = vx;
  b.vy = vy;
}

describe('mécaniques égyptiennes', () => {
  let restore: () => void;
  beforeEach(() => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(seeded(42));
    restore = () => spy.mockRestore();
  });
  afterEach(() => restore());

  test('sables mouvants : le boulet y perd presque toute sa vitesse', () => {
    const s = new GameSession(egypt1());
    const oy = s.runtime.rooms[0]!.originY;
    throwBall(s, 200, oy + 380, 0, -1000);
    // Sans le sable, il monterait jusqu'au plafond (y = 20).
    let top = Infinity;
    for (let i = 0; i < 90; i++) {
      s.update(STEP, idle);
      top = Math.min(top, s.ball.y - oy);
    }
    expect(top).toBeGreaterThan(180);
  });

  test('tourbillon : il retient le boulet ; ÉJECTER le lance dans la direction de la flèche', () => {
    const s = new GameSession(egypt2());
    const v = s.runtime.entities.find((e): e is Vortex => e instanceof Vortex)!;
    throwBall(s, v.x, v.y - 40, 0, 300);
    let caught = false;
    for (let i = 0; i < 40; i++) {
      s.update(STEP, idle);
      caught ||= !!s.spinning;
    }
    expect(caught).toBe(true);
    // Sans action du joueur, le boulet reste retenu et la flèche tourne.
    const aims = new Set<number>();
    for (let i = 0; i < 360; i++) {
      s.update(STEP, idle);
      aims.add(Math.round(Math.cos(s.spinning!.aim) * 4));
    }
    expect(s.spinning).not.toBeNull();
    expect(Math.hypot(s.ball.x - v.x, s.ball.y - v.y)).toBeLessThan(v.r);
    expect(aims.size).toBeGreaterThan(5);
    // On attend que la flèche pointe vers la droite, puis ÉJECTER.
    while (Math.cos(s.spinning!.aim) < 0.99) s.update(STEP, idle);
    s.update(STEP, { ...idle, nudge: true });
    expect(s.spinning).toBeNull();
    expect(s.ball.vx).toBeGreaterThan(1000);
    expect(Math.abs(s.ball.vy)).toBeLessThan(250);
    // Le boulet éjecté n'est pas repris tout de suite.
    for (let i = 0; i < 30; i++) s.update(STEP, idle);
    expect(s.spinning).toBeNull();
  });

  test('rayon de Râ : chaque œil solaire est atteignable en tournant les scarabées, et éteint au départ', () => {
    const def = egypt3();
    def.sections.forEach((sec, si) => {
      const glyphs = sec.rooms.flatMap((r) => r.elements.flatMap((e) => (e.type === 'sunGlyph' ? [e.id] : [])));
      if (!glyphs.length) return;
      const s = new GameSession(def);
      (s as unknown as { build(n: number, f: Set<string>): void }).build(si, new Set());
      s.ball.frozen = true;
      s.update(STEP, idle);
      for (const g of glyphs) expect(s.beams.some((b) => b.glyph === g), `${g} éteint au départ`).toBe(false);
      // Toutes les combinaisons d'orientations.
      const scarabs = s.runtime.entities.filter((e): e is Scarab => e instanceof Scarab && s.runtime.rooms[e.room]!.sectionIndex === si);
      const reached = new Set<string>();
      const combos = scarabs.reduce((n, sc) => n * sc.angles.length, 1);
      for (let c = 0; c < combos; c++) {
        let k = c;
        for (const sc of scarabs) {
          sc.index = k % sc.angles.length;
          sc.angle = sc.aim;
          k = Math.floor(k / sc.angles.length);
        }
        s.update(STEP, idle);
        for (const b of s.beams) if (b.glyph) reached.add(b.glyph);
      }
      for (const g of glyphs) expect(reached, `${def.id} section ${si + 1}`).toContain(g);
    });
  });

  test('un coup de boulet fait pivoter le scarabée, et le rayon allume l’œil', () => {
    const s = new GameSession(egypt3());
    const sc = s.runtime.entities.find((e): e is Scarab => e instanceof Scarab)!;
    throwBall(s, sc.x, sc.y + 50, 0, -700);
    for (let i = 0; i < 200; i++) s.update(STEP, idle);
    expect(sc.index).toBe(1);
    expect(s.runtime.isSolved('p-rayon')).toBe(true);
  });

  test('sablier : la porte s’ouvre le temps du sable, puis se referme', () => {
    const s = new GameSession(egypt4());
    const hg = s.runtime.entities.find((e): e is Hourglass => e instanceof Hourglass)!;
    const gate = s.runtime.entities.find((e): e is SandGate => e instanceof SandGate && e.id === hg.id)!;
    expect(gate.seg.active).toBe(true);
    throwBall(s, hg.x + 50, hg.y, -700, 0);
    for (let i = 0; i < 40; i++) s.update(STEP, idle);
    expect(gate.seg.active).toBe(false);
    // On met le boulet à l'écart, et on attend la fin du sable.
    for (let i = 0; i < (hg.time + 1) / STEP; i++) {
      s.ball.frozen = true;
      s.ball.x = 300;
      s.ball.y = s.runtime.rooms[0]!.originY + 420;
      s.update(STEP, idle);
    }
    expect(gate.seg.active).toBe(true);
  });
});

describe('parties complètes en Égypte', () => {
  let restore: () => void;
  beforeEach(() => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(seeded(42));
    restore = () => spy.mockRestore();
  });
  afterEach(() => restore());

  const cases: [string, () => LevelDef][] = [
    ['niveau 1 (sables mouvants)', egypt1],
    ['niveau 2 (tourbillons)', egypt2],
    ['niveau 3 (rayon de Râ)', egypt3],
    ['niveau 4 (sabliers)', egypt4],
    ['boss (Sphinx Mécanique)', egypt5Boss],
  ];
  for (const [name, make] of cases) {
    test(`${name} : se termine, aucune fuite`, () => {
      let completed = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const s = new GameSession(make());
        // Assez de boulets pour que le bot ne s'arrête pas en route.
        s.run.balls = 40;
        expect(play(s, 600, seeded(seed))).toBe(true);
        expect(s.escapes).toBe(0);
        if (s.status === 'complete') completed++;
      }
      expect(completed).toBeGreaterThan(0);
    });
  }
});
