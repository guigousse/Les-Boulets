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
  const targets = new Set(
    elements(def).flatMap((e) =>
      e.type === 'roamer'
        ? [e.id, ...(e.key ? [e.key] : [])]
        : e.type === 'target' || (e.type === 'ramp' && !!e.id) || e.type === 'sunGlyph' || e.type === 'guard' || e.type === 'automaton' || e.type === 'swordsman' || e.type === 'crossbow' || e.type === 'mage'
          ? [e.id]
          : [],
    ),
  );
  for (const s of def.sections) {
    for (const p of s.puzzles ?? []) for (const t of p.targets) expect(targets, `${p.id} → ${t}`).toContain(t);
  }
  const rooms = def.sections.flatMap((s) => s.rooms);
  const sluices = new Set(elements(def).flatMap((e) => (e.type === 'sluice' ? [e.id] : [])));
  rooms.forEach((r, i) => {
    if (r.exit) {
      expect(i, `${r.id} a une sortie mais aucune salle au-dessus`).toBeLessThan(rooms.length - 1);
      if (r.exit.requires) expect(puzzles).toContain(r.exit.requires);
      // Le passage central traverse la salle de base du dessus : il change de section.
      if (r.exit.side === 'center') {
        const s = def.sections.find((x) => x.rooms.includes(r))!;
        expect(s.rooms[s.rooms.length - 1], `${r.id} : passage central hors du sommet de section`).toBe(r);
      }
    }
    for (const e of r.elements) {
      if (e.type === 'door') expect(puzzles).toContain(e.puzzle);
      if (e.type === 'portal' && e.requires) expect(puzzles).toContain(e.requires);
      if (e.type === 'current' || e.type === 'quicksand') {
        expect(e.x).toBeGreaterThanOrEqual(20);
        expect(e.x + e.w).toBeLessThanOrEqual(380);
        expect(e.y).toBeGreaterThanOrEqual(20);
        if (e.type === 'current' && e.sluice) expect(sluices).toContain(e.sluice);
      } else if ('x' in e && 'y' in e) {
        // Un engrenage peut être centré sur un bord (à cheval sur le mur).
        if (e.type === 'gear') {
          expect(e.x).toBeGreaterThanOrEqual(20);
          expect(e.x).toBeLessThanOrEqual(380);
        } else {
          expect(e.x).toBeGreaterThan(20);
          expect(e.x).toBeLessThan(380);
        }
        expect(e.y).toBeGreaterThan(20);
        expect(e.y).toBeLessThan(560);
      }
    }
  });
  // Un nom de miroir n'apparaît qu'une fois dans le niveau (sinon le jumeau d'une autre section répond).
  const mirrorIds = elements(def).flatMap((e) => (e.type === 'mirror' ? [e.id] : []));
  expect(new Set(mirrorIds).size, `${def.id} : miroirs en double`).toBe(mirrorIds.length);
  // Miroirs : chaque jumeau existe, dans la même section.
  for (const sec of def.sections) {
    const els = sec.rooms.flatMap((r) => r.elements);
    const mirrors = new Set(els.flatMap((e) => (e.type === 'mirror' ? [e.id] : [])));
    for (const e of els) if (e.type === 'mirror') expect(mirrors, `${e.id} → ${e.to}`).toContain(e.to);
    // Portes de sable et sabliers vont par paires.
    const glasses = new Set(els.flatMap((e) => (e.type === 'hourglass' ? [e.id] : [])));
    for (const e of els) if (e.type === 'sandGate') expect(glasses, `porte de sable ${e.id}`).toContain(e.id);
    for (const e of els) if (e.type === 'scarab') expect(els.some((o) => o.type === 'sunbeam'), 'scarabée sans soleil').toBe(true);
    // Aiguillages et leviers vont par paires.
    const levers = new Set(els.flatMap((e) => (e.type === 'lever' ? [e.id] : [])));
    for (const e of els) if (e.type === 'diverter') expect(levers, `aiguillage ${e.id}`).toContain(e.id);
    // Tubes pneumatiques : chaque bouche d'entrée mène à une bouche de la section.
    const pipes = new Set(els.flatMap((e) => (e.type === 'pipe' ? [e.id] : [])));
    for (const e of els) if (e.type === 'pipe' && e.to) expect(pipes, `tube ${e.id} → ${e.to}`).toContain(e.to);
    // Herses : chacune a son bouton, et le geôlier qu'elle retient existe.
    const gates = new Set(els.flatMap((e) => (e.type === 'sideGate' ? [e.id] : [])));
    const buttons = new Set(els.flatMap((e) => (e.type === 'gateButton' ? [e.id] : [])));
    for (const g of gates) expect(buttons, `bouton de la herse ${g}`).toContain(g);
    for (const e of els) if (e.type === 'roamer' && e.gate) expect(gates, `herse du geôlier ${e.id}`).toContain(e.gate);
    // Un brasero ne s'allume qu'au feu : une source de feu dans la section (forge ou dragon).
    if (els.some((e) => e.type === 'target' && e.variant === 'brazier'))
      expect(els.some((e) => e.type === 'forge' || (e.type === 'boss' && e.boss.id === 'dragon')), `feu (${sec.id})`).toBe(true);
  }
  const last = rooms[rooms.length - 1]!;
  expect(last.exit).toBeUndefined();
  expect(last.elements.some((e) => e.type === 'portal')).toBe(true);
  for (const s of def.sections) expect(s.rooms[0]!.spawn, `${s.id} : point d'apparition`).toBeDefined();
}

const ERA1_BASES = new Set<string>(['bumper', 'wall', 'hazard', 'target', 'cage', 'crackedWall', 'door', 'portal', 'boss', 'hint', 'coins', 'jar']);

/** Blocs de construction : toutes les ères (leur aspect suit l'ère). */
const SHAPES = ['block', 'phaseBlock'];
/** Jouets aztèques ajoutés aux bases, par niveau (2, 3, 4, boss). */
const AZTEC_TOYS: string[][] = [[], ['current', 'sluice'], [], ['lever', 'diverter']];

describe('Ère 1 — Ruines Aztèques (les bases)', () => {
  const era = WORLDS[0]!.levels;

  test.each(era.map((l, i) => [l.id, l, i] as const))('%s : cohérent ; les bases, puis un jouet par niveau', (_id, lvl, i) => {
    const def = lvl.load!();
    validate(def);
    // Niveau 1 : les bases seules. Ensuite, chaque niveau ajoute son jouet.
    const allowed = new Set<string>([...ERA1_BASES, ...(i > 0 ? SHAPES : []), ...AZTEC_TOYS.slice(0, i + 1).flat()]);
    for (const e of elements(def)) expect(allowed, `${def.id} : ${e.type}`).toContain(e.type);
  });

  test('les jouets aztèques arrivent un par un : canal (2), lave (3), aiguillage (4)', () => {
    const types = (i: number) => new Set<string>(elements(era[i]!.load!()).map((e) => e.type));
    expect(types(1).has('current') && types(1).has('sluice')).toBe(true);
    expect(types(3).has('lever') && types(3).has('diverter')).toBe(true);
  });

  test('3 sections par niveau (une arène pour le boss), checkpoint à chaque section suivante', () => {
    for (const lvl of era.slice(0, 4)) {
      const def = lvl.load!();
      expect(def.sections, def.id).toHaveLength(3);
      expect(def.sections.slice(1).every((s) => s.checkpoint), def.id).toBe(true);
      const boulets = new LevelRuntime(def).bouletIds;
      expect(boulets.length, def.id).toBeGreaterThanOrEqual(3);
    }
  });

  test('progression : le chrono arrive au niveau 2, l’ascension et les parois au niveau 3', () => {
    const kinds = (i: number) => {
      const def = era[i]!.load!();
      return {
        timed: def.sections.some((s) => (s.puzzles ?? []).some((p) => p.kind === 'timed')),
        ascent: def.sections.some((s) => s.rooms.length > 1),
        cracked: elements(def).some((e) => e.type === 'crackedWall'),
      };
    };
    expect(kinds(0)).toEqual({ timed: false, ascent: false, cracked: false });
    expect(kinds(1)).toEqual({ timed: true, ascent: false, cracked: false });
    expect(kinds(2)).toEqual({ timed: true, ascent: true, cracked: true });
    expect(kinds(3)).toEqual({ timed: true, ascent: true, cracked: true });
  });

  test('le boss change de garde à chaque phase et libère un chevalier existant', () => {
    const def = level5Boss();
    const boss = elements(def).find((e) => e.type === 'boss');
    expect(boss?.type).toBe('boss');
    if (boss?.type !== 'boss') return;
    expect(KNIGHTS.some((k) => k.id === boss.boss.rewardKnight)).toBe(true);
    expect(new Set(boss.boss.phases).size).toBe(3);
  });
});

describe('registre des mondes', () => {
  test('5 mondes de 5 niveaux, jusqu’à l’univers futuriste, boss en 5e position', () => {
    expect(WORLDS).toHaveLength(5);
    expect(WORLDS[0]!.id).toBe('aztec');
    expect(WORLDS[4]!.id).toBe('future');
    for (const w of WORLDS) {
      expect(w.levels).toHaveLength(5);
      expect(w.levels[4]!.isBoss).toBe(true);
    }
    expect(playableOrder()).toEqual(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
  });
});

/** Mécanique propre à chaque ère, et celles qu'elle peut reprendre ponctuellement. */
/** Gare Fumante, salle 1 : le soldat qui garde le tuyau (choix de l'auteur). */
const LEVEL1_REPRISES: Record<string, string[]> = { steam: ['guard'] };

const ERAS: { id: string; own: string[]; reprises: string[]; knight: string }[] = [
  { id: 'egypt', own: ['mirror', 'guard', 'quicksand', 'vortex', 'sunbeam', 'scarab', 'sunGlyph', 'hourglass', 'sandGate'], reprises: [], knight: 'tonnerre' },
  { id: 'medieval', own: ['guard', 'swordsman', 'crossbow', 'forge', 'gateButton', 'sideGate', 'roamer', 'mage'], reprises: ['mirror'], knight: 'aimant' },
  { id: 'steam', own: ['wallPipe', 'automaton', 'gear', 'train', 'ramp', 'steamVent', 'piston', 'pipe', 'fan'], reprises: ['mirror', 'guard'], knight: 'vapeur' },
  { id: 'future', own: ['antigrav', 'forceField', 'booster'], reprises: ['mirror', 'guard', 'wallPipe'], knight: 'nova' },
];

describe.each(ERAS)('ère $id : une mécanique, des reprises ponctuelles', (era) => {
  const levels = WORLDS.find((w) => w.id === era.id)!.levels;

  test.each(levels.map((l) => [l.id, l] as const))('%s : cohérent, rien hors de l’ère', (_id, lvl) => {
    const def = lvl.load!();
    validate(def);
    const allowed = new Set([...ERA1_BASES, ...SHAPES, ...era.own, ...era.reprises]);
    for (const e of elements(def)) expect(allowed, `${def.id} : ${e.type}`).toContain(e.type);
    // Une seule reprise par salle au plus.
    for (const r of def.sections.flatMap((s) => s.rooms)) {
      const rep = new Set(r.elements.filter((e) => era.reprises.includes(e.type)).map((e) => e.type));
      expect(rep.size, `${def.id} salle ${r.id}`).toBeLessThanOrEqual(1);
    }
  });

  test('le niveau 1 présente la mécanique de l’ère, sans reprise', () => {
    const def = levels[0]!.load!();
    const types = new Set<string>(elements(def).map((e) => e.type));
    expect(era.own.some((t) => types.has(t))).toBe(true);
    // Reprises voulues par l'auteur dès le niveau 1 (placées dans l'éditeur).
    const allowed = LEVEL1_REPRISES[era.id] ?? [];
    for (const t of era.reprises) if (!allowed.includes(t)) expect(types.has(t), t).toBe(false);
  });

  test('3 sections par niveau ; le boss libère le chevalier de l’ère', () => {
    for (const lvl of levels.slice(0, 4)) expect(lvl.load!().sections, lvl.id).toHaveLength(3);
    const boss = elements(levels[4]!.load!()).find((e) => e.type === 'boss');
    expect(boss?.type === 'boss' && boss.boss.rewardKnight).toBe(era.knight);
  });
});

describe('ère finale : aucune salle ne se saute', () => {
  const levels = WORLDS.find((w) => w.id === 'future')!.levels;

  test.each(levels.slice(0, 4).map((l) => [l.id, l] as const))('%s : chaque sortie a son énigme, et le niveau est long', (_id, lvl) => {
    const def = lvl.load!();
    const rooms = def.sections.flatMap((s) => s.rooms);
    // Une bulle sous une sortie libre porterait le boulet droit à la salle suivante.
    for (const r of rooms) if (r.exit) expect(r.exit.requires, `${def.id} salle ${r.id} : sortie libre`).toBeDefined();
    expect(rooms.length, def.id).toBeGreaterThanOrEqual(5);
  });
});

describe('cibles : un identifiant par cible dans tout le niveau', () => {
  const all = WORLDS.flatMap((w) => w.levels).filter((l) => l.load);
  test.each(all.map((l) => [l.id, l] as const))('%s', (_id, lvl) => {
    // Deux cibles de sections différentes au même nom partageraient leur état.
    const def = lvl.load!();
    const seen = new Map<string, string>();
    for (const sec of def.sections)
      for (const r of sec.rooms)
        for (const e of r.elements) {
          if (e.type !== 'target') continue;
          const prev = seen.get(e.id);
          if (prev !== undefined) expect(prev, `${def.id} : cible ${e.id} en double`).toBe(sec.id);
          seen.set(e.id, sec.id);
        }
  });
});

describe('progression : la précision arrive après le niveau de découverte', () => {
  test('le tout premier niveau n’a ni paroi mortelle ni couloir', () => {
    const def = WORLDS[0]!.levels[0]!.load!();
    const els = def.sections.flatMap((s) => s.rooms.flatMap((r) => r.elements));
    expect(els.some((e) => e.type === 'hazard')).toBe(false);
  });
  test('chaque ère, après la première, a des parois mortelles dès son niveau 2', () => {
    for (const w of WORLDS) {
      const lv = w.levels.filter((l) => l.load);
      if (lv.length < 2) continue;
      const hasHazard = (l: (typeof lv)[number]) => l.load!().sections.some((s) => s.rooms.some((r) => r.elements.some((e) => e.type === 'hazard')));
      expect(lv.slice(w === WORLDS[0] ? 2 : 1).some(hasHazard), w.id).toBe(true);
    }
  });
});
