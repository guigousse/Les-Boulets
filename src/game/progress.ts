/**
 * Progression persistante : records par niveau, chevaliers débloqués,
 * chevalier actif, son. Stockage injecté (localStorage en jeu, mémoire en test).
 */
import { bossOf, bouletIdsOf, rescueQuota, WORLDS } from '../data/worlds';
import type { LevelEntry, WorldDef } from '../data/types';
import { timeGoal } from './session';
import { BOOSTS, boostById, RETIRED_BOOSTS } from '../data/shop';
import type { BoostId } from '../data/shop';
import { characterFor } from '../data/boulets';
import { KNIGHT_MAX_LEVEL, TRAIN_COST } from '../data/knights';
import { DISCOUNT, MEDAL_NAME, MEDAL_PRIZE, PLANNED_STARS, PRIZE, scoreMedal, skinById, SKINS, STAR_KINDS, STAR_LABEL, TALENTS, timeMedal, TREASURE_COINS } from '../data/rewards';
import type { Perks, SkinDef, StarKind, TalentDef, TimeMedal } from '../data/rewards';

/** Une prime versée une fois (exploit, boulet, ère). */
export interface Reward {
  key: string;
  label: string;
  coins: number;
}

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
  /** Boutons secrets déjà trouvés, par niveau. */
  secrets?: Record<string, string[]>;
  knights: string[];
  activeKnight: string | null;
  /** Effets sonores coupés. */
  muted: boolean;
  /** Musique coupée (absent des anciennes sauvegardes : suit alors `muted`). */
  musicOff?: boolean;
  /** Vibrations coupées. */
  hapticsOff?: boolean;
  /** Ancien mode chrono (retiré) : niveaux réussis dans le temps, qui gardent leur étoile « temps ». */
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
  /** Primes déjà versées (clés « niveau:étoile », « b:niveau/boulet », « era:ère »). */
  rewarded: string[];
  /** Apparence choisie pour la bille (null : le boulet classique). */
  skin: string | null;
  /** Boosts choisis pour emporter dans les niveaux. */
  loadout: BoostId[];
  /** Apparences achetées à la boutique. */
  skinsBought?: string[];
  /** Niveau d'entraînement de chaque chevalier (1 si absent). */
  knightLevels?: Record<string, number>;
  /** Boulets libérés déjà dépensés à entraîner les chevaliers (compteur croissant). */
  troopSpent?: number;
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
  /** Boutons secrets trouvés pendant la partie. */
  secretIds?: string[];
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
  /** Primes versées à l'issue de cette partie. */
  rewards: Reward[];
  /** Talents débloqués par les étoiles gagnées. */
  newTalents: TalentDef[];
  /** Apparences débloquées (armure d'un chevalier libéré, étoiles). */
  newSkins: SkinDef[];
  /** Pièces du talent Trésor de fin. */
  treasure: number;
  /** Étoiles du niveau gagnées (ou montées de palier) pendant cette partie. */
  newStars: StarKind[];
}

/** Ères toutes ouvertes (refonte en cours). */
export const ALL_ERAS_OPEN = true;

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
    rewarded: [],
    skin: null,
    loadout: [],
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

/** Perfect : niveau terminé sans perdre de vie (aucune bille perdue). */
export function isPerfect(r: LevelResult): boolean {
  return r.drains === 0;
}

const timeGoals = new Map<string, number>();
/** Temps à battre d'un niveau (mis en cache : charger un niveau coûte). */
export function levelTimeGoal(entry: LevelEntry): number {
  let t = timeGoals.get(entry.id);
  if (t === undefined) {
    const def = entry.load?.();
    t = def ? timeGoal(def) : Infinity;
    timeGoals.set(entry.id, t);
  }
  return t;
}

/** Rembourse le stock des boosts retirés de la boutique (une fois : ils sont marqués utilisés). */
function refundRetired(d: SaveData): SaveData {
  const bought = d.boostsBought as Record<string, number>;
  const used = d.boostsUsed as Record<string, number>;
  for (const [id, price] of Object.entries(RETIRED_BOOSTS)) {
    const left = (bought[id] ?? 0) - (used[id] ?? 0);
    if (left > 0) {
      d.coinsEarned += left * price;
      used[id] = bought[id]!;
    }
  }
  return d;
}

export class Progress {
  data: SaveData;
  /**
   * Toutes les ères ouvertes d'emblée (pendant la refonte des niveaux, pour
   * pouvoir jouer chaque ère). À false, chaque ère exige la précédente.
   */
  allErasOpen = ALL_ERAS_OPEN;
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
      return refundRetired({ ...emptySave(), ...parsed });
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
    for (const [id, list] of Object.entries(other.secrets ?? {})) this.addSecrets(id, list, false);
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
    for (const k of other.rewarded ?? []) if (!this.data.rewarded.includes(k)) this.data.rewarded.push(k);
    if (!this.data.skin && other.skin) this.data.skin = other.skin;
    for (const id of other.skinsBought ?? []) if (!(this.data.skinsBought ??= []).includes(id)) this.data.skinsBought.push(id);
    for (const [id, n] of Object.entries(other.knightLevels ?? {})) {
      const lv = (this.data.knightLevels ??= {});
      lv[id] = Math.max(lv[id] ?? 1, n);
    }
    if (other.troopSpent) this.data.troopSpent = Math.max(this.data.troopSpent ?? 0, other.troopSpent);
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
    const starsBefore = this.totalStars();
    const skinsBefore = new Set(this.skins().filter((k) => k.owned).map((k) => k.skin.id));
    const prev = this.data.levels[r.levelId];
    const perfect = isPerfect(r);
    const known = new Set(this.data.boulets[r.levelId] ?? []);
    const newBouletIds = (r.freedIds ?? []).filter((id) => !known.has(id));
    for (const id of newBouletIds) known.add(id);
    this.data.boulets[r.levelId] = [...known];
    this.addSecrets(r.levelId, r.secretIds ?? [], false);
    const flags: RecordFlags = {
      firstClear: !prev?.completed,
      newScore: !prev || r.score > prev.bestScore,
      newTime: !prev || prev.bestTime === null || r.time < prev.bestTime,
      newBoulets: !prev || r.boulets > prev.bestBoulets,
      newPerfect: perfect && !prev?.perfect,
      perfect,
      newBouletIds,
      rewards: [],
      newTalents: [],
      newSkins: [],
      treasure: 0,
      newStars: [],
    };
    const before = this.starState(r.levelId);
    this.data.levels[r.levelId] = {
      completed: true,
      bestScore: Math.max(prev?.bestScore ?? 0, r.score),
      bestTime: prev?.bestTime == null ? r.time : Math.min(prev.bestTime, r.time),
      bestBoulets: Math.max(prev?.bestBoulets ?? 0, r.boulets),
      totalBoulets: r.totalBoulets,
      perfect: perfect || !!prev?.perfect,
    };
    for (const k of r.knightsFreed) this.unlockKnight(k);
    if (this.hasTalent('treasure', starsBefore)) {
      flags.treasure = TREASURE_COINS;
      this.data.coinsEarned += TREASURE_COINS;
    }
    const after = this.starState(r.levelId);
    flags.newStars = STAR_KINDS.filter((k) => after[k] > before[k]);
    flags.rewards = this.claimRewards(false);
    const starsAfter = this.totalStars();
    flags.newTalents = TALENTS.filter((t) => t.stars > starsBefore && t.stars <= starsAfter);
    flags.newSkins = this.skins()
      .filter((k) => k.owned && !skinsBefore.has(k.skin.id))
      .map((k) => k.skin);
    this.save();
    return flags;
  }

  // ————————————————————————————————————— Étoiles, primes, talents, apparences
  /** Niveau de chaque étoile : 0/1, ou la médaille (0 à 3) pour le score et le temps. */
  private starState(levelId: string): Record<StarKind, number> {
    const st = this.stars(levelId);
    return {
      clear: +st.clear,
      boulets: +st.boulets,
      perfect: +st.perfect,
      score: this.scoreMedal(levelId),
      time: this.timeMedal(levelId),
    };
  }

  /** Les 5 étoiles d'un niveau. */
  stars(levelId: string): Record<StarKind, boolean> {
    const rec = this.data.levels[levelId];
    const entry = WORLDS.flatMap((w) => w.levels).find((l) => l.id === levelId);
    const ids = entry ? bouletIdsOf(entry) : [];
    const got = this.freedBoulets(levelId);
    return {
      clear: !!rec?.completed,
      score: this.scoreMedal(levelId) > 0,
      boulets: !!rec?.completed && ids.every((id) => got.has(id)),
      perfect: !!rec?.perfect,
      time: this.timeMedal(levelId) > 0,
    };
  }

  /** Médaille de l'étoile « score » (l'or = le score à battre du niveau). */
  scoreMedal(levelId: string): TimeMedal {
    const rec = this.data.levels[levelId];
    const entry = WORLDS.flatMap((w) => w.levels).find((l) => l.id === levelId);
    if (!rec?.completed || !entry) return 0;
    return scoreMedal(rec.bestScore, entry.scoreGoal);
  }

  /** Médaille de l'étoile « temps » (un ancien succès Chrono vaut l'or). */
  timeMedal(levelId: string): TimeMedal {
    if (this.data.chrono[levelId] !== undefined) return 3;
    const rec = this.data.levels[levelId];
    const entry = WORLDS.flatMap((w) => w.levels).find((l) => l.id === levelId);
    if (!rec?.completed || !entry) return 0;
    return timeMedal(rec.bestTime, levelTimeGoal(entry));
  }

  starCount(levelId: string): number {
    const st = this.stars(levelId);
    return STAR_KINDS.filter((k) => st[k]).length;
  }

  totalStars(worlds: WorldDef[] = WORLDS): number {
    let n = 0;
    for (const w of worlds) for (const l of w.levels) if (l.load) n += this.starCount(l.id);
    return n;
  }

  maxStars(worlds: WorldDef[] = WORLDS): number {
    return worlds.reduce((n, w) => n + w.levels.filter((l) => l.load).length * STAR_KINDS.length, 0);
  }

  /** Étoiles du jeu complet (ères en construction comprises). */
  plannedStars(): number {
    return PLANNED_STARS;
  }

  hasTalent(id: TalentDef['id'], stars = this.totalStars()): boolean {
    const t = TALENTS.find((x) => x.id === id);
    return !!t && stars >= t.stars;
  }

  /** Talents actifs, à passer à la partie. */
  perks(): Perks {
    const stars = this.totalStars();
    const p: Perks = {};
    for (const t of TALENTS) if (stars >= t.stars) p[t.id] = true;
    return p;
  }

  /**
   * Verse les primes méritées et pas encore payées (y compris celles d'avant
   * l'arrivée des primes). Renvoie la liste des primes versées.
   */
  claimRewards(save = true): Reward[] {
    const out: Reward[] = [];
    const pay = (key: string, label: string, coins: number): void => {
      if (this.data.rewarded.includes(key)) return;
      this.data.rewarded.push(key);
      this.data.coinsEarned += coins;
      out.push({ key, label, coins });
    };
    for (const w of WORLDS) {
      let eraTotal = 0;
      let eraFreed = 0;
      for (const l of w.levels) {
        if (!l.load) continue;
        const st = this.stars(l.id);
        for (const k of STAR_KINDS) if (st[k] && k !== 'time' && k !== 'score') pay(`${l.id}:${k}`, `${STAR_LABEL[k]} · ${l.name}`, PRIZE[k]);
        // Score : chaque palier payé une fois ; l'or garde l'ancienne clé « score ».
        const sm = this.scoreMedal(l.id);
        for (let m = 1; m <= sm; m++) {
          const key = m === 3 ? 'score' : m === 2 ? 'score-silver' : 'score-bronze';
          pay(`${l.id}:${key}`, `Score ${MEDAL_NAME[m]} · ${l.name}`, MEDAL_PRIZE[m]!);
        }
        const medal = this.timeMedal(l.id);
        for (let m = 1; m <= medal; m++) {
          const key = m === 3 ? 'chrono' : m === 2 ? 'time-silver' : 'time-bronze';
          pay(`${l.id}:${key}`, `Temps ${MEDAL_NAME[m]} · ${l.name}`, MEDAL_PRIZE[m]!);
        }
        const got = this.freedBoulets(l.id);
        for (const id of bouletIdsOf(l)) {
          eraTotal++;
          if (!got.has(id)) continue;
          eraFreed++;
          pay(`b:${l.id}/${id}`, `${characterFor(l.id, id).name} libéré`, PRIZE.boulet);
        }
      }
      if (eraTotal > 0 && eraFreed >= eraTotal) pay(`era:${w.id}`, `Ère ${w.name} : tous les boulets !`, PRIZE.era);
    }
    if (out.length && save) this.save();
    return out;
  }

  /** Les apparences exclusives, et si on les possède. */
  skins(): { skin: SkinDef; owned: boolean }[] {
    const allStars = this.totalStars() >= PLANNED_STARS;
    const bought = new Set(this.data.skinsBought ?? []);
    return SKINS.map((skin) => {
      const src = skin.source;
      const owned =
        src.kind === 'knight' ? this.data.knights.includes(src.knight) : src.kind === 'shop' ? bought.has(skin.id) : allStars;
      return { skin, owned };
    });
  }

  /** Prix d'une apparence de la boutique (Ristourne comprise). */
  skinPrice(id: string): number {
    const src = skinById(id)?.source;
    if (src?.kind !== 'shop') return Infinity;
    return this.hasTalent('discount') ? Math.round(src.price * DISCOUNT) : src.price;
  }

  /** Achète une apparence de la boutique, et la porte aussitôt. */
  buySkin(id: string): boolean {
    const price = this.skinPrice(id);
    if (!Number.isFinite(price) || this.coins < price || (this.data.skinsBought ?? []).includes(id)) return false;
    this.data.coinsSpent += price;
    (this.data.skinsBought ??= []).push(id);
    this.data.skin = id;
    this.save();
    return true;
  }

  // ————————————————————————————————————— Entraînement des chevaliers
  /** Boulets libérés au total (captifs des niveaux, chevaliers exclus). */
  troopEarned(): number {
    let n = 0;
    for (const w of WORLDS)
      for (const l of w.levels) {
        const got = this.freedBoulets(l.id);
        n += bouletIdsOf(l).filter((id) => !id.startsWith('kb') && got.has(id)).length;
      }
    return n;
  }

  /** Boulets libérés encore disponibles pour entraîner les chevaliers. */
  get troop(): number {
    return Math.max(0, this.troopEarned() - (this.data.troopSpent ?? 0));
  }

  knightLevel(id: string | null | undefined): number {
    if (!id) return 1;
    return Math.min(KNIGHT_MAX_LEVEL, Math.max(1, this.data.knightLevels?.[id] ?? 1));
  }

  /** Coût du prochain niveau d'un chevalier (null : au maximum). */
  trainCost(id: string): number | null {
    const next = this.knightLevel(id) + 1;
    return next > KNIGHT_MAX_LEVEL ? null : TRAIN_COST[next]!;
  }

  /** Entraîne un chevalier possédé : dépense des boulets libérés. */
  trainKnight(id: string): boolean {
    const cost = this.trainCost(id);
    if (cost === null || !this.data.knights.includes(id) || this.troop < cost) return false;
    this.data.troopSpent = (this.data.troopSpent ?? 0) + cost;
    (this.data.knightLevels ??= {})[id] = this.knightLevel(id) + 1;
    this.save();
    return true;
  }

  /** Apparence active (si elle est bien débloquée). */
  activeSkin(): SkinDef | undefined {
    const id = this.data.skin;
    if (!id) return undefined;
    return this.skins().find((k) => k.owned && k.skin.id === id)?.skin;
  }

  setSkin(id: string | null): void {
    if (id !== null && !this.skins().some((k) => k.owned && k.skin.id === id)) return;
    this.data.skin = id;
    this.save();
  }

  // ————————————————————————————————————— Pièces et boutique
  /** Solde du porte-monnaie. */
  get coins(): number {
    return Math.max(0, this.data.coinsEarned - this.data.coinsSpent);
  }

  /**
   * Encaisse les pièces d'une partie (terminée ou non : elles sont acquises
   * même en cas d'échec).
   */
  bankCoins(levelId: string, collected: number, _total = 0, already = 0): CoinReport {
    const best = this.data.coinBest[levelId] ?? 0;
    const newBest = collected > best;
    if (newBest) this.data.coinBest[levelId] = collected;
    this.data.coinsEarned += Math.max(0, collected - already);
    this.save();
    return { collected, bonus: 0, newBest };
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

  /** Prix d'un boost (Ristourne comprise). */
  price(id: BoostId): number {
    const base = boostById(id).price;
    return this.hasTalent('discount') ? Math.round(base * DISCOUNT) : base;
  }

  /** Achète un boost : renvoie false si le solde ne suffit pas. */
  buy(id: BoostId): boolean {
    const price = this.price(id);
    if (this.coins < price) return false;
    this.data.coinsSpent += price;
    this.data.boostsBought[id] = (this.data.boostsBought[id] ?? 0) + 1;
    this.save();
    return true;
  }

  /** Boosts emportés au prochain niveau : ceux choisis et encore en stock. */
  loadout(): BoostId[] {
    return this.data.loadout.filter((id) => boostById(id)?.loadout && this.boostCount(id) > 0);
  }

  /** Coche ou décoche un boost à emporter. */
  toggleLoadout(id: BoostId): void {
    if (!BOOSTS.some((b) => b.id === id && b.loadout)) return;
    const on = this.loadout().includes(id);
    this.data.loadout = on ? this.data.loadout.filter((x) => x !== id) : [...this.data.loadout.filter((x) => x !== id), id];
    this.save();
  }

  /** Consomme un boost du stock : renvoie false s'il n'y en a plus. */
  useBoost(id: BoostId): boolean {
    if (this.boostCount(id) <= 0) return false;
    this.data.boostsUsed[id] = (this.data.boostsUsed[id] ?? 0) + 1;
    this.save();
    return true;
  }

  /** Boutons secrets trouvés dans ce niveau (toutes parties confondues). */
  secretsFound(levelId: string): ReadonlySet<string> {
    return new Set(this.data.secrets?.[levelId] ?? []);
  }

  /** Retient des secrets trouvés (même si la partie n'est pas gagnée). */
  addSecrets(levelId: string, ids: readonly string[], save = true): void {
    if (!ids.length) return;
    const all = (this.data.secrets ??= {});
    all[levelId] = [...new Set([...(all[levelId] ?? []), ...ids])];
    if (save) this.save();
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

  get musicOff(): boolean {
    return this.data.musicOff ?? this.data.muted;
  }

  /** Réglages : musique, effets sonores, vibrations. */
  setPref(key: 'muted' | 'musicOff' | 'hapticsOff', off: boolean): void {
    this.data[key] = off;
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
    if (i === 0 || this.allErasOpen) return true;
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
