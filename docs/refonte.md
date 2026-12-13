# Refonte des niveaux (page blanche)

On garde la trame : libérer les boulets captifs à travers cinq ères, de
l'aztèque au futur ; chaque ère se termine par un boss qui libère un chevalier.
Pièces, boutique et chevaliers restent. Le reste (level design, gameplay,
visuels des tables) repart de zéro.

## Une mécanique par ère

| Ère | Mécanique apprise | Un jouet par niveau (2, 3, 4) | Reprises ponctuelles |
|---|---|---|---|
| 1. Ruines Aztèques | les bases : flippers, bumpers, cibles, chrono, cages, parois fissurées, ascension | canal et vanne · lave · levier à plume et sa planche | — |
| 2. Désert des Pharaons | les téléporteurs (miroirs jumeaux) | momies · rayon de Râ, scarabées et yeux solaires · sablier, porte de sable, tourbillon, sables mouvants | bases |
| 3. Citadelle Médiévale | les ennemis à combattre | forge et braseros · mages · herse, bouton et geôlier | téléporteurs |
| 4. Cité Vapeur | les tuyaux muraux et le train | engrenage et rampe · automates, jet de vapeur et piston · tube pneumatique et soufflerie | téléporteurs, ennemis |
| 5. Néo-Orbite | la gravité variable (bulles, champs de force, anneaux) | champs de force · anneaux · boucliers holographiques | tout ce qui précède |

Une ère apprend sa mécanique en trois temps : seule (niveau 1), combinée aux
bases (niveaux 2–3), maîtrisée (niveau 4), puis contre le boss. Chaque niveau
suivant le premier ajoute **un** jouet nouveau, présenté seul dans une salle
(la plaque l'annonce) avant d'être mêlé au reste. Les blocs de forme (dalles,
piliers, losanges, auvents, sarcophage, créneaux) varient la géométrie des
salles dans toutes les ères, pour sortir du motif « cible au fond d'un
couloir ». Les mécaniques acquises reviennent par petites touches dans les
ères suivantes, jamais plus d'une par salle.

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
- **Des parois qui tuent.** L'élément `hazard` brûle le boulet au contact : une
  bille perdue, sans ange gardien ni bouclier. Son dessin change avec l'ère :
  lave, braises, pointes, conduite brûlante, laser. On le pose surtout au fond
  des couloirs (`lane(..., { deadlyTop })`) : un muret protège la face
  extérieure et l'entrée reste sûre, si bien que seul un tir de travers, qui
  rebondit dans le couloir, brûle. Les tirs précis ne brûlent jamais. Une paroi
  de lave sur un bord de la table, elle, tue au hasard (le boulet longe les
  murs) : à éviter.
- **Progression.** Le tout premier niveau reste de la découverte (ni couloir ni
  lave). Ensuite, chaque ère reprend la précision dès son niveau 1 (couloirs
  simples), et les parois mortelles arrivent dès son niveau 2. La largeur des
  couloirs se resserre d'ère en ère : 64, 60, 58, 56 puis 52 px. Les boss
  gardent des couloirs sans lave ou à peine (leurs cibles disparaissent d'une
  phase à l'autre, et un couloir vide piégerait).
- **Variantes.** En Égypte, les miroirs vers les niches sont au fond de
  couloirs (`mirrorLane`). Au Moyen Âge, blasons et cloches au fond de couloirs
  de pointes s'ajoutent aux ennemis. Pas de couloir de lave dans une salle à
  séquence : la cible cachée laisse un couloir vide et mortel.
- **Pièges de level design à connaître.** Le toit d'un couloir ne doit pas
  former, avec un mur ou une cible voisins, un creux plus étroit que la bille
  (26 px) : elle s'y coince. Le test anti-blocage le signale. Deux cibles de
  sections différentes ne partagent jamais un identifiant.
- **Audit.** `AUDIT=1 AUDIT_WHERE=1 AUDIT_LEVEL=egypt-2 npx vitest run
  src/game/audit.test.ts` donne, pour un joueur au hasard, les victoires, la
  section atteinte et où le boulet est perdu.

## Visuels

Le plateau devient une vraie table de flipper : un fond peint calme et lisible,
des guides et des inserts lumineux sous les cibles, des éléments au contour
net. Le décor d'ère vit dans les marges, pas sous la bille.
