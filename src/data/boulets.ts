/**
 * Les boulets : un captif générique par ère (sa tenue suit l'époque), et les
 * chevaliers des boss. Les apparences exclusives sont dans rewards.ts.
 */
import type { LevelDef } from './types';

export type BodyShape = 'round' | 'tall' | 'wide' | 'small';
export type FurStyle = 'spiky' | 'soft' | 'curly' | 'shaggy';
export type EyeStyle = 'round' | 'big' | 'sleepy' | 'tiny';

export const OUTFITS = {
  aztec: ['plumes', 'quetzal', 'jaguar', 'jade', 'sun-crown', 'poncho', 'warrior', 'priest'],
  egypt: ['nemes', 'scarab', 'kohl'],
  medieval: ['hood', 'crown', 'jester'],
  steam: ['tophat', 'goggles'],
  future: ['visor', 'antenna'],
} as const;
export type WorldTheme = keyof typeof OUTFITS;
export type Outfit = (typeof OUTFITS)[WorldTheme][number] | 'knight' | 'none';

export interface CharacterLook {
  fur: string;
  furLight: string;
  furDark: string;
  shape: BodyShape;
  furStyle: FurStyle;
  eyes: EyeStyle;
  outfit: Outfit;
  /** Couleur principale de la tenue. */
  accent: string;
  /** Matière des apparences exclusives (or, jade, cuivre…). */
  finish?: Finish;
}

/** Matières des apparences exclusives : reflets, éclats et effets animés. */
export type Finish = 'gold' | 'jade' | 'copper' | 'holo' | 'lava' | 'ice' | 'cosmic';

export interface BouletCharacter {
  name: string;
  /** Petite phrase de présentation. */
  bio: string;
  look: CharacterLook;
}

/** Pelages : du marron classique au roux, au caramel et au chocolat. */
const FURS: [string, string, string][] = [
  ['#6e3f1f', '#9a6136', '#3d2210'], // châtaigne
  ['#a0612a', '#cf8a45', '#5a3010'], // caramel
  ['#4a2a18', '#6e4430', '#24130a'], // chocolat
  ['#b4552a', '#e07a44', '#5e2612'], // roux
  ['#8a7058', '#b49a80', '#4a3a2a'], // grisonnant
  ['#c89a5a', '#ecc58a', '#6a4a20'], // sable
];
const fur = (i: number): Pick<CharacterLook, 'fur' | 'furLight' | 'furDark'> => {
  const [a, b, c] = FURS[i % FURS.length]!;
  return { fur: a, furLight: b, furDark: c };
};

/** Les chevaliers captifs des boss : les seuls boulets à forte personnalité. */
const KNIGHT_CHARACTERS: Record<string, Record<string, BouletCharacter>> = {
  'aztec-5': {
    kb1: {
      name: 'Chevalier Brise-Roc',
      bio: 'Retenu par le Serpent de Jade, il brise tout sur son passage.',
      look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'round', outfit: 'knight', accent: '#d9a441' },
    },
  },
  'egypt-5': {
    kb2: {
      name: 'Chevalier Tonnerre',
      bio: 'Enchaîné au Sphinx mécanique, sa secousse fait trembler le désert.',
      look: { ...fur(3), shape: 'wide', furStyle: 'spiky', eyes: 'round', outfit: 'knight', accent: '#5fc6e8' },
    },
  },
  'medieval-5': {
    kb3: {
      name: 'Chevalier Aimant',
      bio: 'Enchaîné au Dragon d’Airain, il attire à lui tout ce qui brille.',
      look: { ...fur(0), shape: 'wide', furStyle: 'soft', eyes: 'round', outfit: 'knight', accent: '#c46ae0' },
    },
  },
  'steam-5': {
    kb4: {
      name: 'Chevalier Vapeur',
      bio: 'Enchaîné au Colosse à Vapeur, il souffle plus fort que la chaudière.',
      look: { ...fur(2), shape: 'wide', furStyle: 'spiky', eyes: 'big', outfit: 'knight', accent: '#e8a24a' },
    },
  },
  'future-5': {
    kb5: {
      name: 'Chevalier Nova',
      bio: 'Prisonnier de l’Intelligence Geôlière, il porte en lui la lumière d’une étoile.',
      look: { ...fur(4), shape: 'tall', furStyle: 'soft', eyes: 'round', outfit: 'knight', accent: '#3ef0c8' },
    },
  },
};

/**
 * Les captifs des niveaux : un boulet générique par ère, vêtu à la mode de
 * son époque. Les apparences exclusives s'obtiennent ailleurs (boss, boutique).
 */
const GENERIC: Record<WorldTheme, BouletCharacter> = {
  aztec: {
    name: 'Boulet aztèque',
    bio: 'Un boulet captif des ruines, coiffé de plumes.',
    look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'round', outfit: 'plumes', accent: '#2fb5a3' },
  },
  egypt: {
    name: 'Boulet des sables',
    bio: 'Un boulet captif du désert, sous son némès.',
    look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'round', outfit: 'nemes', accent: '#3a6ad8' },
  },
  medieval: {
    name: 'Boulet de la citadelle',
    bio: 'Un boulet captif des remparts, encapuchonné.',
    look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'round', outfit: 'hood', accent: '#2f7a3a' },
  },
  steam: {
    name: 'Boulet des rouages',
    bio: 'Un boulet captif de la cité vapeur, lunettes sur le nez.',
    look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'round', outfit: 'goggles', accent: '#b87333' },
  },
  future: {
    name: 'Boulet orbital',
    bio: 'Un boulet captif de Néo-Orbite, visière baissée.',
    look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'round', outfit: 'visor', accent: '#5fe8ff' },
  },
};

/** Monde d'un niveau, d'après son identifiant (« aztec-2 » → aztec). */
export function themeOf(levelId: string): WorldTheme {
  const w = levelId.split('-')[0] ?? '';
  return (w in OUTFITS ? w : 'aztec') as WorldTheme;
}

/** Le personnage d'un boulet d'un niveau : un chevalier, ou le captif générique de l'ère. */
export function characterFor(levelId: string, bouletId: string): BouletCharacter {
  return KNIGHT_CHARACTERS[levelId]?.[bouletId] ?? GENERIC[themeOf(levelId)];
}

/** Le captif générique de chaque ère. */
export function genericCharacter(theme: WorldTheme): BouletCharacter {
  return GENERIC[theme];
}

/** Identifiants des boulets d'un niveau, dans l'ordre où on les rencontre. */
export function levelBouletIds(def: LevelDef): string[] {
  const ids: string[] = [];
  for (const s of def.sections)
    for (const r of s.rooms)
      for (const e of r.elements) {
        if (e.type === 'cage' || e.type === 'train') ids.push(e.bouletId);
        if (e.type === 'boss') ids.push(e.boss.bouletId);
      }
  return ids;
}
