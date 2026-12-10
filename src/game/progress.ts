/**
 * Progression persistante : records par niveau, chevaliers débloqués,
 * chevalier actif, son. Stockage injecté (localStorage en jeu, mémoire en test).
 */
import { bossOf, bouletIdsOf, rescueQuota, WORLDS } from '../data/worlds';
import type { WorldDef } from '../data/types';
import { ALL_COINS_BONUS } from '../data/coins';
import { boostById } from '../data/shop';
import type { BoostId } from '../data/shop';

/** Avancement d'une ère : boulets secourus, boss vaincu, conditions pour la suivante. */
export interface WorldStatus {
  unlocked: boolean;
  freed: number;
  total: number;
  /** Boulets à secourir pour ouvrir l'ère suivante. */
  quota: number;
  bossBeaten: boolean;
  levelsDone: number;
  levelsPlayable: number;
}

export interface KVStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LevelRecord {
  completed: boolean;
  bestScore: number;
  /** Meilleur temps en secondes (null tant que le niveau n'est pas terminé). */
  bestTime: number | null;
  bestBoulets: number;
  totalBoulets: number;
  perfect: boolean;
}

export interface SaveData {
  version: 1;
  levels: Record<string, LevelRecord>;
  /** Boulets libérés au moins une fois, par niveau (identifiants). */
  boulets: Record<string, string[]>;
  knights: string[];
  activeKnight: string | null;
  muted: boolean;
  /** Mode chrono : meilleur temps (s) par niveau réussi dans le temps imparti. */
  chrono: Record<string, number>;
  /**
   * Porte-monnaie, en compteurs qui ne font que croître (fusion entre
   * appareils au maximum) : solde = gagnées − dépensées.
   */
  coinsEarned: number;
  coinsSpent: number;
  /** Meilleur nombre de pièces ramassées en une partie, par niveau. */
  coinBest: Record<string, number>;
  /** Niveaux dont le bonus « toutes les pièces » a été versé. */
  coinAll: string[];
  /** Boosts achetés et utilisés (compteurs croissants) : stock = achetés − utilisés. */
  boostsBought: Partial<Record<BoostId, number>>;
  boostsUsed: Partial<Record<BoostId, number>>;
}

/** Ce que rapporte une partie en pièces. */
export interface CoinReport {
  /** Pièces ramassées pendant la partie. */
  collected: number;
  /** Bonus « toutes les pièces » (0 s'il était déjà versé ou pas mérité). */
  bonus: number;
  /** Nouveau record de pièces pour ce niveau. */
  newBest: boolean;
}

export interface LevelResult {
  levelId: string;
  score: number;
  time: number;
  boulets: number;
  /** Identifiants des boulets libérés pendant la partie. */
  freedIds?: string[];
  totalBoulets: number;
  drains: number;
  knightsFreed: string[];
  /** Mode joué (classique par défaut). */
  mode?: 'classic' | 'chrono';
  /** Pièces ramassées pendant la partie, et total du niveau. */
  coins?: number;
  coinsTotal?: number;
}

export interface RecordFlags {
  newScore: boolean;
  newTime: boolean;
  newBoulets: boolean;
  newPerfect: boolean;
  perfect: boolean;
  firstClear: boolean;
  /** Boulets libérés pour la première fois. */
  newBouletIds: string[];
  /** Mode chrono : premier succès, ou meilleur temps battu. */
  newChrono: boolean;
}

export const SAVE_KEY = 'les-boulets-save-v1';

export function emptySave(): SaveData {
  return {
    version: 1,
    levels: {},
    boulets: {},
    knights: [],
    activeKnight: null,
    muted: false,
    chrono: {},
    coinsEarned: 0,
    coinsSpent: 0,
    coinBest: {},
    coinAll: [],
    boostsBought: {},
    boostsUsed: {},
  };
}

export class MemoryStorage implements KVStorage {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

/** Perfect : tous les boulets libérés et aucune bille perdue. */
export function isPerfect(r: LevelResult): boolean {
  return r.boulets >= r.totalBoulets && r.drains === 0;
}

export class Progress {
  data: SaveData;
  /** Appelé après chaque enregistrement (synchronisation en ligne). */
  onSave: ((data: SaveData) => void) | null = null;
  /** État de la sauvegarde en ligne, affiché dans le menu. */
  cloud: 'off' | 'syncing' | 'on' = 'off';

  constructor(private storage: KVStorage) {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return emptySave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (parsed.version !== 1) return emptySave();
      return { ...emptySave(), ...parsed };
    } catch {
      return emptySave();
    }
  }

  save(): void {
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Stockage plein ou indisponible (navigation privée) : on joue sans sauvegarde locale.
    }
    this.onSave?.(this.data);
  }

  /**
   * Fusionne une autre sauvegarde (en ligne, autre appareil) : on garde le
   * meilleur de chaque niveau et l'union des boulets et chevaliers.
   * Renvoie true si quelque chose a changé.
   */
  merge(other: Partial<SaveData> | null | undefined): boolean {
    if (!other || other.version !== 1) return false;
    const before = JSON.stringify(this.data);
    for (const [id, o] of Object.entries(other.levels ?? {})) {
      const m = this.data.levels[id];
      if (!m) {
        this.data.levels[id] = { ...o };
        continue;
      }
      const times = [m.bestTime, o.bestTime].filter((t): t is number => t !== null);
      this.data.levels[id] = {
        completed: m.completed || o.completed,
        bestScore: Math.max(m.bestScore, o.bestScore),
        bestTime: times.length ? Math.min(...times) : null,
        bestBoulets: Math.max(m.bestBoulets, o.bestBoulets),
        totalBoulets: Math.max(m.totalBoulets, o.totalBoulets),
        perfect: m.perfect || o.perfect,
      };
    }
    for (const [id, list] of Object.entries(other.boulets ?? {})) {
      this.data.boulets[id] = [...new Set([...(this.data.boulets[id] ?? []), ...list])];
    }
    for (const [id, t] of Object.entries(other.chrono ?? {})) {
      const m = this.data.chrono[id];
      this.data.chrono[id] = m === undefined ? t : Math.min(m, t);
    }
    for (const k of other.knights ?? []) if (!this.data.knights.includes(k)) this.data.knights.push(k);
    this.data.coinsEarned = Math.max(this.data.coinsEarned, other.coinsEarned ?? 0);
    this.data.coinsSpent = Math.max(this.data.coinsSpent, other.coinsSpent ?? 0);
    for (const [id, n] of Object.entries(other.coinBest ?? {})) this.data.coinBest[id] = Math.max(this.data.coinBest[id] ?? 0, n);
    for (const id of other.coinAll ?? []) if (!this.data.coinAll.includes(id)) this.data.coinAll.push(id);
    for (const key of ['boostsBought', 'boostsUsed'] as const) {
      for (const [id, n] of Object.entries(other[key] ?? {}) as [BoostId, number][]) {
        this.data[key][id] = Math.max(this.data[key][id] ?? 0, n);
      }
    }
    if (!this.data.activeKnight && other.activeKnight && this.data.knights.includes(other.activeKnight)) {
      this.data.activeKnight = other.activeKnight;
    }
    const changed = JSON.stringify(this.data) !== before;
    if (changed) {
      try {
        this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
      } catch {
        // Sans stockage local, la copie en ligne suffit.
      }
    }
    return changed;
  }

  record(levelId: string): LevelRecord | undefined {
    return this.data.levels[levelId];
  }

  /** Enregistre un niveau terminé et renvoie ce qui est battu. */
  submit(r: LevelResult): RecordFlags {
    const prev = this.data.levels[r.levelId];
    const perfect = isPerfect(r);
    const known = new Set(this.data.boulets[r.levelId] ?? []);
    const newBouletIds = (r.freedIds ?? []).filter((id) => !known.has(id));
    for (const id of newBouletIds) known.add(id);
    this.data.boulets[r.levelId] = [...known];
    const flags: RecordFlags = {
      firstClear: !prev?.completed,
      newScore: !prev || r.score > prev.bestScore,
      newTime: !prev || prev.bestTime === null || r.time < prev.bestTime,
      newBoulets: !prev || r.boulets > prev.bestBoulets,
      newPerfect: perfect && !prev?.perfect,
      perfect,
      newBouletIds,
      newChrono: false,
    };
    if (r.mode === 'chrono') {
      const best = this.data.chrono[r.levelId];
      flags.newChrono = best === undefined || r.time < best;
      this.data.chrono[r.levelId] = best === undefined ? r.time : Math.min(best, r.time);
    }
    this.data.levels[r.levelId] = {
      completed: true,
      bestScore: Math.max(prev?.bestScore ?? 0, r.score),
      bestTime: prev?.bestTime == null ? r.time : Math.min(prev.bestTime, r.time),
      bestBoulets: Math.max(prev?.bestBoulets ?? 0, r.boulets),
      totalBoulets: r.totalBoulets,
      perfect: perfect || !!prev?.perfect,
    };
    for (const k of r.knightsFreed) this.unlockKnight(k);
    this.save();
    return flags;
  }

  // ————————————————————————————————————— Pièces et boutique
  /** Solde du porte-monnaie. */
  get coins(): number {
    return Math.max(0, this.data.coinsEarned - this.data.coinsSpent);
  }

  /**
   * Encaisse les pièces d'une partie (terminée ou non : elles sont acquises
   * même en cas d'échec). Verse le bonus « toutes les pièces » une seule fois
   * par niveau.
   */
  bankCoins(levelId: string, collected: number, total: number, already = 0): CoinReport {
    const best = this.data.coinBest[levelId] ?? 0;
    const newBest = collected > best;
    if (newBest) this.data.coinBest[levelId] = collected;
    let bonus = 0;
    if (total > 0 && collected >= total && !this.data.coinAll.includes(levelId)) {
      this.data.coinAll.push(levelId);
      bonus = ALL_COINS_BONUS;
    }
    this.data.coinsEarned += Math.max(0, collected - already) + bonus;
    this.save();
    return { collected, bonus, newBest };
  }

  /** Met de côté des pièces d'une partie en cours (pause, mise en arrière-plan). */
  addCoins(n: number): void {
    if (n <= 0) return;
    this.data.coinsEarned += n;
    this.save();
  }

  coinBest(levelId: string): number {
    return this.data.coinBest[levelId] ?? 0;
  }

  boostCount(id: BoostId): number {
    return Math.max(0, (this.data.boostsBought[id] ?? 0) - (this.data.boostsUsed[id] ?? 0));
  }

  /** Achète un boost : renvoie false si le solde ne suffit pas. */
  buy(id: BoostId): boolean {
    const price = boostById(id).price;
    if (this.coins < price) return false;
    this.data.coinsSpent += price;
    this.data.boostsBought[id] = (this.data.boostsBought[id] ?? 0) + 1;
    this.save();
    return true;
  }

  /** Consomme un boost du stock : renvoie false s'il n'y en a plus. */
  useBoost(id: BoostId): boolean {
    if (this.boostCount(id) <= 0) return false;
    this.data.boostsUsed[id] = (this.data.boostsUsed[id] ?? 0) + 1;
    this.save();
    return true;
  }

  /** Meilleur temps du mode chrono (undefined tant qu'il n'est pas réussi). */
  chronoBest(levelId: string): number | undefined {
    return this.data.chrono[levelId];
  }

  /** Le mode chrono s'ouvre une fois le niveau terminé. */
  isChronoUnlocked(levelId: string): boolean {
    return !!this.data.levels[levelId]?.completed;
  }

  /** Boulets déjà libérés dans ce niveau. */
  freedBoulets(levelId: string): ReadonlySet<string> {
    return new Set(this.data.boulets[levelId] ?? []);
  }

  unlockKnight(id: string): boolean {
    if (this.data.knights.includes(id)) return false;
    this.data.knights.push(id);
    if (!this.data.activeKnight) this.data.activeKnight = id;
    this.save();
    return true;
  }

  setActiveKnight(id: string | null): void {
    if (id !== null && !this.data.knights.includes(id)) return;
    this.data.activeKnight = id;
    this.save();
  }

  setMuted(m: boolean): void {
    this.data.muted = m;
    this.save();
  }

  /** Avancement d'une ère. */
  worldStatus(world: WorldDef, worlds: WorldDef[] = WORLDS): WorldStatus {
    let freed = 0;
    let total = 0;
    let levelsDone = 0;
    let levelsPlayable = 0;
    for (const l of world.levels) {
      const ids = bouletIdsOf(l);
      const got = this.freedBoulets(l.id);
      total += ids.length;
      freed += ids.filter((id) => got.has(id)).length;
      if (l.load) levelsPlayable++;
      if (this.data.levels[l.id]?.completed) levelsDone++;
    }
    const boss = bossOf(world);
    return {
      unlocked: this.isWorldUnlocked(world.id, worlds),
      freed,
      total,
      quota: rescueQuota(world),
      bossBeaten: !!boss && !!this.data.levels[boss.id]?.completed,
      levelsDone,
      levelsPlayable,
    };
  }

  /**
   * La première ère est ouverte. Chaque ère suivante exige, dans l'ère
   * précédente : le boss vaincu et au moins la moitié des boulets secourus.
   */
  isWorldUnlocked(worldId: string, worlds: WorldDef[] = WORLDS): boolean {
    const i = worlds.findIndex((w) => w.id === worldId);
    if (i < 0) return false;
    if (i === 0) return true;
    const prev = worlds[i - 1]!;
    if (!this.isWorldUnlocked(prev.id, worlds)) return false;
    const st = this.worldStatus(prev, worlds);
    return st.bossBeaten && st.freed >= st.quota;
  }

  /**
   * Dans une ère ouverte, le premier niveau jouable est ouvert ; chacun ouvre
   * le suivant une fois terminé. Le boss exige tous les niveaux de son ère.
   */
  isUnlocked(levelId: string, worlds: WorldDef[] = WORLDS): boolean {
    const world = worlds.find((w) => w.levels.some((l) => l.id === levelId));
    if (!world || !this.isWorldUnlocked(world.id, worlds)) return false;
    const playable = world.levels.filter((l) => l.load);
    const i = playable.findIndex((l) => l.id === levelId);
    if (i < 0) return false;
    if (i === 0) return true;
    if (playable[i]!.isBoss) return playable.slice(0, i).every((l) => this.data.levels[l.id]?.completed);
    return !!this.data.levels[playable[i - 1]!.id]?.completed;
  }
}
