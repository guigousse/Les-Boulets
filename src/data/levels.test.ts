import { level1 } from './aztec/level1';
import { level2 } from './aztec/level2';
import { level3 } from './aztec/level3';
import { level4 } from './aztec/level4';
import { level5Boss } from './aztec/level5-boss';
import { egypt1 } from './egypt/level1';
import { egypt2 } from './egypt/level2';
import { egypt3 } from './egypt/level3';
import { egypt4 } from './egypt/level4';
import { egypt5Boss } from './egypt/level5-boss';
import { medieval1 } from './medieval/level1';
import { medieval2 } from './medieval/level2';
import { medieval3 } from './medieval/level3';
import { medieval4 } from './medieval/level4';
import { medieval5Boss } from './medieval/level5-boss';
import { steam1 } from './steam/level1';
import { steam2 } from './steam/level2';
import { steam3 } from './steam/level3';
import { steam4 } from './steam/level4';
import { steam5Boss } from './steam/level5-boss';
import { future1 } from './future/level1';
import { future2 } from './future/level2';
import { future3 } from './future/level3';
import { future4 } from './future/level4';
import { future5Boss } from './future/level5-boss';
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
        : e.type === 'target' || e.type === 'sunGlyph' || e.type === 'guard' || e.type === 'swordsman' || e.type === 'crossbow'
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
        expect(e.x).toBeGreaterThan(20);
        expect(e.x).toBeLessThan(380);
        expect(e.y).toBeGreaterThan(20);
        expect(e.y).toBeLessThan(560);
      }
    }
  });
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

describe('Monde 1 — Niveaux 3 et 4', () => {
  test('niveau 3 : miroirs d’obsidienne, cohérent, 4 boulets', () => {
    const def = level3();
    validate(def);
    expect(new LevelRuntime(def).totalBoulets).toBe(4);
    expect(def.sections.filter((s) => s.checkpoint)).toHaveLength(3);
    // Introduction progressive : une seule paire au début.
    expect(def.sections[0]!.rooms.flatMap((r) => r.elements).filter((e) => e.type === 'mirror')).toHaveLength(2);
    // Un miroir relie deux salles de l'ascension.
    const asc = def.sections[2]!;
    const roomOf = new Map(asc.rooms.flatMap((r) => r.elements.flatMap((e) => (e.type === 'mirror' ? [[e.id, r.id] as const] : []))));
    expect(asc.rooms[0]!.elements.some((e) => e.type === 'mirror' && roomOf.get(e.to) !== asc.rooms[0]!.id)).toBe(true);
  });

  test('niveau 4 : aiguillages et leviers, cohérent, 4 boulets', () => {
    const def = level4();
    validate(def);
    expect(new LevelRuntime(def).totalBoulets).toBe(4);
    expect(def.sections.filter((s) => s.checkpoint)).toHaveLength(3);
    // Section 2 : un levier, deux portes.
    const s2 = def.sections[1]!.rooms.flatMap((r) => r.elements);
    expect(s2.filter((e) => e.type === 'diverter' && e.id === 'allee')).toHaveLength(2);
  });

  test('un levier fait pivoter ses aiguillages, qui ne peuvent pas enfermer le boulet', () => {
    const rt = new LevelRuntime(level4());
    expect(rt.levers.get('etal')).toBe(false);
    rt.toggleLever('etal');
    expect(rt.levers.get('etal')).toBe(true);
    const d = rt.entities.find((e) => e.kind === 'diverter');
    const seg = d?.colliders[0];
    expect(seg?.oneWayNormal).not.toBeNull();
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
    expect(playableOrder()).toEqual(['aztec-1', 'aztec-2', 'aztec-3', 'aztec-4', 'aztec-5', 'egypt-1', 'egypt-2', 'egypt-3', 'egypt-4', 'egypt-5',
      'medieval-1', 'medieval-2', 'medieval-3', 'medieval-4', 'medieval-5', 'steam-1', 'steam-2', 'steam-3', 'steam-4', 'steam-5',
      'future-1', 'future-2', 'future-3', 'future-4', 'future-5']);
  });
});

describe('Ère 2 — Désert des Pharaons', () => {
  const defs = [egypt1(), egypt2(), egypt3(), egypt4(), egypt5Boss()];

  test('5 niveaux cohérents, 4 boulets par niveau et 1 pour le boss (17)', () => {
    let total = 0;
    defs.forEach((def, i) => {
      validate(def);
      const n = new LevelRuntime(def).totalBoulets;
      expect(n, def.id).toBe(i === 4 ? 1 : 4);
      total += n;
      if (i < 4) expect(def.sections.filter((s) => s.checkpoint), def.id).toHaveLength(3);
    });
    expect(total).toBe(17);
  });

  test('chaque niveau présente sa mécanique, le boss libère le Chevalier Tonnerre', () => {
    const has = (def: LevelDef, t: ElementDef['type']) => elements(def).some((e) => e.type === t);
    expect(has(defs[0]!, 'quicksand')).toBe(true);
    expect(has(defs[1]!, 'vortex')).toBe(true);
    expect(has(defs[2]!, 'scarab') && has(defs[2]!, 'sunGlyph')).toBe(true);
    expect(has(defs[3]!, 'hourglass') && has(defs[3]!, 'sandGate')).toBe(true);
    // Une mécanique à la fois : pas de rayon avant le niveau 3, pas de sablier avant le 4.
    for (const d of defs.slice(0, 2)) expect(has(d, 'scarab') || has(d, 'hourglass')).toBe(false);
    const boss = elements(defs[4]!).find((e) => e.type === 'boss');
    expect(boss?.type === 'boss' && boss.boss.rewardKnight).toBe('tonnerre');
  });
});

describe('Ère 3 — Citadelle Médiévale', () => {
  const defs = [medieval1(), medieval2(), medieval3(), medieval4(), medieval5Boss()];

  test('5 niveaux cohérents, 4 boulets par niveau et 1 pour le boss (17)', () => {
    let total = 0;
    defs.forEach((def, i) => {
      validate(def);
      const n = new LevelRuntime(def).totalBoulets;
      expect(n, def.id).toBe(i === 4 ? 1 : 4);
      total += n;
      if (i < 4) expect(def.sections.filter((s) => s.checkpoint), def.id).toHaveLength(3);
    });
    expect(total).toBe(17);
  });

  test('chaque niveau présente sa mécanique, le boss libère le Chevalier Aimant', () => {
    const has = (def: LevelDef, t: ElementDef['type']) => elements(def).some((e) => e.type === t);
    const braziers = (def: LevelDef) => elements(def).some((e) => e.type === 'target' && e.variant === 'brazier');
    expect(has(defs[0]!, 'guard')).toBe(true);
    expect(has(defs[1]!, 'forge') && braziers(defs[1]!)).toBe(true);
    expect(has(defs[2]!, 'swordsman')).toBe(true);
    expect(has(defs[3]!, 'crossbow')).toBe(true);
    // Une mécanique à la fois : pas de feu avant le 2, pas d'épée avant le 3, pas d'arbalète avant le 4.
    expect(has(defs[0]!, 'forge') || has(defs[0]!, 'swordsman') || has(defs[0]!, 'crossbow')).toBe(false);
    expect(has(defs[1]!, 'swordsman') || has(defs[1]!, 'crossbow')).toBe(false);
    expect(has(defs[2]!, 'crossbow')).toBe(false);
    // Le geôlier à clé, libéré par un bouton, dès le premier niveau.
    expect(has(defs[0]!, 'roamer') && has(defs[0]!, 'gateButton') && has(defs[0]!, 'sideGate')).toBe(true);
    // Les mécaniques des ères passées reviennent : boue, portails magiques, tornades.
    expect(defs.some((d) => has(d, 'quicksand'))).toBe(true);
    expect(defs.some((d) => has(d, 'mirror'))).toBe(true);
    expect(defs.some((d) => has(d, 'vortex'))).toBe(true);
    const boss = elements(defs[4]!).find((e) => e.type === 'boss');
    expect(boss?.type === 'boss' && boss.boss.rewardKnight).toBe('aimant');
    expect(KNIGHTS.find((k) => k.id === 'aimant')?.fromBoss).toBe('medieval-5');
  });

  test('aucun ennemi dans une énigme chronométrée (un ennemi renversé ne revient pas)', () => {
    for (const def of defs) {
      const once = new Set(
        elements(def).flatMap((e) =>
          e.type === 'guard' || e.type === 'swordsman' || e.type === 'crossbow' ? [e.id] : e.type === 'roamer' ? [e.id, e.key ?? ''] : [],
        ),
      );
      for (const s of def.sections)
        for (const p of s.puzzles ?? []) if (p.kind === 'timed') for (const t of p.targets) expect(once.has(t), `${p.id} → ${t}`).toBe(false);
    }
  });
});

describe('Ère 4 — Cité Vapeur', () => {
  const defs = [steam1(), steam2(), steam3(), steam4(), steam5Boss()];
  const has = (def: LevelDef, t: ElementDef['type']) => elements(def).some((e) => e.type === t);

  test('5 niveaux cohérents, 4 boulets par niveau et 1 pour le boss (17)', () => {
    let total = 0;
    defs.forEach((def, i) => {
      validate(def);
      const n = new LevelRuntime(def).totalBoulets;
      expect(n, def.id).toBe(i === 4 ? 1 : 4);
      total += n;
      if (i < 4) expect(def.sections.filter((s) => s.checkpoint), def.id).toHaveLength(3);
    });
    expect(total).toBe(17);
  });

  test('une mécanique par niveau, le boss libère le Chevalier Vapeur', () => {
    expect(has(defs[0]!, 'steamVent')).toBe(true);
    expect(has(defs[1]!, 'pipe')).toBe(true);
    expect(has(defs[2]!, 'piston')).toBe(true);
    expect(has(defs[3]!, 'fan')).toBe(true);
    expect(has(defs[0]!, 'pipe') || has(defs[0]!, 'piston') || has(defs[0]!, 'fan')).toBe(false);
    expect(has(defs[1]!, 'piston') || has(defs[1]!, 'fan')).toBe(false);
    expect(has(defs[2]!, 'fan')).toBe(false);
    // Les mécaniques des ères passées reviennent : huile (sables), courants, tornade.
    expect(defs.some((d) => has(d, 'quicksand'))).toBe(true);
    expect(defs.some((d) => has(d, 'current'))).toBe(true);
    expect(defs.some((d) => has(d, 'vortex'))).toBe(true);
    const boss = elements(defs[4]!).find((e) => e.type === 'boss');
    expect(boss?.type === 'boss' && boss.boss.rewardKnight).toBe('vapeur');
    expect(KNIGHTS.find((k) => k.id === 'vapeur')?.fromBoss).toBe('steam-5');
  });
});

describe('Ère 5 — Néo-Orbite', () => {
  const defs = [future1(), future2(), future3(), future4(), future5Boss()];
  const has = (def: LevelDef, t: ElementDef['type']) => elements(def).some((e) => e.type === t);

  test('5 niveaux cohérents, 4 boulets par niveau et 1 pour le boss (17)', () => {
    let total = 0;
    defs.forEach((def, i) => {
      validate(def);
      const n = new LevelRuntime(def).totalBoulets;
      expect(n, def.id).toBe(i === 4 ? 1 : 4);
      total += n;
      if (i < 4) expect(def.sections.filter((s) => s.checkpoint), def.id).toHaveLength(3);
    });
    expect(total).toBe(17);
  });

  test('une mécanique par niveau, le boss final libère le Chevalier Nova', () => {
    const sequence = (def: LevelDef) => def.sections.some((s) => (s.puzzles ?? []).some((p) => p.kind === 'sequence'));
    expect(has(defs[0]!, 'antigrav')).toBe(true);
    expect(has(defs[1]!, 'forceField')).toBe(true);
    expect(sequence(defs[2]!)).toBe(true);
    expect(has(defs[3]!, 'booster')).toBe(true);
    expect(has(defs[0]!, 'forceField') || has(defs[0]!, 'booster') || sequence(defs[0]!)).toBe(false);
    expect(has(defs[1]!, 'booster') || sequence(defs[1]!)).toBe(false);
    expect(has(defs[2]!, 'booster')).toBe(false);
    // Reviennent : téléporteurs (miroirs), drones (soldats) et tourelles (arbalétriers).
    expect(has(defs[2]!, 'mirror')).toBe(true);
    expect(has(defs[3]!, 'guard') && has(defs[3]!, 'crossbow')).toBe(true);
    const boss = elements(defs[4]!).find((e) => e.type === 'boss');
    expect(boss?.type === 'boss' && boss.boss.rewardKnight).toBe('nova');
    expect(KNIGHTS.find((k) => k.id === 'nova')?.fromBoss).toBe('future-5');
  });
});
