/**
 * Progression persistante : records par niveau, chevaliers débloqués,
 * chevalier actif, son. Stockage injecté (localStorage en jeu, mémoire en test).
 */
import { bossOf, bouletIdsOf, rescueQuota, WORLDS } from '../data/worlds';
import type { WorldDef } from '../data/types';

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
  return { version: 1, levels: {}, boulets: {}, knights: [], activeKnight: null, muted: false, chrono: {} };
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
