/**
 * Pièce rouge : la pluie de pièces éphémères (apparition, ramassage, fin du
 * compte à rebours), puis son placement dans chaque niveau.
 */
import { describe, expect, test, vi } from 'vitest';
import { allLevels } from '../data/worlds';
import type { LevelDef } from '../data/types';
import { BonusCoin, RedCoin } from './entities';
import { GameSession, STEP } from './session';

const idle = { left: false, right: false, nudge: false };
const playable = allLevels()
  .map((e) => e.level)
  .filter((l) => l.load);

function sectionSession(def: LevelDef, si: number): GameSession {
  const s = new GameSession(def);
  (s as unknown as { build(n: number, f: Set<string>): void }).build(si, new Set());
  s.spawnTimer = 0;
  s.cannon = null;
  s.cannon = null;
  return s;
}

/** Touche la pièce rouge `r` (le boulet la traverse). */
function hit(s: GameSession, r: RedCoin): void {
  const b = s.ball;
  b.frozen = false;
  b.x = r.x;
  b.y = r.y + 30;
  b.vx = 0;
  b.vy = -600;
  for (let i = 0; i < 0.2 / STEP && r.alive; i++) s.update(STEP, idle);
}

function levelWith(n = 10, time = 5): LevelDef {
  return {
    id: 'test-red',
    name: 'Test',
    sections: [{ name: 'S', rooms: [{ id: '1', elements: [{ type: 'redCoin', x: 200, y: 300, n, time }] }] }],
  } as unknown as LevelDef;
}

describe('pièce rouge', () => {
  test('la toucher fait pleuvoir des pièces éphémères, puis elles disparaissent', () => {
    const s = sectionSession(levelWith(10, 5), 0);
    const r = s.runtime.entities.find((e): e is RedCoin => e instanceof RedCoin)!;
    const score0 = s.run.score;
    hit(s, r);
    expect(r.alive).toBe(false);
    const coins = () => s.runtime.entities.filter((e): e is BonusCoin => e instanceof BonusCoin && e.alive);
    expect(coins().length).toBe(10);
    expect(s.rush?.n).toBe(10);
    expect(s.run.score).toBeGreaterThan(score0);
    // Ramasser une pièce : la bourse grossit, pas le total du niveau.
    const c = coins()[0]!;
    const purse = s.run.coins;
    const ids = s.run.coinIds.size;
    s.ball.frozen = true;
    s.ball.x = c.x;
    s.ball.y = c.y;
    s.ball.frozen = false;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.update(STEP, idle);
    expect(c.alive).toBe(false);
    expect(s.run.coins).toBe(purse + 1);
    expect(s.run.coinIds.size).toBe(ids);
    expect(s.rush?.got).toBe(1);
    // Fin du compte à rebours : les autres s'évanouissent.
    s.ball.frozen = true;
    for (let i = 0; i < 6 / STEP; i++) s.update(STEP, idle);
    expect(coins().length).toBe(0);
    expect(s.rush).toBeNull();
  });

  test('tout ramasser à temps rapporte un bonus', () => {
    const s = sectionSession(levelWith(4, 5), 0);
    const r = s.runtime.entities.find((e): e is RedCoin => e instanceof RedCoin)!;
    hit(s, r);
    const before = s.run.score;
    s.ball.frozen = true;
    for (const c of s.runtime.entities.filter((e): e is BonusCoin => e instanceof BonusCoin)) {
      s.ball.x = c.x;
      s.ball.y = c.y;
      s.ball.frozen = false;
      s.ball.vx = s.ball.vy = 0;
      s.update(STEP, idle);
      s.ball.frozen = true;
    }
    expect(s.rush).toBeNull();
    expect(s.run.score - before).toBeGreaterThan(1500);
  });
});

describe('pièce rouge : placement dans les niveaux', () => {
  test.each(playable.map((l) => [l.id, l] as const))('%s', (_id, level) => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.37);
    const def = level.load!();
    const bad: string[] = [];
    def.sections.forEach((_sec, si) => {
      const probe = sectionSession(def, si);
      for (const r of probe.runtime.entities) {
        if (!(r instanceof RedCoin) || probe.runtime.rooms[r.room]!.sectionIndex !== si) continue;
        const room = probe.runtime.rooms[r.room]!;
        const label = `pièce rouge salle ${room.def.id}`;
        // Seule pièce de sa salle : ni pièces, ni jarre, ni recoin à trésor.
        if (room.def.elements.some((x) => x.type === 'coins' || x.type === 'jar')) bad.push(`${label} : d'autres pièces dans la salle`);
        // Loin des murs et des éléments solides.
        for (const c of probe.runtime.world.colliders) {
          if (!c.active || c.sensor) continue;
          const d = c.kind === 'circle' ? Math.hypot(r.x - c.x, r.y - c.y) - c.r : segDist(r.x, r.y, c);
          if (d < 22) bad.push(`${label} : collée à un élément`);
        }
        // Touchée, elle sème bien toutes ses pièces dans la salle.
        const s = sectionSession(def, si);
        const rr = s.runtime.entities.find((e): e is RedCoin => e instanceof RedCoin && e.id === r.id)!;
        hit(s, rr);
        const n = s.runtime.entities.filter((e) => e instanceof BonusCoin && e.room === r.room).length;
        if (n < r.n) bad.push(`${label} : ${n} pièces semées sur ${r.n}`);
      }
    });
    spy.mockRestore();
    expect(bad).toEqual([]);
  });
});

function segDist(px: number, py: number, s: { ax: number; ay: number; bx: number; by: number }): number {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - s.ax - dx * t, py - s.ay - dy * t);
}
