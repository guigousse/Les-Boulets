/**
 * Mécaniques de l'ère médiévale : ennemis à points de vie (soldats, chevaliers
 * à l'épée, arbalétriers), feu et braseros, Dragon d'Airain ; et parties
 * complètes jouées par un bot.
 */
import { medieval1 } from '../data/medieval/level1';
import { medieval2 } from '../data/medieval/level2';
import { medieval3 } from '../data/medieval/level3';
import { medieval4 } from '../data/medieval/level4';
import { medieval5Boss } from '../data/medieval/level5-boss';
import { ROOM_W } from '../data/geometry';
import type { LevelDef } from '../data/types';
import {
  BREATH_CYCLE,
  BREATH_WINDUP,
  BURN_TIME,
  Crossbowman,
  DragonBoss,
  GateButton,
  Guard,
  KeyPickup,
  Roamer,
  SideGate,
  Swordsman,
  Target,
} from './entities';
import { COMBO_PER_LEVEL } from './scoring';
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
    // Dans une tornade : éjecte quand la flèche pointe vers le haut.
    const eject = !!s.spinning && s.spinning.t > 0.6 && Math.sin(s.spinning.aim) < -0.6 && i % 2 === 0 && rand() < 0.3;
    s.update(STEP, { left, right, nudge: launch || eject || (!s.awaitingLaunch && !s.spinning && rand() < 0.002) });
    if (!Number.isFinite(b.x) || b.x < 10 || b.x > ROOM_W - 10) bounds = false;
  }
  return bounds;
}

function throwBall(s: GameSession, x: number, y: number, vx: number, vy: number): void {
  s.spawnTimer = 0;
  s.cannon = null;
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
  const first = <T,>(s: GameSession, k: abstract new (...a: never[]) => T): T => s.runtime.entities.find((e): e is T & typeof e => e instanceof k)!;

  test('un soldat perd autant de PV que le multiplicateur de combo, et compte pour l’énigme', () => {
    const s = new GameSession(medieval1());
    const g = first(s, Guard);
    g.hp = 3;
    throwBall(s, g.x, g.y + 60, 0, -700);
    steps(s, 0.3);
    expect(g.hp).toBe(2);
    // Combo ×2 : 2 PV d'un coup.
    s.run.combo = COMBO_PER_LEVEL;
    expect(s.run.multiplier).toBe(2);
    steps(s, 0.3);
    throwBall(s, g.x, g.y + 60, 0, -700);
    steps(s, 0.3);
    expect(g.alive).toBe(false);
    expect(s.runtime.isSolved('p-ronde')).toBe(true);
  });

  test('en feu : dégâts doublés, et l’ennemi brûle encore quelques secondes', () => {
    const s = new GameSession(medieval2());
    const g = first(s, Guard);
    g.hp = 6;
    s.heat = HEAT_TIME;
    throwBall(s, g.x, g.y + 60, 0, -700);
    steps(s, 0.3);
    expect(g.hp).toBe(4);
    expect(g.burn).toBeGreaterThan(0);
    s.ball.frozen = true;
    s.ball.x = 330;
    s.ball.y = g.y + 250;
    steps(s, BURN_TIME + 0.2);
    expect(g.hp).toBe(1);
  });

  test('le combo en feu (×5) enflamme aussi le boulet', () => {
    const s = new GameSession(medieval2());
    expect(s.isHot()).toBe(false);
    s.run.combo = COMBO_PER_LEVEL * 4;
    expect(s.isHot()).toBe(true);
  });

  test('traverser la forge met le boulet en feu ; le feu retombe', () => {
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

  test('le brasero ne s’allume qu’au feu, puis rallume le boulet', () => {
    const s = new GameSession(medieval2());
    const br = s.runtime.entities.find((e): e is Target => e instanceof Target && e.variant === 'brazier')!;
    throwBall(s, br.x, br.y + 60, 0, -600);
    steps(s, 0.3);
    expect(br.lit).toBe(false);
    steps(s, 0.5);
    s.heat = HEAT_TIME;
    throwBall(s, br.x, br.y + 60, 0, -600);
    steps(s, 0.3);
    expect(br.lit).toBe(true);
    s.heat = 0;
    throwBall(s, br.x, br.y + 60, 0, -600);
    steps(s, 0.3);
    expect(s.heat).toBeGreaterThan(0);
  });

  test('le chevalier lève l’épée puis projette le boulet à portée', () => {
    const s = new GameSession(medieval3());
    const k = first(s, Swordsman);
    s.spawnTimer = 0;
    s.cannon = null;
    const b = s.ball;
    b.frozen = false;
    let launched = false;
    let sawWindup = false;
    for (let i = 0; i < 2 / STEP && !launched; i++) {
      // Le boulet flotte à portée, immobile.
      b.x = k.x + 50;
      b.y = k.y - 20;
      b.vx = 0;
      b.vy = 0;
      s.update(STEP, idle);
      if (k.state === 'windup') sawWindup = true;
      if (Math.hypot(b.vx, b.vy) > 800) launched = true;
    }
    expect(sawWindup).toBe(true);
    expect(launched).toBe(true);
  });

  test('l’arbalétrier tire un carreau qui dévie le boulet', () => {
    const s = new GameSession(medieval4());
    const c = first(s, Crossbowman);
    s.spawnTimer = 0;
    s.cannon = null;
    const b = s.ball;
    b.frozen = false;
    let hit = false;
    for (let i = 0; i < 6 / STEP && !hit; i++) {
      b.x = c.x + 40;
      b.y = c.y + 200;
      b.vx = 0;
      b.vy = 0;
      s.update(STEP, idle);
      if (Math.hypot(b.vx, b.vy) > 500) hit = true;
    }
    expect(hit).toBe(true);
  });

  test('le bouton lève la herse, le geôlier sort, rôde et lâche sa clé qui ouvre la sortie', () => {
    const s = new GameSession(medieval1());
    (s as unknown as { build(n: number, f: Set<string>): void }).build(1, new Set());
    const btn = first(s, GateButton);
    const gate = first(s, SideGate);
    const r = first(s, Roamer);
    const key = first(s, KeyPickup);
    expect(r.released).toBe(false);
    expect(r.body.active).toBe(false);
    expect(key.alive).toBe(false);
    throwBall(s, btn.x, btn.y + 50, 0, -500);
    steps(s, 0.3);
    expect(btn.pressed).toBe(true);
    expect(gate.opening).toBe(true);
    expect(r.released).toBe(true);
    // Il quitte la herse et arpente la salle.
    s.ball.frozen = true;
    s.ball.x = 200;
    s.ball.y = s.runtime.rooms[r.room]!.originY + 520;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < 8 / STEP; i++) {
      s.update(STEP, idle);
      xs.push(r.x);
      ys.push(r.y);
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(150);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(60);
    // Renversé, il lâche la clé ; la ramasser résout l'énigme avec le soldat.
    r.hp = 1;
    throwBall(s, r.x, r.y + 40, 0, -600);
    for (let i = 0; i < 0.3 / STEP && r.alive; i++) {
      s.ball.x = r.x;
      s.update(STEP, idle);
    }
    expect(r.alive).toBe(false);
    expect(key.alive).toBe(true);
    expect(s.runtime.isSolved('p-barbacane')).toBe(false);
    first(s, Guard).hp = 0;
    s.runtime.puzzles.get('p-barbacane')!.hit('soldat-2a');
    steps(s, 0.2);
    // On pose le boulet sur la clé (quelques pas : un arrêt sur image peut en manger un).
    for (let i = 0; i < 10 && key.alive; i++) {
      throwBall(s, key.x, key.y, 0, 0);
      s.hitstop = 0;
      s.update(STEP, idle);
    }
    expect(key.alive).toBe(false);
    expect(s.runtime.isSolved('p-barbacane')).toBe(true);
  });

  test('le dragon ne craint que le feu ; son souffle enflamme le boulet', () => {
    const s = new GameSession(medieval5Boss());
    const d = first(s, DragonBoss);
    const hp = d.hp;
    throwBall(s, d.x, d.y + 90, 0, -700);
    steps(s, 0.3);
    expect(d.hp).toBe(hp);
    // On rattrape le boulet avant qu'il ne file entre les flippers.
    s.ball.frozen = true;
    steps(s, 0.5);
    s.heat = HEAT_TIME;
    throwBall(s, d.x, d.y + 90, 0, -700);
    steps(s, 0.3);
    expect(d.hp).toBe(hp - 2);
    // Souffle : un boulet sous sa gueule prend feu.
    s.heat = 0;
    let hot = false;
    for (let i = 0; i < (BREATH_CYCLE + BREATH_WINDUP + 0.5) / STEP && !hot; i++) {
      s.ball.frozen = true;
      s.ball.x = d.x;
      s.ball.y = d.y + 160;
      s.update(STEP, idle);
      hot = s.heat > 0;
    }
    expect(hot).toBe(true);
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
    ['niveau 1 (soldats)', medieval1],
    ['niveau 2 (feu et braseros)', medieval2],
    ['niveau 3 (chevaliers à l’épée)', medieval3],
    ['niveau 4 (arbalétriers)', medieval4],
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
