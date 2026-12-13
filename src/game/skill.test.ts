/**
 * Audit d'adresse (pas un vrai test) : pour chaque salle, la part des tirs
 * précis (bille bloquée, frappe au centième) qui touchent chaque objectif, et
 * le temps qu'un joueur qui tape au hasard met à le toucher.
 * SKILL=1 SKILL_LEVEL=aztec-1 npx vitest run src/game/skill.test.ts
 */
import { test, vi } from 'vitest';
import { allLevels } from '../data/worlds';
import { ROOM_W } from '../data/geometry';
import { GameSession, STEP } from './session';
import { Target } from './entities';
import { shotMap, shotSummary } from './shots';
import type { LevelDef } from '../data/types';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Temps (s) que met un joueur au hasard à allumer chaque cible de la section (médiane). */
function randomTimes(def: LevelDef, section: number, seeds: number, limit: number): Record<string, number> {
  const times: Record<string, number[]> = {};
  for (let k = 0; k < seeds; k++) {
    const spy = vi.spyOn(Math, 'random').mockImplementation(seeded(11 + k));
    const rand = seeded(500 + k);
    const s = new GameSession(def);
    (s as unknown as { build(n: number, f: Set<string>): void }).build(section, new Set());
    s.run.balls = 99;
    // Départ de la section : la bille lâchée au point d'apparition.
    const base = s.runtime.rooms[s.currentRoom]!;
    s.spawnTimer = 0;
    s.cannon = null;
    s.ball.frozen = false;
    s.ball.x = base.def.spawn?.x ?? 200;
    s.ball.y = base.originY + (base.def.spawn?.y ?? 340);
    s.ball.vx = s.ball.vy = 0;
    const targets = s.runtime.entities.filter((e): e is Target => e instanceof Target && s.runtime.rooms[e.room]!.sectionIndex === section);
    const first: Record<string, number> = {};
    const hold = { l: 0, r: 0 };
    for (let i = 0; i < limit / STEP && s.status !== 'complete'; i++) {
      if (s.status === 'dead') break;
      const b = s.ball;
      const room = s.runtime.rooms[s.currentRoom]!;
      if (room.sectionIndex !== section) break;
      if (b.y - room.originY > 520 && b.vy > -50) {
        if (b.x < ROOM_W / 2) hold.l = 10 + Math.floor(rand() * 8);
        else hold.r = 10 + Math.floor(rand() * 8);
      }
      let left = false, right = false;
      if (hold.l > 0) left = --hold.l < 14;
      if (hold.r > 0) right = --hold.r < 14;
      const launch = s.awaitingLaunch && s.cannon!.t > 0.5 && i % 2 === 0;
      s.update(STEP, { left, right, nudge: launch || (!s.awaitingLaunch && rand() < 0.002) });
      for (const t of targets) if (t.lit && first[t.id] === undefined) first[t.id] = i * STEP;
    }
    spy.mockRestore();
    for (const t of targets) (times[t.id] ??= []).push(first[t.id] ?? limit);
  }
  const med: Record<string, number> = {};
  for (const [id, v] of Object.entries(times)) {
    v.sort((a, b) => a - b);
    med[id] = Math.round(v[Math.floor(v.length / 2)]!);
  }
  return med;
}

test.runIf(process.env.SKILL)('adresse', () => {
  const rows: string[] = [];
  for (const { level } of allLevels()) {
    if (!level.load || !level.id.startsWith(process.env.SKILL_LEVEL ?? '')) continue;
    const def = level.load();
    rows.push(`— ${def.id} ${def.name}`);
    const probe = new GameSession(def);
    def.sections.forEach((sec, si) => {
      const rnd = randomTimes(def, si, Number(process.env.SKILL_N ?? 5), 120);
      const base = probe.runtime.sections[si]!.baseRoom;
      sec.rooms.forEach((r, k) => {
        const sum = shotSummary(shotMap(def, si, base + k, 0.01));
        rows.push(`  ${sec.name} / ${r.id} : tirs précis ${JSON.stringify(sum)}`);
      });
      rows.push(`    hasard (s, médiane) ${JSON.stringify(rnd)}`);
    });
  }
  console.log(rows.join('\n'));
}, 900_000);
