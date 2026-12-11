/**
 * Registre des mondes : des ruines aztèques jusqu'à l'univers futuriste.
 * Chaque monde compte 5 niveaux ; le 5e est un boss qui libère un chevalier.
 * Un niveau sans `load` est « en construction » : visible mais non jouable.
 */
import { level1 } from './aztec/level1';
import { level2 } from './aztec/level2';
import { level3 } from './aztec/level3';
import { level4 } from './aztec/level4';
import { level5Boss } from './aztec/level5-boss';
import { egypt1 } from './egypt/level1';
import { egypt2 } from './egypt/level2';
import { egypt3 } from './egypt/level3';
import { egypt4 } from './egypt/level4';
import { egypt5Boss } from './egypt/level5-boss';
import { medieval1 } from './medieval/level1';
import { medieval2 } from './medieval/level2';
import { medieval3 } from './medieval/level3';
import { medieval4 } from './medieval/level4';
import { medieval5Boss } from './medieval/level5-boss';
import { steam1 } from './steam/level1';
import { steam2 } from './steam/level2';
import { steam3 } from './steam/level3';
import { steam4 } from './steam/level4';
import { steam5Boss } from './steam/level5-boss';
import { future1 } from './future/level1';
import { future2 } from './future/level2';
import { future3 } from './future/level3';
import { future4 } from './future/level4';
import { future5Boss } from './future/level5-boss';
import { levelBouletIds } from './boulets';
import { withCoins } from './coin-layout';
import { withFeatures } from './features';

import type { LevelDef, LevelEntry, Theme, WorldDef } from './types';

/** Un niveau jouable : sa définition, ses pièces, puis son relief (rampes, secrets). */
const build = (load: () => LevelDef): (() => LevelDef) => withFeatures(withCoins(load));

interface Playable {
  load: () => LevelDef;
  introduces?: string;
  scoreGoal?: number;
}

const stub = (worldId: string, names: string[], playable: Partial<Record<number, Playable>> = {}): LevelEntry[] =>
  names.map((name, i) => {
    const entry: LevelEntry = { id: `${worldId}-${i + 1}`, number: i + 1, name, isBoss: i === 4 };
    const p = playable[i + 1];
    if (p) {
      entry.load = p.load;
      if (p.introduces) entry.introduces = p.introduces;
      if (p.scoreGoal) entry.scoreGoal = p.scoreGoal;
    }
    return entry;
  });

const AZTEC: Theme = {
  stone: '#7d7461',
  stoneDark: '#3e382c',
  accent: '#e0a92e',
  glow: '#ffd45c',
  vine: '#3f8a3a',
  sky: '#1d2b22',
};

export const WORLDS: WorldDef[] = [
  {
    id: 'aztec',
    number: 1,
    name: 'Ruines Aztèques',
    era: 'Âge du Soleil',
    theme: AZTEC,
    levels: stub(
      'aztec',
      ['Le Temple des Lierres', 'Les Jardins Suspendus', 'La Cascade d’Obsidienne', 'Le Marché des Plumes', 'Le Serpent de Jade'],
      {
        1: { load: build(level1), scoreGoal: 75000, introduces: 'Flippers, glyphes et ascension' },
        2: { load: build(level2), scoreGoal: 120000, introduces: 'Courants d’eau et vannes' },
        3: { load: build(level3), scoreGoal: 180000, introduces: 'Miroirs d’obsidienne (téléportation)' },
        4: { load: build(level4), scoreGoal: 140000, introduces: 'Aiguillages et leviers à plume' },
        5: { load: build(level5Boss), scoreGoal: 200000, introduces: 'Premier boss' },
      },
    ),
  },
  {
    id: 'egypt',
    number: 2,
    name: 'Désert des Pharaons',
    era: 'Âge des Sables',
    theme: { stone: '#b89a62', stoneDark: '#5e4a2a', accent: '#3fb6c9', glow: '#9ff0ff', vine: '#8a6a2a', sky: '#3a2a16' },
    levels: stub(
      'egypt',
      ['La Porte des Dunes', 'Les Greniers du Nil', 'La Chambre des Scarabées', 'L’Obélisque Brisé', 'Le Sphinx Mécanique'],
      {
        1: { load: build(egypt1), scoreGoal: 80000, introduces: 'Sables mouvants' },
        2: { load: build(egypt2), scoreGoal: 220000, introduces: 'Tourbillons de sable (lanceurs)' },
        3: { load: build(egypt3), scoreGoal: 130000, introduces: 'Rayon de Râ et scarabées-miroirs' },
        4: { load: build(egypt4), scoreGoal: 130000, introduces: 'Sabliers et portes de sable' },
        5: { load: build(egypt5Boss), scoreGoal: 90000, introduces: 'Deuxième boss' },
      },
    ),
  },
  {
    id: 'medieval',
    number: 3,
    name: 'Citadelle Médiévale',
    era: 'Âge des Bannières',
    theme: { stone: '#7a7f88', stoneDark: '#33363c', accent: '#c0392b', glow: '#ff8a6a', vine: '#4f6b3a', sky: '#1a1d26' },
    levels: stub(
      'medieval',
      ['Les Remparts', 'La Forge', 'La Lice', 'Le Donjon', 'Le Dragon d’Airain'],
      {
        1: { load: build(medieval1), scoreGoal: 220000, introduces: 'Soldats : le combo fait les dégâts' },
        2: { load: build(medieval2), scoreGoal: 120000, introduces: 'Le feu : forge et braseros' },
        3: { load: build(medieval3), scoreGoal: 230000, introduces: 'Chevaliers à l’épée' },
        4: { load: build(medieval4), scoreGoal: 190000, introduces: 'Arbalétriers' },
        5: { load: build(medieval5Boss), scoreGoal: 110000, introduces: 'Troisième boss' },
      },
    ),
  },
  {
    id: 'steam',
    number: 4,
    name: 'Cité Vapeur',
    era: 'Âge des Rouages',
    theme: { stone: '#6b5a4a', stoneDark: '#2e241c', accent: '#d68a2e', glow: '#ffc16b', vine: '#5a6a5a', sky: '#201814' },
    levels: stub('steam', ['La Gare Fumante', 'Les Tuyauteries', 'L’Usine à Ressorts', 'Le Dirigeable', 'Le Colosse à Vapeur'], {
      1: { load: build(steam1), scoreGoal: 80000, introduces: 'Jets de vapeur' },
      2: { load: build(steam2), scoreGoal: 80000, introduces: 'Tubes pneumatiques' },
      3: { load: build(steam3), scoreGoal: 50000, introduces: 'Pistons' },
      4: { load: build(steam4), scoreGoal: 70000, introduces: 'Souffleries orientables' },
      5: { load: build(steam5Boss), scoreGoal: 210000, introduces: 'Quatrième boss' },
    }),
  },
  {
    id: 'future',
    number: 5,
    name: 'Néo-Orbite',
    era: 'Âge des Étoiles',
    theme: { stone: '#2c3550', stoneDark: '#121726', accent: '#3ef0c8', glow: '#a6fff0', vine: '#6a4cff', sky: '#070a14' },
    levels: stub('future', ['Le Quai Orbital', 'Les Serres Lunaires', 'Le Cœur Quantique', 'La Ville Néon', 'L’Intelligence Geôlière'], {
      1: { load: build(future1), scoreGoal: 60000, introduces: 'Bulles d’apesanteur' },
      2: { load: build(future2), scoreGoal: 100000, introduces: 'Champs de force' },
      3: { load: build(future3), scoreGoal: 100000, introduces: 'Séquences et téléporteurs' },
      4: { load: build(future4), scoreGoal: 200000, introduces: 'Anneaux d’accélération, drones et tourelles' },
      5: { load: build(future5Boss), scoreGoal: 180000, introduces: 'Le boss final' },
    }),
  },
];

export function allLevels(): { world: WorldDef; level: LevelEntry }[] {
  return WORLDS.flatMap((world) => world.levels.map((level) => ({ world, level })));
}

export function findLevel(id: string): { world: WorldDef; level: LevelEntry } | undefined {
  return allLevels().find((e) => e.level.id === id);
}

/** Ordre des niveaux jouables (les niveaux en construction sont sautés). */
export function playableOrder(): string[] {
  return allLevels()
    .filter((e) => e.level.load)
    .map((e) => e.level.id);
}

const bouletCache = new Map<string, string[]>();
/** Boulets d'un niveau (vide pour un niveau en construction). */
export function bouletIdsOf(level: LevelEntry): string[] {
  let ids = bouletCache.get(level.id);
  if (!ids) {
    const def = level.load?.();
    ids = def ? levelBouletIds(def) : [];
    bouletCache.set(level.id, ids);
  }
  return ids;
}

/** Part des boulets d'une ère à secourir pour ouvrir la suivante. */
export const ERA_RESCUE_SHARE = 0.5;

/** Boulets à secourir dans une ère pour ouvrir la suivante (au moins la moitié). */
export function rescueQuota(world: WorldDef): number {
  const total = world.levels.reduce((n, l) => n + bouletIdsOf(l).length, 0);
  return Math.ceil(total * ERA_RESCUE_SHARE);
}

export function bossOf(world: WorldDef): LevelEntry | undefined {
  return world.levels.find((l) => l.isBoss);
}
