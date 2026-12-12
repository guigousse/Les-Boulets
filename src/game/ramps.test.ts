/**
 * Rampes, rails et boutons secrets : mécanique, puis vérification de chaque
 * placement dans les niveaux (atteignable d'un tir de flipper, sortie dégagée,
 * pas de blocage après la sortie, passage dérobé relié au bouton).
 */
import { describe, expect, test, vi } from 'vitest';
import { allLevels } from '../data/worlds';
import type { LevelDef } from '../data/types';
import { Door, Lever, Ramp, Target } from './entities';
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
          const open = (s: GameSession): Ramp => {
            const r = s.runtime.entities.find((x) => x instanceof Ramp && x.x === e.x && x.y === e.y) as Ramp;
            if (r.requires) s.runtime.puzzles.get(r.requires)!.forceSolve();
            return r;
          };
          e.routes.forEach((route, ri) => {
            const tag = e.routes.length > 1 ? `${label} voie ${ri ? 'bis' : 'principale'}` : label;
            const n = route.path.length;
            const ex = { x: route.path[n - 2]!, y: route.path[n - 1]! };
            // La sortie peut être dans une salle du dessus (rampe express).
            const at = probe.runtime.roomAt(ex.y);
            const ly = ex.y - at.originY;
            if (ex.x < 36 || ex.x > 364 || ly < 24 || ly > 540) bad.push(`${tag} : sortie hors du plateau`);
            for (const st of probe.runtime.statics) if (st.room === at.index && segDist(ex.x, ex.y, st) < 18) bad.push(`${tag} : sortie contre un mur`);
            for (const c of probe.runtime.world.colliders)
              if (c.kind === 'circle' && !c.sensor && Math.hypot(ex.x - c.x, ex.y - c.y) < c.r + 24) bad.push(`${tag} : sortie (${ex.x.toFixed(0)},${ly.toFixed(0)}) sur un élément (${c.x.toFixed(0)},${(c.y - at.originY).toFixed(0)} r${c.r})`);
            // Après la sortie, le boulet redescend (ou change de salle).
            const s = sectionSession(def, si);
            const r = open(s);
            if (r.lever) s.runtime.levers.set(r.lever, ri === 1);
            const b = s.ball;
            b.x = r.x;
            b.y = r.y;
            b.vx = Math.cos(r.entry) * 1000;
            b.vy = Math.sin(r.entry) * 1000;
            b.frozen = false;
            (s as unknown as { rampShot(r: Ramp): void }).rampShot(r);
            if (s.riding?.route !== r.routes[ri]) bad.push(`${tag} : l'aiguillage ne choisit pas cette voie`);
            let down = false;
            for (let i = 0; i < 25 / STEP && !down; i++) {
              s.update(STEP, idle);
              const here = s.runtime.roomAt(b.y);
              down = !s.riding && (s.status !== 'playing' || b.y - here.originY > 560 || here.index !== room.index);
            }
            if (!down) bad.push(`${tag} : le boulet ne redescend pas après la sortie (${b.x.toFixed(0)},${(b.y - oy).toFixed(0)})`);
          });
          // Atteignable d'un tir de flipper (bouche ouverte).
          let ok = false;
          for (const p of shots(oy)) {
            for (const off of [0, -12, 12]) {
              const s = sectionSession(def, si);
              const r = open(s);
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
          // Bouche fermée : un tir rebondit, la rampe ne l'avale pas.
          if (e.requires) {
            const s = sectionSession(def, si);
            const r = s.runtime.entities.find((x) => x instanceof Ramp && x.x === e.x && x.y === e.y) as Ramp;
            const b = s.ball;
            b.x = r.x;
            b.y = r.y;
            b.vx = Math.cos(r.entry) * 1000;
            b.vy = Math.sin(r.entry) * 1000;
            b.frozen = false;
            (s as unknown as { rampShot(r: Ramp): void }).rampShot(r);
            if (s.riding) bad.push(`${label} : la rampe fermée avale le boulet`);
          }
          // Le levier de l'aiguillage se touche d'un tir.
          if (e.lever) {
            const lv = probe.runtime.entities.find((x): x is Lever => x instanceof Lever && x.id === e.lever);
            if (!lv) bad.push(`${label} : levier ${e.lever} absent`);
            else {
              let hit = false;
              for (const p of shots(oy)) {
                const s = sectionSession(def, si);
                shoot(s, p.x, p.y, lv.x, lv.y, 1450);
                for (let i = 0; i < 1.2 / STEP && !hit; i++) {
                  s.update(STEP, idle);
                  if (s.runtime.levers.get(e.lever)) hit = true;
                }
                if (hit) break;
              }
              if (!hit) bad.push(`${label} : aucun tir ne bascule le levier`);
            }
          }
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
    if (bad.length) console.log('BAD ' + level.id + ' ' + bad.join(' ; '));
    expect(bad).toEqual([]);
  }, 120_000);
});

function segDist(px: number, py: number, s: { ax: number; ay: number; bx: number; by: number }): number {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - s.ax - dx * t, py - s.ay - dy * t);
}
