import { describe, expect, it } from 'vitest';
import type { ElementDef, LevelDef } from '../data/types';
import { LevelRuntime } from '../game/level-runtime';
import { exportLevel, exportRoom, flatRooms, importText, newLevel } from './model';
import { dragHandle, handlesFor } from './handles';
import { ERAS, PALETTE } from './palette';

describe('éditeur de niveaux', () => {
  it('chaque bloc du catalogue se construit dans le moteur, dans chaque ère', () => {
    for (const era of ERAS) {
      for (const item of PALETTE) {
        let n = 0;
        const els = item.make(era.id, 200, 300, (p) => `${p}-${++n}`);
        const def: LevelDef = {
          id: `${era.id}-test`,
          name: 't',
          parTime: 60,
          sections: [{ id: 's', name: 's', kind: 'puzzle', rooms: [{ id: '1', label: '', elements: els }] }],
        };
        expect(() => new LevelRuntime(def), `${era.id}/${item.key}`).not.toThrow();
        for (const e of els) expect(handlesFor(e).length, `${item.key} sans poignée`).toBeGreaterThan(0);
      }
    }
  });

  it('déplacer un mur déplace tous ses sommets ; un sommet seul bouge seul', () => {
    const wall: ElementDef = { type: 'wall', points: [100, 100, 200, 100] };
    const [move, p0] = handlesFor(wall);
    expect(dragHandle(wall, move!, move!.x + 10, move!.y + 20)).toEqual({ type: 'wall', points: [110, 120, 210, 120] });
    expect(dragHandle(wall, p0!, 50, 60)).toEqual({ type: 'wall', points: [50, 60, 200, 100] });
  });

  it('un tuyau mural colle au mur ou au plafond selon où on le lâche', () => {
    const pipe: ElementDef = { type: 'wallPipe', id: 'a', side: 'left', y: 300, mode: 'open' };
    const h = handlesFor(pipe)[0]!;
    expect(dragHandle(pipe, h, 350, 250)).toMatchObject({ side: 'right', y: 250 });
    const top = dragHandle(pipe, h, 180, 30) as Extract<ElementDef, { type: 'wallPipe' }>;
    expect(top.side).toBe('top');
    expect(top.x).toBe(180);
    expect(top.y).toBeUndefined();
  });

  it("l'export se relit à l'identique", () => {
    const room = {
      id: '3',
      label: "L'atelier",
      exit: { side: 'left' as const, requires: 'p1' },
      elements: [
        { type: 'bumper', x: 200, y: 300, r: 18 },
        { type: 'hint', x: 200, y: 440, text: "C'est ici", icon: 'steam' },
      ] as ElementDef[],
    };
    const puzzles = [{ id: 'p1', kind: 'all' as const, targets: ['a'] }];
    const d = newLevel('steam');
    d.level.sections[0]!.rooms[0] = room;
    d.level.sections[0]!.puzzles = puzzles;
    const text = exportRoom(d, flatRooms(d.level)[0]!);
    const back = importText(text);
    expect(back.room?.id).toBe('3');
    expect(back.room?.label).toBe("L'atelier");
    expect(back.room?.exit).toEqual(room.exit);
    expect(back.elements).toEqual(room.elements);
    expect(back.puzzles).toEqual(puzzles);
  });

  it('le niveau complet se relit à l\'identique', () => {
    const d = newLevel('egypt');
    d.level.sections[0]!.rooms[0]!.elements.push({ type: 'block', shape: 'triangle', x: 100, y: 200, w: 60, angle: 90 });
    d.level.sections[0]!.puzzles = [{ id: 'p', kind: 'timed', targets: ['a', 'b'], window: 12 }];
    const back = importText(exportLevel(d));
    expect(back.level?.sections).toEqual(d.level.sections);
  });
});
