# Direction artistique — Les Boulets

Rendu **cartoon coloré**, lisible sur un téléphone à petite taille.

- **Éléments jouables** (tout ce que le boulet touche : bumpers, cibles, leviers,
  jarres, cages, ennemis, portes) : **contour épais** brun très foncé (#2A1B14),
  régulier, arrondi ; couleurs vives en aplat, une ombre plus sombre et un
  reflet clair par grande forme ; formes simples et trapues.
- **Décor** (fonds, ornements, ce que le boulet ne touche pas) : contour **fin
  ou absent**, couleurs plus douces et moins saturées, pour que le jouable
  ressorte.
- Lumière unique venant d'en haut à gauche.
- Vue de dessus légèrement inclinée (trois-quarts), comme un plateau de flipper.
- Pas de texte, pas de lettres, pas de logos.

## Génération (Gemini « Nano Banana »)

Une génération = une **planche** : une grille de cases carrées sur fond magenta
uni (#FF00FF), une image par case. Le script découpe la planche, rend le fond
transparent, recadre et range chaque image dans `src/assets/art/<ère>/`.

Les **animations** d'un personnage sont dessinées sur la même planche, côte à
côte, pour que le modèle garde exactement le même personnage d'une image à
l'autre ; le découpage les met toutes au même cadre (pieds au même endroit),
pour qu'elles s'enchaînent sans sauter.

La première planche d'une ère fixe le style ; les suivantes l'envoient en
référence (`ref`) pour rester cohérentes.

```
GEMINI_API_KEY=… python3 tools/art/gen.py medieval            # toutes les planches
python3 tools/art/gen.py medieval --sheet enemies              # une planche
python3 tools/art/gen.py medieval --cut-only                   # re-découpe les planches déjà générées
```

## Planches : options

- `ref` : planche de style de la même ère ; `refs` : `[{"style": "medieval-props"}]`
  (planche d'une autre ère) ou `[{"design": "tools/art/raw/x.png"}]` (apparence
  d'un personnage à garder).
- `character` (ère ou planche) : description du personnage, ajoutée au prompt.
- `group` + `frames` (boulets) : une planche par personnage sur un modèle commun
  de 12 expressions.
- Case `{"id": "…", "skip": true}` : le modèle a dessiné une case en trop ;
  on l'ignore au découpage pour garder les suivantes alignées.

Les images restent fixes ; le jeu anime certaines d'entre elles (`anim` dans
`src/render/sprites.ts`) : centre des portails et miroirs qui tourbillonne,
flammes qui vacillent au-dessus du foyer, pièces qui tournent, cloche qui se
balance.

## À générer (en attente de crédits Gemini)

```
for e in aztec egypt medieval steam future; do python3 tools/art/gen.py $e --sheet cages; done
python3 tools/art/gen.py boulets --sheet skin-k-aimant --sheet skin-k-vapeur --sheet skin-k-nova \
  --sheet skin-jade --sheet skin-ice --sheet skin-copper --sheet skin-lava --sheet skin-holo \
  --sheet skin-gold --sheet skin-cosmic
```

- `cages` : bumpers simplifiés (les premiers, trop chargés, ne se lisaient pas ;
  le jeu garde le dessin en code tant que `bumper.simple` manque) et cages qui
  intègrent leur captif ou le cœur (triste, content, touchée).
- Boulets : apparences à refaire avec la consigne « tenue sur les 12 images » ;
  certaines images « furieux » des chevaliers et captifs perdent aussi leur casque.

## Salles du menu

Le panorama de l'aventure (Repaire + une salle par ère) peut afficher des
salles peintes par Gemini à la place des salles dessinées en SVG :

```
python3 tools/art/menu.py                 # génère les 6 salles (Nano Banana Pro)
python3 tools/art/menu.py egypt --note "…"  # régénère une salle avec une précision
python3 tools/art/menu.py --cut-only      # re-découpe des images posées à la main
```

Cadrage commun (portail centré, portes latérales vers la salle voisine, sol
dégagé au centre pour le boulet) ; l'ouverture du portail est peinte en vert
#00FF00, rendue transparente, et le jeu fait tourner le tourbillon derrière.
Prompts pour une génération à la main : `tools/art/menu-prompts.md`.

### Salles en 3D

Le menu affiche d'abord les salles en 3D (`src/ui/rooms3d.ts`, three.js) :
une même boîte pour toutes les salles (fond, murs, sol, plafond), avec un mur
commun percé d'une porte entre deux salles voisines. Gemini peint chaque face
à plat, à partir d'un gabarit coloré (portail vert, portes magenta, points
jaunes pour les torches) :

```
python3 tools/art/menu3d.py                       # les 6 salles, toutes les faces
python3 tools/art/menu3d.py egypt --faces back    # une face d'une salle
python3 tools/art/menu3d.py --cut-only            # re-découpe les images brutes
```

Les faces vont dans `src/assets/menu3d/` (plus une carte de relief `-n`
tirée de la luminance), la géométrie dans `box.json`. Le cadrage du portail
est vérifié : la face est repeinte si le portail peint s'écarte du gabarit.
Page d'essai : `npx vite`, puis `/tools/art/menu3d-test.html`. Sans WebGL,
le menu revient aux salles peintes à plat.
