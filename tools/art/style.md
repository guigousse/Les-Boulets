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
