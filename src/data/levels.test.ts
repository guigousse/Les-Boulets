import { level1 } from './aztec/level1';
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
  rooms.forEach((r, i) => {
    if (r.exit) {
      expect(i, `${r.id} a une sortie mais aucune salle au-dessus`).toBeLessThan(rooms.length - 1);
      if (r.exit.requires) expect(puzzles).toContain(r.exit.requires);
    }
    for (const e of r.elements) {
      if (e.type === 'door') expect(puzzles).toContain(e.puzzle);
      if (e.type === 'portal' && e.requires) expect(puzzles).toContain(e.requires);
      if ('x' in e && 'y' in e) {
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

  test('section 2 : ascension en 3 sous-zones à passages ouverts', () => {
    const s2 = def.sections[1]!;
    expect(s2.kind).toBe('ascent');
    expect(s2.rooms.map((r) => r.label)).toEqual(['2A', '2B', '2C']);
    expect(s2.rooms[0]!.exit?.requires).toBeUndefined();
    expect(s2.rooms[1]!.exit?.requires).toBeUndefined();
  });

  test('énigmes : 3 Glyphes-Soleils, 2 Éclipses chronométrées, 4 Flammes chronométrées', () => {
    const all = def.sections.flatMap((s) => s.puzzles ?? []);
    expect(all.find((p) => p.id === 'p-soleils')?.targets).toHaveLength(3);
    const ecl = all.find((p) => p.id === 'p-eclipses');
    expect(ecl?.kind === 'timed' && ecl.targets.length === 2).toBe(true);
    const fl = all.find((p) => p.id === 'p-flammes');
    expect(fl?.kind === 'timed' && fl.targets.length === 4).toBe(true);
  });

  test('ennemis présents : Totems, Brouilleurs, Porteur de Bouclier', () => {
    const kinds = elements(def).map((e) => e.type);
    expect(kinds.filter((k) => k === 'totem').length).toBeGreaterThanOrEqual(2);
    expect(kinds).toContain('jammer');
    expect(kinds).toContain('shieldBearer');
    expect(kinds).toContain('crackedWall');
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
    expect(playableOrder()).toEqual(['aztec-1', 'aztec-5']);
  });
});
