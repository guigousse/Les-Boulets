/**
 * Point d'entrée : machine à états de l'application (menu → jeu → pause /
 * plus de boulets / temps écoulé / célébration), boucle d'animation et câblage des modules.
 */
import '@fontsource/lilita-one/400.css';
import './ui/style.css';
import { Synth } from './audio/synth';
import { WORLDS, findLevel } from './data/worlds';
import type { LevelEntry, WorldDef } from './data/types';
import { Progress } from './game/progress';
import { connectCloudSave } from './game/cloud-save';
import type { KVStorage } from './game/progress';
import { GameSession } from './game/session';
import type { FxSink, GameMode } from './game/session';
import { Input } from './input/input';
import { drawHud, hudLayout } from './render/hud';
import type { BoostView, Insets } from './render/hud';
import { BOOSTS } from './data/shop';
import type { BoostId } from './data/shop';
import type { BoostOffer } from './ui/screens';
import type { CoinReport } from './game/progress';
import { WorldRenderer } from './render/renderer';
import { Screens } from './ui/screens';

type Mode = 'menu' | 'playing' | 'paused' | 'over' | 'celebrate';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const ctx = canvas.getContext('2d', { alpha: false })!;

const storage: KVStorage = (() => {
  try {
    localStorage.setItem('__t', '1');
    localStorage.removeItem('__t');
    return localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
  }
})();

const dev = new URLSearchParams(location.search).has('dev');
const progress = new Progress(storage);
// Primes des exploits déjà accomplis (sauvegardes d'avant les primes).
progress.claimRewards();
const synth = new Synth();
synth.muted = progress.data.muted;
const screens = new Screens(ui, progress);
const renderer = new WorldRenderer(WORLDS[0]!.theme);
const input = new Input(canvas);

let mode: Mode = 'menu';
let session: GameSession | null = null;
let current: { level: LevelEntry; world: WorldDef; mode: GameMode } | null = null;
let cssW = 0;
let cssH = 0;
let dpr = 1;
let insets: Insets = { top: 0, bottom: 0 };
let hintTimer = 0;
let celebrateTimer = -1;
/** Pièces de la partie en cours déjà versées au porte-monnaie. */
let banked = 0;
let bankedDone = false;

const probe = document.createElement('div');
probe.id = 'inset-probe';
document.body.append(probe);

function resize(): void {
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const cs = getComputedStyle(probe);
  insets = { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 };
  renderer.camera.resize(cssW, cssH, insets.top + 96, insets.bottom + 74);
}
window.addEventListener('resize', resize);
resize();
// La police du décor (plaques d'indice) doit être chargée avant la mise en cache.
void document.fonts?.load('20px "Lilita One"').then(() => renderer.invalidate());

const sink: FxSink = {
  fx: (kind, x, y, n) => renderer.particles.emit(kind, x, y, n),
  sfx: (name, i) => synth.play(name, i),
  haptic: (ms) => navigator.vibrate?.(ms),
};

/** Boosts montrés en jeu : le bouton du canon emporté, tant qu'il n'a pas tiré. */
function boostViews(): BoostView[] {
  const s = session;
  if (!s || !s.cannonReady) return [];
  return [{ id: 'cannon', stock: 0, usable: s.canUseBoost('cannon'), used: false, active: 0 }];
}

/** Déclenche un boost : le stock baisse seulement s'il a vraiment servi. */
function fireBoost(id: BoostId): boolean {
  if (!session || !session.canUseBoost(id)) return false;
  // Le canon emporté a déjà été choisi : il est retiré du stock quand il tire.
  if (id === 'cannon') return session.useBoost(id);
  if (progress.boostCount(id) <= 0 || !session.useBoost(id)) return false;
  progress.useBoost(id);
  return true;
}

/** Verse au porte-monnaie les pièces ramassées depuis le dernier versement. */
function bankPartial(): void {
  if (!session || bankedDone) return;
  progress.addCoins(session.run.coins - banked);
  banked = session.run.coins;
}

/** Fin de partie (quelle qu'elle soit) : pièces encaissées, record et bonus. */
function bankFinal(): CoinReport | null {
  if (!session || bankedDone || !current) return null;
  bankedDone = true;
  return progress.bankCoins(current.level.id, session.run.coins, session.coinTotal, banked);
}

input.layout = () =>
  mode === 'playing' ? hudLayout(cssW, cssH, insets, !!session?.awaitingLaunch, boostViews().map((b) => b.id)) : null;
input.onBoost = (id) => {
  if (mode === 'playing') fireBoost(id);
};
input.onFirstGesture = () => synth.unlock();
input.onLaunch = () => {
  if (mode === 'playing') session?.launch();
};
input.onPause = () => {
  if (mode === 'playing') pause();
  else if (mode === 'paused') resume();
};

const menuActions = {
  play: (level: LevelEntry, world: WorldDef, gameMode: GameMode) => start(level, world, gameMode),
  toggleMute: () => {
    progress.setMuted(!progress.data.muted);
    synth.muted = progress.data.muted;
  },
  isWorldUnlocked: (id: string) => dev || progress.isWorldUnlocked(id),
  isUnlocked: (id: string) => dev || progress.isUnlocked(id),
  isChronoUnlocked: (id: string) => dev || progress.isChronoUnlocked(id),
};

/** Menu : l'écran des ères, ou directement l'ère qu'on vient de jouer. */
function showMenu(): void {
  bankFinal();
  mode = 'menu';
  session = null;
  input.enabled = false;
  input.clear();
  if (current) screens.era(current.world, menuActions);
  else screens.home(menuActions);
}

function start(level: LevelEntry, world: WorldDef, gameMode: GameMode = 'classic'): void {
  if (!level.load) return;
  bankFinal();
  synth.unlock();
  current = { level, world, mode: gameMode };
  screens.setEra(world.id);
  renderer.setTheme(world.theme);
  renderer.reset();
  session = new GameSession(level.load(), sink, {
    knightId: progress.data.activeKnight,
    mode: gameMode,
    perks: progress.perks(),
    skin: progress.activeSkin()?.look ?? null,
    boosts: progress.loadout(),
    onBoostSpent: (id) => progress.useBoost(id),
  });
  banked = 0;
  bankedDone = false;
  if (gameMode === 'chrono') session.banner('MODE CHRONO', 'Atteignez le portail avant la fin du temps !', 'checkpoint');
  else if (level.introduces && !progress.record(level.id)?.completed) session.banner('NOUVEAU !', level.introduces, 'checkpoint');
  if (dev) (window as unknown as { __boulets: unknown }).__boulets = { session };
  screens.clear();
  mode = 'playing';
  input.enabled = true;
  input.clear();
  hintTimer = 4;
  celebrateTimer = -1;
}

function pause(): void {
  bankPartial();
  mode = 'paused';
  input.clear();
  screens.pause(
    resume,
    restart,
    showMenu,
  );
}

function restart(): void {
  if (current) start(current.level, current.world, current.mode);
}

function resume(): void {
  screens.clear();
  mode = 'playing';
  input.clear();
}

function gameOver(): void {
  if (!session) return;
  mode = 'over';
  input.clear();
  bankPartial();
  const cp = session.checkpoint.section;
  const label = cp === 0 ? 'début du niveau' : `checkpoint ${cp}`;
  const back = () => {
    screens.clear();
    mode = 'playing';
    input.clear();
  };
  // Boulet de renfort : depuis le stock, ou acheté sur place si le porte-monnaie suffit.
  const renfort = (): BoostOffer | null => {
    if (!session?.canUseBoost('extraBall')) return null;
    const n = progress.boostCount('extraBall');
    if (n > 0) return { count: n, use: () => fireBoost('extraBall') && back() };
    const price = progress.price('extraBall');
    if (progress.coins < price) return null;
    return { count: 0, price, use: () => progress.buy('extraBall') && fireBoost('extraBall') && back() };
  };
  screens.gameOver(
    label,
    () => {
      session?.continueFromCheckpoint();
      back();
    },
    restart,
    showMenu,
    { extraBall: renfort(), coins: session.run.coins },
  );
}

function timeUp(): void {
  if (!session) return;
  mode = 'over';
  input.clear();
  screens.timeUp(session.run.freed.size, session.runtime.totalBoulets, restart, () => {
    if (current) start(current.level, current.world, 'classic');
  }, showMenu);
}

function celebrate(): void {
  if (!session || !current || !session.completion) return;
  mode = 'celebrate';
  input.enabled = false;
  const result = session.result();
  const flags = progress.submit(result);
  const coins = bankFinal();
  synth.fanfare();
  const lvl = current;
  screens.celebration({
    levelName: lvl.level.name,
    levelId: lvl.level.id,
    bouletIds: [...session.runtime.bouletIds],
    freedIds: new Set(session.run.freed),
    breakdown: session.completion,
    time: result.time,
    boulets: result.boulets,
    totalBoulets: result.totalBoulets,
    flags,
    knights: result.knightsFreed,
    coins: coins ? { ...coins, total: session.coinTotal, wallet: progress.coins } : null,
    chrono: session.timeLeft !== null ? { left: session.timeLeft, best: progress.chronoBest(lvl.level.id) ?? result.time } : null,
    onContinue: showMenu,
    onReplay: () => start(lvl.level, lvl.world, lvl.mode),
    tick: () => synth.countTick(),
  });
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (session) {
    if (mode === 'playing') {
      session.update(dt, input.state);
      hintTimer = Math.max(0, hintTimer - dt);
      if (session.status === 'dead') gameOver();
      if (session.status === 'timeout') timeUp();
      if (session.status === 'complete') {
        if (celebrateTimer < 0) celebrateTimer = 1.1;
        celebrateTimer -= dt;
        if (celebrateTimer <= 0) celebrate();
      }
    }
    if (mode !== 'menu') {
      renderer.update(mode === 'playing' ? dt : dt * 0.2, session);
      renderer.draw(ctx, dpr, session);
      if (mode !== 'celebrate')
        drawHud(ctx, dpr, cssW, cssH, insets, session, now / 1000, hintTimer > 0 && (input.usedTouch || 'ontouchstart' in window), boostViews());
    }
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#120d0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'playing') pause();
  else if (document.hidden) bankPartial();
});

// Accès direct : ?level=aztec-1
const direct = new URLSearchParams(location.search).get('level');
const found = direct ? findLevel(direct) : undefined;
const directMode: GameMode = new URLSearchParams(location.search).get('mode') === 'chrono' ? 'chrono' : 'classic';
if (found?.level.load && (dev || progress.isUnlocked(found.level.id))) start(found.level, found.world, directMode);
else showMenu();
requestAnimationFrame(frame);

// Sauvegarde en ligne (page publiée) : le menu se redessine après la fusion.
void connectCloudSave(progress, () => {
  if (mode === 'menu') showMenu();
});
