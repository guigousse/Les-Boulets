/**
 * Pièces, jarres, porte-monnaie, boutique et boosts.
 */
import { describe, expect, test, vi } from 'vitest';
import { allLevels, findLevel } from '../data/worlds';
import { coinPositions, levelCoinTotal } from '../data/coins';
import { BOOSTS } from '../data/shop';
import { ROOM_W } from '../data/geometry';
import { BonusCoin, Coin, Gear, Jar } from './entities';
import { MemoryStorage, Progress } from './progress';
import { AIM_CANNON_SPEED, AIM_CANNON_SWEEP, CANNON, CANNON_TURN_SLOW, GameSession, SHIELD_Y, STEP } from './session';
import type { InputState } from './session';

const idle: InputState = { left: false, right: false, nudge: false };
const playable = allLevels()
  .map((e) => e.level)
  .filter((l) => l.load);
const load = (id: string) => findLevel(id)!.level.load!();

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * Rend la main à la boucle d'événements de temps en temps : une longue partie
 * synchrone prive le worker de vitest de ses échanges (« Timeout calling
 * onTaskUpdate » sur les runners lents de la CI).
 */
const breathe = () => new Promise<void>((r) => setImmediate(r));

async function bot(s: GameSession, seconds: number, rand: () => number): Promise<void> {
  const hold = { l: 0, r: 0 };
  for (let i = 0; i < seconds / STEP && s.status === 'playing'; i++) {
    if (i % 2000 === 0) await breathe();
    const b = s.ball;
    const room = s.runtime.rooms[s.currentRoom]!;
    if (b.y - room.originY > 520 && b.vy > -50) {
      if (b.x < ROOM_W / 2) hold.l = 10 + Math.floor(rand() * 8);
      else hold.r = 10 + Math.floor(rand() * 8);
    }
    let left = false;
    let right = false;
    if (hold.l > 0) left = --hold.l < 14;
    if (hold.r > 0) right = --hold.r < 14;
    const launch = s.awaitingLaunch && s.cannon!.t > 0.5 && i % 2 === 0;
    // Tourbillon : comme un joueur, le bot relâche le boulet dans l'axe de
    // sortie prévu par le niveau (parfois ailleurs vers le haut).
    const sp = s.spinning;
    const off = sp ? Math.abs(Math.atan2(Math.sin(sp.aim - sp.v.out), Math.cos(sp.aim - sp.v.out))) : 9;
    const gr = s.geared;
    const eject =
      (!!sp && sp.t > 0.6 && i % 2 === 0 && (off < 0.15 || (Math.sin(sp.aim) < -0.6 && rand() < 0.1))) ||
      (!!gr && gr.t > 0.4 && i % 2 === 0 && s.canEjectGear() && Math.sin(gr.g.slotAngle(gr.slot)) < -0.3);
    s.update(STEP, { left, right, nudge: launch || eject || (!s.awaitingLaunch && !s.spinning && rand() < 0.002) });
  }
}

/** Fait passer le boulet sur une pièce. */
function touch(s: GameSession, x: number, y: number): void {
  const b = s.ball;
  s.spawnTimer = 0;
  s.cannon = null;
  b.frozen = false;
  b.x = x;
  b.y = y - 30;
  b.vx = 0;
  b.vy = 300;
  for (let i = 0; i < 20; i++) s.update(STEP, idle);
}

describe('pièces', () => {
  test('répartition régulière le long d’une ligne brisée', () => {
    const p = coinPositions([0, 0, 100, 0, 100, 100], 5);
    expect(p.map((q) => [Math.round(q.x), Math.round(q.y)])).toEqual([
      [0, 0],
      [50, 0],
      [100, 0],
      [100, 50],
      [100, 100],
    ]);
  });

  test.each(playable.map((l) => [l.id, l] as const))('%s : entre 25 et 40 pièces et une jarre, dans le terrain', (_id, lvl) => {
    const def = lvl.load!();
    const total = levelCoinTotal(def);
    expect(total).toBeGreaterThanOrEqual(25);
    // Les recoins secrets ajoutent 3 pièces de bonus chacun.
    const secrets = def.sections.flatMap((sec) => sec.rooms).flatMap((r) => r.elements).filter((e) => e.type === 'target' && e.variant === 'secret').length;
    expect(total).toBeLessThanOrEqual(40 + 3 * secrets);
    const s = new GameSession(def);
    expect(s.coinTotal).toBe(total);
    let jars = 0;
    def.sections.forEach((_sec, si) => {
      const t = new GameSession(def);
      (t as unknown as { build(n: number, f: Set<string>): void }).build(si, new Set());
      for (const e of t.runtime.entities) {
        if (!(e instanceof Coin) && !(e instanceof Jar)) continue;
        if (t.runtime.rooms[e.room]!.sectionIndex !== si) continue;
        if (e instanceof Jar) jars++;
        // Pièce logée dans un engrenage : elle tourne avec lui (parfois hors du terrain).
        if (t.runtime.entities.some((g) => g instanceof Gear && g.coins.some((c) => c.coin === e))) continue;
        const ly = e.y - t.runtime.rooms[e.room]!.originY;
        expect(e.x).toBeGreaterThan(30);
        expect(e.x).toBeLessThan(370);
        expect(ly).toBeGreaterThan(30);
        expect(ly).toBeLessThan(480);
      }
    });
    expect(jars).toBe(1);
  });

  test.each(playable.filter((l) => !l.isBoss).map((l) => [l.id, l] as const))(
    '%s : le bot ramasse la plupart des pièces au fil des parties',
    async (_id, lvl) => {
      const got = new Set<string>();
      let entries = 0;
      for (const seed of [3, 8, 13, 21]) {
        const spy = vi.spyOn(Math, 'random').mockImplementation(seeded(seed * 5 + 2));
        const s = new GameSession(lvl.load!());
        s.run.balls = 40;
        await bot(s, 400, seeded(seed));
        for (const id of s.run.coinIds) got.add(id);
        // Une jarre compte pour une seule entrée mais plusieurs pièces.
        entries = s.runtime.entities.filter((e) => (e instanceof Coin && !(e instanceof BonusCoin)) || e instanceof Jar).length;
        spy.mockRestore();
      }
      expect(got.size / entries).toBeGreaterThan(0.6);
    },
    60_000,
  );

  test('une pièce ramassée ne revient pas après une reprise au checkpoint ; une jarre rapporte ses pièces', () => {
    const s = new GameSession(load('aztec-1'));
    const coin = s.runtime.entities.find((e): e is Coin => e instanceof Coin && s.runtime.rooms[e.room]!.sectionIndex === 0)!;
    touch(s, coin.x, coin.y);
    const got = s.run.coins;
    expect(got).toBeGreaterThanOrEqual(1);
    expect(s.run.coinIds.has(coin.id)).toBe(true);
    s.status = 'dead';
    s.continueFromCheckpoint();
    expect(s.run.coins).toBe(got);
    expect(s.runtime.entities.some((e) => e instanceof Coin && e.id === coin.id)).toBe(false);
    expect(s.runtime.entities.filter((e) => e instanceof Coin).length).toBeGreaterThan(0);

    const def = load('aztec-1');
    const t = new GameSession(def);
    const sec = def.sections.findIndex((x) => x.rooms.some((r) => r.elements.some((e) => e.type === 'jar')));
    (t as unknown as { build(n: number, f: Set<string>): void }).build(sec, new Set());
    const jar = t.runtime.entities.find((e): e is Jar => e instanceof Jar)!;
    const before = t.run.coins;
    const b = t.ball;
    t.spawnTimer = 0;
    t.cannon = null;
    b.frozen = false;
    b.x = jar.x;
    b.y = jar.y - 40;
    b.vx = 0;
    b.vy = 600;
    for (let i = 0; i < 30; i++) t.update(STEP, idle);
    expect(jar.alive).toBe(false);
    expect(t.run.coins - before).toBeGreaterThanOrEqual(jar.coins);
  });
});

describe('porte-monnaie et boutique', () => {
  test('les pièces sont encaissées (plus de bonus « toutes les pièces »)', () => {
    const p = new Progress(new MemoryStorage());
    expect(p.coins).toBe(0);
    p.addCoins(10);
    let r = p.bankCoins('aztec-1', 30, 50, 10);
    expect(r).toEqual({ collected: 30, bonus: 0, newBest: true });
    expect(p.coins).toBe(30);
    r = p.bankCoins('aztec-1', 50, 50);
    expect(r.bonus).toBe(0);
    expect(p.coins).toBe(80);
    r = p.bankCoins('aztec-1', 50, 50);
    expect(r.bonus).toBe(0);
    expect(r.newBest).toBe(false);
    expect(p.coinBest('aztec-1')).toBe(50);
  });

  test('acheter et utiliser un boost ; solde insuffisant refusé ; fusion entre appareils', () => {
    const p = new Progress(new MemoryStorage());
    const shield = BOOSTS.find((b) => b.id === 'shield')!;
    expect(p.buy('shield')).toBe(false);
    p.addCoins(shield.price + 5);
    expect(p.buy('shield')).toBe(true);
    expect(p.coins).toBe(5);
    expect(p.boostCount('shield')).toBe(1);
    expect(p.useBoost('shield')).toBe(true);
    expect(p.useBoost('shield')).toBe(false);
    // Un autre appareil a gagné plus et acheté un aimant.
    const q = new Progress(new MemoryStorage());
    q.addCoins(500);
    q.buy('magnet');
    p.merge(q.data);
    expect(p.data.coinsEarned).toBe(500);
    expect(p.boostCount('magnet')).toBe(1);
    expect(p.boostCount('shield')).toBe(0);
  });
});

describe('boosts en jeu', () => {
  const drop = (s: GameSession) => {
    const oy = s.runtime.rooms[0]!.originY;
    s.spawnTimer = 0;
    s.cannon = null;
    s.ball.frozen = false;
    s.ball.x = 200;
    s.ball.y = oy + 600;
    s.ball.vx = 0;
    s.ball.vy = 600;
    let low = 0;
    for (let i = 0; i < 120; i++) {
      s.update(STEP, idle);
      low = Math.max(low, s.ball.y - oy);
    }
    return low;
  };

  test('bouclier emporté : sauve le boulet une fois, sans limite de temps, puis est décompté', () => {
    const spent: string[] = [];
    const s = new GameSession(load('aztec-1'), undefined, { boosts: ['shield'], onBoostSpent: (id) => spent.push(id) });
    // Longtemps après le départ, il est toujours là.
    for (let i = 0; i < 120 * 60; i++) {
      s.ball.frozen = true;
      s.update(STEP, idle);
    }
    expect(s.run.time).toBeGreaterThan(55);
    expect(s.shieldCharge).toBe(1);
    expect(spent).toEqual([]);
    expect(drop(s)).toBeLessThan(SHIELD_Y + 20);
    expect(s.run.drains).toBe(0);
    expect(spent).toEqual(['shield']);
    // La seconde chute n'est plus sauvée.
    drop(s);
    expect(s.run.drains).toBe(1);
    // Sans bouclier, il est perdu.
    const t = new GameSession(load('aztec-1'));
    drop(t);
    expect(t.run.drains).toBe(1);
  });

  test('coup de canon emporté : bouton disponible tant qu’il n’a pas tiré, flèche et tir orienté', () => {
    const none = new GameSession(load('aztec-1'));
    for (let i = 0; i < 200; i++) none.update(STEP, idle);
    expect(none.canUseBoost('cannon')).toBe(false);
    const spent: string[] = [];
    const s = new GameSession(load('aztec-1'), undefined, { boosts: ['cannon'], onBoostSpent: (id) => spent.push(id) });
    for (let i = 0; i < 200; i++) s.update(STEP, idle);
    expect(s.cannonReady).toBe(true);
    // Pas tant qu'un canon attend son tir (boulet tombé au départ) : on tire, puis on attend qu'il soit libre.
    for (let i = 0; i < 1200 && !s.canUseBoost('cannon'); i++) {
      if (s.awaitingLaunch) s.launch();
      s.update(STEP, idle);
    }
    expect(s.useBoost('cannon')).toBe(true);
    expect(spent).toEqual(['cannon']);
    expect(s.cannonReady).toBe(false);
    expect(s.awaitingLaunch).toBe(true);
    // Il attend, visée droite vers le haut, en bas au centre de la salle.
    for (let i = 0; i < 120; i++) s.update(STEP, idle);
    expect(s.cannon!.aim).toBeCloseTo(-Math.PI / 2);
    expect(s.cannon!.x).toBe(CANNON.x);
    // Flèche gauche : lente au début (visée fine), puis plus rapide ; butée.
    s.update(STEP, { ...idle, left: true });
    const fine = -Math.PI / 2 - s.cannon!.aim;
    expect(fine).toBeCloseTo(CANNON_TURN_SLOW * STEP, 5);
    for (let i = 0; i < 600; i++) s.update(STEP, { ...idle, left: true });
    expect(s.cannon!.aim).toBeCloseTo(-Math.PI / 2 - AIM_CANNON_SWEEP);
    for (let i = 0; i < 120; i++) s.update(STEP, { ...idle, right: true });
    expect(s.cannon!.aim).toBeGreaterThan(-Math.PI / 2);
    // Les flippers ne bougent pas pendant la visée ; le boulet est dans la bouche.
    expect(s.runtime.world.flippers.every((f) => !f.pressed)).toBe(true);
    const m = s.cannonMouth();
    expect(Math.hypot(s.ball.x - m.x, s.ball.y - m.y)).toBeLessThan(0.01);
    const aim = s.cannon!.aim!;
    expect(s.launch()).toBe(true);
    expect(s.ball.vx).toBeCloseTo(Math.cos(aim) * AIM_CANNON_SPEED, 0);
    expect(s.ball.vy).toBeCloseTo(Math.sin(aim) * AIM_CANNON_SPEED, 0);
    for (let i = 0; i < 200; i++) s.update(STEP, idle);
    expect(s.canUseBoost('cannon')).toBe(false);
  });

  test('aimant emporté : actif toute la partie, décompté au départ', () => {
    const spent: string[] = [];
    const s = new GameSession(load('aztec-1'), undefined, { boosts: ['magnet'], onBoostSpent: (id) => spent.push(id) });
    expect(spent).toEqual(['magnet']);
    s.cannon = null;
    for (let i = 0; i < 120 * 90; i++) {
      s.ball.frozen = true;
      s.update(STEP, idle);
    }
    expect(s.run.time).toBeGreaterThan(85);
    expect(s.magnetTime).toBeGreaterThan(1000);
    const coin = s.runtime.entities.find((e): e is Coin => e instanceof Coin && e.alive)!;
    const b = s.ball;
    b.frozen = true;
    b.x = coin.x + 90;
    b.y = coin.y;
    const step = (s as unknown as { fixedStep(dt: number, i: InputState): void }).fixedStep.bind(s);
    step(STEP, idle);
    const d0 = Math.hypot(coin.x - b.x, coin.y - b.y);
    for (let i = 0; i < 20; i++) step(STEP, idle);
    expect(Math.hypot(coin.x - b.x, coin.y - b.y)).toBeLessThan(d0 - 20);
  });

  test('boulet de renfort : seulement quand on a perdu tous ses boulets', () => {
    const s = new GameSession(load('aztec-1'));
    expect(s.canUseBoost('extraBall')).toBe(false);
    s.status = 'dead';
    expect(s.canUseBoost('extraBall')).toBe(true);
    expect(s.useBoost('extraBall')).toBe(true);
    expect(s.status).toBe('playing');
    expect(s.run.balls).toBe(1);
    expect(s.awaitingLaunch).toBe(true);
  });

  test('choix des boosts : seulement ceux en stock ; ancien stock de sablier et reprise remboursé', () => {
    const storage = new MemoryStorage();
    const p = new Progress(storage);
    p.toggleLoadout('shield');
    expect(p.loadout()).toEqual([]);
    p.addCoins(200);
    p.buy('shield');
    p.buy('magnet');
    p.toggleLoadout('magnet');
    p.toggleLoadout('extraBall');
    expect(p.loadout().sort()).toEqual(['magnet', 'shield']);
    p.toggleLoadout('shield');
    expect(p.loadout()).toEqual(['magnet']);
    p.useBoost('magnet');
    expect(p.loadout()).toEqual([]);
    // Sauvegarde d'avant : 2 sabliers (80) et 1 reprise gratuite (60) en stock.
    const old = { ...p.data, coinsEarned: 0, coinsSpent: 0, boostsBought: { slowmo: 3, freeCheckpoint: 1 }, boostsUsed: { slowmo: 1 } };
    storage.setItem('les-boulets-save-v1', JSON.stringify(old));
    const q = new Progress(storage);
    expect(q.coins).toBe(2 * 80 + 60);
  });
});
