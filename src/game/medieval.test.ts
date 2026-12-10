/**
 * Mécaniques de l'ère médiévale : treuils et ponts-levis, forge et grilles,
 * clés et serrures, gardes ; et parties complètes jouées par un bot.
 */
import { medieval1 } from '../data/medieval/level1';
import { medieval2 } from '../data/medieval/level2';
import { medieval3 } from '../data/medieval/level3';
import { medieval4 } from '../data/medieval/level4';
import { medieval5Boss } from '../data/medieval/level5-boss';
import { ROOM_W } from '../data/geometry';
import type { LevelDef } from '../data/types';
import { Drawbridge, Guard, IronGate, KeyItem, Lock, Winch } from './entities';
import { GameSession, HEAT_TIME, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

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
    s.update(STEP, { left, right, nudge: launch || (!s.awaitingLaunch && !s.spinning && rand() < 0.002) });
    if (!Number.isFinite(b.x) || b.x < 10 || b.x > ROOM_W - 10) bounds = false;
  }
  return bounds;
}

function throwBall(s: GameSession, x: number, y: number, vx: number, vy: number): void {
  s.spawnTimer = 0;
  const b = s.ball;
  b.frozen = false;
  b.x = x;
  b.y = y;
  b.vx = vx;
  b.vy = vy;
}

function steps(s: GameSession, seconds: number): void {
  for (let i = 0; i < seconds / STEP; i++) s.update(STEP, idle);
}

describe('mécaniques médiévales', () => {
  test('le treuil abaisse le pont-levis, qui se relève ensuite', () => {
    const s = new GameSession(medieval1());
    const winch = s.runtime.entities.find((e): e is Winch => e instanceof Winch)!;
    const bridge = s.runtime.entities.find((e): e is Drawbridge => e instanceof Drawbridge)!;
    expect(bridge.seg.active).toBe(true);
    throwBall(s, winch.x, winch.y + 40, 0, -500);
    steps(s, 0.4);
    expect(bridge.seg.active).toBe(false);
    expect(bridge.open).toBeGreaterThan(0.5);
    s.ball.frozen = true;
    s.ball.x = 300;
    s.ball.y = winch.y + 150;
    steps(s, 9);
    expect(bridge.seg.active).toBe(true);
    expect(bridge.open).toBe(0);
  });

  test('pont-levis relevé : on ne monte pas, mais on retombe toujours', () => {
    const s = new GameSession(medieval1());
    const bridge = s.runtime.entities.find((e): e is Drawbridge => e instanceof Drawbridge)!;
    // Par dessous : il rebondit.
    throwBall(s, 100, bridge.y + 60, 0, -700);
    steps(s, 0.25);
    expect(s.ball.y).toBeGreaterThan(bridge.y);
    // Par dessus : il traverse.
    throwBall(s, 100, bridge.y - 40, 0, 300);
    steps(s, 0.3);
    expect(s.ball.y).toBeGreaterThan(bridge.y);
  });

  test('la grille de fer résiste au boulet froid et cède au boulet chauffé', () => {
    const s = new GameSession(medieval2());
    const gate = s.runtime.entities.find((e): e is IronGate => e instanceof IronGate)!;
    throwBall(s, gate.x, gate.y + 60, 0, -700);
    steps(s, 0.3);
    expect(gate.hp).toBe(gate.maxHp);
    steps(s, 0.5);
    s.heat = HEAT_TIME;
    throwBall(s, gate.x, gate.y + 60, 0, -700);
    steps(s, 0.3);
    expect(gate.hp).toBe(gate.maxHp - 1);
  });

  test('traverser la forge chauffe le boulet ; la chaleur retombe', () => {
    const s = new GameSession(medieval2());
    const f = s.runtime.forges[0]!;
    throwBall(s, (f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, 0, 0);
    s.update(STEP, idle);
    expect(s.heat).toBeGreaterThan(0);
    s.ball.frozen = true;
    s.ball.x = 330;
    s.ball.y = f.y0 - 300;
    steps(s, HEAT_TIME + 0.5);
    expect(s.heat).toBe(0);
  });

  test('la clé suit le boulet, ouvre sa serrure, et revient si le boulet est perdu', () => {
    const s = new GameSession(medieval3());
    const key = s.runtime.entities.find((e): e is KeyItem => e instanceof KeyItem)!;
    const lock = s.runtime.entities.find((e): e is Lock => e instanceof Lock)!;
    throwBall(s, lock.x, lock.y + 50, 0, -500);
    steps(s, 0.3);
    expect(lock.lit).toBe(false);
    throwBall(s, key.x, key.y, 0, 0);
    s.update(STEP, idle);
    expect(s.key).toBe(key);
    expect(key.alive).toBe(false);
    // Perdu : la clé retourne à sa place.
    throwBall(s, 200, s.runtime.rooms[0]!.originY + 690, 0, 400);
    steps(s, 0.5);
    expect(s.key).toBeNull();
    expect(key.alive).toBe(true);
    // Ramassée de nouveau et portée à la serrure.
    s.cannon = null;
    steps(s, 0.5);
    throwBall(s, key.x, key.y, 0, 0);
    s.update(STEP, idle);
    throwBall(s, lock.x, lock.y + 50, 0, -500);
    steps(s, 0.3);
    expect(lock.lit).toBe(true);
    expect(s.key).toBeNull();
  });

  test('le garde encaisse trois coups, deux suffisent au boulet chauffé', () => {
    const s = new GameSession(medieval4());
    const g = s.runtime.entities.find((e): e is Guard => e instanceof Guard)!;
    expect(g.hp).toBe(3);
    const hit = (): void => {
      throwBall(s, g.x, g.y + 50, 0, -600);
      steps(s, 0.35);
    };
    hit();
    expect(g.hp).toBe(2);
    s.heat = HEAT_TIME;
    hit();
    expect(g.hp).toBeLessThanOrEqual(0);
    expect(g.alive).toBe(false);
  });
});

describe('parties complètes au Moyen Âge', () => {
  let restore: () => void;
  beforeEach(() => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(seeded(42));
    restore = () => spy.mockRestore();
  });
  afterEach(() => restore());

  const cases: [string, () => LevelDef][] = [
    ['niveau 1 (ponts-levis)', medieval1],
    ['niveau 2 (forge)', medieval2],
    ['niveau 3 (clés)', medieval3],
    ['niveau 4 (gardes)', medieval4],
    ['boss (Dragon d’Airain)', medieval5Boss],
  ];
  for (const [name, make] of cases) {
    test(`${name} : se termine, aucune fuite`, () => {
      let completed = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const s = new GameSession(make());
        s.run.balls = 40;
        expect(play(s, 600, seeded(seed))).toBe(true);
        expect(s.escapes).toBe(0);
        if (s.status === 'complete') completed++;
      }
      expect(completed).toBeGreaterThan(0);
    });
  }
});
