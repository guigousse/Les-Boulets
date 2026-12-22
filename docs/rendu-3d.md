# Rendu 3D cartoon

Prototype Three.js qui remplace seulement l'affichage. Physique, niveaux, règles, HUD et menus sont inchangés.

## Principe

- `World3D` (`src/render3d/world3d.ts`) suit le même contrat que `WorldRenderer` : `camera.resize`, `particles.emit`, `setTheme`, `invalidate`, `reset`, `update`, `draw`. Il lit l'état de jeu et ne le modifie jamais.
- Le plateau 2D est posé à plat : x → x, y → z, hauteur → y.
- Deux canvas superposés : `#gl` (scène 3D) sous `#game` (HUD et textes, fond transparent en 3D).
- `main.ts` choisit le rendu : `World3D.supports(runtime)` renvoie faux si un élément du niveau n'a pas de modèle, et le niveau reste alors en 2D. Le bouton `#view` bascule à la main (clé `boulets-vue`).

## Fichiers

| Fichier | Rôle |
|---|---|
| `kit.ts` | matériau toon, contours à l'encre, fusion des formes (`bake`), formes de base |
| `kits.ts` | objets communs taillés pour chaque ère : bumpers (deux par ère), flippers, cages, trésors, canon, torches, médaillons, colliers des lisses |
| `effects.ts` | effets en shaders : vapeur et feu (`Smoke`), vent (`Wind`), gravité (`gravityWell`), barrière (`barrier`), tourbillon (`swirl`), éclats (`Bits`) |
| `works.ts` | machinerie de l'ère vapeur : engrenages en marche, tuyaux, soupapes, puits vitré au centre du sol |
| `models.ts` | boulet, pièce, cibles, portail, vanne, levier, aiguillage, bloc, lave, eau |
| `scenery.ts` | sol peint, murs, maçonnerie |
| `style.ts` | couleurs des objets par ère (`styleOf`) : lisses, flippers, cages, portails, flammes, sol |
| `props.ts` | décor autour du plateau : couleurs par ambiance (`OUT`), végétation, monuments, emblème du sol |
| `creatures.ts` | ennemis : gardes, chevalier, arbalétrier, mage, geôlier, automate, et la clé |
| `bosses.ts` | les cinq boss et leurs expressions (`BossLook`) |
| `gadgets.ts` | vue de chaque objet, cible, ennemi et boss des ères (`gadget`), sables et forges (`makeZone`) |
| `volumes.ts` | emprises au sol fusionnées et découpées (clipper-lib), puis mises en relief avec leur contour |
| `moods.ts` | ambiances lumineuses et lumières (soleil, ciel, contre-jour, torches) |
| `title.ts` | consigne de la salle en lettres 3D, affichée une fois à l'arrivée |
| `glyphs.json` | contours de la police, produits par `tools/font/glyphs.py` |
| `world3d.ts` | scène, caméra, lumières, entités, particules, traînée |

## Réglages

- Caméra : `TILT` et `FOV` dans `world3d.ts`. `FACE_TILT` dans `models.ts` doit rester égal à `-TILT`.
- Ombres : `mapSize` (1536) dans `moods.ts`, à baisser si un téléphone saccade.
- Heure du jour : table `BY` dans `moods.ts` (une ambiance de section → un éclairage).
- Tons des aplats : `ramp` dans `kit.ts`.

## Fluidité

- Budget : 150 à 275 000 triangles par image. En mode `?dev`, `__gl.info.render` donne la mesure.
- Tous les objets du niveau sont fabriqués au lancement (`build` puis `warm`), pas à l'entrée d'une salle.
- Pas de lampe ponctuelle : torches et cibles allumées éclairent par des nappes de lumière (`halo` dans `kit.ts`).
- `adapt()` baisse la finesse d'affichage si la cadence passe sous 54 images par seconde.

## Effets

Le mouvement se calcule dans les shaders : un effet reçoit l'heure et sa force (`set(k, time, …)`), rien d'autre. `Smoke` et `Wind` soufflent le long de +x ; tourner `root` pour les orienter. Une nouvelle sorte d'éclat s'ajoute dans la table `FX` (couleurs, formes, gravité, taille).

## Volumes

Rien ne doit se traverser. `solidsOf()` (`scenery.ts`) calcule l'emprise de tout ce qui est fixe, par priorité : lisses, lave, lance-pierres, murs d'éléments. Chacun est découpé par les précédents, et la maçonnerie par tous. Pour un nouvel objet posé contre un mur, passer son emprise dans `World3D.cut()` puis `solid()`. `volumes.test.ts` vérifie l'absence de chevauchement sur tous les niveaux de la campagne.

## Ambiances

| Section | Éclairage |
|---|---|
| `dawn` | lever de soleil : lumière rasante à gauche, ombres mauves |
| `jungle`, `lagoon` | matinée |
| `market` | plein soleil |
| `blaze` | coucher de soleil : lumière rasante à droite, torches vives |
| `dusk` | crépuscule |
| `obsidian` | clair de lune |

Les ambiances des autres ères ont leur éclairage dans la même table (tombeau, braises, nuit froide, gaz, néon, alerte…). Les lieux aux tons brûlants ont un sol plus neutre (`WASH` dans `style.ts`) pour que les objets s'en détachent.

D'une section à l'autre, la lumière glisse de l'une à l'autre.

## Ajouter un élément en 3D

1. Créer son modèle avec `bake([...])` (`creatures.ts` pour un ennemi).
2. Ajouter son cas dans `gadget()` (`gadgets.ts`), qui rend la fonction d'animation.
3. Ajouter son `kind` à `KINDS` (ou sa variante de cible à `VARIANTS`).
4. Pour une nouvelle ambiance, ajouter ses couleurs dans `OUT` (`props.ts`), son ère dans `style.ts` et son éclairage dans `BY` (`moods.ts`).

`volumes.test.ts` échoue si un niveau de la campagne contient un objet sans modèle.

## État

- En 3D : toute la campagne, cinq ères et cinq boss.
- Encore en 2D : les niveaux faits à l'éditeur avec un totem, un porte-bouclier, un déclencheur de bouclier ou un brouilleur, absents de la campagne.
- Les boulets, pièces et objets peints (`tools/art`) n'ont pas été repris : la 3D a ses propres modèles.

Test rapide : `npm run dev`, puis `/?dev&level=aztec-1`.
