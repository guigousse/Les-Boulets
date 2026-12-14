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

## iPhone (TestFlight)

Le jeu est aussi une app iOS (Capacitor, dossier `ios/`), compilée et envoyée sur TestFlight par GitHub Actions. Pas-à-pas : [docs/testflight.md](docs/testflight.md). Après une modification du jeu : `npm run ios:sync`.

## Contrôles

| | Mobile | Clavier |
|---|---|---|
| Flipper gauche | toucher la moitié gauche | ← · A · Z · Q · Maj gauche |
| Flipper droit | toucher la moitié droite | → · L · M · P · Maj droite |
| Secousse (*nudge*, recharge 4 s) | bouton SECOUSSE | Espace · ↑ · W |
| Viser avec le canon | flèches de part et d'autre de TIRER (maintenir = plus vite) | ← / → (ou A / L) |
| Tir du canon | bouton TIRER | Espace · ↑ · W · Entrée |
| Pause | bouton ❚❚ | Échap |

## Contenu

Les 25 niveaux ont été **refaits de zéro** (plan : [docs/refonte.md](docs/refonte.md)) : une mécanique par ère, reprise ponctuellement dans les ères suivantes. Chaque ère a 5 niveaux de 3 sections, dont un boss qui libère un chevalier.

**Les boulets.** Les captifs des niveaux sont génériques, un par ère (plumes, némès, capuche, lunettes, visière). Chaque boulet libéré donne une bille de plus dans la partie, puis rejoint la réserve qui **entraîne les chevaliers** : niveau 2 pour 4 boulets, niveau 3 pour 8, chaque niveau renforçant leur pouvoir. Les **apparences exclusives** sont rares, avec une matière animée (or, jade, cuivre, lave, givre, holographique, cosmique) : l'armure de chaque chevalier libéré, six boulets en boutique (400 à 1 200 pièces) et le boulet cosmique des 125 étoiles.

**Ère 1 — Ruines Aztèques** : les bases, sur un plateau peint.

| Niveau | Nouveauté | Sections |
|---|---|---|
| 1. Le Temple des Lierres | flippers, bumpers, cages, cibles | Parvis · Cour des Soleils · Sanctuaire |
| 2. Les Jardins Suspendus | le canal et sa vanne, le chrono, les couloirs de tir (une cible qui se vise) | Canal · Terrasse · Belvédère |
| 3. La Cascade d'Obsidienne | l'ascension (salles empilées), les parois fissurées, la première lave (une paroi qui brûle le boulet) | Montée · Grotte · Sommet |
| 4. Le Marché des Plumes | le levier à plume et sa planche, les couloirs de lave | Étal · Galeries · Pyramide |
| 5. Le Serpent de Jade | premier boss : une garde différente à chaque phase | Arène |

Chaque ère suivante reprend l'adresse dès son niveau 1 (couloirs de tir, plus étroits d'ère en ère) et ses parois mortelles dès le niveau 2 : braises, pointes, conduites brûlantes, lasers.

| Ère | Mécanique | Un jouet par niveau (2 → 4) | Reprises | Boss |
|---|---|---|---|---|
| 2. Désert des Pharaons | les miroirs (téléporteurs) | momies ; rayon de Râ, scarabées et yeux solaires ; sablier, porte de sable, tourbillon et sables mouvants | — | Le Sphinx (et sa momie) |
| 3. Citadelle Médiévale | les ennemis (garde, épéiste, arbalétrier) | forge et braseros ; mage ; herse, bouton et geôlier à clé | miroirs | Le Dragon |
| 4. Cité Vapeur | les tuyaux muraux (téléporteurs, cracheurs, aspirants), les automates souffleurs, quelques engrenages où le boulet se coince (ÉJECTER, seulement au-dessus du terrain ; certains à cheval sur les bords) et un train | rampe ; jet de vapeur et piston ; tube pneumatique et soufflerie | miroirs, ennemis | Le Colosse |
| 5. Néo-Orbite (ère finale : 5 à 7 salles par niveau, aucune sortie libre) | les bulles de gravité, les champs de force, les anneaux d’accélération | boucliers holographiques (niveau 4) | tuyaux, miroirs, ennemis | Le Gardien |

Côté aztèque, le niveau 2 apporte le canal (courant d'eau inversé par une vanne) et le niveau 4 le levier à plume. Les blocs de forme (dalles, piliers, losanges, auvents) varient la géométrie des salles dans toutes les ères.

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
│   ├── patterns.ts    motifs d’adresse : couloirs de tir (lane, mirrorLane), au fond mortel au besoin
│   └── aztec/         level1.ts, level5-boss.ts
├── game/            règles
│   ├── scoring.ts     RunState : score, combo, multiplicateur, boulets disponibles et libérés, snapshot de checkpoint
│   ├── puzzles.ts     énigmes « all », « timed » et « sequence » (avec réarmement pour les boss)
│   ├── entities.ts    bumpers, cibles, totems, porteurs, brouilleurs, cages, parois (dont les parois mortelles), portes, portail, boss
│   ├── level-runtime.ts  empile les sous-zones et instancie colliders et entités en coordonnées monde
│   ├── session.ts     boucle à pas fixe (120 Hz), hitstop, sections, checkpoints, vidange, canon de relance, temps à battre, fin de niveau
│   └── progress.ts    records persistants, chevaliers, déblocages (stockage injectable)
├── render/          Canvas 2D
│   ├── camera.ts      caméra par sous-zone, glissement vertical, tremblement
│   ├── renderer.ts    décor procédural mis en cache par salle, entités, flippers, traînée
│   ├── launchers.ts   lanceurs par ère (lance-pierre, lotus, arbalète, canon à vapeur, laser)
│   ├── boulet.ts      le boulet expressif (fourrure, yeux, humeur, casque, matières exclusives) et ses icônes
│   ├── backdrops.ts   tableaux de fond, un par ambiance (jungle et temples, cénote, volcan, désert, tombeau, Nil, remparts, forge, lice, cachot, antre, gare, tuyauteries, usine, dirigeable, chaufferie, orbite, serre, quantique, ville néon, cœur)
│   ├── modern.ts      Cité Vapeur et Néo-Orbite : machines, boss, habillages et décor des deux dernières ères
│   ├── particles.ts   particules (étincelles, éclats, feuilles, confettis d’or, vapeur, néon)
│   ├── fire.ts        cœur de vie, flammes du combo en feu (pourtour de l'écran, boulet)
│   └── hud.ts         bandeau qui laisse libre le haut-centre (encoche / Dynamic Island) : chrono coloré par médaille à gauche de l'encoche, médaillon du combo à droite ; dessous, vies et pièces à gauche, score centré entre eux et le médaillon, à mi-hauteur, coloré par palier ; boulets du niveau (silhouettes tant qu’ils sont captifs) ; bannières, SECOUSSE / TIRER et flèches de visée
├── ui/              écrans DOM : accueil, enfilade de salles en boucle (panorama.ts : Repaire + une salle par ère à faire glisser, portes qui montrent la salle voisine, portails animés ; rooms3d.ts : salles en 3D WebGL, faces peintes par Gemini (assets/menu3d, tools/art/menu3d.py) ; panorama-art.ts : salles peintes à plat (assets/menu, tools/art/menu.py) et dessin SVG, en secours), liste des niveaux d'une ère, fiche (étoiles, compagnon, boosts), pause, plus de boulets, célébration ; eras.ts : identité visuelle de chaque ère
├── audio/synth.ts   effets sonores synthétisés (Web Audio)
├── input/input.ts   tactile multi-pointeurs et clavier
└── main.ts          machine à états de l’application et boucle d’animation
```

### Le niveau vertical
Une sous-zone mesure 400 × 700 unités et possède sa paire de flippers. Les sous-zones sont **empilées** : le plafond de l’une est le plancher de la suivante.
- Une **ouverture latérale au plafond** débouche dans le **couloir d’entrée** de la sous-zone du dessus. Un courant ascendant y aide le boulet quand le passage est ouvert.
- Dans une même section, le boulet qui passe entre les flippers d’une sous-zone haute **retombe dans la sous-zone du dessous** par un trou central à sens unique. Il peut aussi redescendre par le couloir.
- Entre deux sections, l’ouverture est fermée par une **porte** tant que l’énigme n’est pas résolue. Une fois ouverte, la porte devient à sens unique et renvoie le boulet vers le haut s’il retombe dessus (*kickback*).
- Le passage vers la section suivante se fait **sur le côté** ou **au centre** (`exit: { side: 'center' }`, seulement au sommet d’une section). La salle de base de la section suivante est **symétrique**, pentes et lance-pierres des deux côtés :
  - sur le côté, le couloir d’arrivée traverse la pente par une trappe ; dès que le boulet en sort, la trappe **se referme complètement** et complète la pente ;
  - au centre, un courant porte le boulet par l’entonnoir, entre les flippers ; une fois passé, l’entonnoir redevient la vidange.
  Dans les deux cas, la porte du plafond de dessous est scellée : on ne revient jamais dans une section terminée.
- La bille n’est **perdue** que sous les flippers de la sous-zone la plus basse de sa section.

### Ajouter un niveau
1. Créer `src/data/<monde>/levelN.ts`, qui renvoie un `LevelDef` (sections → sous-zones → éléments, en coordonnées locales 400 × 700).
2. Le brancher dans `WORLDS` (`src/data/worlds.ts`) via `load`.
3. `npm test` valide automatiquement : références d’énigmes et de cibles, empilement des couloirs, bornes des éléments, portail final, point d’apparition de chaque section.

Un boss se déclare avec l’élément `{ type: 'boss', boss: { hp, vulnerableWhen, rewardKnight, … } }` et une énigme `timed` avec `rearmAfter`. Le portail final utilise alors `requires: 'boss-defeated'`.
