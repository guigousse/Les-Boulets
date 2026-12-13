/**
 * Carte des tirs (outil de level design, utilisé par les tests) : depuis la
 * bille bloquée sur un flipper levé, on la relâche, on attend `d` secondes et
 * on frappe. Pour chaque délai, on note ce que le tir touche (cibles, cage,
 * sortie). Une cible bien placée se touche avec un tir précis (une fenêtre de
 * délais) ; une cible que tout touche ne demande aucune adresse.
 */
import type { LevelDef } from '../data/types';
import { Cage, Target } from './entities';
import { GameSession, STEP } from './session';

export type FlipSide = 'left' | 'right';

export interface ShotResult {
  side: FlipSide;
  delay: number;
  /** Identifiants des cibles allumées, `cage` si une cage a été frappée, `exit` si le boulet a changé de salle. */
  hits: string[];
}

function sessionAt(def: LevelDef, section: number): GameSession {
  const s = new GameSession(def);
  (s as unknown as { build(n: number, f: Set<string>): void }).build(section, new Set());
  s.spawnTimer = 0;
  s.cannon = null;
  s.ball.frozen = false;
  return s;
}

/** Bille bloquée sur le flipper `side` de la salle `room` (index du runtime). */
function cradle(s: GameSession, room: number, side: FlipSide): void {
  const r = s.runtime.rooms[room]!;
  const b = s.ball;
  b.x = side === 'left' ? 85 : 315;
  b.y = r.originY + 505;
  b.vx = b.vy = 0;
  const hold = { left: side === 'left', right: side === 'right', nudge: false };
  for (let i = 0; i < 2.5 / STEP; i++) s.update(STEP, hold);
}

/** Un tir : relâcher, attendre `delay`, frapper, puis regarder pendant `watch` secondes. */
export function shoot(def: LevelDef, section: number, room: number, side: FlipSide, delay: number, watch = 2.5): ShotResult {
  const s = sessionAt(def, section);
  cradle(s, room, side);
  const idle = { left: false, right: false, nudge: false };
  const flip = { left: side === 'left', right: side === 'right', nudge: false };
  for (let i = 0; i < delay / STEP; i++) s.update(STEP, idle);
  const targets = s.runtime.entities.filter((e): e is Target => e instanceof Target && e.room === room);
  const cages = s.runtime.entities.filter((e): e is Cage => e instanceof Cage && e.room === room);
  const before = new Set(targets.filter((t) => t.lit).map((t) => t.id));
  const cageHp = cages.map((c) => c.hp);
  const hits = new Set<string>();
  for (let i = 0; i < watch / STEP && s.status === 'playing'; i++) {
    s.update(STEP, i < 0.3 / STEP ? flip : idle);
    for (const t of targets) if (t.lit && !before.has(t.id)) hits.add(t.id);
    if (cages.some((c, k) => c.hp < cageHp[k]!)) hits.add('cage');
    if (s.currentRoom !== room) {
      hits.add('exit');
      break;
    }
    // Retombé sous les flippers : le tir est fini.
    if (s.ball.y - s.runtime.rooms[room]!.originY > 600 && i > 0.5 / STEP) break;
  }
  return { side, delay, hits: [...hits] };
}

/** Tous les tirs d'une salle, des deux flippers, au centième de seconde. */
export function shotMap(def: LevelDef, section: number, room: number, step = 0.01, maxDelay = 1.4): ShotResult[] {
  const out: ShotResult[] = [];
  for (const side of ['left', 'right'] as FlipSide[])
    for (let d = 0; d <= maxDelay + 1e-9; d += step) out.push(shoot(def, section, room, side, Math.round(d * 100) / 100));
  return out;
}

/** Résumé : pour chaque objet touché, la part des tirs qui l'atteignent. */
export function shotSummary(map: ShotResult[]): Record<string, number> {
  const n: Record<string, number> = {};
  for (const r of map) for (const h of r.hits) n[h] = (n[h] ?? 0) + 1;
  for (const k of Object.keys(n)) n[k] = Math.round((n[k]! / map.length) * 100) / 100;
  return n;
}
