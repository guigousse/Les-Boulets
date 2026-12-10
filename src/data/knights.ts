import type { KnightDef } from './types';

/** Chevaliers boulets : libérés après un boss, ils accompagnent le joueur pour de bon. */
export const KNIGHTS: KnightDef[] = [
  {
    id: 'brise-roc',
    name: 'Chevalier Brise-Roc',
    power: 'breaker',
    description: 'Triple les dégâts : cages, parois fissurées et boucliers cèdent bien plus vite.',
    color: '#d9a441',
    fromBoss: 'aztec-5',
  },
  {
    id: 'tonnerre',
    name: 'Chevalier Tonnerre',
    power: 'shockwave',
    description: 'La secousse libère une onde de choc qui brise les ennemis proches.',
    color: '#5fc6e8',
    fromBoss: 'egypt-5',
  },
  {
    id: 'aimant',
    name: 'Chevalier Aimant',
    power: 'magnet',
    description: 'Attire doucement le boulet vers les cibles d’énigme encore éteintes.',
    color: '#c46ae0',
    fromBoss: 'medieval-5',
  },
  {
    id: 'vapeur',
    name: 'Chevalier Vapeur',
    power: 'steam',
    description: 'Sa chaudière recharge la secousse deux fois plus vite, et elle propulse le boulet bien plus haut.',
    color: '#e8a24a',
    fromBoss: 'steam-5',
  },
  {
    id: 'nova',
    name: 'Chevalier Nova',
    power: 'nova',
    description: 'Le combo démarre à ×2 et ne retombe jamais en dessous.',
    color: '#3ef0c8',
    fromBoss: 'future-5',
  },
];

export function knightById(id: string | null | undefined): KnightDef | undefined {
  return KNIGHTS.find((k) => k.id === id);
}
