import { MemoryStorage, Progress } from '../game/progress';
import { OUTFITS, characterFor, handmadeCharacters, levelBouletIds, themeOf } from './boulets';
import { allLevels } from './worlds';

describe('boulets uniques', () => {
  const playable = allLevels().map((e) => e.level).filter((l) => l.load);

  test('chaque boulet jouable a une apparence différente de tous les autres', () => {
    const seen = new Map<string, string>();
    for (const lvl of playable) {
      for (const id of levelBouletIds(lvl.load!())) {
        const c = characterFor(lvl.id, id);
        const key = JSON.stringify(c.look);
        expect(seen.get(key), `${lvl.id}/${id} ressemble à ${seen.get(key)}`).toBeUndefined();
        seen.set(key, `${lvl.id}/${id}`);
        expect(c.name.length).toBeGreaterThan(0);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(9);
  });

  test('la tenue suit le thème du monde', () => {
    for (const { levelId, c } of handmadeCharacters()) {
      if (c.look.outfit === 'knight') continue;
      expect(OUTFITS[themeOf(levelId)] as readonly string[]).toContain(c.look.outfit);
    }
    // Les niveaux à venir reçoivent une tenue de leur propre monde.
    expect(OUTFITS.medieval as readonly string[]).toContain(characterFor('medieval-3', 'b1').look.outfit);
    expect(OUTFITS.future as readonly string[]).toContain(characterFor('future-2', 'b2').look.outfit);
  });

  test('la progression retient quels boulets ont été libérés, et lesquels sont nouveaux', () => {
    const p = new Progress(new MemoryStorage());
    const base = { levelId: 'aztec-1', score: 100, time: 90, totalBoulets: 4, drains: 1, knightsFreed: [] };
    const f1 = p.submit({ ...base, boulets: 2, freedIds: ['b1', 'b3'] });
    expect(f1.newBouletIds).toEqual(['b1', 'b3']);
    const f2 = p.submit({ ...base, boulets: 2, freedIds: ['b1', 'b2'] });
    expect(f2.newBouletIds).toEqual(['b2']);
    expect([...p.freedBoulets('aztec-1')].sort()).toEqual(['b1', 'b2', 'b3']);
  });
});
