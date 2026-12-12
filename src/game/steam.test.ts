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
  test('solide : ses pièces tournent dans les creux', () => {
    const s = room([{ type: 'gear', x: 200, y: 250, r: 70, speed: 0.5, coins: 3 }]);
    const g = s.runtime.entities.find((e): e is Gear => e instanceof Gear)!;
    expect(g.hub.active && g.teethC.every((c) => c.active)).toBe(true);
    const coins = s.runtime.entities.filter((e): e is Coin => e instanceof Coin);
    expect(coins).toHaveLength(3);
    s.ball.y = 600;
    s.update(STEP, idle);
    const before = coins.map((c) => [c.x, c.y]);
    for (let i = 0; i < 30; i++) {
      s.ball.x = 200;
      s.ball.y = 600;
      s.update(STEP, idle);
    }
    coins.forEach((c, k) => {
      expect(Math.hypot(c.x - g.x, c.y - g.y)).toBeCloseTo(g.slotR, 0);
      expect(Math.hypot(c.x - before[k]![0]!, c.y - before[k]![1]!)).toBeGreaterThan(5);
    });
  });

  test('le boulet logé dans un creux s’y coince et tourne ; ÉJECTER le libère', () => {
    const s = room([{ type: 'gear', x: 200, y: 250, r: 70, speed: 0.3, coins: 0 }]);
    const g = s.runtime.entities.find((e): e is Gear => e instanceof Gear)!;
    const a = g.slotAngle(0);
    s.ball.x = g.x + Math.cos(a) * g.slotR;
    s.ball.y = g.y + Math.sin(a) * g.slotR;
    s.ball.vx = s.ball.vy = 0;
    s.update(STEP, idle);
    expect(s.geared).not.toBeNull();
    const p0 = [s.ball.x, s.ball.y];
    for (let i = 0; i < 120; i++) s.update(STEP, idle);
    expect(s.geared).not.toBeNull();
    expect(Math.hypot(s.ball.x - p0[0]!, s.ball.y - p0[1]!)).toBeGreaterThan(20);
    expect(Math.hypot(s.ball.x - g.x, s.ball.y - g.y)).toBeCloseTo(g.slotR, 0);
    s.update(STEP, { left: false, right: false, nudge: true });
    expect(s.geared).toBeNull();
    expect(s.ball.frozen).toBe(false);
    expect(Math.hypot(s.ball.vx, s.ball.vy)).toBeGreaterThan(500);
    expect(s.ball.vy).toBeLessThan(0);
    // Pas repris aussitôt.
    for (let i = 0; i < 20; i++) s.update(STEP, { left: false, right: false, nudge: false });
    expect(s.geared).toBeNull();
  });
});

describe('engrenage à cheval sur un bord', () => {
  test('on ne s’éjecte que si le boulet est au-dessus du terrain', () => {
    const s = room([{ type: 'gear', x: 20, y: 300, r: 70, speed: -0.2, coins: 0 }]);
    const g = s.runtime.entities.find((e): e is Gear => e instanceof Gear)!;
    // Un creux tourné vers le mur (hors du terrain).
    let slot = 0;
    for (let i = 0; i < g.teeth; i++) if (Math.cos(g.slotAngle(i)) < Math.cos(g.slotAngle(slot))) slot = i;
    const a = g.slotAngle(slot);
    s.ball.x = g.x + Math.cos(a) * g.slotR;
    s.ball.y = g.y + Math.sin(a) * g.slotR;
    s.ball.vx = s.ball.vy = 0;
    s.update(STEP, idle);
    expect(s.geared).not.toBeNull();
    expect(s.canEjectGear()).toBe(false);
    s.update(STEP, { left: false, right: false, nudge: true });
    expect(s.geared).not.toBeNull();
    // L'engrenage tourne : le creux revient au-dessus du terrain, on peut sortir.
    let ok = false;
    for (let i = 0; i < 6 / STEP && !ok; i++) {
      s.update(STEP, idle);
      ok = s.canEjectGear();
    }
    expect(ok).toBe(true);
    expect(s.ball.x).toBeGreaterThan(20);
    s.update(STEP, { left: false, right: false, nudge: true });
    expect(s.geared).toBeNull();
    expect(s.ball.x).toBeGreaterThan(20 + s.ball.r);
  });
});

describe('train', () => {
  test('aller à droite sur la voie du haut, retour à gauche sur celle du bas ; casser le wagon libère le boulet', () => {
    const s = room([{ type: 'train', y: 150, y2: 310, bouletId: 'bt', hp: 10, period: 1, speed: 400 }]);
    const tr = s.runtime.entities.find((e): e is Train => e instanceof Train)!;
    const seen: { track: number; dir: number; y: number }[] = [];
    for (let i = 0; i < 8 / STEP; i++) {
      s.ball.x = 200;
      s.ball.y = 600;
      s.update(STEP, idle);
      const c = tr.cars[0]!;
      if (c.visible && (!seen.length || seen[seen.length - 1]!.track !== tr.track)) seen.push({ track: tr.track, dir: tr.dir, y: c.cy });
    }
    expect(seen.slice(0, 2)).toEqual([
      { track: 0, dir: 1, y: 150 },
      { track: 1, dir: -1, y: 310 },
    ]);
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
