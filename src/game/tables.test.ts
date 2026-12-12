/**
 * Tables lisibles (docs/refonte.md) : peu d'objets par salle, une seule
 * plaque, rien qui se chevauche, et les bornes de séquence une à une.
 */
import { describe, expect, test } from 'vitest';
import { allLevels } from '../data/worlds';
import type { ElementDef, LevelDef } from '../data/types';
import { Target } from './entities';
import { GameSession, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };
const playable = allLevels()
  .map((e) => e.level)
  .filter((l) => l.load);

/** Objets au plus par salle (hors murs, parois, portes, portail, plaques et pièces). */
export const MAX_ITEMS = 7;
const FIXTURES = new Set(['wall', 'crackedWall', 'door', 'portal', 'hint', 'coins', 'jar', 'boss']);
// Une simple bouche de sortie de tuyau mural est un trou dans le mur, pas un objet.
const items = (els: ElementDef[]) => els.filter((e) => !FIXTURES.has(e.type) && !(e.type === 'wallPipe' && e.mode === 'open' && !e.to));

/** Rayon occupé par un objet rond (approximatif, pour l'espacement). */
function radius(e: ElementDef): number | null {
  switch (e.type) {
    case 'bumper':
      return e.r ?? 22;
    case 'target':
      return 16;
    case 'cage':
      return 24;
    case 'jar':
      return 16;
    case 'portal':
      return 26;
    case 'gear':
      return e.r ?? 70;
    default:
      return null;
  }
}

describe('tables : placement', () => {
  test.each(playable.map((l) => [l.id, l] as const))('%s', (_id, level) => {
    const def = level.load!();
    const bad: string[] = [];
    for (const sec of def.sections)
      for (const room of sec.rooms) {
        const n = items(room.elements).length;
        if (n > MAX_ITEMS) bad.push(`salle ${room.id} : ${n} objets`);
        if (room.elements.filter((e) => e.type === 'hint').length > 1) bad.push(`salle ${room.id} : plusieurs plaques`);
        for (const e of room.elements) if (e.type === 'hint' && e.text.length > 24) bad.push(`salle ${room.id} : plaque trop longue (${e.text})`);
        const round = room.elements.flatMap((e) => {
          const r = radius(e);
          return r !== null && 'x' in e && 'y' in e && e.x !== undefined && e.y !== undefined ? [{ e, r, x: e.x, y: e.y }] : [];
        });
        for (const a of round) {
          // Un engrenage centré sur un bord est à moitié dehors : c'est voulu.
          const onEdge = a.e.type === 'gear' && (a.x <= 20 || a.x >= 380);
          if (!onEdge && (a.x - a.r < 22 || a.x + a.r > 378 || a.y - a.r < 22 || a.y + a.r > 500)) bad.push(`salle ${room.id} : ${a.e.type} hors du plateau`);
          for (const b of round)
            if (a !== b && a.x <= b.x && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 8)
              bad.push(`salle ${room.id} : ${a.e.type} (${a.x},${a.y}) trop près de ${b.e.type} (${b.x},${b.y})`);
        }
      }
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
