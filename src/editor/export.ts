/**
 * Export / import de l'éditeur : la salle s'écrit comme dans les fichiers de
 * niveau (`src/data/<ère>/levelN.ts`), un élément par ligne, prête à coller.
 */
import type { CeilingExit, ElementDef, PuzzleDef, RoomDef } from '../data/types';
import type { Era } from './palette';

export interface Draft {
  era: Era;
  ambience: string;
  /** Côté du couloir d'entrée (sortie de la salle du dessous). */
  entry: 'left' | 'right' | null;
  room: RoomDef;
  puzzles: PuzzleDef[];
  /** D'où vient la salle (niveau, section, salle), si elle a été chargée. */
  source?: string;
}

function literal(v: unknown): string {
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (typeof v === 'number') return String(Math.round(v * 1000) / 1000);
  if (typeof v === 'boolean' || v === null) return String(v);
  if (Array.isArray(v)) return `[${v.map(literal).join(', ')}]`;
  if (typeof v === 'object') {
    const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined);
    if (!entries.length) return '{}';
    return `{ ${entries.map(([k, x]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : literal(k)}: ${literal(x)}`).join(', ')} }`;
  }
  return 'undefined';
}

export function elementLine(el: ElementDef): string {
  return literal(el);
}

export function exportDraft(d: Draft): string {
  const r = d.room;
  const lines: string[] = [];
  lines.push(`// Éditeur Les Boulets — ère ${d.era}, ambiance ${d.ambience}${d.entry ? `, entrée ${d.entry === 'left' ? 'à gauche' : 'à droite'}` : ''}`);
  if (d.source) lines.push(`// Salle d'origine : ${d.source}`);
  lines.push('{');
  lines.push(`  id: ${literal(r.id)},`);
  lines.push(`  label: ${literal(r.label)},`);
  if (r.exit) lines.push(`  exit: ${literal(r.exit)},`);
  if (r.spawn) lines.push(`  spawn: ${literal(r.spawn)},`);
  lines.push('  elements: [');
  for (const el of r.elements) lines.push(`    ${elementLine(el)},`);
  lines.push('  ],');
  lines.push('},');
  if (d.puzzles.length) {
    lines.push('// Énigmes de la section :');
    lines.push('puzzles: [');
    for (const p of d.puzzles) lines.push(`  ${literal(p)},`);
    lines.push('],');
  }
  return lines.join('\n');
}

/**
 * Relit un texte collé : une salle exportée (avec ou sans ses énigmes), un
 * objet salle, ou une simple liste d'éléments.
 */
export function importText(text: string): { room?: Partial<RoomDef>; elements?: ElementDef[]; puzzles?: PuzzleDef[] } {
  const src = text.replace(/^\s*\/\/.*$/gm, '').trim();
  let puzzles: PuzzleDef[] | undefined;
  let body = src;
  const pz = src.search(/(^|\n)\s*puzzles\s*:/);
  if (pz >= 0) {
    const tail = src.slice(pz).replace(/^\s*puzzles\s*:\s*/, '').replace(/,\s*$/, '');
    puzzles = evaluate(tail) as PuzzleDef[];
    body = src.slice(0, pz);
  }
  body = body.trim().replace(/,\s*$/, '');
  if (!body) return { puzzles };
  const v = evaluate(body);
  if (Array.isArray(v)) return { elements: v as ElementDef[], puzzles };
  const o = v as Partial<RoomDef> & { exit?: CeilingExit };
  return { room: o, elements: o.elements, puzzles };
}

function evaluate(code: string): unknown {
  // Texte saisi par l'auteur dans son propre éditeur : un littéral JS.
  return new Function(`"use strict"; return (${code});`)();
}
