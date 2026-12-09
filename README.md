# Les Boulets

Jeu mobile de **pinball-arcade** nerveux, centré sur le **score, le combo et le flow**.
Les « boulets », de petites créatures rondes, brunes et poilues, ont la physique d’une bille de flipper.
But du jeu : libérer tous les boulets captifs à travers les âges, des **ruines aztèques** jusqu’à l’**univers futuriste**.

TypeScript + Canvas 2D + Vite. Aucune dépendance d’exécution : l’audio est synthétisé en Web Audio.

```bash
npm install
npm run dev        # http://localhost:5173 (ajoute ?dev pour débloquer tous les niveaux)
npm test           # Vitest : physique, règles, données de niveaux, simulations complètes
npm run build      # tsc --noEmit + build Vite dans dist/
```

URL utiles : `?dev` débloque tous les niveaux et expose `window.__boulets` ; `?level=aztec-1` lance directement un niveau.

## Contrôles

| | Mobile | Clavier |
|---|---|---|
| Flipper gauche | toucher la moitié gauche | ← · A · Z · Q · Maj gauche |
| Flipper droit | toucher la moitié droite | → · L · M · P · Maj droite |
| Secousse (*nudge*, recharge 4 s) | bouton SECOUSSE | Espace · ↑ · W |
| Pause | bouton ❚❚ | Échap |

## Contenu du prototype

**Monde 1 — Ruines Aztèques, Niveau 1 « Le Temple des Lierres »** : 4 sections, 3 checkpoints, 4 boulets.

| Section | Contenu | Sortie |
|---|---|---|
| 1. Le Parvis des Lierres | bumpers-pierres, énigme des **3 Glyphes-Soleils**, 2 Totems-Compteurs, **boulet n°1** (cage de lianes) | porte ouverte par les Glyphes → **Checkpoint 1** |
| 2. L’Ascension des Terrasses | **3 sous-zones 2A, 2B, 2C** reliées par des passages déjà ouverts. La caméra monte d’une sous-zone à l’autre ; si le boulet retombe, il reste dans la section et il suffit de viser à nouveau le passage. **Boulet n°2** derrière une paroi fissurée, Totem-Compteur, Brouilleurs, Porteur de Bouclier | → **Checkpoint 2** |
| 3. Le Couloir des Éclipses | énigme des **Deux Cibles Éclipses** (3 s pour enchaîner les deux), levier qui relève la herse du **boulet n°3** | → **Checkpoint 3** |
| 4. L’Escalier du Grand Soleil | montée en 2 sous-zones, **4 Cibles-Flammes** en 12 s, **boulet n°4**, portail final | **célébration** puis sélection des niveaux |

**Niveau 5 (prototype de boss) « Le Serpent de Jade »** : touchez les deux cristaux pour ouvrir sa garde, puis frappez-le. Vaincu, il libère le **Chevalier Brise-Roc**, débloqué pour de bon. Pour ce prototype, les niveaux 2 à 4 sont « en construction » et sautés dans l’ordre de déblocage : terminer le niveau 1 ouvre le boss.

### Règles
- **Combo** : chaque coup qui rapporte ajoute au combo et relance un timer de 3 s. Le multiplicateur monte d’un cran tous les 8 coups (×8 au maximum).
- **Totem-Compteur** : fragile ; il rapporte +2 au combo et +2 s au timer.
- **Porteur de Bouclier** : il faut toucher son déclencheur (losange) pour baisser le bouclier pendant 5 s.
- **Brouilleur** : chargé (rouge), il fait perdre un cran de multiplicateur au contact ; déchargé (bleu), il se brise.
- **Jauge de vie** : une bille perdue coûte 34 %, un boulet libéré rend 35 %. Si la jauge est vide, on peut reprendre au dernier checkpoint (−15 % de score, combo perdu) ou recommencer le niveau.
- **Fin de niveau** : bonus de temps, bonus boulets et bonus **Perfect** (tous les boulets libérés, aucune bille perdue). Les records sont enregistrés dans `localStorage` : meilleur score, meilleur temps, boulets `X / Y`, badge Perfect.
- **Chevaliers boulets** : on choisit un compagnon actif avant chaque niveau.
  - Brise-Roc : dégâts ×3 sur les cages, les parois et les boucliers.
  - Tonnerre : la secousse crée une onde de choc.
  - Aimant : attire le boulet vers les cibles encore éteintes.

## Architecture

```
src/
├── core/            physique pure
│   ├── vec.ts         utilitaires vectoriels
│   └── physics.ts     bille, segments, cercles, capteurs, portes à sens unique, flippers ;
│                      sous-pas adaptatifs anti-tunneling (≤ 1/3 de rayon par sous-pas)
├── data/            définitions déclaratives (aucune logique de jeu)
│   ├── types.ts       Monde → Niveau → Section → Sous-zone → Éléments ; énigmes ; boss ; chevaliers
│   ├── geometry.ts    coque standard d’une sous-zone (murs, flippers, couloirs, trous, courants ascendants)
│   ├── worlds.ts      5 mondes × 5 niveaux, thèmes, ordre de déblocage
│   ├── knights.ts     chevaliers boulets et pouvoirs
│   └── aztec/         level1.ts, level5-boss.ts
├── game/            règles
│   ├── scoring.ts     RunState : score, combo, multiplicateur, vie, boulets, snapshot de checkpoint
│   ├── puzzles.ts     énigmes « all » et « timed » (avec réarmement pour les boss)
│   ├── entities.ts    bumpers, cibles, totems, porteurs, brouilleurs, cages, parois, portes, portail, boss
│   ├── level-runtime.ts  empile les sous-zones et instancie colliders et entités en coordonnées monde
│   ├── session.ts     boucle à pas fixe (120 Hz), hitstop, sections, checkpoints, vidange, fin de niveau
│   └── progress.ts    records persistants, chevaliers, déblocages (stockage injectable)
├── render/          Canvas 2D
│   ├── camera.ts      caméra par sous-zone, glissement vertical, tremblement
│   ├── renderer.ts    décor procédural mis en cache par salle, entités, flippers, traînée
│   ├── boulet.ts      le boulet expressif (fourrure, yeux, humeur, casque de chevalier) et ses icônes
│   ├── particles.ts   particules (étincelles, éclats, feuilles, confettis d’or)
│   └── hud.ts         score, multiplicateur et timer, vie, boulets X/Y, bannières, bouton de secousse
├── ui/              écrans DOM : sélection des niveaux, fiche et choix du chevalier, pause, jauge vide, célébration
├── audio/synth.ts   effets sonores synthétisés (Web Audio)
├── input/input.ts   tactile multi-pointeurs et clavier
└── main.ts          machine à états de l’application et boucle d’animation
```

### Le niveau vertical
Une sous-zone mesure 400 × 700 unités et possède sa paire de flippers. Les sous-zones sont **empilées** : le plafond de l’une est le plancher de la suivante.
- Une **ouverture latérale au plafond** débouche dans le **couloir d’entrée** de la sous-zone du dessus. Un courant ascendant y aide le boulet quand le passage est ouvert.
- Dans une même section, le boulet qui passe entre les flippers d’une sous-zone haute **retombe dans la sous-zone du dessous** par un trou central à sens unique. Il peut aussi redescendre par le couloir.
- Entre deux sections, l’ouverture est fermée par une **porte** tant que l’énigme n’est pas résolue. Une fois ouverte, la porte devient à sens unique et renvoie le boulet vers le haut s’il retombe dessus (*kickback*). On ne revient donc jamais dans une section terminée.
- La bille n’est **perdue** que sous les flippers de la sous-zone la plus basse de sa section.

### Ajouter un niveau
1. Créer `src/data/<monde>/levelN.ts`, qui renvoie un `LevelDef` (sections → sous-zones → éléments, en coordonnées locales 400 × 700).
2. Le brancher dans `WORLDS` (`src/data/worlds.ts`) via `load`.
3. `npm test` valide automatiquement : références d’énigmes et de cibles, empilement des couloirs, bornes des éléments, portail final, point d’apparition de chaque section.

Un boss se déclare avec l’élément `{ type: 'boss', boss: { hp, vulnerableWhen, rewardKnight, … } }` et une énigme `timed` avec `rearmAfter`. Le portail final utilise alors `requires: 'boss-defeated'`.
