/**
 * Étoiles, primes, talents et apparences.
 */
import { describe, expect, test } from 'vitest';
import { allLevels, bouletIdsOf, findLevel, WORLDS } from '../data/worlds';
import { medalScores, medalTimes, PLANNED_STARS, scoreMedal, PRIZE, SKINS, TALENTS, timeMedal, TREASURE_COINS } from '../data/rewards';
import { MemoryStorage, Progress } from './progress';
import type { LevelResult } from './progress';
import { GameSession, STEP, timeGoal } from './session';
import type { InputState } from './session';
import { START_BALLS } from './scoring';

const idle: InputState = { left: false, right: false, nudge: false };
const load = (id: string) => findLevel(id)!.level.load!();
const entry = (id: string) => findLevel(id)!.level;

function result(id: string, over: Partial<LevelResult> = {}): LevelResult {
  const ids = bouletIdsOf(entry(id));
  return { levelId: id, score: 1000, time: 9999, boulets: 0, freedIds: [], totalBoulets: ids.length, drains: 1, knightsFreed: [], ...over };
}

function all(id: string, over: Partial<LevelResult> = {}): LevelResult {
  const ids = bouletIdsOf(entry(id));
  return result(id, { boulets: ids.length, freedIds: ids, drains: 0, ...over });
}

describe('étoiles et primes', () => {
  test('5 étoiles par niveau ; talents étalés sur les 125 étoiles du jeu complet', () => {
    const p = new Progress(new MemoryStorage());
    const n = allLevels().filter((e) => e.level.load).length;
    expect(p.maxStars()).toBe(n * 5);
    expect(allLevels().length * 5).toBe(PLANNED_STARS);
    expect(p.totalStars()).toBe(0);
    const steps = TALENTS.map((t) => t.stars);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    expect(steps[0]).toBeLessThanOrEqual(6);
    expect(steps[steps.length - 1]).toBeGreaterThan(PLANNED_STARS * 0.8);
    expect(steps[steps.length - 1]).toBeLessThan(PLANNED_STARS);
    // Chaque niveau jouable a un score à battre.
    for (const e of allLevels()) if (e.level.load) expect(e.level.scoreGoal).toBeGreaterThan(0);
  });

  test('étoile Score : bronze, argent puis or (le score à battre), chaque palier payé une fois', () => {
    expect(medalScores(80000)).toEqual([80000, 60000, 40000]);
    expect(scoreMedal(59999, 80000)).toBe(1);
    expect(scoreMedal(39999, 80000)).toBe(0);
    const p = new Progress(new MemoryStorage());
    const goal = entry('aztec-1').scoreGoal!;
    const [, silver, bronze] = medalScores(goal);
    const f = p.submit(result('aztec-1', { score: bronze - 1 }));
    expect(p.stars('aztec-1').score).toBe(false);
    expect(f.rewards.some((r) => r.key.includes('score'))).toBe(false);
    expect(p.submit(result('aztec-1', { score: silver })).rewards.map((r) => r.key)).toEqual(['aztec-1:score-bronze', 'aztec-1:score-silver']);
    expect(p.scoreMedal('aztec-1')).toBe(2);
    expect(p.stars('aztec-1').score).toBe(true);
    expect(p.submit(result('aztec-1', { score: goal })).rewards.map((r) => r.key)).toEqual(['aztec-1:score']);
    expect(p.scoreMedal('aztec-1')).toBe(3);
  });

  test('terminer, tout libérer, Perfect, Chrono : chaque exploit payé une fois', () => {
    const p = new Progress(new MemoryStorage());
    const ids = bouletIdsOf(entry('aztec-1'));
    const f1 = p.submit(result('aztec-1', { boulets: 1, freedIds: [ids[0]!] }));
    expect(p.starCount('aztec-1')).toBe(1);
    expect(f1.rewards.map((r) => r.key).sort()).toEqual([`aztec-1:clear`, `b:aztec-1/${ids[0]}`].sort());
    const wallet = p.coins;
    expect(wallet).toBe(PRIZE.clear + PRIZE.boulet);
    // Le reste des boulets, dans une autre partie, sans Perfect : l'étoile « boulets » est cumulée.
    const f2 = p.submit(result('aztec-1', { boulets: ids.length - 1, freedIds: ids.slice(1) }));
    expect(p.stars('aztec-1').boulets).toBe(true);
    expect(p.stars('aztec-1').perfect).toBe(false);
    expect(f2.rewards.reduce((n, r) => n + r.coins, 0)).toBe(PRIZE.boulets + PRIZE.boulet * (ids.length - 1));
    // Sans perdre de vie (même sans libérer de boulet), puis dans le temps.
    const f3 = p.submit(result('aztec-1', { drains: 0 }));
    expect(f3.rewards.map((r) => r.key)).toEqual(['aztec-1:perfect']);
    p.submit(all('aztec-1', { score: 10 ** 7 }));
    const goal = timeGoal(load('aztec-1'));
    expect(p.submit(result('aztec-1', { time: goal + 1 })).rewards.map((r) => r.key)).toEqual(['aztec-1:time-bronze', 'aztec-1:time-silver']);
    const f4 = p.submit(result('aztec-1', { time: goal }));
    expect(f4.rewards.map((r) => r.key)).toEqual(['aztec-1:chrono']);
    expect(p.starCount('aztec-1')).toBe(5);
    // Rien de plus la fois suivante.
    expect(p.submit(all('aztec-1', { time: 1 })).rewards).toEqual([]);
  });

  test('étoile « temps » : bronze, argent puis or, chaque palier payé une fois', () => {
    expect(medalTimes(180)).toEqual([180, 225, 270]);
    expect(timeMedal(181, 180)).toBe(2);
    expect(timeMedal(270, 180)).toBe(1);
    expect(timeMedal(271, 180)).toBe(0);
    const p = new Progress(new MemoryStorage());
    const goal = timeGoal(load('aztec-1'));
    const [g, sv, b] = medalTimes(goal);
    expect(p.submit(result('aztec-1', { time: b + 1 })).rewards.some((r) => r.key.includes('time'))).toBe(false);
    expect(p.stars('aztec-1').time).toBe(false);
    expect(p.submit(result('aztec-1', { time: b })).rewards.map((r) => r.key)).toContain('aztec-1:time-bronze');
    expect(p.timeMedal('aztec-1')).toBe(1);
    expect(p.stars('aztec-1').time).toBe(true);
    const keys = p.submit(result('aztec-1', { time: g })).rewards.map((r) => r.key);
    expect(keys).toEqual(expect.arrayContaining(['aztec-1:time-silver', 'aztec-1:chrono']));
    expect(keys).not.toContain('aztec-1:time-bronze');
    expect(p.timeMedal('aztec-1')).toBe(3);
    expect(sv).toBeGreaterThan(g);
  });

  test('newStars : les étoiles gagnées ou montées de palier pendant la partie', () => {
    const p = new Progress(new MemoryStorage());
    const goal = entry('aztec-1').scoreGoal!;
    const [, silver, bronze] = medalScores(goal);
    expect(p.submit(result('aztec-1', { score: bronze })).newStars.sort()).toEqual(['clear', 'score']);
    expect(p.submit(result('aztec-1', { score: bronze })).newStars).toEqual([]);
    expect(p.submit(result('aztec-1', { score: silver, drains: 0 })).newStars.sort()).toEqual(['perfect', 'score']);
  });

  test('un ancien succès en mode Chrono garde son étoile « temps »', () => {
    const p = new Progress(new MemoryStorage());
    p.submit(result('aztec-2'));
    expect(p.stars('aztec-2').time).toBe(false);
    p.merge({ ...p.data, chrono: { 'aztec-2': 200 } });
    expect(p.stars('aztec-2').time).toBe(true);
  });

  test('les exploits d’avant les primes sont payés au chargement, une seule fois', () => {
    const storage = new MemoryStorage();
    const old = new Progress(storage);
    old.submit(all('aztec-1'));
    old.data.rewarded = [];
    old.data.coinsEarned = 0;
    old.save();
    const p = new Progress(storage);
    const paid = p.claimRewards();
    expect(paid.length).toBeGreaterThan(0);
    expect(p.coins).toBe(paid.reduce((n, r) => n + r.coins, 0));
    expect(p.claimRewards()).toEqual([]);
    // Deux appareils qui encaissent la même prime ne la doublent pas.
    const q = new Progress(new MemoryStorage());
    q.merge(p.data);
    q.claimRewards();
    p.merge(q.data);
    expect(p.coins).toBe(paid.reduce((n, r) => n + r.coins, 0));
  });

  test('une ère entièrement libérée : prime d’ère', () => {
    const p = new Progress(new MemoryStorage());
    const aztec = WORLDS.find((w) => w.id === 'aztec')!;
    let flags = null;
    for (const l of aztec.levels) if (l.load) flags = p.submit(all(l.id));
    expect(flags!.rewards.some((r) => r.key === 'era:aztec' && r.coins === PRIZE.era)).toBe(true);
  });
});

describe('apparences exclusives', () => {
  test('peu nombreuses : une armure par chevalier, la boutique, les étoiles', () => {
    expect(SKINS.length).toBeLessThanOrEqual(14);
    expect(SKINS.filter((k) => k.source.kind === 'knight')).toHaveLength(5);
    expect(SKINS.filter((k) => k.source.kind === 'stars')).toHaveLength(1);
    expect(new Set(SKINS.map((k) => k.id)).size).toBe(SKINS.length);
    for (const k of SKINS) expect(k.look.finish, k.id).toBeDefined();
  });

  test('vaincre un boss donne l’armure de son chevalier', () => {
    const p = new Progress(new MemoryStorage());
    p.setSkin('k-brise-roc');
    expect(p.activeSkin()).toBeUndefined();
    const f = p.submit(all('aztec-5', { knightsFreed: ['brise-roc'] }));
    expect(f.newSkins.map((k) => k.id)).toEqual(['k-brise-roc']);
    p.setSkin('k-brise-roc');
    expect(p.activeSkin()?.id).toBe('k-brise-roc');
  });

  test('la boutique vend les autres : achat avec les pièces, porté aussitôt', () => {
    const p = new Progress(new MemoryStorage());
    expect(p.buySkin('jade')).toBe(false);
    p.data.coinsEarned = 450;
    expect(p.skinPrice('jade')).toBe(400);
    expect(p.buySkin('k-tonnerre')).toBe(false);
    expect(p.buySkin('jade')).toBe(true);
    expect(p.coins).toBe(50);
    expect(p.activeSkin()?.id).toBe('jade');
    expect(p.buySkin('jade')).toBe(false);
  });

  test('les captifs des niveaux sont génériques, plus des apparences', () => {
    const p = new Progress(new MemoryStorage());
    const f = p.submit(all('aztec-1'));
    expect(f.newSkins).toEqual([]);
    expect(p.skins().every((k) => SKINS.includes(k.skin))).toBe(true);
  });
});

describe('entraînement des chevaliers', () => {
  test('les boulets libérés entraînent les chevaliers, jusqu’au niveau 3', () => {
    const p = new Progress(new MemoryStorage());
    expect(p.troop).toBe(0);
    for (const id of ['aztec-1', 'aztec-2', 'aztec-3', 'aztec-4']) p.submit(all(id));
    const earned = p.troop;
    expect(earned).toBeGreaterThanOrEqual(12);
    // Pas de chevalier : rien à entraîner.
    expect(p.trainKnight('brise-roc')).toBe(false);
    p.submit(all('aztec-5', { knightsFreed: ['brise-roc'] }));
    // Le chevalier libéré ne compte pas comme boulet à dépenser.
    expect(p.troop).toBe(earned);
    expect(p.knightLevel('brise-roc')).toBe(1);
    expect(p.trainCost('brise-roc')).toBe(4);
    expect(p.trainKnight('brise-roc')).toBe(true);
    expect(p.knightLevel('brise-roc')).toBe(2);
    expect(p.trainKnight('brise-roc')).toBe(true);
    expect(p.knightLevel('brise-roc')).toBe(3);
    expect(p.trainCost('brise-roc')).toBeNull();
    expect(p.trainKnight('brise-roc')).toBe(false);
    expect(p.troop).toBe(earned - 12);
  });

  test('fusion : le niveau le plus haut et les boulets dépensés sont gardés', () => {
    const a = new Progress(new MemoryStorage());
    for (const id of ['aztec-1', 'aztec-2', 'aztec-3']) a.submit(all(id));
    a.submit(all('aztec-5', { knightsFreed: ['brise-roc'] }));
    a.trainKnight('brise-roc');
    const b = new Progress(new MemoryStorage());
    b.merge(a.data);
    expect(b.knightLevel('brise-roc')).toBe(2);
    expect(b.troop).toBe(a.troop);
  });

  test('le niveau du chevalier renforce son pouvoir en partie', () => {
    const lvl = (n: number) => new GameSession(entry('aztec-1').load!(), undefined, { knightId: 'nova', knightLevel: n });
    expect(lvl(1).run.multiplier).toBe(2);
    expect(lvl(2).run.multiplier).toBe(3);
    expect(lvl(3).run.comboFloor).toBeGreaterThan(lvl(2).run.comboFloor);
  });
});

describe('talents', () => {
  test('Ristourne et Second souffle', () => {
    const p = new Progress(new MemoryStorage());
    expect(p.price('shield')).toBe(100);
    for (const e of allLevels()) if (e.level.load) p.submit(all(e.level.id, { score: 10 ** 7 }));
    for (const e of allLevels()) if (e.level.load) p.submit(all(e.level.id, { time: 1 }));
    expect(p.totalStars()).toBe(p.maxStars());
    // 5 étoiles par niveau jouable ; la Ristourne s'ouvre à 78 étoiles
    // (atteignable une fois les ères en refonte de nouveau jouables).
    expect(p.totalStars()).toBe(5 * allLevels().filter((e) => e.level.load).length);
    expect(p.hasTalent('discount')).toBe(p.totalStars() >= 78);
    expect(p.hasTalent('discount', 77)).toBe(false);
    const s = new GameSession(load('aztec-1'), undefined, { perks: { secondWind: true } });
    s.run.score = 1000;
    s.checkpoint.run.score = 1000;
    s.continueFromCheckpoint();
    expect(s.run.score).toBe(1000);
  });

  test('les talents s’ouvrent avec les étoiles, Trésor de fin paie à chaque niveau', () => {
    const p = new Progress(new MemoryStorage());
    const levels = allLevels().filter((e) => e.level.load).map((e) => e.level.id);
    p.submit(all(levels[0]!, { score: 10 ** 7 }));
    expect(p.hasTalent('treasure')).toBe(false);
    const f = p.submit(all(levels[0]!, { time: 1 }));
    expect(f.newTalents.map((t) => t.id)).toEqual(['treasure']);
    expect(f.treasure).toBe(0);
    const before = p.coins;
    const g = p.submit(result(levels[0]!));
    expect(g.treasure).toBe(TREASURE_COINS);
    expect(p.coins).toBe(before + TREASURE_COINS);
    expect(p.perks().treasure).toBe(true);
    expect(p.perks().extraBall).toBeUndefined();
  });

  test('Boulet de rab, Fanfare, Combo long, Secousse vive en partie', () => {
    const def = load('aztec-1');
    expect(new GameSession(def).run.balls).toBe(START_BALLS);
    expect(new GameSession(def, undefined, { perks: { extraBall: true } }).run.balls).toBe(START_BALLS + 1);
    expect(new GameSession(def).timeGoal).toBe(timeGoal(def));
    expect(new GameSession(def, undefined, { perks: { fanfare: true } }).shieldTime).toBe(10);
    const combo = new GameSession(def, undefined, { perks: { longCombo: true } });
    combo.run.hit(10);
    expect(combo.run.comboTimer).toBe(4);
    const slow = new GameSession(def);
    const fast = new GameSession(def, undefined, { perks: { quickNudge: true } });
    for (const s of [slow, fast]) {
      s.nudgeCharge = 0;
      for (let i = 0; i < 120; i++) s.update(STEP, idle);
    }
    expect(fast.nudgeCharge).toBeGreaterThan(slow.nudgeCharge * 1.35);
  });

  test('Ange gardien : la première chute est rattrapée, pas la seconde', () => {
    const s = new GameSession(load('aztec-1'), undefined, { perks: { guardian: true } });
    const oy = s.runtime.rooms[0]!.originY;
    const drop = () => {
      s.spawnTimer = 0;
      s.cannon = null;
      s.ball.frozen = false;
      s.ball.x = 200;
      s.ball.y = oy + 660;
      s.ball.vx = 0;
      s.ball.vy = 700;
      for (let i = 0; i < 30; i++) s.update(STEP, idle);
    };
    drop();
    expect(s.run.drains).toBe(0);
    expect(s.guardianLeft).toBe(0);
    drop();
    expect(s.run.drains).toBe(1);
  });
});
