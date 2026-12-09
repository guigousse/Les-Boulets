import { level1 } from './aztec/level1';
import { level2 } from './aztec/level2';
import { level5Boss } from './aztec/level5-boss';
import { KNIGHTS } from './knights';
import type { ElementDef, LevelDef } from './types';
import { WORLDS, playableOrder } from './worlds';
import { BOSS_DEFEATED, LevelRuntime } from '../game/level-runtime';

function elements(def: LevelDef): ElementDef[] {
  return def.sections.flatMap((s) => s.rooms.flatMap((r) => r.elements));
}

/** Vérifications communes à tout niveau jouable. */
function validate(def: LevelDef): void {
  const puzzles = new Set(def.sections.flatMap((s) => (s.puzzles ?? []).map((p) => p.id)));
  puzzles.add(BOSS_DEFEATED);
  const targets = new Set(elements(def).flatMap((e) => (e.type === 'target' ? [e.id] : [])));
  for (const s of def.sections) {
    for (const p of s.puzzles ?? []) for (const t of p.targets) expect(targets, `${p.id} → ${t}`).toContain(t);
  }
  const rooms = def.sections.flatMap((s) => s.rooms);
  const sluices = new Set(elements(def).flatMap((e) => (e.type === 'sluice' ? [e.id] : [])));
  rooms.forEach((r, i) => {
    if (r.exit) {
      expect(i, `${r.id} a une sortie mais aucune salle au-dessus`).toBeLessThan(rooms.length - 1);
      if (r.exit.requires) expect(puzzles).toContain(r.exit.requires);
    }
    for (const e of r.elements) {
      if (e.type === 'door') expect(puzzles).toContain(e.puzzle);
      if (e.type === 'portal' && e.requires) expect(puzzles).toContain(e.requires);
      if (e.type === 'current') {
        expect(e.x).toBeGreaterThanOrEqual(20);
        expect(e.x + e.w).toBeLessThanOrEqual(380);
        expect(e.y).toBeGreaterThanOrEqual(20);
        if (e.sluice) expect(sluices).toContain(e.sluice);
      } else if ('x' in e && 'y' in e) {
        expect(e.x).toBeGreaterThan(20);
        expect(e.x).toBeLessThan(380);
        expect(e.y).toBeGreaterThan(20);
        expect(e.y).toBeLessThan(560);
      }
    }
  });
  const last = rooms[rooms.length - 1]!;
  expect(last.exit).toBeUndefined();
  expect(last.elements.some((e) => e.type === 'portal')).toBe(true);
  for (const s of def.sections) expect(s.rooms[0]!.spawn, `${s.id} : point d'apparition`).toBeDefined();
}

describe('Monde 1 — Niveau 1', () => {
  const def = level1();

  test('4 sections, 3 checkpoints, 4 boulets', () => {
    expect(def.sections).toHaveLength(4);
    expect(def.sections.filter((s) => s.checkpoint)).toHaveLength(3);
    const rt = new LevelRuntime(def);
    expect(rt.totalBoulets).toBe(4);
  });

  test('tutoriel : une mécanique de plus par section', () => {
    const types = def.sections.map((sec) => new Set(sec.rooms.flatMap((r) => r.elements.map((e) => e.type))));
    expect(types[0]!.has('target')).toBe(false);
    expect(types[0]!.has('totem')).toBe(false);
    expect(types[1]!.has('target')).toBe(true);
    expect(def.sections[2]!.kind).toBe('ascent');
    expect(def.sections[2]!.rooms.map((r) => r.label)).toEqual(['3A', '3B']);
    expect(types[2]!.has('crackedWall')).toBe(true);
    for (const sec of def.sections) expect(sec.rooms.some((r) => r.elements.some((e) => e.type === 'hint'))).toBe(true);
  });

  test('énigmes : 3 Glyphes-Soleils, puis 3 Flammes chronométrées', () => {
    const all = def.sections.flatMap((s) => s.puzzles ?? []);
    expect(all.find((p) => p.id === 'p-soleils')?.targets).toHaveLength(3);
    const fl = all.find((p) => p.id === 'p-flammes');
    expect(fl?.kind === 'timed' && fl.targets.length === 3).toBe(true);
  });

  test('définition cohérente', () => validate(def));

  test('empilement : chaque couloir d’entrée prolonge l’ouverture du dessous', () => {
    const rt = new LevelRuntime(def);
    rt.rooms.forEach((r, i) => {
      const below = rt.rooms[i - 1];
      expect(r.entry).toBe(below?.def.exit?.side);
      expect(r.isBase).toBe(!below || below.sectionIndex !== r.sectionIndex);
    });
  });
});

describe('Monde 1 — Niveau 2 : courants et vannes', () => {
  const def = level2();
  test('définition cohérente, 4 boulets, 3 checkpoints', () => {
    validate(def);
    expect(new LevelRuntime(def).totalBoulets).toBe(4);
    expect(def.sections.filter((s) => s.checkpoint)).toHaveLength(3);
  });
  test('la mécanique arrive progressivement : courant seul, puis vanne', () => {
    const first = def.sections[0]!.rooms.flatMap((r) => r.elements);
    expect(first.some((e) => e.type === 'current')).toBe(true);
    expect(first.some((e) => e.type === 'sluice')).toBe(false);
    expect(def.sections[1]!.rooms.flatMap((r) => r.elements).some((e) => e.type === 'sluice')).toBe(true);
  });
  test('une vanne inverse le courant qu’elle commande', () => {
    const rt = new LevelRuntime(def);
    const c = rt.currents.find((c) => c.sluice === 'vanne-canal')!;
    expect(rt.currentDir(c)).toBe('left');
    rt.toggleSluice('vanne-canal');
    expect(rt.currentDir(c)).toBe('right');
  });
});

describe('boss et registre des mondes', () => {
  test('le boss du niveau 5 est cohérent et libère un chevalier existant', () => {
    const def = level5Boss();
    validate(def);
    const boss = elements(def).find((e) => e.type === 'boss');
    expect(boss?.type === 'boss' && KNIGHTS.some((k) => k.id === boss.boss.rewardKnight)).toBe(true);
  });

  test('5 mondes de 5 niveaux, jusqu’à l’univers futuriste, boss en 5e position', () => {
    expect(WORLDS).toHaveLength(5);
    expect(WORLDS[0]!.id).toBe('aztec');
    expect(WORLDS[4]!.id).toBe('future');
    for (const w of WORLDS) {
      expect(w.levels).toHaveLength(5);
      expect(w.levels[4]!.isBoss).toBe(true);
    }
    expect(playableOrder()).toEqual(['aztec-1', 'aztec-2', 'aztec-5']);
  });
});
