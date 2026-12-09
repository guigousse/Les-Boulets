/**
 * État d'une partie : score, combo/multiplicateur, jauge de vie, boulets
 * libérés, chrono. Logique pure (aucune dépendance au rendu), testée.
 */
export const COMBO_WINDOW = 3;
export const COMBO_WINDOW_MAX = 6;
export const COMBO_PER_LEVEL = 8;
export const MAX_MULTIPLIER = 8;
export const LIFE_MAX = 100;
export const DRAIN_COST = 34;
export const BOULET_LIFE = 35;
export const BOULET_POINTS = 5000;
/** Pénalité de score quand on reprend au checkpoint après une jauge vide. */
export const CHECKPOINT_PENALTY = 0.15;

export interface HitOptions {
  /** Coups ajoutés au combo (1 par défaut). */
  comboGain?: number;
  /** Secondes ajoutées au timer de combo (Totems-Compteurs). */
  timerBonus?: number;
}

export interface RunSnapshot {
  score: number;
  freed: string[];
  time: number;
  drains: number;
  life: number;
}

export class RunState {
  score = 0;
  combo = 0;
  comboTimer = 0;
  maxCombo = 0;
  life = LIFE_MAX;
  drains = 0;
  time = 0;
  freed = new Set<string>();

  get multiplier(): number {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.combo / COMBO_PER_LEVEL));
  }

  /** Ajoute un coup qui rapporte : renvoie les points réellement gagnés. */
  hit(base: number, opts: HitOptions = {}): number {
    const gained = Math.round(base * this.multiplier);
    this.score += gained;
    this.combo += opts.comboGain ?? 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const window = Math.max(this.comboTimer, COMBO_WINDOW) + (opts.timerBonus ?? 0);
    this.comboTimer = Math.min(COMBO_WINDOW_MAX, window);
    return gained;
  }

  /** Avance le temps ; renvoie `true` si le combo vient d'expirer. */
  tick(dt: number): boolean {
    this.time += dt;
    if (this.comboTimer <= 0) return false;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) {
      this.comboTimer = 0;
      const had = this.combo > 0;
      this.combo = 0;
      return had;
    }
    return false;
  }

  /** Un Brouilleur chargé touche le boulet : le multiplicateur retombe d'un cran au moins. */
  jam(): void {
    const level = this.multiplier;
    this.combo = Math.max(0, (level - 2) * COMBO_PER_LEVEL);
    this.comboTimer = Math.min(this.comboTimer, 1.2);
  }

  /** Bille perdue : renvoie `true` si la jauge de vie est vide. */
  drain(): boolean {
    this.drains++;
    this.combo = 0;
    this.comboTimer = 0;
    this.life = Math.max(0, this.life - DRAIN_COST);
    return this.life <= 0;
  }

  freeBoulet(id: string): number {
    if (this.freed.has(id)) return 0;
    this.freed.add(id);
    this.life = Math.min(LIFE_MAX, this.life + BOULET_LIFE);
    return this.hit(BOULET_POINTS, { comboGain: COMBO_PER_LEVEL, timerBonus: 2 });
  }

  snapshot(): RunSnapshot {
    return { score: this.score, freed: [...this.freed], time: this.time, drains: this.drains, life: this.life };
  }

  /** Reprise au checkpoint : score du checkpoint moins la pénalité, combo perdu, vie pleine. */
  restore(s: RunSnapshot, penalty = CHECKPOINT_PENALTY): void {
    this.score = Math.round(s.score * (1 - penalty));
    this.freed = new Set(s.freed);
    this.combo = 0;
    this.comboTimer = 0;
    this.life = LIFE_MAX;
    // Le chrono continue : le temps perdu compte.
  }
}
