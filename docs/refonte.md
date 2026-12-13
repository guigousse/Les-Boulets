# Refonte des niveaux (page blanche)

On garde la trame : libérer les boulets captifs à travers cinq ères, de
l'aztèque au futur ; chaque ère se termine par un boss qui libère un chevalier.
Pièces, boutique et chevaliers restent. Le reste (level design, gameplay,
visuels des tables) repart de zéro.

## Une mécanique par ère

| Ère | Mécanique apprise | Reprises ponctuelles |
|---|---|---|
| 1. Ruines Aztèques | les bases : flippers, bumpers, cibles, chrono, cages, parois fissurées, ascension | — |
| 2. Désert des Pharaons | les téléporteurs (miroirs jumeaux) | bases |
| 3. Citadelle Médiévale | les ennemis à combattre | téléporteurs |
| 4. Cité Vapeur | les tuyaux muraux et les automates souffleurs (engrenages et train, ponctuellement) | téléporteurs, ennemis |
| 5. Néo-Orbite | la gravité variable (bulles, champs de force, anneaux) | tout ce qui précède |

Une ère n'introduit qu'**une** mécanique, en trois temps : seule (niveau 1),
combinée aux bases (niveaux 2–3), maîtrisée (niveau 4), puis contre le boss.
Les mécaniques acquises reviennent par petites touches dans les ères
suivantes, jamais plus d'une par salle.

## Règles de level design

- Une salle = un objectif lisible, annoncé par une seule plaque.
- 7 objets au plus par salle (hors murs, parois, portes, portail, plaques, pièces et jarre).
- Tout ce qui compte se touche depuis un flipper, sans coup chanceux.
- Les sections restent : 3 sections par niveau, checkpoint à chacune.
- Pièces posées sur les trajectoires naturelles ; une jarre par niveau.

## L'adresse avant le hasard

Constat (décembre 2026) : un bot qui tape au hasard terminait les 25 niveaux,
chaque cible tombant en 2 à 10 s de rebonds. Les règles qui en découlent :

- **Les objectifs se visent.** Une cible au fond d'un couloir (`lane()` dans
  `src/data/patterns.ts`) ne se touche que d'un tir franc ; la cible renvoie la
  bille dans l'axe, vers les flippers. Pas de bumper devant une bouche de couloir.
- **Les couloirs sont posés sur les zones de tir.** Depuis la bille bloquée sur
  un flipper levé, le moment de la frappe choisit la direction : tôt, le centre ;
  tard, le côté opposé. La largeur du couloir règle la difficulté (64 px au
  début, plus étroit ensuite).
- **On mesure.** `SKILL=1 SKILL_LEVEL=aztec-1 npx vitest run src/game/skill.test.ts`
  donne, salle par salle, la part des tirs précis qui touchent chaque objectif
  (cible : 3 % ou plus, une fenêtre de quelques centièmes sur un flipper) et le
  temps qu'il faut au hasard (cible : 20 s ou plus au niveau 1, bien plus ensuite).
- **La bille roule sur les flippers** (plus de micro-rebonds) : un même geste
  donne le même tir, la visée s'apprend.

## Visuels

Le plateau devient une vraie table de flipper : un fond peint calme et lisible,
des guides et des inserts lumineux sous les cibles, des éléments au contour
net. Le décor d'ère vit dans les marges, pas sous la bille.
