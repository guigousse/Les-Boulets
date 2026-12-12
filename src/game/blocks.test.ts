import { describe, expect, it } from 'vitest';
import type { ElementDef, LevelDef } from '../data/types';
import { blockDistance, blockPolygon } from './blocks';
import { Block } from './entities';
import { GameSession, STEP } from './session';

const idle = { left: false, right: false, nudge: false };

function level(elements: ElementDef[]): LevelDef {
  return { id: 'egypt-test', name: 't', parTime: 60, sections: [{ id: 's', name: 's', kind: 'puzzle', rooms: [{ id: '1', label: '', elements }] }] };
}

describe('blocs de construction', () => {
  it('géométrie : contour tourné et distance signée', () => {
    const sq = { shape: 'square' as const, x: 100, y: 100, w: 40 };
    expect(blockPolygon(sq)).toEqual([80, 80, 120, 80, 120, 120, 80, 120]);
    expect(blockDistance(sq, 100, 100)).toBeLessThan(0);
    expect(blockDistance(sq, 130, 100)).toBeCloseTo(10);
    const tri = { shape: 'triangle' as const, x: 0, y: 0, w: 20, h: 20 };
    expect(blockPolygon(tri)!.length).toBe(6);
    expect(blockDistance({ shape: 'circle', x: 0, y: 0, w: 20 }, 15, 0)).toBeCloseTo(5);
  });

  it("un bloc plein arrête le boulet", () => {
    const s = new GameSession(level([{ type: 'block', shape: 'rect', x: 200, y: 300, w: 200, h: 30 }]));
    const b = s.ball;
    s.cannon = null;
    Object.assign(b, { x: 200, y: 200, vx: 0, vy: 600, frozen: false });
    for (let i = 0; i < 60; i++) s.update(STEP, idle);
    expect(b.y).toBeLessThan(290);
  });

  it('un bloc à éclipse avec levier se baisse quand le levier bascule', () => {
    const s = new GameSession(
      level([
        { type: 'phaseBlock', shape: 'square', x: 200, y: 300, w: 50, by: 'l' },
        { type: 'lever', id: 'l', x: 100, y: 400 },
      ]),
    );
    const blk = s.runtime.entities.find((e): e is Block => e instanceof Block)!;
    s.update(STEP, idle);
    expect(blk.solid).toBe(true);
    s.runtime.toggleLever('l');
    s.update(STEP, idle);
    expect(blk.solid).toBe(false);
    expect(blk.colliders.every((c) => !c.active)).toBe(true);
  });

  it('un bloc à éclipse sans levier alterne levé / baissé', () => {
    const s = new GameSession(level([{ type: 'phaseBlock', shape: 'circle', x: 200, y: 200, w: 40, period: 2, on: 1 }]));
    const blk = s.runtime.entities.find((e): e is Block => e instanceof Block)!;
    const seen = new Set<boolean>();
    for (let i = 0; i < Math.round(2.2 / STEP); i++) {
      s.update(STEP, idle);
      seen.add(blk.solid);
    }
    expect(seen).toEqual(new Set([true, false]));
  });
});
