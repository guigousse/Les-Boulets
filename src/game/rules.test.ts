import { COMBO_PER_LEVEL, HIT_COIN_LOSS, RunState, START_BALLS } from './scoring';
import { PuzzleState } from './puzzles';
import { emptySave, MemoryStorage, Progress } from './progress';
import type { LevelResult } from './progress';
import { WORLDS } from '../data/worlds';

describe('combo et score', () => {
  test('le multiplicateur monte d’un cran tous les COMBO_PER_LEVEL coups', () => {
    const r = new RunState();
    expect(r.multiplier).toBe(1);
    for (let i = 0; i < COMBO_PER_LEVEL; i++) r.hit(100);
    expect(r.multiplier).toBe(2);
    expect(r.hit(100)).toBe(200);
  });

  test('le combo expire sans coup pendant la fenêtre', () => {
    const r = new RunState();
    r.hit(100);
    expect(r.tick(1)).toBe(false);
    expect(r.tick(2.5)).toBe(true);
    expect(r.combo).toBe(0);
  });

  test('un Totem-Compteur prolonge le timer', () => {
    const r = new RunState();
    r.hit(100, { timerBonus: 2 });
    expect(r.comboTimer).toBeCloseTo(5);
  });

  test('un Brouilleur fait perdre au moins un cran de multiplicateur', () => {
    const r = new RunState();
    for (let i = 0; i < COMBO_PER_LEVEL * 3; i++) r.hit(10);
    expect(r.multiplier).toBe(4);
    r.jam();
    expect(r.multiplier).toBe(3);
  });

  test('un coup d’ennemi : un cran de multiplicateur en moins, quelques pièces lâchées', () => {
    const r = new RunState();
    for (let i = 0; i < COMBO_PER_LEVEL * 4; i++) r.hit(10);
    r.coins = 10;
    expect(r.multiplier).toBe(5);
    expect(r.struck()).toBe(HIT_COIN_LOSS);
    expect(r.multiplier).toBe(4);
    expect(r.coins).toBe(10 - HIT_COIN_LOSS);
    // Bourse presque vide : il ne lâche que ce qu'il a ; jamais sous le plancher de combo.
    r.coins = 1;
    r.comboFloor = COMBO_PER_LEVEL * 3;
    expect(r.struck()).toBe(1);
    expect(r.coins).toBe(0);
    expect(r.multiplier).toBe(4);
  });

  test('3 boulets au départ ; chaque boulet libéré en ajoute un', () => {
    const r = new RunState();
    expect(r.balls).toBe(START_BALLS);
    expect(r.drain()).toBe(false);
    expect(r.balls).toBe(START_BALLS - 1);
    r.freeBoulet('b1');
    expect(r.balls).toBe(START_BALLS);
    expect(r.freeBoulet('b1')).toBe(0);
    expect(r.balls).toBe(START_BALLS);
    r.freeBoulet('b2');
    expect(r.balls).toBe(START_BALLS + 1);
    for (let i = 0; i < START_BALLS; i++) expect(r.drain()).toBe(false);
    expect(r.drain()).toBe(true);
    expect(r.balls).toBe(0);
  });

  test('reprise au checkpoint : pénalité de score, combo perdu, boulets conservés', () => {
    const r = new RunState();
    r.hit(10000);
    r.freeBoulet('b1');
    const snap = r.snapshot();
    r.freeBoulet('b2');
    r.restore(snap);
    expect(r.score).toBe(Math.round(snap.score * 0.85));
    expect([...r.freed]).toEqual(['b1']);
    expect(r.combo).toBe(0);
    expect(r.balls).toBe(START_BALLS);
  });
});

describe('énigmes', () => {
  test('« all » : toutes les cibles, sans limite de temps', () => {
    const p = new PuzzleState({ id: 'p', kind: 'all', targets: ['a', 'b', 'c'] });
    expect(p.hit('a')).toBe('lit');
    expect(p.hit('a')).toBe('ignored');
    p.update(100);
    expect(p.hit('b')).toBe('lit');
    expect(p.hit('c')).toBe('solved');
    expect(p.solved).toBe(true);
  });

  test('« timed » : échoue et se réinitialise si le temps s’écoule', () => {
    const p = new PuzzleState({ id: 'p', kind: 'timed', targets: ['a', 'b'], window: 3 });
    p.hit('a');
    expect(p.update(2)).toBeNull();
    expect(p.update(1.1)).toBe('failed');
    expect(p.lit.size).toBe(0);
    p.hit('b');
    p.update(1);
    expect(p.hit('a')).toBe('solved');
  });

  test('« timed » réarmable (boss)', () => {
    const p = new PuzzleState({ id: 'p', kind: 'timed', targets: ['a', 'b'], window: 4, rearmAfter: 6 });
    p.hit('a');
    p.hit('b');
    expect(p.solved).toBe(true);
    expect(p.update(5)).toBeNull();
    expect(p.update(1.5)).toBe('rearmed');
    expect(p.solved).toBe(false);
  });
});

describe('progression persistante', () => {
  const result = (over: Partial<LevelResult> = {}): LevelResult => ({
    levelId: 'aztec-1',
    score: 1000,
    time: 200,
    boulets: 2,
    totalBoulets: 4,
    drains: 1,
    knightsFreed: [],
    ...over,
  });

  test('records : meilleur score, meilleur temps, boulets, perfect', () => {
    const store = new MemoryStorage();
    const p = new Progress(store);
    const f1 = p.submit(result());
    expect(f1.firstClear).toBe(true);
    const f2 = p.submit(result({ score: 500, time: 150, boulets: 4, drains: 0 }));
    expect(f2).toMatchObject({ newScore: false, newTime: true, newBoulets: true, newPerfect: true, perfect: true });
    const reloaded = new Progress(store);
    expect(reloaded.record('aztec-1')).toEqual({
      completed: true,
      bestScore: 1000,
      bestTime: 150,
      bestBoulets: 4,
      totalBoulets: 4,
      perfect: true,
    });
  });

  test('étoile « temps » en partie classique, anciens records Chrono conservés', () => {
    const store = new MemoryStorage();
    const p = new Progress(store);
    p.submit(result({ time: 10 ** 6 }));
    expect(p.stars('aztec-1').time).toBe(false);
    p.submit(result({ time: 1 }));
    expect(new Progress(store).stars('aztec-1').time).toBe(true);
    expect(p.stars('aztec-2').time).toBe(false);
    p.merge({ ...emptySave(), chrono: { 'aztec-2': 200 } });
    expect(p.stars('aztec-2').time).toBe(true);
  });

  test('déblocage : les niveaux jouables s’enchaînent', () => {
    const p = new Progress(new MemoryStorage());
    expect(p.isUnlocked('aztec-1')).toBe(true);
    expect(p.isUnlocked('aztec-2')).toBe(false);
    p.submit(result());
    expect(p.isUnlocked('aztec-2')).toBe(true);
  });

  test('refonte : toutes les ères sont ouvertes, chacune par son premier niveau', () => {
    const p = new Progress(new MemoryStorage());
    for (const w of WORLDS) {
      expect(p.isWorldUnlocked(w.id)).toBe(true);
      expect(p.isUnlocked(`${w.id}-1`)).toBe(true);
      expect(p.isUnlocked(`${w.id}-2`)).toBe(false);
    }
  });

  test('ère suivante : boss de l’ère vaincu ET au moins la moitié de ses boulets secourus', () => {
    const p = new Progress(new MemoryStorage());
    p.allErasOpen = false;
    const aztec = WORLDS[0]!;
    const st = p.worldStatus(aztec);
    expect(st.unlocked).toBe(true);
    expect(st.total).toBe(15);
    expect(st.quota).toBe(8);
    expect(p.isWorldUnlocked('egypt')).toBe(false);
    // Boss vaincu, mais trop peu de boulets.
    p.submit(result({ levelId: 'aztec-5', freedIds: ['kb1'] }));
    expect(p.worldStatus(aztec).bossBeaten).toBe(true);
    expect(p.isWorldUnlocked('egypt')).toBe(false);
    p.submit(result({ levelId: 'aztec-1', freedIds: ['b1', 'b2', 'b3'] }));
    p.submit(result({ levelId: 'aztec-2', freedIds: ['b1', 'b2', 'b3'] }));
    expect(p.worldStatus(aztec).freed).toBe(7);
    expect(p.isWorldUnlocked('egypt')).toBe(false);
    p.submit(result({ levelId: 'aztec-3', freedIds: ['b1'] }));
    expect(p.isWorldUnlocked('egypt')).toBe(true);
    // L'ère d'après dépend à son tour de l'Égypte.
    expect(p.isWorldUnlocked('medieval')).toBe(false);
  });

  test('ère suivante : assez de boulets ne suffit pas sans le boss', () => {
    const p = new Progress(new MemoryStorage());
    p.allErasOpen = false;
    for (const id of ['aztec-1', 'aztec-2', 'aztec-3', 'aztec-4']) p.submit(result({ levelId: id, freedIds: ['b1', 'b2', 'b3', 'b4'] }));
    expect(p.worldStatus(WORLDS[0]!).freed).toBe(14);
    expect(p.isWorldUnlocked('egypt')).toBe(false);
  });

  test('fusion de sauvegardes : on garde le meilleur des deux appareils', () => {
    const a = new Progress(new MemoryStorage());
    a.submit(result({ levelId: 'aztec-1', score: 900, time: 200, boulets: 2, freedIds: ['b1', 'b2'] }));
    const b = new Progress(new MemoryStorage());
    b.submit(result({ levelId: 'aztec-1', score: 500, time: 150, boulets: 1, freedIds: ['b3'] }));
    b.submit(result({ levelId: 'aztec-2' }));
    b.unlockKnight('brise-roc');
    expect(a.merge(b.data)).toBe(true);
    expect(a.record('aztec-1')).toMatchObject({ bestScore: 900, bestTime: 150, bestBoulets: 2, completed: true });
    expect([...a.freedBoulets('aztec-1')].sort()).toEqual(['b1', 'b2', 'b3']);
    expect(a.record('aztec-2')?.completed).toBe(true);
    expect(a.data.knights).toEqual(['brise-roc']);
    expect(a.data.activeKnight).toBe('brise-roc');
    // Fusionner à nouveau ne change plus rien.
    expect(a.merge(b.data)).toBe(false);
    expect(a.merge(null)).toBe(false);
  });

  test('chaque enregistrement prévient la synchronisation en ligne', () => {
    const p = new Progress(new MemoryStorage());
    let n = 0;
    p.onSave = () => n++;
    p.submit(result());
    expect(n).toBeGreaterThan(0);
  });

  test('le boss ne s’ouvre qu’après tous les niveaux de son monde', () => {
    const p = new Progress(new MemoryStorage());
    const order = ['aztec-1', 'aztec-2', 'aztec-3', 'aztec-4', 'aztec-5'];
    expect(p.isUnlocked('aztec-2')).toBe(false);
    for (const id of order.slice(0, 3)) p.submit(result({ levelId: id }));
    expect(p.isUnlocked('aztec-4')).toBe(true);
    expect(p.isUnlocked('aztec-5')).toBe(false);
    p.submit(result({ levelId: 'aztec-4' }));
    expect(p.isUnlocked('aztec-5')).toBe(true);
  });

  test('un chevalier libéré est débloqué pour de bon et devient actif', () => {
    const store = new MemoryStorage();
    const p = new Progress(store);
    p.submit(result({ levelId: 'aztec-5', knightsFreed: ['brise-roc'] }));
    const again = new Progress(store);
    expect(again.data.knights).toEqual(['brise-roc']);
    expect(again.data.activeKnight).toBe('brise-roc');
  });

  test('une sauvegarde corrompue repart de zéro', () => {
    const store = new MemoryStorage();
    store.setItem('les-boulets-save-v1', '{oops');
    expect(new Progress(store).data.levels).toEqual({});
  });
});
