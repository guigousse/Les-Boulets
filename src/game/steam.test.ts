/** Cité Vapeur : tuyaux muraux, automates souffleurs, engrenages et train. */
import { describe, expect, test } from 'vitest';
import type { ElementDef, LevelDef } from '../data/types';
import { Automaton, Coin, Gear, Train, WallPipe } from './entities';
import { GameSession, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };

function room(elements: ElementDef[]): GameSession {
  const def: LevelDef = {
    id: 'test-steam',
    name: 'Vapeur',
    parTime: 60,
    sections: [{ id: 's', name: 's', kind: 'puzzle', rooms: [{ id: '1', label: '1', spawn: { x: 200, y: 330 }, elements }] }],
  };
  const s = new GameSession(def);
  s.cannon = null;
  s.spawnTimer = 0;
  s.ball.frozen = false;
  return s;
}

describe('tuyaux muraux', () => {
  test('ouvert : le boulet disparaît dans le tube et ressort de l’autre côté', () => {
    const s = room([
      { type: 'wallPipe', id: 'a', side: 'left', y: 400, mode: 'open', to: 'b' },
      { type: 'wallPipe', id: 'b', side: 'right', y: 190, mode: 'open' },
    ]);
    const from = s.runtime.entities.find((e): e is WallPipe => e instanceof WallPipe && e.id === 'a')!;
    const b = s.ball;
    b.x = from.x + 22;
    b.y = from.y;
    b.vx = -300;
    b.vy = 0;
    let entered = false;
    for (let i = 0; i < 240 && !(entered && !s.piping); i++) {
      s.update(STEP, idle);
      if (s.piping) entered = true;
    }
    expect(entered).toBe(true);
    expect(s.piping).toBeNull();
    expect(b.x).toBeGreaterThan(300);
    expect(Math.abs(b.y - 190)).toBeLessThan(30);
    expect(b.vx).toBeLessThan(0);
  });

  test('aspirant : il attire le boulet quand il aspire, pas au repos', () => {
    const s = room([{ type: 'wallPipe', id: 'a', side: 'right', y: 300, mode: 'suck', period: 4, on: 2, reach: 150 }]);
    const p = s.runtime.entities.find((e): e is WallPipe => e instanceof WallPipe)!;
    const pull = (phase: number) => {
      p.phase = phase - (p.t % p.period);
      const b = s.ball;
      b.x = 280;
      b.y = 300;
      b.vx = b.vy = 0;
      s.update(STEP, idle);
      return b.vx;
    };
    expect(pull(3)).toBeGreaterThan(5); // actif : vers le mur droit
    expect(Math.abs(pull(0.5))).toBeLessThan(1); // au repos
  });

  test('cracheur : le jet repousse le boulet loin du mur', () => {
    const s = room([{ type: 'wallPipe', id: 'a', side: 'left', y: 300, mode: 'steam', period: 4, on: 2 }]);
    const p = s.runtime.entities.find((e): e is WallPipe => e instanceof WallPipe)!;
    p.phase = 3 - (p.t % p.period);
    const b = s.ball;
    b.x = 90;
    b.y = 300;
    b.vx = b.vy = 0;
    s.update(STEP, idle);
    expect(b.vx).toBeGreaterThan(20);
  });
});

describe('automate souffleur', () => {
  test('il gonfle son soufflet, puis souffle le boulet vers le trou', () => {
    const s = room([{ type: 'automaton', id: 'a', x: 200, y: 200, dx: 40, period: 1 }]);
    const a = s.runtime.entities.find((e): e is Automaton => e instanceof Automaton)!;
    const states = new Set<string>();
    for (let i = 0; i < 2.5 / STEP; i++) {
      s.ball.x = 200;
      s.ball.y = 330;
      s.ball.vx = s.ball.vy = 0;
      s.update(STEP, idle);
      states.add(a.state);
      if (a.state === 'blow') break;
    }
    expect(states).toContain('charge');
    expect(a.state).toBe('blow');
    s.ball.x = 200;
    s.ball.y = 330;
    s.ball.vx = s.ball.vy = 0;
    s.update(STEP, idle);
    // Gravité seule : ~1250 × STEP ; le souffle ajoute nettement plus.
    expect(s.ball.vy).toBeGreaterThan(1250 * STEP * 1.8);
  });
});

describe('engrenage', () => {
  test('ses pièces tournent avec lui', () => {
    const s = room([{ type: 'gear', x: 200, y: 250, r: 46, speed: 0.5, coins: 4 }]);
    const g = s.runtime.entities.find((e): e is Gear => e instanceof Gear)!;
    const coins = s.runtime.entities.filter((e): e is Coin => e instanceof Coin);
    expect(coins).toHaveLength(4);
    s.update(STEP, idle);
    const before = coins.map((c) => [c.x, c.y]);
    for (let i = 0; i < 30; i++) s.update(STEP, idle);
    coins.forEach((c, k) => {
      expect(Math.hypot(c.x - g.x, c.y - g.y)).toBeCloseTo(g.holeR, 0);
      expect(Math.hypot(c.x - before[k]![0]!, c.y - before[k]![1]!)).toBeGreaterThan(5);
    });
  });
});

describe('train', () => {
  test('il passe régulièrement ; casser le wagon (10 coups) libère le boulet', () => {
    const s = room([{ type: 'train', x: 290, y: 60, h: 360, bouletId: 'bt', hp: 10, period: 2, speed: 200 }]);
    const tr = s.runtime.entities.find((e): e is Train => e instanceof Train)!;
    // Il sort du tunnel.
    let seen = false;
    for (let i = 0; i < 4 / STEP && !seen; i++) {
      s.update(STEP, idle);
      seen = tr.cars.some((c) => c.visible && c.seg.active);
    }
    expect(seen).toBe(true);
    const cargo = tr.cars.find((c) => c.cargo)!;
    const hooks = (s as unknown as { hooks: never }).hooks;
    for (let k = 0; k < 10; k++) {
      (tr as unknown as { cool: number }).cool = 0;
      tr.onHit({ collider: cargo.seg, impact: 400, nx: 0, ny: -1 }, hooks);
    }
    expect(cargo.alive).toBe(false);
    expect(s.run.freed.has('bt')).toBe(true);
  });
});
