/**
 * Définitions déclaratives des mondes, niveaux, sections et sous-zones.
 * Les coordonnées des éléments sont LOCALES à leur sous-zone (salle) :
 * x ∈ [0, 400], y ∈ [0, 700], y vers le bas. Le moteur empile les salles
 * de bas en haut pour former un niveau vertical continu.
 */

export type Side = 'left' | 'right';

export type TargetVariant = 'glyph' | 'eclipse' | 'flame' | 'switch' | 'lever' | 'crystal' | 'lotus';

export type FlowDir = 'up' | 'down' | 'left' | 'right';

/** Ambiance lumineuse d'une section (palette du décor). */
export type Ambience = 'dawn' | 'jungle' | 'dusk' | 'blaze' | 'lagoon' | 'obsidian' | 'market';

export type HintIcon = 'up' | 'target' | 'timer' | 'cage' | 'water' | 'climb' | 'sluice' | 'mirror' | 'switch';

export type ElementDef =
  | { type: 'bumper'; x: number; y: number; r?: number }
  | { type: 'wall'; points: number[]; thickness?: number }
  | { type: 'target'; id: string; x: number; y: number; variant: TargetVariant }
  /** Totem-Compteur : fragile, prolonge le timer de combo. */
  | { type: 'totem'; x: number; y: number }
  /** Porteur de Bouclier : invulnérable tant que son déclencheur n'est pas activé. */
  | { type: 'shieldBearer'; x: number; y: number; trigger: { x: number; y: number } }
  /** Brouilleur : chargé (rouge) il menace le multiplicateur, déchargé (bleu) il se brise. */
  | { type: 'jammer'; x: number; y: number; dx: number; dy: number; period: number }
  /** Cage de lianes retenant un boulet captif. */
  | { type: 'cage'; bouletId: string; x: number; y: number; hp?: number }
  /** Paroi fissurée : cède après quelques coups. */
  | { type: 'crackedWall'; x1: number; y1: number; x2: number; y2: number; hp?: number }
  /** Porte qui s'ouvre quand une énigme est résolue. */
  | { type: 'door'; puzzle: string; x1: number; y1: number; x2: number; y2: number }
  /** Portail/totem de fin de niveau. */
  | { type: 'portal'; x: number; y: number; requires?: string }
  | { type: 'boss'; boss: BossDef; x: number; y: number }
  /**
   * Courant d'eau (rectangle x, y, w, h) qui porte le boulet dans une direction.
   * Avec `sluice`, une vanne bascule le courant vers `altDir` (ou le coupe).
   */
  | { type: 'current'; x: number; y: number; w: number; h: number; dir: FlowDir; strength?: number; sluice?: string; altDir?: FlowDir | 'off' }
  /** Vanne : chaque coup bascule les courants qui lui sont reliés. */
  | { type: 'sluice'; id: string; x: number; y: number }
  /**
   * Miroir d'obsidienne : le boulet qui y plonge ressort par le miroir `to`
   * avec exactement la vitesse (direction et force) qu'il avait en entrant.
   */
  | { type: 'mirror'; id: string; x: number; y: number; to: string }
  /**
   * Aiguillage : mur pivotant autour de (x, y), long de `len`. Il passe de l'angle
   * `a` à l'angle `b` (degrés, 0 = vers la droite, 90 = vers le bas) quand le
   * levier `id` est frappé.
   */
  | { type: 'diverter'; id: string; x: number; y: number; len: number; a: number; b: number }
  /** Levier à plume : chaque coup bascule les aiguillages qui portent son id. */
  | { type: 'lever'; id: string; x: number; y: number }
  /** Plaque gravée d'indice (tutoriel) : pictogramme + quelques mots. */
  | { type: 'hint'; x: number; y: number; text: string; icon: HintIcon };

export type PuzzleDef =
  /** Allumer toutes les cibles, sans limite de temps. */
  | { id: string; kind: 'all'; targets: string[] }
  /** Allumer toutes les cibles avant la fin du compte à rebours lancé par la première. */
  | { id: string; kind: 'timed'; targets: string[]; window: number; rearmAfter?: number };

export interface CeilingExit {
  side: Side;
  /** Énigme à résoudre pour ouvrir la porte ; absente = passage déjà ouvert. */
  requires?: string;
}

/** Une sous-zone = un écran de jeu avec sa paire de flippers. */
export interface RoomDef {
  id: string;
  label: string;
  /** Ouverture au plafond menant à la sous-zone supérieure. */
  exit?: CeilingExit;
  elements: ElementDef[];
  /** Point d'apparition de la bille (salle de base d'une section). */
  spawn?: { x: number; y: number };
}

export type SectionKind = 'puzzle' | 'ascent' | 'enemies' | 'sprint' | 'boss';

export interface SectionDef {
  id: string;
  name: string;
  kind: SectionKind;
  ambience?: Ambience;
  /** Un checkpoint est enregistré en entrant dans la section. */
  checkpoint?: boolean;
  rooms: RoomDef[];
  puzzles?: PuzzleDef[];
}

export interface BossDef {
  id: string;
  name: string;
  hp: number;
  /** Énigme qui ouvre la garde du boss quand elle est résolue. */
  vulnerableWhen: string;
  /** Chevalier boulet libéré à sa défaite. */
  rewardKnight: string;
  bouletId: string;
  /** Amplitude du déplacement horizontal. */
  sweep: number;
}

export interface LevelDef {
  id: string;
  name: string;
  sections: SectionDef[];
  /** Temps « par » pour l'affichage des records (secondes). */
  parTime: number;
  /** Temps imparti en mode chrono (secondes) ; le temps « par » par défaut. */
  chronoTime?: number;
}

export interface Theme {
  stone: string;
  stoneDark: string;
  accent: string;
  glow: string;
  vine: string;
  sky: string;
}

export interface LevelEntry {
  id: string;
  number: number;
  name: string;
  /** Définition jouable ; absente = niveau en construction. */
  load?: () => LevelDef;
  isBoss?: boolean;
  /** Mécanique présentée pour la première fois dans ce niveau. */
  introduces?: string;
}

export interface WorldDef {
  id: string;
  number: number;
  name: string;
  era: string;
  theme: Theme;
  levels: LevelEntry[];
}

export type KnightPower = 'breaker' | 'shockwave' | 'magnet';

export interface KnightDef {
  id: string;
  name: string;
  power: KnightPower;
  description: string;
  color: string;
  /** Boss qui le libère. */
  fromBoss: string;
}
