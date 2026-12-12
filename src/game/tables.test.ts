/**
 * Tables lisibles (docs/refonte.md) : peu d'objets par salle, une seule
 * plaque, rien qui se chevauche, et les bornes de séquence une à une.
 */
import { describe, expect, test } from 'vitest';
import { allLevels } from '../data/worlds';
import type { LevelDef } from '../data/types';
import { roomProblems } from '../data/room-rules';
import { Target } from './entities';
import { GameSession, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };
const playable = allLevels()
  .map((e) => e.level)
  .filter((l) => l.load);

describe('tables : placement', () => {
  test.each(playable.map((l) => [l.id, l] as const))('%s', (_id, level) => {
    const def = level.load!();
    const bad: string[] = [];
    for (const sec of def.sections) for (const room of sec.rooms) bad.push(...roomProblems(room));
    if (bad.length) console.log(`BAD ${def.id}\n  ${bad.join('\n  ')}`);
    expect(bad).toEqual([]);
  });
});

describe('séquences : une borne à la fois', () => {
  test('seule la borne attendue est visible ; touchée, elle disparaît et la suivante surgit', () => {
    const def: LevelDef = {
      id: 'test-seq',
      name: 'Séquence',
      parTime: 60,
      sections: [
        {
          id: 's',
          name: 's',
          kind: 'puzzle',
          puzzles: [{ id: 'p', kind: 'sequence', targets: ['a', 'b', 'c'] }],
          rooms: [
            {
              id: '1',
              label: '1',
              spawn: { x: 200, y: 330 },
              elements: [
                { type: 'portal', x: 200, y: 80, requires: 'p' },
                { type: 'target', id: 'a', x: 100, y: 200, variant: 'node' },
                { type: 'target', id: 'b', x: 200, y: 200, variant: 'node' },
                { type: 'target', id: 'c', x: 300, y: 200, variant: 'node' },
              ],
            },
          ],
        },
      ],
    };
    const s = new GameSession(def);
    const p = [...s.runtime.puzzles.values()].find((q) => q.def.kind === 'sequence')!;
    const bornes = () => s.runtime.entities.filter((e): e is Target => e instanceof Target && p.owns(e.id));
    const visible = () => bornes().filter((t) => !t.hidden).map((t) => t.id);
    expect(visible()).toEqual(['a']);
    for (const t of bornes()) expect(t.colliders.map((c) => c.active), t.id).toEqual(t.colliders.map(() => !t.hidden));
    for (let i = 0; i < 3; i++) {
      const t = bornes().find((x) => x.id === p.def.targets[i])!;
      t.onHit({} as never, (s as unknown as { hooks: never }).hooks);
      s.update(STEP, idle);
      expect(t.hidden).toBe(true);
      expect(visible()).toEqual(i < 2 ? [p.def.targets[i + 1]] : []);
    }
    expect(p.solved).toBe(true);
  });
});
