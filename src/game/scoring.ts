/**
 * État d'une partie : score, combo/multiplicateur, boulets disponibles,
 * boulets libérés, chrono. Logique pure (aucune dépendance au rendu), testée.
 */
export const COMBO_WINDOW = 3;
export const COMBO_WINDOW_MAX = 6;
export const COMBO_PER_LEVEL = 8;
export const MAX_MULTIPLIER = 10;
/** Combo en feu : à ×5 le boulet s'enflamme (dégâts ×2), à ×10 la flamme bleuit (dégâts ×5). */
export const FIRE_MULT = 5;
export const BLUE_FIRE_MULT = 10;
/** Combo à partir duquel une apparence exclusive laisse sa traînée colorée. */
export const SKIN_TRAIL_MULT = 5;
export function fireLevel(mult: number): 0 | 1 | 2 {
  return mult >= BLUE_FIRE_MULT ? 2 : mult >= FIRE_MULT ? 1 : 0;
}
export function fireDamage(mult: number): number {
  return [1, 2, 5][fireLevel(mult)]!;
}
/** Pièces lâchées par un coup d'ennemi (à rattraper avant qu'elles s'évanouissent). */
export const HIT_COIN_LOSS = 3;
/** Boulets disponibles au départ (et après une reprise au checkpoint). */
export const START_BALLS = 3;
export const BOULET_POINTS = 5000;
/** Pénalité de score quand on reprend au checkpoint quand il ne reste plus de boulets. */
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
  balls: number;
}

export class RunState {
  score = 0;
  combo = 0;
  comboTimer = 0;
  maxCombo = 0;
  /** Boulets disponibles, celui en jeu compris. */
  balls = START_BALLS;
  drains = 0;
  time = 0;
  freed = new Set<string>();
  /** Pièces ramassées pendant la partie (jarres comprises) : acquises, sauf celles qu'un coup d'ennemi fait lâcher. */
  coins = 0;
  /** Pièces et jarres déjà prises : elles ne reviennent pas après une reprise au checkpoint. */
  coinIds = new Set<string>();
  /** Secondes de combo en plus (talent Combo tenace). */
  comboBonus = 0;
  /** Combo plancher (Chevalier Nova : le multiplicateur ne retombe jamais sous ×2). */
  comboFloor = 0;

  get multiplier(): number {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.combo / COMBO_PER_LEVEL));
  }

  /** Ajoute un coup qui rapporte : renvoie les points réellement gagnés. */
  hit(base: number, opts: HitOptions = {}): number {
    const gained = Math.round(base * this.multiplier);
    this.score += gained;
    this.combo += opts.comboGain ?? 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const window = Math.max(this.comboTimer, COMBO_WINDOW + this.comboBonus) + (opts.timerBonus ?? 0);
    this.comboTimer = Math.min(COMBO_WINDOW_MAX + this.comboBonus, window);
    return gained;
  }

  /** Avance le temps ; renvoie `true` si le combo vient d'expirer. */
  tick(dt: number): boolean {
    this.time += dt;
    if (this.comboTimer <= 0) return false;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) {
      this.comboTimer = 0;
      const had = this.combo > this.comboFloor;
      this.combo = this.comboFloor;
      return had;
    }
    return false;
  }

  /** Un Brouilleur chargé touche le boulet : le multiplicateur retombe d'un cran au moins. */
  jam(): void {
    const level = this.multiplier;
    this.combo = Math.max(this.comboFloor, (level - 2) * COMBO_PER_LEVEL);
    this.comboTimer = Math.min(this.comboTimer, 1.2);
  }

  /**
   * Un ennemi frappe le boulet : le multiplicateur perd un cran et le boulet
   * lâche jusqu'à `HIT_COIN_LOSS` pièces ; renvoie le nombre de pièces lâchées.
   */
  struck(): number {
    this.combo = Math.max(this.comboFloor, (this.multiplier - 2) * COMBO_PER_LEVEL);
    this.comboTimer = Math.min(this.comboTimer, 1.2);
    const lost = Math.min(HIT_COIN_LOSS, this.coins);
    this.coins -= lost;
    return lost;
  }

  /** Boulet perdu : renvoie `true` s'il n'en reste plus aucun. */
  drain(): boolean {
    this.drains++;
    this.combo = this.comboFloor;
    this.comboTimer = 0;
    this.balls = Math.max(0, this.balls - 1);
    return this.balls <= 0;
  }

  freeBoulet(id: string): number {
    if (this.freed.has(id)) return 0;
    this.freed.add(id);
    // Chaque boulet libéré rejoint la réserve.
    this.balls++;
    return this.hit(BOULET_POINTS, { comboGain: COMBO_PER_LEVEL, timerBonus: 2 });
  }

  snapshot(): RunSnapshot {
    return { score: this.score, freed: [...this.freed], time: this.time, drains: this.drains, balls: this.balls };
  }

  /** Reprise au checkpoint : score du checkpoint moins la pénalité, combo perdu, réserve de boulets pleine. */
  restore(s: RunSnapshot, penalty = CHECKPOINT_PENALTY): void {
    this.score = Math.round(s.score * (1 - penalty));
    this.freed = new Set(s.freed);
    this.combo = this.comboFloor;
    this.comboTimer = 0;
    this.balls = START_BALLS;
    // Le chrono continue : le temps perdu compte. Les pièces ramassées restent acquises.
  }
}
