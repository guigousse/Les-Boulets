/**
 * Brouillon de l'éditeur : un niveau complet (sections, salles, énigmes),
 * son export au format des fichiers de niveau (`src/data/<ère>/levelN.ts`),
 * l'import d'un texte collé et le niveau de test jouable.
 */
import type { Ambience, ElementDef, LevelDef, PuzzleDef, RoomDef, SectionDef } from '../data/types';
import type { Era } from './palette';
import { AMBIENCES } from './palette';

/** Clé du brouillon dans le stockage local (partagée par l'éditeur et le jeu). */
export const DRAFT_KEY = 'boulets-editor-draft';
/** Section où démarre le test lancé depuis l'éditeur. */
export const TEST_START_KEY = 'boulets-editor-test-start';

export interface LevelDraft {
  version: 2;
  era: Era;
  /** Niveau du jeu d'où vient le brouillon (`steam-1`…), s'il a été chargé. */
  source?: string;
  level: LevelDef;
}

/** Une salle du niveau, repérée par sa section et son rang (et son rang global). */
export interface RoomRef {
  s: number;
  r: number;
  /** Rang dans l'empilement (0 = salle du bas) : index de la salle dans le moteur. */
  flat: number;
  room: RoomDef;
  section: SectionDef;
}

export function flatRooms(level: LevelDef): RoomRef[] {
  const out: RoomRef[] = [];
  level.sections.forEach((section, s) => section.rooms.forEach((room, r) => out.push({ s, r, flat: out.length, room, section })));
  return out;
}

export function newRoom(id: string, exit: 'left' | 'right' | null): RoomDef {
  return { id, label: id, ...(exit ? { exit: { side: exit } } : {}), spawn: { x: 200, y: 340 }, elements: [] };
}

export function newLevel(era: Era): LevelDraft {
  return {
    version: 2,
    era,
    level: {
      id: `${era}-nouveau`,
      name: 'Nouveau niveau',
      parTime: 120,
      sections: [{ id: 's1', name: 'Section 1', kind: 'puzzle', ambience: AMBIENCES[era][0] as Ambience, checkpoint: true, rooms: [newRoom('1', null)], puzzles: [] }],
    },
  };
}

/** Brouillon d'une ancienne version (une seule salle) → niveau d'une salle. */
interface OldDraft {
  era: Era;
  ambience: string;
  entry: 'left' | 'right' | null;
  room: RoomDef;
  puzzles: PuzzleDef[];
  source?: string;
}
export function migrate(raw: unknown): LevelDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<LevelDraft> & Partial<OldDraft>;
  if (o.version === 2 && o.level && o.era) return o as LevelDraft;
  if (o.room && o.era) {
    return {
      version: 2,
      era: o.era,
      level: {
        id: `${o.era}-nouveau`,
        name: 'Nouveau niveau',
        parTime: 120,
        sections: [{ id: 's1', name: 'Section 1', kind: 'puzzle', ambience: o.ambience as Ambience, checkpoint: true, rooms: [o.room], puzzles: o.puzzles ?? [] }],
      },
    };
  }
  return null;
}

// ————————————————————————————————————— Littéraux

function key(k: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(k) ? k : literal(k);
}

export function literal(v: unknown): string {
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (typeof v === 'number') return String(Math.round(v * 1000) / 1000);
  if (typeof v === 'boolean' || v === null) return String(v);
  if (Array.isArray(v)) return `[${v.map(literal).join(', ')}]`;
  if (typeof v === 'object') {
    const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined);
    if (!entries.length) return '{}';
    return `{ ${entries.map(([k, x]) => `${key(k)}: ${literal(x)}`).join(', ')} }`;
  }
  return 'undefined';
}

export function elementLine(el: ElementDef): string {
  return literal(el);
}

function roomLines(r: RoomDef, ind: string): string[] {
  const out = [`${ind}{`];
  out.push(`${ind}  id: ${literal(r.id)},`);
  out.push(`${ind}  label: ${literal(r.label)},`);
  if (r.exit) out.push(`${ind}  exit: ${literal(r.exit)},`);
  if (r.spawn) out.push(`${ind}  spawn: ${literal(r.spawn)},`);
  out.push(`${ind}  elements: [`);
  for (const el of r.elements) out.push(`${ind}    ${elementLine(el)},`);
  out.push(`${ind}  ],`);
  out.push(`${ind}},`);
  return out;
}

/** Le niveau entier, au format des fichiers de niveau. */
export function exportLevel(d: LevelDraft): string {
  const L = d.level;
  const out: string[] = [];
  out.push(`// Éditeur Les Boulets — niveau complet, ère ${d.era}${d.source ? ` (d'après ${d.source})` : ''}`);
  out.push('{');
  out.push(`  id: ${literal(d.source ?? L.id)},`);
  out.push(`  name: ${literal(L.name)},`);
  out.push(`  parTime: ${L.parTime},`);
  if (L.timeGoal) out.push(`  timeGoal: ${L.timeGoal},`);
  out.push('  sections: [');
  for (const s of L.sections) {
    out.push('    {');
    out.push(`      id: ${literal(s.id)},`);
    out.push(`      name: ${literal(s.name)},`);
    out.push(`      kind: ${literal(s.kind)},`);
    if (s.ambience) out.push(`      ambience: ${literal(s.ambience)},`);
    if (s.checkpoint) out.push('      checkpoint: true,');
    if (s.puzzles?.length) {
      out.push('      puzzles: [');
      for (const p of s.puzzles) out.push(`        ${literal(p)},`);
      out.push('      ],');
    }
    out.push('      rooms: [');
    for (const r of s.rooms) out.push(...roomLines(r, '        '));
    out.push('      ],');
    out.push('    },');
  }
  out.push('  ],');
  out.push('}');
  return out.join('\n');
}

/** Une seule salle (avec les énigmes de sa section). */
export function exportRoom(d: LevelDraft, ref: RoomRef): string {
  const out: string[] = [];
  out.push(`// Éditeur Les Boulets — ère ${d.era}, ambiance ${ref.section.ambience ?? '?'}`);
  out.push(`// Salle : ${d.source ?? d.level.id} › section ${ref.section.id} › salle ${ref.room.id}`);
  out.push(...roomLines(ref.room, ''));
  if (ref.section.puzzles?.length) {
    out.push('// Énigmes de la section :');
    out.push('puzzles: [');
    for (const p of ref.section.puzzles) out.push(`  ${literal(p)},`);
    out.push('],');
  }
  return out.join('\n');
}

export interface Imported {
  level?: LevelDef;
  room?: Partial<RoomDef>;
  elements?: ElementDef[];
  puzzles?: PuzzleDef[];
}

/**
 * Relit un texte collé : un niveau complet, une salle exportée (avec ou sans
 * ses énigmes), un objet salle, ou une simple liste d'éléments.
 */
export function importText(text: string): Imported {
  const src = text.replace(/^\s*\/\/.*$/gm, '').trim();
  let puzzles: PuzzleDef[] | undefined;
  let body = src;
  const pz = src.search(/(^|\n)puzzles\s*:/);
  if (pz >= 0) {
    const tail = src.slice(pz).replace(/^\s*puzzles\s*:\s*/, '').replace(/,\s*$/, '');
    puzzles = evaluate(tail) as PuzzleDef[];
    body = src.slice(0, pz);
  }
  body = body.trim().replace(/,\s*$/, '');
  if (!body) return { puzzles };
  const v = evaluate(body);
  if (Array.isArray(v)) return { elements: v as ElementDef[], puzzles };
  const o = v as Partial<RoomDef> & Partial<LevelDef>;
  if (Array.isArray(o.sections)) return { level: o as LevelDef };
  return { room: o, elements: o.elements, puzzles };
}

function evaluate(code: string): unknown {
  // Texte saisi par l'auteur dans son propre éditeur : un littéral JS.
  return new Function(`"use strict"; return (${code});`)();
}

// ————————————————————————————————————— Niveaux jouables

/** Le brouillon tel que le moteur le construit (l'identifiant garde l'ère). */
export function playable(d: LevelDraft, suffix: string): LevelDef {
  return { ...d.level, id: `${d.era}-${suffix}` };
}
