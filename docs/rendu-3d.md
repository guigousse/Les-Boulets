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
| `models.ts` | boulet, bumper, flipper, cage, pièce, jarre, cibles, portail, canon, vanne, levier, aiguillage, bloc, lave, eau |
| `scenery.ts` | sol peint, murs, végétation, couleurs par ambiance (`OUT`) |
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

## Volumes

Rien ne doit se traverser. `solidsOf()` (`scenery.ts`) calcule l'emprise de tout ce qui est fixe, par priorité : lisses, lave, lance-pierres, murs d'éléments. Chacun est découpé par les précédents, et la maçonnerie par tous. Pour un nouvel objet posé contre un mur, passer son emprise dans `World3D.cut()` puis `solid()`. `volumes.test.ts` vérifie l'absence de chevauchement sur les niveaux aztèques.

## Ambiances

| Section | Éclairage |
|---|---|
| `dawn` | lever de soleil : lumière rasante à gauche, ombres mauves |
| `jungle`, `lagoon` | matinée |
| `market` | plein soleil |
| `blaze` | coucher de soleil : lumière rasante à droite, torches vives |
| `dusk` | crépuscule |
| `obsidian` | clair de lune |

D'une section à l'autre, la lumière glisse de l'une à l'autre.

## Ajouter un élément en 3D

1. Créer son modèle dans `models.ts` avec `bake([...])`.
2. Ajouter son cas dans `World3D.view()`.
3. Ajouter son `kind` à `KINDS` (ou sa variante de cible à `VARIANTS`).
4. Pour une nouvelle ambiance, ajouter ses couleurs dans `OUT` (`scenery.ts`) et son éclairage dans `BY` (`moods.ts`).

Sables mouvants et forges sont des zones du niveau, pas des entités : `supports()` les refuse tant qu'ils ne sont pas dessinés. Les courants sont dessinés (`addWater`) : un canal d'eau dont les chevrons suivent `currentDir()`.

## État

Base : branche `claude/eager-newton-cysc0v` (dbaa727).

- En 3D : Ruines Aztèques, niveaux 1 à 4.
  - niveau 2 : canal d'eau (`currents`) et vanne (`sluice`) à roue, avec la flèche du sens du courant ;
  - niveau 3 : blocs de jade (`block`, enfoncés sous le plateau quand ils s'effacent) et murailles de lave (`hazard`) ;
  - niveau 4 : levier à plume (`lever`) et aiguillage en bois (`diverter`).
- Encore en 2D : le boss Serpent de Jade et les ères 2 à 5.
- Les boulets, pièces et objets peints (`tools/art`) n'ont pas été repris : la 3D a ses propres modèles.
- Passage central entre sections : prévu dans `scenery.ts`, jamais vu à l'écran (aucun niveau aztèque ne l'utilise).
- À vérifier : la fluidité sur un vrai téléphone, jamais mesurée.

Test rapide : `npm run dev`, puis `/?dev&level=aztec-1`.
