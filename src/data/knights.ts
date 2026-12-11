import type { KnightDef } from './types';

/** Chevaliers boulets : libérés après un boss, ils accompagnent le joueur pour de bon. */
export const KNIGHTS: KnightDef[] = [
  {
    id: 'brise-roc',
    name: 'Chevalier Brise-Roc',
    power: 'breaker',
    description: 'Triple les dégâts : cages, parois fissurées et boucliers cèdent bien plus vite.',
    levels: ['Dégâts ×3', 'Dégâts ×4, ennemis ×3', 'Dégâts ×5, ennemis ×4'],
    color: '#d9a441',
    fromBoss: 'aztec-5',
  },
  {
    id: 'tonnerre',
    name: 'Chevalier Tonnerre',
    power: 'shockwave',
    description: 'La secousse libère une onde de choc qui brise les ennemis proches.',
    levels: ['Onde de 160', 'Onde de 210', 'Onde de 260'],
    color: '#5fc6e8',
    fromBoss: 'egypt-5',
  },
  {
    id: 'aimant',
    name: 'Chevalier Aimant',
    power: 'magnet',
    description: 'Attire doucement le boulet vers les cibles d’énigme encore éteintes.',
    levels: ['Portée 150', 'Portée 200, plus fort', 'Portée 250, encore plus fort'],
    color: '#c46ae0',
    fromBoss: 'medieval-5',
  },
  {
    id: 'vapeur',
    name: 'Chevalier Vapeur',
    power: 'steam',
    description: 'Sa chaudière recharge la secousse deux fois plus vite, et elle propulse le boulet bien plus haut.',
    levels: ['Recharge ×2', 'Recharge ×2,5, plus haut', 'Recharge ×3, encore plus haut'],
    color: '#e8a24a',
    fromBoss: 'steam-5',
  },
  {
    id: 'nova',
    name: 'Chevalier Nova',
    power: 'nova',
    description: 'Le combo démarre à ×2 et ne retombe jamais en dessous.',
    levels: ['Combo plancher ×2', 'Départ à ×3, plancher ×2', 'Départ à ×3, plancher ×3'],
    color: '#3ef0c8',
    fromBoss: 'future-5',
  },
];

export function knightById(id: string | null | undefined): KnightDef | undefined {
  return KNIGHTS.find((k) => k.id === id);
}

/** Niveau maximal d'un chevalier. */
export const KNIGHT_MAX_LEVEL = 3;
/** Boulets libérés à dépenser pour passer au niveau 2, puis 3. */
export const TRAIN_COST: Record<number, number> = { 2: 4, 3: 8 };

/** Effets chiffrés des pouvoirs, par niveau (index 0 = niveau 1). */
export const KNIGHT_STATS = {
  breakerDamage: [3, 4, 5],
  breakerEnemy: [2, 3, 4],
  shockRadius: [160, 210, 260],
  magnetRange: [150, 200, 250],
  magnetForce: [650, 800, 950],
  steamRecharge: [2, 2.5, 3],
  steamLift: [640, 720, 800],
  /** Combo de départ et plancher, en multiplicateur. */
  novaStart: [2, 3, 3],
  novaFloor: [2, 2, 3],
} as const;

/** Valeur d'une table selon le niveau (borné à 1..3). */
export function atLevel(table: readonly number[], level: number): number {
  return table[Math.max(1, Math.min(KNIGHT_MAX_LEVEL, level)) - 1]!;
}
