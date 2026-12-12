/**
 * Multiball : un boulet libéré rejoint la partie quelques secondes.
 */
import { describe, expect, test } from 'vitest';
import { level1 } from '../data/aztec/level1';
import { DRAIN_Y } from '../data/geometry';
import { Bumper, Cage } from './entities';
import { ALLY_TIME, GameSession, MAX_ALLIES, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };

function ready(): GameSession {
  const s = new GameSession(level1());
  s.spawnTimer = 0;
  s.cannon = null;
  s.cannon = null;
  s.ball.frozen = true;
  return s;
}

function breakCage(s: GameSession): Cage {
  const c = s.runtime.entities.find((e): e is Cage => e instanceof Cage && e.room === s.currentRoom)!;
  const hooks = (s as unknown as { hooks: never }).hooks;
  while (c.alive) c.onHit({} as never, hooks);
  s.hitstop = 0;
  return c;
}

describe('multiball : les boulets libérés en renfort', () => {
  test('briser une cage lance un boulet allié', () => {
    const s = ready();
    const c = breakCage(s);
    expect(s.allies).toHaveLength(1);
    expect(s.runtime.world.extras).toHaveLength(1);
    expect(s.allies[0]!.bouletId).toBe(c.bouletId);
    expect(s.allies[0]!.ball.vy).toBeLessThan(0);
  });

  test('l’allié marque des points sur un bumper', () => {
    const s = ready();
    breakCage(s);
    const bump = s.runtime.entities.find((e): e is Bumper => e instanceof Bumper && e.room === s.currentRoom)!;
    const a = s.allies[0]!.ball;
    a.x = bump.x;
    a.y = bump.y - bump.r - a.r - 4;
    a.vx = 0;
    a.vy = 400;
    const before = s.run.score;
    for (let i = 0; i < 10; i++) s.update(STEP, idle);
    expect(bump.flash).toBeGreaterThan(0);
    expect(s.run.score).toBeGreaterThan(before);
  });

  test('il repart au bout du temps, ou s’il tombe, sans coûter de vie', () => {
    const s = ready();
    breakCage(s);
    const balls = s.run.balls;
    const room = s.runtime.rooms[s.currentRoom]!;
    const a = s.allies[0]!.ball;
    a.x = 200;
    a.y = room.originY + DRAIN_Y + 20;
    a.vx = 0;
    a.vy = 300;
    s.update(STEP, idle);
    expect(s.allies).toHaveLength(0);
    expect(s.runtime.world.extras).toHaveLength(0);
    expect(s.run.balls).toBe(balls);
    expect(s.status).toBe('playing');

    const t = ready();
    breakCage(t);
    t.allies[0]!.ball.frozen = true;
    for (let i = 0; i < (ALLY_TIME + 0.5) / STEP; i++) t.update(STEP, idle);
    expect(t.allies).toHaveLength(0);
  });

  test(`${MAX_ALLIES} renforts au plus`, () => {
    const s = ready();
    const free = (s as unknown as { spawnAlly(id: string, x: number, y: number): void }).spawnAlly.bind(s);
    for (let i = 0; i < 6; i++) free('b1', 200, s.runtime.rooms[s.currentRoom]!.originY + 300);
    expect(s.allies).toHaveLength(MAX_ALLIES);
  });
});
