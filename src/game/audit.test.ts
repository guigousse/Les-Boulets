/**
 * Audit de difficulté (pas un vrai test) : un joueur qui tape au hasard,
 * avec le vrai nombre de vies. AUDIT=1 npx vitest run src/game/audit.test.ts
 */
import { test, vi } from 'vitest';
import { allLevels } from '../data/worlds';
import { ROOM_W } from '../data/geometry';
import { GameSession, STEP } from './session';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

test.runIf(process.env.AUDIT)('audit', () => {
  const rows: string[] = [];
  for (const { level } of allLevels()) {
    if (!level.load || (process.env.AUDIT_LEVEL && !level.id.startsWith(process.env.AUDIT_LEVEL))) continue;
    let wins = 0, drains = 0, time = 0, deaths = 0, conts = 0;
    const N = Number(process.env.AUDIT_N ?? 6);
    for (let k = 0; k < N; k++) {
      const rand = seeded(100 + k);
      const spy = vi.spyOn(Math, 'random').mockImplementation(seeded(7 + k));
      const s = new GameSession(level.load(), undefined, { scoreGoal: level.scoreGoal });
      const hold = { l: 0, r: 0 };
      let i = 0;
      for (; i < 600 / STEP && s.status !== 'complete'; i++) {
        if (s.status === 'dead') { deaths++; if (deaths > 0) { conts++; s.continueFromCheckpoint(); } continue; }
        const b = s.ball;
        const room = s.runtime.rooms[s.currentRoom]!;
        const ly = b.y - room.originY;
        if (ly > 520 && b.vy > -50) {
          if (b.x < ROOM_W / 2) hold.l = 10 + Math.floor(rand() * 8);
          else hold.r = 10 + Math.floor(rand() * 8);
        }
        let left = false, right = false;
        if (hold.l > 0) left = --hold.l < 14;
        if (hold.r > 0) right = --hold.r < 14;
        const launch = s.awaitingLaunch && s.cannon!.t > 0.5 && i % 2 === 0;
        const eject = ((!!s.spinning && s.spinning.t > 0.6 && Math.sin(s.spinning.aim) < -0.6) || (!!s.geared && s.geared.t > 0.4 && s.canEjectGear() && Math.sin(s.geared.g.slotAngle(s.geared.slot)) < -0.3)) && i % 2 === 0 && rand() < 0.3;
        s.update(STEP, { left, right, nudge: launch || eject || (!s.awaitingLaunch && !s.spinning && rand() < 0.002) });
      }
      spy.mockRestore();
      if (s.status === 'complete') wins++;
      drains += s.run.drains;
      time += i * STEP;
    }
    rows.push(`${level.id.padEnd(12)} win ${wins}/${N}  drains/run ${(drains / N).toFixed(1)}  gameovers/run ${(conts / N).toFixed(1)}  t ${(time / N).toFixed(0)}s  drains/min ${((drains / time) * 60).toFixed(2)}`);
  }
  console.log(rows.join('\n'));
}, 600_000);
