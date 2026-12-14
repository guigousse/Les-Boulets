/**
 * Définitions déclaratives des mondes, niveaux, sections et sous-zones.
 * Les coordonnées des éléments sont LOCALES à leur sous-zone (salle) :
 * x ∈ [0, 400], y ∈ [0, 700], y vers le bas. Le moteur empile les salles
 * de bas en haut pour former un niveau vertical continu.
 */

export type Side = 'left' | 'right';

export type TargetVariant = 'glyph' | 'eclipse' | 'flame' | 'switch' | 'lever' | 'crystal' | 'lotus' | 'ankh' | 'eye' | 'bell' | 'crest' | 'brazier' | 'gauge' | 'node' | 'secret';

export type FlowDir = 'up' | 'down' | 'left' | 'right';

/** Forme d'un bloc de construction (centré en x, y ; `angle` en degrés). */
export type BlockShape = 'square' | 'rect' | 'circle' | 'triangle';

/** Ambiance lumineuse d'une section (palette du décor). */
export type Ambience =
  | 'dawn'
  | 'jungle'
  | 'dusk'
  | 'blaze'
  | 'lagoon'
  | 'obsidian'
  | 'market'
  // Égypte.
  | 'desert'
  | 'tomb'
  | 'nile'
  | 'sunset'
  // Médiéval.
  | 'rampart'
  | 'forge'
  | 'joust'
  | 'dungeon'
  | 'lair'
  // Cité Vapeur.
  | 'station'
  | 'pipes'
  | 'factory'
  | 'airship'
  | 'boiler'
  // Néo-Orbite.
  | 'orbit'
  | 'greenhouse'
  | 'quantum'
  | 'neon'
  | 'core';

export type HintIcon = 'up' | 'target' | 'timer' | 'cage' | 'water' | 'climb' | 'sluice' | 'mirror' | 'switch' | 'sand' | 'vortex' | 'sun' | 'hourglass' | 'fire' | 'guard' | 'sword' | 'bow' | 'key' | 'steam' | 'pipe' | 'piston' | 'fan' | 'float' | 'laser' | 'sequence' | 'boost' | 'ramp' | 'secret';

/**
 * Déplacement d'un objet ou d'un ennemi : il va et vient de ±dx, ±dy autour
 * de sa position, en `period` secondes (`phase` : décalage, en fraction de tour).
 */
export interface Move {
  dx?: number;
  dy?: number;
  period?: number;
  phase?: number;
}

/** Sort d'un mage : `frost` gèle les flippers (ralentis), `confuse` inverse gauche et droite. */
export type MageSpell = 'frost' | 'confuse';

export type ElementDef = ElementShape & {
  /** Va-et-vient (voir `Move`). */
  move?: Move;
  /**
   * Objet actionnable (porte, portail, rampe, bloc à éclipse) : il commence
   * ouvert (ou effacé), et son énigme ou son levier le ferme.
   */
  startOpen?: boolean;
};

export type ElementShape =
  | { type: 'bumper'; x: number; y: number; r?: number }
  | { type: 'wall'; points: number[]; thickness?: number }
  /**
   * Paroi mortelle (ligne brisée x0, y0, x1, y1…) : lave, braises, pointes,
   * vapeur brûlante ou laser selon l'ère. La toucher coûte la bille : il faut
   * tirer droit pour passer à côté.
   */
  | { type: 'hazard'; points: number[] }
  /** Cible ; avec `dx`, elle va et vient de ±dx en `period` secondes. */
  | { type: 'target'; id: string; x: number; y: number; variant: TargetVariant; dx?: number; period?: number }
  /** Totem-Compteur : fragile, prolonge le timer de combo. */
  | { type: 'totem'; x: number; y: number }
  /** Porteur de Bouclier : invulnérable tant que son déclencheur n'est pas activé. */
  | { type: 'shieldBearer'; x: number; y: number; trigger: { x: number; y: number } }
  /** Brouilleur : chargé (rouge) il menace le multiplicateur, déchargé (bleu) il se brise. */
  | { type: 'jammer'; x: number; y: number; dx: number; dy: number; period: number }
  /**
   * Pièces à ramasser, réparties régulièrement le long d'une ligne brisée
   * (x0, y0, x1, y1, …) : `n` pièces de la première à la dernière extrémité.
   */
  | { type: 'coins'; path: number[]; n: number }
  /** Pièce rouge : touchée, elle fait pleuvoir `n` pièces éphémères pendant `time` s. */
  | { type: 'redCoin'; x: number; y: number; n?: number; time?: number }
  /** Jarre (ou panier) qui se brise au premier coup et libère des pièces. */
  | { type: 'jar'; x: number; y: number; coins?: number }
  /** Cage de lianes retenant un boulet captif. */
  | { type: 'cage'; bouletId: string; x: number; y: number; hp?: number }
  /** Paroi fissurée : cède après quelques coups. */
  | { type: 'crackedWall'; x1: number; y1: number; x2: number; y2: number; hp?: number }
  /**
   * Porte qui s'ouvre quand une énigme est résolue. Avec `secret`, elle a
   * l'air d'un pan de mur ordinaire (passage dérobé ouvert par un bouton secret).
   */
  | { type: 'door'; puzzle: string; x1: number; y1: number; x2: number; y2: number; secret?: boolean }
  /**
   * Rampe surélevée (ou rail métallique, `style: 'rail'`) : le boulet qui entre
   * dans la bouche (x, y) en filant dans la direction `angle` (degrés, -90 = vers
   * le haut) assez vite (`minSpeed`) monte, suit le tracé `path` (points locaux,
   * au-dessus du plateau) et ressort à son extrémité dans la direction `out`
   * (par défaut celle du dernier tronçon) à `power`. Trop lent, il redescend.
   * Avec `id`, chaque passage compte comme la cible `id` (énigmes).
   */
  /**
   * Rampe : bouche (x, y) orientée `angle` (degrés), tracé `path` (coordonnées
   * locales ; il peut sortir du cadre, ou monter dans les salles du dessus).
   * `alt` : second parcours, choisi par le levier `lever` (aiguillage).
   * `requires` : énigme qui ouvre la bouche.
   */
  | {
      type: 'ramp';
      id?: string;
      x: number;
      y: number;
      angle: number;
      path: number[];
      out?: number;
      power?: number;
      minSpeed?: number;
      style?: 'ramp' | 'rail';
      alt?: { path: number[]; out?: number; power?: number };
      lever?: string;
      requires?: string;
    }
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
  /** Sables mouvants (rectangle) : le boulet s'y enlise, freiné et à peine porté. */
  | { type: 'quicksand'; x: number; y: number; w: number; h: number }
  /**
   * Tourbillon de sable : il happe le boulet, le fait tourner puis le projette
   * dans la direction `out` (degrés, 0 = droite, -90 = haut) à la vitesse `power`.
   */
  | { type: 'vortex'; x: number; y: number; out: number; power?: number; r?: number }
  /** Soleil de Râ : source d'un rayon de lumière tiré dans la direction `angle` (degrés). */
  | { type: 'sunbeam'; x: number; y: number; angle: number }
  /**
   * Scarabée-miroir : il renvoie le rayon de Râ. Chaque coup le fait pivoter
   * vers l'angle suivant de `angles` (orientation du miroir, degrés).
   */
  | { type: 'scarab'; x: number; y: number; angles: number[] }
  /** Œil solaire : cible d'énigme que seul le rayon de Râ peut allumer. */
  | { type: 'sunGlyph'; id: string; x: number; y: number }
  /** Sablier : un coup le retourne ; les portes de sable `id` s'ouvrent tant que le sable coule. */
  | { type: 'hourglass'; id: string; x: number; y: number; time?: number }
  /** Porte de sable : dalle qui s'enfonce tant que le sablier `id` coule. */
  | { type: 'sandGate'; id: string; x1: number; y1: number; x2: number; y2: number }
  /** Forge (rectangle) : le boulet qui la traverse prend feu (dégâts ×2, brûlure). */
  | { type: 'forge'; x: number; y: number; w: number; h: number }
  /**
   * Soldat : patrouille (±dx) ; il a `hp` points de vie (3 par défaut). Chaque
   * coup retire le multiplicateur de combo (×2 en feu). Renversé, il compte
   * comme une cible `id`.
   */
  | { type: 'guard'; id: string; x: number; y: number; dx: number; period?: number; hp?: number; respawn?: number }
  // (`respawn` : renversé, il se relève au bout de ce nombre de secondes.)
  /** Chevalier à l'épée : patrouille (±dx) ; à portée, il frappe le boulet qui part n'importe où. */
  | { type: 'swordsman'; id: string; x: number; y: number; dx: number; hp?: number; respawn?: number }
  /** Arbalétrier : posté, il tire un carreau sur le boulet toutes les `period` secondes. */
  | { type: 'crossbow'; id: string; x: number; y: number; period?: number; hp?: number; respawn?: number }
  /** Bouton mural : un coup lève la herse latérale `id`. */
  | { type: 'gateButton'; id: string; x: number; y: number }
  /** Herse dans le mur latéral (côté `side`, centrée en hauteur sur `y`). */
  | { type: 'sideGate'; id: string; side: 'left' | 'right'; y: number }
  /**
   * Geôlier : il arpente le rectangle (x, y, w, h) en long et en large. Avec
   * `gate`, il attend derrière cette herse qu'on la lève. Avec `key`, il porte
   * une clé qu'il lâche à sa chute : la ramasser compte comme la cible `key`.
   */
  | { type: 'roamer'; id: string; x: number; y: number; w: number; h: number; hp?: number; speed?: number; gate?: string; key?: string }
  // ——— Cité Vapeur
  /**
   * Jet de vapeur (rectangle) : toutes les `period` secondes, il siffle (on le
   * voit venir) puis souffle pendant `on` secondes dans la direction `dir`
   * (vers le haut par défaut) et projette le boulet.
   */
  | { type: 'steamVent'; x: number; y: number; w: number; h: number; dir?: FlowDir; period?: number; on?: number; phase?: number; power?: number }
  /**
   * Tuyau mural (côté `side`, à la hauteur `y` ; au plafond, `side: 'top'` à
   * l'abscisse `x`, pointé vers le bas) :
   *  - `open` : aller-retour avec le tuyau `to` : le boulet qui entre d'un côté
   *    est aussitôt téléporté de l'autre (et inversement) ;
   *  - `steam` : il crache ponctuellement un jet de vapeur à l'horizontale ;
   *  - `suck` : il aspire ponctuellement l'air et attire le boulet (avec `to`,
   *    le boulet happé repart par ce tuyau).
   * Le cycle : `on` secondes actives toutes les `period` secondes.
   */
  /** Avec `side: 'free'`, le conduit est posé sur le terrain en (x, y), bouche tournée vers `angle` (degrés, 0 = droite, 90 = bas). */
  | { type: 'wallPipe'; id: string; side: 'left' | 'right' | 'top' | 'free'; y?: number; x?: number; angle?: number; mode: 'open' | 'steam' | 'suck'; to?: string; period?: number; on?: number; phase?: number; power?: number; reach?: number }
  /**
   * Engrenage solide (rayon `r` en bout de dents, `teeth` dents) : il tourne à
   * `speed` tours/s (négatif : sens inverse). Ses creux sont assez larges pour
   * le boulet : coincé dedans, il tourne avec lui jusqu'à ce que le joueur
   * appuie sur ÉJECTER. `coins` pièces sont logées dans les creux.
   */
  | { type: 'gear'; x: number; y: number; r?: number; teeth?: number; speed?: number; coins?: number }
  /**
   * Train vu de dessus : il entre par la gauche sur la voie du haut (`y`), sort
   * de l'écran à droite, réapparaît à droite sur la voie du bas (`y2`) et
   * repart vers la gauche. Un wagon transporte le boulet `bouletId` : il faut
   * le détruire (`hp` coups, 10 par défaut) pour le libérer.
   */
  | { type: 'train'; y: number; y2: number; bouletId: string; hp?: number; period?: number; speed?: number }
  /**
   * Automate souffleur : il patrouille (±dx), gonfle son soufflet, puis souffle
   * un cône d'air qui pousse le boulet vers le trou. `hp` points de vie ;
   * renversé, il compte comme la cible `id` (et se relève après `respawn` s).
   */
  | { type: 'automaton'; id: string; x: number; y: number; dx: number; period?: number; hp?: number; respawn?: number; power?: number }
  /**
   * Bouche de tube pneumatique. Avec `to`, elle aspire le boulet et l'envoie par
   * le tube jusqu'à la bouche `to` (passant par les coudes `via`, coordonnées
   * locales), d'où il ressort dans la direction `out` (degrés) à `power`.
   * Sans `to`, c'est une simple sortie.
   */
  | { type: 'pipe'; id: string; x: number; y: number; out: number; power?: number; to?: string; via?: number[] }
  /**
   * Piston : socle en (x, y), il jaillit dans la direction `angle` (degrés) sur
   * `len` pixels toutes les `period` secondes et projette le boulet.
   */
  | { type: 'piston'; x: number; y: number; angle: number; len?: number; period?: number; phase?: number }
  /**
   * Soufflerie orientable : elle souffle dans la direction `angles[i]` (degrés)
   * sur `range` pixels ; chaque coup la fait pivoter vers l'angle suivant.
   */
  | { type: 'fan'; x: number; y: number; angles: number[]; range?: number; power?: number }
  // ——— Néo-Orbite
  /**
   * Bulle d'apesanteur (rectangle) : allumée `on` secondes toutes les `period`
   * secondes, le boulet y flotte lentement vers le haut.
   */
  | { type: 'antigrav'; x: number; y: number; w: number; h: number; period?: number; on?: number; phase?: number }
  /** Champ de force : barrière d'énergie solide `on` secondes toutes les `period` secondes. */
  | { type: 'forceField'; x1: number; y1: number; x2: number; y2: number; period?: number; on?: number; phase?: number }
  /** Anneau d'accélération : le boulet qui le traverse file dans la direction `angle` (degrés). */
  | { type: 'booster'; x: number; y: number; angle: number; power?: number }
  /**
   * Bloc de construction plein, centré en (x, y) : carré (`w`), rectangle
   * (`w` × `h`), cercle (diamètre `w`) ou triangle rectangle (angle droit en
   * bas à gauche), tourné de `angle` degrés. Son aspect suit l'ère.
   */
  | { type: 'block'; shape: BlockShape; x: number; y: number; w: number; h?: number; angle?: number }
  /**
   * Bloc à éclipse : même géométrie qu'un bloc. Levé, il arrête le boulet ;
   * enfoncé, il se grise et passe dans le fond pour le laisser filer. Avec
   * `by` (levier ou énigme), il s'enfonce quand le levier bascule ou que
   * l'énigme est résolue ; sinon il alterne : levé `on` s toutes les `period` s.
   */
  | { type: 'phaseBlock'; shape: BlockShape; x: number; y: number; w: number; h?: number; angle?: number; period?: number; on?: number; phase?: number; by?: string }
  /**
   * Mage (médiéval) : il prépare un sort (on le voit briller) puis le lance sur
   * les flippers pendant `duration` s, toutes les `period` s. Le frapper
   * interrompt la préparation ; renversé, il dissipe son sort.
   */
  | { type: 'mage'; id: string; spell: MageSpell; x: number; y: number; dx?: number; period?: number; duration?: number; hp?: number; respawn?: number }
  /** Plaque gravée d'indice (tutoriel) : pictogramme + quelques mots. */
  | { type: 'hint'; x: number; y: number; text: string; icon: HintIcon };

export type PuzzleDef =
  /** Allumer toutes les cibles, sans limite de temps. */
  | { id: string; kind: 'all'; targets: string[] }
  /** Allumer toutes les cibles avant la fin du compte à rebours lancé par la première. */
  | { id: string; kind: 'timed'; targets: string[]; window: number; rearmAfter?: number }
  /**
   * Allumer les cibles dans l'ordre de `targets` : une cible frappée hors de
   * son tour éteint toute la séquence. Avec `rearmAfter`, elle se réarme (boss).
   */
  | { id: string; kind: 'sequence'; targets: string[]; rearmAfter?: number };

/** Côté d'une sortie au plafond ; `center` : passage central vers la section suivante. */
export type ExitSide = Side | 'center';

export interface CeilingExit {
  /**
   * Côté de l'ouverture. Au centre, elle ne peut mener qu'à la section
   * suivante : le boulet remonte entre les flippers de la salle du dessus.
   */
  side: ExitSide;
  /** Énigme à résoudre pour ouvrir la porte ; absente = passage déjà ouvert. */
  requires?: string;
  /** La porte commence ouverte : l'énigme (ou le levier) la ferme. */
  startOpen?: boolean;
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
  /** Identifiant (et apparence) : 'serpent-jade', 'sphinx'… */
  id: string;
  name: string;
  hp: number;
  /** Énigme qui ouvre la garde du boss quand elle est résolue. */
  vulnerableWhen: string;
  /**
   * Énigme de garde de chaque phase (la 1ʳᵉ est `vulnerableWhen`) : le boss
   * change de défense à chaque phase. `phaseHints` : le mot d'ordre affiché.
   */
  phases?: string[];
  phaseHints?: string[];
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
  /** Temps à battre pour l'étoile (secondes) ; le temps « par » par défaut. */
  timeGoal?: number;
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
  /** Score à atteindre pour l'étoile « Score ». */
  scoreGoal?: number;
}

export interface WorldDef {
  id: string;
  number: number;
  name: string;
  era: string;
  theme: Theme;
  levels: LevelEntry[];
}

export type KnightPower = 'breaker' | 'shockwave' | 'magnet' | 'steam' | 'nova';

export interface KnightDef {
  id: string;
  name: string;
  power: KnightPower;
  description: string;
  color: string;
  /** Boss qui le libère. */
  fromBoss: string;
  /** Effet du pouvoir à chaque niveau d'entraînement (1 à 3). */
  levels: string[];
}
