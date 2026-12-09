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
import type { Insets } from './render/hud';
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

input.layout = () => (mode === 'playing' ? hudLayout(cssW, cssH, insets, !!session?.awaitingLaunch) : null);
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
  mode = 'menu';
  session = null;
  input.enabled = false;
  input.clear();
  if (current) screens.era(current.world, menuActions);
  else screens.home(menuActions);
}

function start(level: LevelEntry, world: WorldDef, gameMode: GameMode = 'classic'): void {
  if (!level.load) return;
  synth.unlock();
  current = { level, world, mode: gameMode };
  screens.setEra(world.id);
  renderer.setTheme(world.theme);
  renderer.reset();
  session = new GameSession(level.load(), sink, { knightId: progress.data.activeKnight, mode: gameMode });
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
  const cp = session.checkpoint.section;
  const label = cp === 0 ? 'début du niveau' : `checkpoint ${cp}`;
  screens.gameOver(
    label,
    () => {
      session?.continueFromCheckpoint();
      screens.clear();
      mode = 'playing';
    },
    restart,
    showMenu,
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
      if (mode !== 'celebrate') drawHud(ctx, dpr, cssW, cssH, insets, session, now / 1000, hintTimer > 0 && (input.usedTouch || 'ontouchstart' in window));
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
