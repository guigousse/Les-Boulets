/**
 * Point d'entrée : machine à états de l'application (menu → jeu → pause /
 * plus de boulets / temps écoulé / célébration), boucle d'animation et câblage des modules.
 */
import '@fontsource/lilita-one/400.css';
import './ui/style.css';
import { Synth } from './audio/synth';
import { Music } from './audio/music';
import type { MusicId } from './audio/music';
import { WORLDS, findLevel } from './data/worlds';
import type { LevelEntry, WorldDef } from './data/types';
import { Progress } from './game/progress';
import { connectCloudSave } from './game/cloud-save';
import type { KVStorage } from './game/progress';
import { GameSession } from './game/session';
import type { FxSink } from './game/session';
import { Input } from './input/input';
import { BAR_H, drawHud, hudLayout, hudTop } from './render/hud';
import type { BoostView, Insets } from './render/hud';
import { BOOSTS } from './data/shop';
import type { BoostId } from './data/shop';
import type { BoostOffer } from './ui/screens';
import type { CoinReport } from './game/progress';
import { WorldRenderer } from './render/renderer';
import { World3D } from './render3d/world3d';
import { Screens } from './ui/screens';
import { DRAFT_KEY, TEST_START_KEY, migrate, playable } from './editor/model';
import { haptics } from './platform/haptics';

type Mode = 'menu' | 'playing' | 'paused' | 'over' | 'celebrate';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const ctx = canvas.getContext('2d')!;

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
/** Mode test de l'éditeur : on joue la salle du brouillon, sans toucher à la sauvegarde. */
const testMode = new URLSearchParams(location.search).has('test');
/** Section de départ du test (celle de la salle éditée). */
let testStart = 0;
const toEditor = (): void => void (location.href = './editor.html');
const progress = new Progress(storage);
// Primes des exploits déjà accomplis (sauvegardes d'avant les primes).
progress.claimRewards();
const synth = new Synth();
synth.muted = progress.data.muted;
const music = new Music();
music.muted = progress.musicOff;
haptics.enabled = !progress.data.hapticsOff;
synth.onReady = (c, dest) => music.attach(c, dest);
// Le son ne peut démarrer qu'après un geste : le premier toucher, où qu'il soit.
window.addEventListener('pointerdown', () => synth.unlock(), { once: true, capture: true });
const screens = new Screens(ui, progress);
const flat = new WorldRenderer(WORLDS[0]!.theme);
/** Rendu 3D cartoon ; absent si l'appareil n'a pas WebGL. */
const solid = ((): World3D | null => {
  try {
    return new World3D(document.getElementById('gl') as HTMLCanvasElement);
  } catch {
    return null;
  }
})();
let want3d = storage.getItem('boulets-vue') !== '2d';
/** Le niveau en cours a tous ses modèles 3D. */
let can3d = false;
let renderer: WorldRenderer | World3D = flat;
const viewBtn = document.getElementById('view') as HTMLButtonElement;
function pickRenderer(): void {
  renderer = solid && can3d && want3d ? solid : flat;
  viewBtn.textContent = renderer === solid ? 'Voir en 2D' : 'Voir en 3D';
}
viewBtn.addEventListener('click', () => {
  want3d = !want3d;
  storage.setItem('boulets-vue', want3d ? '3d' : '2d');
  pickRenderer();
});
const input = new Input(canvas);

let mode: Mode = 'menu';
let session: GameSession | null = null;
// Mode ?dev : la partie en cours est accessible depuis la console (tests visuels).
if (dev) (window as unknown as { __session: () => GameSession | null }).__session = () => session;
let current: { level: LevelEntry; world: WorldDef } | null = null;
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
  for (const r of [flat, solid]) r?.camera.resize(cssW, cssH, hudTop(insets) + BAR_H + 8, insets.bottom + 74);
}
window.addEventListener('resize', resize);
resize();
// La police du décor (plaques d'indice) doit être chargée avant la mise en cache.
void document.fonts?.load('20px "Lilita One"').then(() => {
  flat.invalidate();
  solid?.invalidate();
});

const sink: FxSink = {
  fx: (kind, x, y, n) => renderer.particles.emit(kind, x, y, n),
  sfx: (name, i) => synth.play(name, i),
  haptic: (ms) => haptics.pulse(ms),
  rumble: () => haptics.rumble(),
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
  if (!session || bankedDone || testMode) return;
  if (current) progress.addSecrets(current.level.id, [...session.secrets]);
  progress.addCoins(session.run.coins - banked);
  banked = session.run.coins;
}

/** Fin de partie (quelle qu'elle soit) : pièces encaissées, record et bonus. */
function bankFinal(): CoinReport | null {
  if (!session || bankedDone || !current || testMode) return null;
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
  play: (level: LevelEntry, world: WorldDef) => start(level, world),
  applySettings: () => {
    synth.muted = progress.data.muted;
    music.muted = progress.musicOff;
    haptics.enabled = !progress.data.hapticsOff;
    if (haptics.enabled) haptics.pulse(30);
  },
  isWorldUnlocked: (id: string) => dev || progress.isWorldUnlocked(id),
  isUnlocked: (id: string) => dev || progress.isUnlocked(id),
};

/** Menu : l'écran des ères, ou directement l'ère qu'on vient de jouer. */
function showMenu(): void {
  if (testMode) return toEditor();
  bankFinal();
  mode = 'menu';
  session = null;
  input.enabled = false;
  input.clear();
  music.play('menu');
  music.setIntensity(0.8);
  // Retour d'un niveau : devant le portail de son ère, sa liste de niveaux ouverte.
  if (current) screens.adventure(menuActions, { world: current.world, sheet: true });
  else screens.home(menuActions);
}

function start(level: LevelEntry, world: WorldDef): void {
  if (!level.load) return;
  bankFinal();
  synth.unlock();
  current = { level, world };
  screens.setEra(world.id);
  flat.setTheme(world.theme);
  flat.reset();
  solid?.reset();
  music.play(world.id as MusicId, { boss: !!level.isBoss });
  music.duck(false);
  session = new GameSession(
    level.load(),
    sink,
    testMode
      ? { knightId: progress.data.activeKnight, knightLevel: progress.knightLevel(progress.data.activeKnight), startSection: testStart }
      : {
          knightId: progress.data.activeKnight,
          knightLevel: progress.knightLevel(progress.data.activeKnight),
          perks: progress.perks(),
          skin: progress.activeSkin()?.look ?? null,
          boosts: progress.loadout(),
          onBoostSpent: (id) => progress.useBoost(id),
          collected: progress.freedBoulets(level.id),
          knownKnights: progress.data.knights,
          scoreGoal: level.scoreGoal,
        },
  );
  can3d = World3D.supports(session.runtime);
  pickRenderer();
  banked = 0;
  bankedDone = false;
  if (!testMode && level.introduces && !progress.record(level.id)?.completed) session.banner('NOUVEAU !', level.introduces, 'checkpoint');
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
  music.duck(true);
  screens.pause(resume, restart, showMenu, testMode ? 'Retour à l’éditeur' : undefined);
}

function restart(): void {
  if (current) start(current.level, current.world);
}

function resume(): void {
  music.duck(false);
  screens.clear();
  mode = 'playing';
  input.clear();
}

function gameOver(): void {
  if (!session) return;
  mode = 'over';
  input.clear();
  haptics.notify('error');
  music.duck(true);
  bankPartial();
  const cp = session.checkpoint.section;
  const label = cp === 0 ? 'début du niveau' : `checkpoint ${cp}`;
  const back = () => {
    music.duck(false);
    screens.clear();
    mode = 'playing';
    input.clear();
  };
  // Boulet de renfort : depuis le stock, ou acheté sur place si le porte-monnaie suffit.
  const renfort = (): BoostOffer | null => {
    if (testMode || !session?.canUseBoost('extraBall')) return null;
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

/** Le niveau qui suit (dans l'ère, sinon le premier de l'ère suivante), s'il est ouvert. */
function nextLevel(level: LevelEntry, world: WorldDef): (() => void) | null {
  const order = WORLDS.flatMap((w) => w.levels.map((l) => ({ l, w })));
  const i = order.findIndex((o) => o.l.id === level.id && o.w.id === world.id);
  const n = order[i + 1];
  if (!n || !n.l.load || !progress.isUnlocked(n.l.id)) return null;
  return () => start(n.l, n.w);
}

function celebrate(): void {
  if (!session || !current || !session.completion) return;
  if (testMode) {
    mode = 'celebrate';
    input.enabled = false;
    synth.fanfare();
    const r = session.result();
    screens.testEnd('Salle réussie !', `${Math.round(r.time)} s · ${session.run.score} points`, restart, toEditor);
    return;
  }
  mode = 'celebrate';
  input.enabled = false;
  const result = session.result();
  const flags = progress.submit(result);
  const coins = bankFinal();
  synth.fanfare();
  haptics.notify('success');
  music.duck(true);
  const lvl = current;
  screens.celebration({
    levelName: lvl.level.name,
    levelId: lvl.level.id,
    bouletIds: [...session.runtime.bouletIds],
    // Les boulets sauvés lors des parties précédentes restent comptés au bilan.
    freedIds: new Set([...progress.freedBoulets(lvl.level.id), ...session.run.freed]),
    breakdown: session.completion,
    time: result.time,
    boulets: result.boulets,
    totalBoulets: result.totalBoulets,
    flags,
    knights: result.knightsFreed,
    coins: coins ? { ...coins, total: session.coinTotal, wallet: progress.coins } : null,
    onNext: nextLevel(lvl.level, lvl.world),
    onHome: () => {
      showMenu();
      screens.home(menuActions);
    },
    onReplay: () => start(lvl.level, lvl.world),
    tick: () => synth.countTick(),
    wallet: progress.coins,
    coinLine: (i) => synth.coinLine(i),
    jackpotCoin: (k) => synth.jackpotCoin(k),
    jackpotEnd: () => synth.jackpotEnd(),
  });
}

let last = performance.now();
/** Flippers tenus à l'image précédente : un petit « clac » haptique à chaque frappe. */
let held = { left: false, right: false };
function frame(now: number): void {
  viewBtn.hidden = mode !== 'playing' || !can3d || !solid;
  viewBtn.style.top = `${hudTop(insets) + BAR_H + 14}px`;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (session) {
    if (mode === 'playing') {
      const st = input.state;
      if ((st.left && !held.left) || (st.right && !held.right)) haptics.pulse(6);
      held = { left: st.left, right: st.right };
      session.update(dt, input.state);
      // La musique s'étoffe avec le multiplicateur de combo.
      music.setIntensity(0.3 + 0.7 * Math.min(1, (session.run.multiplier - 1) / 4));
      hintTimer = Math.max(0, hintTimer - dt);
      if (session.status === 'dead') gameOver();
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

/** Lance le test de la salle de l'éditeur ; faux si le brouillon est absent ou illisible. */
function startTest(): boolean {
  try {
    const draft = migrate(JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null'));
    if (!draft) return false;
    const world = WORLDS.find((w) => w.id === draft.era) ?? WORLDS[0]!;
    const n = draft.level.sections.length;
    testStart = Math.max(0, Math.min(n - 1, Number(localStorage.getItem(TEST_START_KEY) ?? 0) || 0));
    const def = playable(draft, 'test');
    start({ id: def.id, number: 0, name: def.name, load: () => playable(draft, 'test') }, world);
    return true;
  } catch {
    return false;
  }
}

// Accès direct : ?level=aztec-1
const direct = new URLSearchParams(location.search).get('level');
const found = direct ? findLevel(direct) : undefined;
if (testMode) {
  if (!startTest()) toEditor();
} else if (found?.level.load && (dev || progress.isUnlocked(found.level.id))) start(found.level, found.world);
else showMenu();
requestAnimationFrame(frame);

// Sauvegarde en ligne (page publiée) : le menu se redessine après la fusion.
void connectCloudSave(progress, () => {
  if (mode === 'menu') showMenu();
});
