/**
 * Boss en trois phases : colère, garde refermée, onde de choc annoncée,
 * point faible sous le ventre.
 */
import { describe, expect, test } from 'vitest';
import { level5Boss } from '../data/aztec/level5-boss';
import { BossEntity, ENRAGE_TIME, SLAM_CYCLE, SLAM_RANGE, SLAM_WINDUP } from './entities';
import type { Contact } from '../core/physics';
import { GameSession, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };

function arena(): { s: GameSession; boss: BossEntity; hooks: never } {
  const s = new GameSession(level5Boss());
  s.spawnTimer = 0;
  s.cannon = null;
  s.ball.frozen = true;
  const boss = s.runtime.entities.find((e): e is BossEntity => e instanceof BossEntity)!;
  return { s, boss, hooks: (s as unknown as { hooks: never }).hooks };
}

const from = (ny: number): Contact => ({ collider: null as never, impact: 500, nx: 0, ny });

function open(s: GameSession, boss: BossEntity): void {
  s.runtime.puzzles.get(boss.def.vulnerableWhen)!.forceSolve();
}

function run(s: GameSession, seconds: number): void {
  for (let i = 0; i < seconds / STEP; i++) {
    s.hitstop = 0;
    s.update(STEP, idle);
  }
}

describe('boss en trois phases', () => {
  test('passe en phase 2 puis 3 ; chaque phase referme sa garde et le rend intouchable un instant', () => {
    const { s, boss, hooks } = arena();
    expect(boss.phase).toBe(1);
    while (boss.phase === 1) {
      open(s, boss);
      boss.cooldown = 0;
      boss.onHit(from(-1), hooks);
      run(s, STEP);
    }
    expect(boss.phase).toBe(2);
    expect(boss.enraged).toBeGreaterThan(0);
    expect(s.runtime.isSolved(boss.def.vulnerableWhen)).toBe(false);
    expect(s.banners.some((b) => b.title === 'PHASE 2')).toBe(true);
    // En colère, il encaisse sans broncher.
    open(s, boss);
    const hp = boss.hp;
    boss.onHit(from(-1), hooks);
    expect(boss.hp).toBe(hp);
    run(s, ENRAGE_TIME + 0.1);
    while (boss.phase === 2 && boss.alive) {
      open(s, boss);
      boss.cooldown = 0;
      boss.enraged = 0;
      boss.onHit(from(-1), hooks);
      run(s, STEP);
    }
    expect(boss.phase).toBe(3);
    expect(boss.tempo).toBeGreaterThan(1.5);
  });

  test('dès la phase 2, un coup par en dessous (point faible) fait double dégât', () => {
    const { s, boss, hooks } = arena();
    boss.phase = 2;
    open(s, boss);
    const hp = boss.hp;
    boss.onHit(from(-1), hooks);
    const normal = hp - boss.hp;
    boss.cooldown = 0;
    const hp2 = boss.hp;
    boss.onHit(from(1), hooks);
    expect(hp2 - boss.hp).toBe(normal * 2);
  });

  test('l’onde de choc est annoncée puis repousse le boulet proche', () => {
    const { s, boss } = arena();
    boss.hp = Math.floor(boss.def.hp / 2);
    run(s, STEP);
    expect(boss.phase).toBe(2);
    const b = s.ball;
    for (let i = 0; i < (SLAM_CYCLE + 1) / STEP && boss.slamT === 0; i++) run(s, STEP);
    expect(boss.slamT).toBeGreaterThan(0);
    // Boulet tenu à côté du boss pendant la préparation.
    b.frozen = false;
    b.x = boss.x;
    b.y = boss.y + SLAM_RANGE * 0.6;
    b.vx = b.vy = 0;
    let pushed = false;
    for (let i = 0; i < (SLAM_WINDUP + 0.6) / STEP && !pushed; i++) {
      s.hitstop = 0;
      b.frozen = false;
      b.y = boss.y + SLAM_RANGE * 0.6;
      b.x = boss.x;
      b.vy = 0;
      b.vx = 0;
      s.update(STEP, idle);
      // Repoussé (il peut aussitôt rebondir sur une cible voisine).
      pushed = s.popups.some((p) => p.text === 'BOUM !');
    }
    expect(pushed).toBe(true);
  });
});
