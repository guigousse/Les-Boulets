import { describe, expect, it } from 'vitest';
import { WORLDS } from '../data/worlds';
import { LevelRuntime } from '../game/level-runtime';
import { solidsOf } from './scenery';
import { areaOf, inter } from './volumes';

describe('Volumes 3D', () => {
  const levels = WORLDS[0]!.levels.filter((l) => l.load);
  it.each(levels.map((l) => [l.id, l] as const))('%s : aucun volume fixe ne se chevauche', async (_id, l) => {
    const s = solidsOf(new LevelRuntime(await l.load!()));
    const parts = { rails: s.rails, lava: s.lava, slings: s.slings, walls: s.walls };
    const names = Object.keys(parts) as (keyof typeof parts)[];
    expect(areaOf(s.rails)).toBeGreaterThan(1000);
    for (const a of names) for (const b of names) if (a < b) expect(areaOf(inter(parts[a], parts[b])), `${a} / ${b}`).toBeLessThan(2);
  });
});
