/**
 * Rampes, rails et boutons secrets : mécanique, puis vérification de chaque
 * placement dans les niveaux (atteignable d'un tir de flipper, sortie dégagée,
 * pas de blocage après la sortie, passage dérobé relié au bouton).
 */
import { describe, expect, test, vi } from 'vitest';
import { allLevels } from '../data/worlds';
import type { LevelDef } from '../data/types';
import { Door, Ramp, Target } from './entities';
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
  return s;
}

function shoot(s: GameSession, x: number, y: number, tx: number, ty: number, speed: number): void {
  const b = s.ball;
  const d = Math.hypot(tx - x, ty - y);
  b.frozen = false;
  b.x = x;
  b.y = y;
  b.vx = ((tx - x) / d) * speed;
  b.vy = ((ty - y) / d) * speed;
}

/** Positions de tir : le long des deux flippers, vers la cible (et un peu à côté). */
function shots(originY: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let x = 130; x <= 270; x += 14) out.push({ x, y: originY + 560 });
  return out;
}

function testRamp(n: number): LevelDef {
  return {
    id: 'test-ramp',
    name: 'Test',
    parTime: 100,
    sections: [
      {
        id: 's',
        name: 's',
        kind: 'puzzle',
        rooms: [
          {
            id: 'r',
            label: 'r',
            spawn: { x: 200, y: 300 },
            elements: [{ type: 'ramp', id: 'rp', x: 200, y: 300, angle: -90, path: [200, 120, 320, 120, 320, 400], minSpeed: n }],
          },
        ],
      },
    ],
  };
}

describe('rampes : mécanique', () => {
  test('assez vite, le boulet monte, suit la rampe et ressort à son extrémité', () => {
    const s = sectionSession(testRamp(600), 0);
    shoot(s, 200, 420, 200, 300, 1100);
    let rode = false;
    for (let i = 0; i < 0.3 / STEP; i++) {
      s.update(STEP, idle);
      rode ||= !!s.riding;
    }
    expect(rode).toBe(true);
    for (let i = 0; i < 2 / STEP && s.riding; i++) s.update(STEP, idle);
    expect(s.riding).toBe(null);
    expect(Math.hypot(s.ball.x - 320, s.ball.y - 400)).toBeLessThan(30);
    expect(s.ball.vy).toBeGreaterThan(0);
    expect(s.run.score).toBeGreaterThan(0);
  });

  test('trop lent, il retombe de la rampe', () => {
    const s = sectionSession(testRamp(900), 0);
    shoot(s, 200, 340, 200, 300, 500);
    let rode = false;
    for (let i = 0; i < 0.5 / STEP; i++) {
      s.update(STEP, idle);
      rode ||= !!s.riding;
    }
    expect(rode).toBe(false);
    expect(s.ball.vy).toBeGreaterThan(0);
  });

  test('deux rampes enchaînées rapportent plus', () => {
    const s = sectionSession(testRamp(500), 0);
    const ramp = s.runtime.entities.find((e) => e instanceof Ramp) as Ramp;
    const score: number[] = [];
    for (let k = 0; k < 2; k++) {
      const before = s.run.score;
      ramp.rest = 0;
      shoot(s, 200, 420, 200, 300, 1100);
      for (let i = 0; i < 2 / STEP && (s.riding || i < 10); i++) s.update(STEP, idle);
      score.push(s.run.score - before);
    }
    expect(s.rampChain).toBe(2);
    expect(score[1]!).toBeGreaterThan(score[0]!);
  });
});

describe('rampes et secrets : placement dans les niveaux', () => {
  test.each(playable.map((l) => [l.id, l] as const))('%s', (_id, level) => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.37);
    const def = level.load!();
    const bad: string[] = [];
    def.sections.forEach((_sec, si) => {
      const probe = sectionSession(def, si);
      const rooms = probe.runtime.rooms.filter((r) => r.sectionIndex === si);
      for (const e of probe.runtime.entities) {
        const room = rooms.find((r) => r.index === e.room);
        if (!room) continue;
        const oy = room.originY;
        if (e instanceof Ramp) {
          const label = `rampe ${e.id ?? ''} salle ${room.def.id} (${e.x},${e.y - oy})`;
          const ex = e.exit;
          if (ex.x < 36 || ex.x > 364 || ex.y - oy < 24 || ex.y - oy > 540) bad.push(`${label} : sortie hors du plateau`);
          for (const st of probe.runtime.statics)
            if (st.room === room.index && segDist(ex.x, ex.y, st) < 18) bad.push(`${label} : sortie contre un mur`);
          // Atteignable d'un tir de flipper.
          let ok = false;
          for (const p of shots(oy)) {
            for (const off of [0, -12, 12]) {
              const s = sectionSession(def, si);
              const r = s.runtime.entities.find((x) => x instanceof Ramp && x.x === e.x && x.y === e.y) as Ramp;
              shoot(s, p.x, p.y, r.x + off, r.y, 1450);
              for (let i = 0; i < 1.2 / STEP && !ok; i++) {
                s.update(STEP, idle);
                if (s.riding?.ramp === r) ok = true;
              }
              if (ok) break;
            }
            if (ok) break;
          }
          if (!ok) bad.push(`${label} : aucun tir de flipper n'y entre`);
          // Après la sortie, le boulet redescend (ou change de salle).
          const s = sectionSession(def, si);
          const r = s.runtime.entities.find((x) => x instanceof Ramp && x.x === e.x && x.y === e.y) as Ramp;
          const b = s.ball;
          b.x = r.x;
          b.y = r.y;
          b.vx = Math.cos(r.entry) * 1000;
          b.vy = Math.sin(r.entry) * 1000;
          b.frozen = false;
          (s as unknown as { rampShot(r: Ramp): void }).rampShot(r);
          let down = false;
          for (let i = 0; i < 25 / STEP && !down; i++) {
            s.update(STEP, idle);
            down = !s.riding && (s.status !== 'playing' || b.y - oy > 560 || s.currentRoom !== room.index);
          }
          if (!down) bad.push(`${label} : le boulet ne redescend pas après la sortie (${b.x.toFixed(0)},${(b.y - oy).toFixed(0)})`);
        }
        if (e instanceof Target && e.variant === 'secret') {
          const label = `secret ${e.id} salle ${room.def.id}`;
          const door = probe.runtime.entities.find(
            (d): d is Door => d instanceof Door && d.secret && !!probe.runtime.puzzles.get(d.puzzle)?.owns(e.id),
          );
          if (!door) bad.push(`${label} : aucun passage dérobé relié`);
          else if (room.def.exit && (door.x < 200) === (room.def.exit.side === 'left'))
            bad.push(`${label} : le recoin bouche la sortie du plafond`);
          let ok = false;
          for (const p of shots(oy)) {
            for (const off of [0, -8, 8]) {
              const s = sectionSession(def, si);
              const t = s.runtime.entities.find((x) => x instanceof Target && x.id === e.id) as Target;
              shoot(s, p.x, p.y, t.x + off, t.y, 1450);
              for (let i = 0; i < 1.2 / STEP && !ok; i++) {
                s.update(STEP, idle);
                if (t.lit) ok = true;
              }
              if (ok) break;
            }
            if (ok) break;
          }
          if (!ok) bad.push(`${label} : aucun tir de flipper ne le touche`);
        }
      }
    });
    spy.mockRestore();
    expect(bad).toEqual([]);
  }, 120_000);
});

function segDist(px: number, py: number, s: { ax: number; ay: number; bx: number; by: number }): number {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - s.ax - dx * t, py - s.ay - dy * t);
}
