import { describe, expect, it } from 'vitest';
import type { ElementDef, LevelDef } from '../data/types';
import { Block, Bumper, Door, Guard, Mage, MAGE_BOLT, Portal, WallPipe } from './entities';
import { FLIPPER_SPEED, GameSession, STEP } from './session';

const idle = { left: false, right: false, nudge: false };

function level(elements: ElementDef[], era = 'medieval'): LevelDef {
  return { id: `${era}-test`, name: 't', parTime: 60, sections: [{ id: 's', name: 's', kind: 'puzzle', rooms: [{ id: '1', label: '', elements }] }] };
}

function run(s: GameSession, seconds: number, input = idle, hold = false): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    // Boulet maintenu en jeu, à l'écart (sans canon, sans chute).
    if (hold) Object.assign(s.ball, { x: 60, y: 300 + s.runtime.rooms[0]!.originY, vx: 0, vy: 0, frozen: false });
    s.update(STEP, input);
  }
}

describe('objets actionnables : état de départ', () => {
  it('une porte qui commence ouverte se ferme quand on actionne son levier, puis se rouvre', () => {
    const s = new GameSession(
      level([
        { type: 'door', puzzle: 'l', x1: 150, y1: 200, x2: 250, y2: 200, startOpen: true },
        { type: 'lever', id: 'l', x: 60, y: 400 },
      ]),
    );
    const door = s.runtime.entities.find((e): e is Door => e instanceof Door)!;
    run(s, 0.1);
    expect(door.seg.active).toBe(false);
    s.runtime.toggleLever('l');
    run(s, 0.6);
    expect(door.seg.active).toBe(true);
    s.runtime.toggleLever('l');
    run(s, 0.6);
    expect(door.seg.active).toBe(false);
  });

  it('un portail qui commence actif s’éteint quand son énigme est résolue', () => {
    const def = level([
      { type: 'portal', x: 200, y: 150, requires: 'p', startOpen: true },
      { type: 'target', id: 'c', x: 100, y: 300, variant: 'crest' },
    ]);
    def.sections[0]!.puzzles = [{ id: 'p', kind: 'all', targets: ['c'] }];
    const s = new GameSession(def);
    const portal = s.runtime.entities.find((e): e is Portal => e instanceof Portal)!;
    run(s, 0.05);
    expect(portal.active).toBe(true);
    s.runtime.puzzles.get('p')!.forceSolve();
    run(s, 0.05);
    expect(portal.active).toBe(false);
  });

  it('un bloc à éclipse qui commence effacé se lève quand le levier bascule', () => {
    const s = new GameSession(
      level([
        { type: 'phaseBlock', shape: 'square', x: 200, y: 250, w: 50, by: 'l', startOpen: true },
        { type: 'lever', id: 'l', x: 60, y: 400 },
      ]),
    );
    const blk = s.runtime.entities.find((e): e is Block => e instanceof Block)!;
    s.cannon = null;
    Object.assign(s.ball, { x: 60, y: 560, vx: 0, vy: 0 });
    run(s, 0.05);
    expect(blk.solid).toBe(false);
    s.runtime.toggleLever('l');
    run(s, 0.05);
    expect(blk.solid).toBe(true);
  });
});

describe('déplacements en x et en y', () => {
  it('un bumper avec `move` va et vient en y, ses colliders avec lui', () => {
    const s = new GameSession(level([{ type: 'bumper', x: 200, y: 250, move: { dy: 80, period: 2 } }]));
    const bp = s.runtime.entities.find((e): e is Bumper => e instanceof Bumper)!;
    const ys = new Set<number>();
    for (let i = 0; i < 40; i++) {
      run(s, 0.05);
      ys.add(Math.round(bp.y));
      const c = bp.colliders[0]!;
      expect(c.kind === 'circle' && Math.abs(c.y - bp.y) < 1e-6).toBe(true);
    }
    const base = s.runtime.rooms[0]!.originY + 250;
    expect(Math.max(...ys) - base).toBeGreaterThan(70);
    expect(base - Math.min(...ys)).toBeGreaterThan(70);
    expect(bp.x).toBe(200);
  });

  it('un garde garde sa patrouille en x et monte et descend en plus', () => {
    const s = new GameSession(level([{ type: 'guard', id: 'g', x: 200, y: 250, dx: 50, period: 3, hp: 3, move: { dy: 40, period: 1.5 } }]));
    const g = s.runtime.entities.find((e): e is Guard => e instanceof Guard)!;
    let minX = 999;
    let maxX = -999;
    let minY = 1e9;
    let maxY = -1e9;
    for (let i = 0; i < 80; i++) {
      run(s, 0.05);
      minX = Math.min(minX, g.x);
      maxX = Math.max(maxX, g.x);
      minY = Math.min(minY, g.y);
      maxY = Math.max(maxY, g.y);
      expect(Math.abs(g.body.x - g.x)).toBeLessThan(1e-6);
    }
    expect(maxX - minX).toBeGreaterThan(90);
    expect(maxY - minY).toBeGreaterThan(70);
  });

  it('un bloc mobile déplace aussi son contour', () => {
    const s = new GameSession(level([{ type: 'block', shape: 'square', x: 200, y: 250, w: 40, move: { dx: 60, period: 2 } }]));
    const blk = s.runtime.entities.find((e): e is Block => e instanceof Block)!;
    run(s, 0.5);
    expect(blk.geom.x).toBeCloseTo(blk.x);
    expect(blk.poly![0]).toBeCloseTo(blk.x - 20);
    expect(blk.x).toBeGreaterThan(250);
  });
});

describe('conduits sur le terrain', () => {
  it('un conduit libre est posé à sa place, bouche tournée vers son angle', () => {
    const s = new GameSession(
      level(
        [
          { type: 'wallPipe', id: 'a', side: 'free', x: 150, y: 300, angle: 90, mode: 'open', to: 'b' },
          { type: 'wallPipe', id: 'b', side: 'free', x: 260, y: 200, angle: 180, mode: 'open' },
        ],
        'steam',
      ),
    );
    const [a, b] = s.runtime.entities.filter((e): e is WallPipe => e instanceof WallPipe);
    expect(a!.x).toBe(150);
    expect(a!.out).toBeCloseTo(Math.PI / 2);
    expect(b!.to).toBe('a');
    // Le boulet qui entre dans la bouche A ressort de B, vers la gauche.
    s.cannon = null;
    Object.assign(s.ball, { x: a!.x, y: a!.y + 30, vx: 0, vy: -400, frozen: false });
    let out = false;
    for (let i = 0; i < 60 && !out; i++) {
      s.update(STEP, idle);
      out = Math.hypot(s.ball.x - b!.x, s.ball.y - b!.y) < 40 && !s.ball.frozen;
    }
    expect(out).toBe(true);
    expect(s.ball.vx).toBeLessThan(0);
  });
});

describe('mages', () => {
  it('le mage de givre ralentit les flippers, puis le sort se dissipe', () => {
    const s = new GameSession(level([{ type: 'mage', id: 'm', spell: 'frost', x: 200, y: 200, period: 2, duration: 1.5 }]));
    const mg = s.runtime.entities.find((e): e is Mage => e instanceof Mage)!;
    s.cannon = null;
    run(s, 1.5 + 2 + MAGE_BOLT + 0.1, idle, true);
    expect(s.curse?.spell).toBe('frost');
    expect(s.runtime.world.flippers[0]!.speed).toBeLessThan(FLIPPER_SPEED);
    expect(mg.alive).toBe(true);
    run(s, 1.6, idle, true);
    expect(s.curse).toBeNull();
    expect(s.runtime.world.flippers[0]!.speed).toBe(FLIPPER_SPEED);
  });

  it('le mage de confusion inverse gauche et droite ; le renverser dissipe le sort', () => {
    const s = new GameSession(level([{ type: 'mage', id: 'm', spell: 'confuse', x: 200, y: 200, period: 2, duration: 10 }]));
    const mg = s.runtime.entities.find((e): e is Mage => e instanceof Mage)!;
    s.cannon = null;
    run(s, 1.5 + 2 + MAGE_BOLT + 0.1, idle, true);
    expect(s.curse?.spell).toBe('confuse');
    run(s, 0.05, { left: true, right: false, nudge: false }, true);
    const left = s.runtime.world.flippers.find((f) => f.side === 'left')!;
    const right = s.runtime.world.flippers.find((f) => f.side === 'right')!;
    expect(left.pressed).toBe(false);
    expect(right.pressed).toBe(true);
    mg.kill();
    run(s, 0.05, idle, true);
    expect(s.curse).toBeNull();
  });
});

describe('parois mortelles', () => {
  it('toucher la lave coûte une vie, même avec l’ange gardien, et la bille repart du canon', () => {
    const s = new GameSession(level([{ type: 'hazard', points: [100, 200, 300, 200] }], 'aztec'));
    s.spawnTimer = 0;
    s.cannon = null;
    const b = s.ball;
    Object.assign(b, { x: 200, y: 260, vx: 0, vy: -600, frozen: false });
    const balls = s.run.balls;
    for (let i = 0; i < 30 && s.run.drains === 0; i++) s.update(STEP, idle);
    expect(s.run.drains).toBe(1);
    expect(s.run.balls).toBe(balls - 1);
    expect(s.awaitingLaunch).toBe(true);
  });

  it('sans contact, rien ne se passe', () => {
    const s = new GameSession(level([{ type: 'hazard', points: [100, 200, 100, 300] }], 'aztec'));
    s.spawnTimer = 0;
    s.cannon = null;
    Object.assign(s.ball, { x: 250, y: 250, vx: 0, vy: 0, frozen: false });
    for (let i = 0; i < 60; i++) s.update(STEP, idle);
    expect(s.run.drains).toBe(0);
  });
});
