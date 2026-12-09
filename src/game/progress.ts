/**
 * Progression persistante : records par niveau, chevaliers débloqués,
 * chevalier actif, son. Stockage injecté (localStorage en jeu, mémoire en test).
 */
import { playableOrder } from '../data/worlds';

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
}

export const SAVE_KEY = 'les-boulets-save-v1';

export function emptySave(): SaveData {
  return { version: 1, levels: {}, boulets: {}, knights: [], activeKnight: null, muted: false };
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
      // Stockage plein ou indisponible (navigation privée) : on joue sans sauvegarde.
    }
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
    };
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

  /** Le premier niveau jouable est ouvert ; chacun ouvre le suivant une fois terminé. */
  isUnlocked(levelId: string, order: string[] = playableOrder()): boolean {
    const i = order.indexOf(levelId);
    if (i < 0) return false;
    if (i === 0) return true;
    const prevId = order[i - 1];
    if (!prevId || !this.data.levels[prevId]?.completed) return false;
    // Un boss (5e niveau d'un monde) exige tous les niveaux précédents de son monde.
    if (levelId.endsWith('-5')) {
      const world = levelId.split('-')[0];
      return order.slice(0, i).filter((id) => id.startsWith(`${world}-`)).every((id) => this.data.levels[id]?.completed);
    }
    return true;
  }
}
