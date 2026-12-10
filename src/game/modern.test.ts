/**
 * Mécaniques des ères 4 et 5 : jets de vapeur, tubes pneumatiques, pistons,
 * souffleries, Colosse à Vapeur ; bulles d'apesanteur, champs de force,
 * séquences, anneaux d'accélération, Intelligence Geôlière ; Chevaliers Vapeur et Nova ;
 * et parties complètes jouées par un bot.
 */
import { steam1 } from '../data/steam/level1';
import { steam2 } from '../data/steam/level2';
import { steam3 } from '../data/steam/level3';
import { steam4 } from '../data/steam/level4';
import { steam5Boss } from '../data/steam/level5-boss';
import { future1 } from '../data/future/level1';
import { future2 } from '../data/future/level2';
import { future3 } from '../data/future/level3';
import { future4 } from '../data/future/level4';
import { future5Boss } from '../data/future/level5-boss';
import { ROOM_W } from '../data/geometry';
import type { LevelDef } from '../data/types';
import { AntiGrav, BLAST_CYCLE, BLAST_WINDUP, Booster, ColossusBoss, Fan, ForceField, PipeMouth, Piston, SteamVent, WardenBoss } from './entities';
import { PuzzleState } from './puzzles';
import { COMBO_PER_LEVEL } from './scoring';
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
    const eject = !!s.spinning && s.spinning.t > 0.6 && Math.sin(s.spinning.aim) < -0.6 && i % 2 === 0 && rand() < 0.3;
    s.update(STEP, { left, right, nudge: launch || eject || (!s.awaitingLaunch && !s.spinning && rand() < 0.002) });
    if (!Number.isFinite(b.x) || b.x < 10 || b.x > ROOM_W - 10) bounds = false;
  }
  return bounds;
}

function throwBall(s: GameSession, x: number, y: number, vx: number, vy: number): void {
  s.spawnTimer = 0;
  s.cannon = null;
  s.spinning = null;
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

/** Avance (boulet tenu immobile hors du jeu) jusqu'à ce que `cond` soit vrai. */
function until(s: GameSession, cond: () => boolean, max = 10): void {
  for (let i = 0; i < max / STEP && !cond(); i++) {
    s.spawnTimer = 0;
    s.cannon = null;
    s.ball.frozen = true;
    s.update(STEP, idle);
  }
  expect(cond()).toBe(true);
}

const all = <T,>(s: GameSession, k: abstract new (...a: never[]) => T): T[] => s.runtime.entities.filter((e): e is T & typeof e => e instanceof k);

describe('mécaniques de la Cité Vapeur', () => {
  test('le jet de vapeur siffle, puis projette le boulet vers le haut', () => {
    const s = new GameSession(steam1());
    const v = all(s, SteamVent).find((e) => e.dy < 0)!;
    until(s, () => v.state === 'warn');
    until(s, () => v.state === 'on');
    throwBall(s, v.x, v.y1 - 20, 0, 0);
    steps(s, 0.15);
    expect(s.ball.vy).toBeLessThan(-200);
  });

  test('le tube aspire le boulet et le recrache par sa bouche jumelle', () => {
    const s = new GameSession(steam2());
    const from = all(s, PipeMouth).find((p) => p.id === 'h-in')!;
    const to = all(s, PipeMouth).find((p) => p.id === from.to)!;
    throwBall(s, from.x, from.y + 30, 0, -400);
    let piped = false;
    for (let i = 0; i < 3 / STEP && !(piped && !s.piping); i++) {
      s.update(STEP, idle);
      if (s.piping) piped = true;
    }
    expect(piped).toBe(true);
    expect(Math.hypot(s.ball.x - to.x, s.ball.y - to.y)).toBeLessThan(60);
    // Il ressort à la puissance de la bouche de sortie (ici, une chute douce dans la niche).
    const sp = Math.hypot(s.ball.vx, s.ball.vy);
    expect(sp).toBeGreaterThan(to.power * 0.8);
    // Il ressort dans l'axe du bec de sortie.
    expect((s.ball.vx * Math.cos(to.out) + s.ball.vy * Math.sin(to.out)) / sp).toBeGreaterThan(0.7);
  });

  test('le piston jaillit et projette le boulet dans son axe', () => {
    const s = new GameSession(steam3());
    const p = all(s, Piston)[0]!;
    until(s, () => p.phaseName === 'warn');
    until(s, () => p.phaseName === 'out', 1);
    throwBall(s, p.bx + p.dx * (p.len * 0.6 + 30), p.by + p.dy * (p.len * 0.6 + 30), 0, 0);
    steps(s, 0.12);
    expect(s.ball.vx * p.dx + s.ball.vy * p.dy).toBeGreaterThan(500);
  });

  test('la soufflerie pivote à chaque coup et pousse le boulet dans son souffle', () => {
    const s = new GameSession(steam4());
    const f = all(s, Fan).find((e) => e.angles.length > 1)!;
    expect(f.index).toBe(0);
    throwBall(s, f.x, f.y + 60, 0, -600);
    steps(s, 0.3);
    expect(f.index).toBe(1);
    steps(s, 0.6);
    const ux = Math.cos(f.angle);
    const uy = Math.sin(f.angle);
    throwBall(s, f.x + ux * 90, f.y + uy * 90, 0, 0);
    steps(s, 0.1);
    expect(s.ball.vx * ux + s.ball.vy * uy).toBeGreaterThan(80);
  });

  test('le Colosse : invulnérable sans pression ; son jet plaque le boulet au sol', () => {
    const s = new GameSession(steam5Boss());
    const c = all(s, ColossusBoss)[0]!;
    const hp = c.hp;
    throwBall(s, c.x, c.y + 90, 0, -700);
    steps(s, 0.3);
    expect(c.hp).toBe(hp);
    s.runtime.puzzles.get(c.def.vulnerableWhen)!.forceSolve();
    steps(s, 0.5);
    throwBall(s, c.x, c.y + 90, 0, -700);
    steps(s, 0.3);
    expect(c.hp).toBeLessThan(hp);
    // Jet : un boulet sous le Colosse est poussé vers le bas.
    until(s, () => c.blasting, BLAST_CYCLE + BLAST_WINDUP + 1);
    throwBall(s, c.x, c.y + 120, 0, 0);
    steps(s, 0.1);
    expect(s.ball.vy).toBeGreaterThan(200);
  });

  test('le Chevalier Vapeur : secousse rechargée deux fois plus vite, et plus haute', () => {
    const a = new GameSession(steam1());
    const b = new GameSession(steam1(), undefined, { knightId: 'vapeur' });
    expect(b.knightPower).toBe('steam');
    for (const s of [a, b]) {
      throwBall(s, 200, 300, 0, 0);
      s.nudgeCharge = 0;
      steps(s, 0.5);
    }
    expect(b.nudgeCharge).toBeGreaterThan(a.nudgeCharge * 1.8);
  });
});

describe('mécaniques de Néo-Orbite', () => {
  test('la bulle d’apesanteur fait flotter le boulet vers le haut', () => {
    const s = new GameSession(future1());
    const a = all(s, AntiGrav)[0]!;
    until(s, () => a.state === 'on' && a.k < 0.3);
    throwBall(s, a.x, a.y + 30, 0, 0);
    const y0 = s.ball.y;
    steps(s, 0.6);
    expect(s.ball.y).toBeLessThan(y0);
    expect(Math.hypot(s.ball.vx, s.ball.vy)).toBeLessThan(250);
  });

  test('le champ de force s’allume par intermittence, jamais sur le boulet', () => {
    const s = new GameSession(future2());
    const f = all(s, ForceField)[0]!;
    steps(s, 0.05);
    until(s, () => f.state === 'idle');
    expect(f.solid).toBe(false);
    // Le boulet posé sur la barrière : elle reste éteinte tant qu'il y est.
    until(s, () => f.state === 'warn');
    s.ball.x = f.x;
    s.ball.y = f.y;
    until(s, () => f.state === 'on', 3);
    steps(s, 0.01);
    s.ball.frozen = true;
    s.update(STEP, idle);
    expect(f.solid).toBe(false);
    s.ball.y = f.y + 200;
    s.update(STEP, idle);
    expect(f.solid).toBe(true);
  });

  test('une séquence se fait dans l’ordre ; une erreur l’efface', () => {
    const p = new PuzzleState({ id: 'p', kind: 'sequence', targets: ['a', 'b', 'c'] });
    expect(p.next).toBe('a');
    expect(p.hit('b')).toBe('ignored');
    expect(p.hit('a')).toBe('lit');
    expect(p.hit('c')).toBe('broken');
    expect(p.lit.size).toBe(0);
    expect(p.hit('a')).toBe('lit');
    expect(p.hit('b')).toBe('lit');
    expect(p.order('c')).toBe(3);
    expect(p.hit('c')).toBe('solved');
    // Les séquences du niveau 3 sont bien des séquences.
    const s = new GameSession(future3());
    expect([...s.runtime.puzzles.values()].some((q) => q.def.kind === 'sequence')).toBe(true);
  });

  test('l’anneau d’accélération lance le boulet dans sa direction', () => {
    const s = new GameSession(future4());
    const b = all(s, Booster)[0]!;
    const ux = Math.cos(b.angle);
    const uy = Math.sin(b.angle);
    throwBall(s, b.x - ux * 30, b.y - uy * 30, ux * 200, uy * 200);
    steps(s, 0.1);
    expect(s.ball.vx * ux + s.ball.vy * uy).toBeGreaterThan(b.power * 0.8);
  });

  test('l’Intelligence Geôlière : bouclier tant que la séquence n’est pas faite ; son laser repousse', () => {
    const s = new GameSession(future5Boss());
    const w = all(s, WardenBoss)[0]!;
    const hp = w.hp;
    throwBall(s, w.x, w.y + 90, 0, -700);
    steps(s, 0.3);
    expect(w.hp).toBe(hp);
    s.runtime.puzzles.get(w.def.vulnerableWhen)!.forceSolve();
    steps(s, 0.5);
    throwBall(s, w.x, w.y + 90, 0, -700);
    steps(s, 0.3);
    expect(w.hp).toBeLessThan(hp);
    until(s, () => w.laserOn && Math.sin(w.laser) > 0.5);
    throwBall(s, w.x + Math.cos(w.laser) * 150, w.y + Math.sin(w.laser) * 150, 0, 0);
    steps(s, 0.05);
    expect(Math.hypot(s.ball.vx, s.ball.vy)).toBeGreaterThan(400);
  });

  test('le Chevalier Nova : combo ×2 dès le départ, et il ne retombe jamais en dessous', () => {
    const s = new GameSession(future1(), undefined, { knightId: 'nova' });
    expect(s.run.multiplier).toBe(2);
    s.run.combo = 0;
    steps(s, 0.1);
    throwBall(s, 200, 300, 0, 0);
    steps(s, 8);
    expect(s.run.combo).toBeGreaterThanOrEqual(COMBO_PER_LEVEL);
    expect(s.run.multiplier).toBeGreaterThanOrEqual(2);
  });
});

describe('parties complètes : Cité Vapeur et Néo-Orbite', () => {
  let restore: () => void;
  beforeEach(() => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(seeded(42));
    restore = () => spy.mockRestore();
  });
  afterEach(() => restore());

  const cases: [string, () => LevelDef][] = [
    ['vapeur 1 (jets de vapeur)', steam1],
    ['vapeur 2 (tubes pneumatiques)', steam2],
    ['vapeur 3 (pistons)', steam3],
    ['vapeur 4 (souffleries)', steam4],
    ['vapeur 5 (Colosse à Vapeur)', steam5Boss],
    ['futur 1 (apesanteur)', future1],
    ['futur 2 (champs de force)', future2],
    ['futur 3 (séquences)', future3],
    ['futur 4 (anneaux, drones, tourelles)', future4],
    ['futur 5 (Intelligence Geôlière)', future5Boss],
  ];
  for (const [name, make] of cases) {
    test(`${name} : se termine, aucune fuite`, () => {
      let completed = 0;
      for (let seed = 1; seed <= 3; seed++) {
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
