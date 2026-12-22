import { describe, expect, it } from 'vitest';
import { WORLDS } from '../data/worlds';
import { LevelRuntime } from '../game/level-runtime';
import { solidsOf } from './scenery';
import { World3D } from './world3d';
import GLYPHS from './glyphs.json';
import { lines } from './title';
import { areaOf, inter } from './volumes';

describe('Volumes 3D', () => {
  const levels = WORLDS.flatMap((w) => w.levels.filter((l) => l.load));
  it.each(levels.map((l) => [l.id, l] as const))('%s : aucun volume fixe ne se chevauche', async (_id, l) => {
    const s = solidsOf(new LevelRuntime(await l.load!()));
    const parts = { rails: s.rails, lava: s.lava, slings: s.slings, walls: s.walls };
    const names = Object.keys(parts) as (keyof typeof parts)[];
    expect(areaOf(s.rails)).toBeGreaterThan(1000);
    for (const a of names) for (const b of names) if (a < b) expect(areaOf(inter(parts[a], parts[b])), `${a} / ${b}`).toBeLessThan(2);
  });
});

describe('Couverture 3D', () => {
  it.each(WORLDS.flatMap((w) => w.levels.filter((l) => l.load).map((l) => [l.id, l] as const)))('%s : chaque objet a son modèle', (_id, l) => {
    expect(World3D.supports(new LevelRuntime(l.load!()))).toBe(true);
  });
});

describe('Consignes 3D', () => {
  const hints = WORLDS.flatMap((w) => w.levels.filter((l) => l.load).flatMap((l) => new LevelRuntime(l.load!()).hints.map((h) => h.text)));
  it('toutes les lettres existent dans la police', () => {
    const missing = new Set(hints.flatMap((t) => [...t]).filter((c) => !(c in GLYPHS)));
    expect([...missing]).toEqual([]);
  });
  it('une consigne tient sur deux lignes sans perdre un mot', () => {
    for (const t of hints) {
      expect(lines(t).join(' ')).toBe(t);
      expect(lines(t).length).toBeLessThan(3);
    }
  });
});
