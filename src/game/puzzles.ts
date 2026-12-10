/**
 * Énigmes rapides : allumer un groupe de cibles, avec ou sans compte à rebours,
 * ou dans un ordre imposé (séquence).
 */
import type { PuzzleDef } from '../data/types';

export type PuzzleEvent = 'lit' | 'solved' | 'failed' | 'rearmed' | 'ignored' | 'broken';

export class PuzzleState {
  readonly lit = new Set<string>();
  solved = false;
  /** Temps restant du compte à rebours (énigmes chronométrées), sinon null. */
  remaining: number | null = null;
  private rearmTimer = 0;

  constructor(readonly def: PuzzleDef) {}

  get window(): number {
    return this.def.kind === 'timed' ? this.def.window : 0;
  }

  owns(targetId: string): boolean {
    return this.def.targets.includes(targetId);
  }

  /** Prochaine cible attendue d'une séquence (null : énigme sans ordre ou résolue). */
  get next(): string | null {
    if (this.def.kind !== 'sequence' || this.solved) return null;
    return this.def.targets[this.lit.size] ?? null;
  }

  /** Rang (1, 2, 3…) d'une cible dans sa séquence, sinon 0. */
  order(targetId: string): number {
    return this.def.kind === 'sequence' ? this.def.targets.indexOf(targetId) + 1 : 0;
  }

  hit(targetId: string): PuzzleEvent {
    if (this.solved || !this.owns(targetId) || this.lit.has(targetId)) return 'ignored';
    if (this.def.kind === 'sequence' && targetId !== this.next) {
      // Hors de son tour : toute la séquence s'éteint.
      const had = this.lit.size > 0;
      this.lit.clear();
      return had ? 'broken' : 'ignored';
    }
    this.lit.add(targetId);
    if (this.def.kind === 'timed' && this.remaining === null) this.remaining = this.def.window;
    if (this.lit.size === this.def.targets.length) {
      this.solved = true;
      this.remaining = null;
      if (this.def.kind !== 'all' && this.def.rearmAfter) this.rearmTimer = this.def.rearmAfter;
      return 'solved';
    }
    return 'lit';
  }

  update(dt: number): PuzzleEvent | null {
    if (this.solved) {
      if (this.rearmTimer > 0) {
        this.rearmTimer -= dt;
        if (this.rearmTimer <= 0) {
          this.reset();
          return 'rearmed';
        }
      }
      return null;
    }
    if (this.remaining !== null) {
      this.remaining -= dt;
      if (this.remaining <= 0) {
        this.reset();
        return 'failed';
      }
    }
    return null;
  }

  /** Temps restant avant réarmement (boss), sinon 0. */
  get rearmRemaining(): number {
    return this.rearmTimer;
  }

  forceSolve(): void {
    this.solved = true;
    this.remaining = null;
    for (const t of this.def.targets) this.lit.add(t);
  }

  reset(): void {
    this.solved = false;
    this.remaining = null;
    this.rearmTimer = 0;
    this.lit.clear();
  }
}
