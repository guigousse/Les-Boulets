/**
 * Tables lisibles : bornes de séquence une à une, ennemis d'ère dégagés,
 * salles pas trop chargées, pas de secrets pour l'instant.
 */
import { describe, expect, test } from 'vitest';
import { allLevels } from '../data/worlds';
import { itemCount, MAX_ITEMS } from '../data/features';
import { future3 } from '../data/future/level3';
import { Guard, Target } from './entities';
import { GameSession, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };
const playable = allLevels()
  .map((e) => e.level)
  .filter((l) => l.load);

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

describe('séquences : une borne à la fois', () => {
  test('seule la borne attendue est visible ; touchée, elle disparaît et la suivante surgit', () => {
    const s = new GameSession(future3());
    const p = [...s.runtime.puzzles.values()].find((q) => q.def.kind === 'sequence')!;
    const bornes = () => s.runtime.entities.filter((e): e is Target => e instanceof Target && p.owns(e.id));
    const visible = () => bornes().filter((t) => !t.hidden).map((t) => t.id);
    expect(visible()).toEqual([p.def.targets[0]]);
    for (const t of bornes()) expect(t.colliders.map((c) => c.active), t.id).toEqual(t.colliders.map(() => !t.hidden));
    for (let i = 0; i < p.def.targets.length; i++) {
      const id = p.def.targets[i]!;
      const t = bornes().find((x) => x.id === id)!;
      t.onHit({} as never, (s as unknown as { hooks: never }).hooks);
      s.update(STEP, idle);
      expect(t.hidden).toBe(true);
      expect(visible()).toEqual(i + 1 < p.def.targets.length ? [p.def.targets[i + 1]] : []);
    }
    expect(p.solved).toBe(true);
  });
});

describe('tables : placement', () => {
  test.each(playable.map((l) => [l.id, l] as const))('%s', (_id, level) => {
    const def = level.load!();
    const bad: string[] = [];
    for (const sec of def.sections)
      for (const room of sec.rooms) {
        if (itemCount(room.elements) > MAX_ITEMS) bad.push(`salle ${room.id} : ${itemCount(room.elements)} objets`);
        for (const e of room.elements) {
          if (e.type === 'target' && e.variant === 'secret') bad.push(`secret ${e.id}`);
          if (e.type === 'door' && e.secret) bad.push(`passage secret salle ${room.id}`);
        }
        if (room.elements.filter((e) => e.type === 'ramp').length > 1) bad.push(`salle ${room.id} : plusieurs rampes`);
        if (room.elements.some((e) => e.type === 'ramp') && room.elements.some((e) => e.type === 'redCoin')) bad.push(`salle ${room.id} : rampe et pièce rouge`);
      }
    const ramps = def.sections.flatMap((s) => s.rooms).flatMap((r) => r.elements).filter((e) => e.type === 'ramp').length;
    expect(ramps, 'une rampe par niveau au plus').toBeLessThanOrEqual(1);
    // Ennemis d'ère : leur patrouille ne frôle aucun autre élément.
    def.sections.forEach((_sec, si) => {
      const s = new GameSession(def);
      (s as unknown as { build(n: number, f: Set<string>): void }).build(si, new Set());
      for (const g of s.runtime.entities) {
        if (!(g instanceof Guard) || !/^foe-/.test(g.id)) continue;
        const a = g.x - g.dx;
        const b = g.x + g.dx;
        for (const c of s.runtime.world.colliders) {
          if (c.owner === g) continue;
          if (c.kind === 'circle' && segDist(c.x, c.y, a, g.y, b, g.y) < c.r + 19 + 28) bad.push(`${g.id} frôle un élément (${c.x.toFixed(0)},${c.y.toFixed(0)})`);
          if (c.kind === 'segment' && Math.min(segDist(a, g.y, c.ax, c.ay, c.bx, c.by), segDist(b, g.y, c.ax, c.ay, c.bx, c.by), segDist(c.ax, c.ay, a, g.y, b, g.y), segDist(c.bx, c.by, a, g.y, b, g.y)) < 19 + 24 + c.thickness)
            bad.push(`${g.id} frôle un mur`);
        }
      }
    });
    if (bad.length) console.log(`BAD ${def.id}\n  ${bad.join('\n  ')}`);
    expect(bad).toEqual([]);
  });

  test('les ennemis arrivent avec l’Égypte et gagnent des PV d’ère en ère', () => {
    const hp = (era: string) =>
      playable
        .filter((l) => l.id.startsWith(era))
        .flatMap((l) => l.load!().sections.flatMap((s) => s.rooms).flatMap((r) => r.elements))
        // Les sbires d'un boss (qui se relèvent) ne comptent pas : ce sont des verrous, pas des ennemis.
        .flatMap((e) => (e.type === 'guard' && !e.respawn ? [e.hp ?? 6] : []));
    expect(hp('aztec')).toEqual([]);
    const egypt = hp('egypt');
    const steam = hp('steam');
    const future = hp('future');
    expect(egypt.length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...egypt)).toBeLessThan(Math.min(...steam));
    expect(Math.max(...steam)).toBeLessThan(Math.min(...future));
  });
});
