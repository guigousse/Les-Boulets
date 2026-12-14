/**
 * Passages entre sections : sur le côté, la trappe se referme derrière le
 * boulet ; au centre, il remonte entre les flippers de la salle du dessus.
 */
import { describe, expect, test } from 'vitest';
import { GameSession, STEP } from './session';
import { level1 } from '../data/aztec/level1';
import { ExitGate, SectionPassage } from './entities';
import type { LevelDef, RoomDef } from '../data/types';

const idle = { left: false, right: false, nudge: false };

function launch(s: GameSession, x: number, y: number, vy: number): void {
  const b = s.ball;
  b.frozen = false;
  s.spawnTimer = 0;
  s.cannon = null;
  b.x = x;
  b.y = y;
  b.vx = 0;
  b.vy = vy;
}

describe('passages entre sections', () => {
  test('sur le côté : la trappe se referme et la porte du dessous est scellée', () => {
    const s = new GameSession(level1());
    for (const p of s.runtime.puzzles.values()) p.forceSolve();
    const passage = s.runtime.rooms[1]!.passage!;
    expect(passage.side).toBe('right');
    expect(passage.sealed).toBe(false);
    expect(passage.door!.active).toBe(false);
    launch(s, 360, 200, -1100);
    for (let i = 0; i < 120; i++) s.update(STEP, idle);
    expect(s.currentSection).toBe(1);
    expect(passage.sealed).toBe(true);
    expect(passage.door!.active).toBe(true);
    expect(passage.gate!.sealed).toBe(true);
    // Le boulet ne redescend plus jamais dans la section d'avant.
    for (let i = 0; i < 2000; i++) {
      s.update(STEP, idle);
      expect(s.runtime.rooms[s.currentRoom]!.sectionIndex).toBeGreaterThanOrEqual(1);
    }
  });

  test('reprise au checkpoint : le passage de la section est déjà refermé', () => {
    const s = new GameSession(level1(), undefined, { startSection: 1 });
    expect(s.runtime.rooms.find((r) => r.sectionIndex === 1 && r.isBase)!.passage!.sealed).toBe(true);
  });

  test('au centre : le boulet remonte entre les flippers, puis la vidange reprend', () => {
    const room = (id: string, exit?: RoomDef['exit']): RoomDef => ({ id, label: id, exit, spawn: { x: 200, y: 340 }, elements: [] });
    const def: LevelDef = {
      id: 'aztec-test',
      name: 'Test',
      parTime: 100,
      sections: [
        { id: 's1', name: 'A', kind: 'puzzle', rooms: [room('1A', { side: 'center' })] },
        { id: 's2', name: 'B', kind: 'puzzle', checkpoint: true, rooms: [room('2A')] },
      ],
    };
    const s = new GameSession(def);
    const passage = s.runtime.rooms[1]!.passage!;
    expect(passage.side).toBe('center');
    launch(s, 200, 150, -900);
    let drains = 0;
    for (let i = 0; i < 60; i++) {
      s.update(STEP, idle);
      drains = Math.max(drains, s.run.drains);
    }
    expect(drains).toBe(0);
    expect(s.currentSection).toBe(1);
    expect(passage.sealed).toBe(true);
    expect(s.runtime.entities.find((e): e is ExitGate => e instanceof ExitGate)!.sealed).toBe(true);
    // Retombé entre les flippers, le boulet est perdu comme dans toute salle de base.
    for (let i = 0; i < 400; i++) s.update(STEP, idle);
    expect(s.run.drains).toBe(1);
    expect(s.runtime.entities.filter((e) => e instanceof SectionPassage)).toHaveLength(1);
  });
});
