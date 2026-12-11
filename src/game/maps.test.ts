/** Outil : plan coté de chaque niveau (MAP=1). Pas un vrai test. */
import { test } from 'vitest';
import { writeFileSync } from 'node:fs';
import { allLevels } from '../data/worlds';
import { GameSession } from './session';
import { ROOM_W, ROOM_H } from '../data/geometry';

test.runIf(process.env.MAP)('maps', () => {
  const out = process.env.MAP_OUT!;
  for (const { level } of allLevels()) {
    if (!level.load) continue;
    if (process.env.LV && !process.env.LV.split(',').includes(level.id)) continue;
    const def = level.load();
    const s = new GameSession(def);
    const rt = s.runtime;
    const rooms: { idx: number; si: number; id: string }[] = [];
    def.sections.forEach((sec, si) => sec.rooms.forEach((r) => rooms.push({ idx: rooms.length, si, id: r.id })));
    const parts: string[] = [];
    rooms.forEach((info, n) => {
      // Chaque salle reconstruite seule (la session ne bâtit que la section courante).
      (s as unknown as { build(n: number, f: Set<string>): void }).build(info.si, new Set());
      const r = s.runtime.rooms.find((x) => x.def.id === info.id)!;
      const oy = r.originY;
      const g: string[] = [];
      for (let y = 0; y <= ROOM_H; y += 50) g.push(`<line x1="0" y1="${y}" x2="${ROOM_W}" y2="${y}" stroke="${y % 100 ? '#333' : '#555'}" stroke-width="0.6"/><text x="2" y="${y - 2}" fill="#777" font-size="9">${y}</text>`);
      for (let x = 0; x <= ROOM_W; x += 50) g.push(`<line x1="${x}" y1="0" x2="${x}" y2="${ROOM_H}" stroke="${x % 100 ? '#333' : '#555'}" stroke-width="0.6"/><text x="${x + 2}" y="9" fill="#777" font-size="9">${x}</text>`);
      for (const c of s.runtime.world.colliders) {
        const cc = c as any;
        if (cc.kind === 'segment' && cc.ay >= oy - 5 && cc.ay <= oy + ROOM_H + 5)
          g.push(`<line x1="${cc.ax}" y1="${cc.ay - oy}" x2="${cc.bx}" y2="${cc.by - oy}" stroke="${cc.active === false ? '#844' : '#ddd'}" stroke-width="${Math.max(2, cc.thickness * 2)}" stroke-linecap="round"/>`);
      }
      for (const e of s.runtime.entities) {
        if (e.room !== r.index) continue;
        const ly = e.y - oy;
        const col = e.colliders[0] as any;
        const rad = col?.kind === 'circle' ? col.r : 8;
        if (col?.kind === 'segment') g.push(`<line x1="${col.ax}" y1="${col.ay - oy}" x2="${col.bx}" y2="${col.by - oy}" stroke="#f80" stroke-width="5"/>`);
        else g.push(`<circle cx="${e.x}" cy="${ly}" r="${rad}" fill="none" stroke="#f80" stroke-width="2"/>`);
        g.push(`<text x="${e.x + 6}" y="${ly - 4}" fill="#fc6" font-size="10">${e.kind}${(e as any).id ? ':' + (e as any).id : ''}</text>`);
      }
      for (const f of s.runtime.world.flippers) if (f.py > oy && f.py < oy + ROOM_H) g.push(`<line x1="${f.px}" y1="${f.py - oy}" x2="${f.px + Math.cos(f.angle) * f.length}" y2="${f.py - oy + Math.sin(f.angle) * f.length}" stroke="#4f4" stroke-width="10" stroke-linecap="round"/>`);
      const ex = r.def.exit ? ` exit:${r.def.exit.side}${r.def.exit.requires ? '(' + r.def.exit.requires + ')' : ''}` : '';
      parts.push(`<g transform="translate(${n * (ROOM_W + 20)},20)"><rect width="${ROOM_W}" height="${ROOM_H}" fill="#111"/>${g.join('')}</g><text x="${n * (ROOM_W + 20)}" y="14" fill="#fff" font-size="13">${info.id} (sec ${info.si})${ex}${r.entry ? ' entry:' + r.entry : ''}${r.isBase ? ' base' : ''}</text>`);
    });
    const W = rooms.length * (ROOM_W + 20);
    writeFileSync(`${out}/${level.id}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${ROOM_H + 30}" style="background:#000;font-family:sans-serif">${parts.join('')}</svg>`);
  }
});
