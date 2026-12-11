import { MemoryStorage, Progress } from '../game/progress';
import { OUTFITS, characterFor, genericCharacter, levelBouletIds, themeOf } from './boulets';
import { allLevels } from './worlds';

describe('boulets captifs', () => {
  const playable = allLevels().map((e) => e.level).filter((l) => l.load);

  test('un captif générique par ère, vêtu à la mode de son époque', () => {
    for (const lvl of playable) {
      for (const id of levelBouletIds(lvl.load!())) {
        const c = characterFor(lvl.id, id);
        expect(c.name.length).toBeGreaterThan(0);
        if (id.startsWith('kb')) {
          expect(c.look.outfit).toBe('knight');
          continue;
        }
        expect(c, `${lvl.id}/${id}`).toBe(genericCharacter(themeOf(lvl.id)));
        expect(OUTFITS[themeOf(lvl.id)] as readonly string[]).toContain(c.look.outfit);
      }
    }
  });

  test('les chevaliers des boss gardent leur personnage', () => {
    expect(characterFor('aztec-5', 'kb1').name).toBe('Chevalier Brise-Roc');
    expect(characterFor('future-5', 'kb5').name).toBe('Chevalier Nova');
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
