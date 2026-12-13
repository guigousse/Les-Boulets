/**
 * Simulations complètes, déterministes (Math.random remplacé par un PRNG) :
 * un « bot » qui tape les flippers quand la bille descend vers eux.
 */
import { level1 } from '../data/aztec/level1';
import { level2 } from '../data/aztec/level2';
import { level3 } from '../data/aztec/level3';
import { level4 } from '../data/aztec/level4';
import { level5Boss } from '../data/aztec/level5-boss';
import { ROOM_W } from '../data/geometry';
import { Cage, Mirror, SpilledCoin } from './entities';
import type { Hooks } from './entities';
import { CANNON, CANNON_LEN, GameSession, STEP, timeGoal } from './session';
import { COMBO_PER_LEVEL, fireDamage, HIT_COIN_LOSS, START_BALLS } from './scoring';
import { DRAIN_Y } from '../data/geometry';
import type { InputState } from './session';
import type { LevelDef } from '../data/types';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

class Bot {
  private hold = { l: 0, r: 0 };
  constructor(private rand: () => number) {}
  input(s: GameSession): InputState {
    const b = s.ball;
    const room = s.runtime.rooms[s.currentRoom]!;
    const ly = b.y - room.originY;
    if (ly > 520 && b.vy > -50) {
      if (b.x < ROOM_W / 2) this.hold.l = 10 + Math.floor(this.rand() * 8);
      else this.hold.r = 10 + Math.floor(this.rand() * 8);
    }
    let left = false;
    let right = false;
    if (this.hold.l > 0) left = --this.hold.l < 14;
    if (this.hold.r > 0) right = --this.hold.r < 14;
    // Le canon attend : on appuie sur RELANCER (une impulsion).
    if (s.awaitingLaunch && s.cannon!.t > 0.5) return { left, right, nudge: !s.cannon!.t.toFixed(2).endsWith('0') };
    return { left, right, nudge: this.rand() < 0.002 };
  }
}

function play(s: GameSession, seconds: number, rand: () => number): { maxRoom: number; bounds: boolean } {
  const bot = new Bot(rand);
  let maxRoom = 0;
  let bounds = true;
  for (let i = 0; i < seconds / STEP && s.status === 'playing'; i++) {
    s.update(STEP, bot.input(s));
    const b = s.ball;
    if (!Number.isFinite(b.x) || b.x < 10 || b.x > ROOM_W - 10) bounds = false;
    maxRoom = Math.max(maxRoom, s.currentRoom);
  }
  return { maxRoom, bounds };
}

describe('simulation de partie', () => {
  let restore: () => void;
  beforeEach(() => {
    const rand = seeded(42);
    const spy = vi.spyOn(Math, 'random').mockImplementation(rand);
    restore = () => spy.mockRestore();
  });
  afterEach(() => restore());

  test('le niveau 1 se termine : sous-zones gravies, aucune bille ne traverse les murs', () => {
    let completed = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const s = new GameSession(level1());
      const { maxRoom, bounds } = play(s, 400, seeded(seed));
      expect(bounds).toBe(true);
      expect(s.escapes).toBe(0);
      expect(maxRoom).toBeGreaterThanOrEqual(2);
      if (s.status === 'complete') {
        completed++;
        expect(s.completion!.total).toBeGreaterThan(s.run.score - 1);
        expect(s.result().levelId).toBe('aztec-1');
      }
    }
    expect(completed).toBeGreaterThan(0);
  });

  test('checkpoint : entrer en section 2 enregistre le checkpoint, la reprise garde les boulets', () => {
    const s = new GameSession(level1());
    const cage = s.runtime.entities.find((e): e is Cage => e instanceof Cage && e.bouletId === 'b1')!;
    cage.hp = 1;
    // Lance la bille sur la cage, puis vers la sortie droite.
    const b = s.ball;
    b.frozen = false;
    s.spawnTimer = 0;
    s.cannon = null;
    b.x = cage.x + 40;
    b.y = cage.y;
    b.vx = -600;
    b.vy = 0;
    for (let i = 0; i < 30; i++) s.update(STEP, { left: false, right: false, nudge: false });
    expect(s.run.freed.has('b1')).toBe(true);
    b.x = 360;
    b.y = 200;
    b.vx = 0;
    b.vy = -1100;
    for (let i = 0; i < 240 && s.currentSection === 0; i++) s.update(STEP, { left: false, right: false, nudge: false });
    expect(s.currentSection).toBe(1);
    expect(s.checkpoint.section).toBe(1);

    // Plus de boulets → reprise au checkpoint.
    s.run.balls = 1;
    s.ball.x = 200;
    s.ball.y = s.runtime.rooms[1]!.originY + 690;
    s.ball.frozen = false;
    s.update(STEP, { left: false, right: false, nudge: false });
    expect(s.status).toBe('dead');
    const before = s.checkpoint.run.score;
    s.continueFromCheckpoint();
    expect(s.status).toBe('playing');
    expect(s.currentSection).toBe(1);
    expect(s.run.score).toBe(Math.round(before * 0.85));
    expect(s.run.freed.has('b1')).toBe(true);
    expect(s.runtime.entities.some((e) => e instanceof Cage && e.bouletId === 'b1')).toBe(false);
  });

  test('le niveau 2 se termine : le chrono, aucune fuite', () => {
    let completed = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const s = new GameSession(level2());
      const { bounds } = play(s, 500, seeded(seed));
      expect(bounds).toBe(true);
      expect(s.escapes).toBe(0);
      if (s.status === 'complete') completed++;
    }
    expect(completed).toBeGreaterThan(0);
  });

  test('le niveau 3 se termine : ascension et parois fissurées, aucune fuite', () => {
    let completed = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const s = new GameSession(level3());
      const { bounds } = play(s, 500, seeded(seed));
      expect(bounds).toBe(true);
      expect(s.escapes).toBe(0);
      if (s.status === 'complete') completed++;
    }
    expect(completed).toBeGreaterThan(0);
  });

  test('le niveau 4 se termine : toutes les bases, aucune fuite', () => {
    let completed = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const s = new GameSession(level4());
      const { bounds } = play(s, 500, seeded(seed));
      expect(bounds).toBe(true);
      expect(s.escapes).toBe(0);
      if (s.status === 'complete') completed++;
    }
    expect(completed).toBeGreaterThan(0);
  });

  test('le boss vaincu libère un chevalier et ouvre le portail', () => {
    // Les cristaux sont au fond de couloirs de lave : un joueur au hasard ne
    // gagne pas à tous les coups. On cherche une partie gagnée.
    let won: GameSession | null = null;
    for (let seed = 7; seed < 13 && !won; seed++) {
      const def = level5Boss();
      // Boss affaibli : on teste la récompense, pas l'adresse du bot.
      for (const el of def.sections[0]!.rooms[0]!.elements) if (el.type === 'boss') el.boss.hp = 3;
      const s = new GameSession(def);
      const { bounds } = play(s, 600, seeded(seed));
      expect(bounds).toBe(true);
      expect(s.escapes).toBe(0);
      if (s.status === 'complete') won = s;
    }
    expect(won).not.toBeNull();
    expect(won!.result().knightsFreed).toEqual(['brise-roc']);
    expect(won!.result().boulets).toBe(1);
  });

  const idle = { left: false, right: false, nudge: false };
  /** Une salle avec une paire de miroirs (la mécanique revient avec l'Égypte). */
  const mirrorLevel = (): LevelDef => ({
    id: 'test-miroirs',
    name: 'Miroirs',
    parTime: 60,
    sections: [
      {
        id: 's',
        name: 's',
        kind: 'puzzle',
        rooms: [
          {
            id: '1',
            label: '1',
            spawn: { x: 200, y: 330 },
            elements: [
              { type: 'portal', x: 200, y: 80 },
              { type: 'mirror', id: 'm-champ', x: 110, y: 330, to: 'm-niche' },
              { type: 'mirror', id: 'm-niche', x: 290, y: 150, to: 'm-champ' },
            ],
          },
        ],
      },
    ],
  });

  test('miroir : le boulet ressort du jumeau avec exactement sa vitesse, sans aller-retour', () => {
    const s = new GameSession(mirrorLevel());
    s.spawnTimer = 0;
    s.cannon = null;
    const from = s.runtime.entities.find((e): e is Mirror => e instanceof Mirror && e.id === 'm-champ')!;
    const to = s.runtime.entities.find((e): e is Mirror => e instanceof Mirror && e.id === from.to)!;
    const b = s.ball;
    b.frozen = false;
    b.x = from.x - 40;
    b.y = from.y;
    b.vx = 900;
    b.vy = -300;
    for (let i = 0; i < 20 && s.warps === 0; i++) s.update(STEP, idle);
    expect(s.warps).toBe(1);
    expect(Math.hypot(b.x - to.x, b.y - to.y)).toBeLessThan(31);
    // Même direction (vers la droite et vers le haut), vitesse conservée à la gravité près.
    expect(b.vx).toBeGreaterThan(700);
    expect(b.vy).toBeLessThan(0);
    // Le boulet est encore dans le jumeau : il ne repart pas aussitôt.
    for (let i = 0; i < 10; i++) s.update(STEP, idle);
    expect(s.warps).toBe(1);
  });

  test('miroir : un boulet immobile entre deux miroirs ne boucle pas sans fin', () => {
    const s = new GameSession(mirrorLevel());
    s.spawnTimer = 0;
    s.cannon = null;
    const m = s.runtime.entities.find((e): e is Mirror => e instanceof Mirror && e.id === 'm-champ')!;
    // Pire cas : on replace le boulet dans un miroir armé à chaque pas.
    let n = 0;
    for (let i = 0; i < 240; i++) {
      for (const e of s.runtime.entities) if (e instanceof Mirror) e.armed = true;
      s.ball.frozen = false;
      s.ball.x = m.x;
      s.ball.y = m.y;
      s.ball.vx = s.ball.vy = 0;
      const before = s.warps;
      s.update(STEP, idle);
      n += s.warps - before;
    }
    expect(n).toBeLessThan(10);
    expect(s.mirrorBlur).toBeGreaterThan(0);
  });

  test('boulet perdu : le canon apparaît en bas au centre, attend TIRER, puis tire', () => {
    const s = new GameSession(level1());
    s.spawnTimer = 0;
    s.cannon = null;
    const room = s.runtime.rooms[0]!;
    s.ball.frozen = false;
    s.ball.x = 200;
    s.ball.y = room.originY + DRAIN_Y + 10;
    s.update(STEP, idle);
    expect(s.run.balls).toBe(START_BALLS - 1);
    expect(s.awaitingLaunch).toBe(true);
    // Il attend tant qu'on n'appuie pas.
    for (let i = 0; i < 600; i++) s.update(STEP, idle);
    expect(s.awaitingLaunch).toBe(true);
    expect(s.ball.frozen).toBe(true);
    expect(s.ball.x).toBeCloseTo(CANNON.x);
    s.update(STEP, { ...idle, nudge: true });
    expect(s.awaitingLaunch).toBe(false);
    expect(s.ball.frozen).toBe(false);
    expect(s.ball.vy).toBeLessThan(0);
    expect(s.nudgeCharge).toBe(1);
    // Le tir envoie le boulet haut dans la salle.
    let top = Infinity;
    for (let i = 0; i < 120; i++) {
      s.update(STEP, idle);
      top = Math.min(top, s.ball.y - room.originY);
    }
    expect(top).toBeLessThan(200);
  });

  test('le canon tire dans le vide, dans chaque salle de départ de section', () => {
    for (const def of [level1(), level2(), level3(), level4(), level5Boss()]) {
      const s = new GameSession(def);
      for (const sec of s.runtime.sections) {
        const room = s.runtime.rooms[sec.baseRoom]!;
        const x = CANNON.x;
        const y = CANNON.y - CANNON_LEN + room.originY;
        for (const e of s.runtime.entities) {
          if (e.room !== room.index) continue;
          for (const c of e.colliders) {
            if (c.kind !== 'circle' || c.sensor) continue;
            expect(Math.hypot(c.x - x, c.y - y), `${def.id} ${room.def.id} ${e.kind}`).toBeGreaterThan(c.r + 14);
          }
        }
      }
    }
  });

  test('boulet déjà sauvé : sa cage renferme une vie bonus', () => {
    const def = level1();
    const s = new GameSession(def, undefined, { collected: ['b1'] });
    const cages = s.runtime.entities.filter((e): e is Cage => e instanceof Cage);
    const cage = cages.find((c) => c.bouletId === 'b1')!;
    expect(cage.life).toBe(true);
    expect(cages.filter((c) => c.life)).toHaveLength(1);
    cage.hp = 1;
    const balls = s.run.balls;
    const b = s.ball;
    s.spawnTimer = 0;
    s.cannon = null;
    b.frozen = false;
    b.x = cage.x + 40;
    b.y = cage.y;
    b.vx = -600;
    b.vy = 0;
    for (let i = 0; i < 30; i++) s.update(STEP, idle);
    expect(cage.alive).toBe(false);
    expect(s.run.balls).toBe(balls + 1);
    expect(s.popups.some((p) => p.text === '+1 VIE')).toBe(true);
  });

  test('combo en feu : dégâts ×2 à ×5, ×5 à ×10', () => {
    const def = level1();
    const s = new GameSession(def);
    const cage = s.runtime.entities.find((e): e is Cage => e instanceof Cage)!;
    cage.hp = 10;
    s.run.combo = 4 * COMBO_PER_LEVEL;
    expect(s.run.multiplier).toBe(5);
    const b = s.ball;
    s.spawnTimer = 0;
    s.cannon = null;
    b.frozen = false;
    b.x = cage.x + 40;
    b.y = cage.y;
    b.vx = -600;
    b.vy = 0;
    s.run.comboTimer = 5;
    for (let i = 0; i < 12 && cage.hp === 10; i++) s.update(STEP, idle);
    expect(cage.hp).toBe(8);
    expect(fireDamage(10)).toBe(5);
    expect(fireDamage(4)).toBe(1);
  });

  test('plus de mode : un temps à battre, jamais de fin au temps', () => {
    const def = level1();
    const s = new GameSession(def);
    expect(s.timeGoal).toBe(timeGoal(def));
    s.run.time = s.timeGoal + 60;
    for (let i = 0; i < 20; i++) s.update(STEP, idle);
    expect(s.status).toBe('playing');
  });
});

describe('Bouclier du Soleil sous les flippers', () => {
  // Rebondie sous la palette d'un flipper, la bille restait coincée entre le
  // bouclier et le dessous du flipper, puis tombait dès qu'il s'éteignait.
  // (x = 132 / 268 : au plus près du pivot sans chevaucher l'entonnoir.)
  test.each([[140, 300], [260, -300], [132, 0], [268, 0], [150, -200], [250, 200]])('bille en x=%s (vx %s) : ressort par le centre', (x, vx) => {
    const s = new GameSession(level1());
    const r = s.runtime.rooms[0]!;
    s.shieldTime = 0.4;
    s.spawnTimer = 0;
    s.cannon = null;
    s.cannon = null;
    const b = s.ball;
    b.frozen = false;
    b.x = x;
    b.y = r.originY + 630;
    b.vx = vx;
    b.vy = 400;
    let out = false;
    for (let i = 0; i < 1.5 / STEP && !out; i++) {
      s.update(STEP, { left: false, right: false, nudge: false });
      if (b.y - r.originY < 590) out = true;
    }
    // Elle est remontée dans le jeu sans être perdue.
    expect(out).toBe(true);
    expect(s.run.drains).toBe(0);
  });
});

describe('secousse', () => {
  test('une secousse fait vibrer fort (rafale) ; sans charge, rien', () => {
    let rumbles = 0;
    const sink = { fx() {}, sfx() {}, rumble: () => rumbles++ };
    const s = new GameSession(level1(), sink);
    s.cannon = null;
    s.ball.frozen = false;
    s.nudgeCharge = 1;
    expect(s.tryNudge()).toBe(true);
    expect(rumbles).toBe(1);
    expect(s.tryNudge()).toBe(false);
    expect(rumbles).toBe(1);
  });
});

describe('départ', () => {
  test('chaque partie commence par un tir de canon', () => {
    const s = new GameSession(level1());
    expect(s.awaitingLaunch).toBe(true);
    for (let i = 0; i < 240; i++) s.update(STEP, { left: false, right: false, nudge: false });
    expect(s.awaitingLaunch).toBe(true);
    expect(s.run.drains).toBe(0);
    expect(s.launch()).toBe(true);
    expect(s.awaitingLaunch).toBe(false);
  });

  test('coup d’ennemi : combo −1, pièces lâchées à rattraper, étourdi ; un seul coup par assaut', () => {
    const s = new GameSession(level1());
    const hooks = (s as unknown as { hooks: Hooks }).hooks;
    const b = s.ball;
    b.frozen = false;
    s.spawnTimer = 0;
    s.cannon = null;
    b.x = 200;
    b.y = 300;
    s.run.combo = COMBO_PER_LEVEL * 4;
    s.run.comboTimer = 3;
    s.run.coins = 10;
    hooks.ballHit(b.x, b.y);
    expect(s.run.multiplier).toBe(4);
    expect(s.run.coins).toBe(10 - HIT_COIN_LOSS);
    expect(s.stun).toBeGreaterThan(0);
    const spilled = s.runtime.entities.filter((e): e is SpilledCoin => e instanceof SpilledCoin && e.alive);
    expect(spilled.length).toBe(HIT_COIN_LOSS);
    for (const c of spilled) expect(Math.hypot(c.x - b.x, c.y - b.y)).toBeGreaterThan(45);
    // Même assaut : pas de seconde punition.
    hooks.ballHit(b.x, b.y);
    expect(s.run.multiplier).toBe(4);
    // Rattraper une pièce la rend à la bourse ; les autres s'évanouissent.
    hooks.coin(spilled[0]!);
    expect(s.run.coins).toBe(10 - HIT_COIN_LOSS + 1);
    for (let i = 0; i < 3 / STEP; i++) s.update(STEP, { left: false, right: false, nudge: false });
    expect(s.runtime.entities.some((e) => e instanceof SpilledCoin && e.alive && e !== spilled[0])).toBe(false);
    expect(s.stun).toBe(0);
    // Sous bouclier, rien ne se perd.
    s.shieldTime = 5;
    const m = s.run.multiplier;
    hooks.ballHit(b.x, b.y);
    expect(s.run.multiplier).toBe(m);
  });
});
