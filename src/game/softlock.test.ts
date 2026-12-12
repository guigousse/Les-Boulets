/**
 * Anti-blocage : dans chaque salle de chaque niveau jouable, le boulet lâché
 * n'importe où (sans toucher aux flippers) finit toujours par redescendre vers
 * les flippers, changer de salle ou terminer le niveau. Et le couloir d'entrée
 * ne le relance jamais en boucle contre un obstacle.
 */
import { describe, expect, test, vi } from 'vitest';
import { allLevels } from '../data/worlds';
import type { LevelDef } from '../data/types';
import { GameSession, STEP } from './session';

const playable = allLevels()
  .map((e) => e.level)
  .filter((l) => l.load);

function sectionSession(def: LevelDef, si: number): GameSession {
  const s = new GameSession(def);
  (s as unknown as { build(n: number, f: Set<string>): void }).build(si, new Set());
  return s;
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

describe('aucun blocage du boulet', () => {
  test.each(playable.map((l) => [l.id, l] as const))('%s : le boulet lâché partout finit par redescendre', (_id, level) => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.37);
    const def = level.load!();
    const bad: string[] = [];
    def.sections.forEach((_sec, si) => {
      const probe = sectionSession(def, si);
      for (const r of probe.runtime.rooms) {
        if (r.sectionIndex !== si) continue;
        for (let x = 80; x <= 320; x += 40)
          for (let y = 80; y <= 440; y += 60) {
            const wy = r.originY + y;
            const near =
              probe.runtime.entities.some((e) => e.room === r.index && Math.hypot(e.x - x, e.y - wy) < 45) ||
              probe.runtime.statics.some((st) => st.room === r.index && segDist(x, wy, st.ax, st.ay, st.bx, st.by) < 20);
            if (near) continue;
            const s = sectionSession(def, si);
            const b = s.ball;
            s.spawnTimer = 0;
            s.cannon = null;
            b.frozen = false;
            b.x = x;
            b.y = wy;
            b.vx = b.vy = 0;
            let ok = false;
            for (let i = 0; i < 25 / STEP && !ok; i++) {
              const eject = ((!!s.spinning && s.spinning.t > 1) || (!!s.geared && s.geared.t > 0.5 && s.canEjectGear())) && i % 2 === 0;
              s.update(STEP, { left: false, right: false, nudge: eject });
              ok = s.status !== 'playing' || b.y - r.originY > 560 || s.currentRoom !== r.index;
            }
            if (!ok) bad.push(`section ${si} salle ${r.index} (${x},${y}) → (${b.x.toFixed(0)},${(b.y - r.originY).toFixed(0)})`);
          }
      }
    });
    spy.mockRestore();
    if (bad.length) console.log(`BLOQUÉ ${def.id}\n  ${bad.join('\n  ')}`);
    expect(bad).toEqual([]);
  }, 120_000);

  test.each(playable.map((l) => [l.id, l] as const))('%s : le couloir d’entrée ne relance pas le boulet en boucle', (_id, level) => {
    const def = level.load!();
    const bad: string[] = [];
    def.sections.forEach((_sec, si) => {
      for (const r of sectionSession(def, si).runtime.rooms) {
        if (r.sectionIndex !== si || !r.entry) continue;
        for (const vy of [-700, -1100, -1600]) {
          const s = sectionSession(def, si);
          const cx = r.entry === 'left' ? 40 : 360;
          const b = s.ball;
          s.spawnTimer = 0;
          s.cannon = null;
          b.frozen = false;
          b.x = cx;
          b.y = r.originY + 660;
          b.vx = 0;
          b.vy = vy;
          let back = 0;
          let above = false;
          for (let i = 0; i < 20 / STEP && s.status === 'playing'; i++) {
            s.update(STEP, { left: false, right: false, nudge: false });
            const ly = b.y - r.originY;
            // Repasser par une autre salle (trou central, puis couloir) est
            // le circuit normal de la table, pas un rebond en boucle.
            if (s.currentRoom !== r.index) {
              back = 0;
              above = false;
            }
            if (ly < 460) above = true;
            if (above && Math.abs(b.x - cx) < 22 && ly > 500 && ly < 700) {
              back++;
              above = false;
            }
          }
          if (back >= 3) bad.push(`section ${si} salle ${r.index} (vy ${vy}) : ${back} retours dans le couloir`);
        }
      }
    });
    expect(bad).toEqual([]);
  }, 60_000);
});
