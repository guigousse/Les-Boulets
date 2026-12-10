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

## Contenu du prototype

**Monde 1 — Ruines Aztèques, Niveau 1 « Le Temple des Lierres »** : un tutoriel où chaque section ajoute **une seule** mécanique, annoncée par une plaque gravée dans le décor. 4 sections, 3 checkpoints, 4 boulets.

| Section | Mécanique introduite | Sortie |
|---|---|---|
| 1. Le Parvis des Lierres | flippers et bumpers seuls ; **boulet n°1** dans une cage | passage ouvert → **Checkpoint 1** |
| 2. La Cour des Soleils | les **cibles** : allumer 3 Glyphes-Soleils ouvre la porte ; Totems-Compteurs ; **boulet n°2** | → **Checkpoint 2** |
| 3. L’Ascension des Terrasses | l’**ascension** : 2 sous-zones empilées, paroi fissurée qui cache le **boulet n°3** | → **Checkpoint 3** |
| 4. L’Escalier du Grand Soleil | le **chrono** : 3 Flammes en 15 s ouvrent le portail ; **boulet n°4** | **célébration** |

**Niveau 2 « Les Jardins Suspendus »** introduit une nouvelle mécanique : **les courants d’eau et les vannes**. Un courant porte le boulet dans sa direction (il flotte et ralentit) ; le défilement de l’eau suffit à montrer son sens. Frapper une **vanne** inverse ou coupe le courant qu’elle commande.

| Section | Progression |
|---|---|
| 1. Le Bassin d’Entrée | une fontaine verticale porte le boulet vers 2 glyphes |
| 2. Les Canaux | une vanne inverse le canal : à gauche vers la cage, à droite vers la cible qui ouvre la sortie |
| 3. La Grande Cascade | 3 sous-zones : contourner une cascade, la couper avec une vanne, puis profiter d’un geyser |
| 4. Le Jardin Suspendu | un circuit d’eau en boucle et 4 Lotus en 14 s |

**Niveau 3 « La Cascade d’Obsidienne »** introduit **les miroirs d’obsidienne**. Le boulet qui plonge dans un miroir ressort au centre de son jumeau **avec exactement la vitesse qu’il avait en entrant** (direction et force) : on vise et on dose sa frappe. Le jumeau ne se réarme qu’une fois le boulet sorti de son disque, et si le boulet enchaîne trop de passages en 2 s, les miroirs « se troublent » 1,5 s : aucune boucle sans fin possible.

| Section | Progression |
|---|---|
| 1. Le Seuil Noir | une paire de miroirs : entrer dans une niche close (cristal et boulet), puis en ressortir |
| 2. Les Miroirs Jumeaux | deux paires : l’une pour entrer dans la niche, l’autre pour en sortir |
| 3. La Chute d’Obsidienne | ascension en 2 salles ; un miroir fait monter directement dans la salle du dessus |
| 4. Le Sanctuaire Noir | 3 cristaux en 16 s, dont un au fond d’une niche |

**Niveau 4 « Le Marché des Plumes »** introduit **les aiguillages et les leviers à plume**. Frapper un levier fait pivoter les planches qui portent son nom. Les planches sont à sens unique : elles arrêtent le boulet qui monte mais le laissent retomber, donc un étal fermé ne peut jamais l’enfermer.

| Section | Progression |
|---|---|
| 1. L’Étal des Plumes | le levier ouvre l’étal où attend le boulet |
| 2. Les Allées | un levier, deux portes : ouvrir l’étal de la sortie referme celui du boulet |
| 3. La Montée des Toiles | ascension : chaque passage vers le haut est barré par une planche à relever |
| 4. Le Grand Étal | 3 plumes en 20 s, dont une dans un étal à ouvrir |

**Niveau 5 « Le Serpent de Jade »** (boss) : touchez les deux cristaux pour ouvrir sa garde, puis frappez-le. Vaincu, il libère le **Chevalier Brise-Roc**, débloqué pour de bon. Le boss ne s’ouvre qu’une fois **les quatre niveaux du monde terminés**.

**Monde 2 — Désert des Pharaons** (débloqué par le Serpent de Jade vaincu et 9 boulets aztèques secourus). Même principe : chaque niveau introduit **une** mécanique, 4 sections, 3 checkpoints, 4 boulets ; 17 boulets dans l'ère.

| Niveau | Mécanique introduite | Progression |
|---|---|---|
| 1. La Porte des Dunes | **sables mouvants** : le boulet s'y enlise (gravité réduite, forte traînée) ; il faut frapper fort pour traverser ou les contourner | Les Dunes → Le Puits de Sable → La Montée des Dunes (2 salles) → La Grande Porte (3 yeux en 16 s) |
| 2. Les Greniers du Nil | **tourbillons de sable** : ils avalent et retiennent le boulet ; une flèche tourne autour du tourbillon et le bouton SECOUSSE devient **ÉJECTER** : le boulet part dans la direction de la flèche au moment de l'appui (elle part du bec doré) | L'Aire de Battage → Les Greniers (un tourbillon pour entrer dans le grenier) → Les Silos (2 salles) → La Crue (3 lotus en 18 s) |
| 3. La Chambre des Scarabées | **rayon de Râ et scarabées-miroirs** : un soleil gravé lance un rayon ; frapper un scarabée le fait pivoter, son dos d'or renvoie le rayon ; un glyphe touché s'allume | Le Premier Rayon → Les Deux Scarabées → Le Puits de Lumière (2 salles) → Le Sanctuaire de Râ (rayon + 2 yeux en 20 s) |
| 4. L'Obélisque Brisé | **sabliers et portes de sable** : frapper un sablier le retourne ; ses portes s'enfoncent tant que le sable coule (elles ne se referment jamais sur le boulet) | La Chambre du Sablier → La Salle des Portes → Le Fût de l'Obélisque (2 salles) → L'Obélisque (3 yeux en 22 s) |
| 5. Le Sphinx Mécanique (boss) | allumer les deux ânkhs ouvre son poitrail d'engrenages 7 s ; un tourbillon central renvoie le boulet vers lui | vaincu, il libère le **Chevalier Tonnerre** (onde de choc) |

Décor du désert : dalles de grès gravées de hiéroglyphes, disque solaire ailé et œil d'Horus, frise de lotus, cartouches, dunes, pyramides et palmiers en parallaxe ; bumpers-masques de lapis, flippers de lapis-lazuli, vases canopes à tête de chacal, cages cloutées d'or. Ambiances : désert, tombeau, Nil, couchant. Les 17 boulets égyptiens ont un nom et une histoire (Neferbou, Ramboulès, Khepri, Bastet, Hatchepsout…).

**Monde 3 — Citadelle Médiévale** (débloqué par le Sphinx vaincu et 9 boulets égyptiens secourus). Une ère de combat : on y affronte des **ennemis à points de vie**. Chaque coup leur retire **autant de PV que le multiplicateur de combo** (×1 → 1 PV, ×4 → 4 PV…), **doublé si le boulet est en feu** ; la jauge et les dégâts s'affichent au-dessus d'eux. Un boulet en feu les **enflamme** aussi : ils perdent encore 1 PV par seconde pendant 3 s. Le boulet prend feu dans une **forge**, au contact d'un **brasero allumé**, dans le souffle du dragon… et dès que le **combo atteint ×5** (le combo en feu compte comme du vrai feu). Un ennemi renversé compte pour l'énigme. 4 sections, 3 checkpoints, 4 boulets par niveau ; 17 boulets dans l'ère.

| Niveau | Mécanique introduite | Progression |
|---|---|---|
| 1. Les Remparts | **soldats** : ils patrouillent et renvoient le boulet ; monter le combo sur les bumpers avant d'attaquer, c'est frapper plus fort | Le Chemin de Ronde → La Barbacane (un soldat ; un **bouton** lève la **herse** du mur droit et libère le **geôlier**, qui arpente la salle en long et en large avec la **clé** au cou : renversé, il la lâche, et il faut la ramasser pour ouvrir la porte)  → La Tour de Guet (2 salles, une flaque de **boue**) → La Cour d'Honneur (2 soldats et un capitaine à 16 PV) |
| 2. La Forge | **le feu** : la forge enflamme le boulet 6 s ; seul un boulet en feu allume les **braseros**, et un brasero allumé rallume le boulet (on enchaîne les feux) | Le Foyer → Les Soufflets (2 braseros, un forgeron à brûler et deux **portails magiques** reliés)  → La Cheminée (2 salles) → La Grande Forge (3 braseros en 24 s) |
| 3. La Lice | **chevaliers à l'épée** : quand le boulet passe à portée, ils lèvent l'épée (zone rouge et « ! » pendant un tiers de seconde) puis frappent : le boulet part **n'importe où**, très vite | Le Champ Clos → Les Écuries (chevalier, écuyer, forge et **boue**) → La Tribune (2 salles) → Le Grand Tournoi (un chevalier, un brasero, et le **champion** à 16 PV derrière une herse, clé du tournoi au cou) |
| 4. Le Donjon | **arbalétriers** : postés en hauteur, ils visent le boulet (ligne de mire rouge) puis tirent un carreau qui le dévie violemment ; plus fragiles (4 PV) | Le Chemin de Garde (une **tornade magique** qui relance le boulet vers les créneaux) → Les Meurtrières (arbalétrier, chevalier noir, et un geôlier à libérer d'un coup de bouton : sa clé ouvre la porte) → La Tour Noire (2 salles) → La Salle du Trône (le seigneur à 20 PV et deux arbalétriers) |
| 5. Le Dragon d'Airain (boss) | ses écailles de bronze **ne craignent que le feu** ; il souffle régulièrement un cône de flammes vers le bas, qui enflamme le boulet ; deux braseros à allumer sur les côtés et une tornade magique au centre ; 70 PV qui fondent avec le combo | vaincu, il libère le **Chevalier Aimant** |

**Les mécaniques reviennent** d'une ère à l'autre, habillées à la mode du lieu : les sables mouvants deviennent de la **boue**, le tourbillon une **tornade magique** violette, les miroirs d'obsidienne des **portails** cerclés de runes.

Décor du château : pierre de taille, blasons à chevron et rosaces de vitrail, frise de créneaux, bannières à fleur de lys et torches, tours et remparts en parallaxe ; bumpers-rondaches, braseros, cages de fer. Ambiances : remparts, forge, lice, donjon, antre du dragon. Les 17 boulets médiévaux ont un nom et une histoire (Perceboule, Dame Ysolde, Maître Enclume, Frère Héraut, Prince Cachot…).

**Monde 4 — Cité Vapeur** (débloqué par le Dragon vaincu et 9 boulets médiévaux secourus). Une ère de machines : tout souffle, aspire, frappe et tourne **en cycle**, et chaque machine **prévient** avant d'agir (elle fume, siffle ou rougeoie). Les cibles sont des **manomètres** dont l'aiguille file en zone rouge. 4 sections, 3 checkpoints, 4 boulets par niveau ; 17 boulets dans l'ère.

| Niveau | Mécanique introduite | Progression |
|---|---|---|
| 1. La Gare Fumante | **jets de vapeur** : une grille au sol fume, siffle 0,6 s, puis souffle un panache qui porte le boulet vers le haut (ou de côté) | Le Quai n° 1 → La Salle des Pas Perdus → Le Château d'Eau (2 salles) → Le Hall des Locomotives |
| 2. Les Tuyauteries | **tubes pneumatiques** : une bouche de cuivre aspire le boulet, qui file dans le tube et ressort par la bouche jumelle, dans l'axe de son bec ; chaque tube a sa sortie (niches hautes, salle du dessus) | La Salle des Tubes → Le Collecteur → La Colonne Montante (2 salles, un tube qui traverse le plafond) → La Station de Pompage |
| 3. L'Usine à Ressorts | **pistons** : ils jaillissent des murs à intervalles réguliers ; un boulet cueilli par la tête qui sort part très vite dans l'axe du piston ; flaques d'**huile** (les sables mouvants) | L'Atelier → La Chaîne de Montage → Les Ressorts (2 salles) → La Presse Géante |
| 4. Le Dirigeable | **souffleries orientables** : l'hélice souffle un courant d'air devant elle, et chaque coup la fait pivoter vers l'orientation suivante (pointillés) ; courants d'air (les courants d'eau) | Le Pont Supérieur → La Nacelle → Les Haubans (2 salles) → La Salle des Machines |
| 5. Le Colosse à Vapeur (boss) | ses deux manomètres, frappés en 8 s, font monter la pression et ouvrent la **porte de sa chaudière** ; il crache régulièrement un jet de vapeur vers le bas qui plaque le boulet ; jets latéraux et tornade centrale ; 7 PV | vaincu, il libère le **Chevalier Vapeur** |

Décor : dalles rivetées, grandes horloges et engrenages, conduites de laiton et manomètres aux murs, toits et cheminées fumantes en parallaxe ; bumpers-roues dentées, chaudières-compteurs, flippers de cuivre. Ambiances : gare, tuyauteries, usine, dirigeable, chaufferie. Les 17 boulets ont un nom et une histoire (Chef de Gare Boulon, Madame Siphon, Graisseur Gaston, Capitaine Nuage…).

**Monde 5 — Néo-Orbite** (débloqué par le Colosse vaincu et 9 boulets de la Cité Vapeur secourus). L'ère finale, en apesanteur et en néons ; les cibles sont des **nœuds** hexagonaux. 17 boulets dans l'ère.

| Niveau | Mécanique introduite | Progression |
|---|---|---|
| 1. Le Quai Orbital | **bulles d'apesanteur** : allumées, le boulet y flotte lentement vers le haut ; elles clignotent avant de s'éteindre | Le Sas → Les Pontons → La Rampe (2 salles) → La Passerelle d'Embarquement |
| 2. Les Serres Lunaires | **champs de force** : barrières d'énergie entre deux bornes, solides par intermittence (les bornes jaunissent avant) ; une barrière ne se rallume jamais sur le boulet | La Serre d'Entrée → Le Dôme → Les Allées (2 salles) → Le Jardin de Cristal |
| 3. Le Cœur Quantique | **séquences** : les nœuds numérotés s'allument **dans l'ordre** (le prochain brille en cyan) ; une erreur éteint toute la séquence (« MAUVAIS ORDRE ! ») ; **téléporteurs** (les miroirs) | La Salle de Calcul → Les Intrications → Le Spin (2 salles) → Le Noyau |
| 4. La Ville Néon | **anneaux d'accélération** : le boulet qui les traverse file dans leur direction ; **drones** (les soldats) et **tourelles à plasma** (les arbalétriers) | Le Boulevard → Le Carrefour → La Voie Express (2 salles) → La Tour de Contrôle |
| 5. L'Intelligence Geôlière (boss final) | trois nœuds allumés dans l'ordre coupent son **bouclier** hexagonal 8 s ; son laser balaie l'arène en demi-cercle et repousse le boulet ; anneaux d'accélération ; 7 PV | vaincue, elle libère le **Chevalier Nova** |

Décor : dalles parcourues de circuits, planètes à anneaux et rosaces de circuits, bandeaux de néon, écrans et hublots, gratte-ciel et étoiles en parallaxe, lampes à plasma ; bumpers de chrome à cœur de plasma, pylônes holographiques, flippers d'acier. Ambiances : orbite, serre, quantique, néon, cœur. Les 17 boulets ont un nom et une histoire (Orbi, Docteur Chlorophylle, Professeur Qubit, Madame Hologramme…).

**Boulets uniques** : chaque boulet captif a son nom, sa silhouette (ronde, haute, large, petite), son pelage, son regard et une tenue du thème de son monde : coiffe de plumes, capuche de jaguar, couronne solaire ou poncho pour les Aztèques, et plus tard némès, capuche de ménestrel, haut-de-forme ou visière. Le catalogue vit dans `src/data/boulets.ts`. Les niveaux à venir reçoivent une apparence générée, propre à leur monde. Ceux qui n'ont pas encore été libérés apparaissent **en silhouette** dans le menu, la fiche du niveau, le HUD et l'écran de fin.

**Pièces et jarres** : chaque niveau contient entre 25 et 40 pièces (35 par niveau, 28 pour un boss), en rangées de 5 placées sur des trajectoires réellement parcourues par le boulet (relevées en simulation, `src/data/coin-layout.ts`) : une rangée par salle sur le chemin le plus fréquent, plus une rangée sur un chemin plus rare. Une **jarre** (vase en Égypte, panier chez les Aztèques) par niveau se brise au premier coup et libère 5 pièces (8 chez un boss).
- Les pièces réapparaissent à chaque partie ; dans une même partie, une pièce prise ne revient pas après une reprise au checkpoint.
- Tout ce qui est ramassé est **acquis**, même en cas d'échec (versé au porte-monnaie à la pause, en quittant, à la fin).
- On ne compte pas le taux de pièces ramassées : seul le nombre compte (affiché en jeu et en fin de niveau).
- Porte-monnaie et stocks de boosts en compteurs croissants (gagnées / dépensées, achetés / utilisés) : la fusion entre appareils garde le maximum de chacun.

**Boutique** (tuile du menu principal ou porte-monnaie). Les boosts se **choisissent dans la fiche du niveau** (« Boosts à emporter », parmi ceux en stock ; le choix est retenu). Il n'y a plus de boutons de boosts en haut à droite.

| Boost | Prix | Effet |
|---|---|---|
| Bouclier du Soleil | 100 | une barrière de lumière ferme le trou et **sauve le boulet une fois**, sans limite de temps ; retiré du stock quand il sert |
| Aimant à pièces | 40 | actif **toute la partie** : les pièces proches filent vers le boulet ; retiré du stock au départ |
| Coup de canon | 70 | un bouton **CANON** en bas à droite, à utiliser quand on veut : le canon surgit en bas au centre de la salle (ou de la salle de base si la place est prise) avec le boulet, on le vise avec les flèches, **TIRER** l'envoie ; retiré du stock quand il tire |
| Boulet de renfort | 60 | proposé seulement sur l'écran « Plus de boulets » : continuer sur place (acheté sur le moment si le stock est vide et le porte-monnaie suffit) |

Le Sablier du temps et la Reprise gratuite ont été retirés : le stock restant est remboursé en pièces au lancement.

**Étoiles, primes et talents** (`src/data/rewards.ts`) : chaque niveau porte **5 étoiles** — le terminer, libérer **tous** ses boulets (cumulés entre les parties), atteindre un **score** à trois paliers — **or** = le score à battre (`scoreGoal` dans `worlds.ts`, calibré par simulation), **argent** 75 %, **bronze** 50 % ; en partie, le score s'affiche en blanc, puis bronze, argent et or, le terminer **sans perdre de vie** (aucune bille perdue), le terminer **dans le temps**, avec trois paliers : **or** (le temps « par » du niveau, ou `timeGoal`), **argent** (+25 %) et **bronze** (+50 %), arrondis à 5 s. L'étoile est gagnée dès le bronze et prend la couleur de la meilleure médaille. Pour le score comme pour le temps, la fiche du niveau ne montre qu'un objectif à la fois : le bronze, puis l'argent une fois le bronze obtenu, puis l'or. Tout se joue en partie normale : il n'y a plus de mode Chrono, et un ancien succès Chrono vaut l'or. Le jeu complet en comptera 125 (5 ères × 5 niveaux × 5). Chaque exploit est payé **une fois** en pièces : niveau +20, tous les boulets +25, score et temps : bronze +10 / argent +15 / or +30 chacun, sans perdre de vie +40 (chaque palier payé une fois), chaque boulet libéré pour la première fois +10, toute une ère libérée +100 (les exploits d'avant les primes sont payés au lancement). Les étoiles ouvrent des **talents permanents**, étalés sur les 125 étoiles :

| Étoiles | Talent | Effet |
|---|---|---|
| 5 | Trésor de fin | +15 pièces à chaque niveau terminé |
| 12 | Boulet de rab | une bille de plus au départ (classique) |
| 20 | Secousse vive | secousse rechargée 30 % plus vite |
| 30 | Flair doré | les pièces proches viennent seules |
| 40 | Combo tenace | le combo tient 1 s de plus |
| 52 | Ange gardien | la première chute de chaque niveau est rattrapée |
| 64 | Jarres pleines | les jarres rapportent deux fois plus de pièces |
| 78 | Ristourne | boutique −20 % |
| 92 | Second souffle | reprise au checkpoint sans perte de score |
| 108 | Départ en fanfare | 10 s de bouclier au départ de chaque niveau |
| 125 | Boulet étoilé | l'apparence ultime |

**Apparences** : chaque boulet libéré devient une apparence pour la bille (Vestiaire) ; une ère entièrement libérée offre une apparence dorée (Boulet de jade, Boulet d'or) et toutes les étoiles le Boulet étoilé. **Célébration de fin de niveau**, sur une seule page qui se déroule d'elle-même, en 4 temps : 1. le **score** (décompte, Perfect, étoiles du niveau — celles gagnées ou montées de palier brillent) ; 2. les **boulets délivrés** (seuls les nouveaux flottent, chevaliers libérés) ; 3. les **pièces récoltées** : ramassées puis chaque prime, une à une, avec le total qui s'incrémente, puis une pluie de pièces vers la bourse en haut à droite, qui grimpe avec un son de jackpot ; 4. les talents débloqués, puis **Niveau suivant**, **Recommencer** et le menu principal (maison).

**Menu** :
- **Menu principal** : le boulet du joueur (avec son apparence), ses étoiles, ses boulets libérés et ses chevaliers ; un grand bouton **JOUER** (qui rappelle le prochain niveau) ; trois tuiles : **Boutique**, **Vestiaire** (apparence du boulet et chevalier compagnon, en onglets) et **Talents** ; porte-monnaie, aide « ? » et son en haut.
- **Fiche d'un niveau** : ses boulets, ses 5 étoiles (objectif et prime de chacune), le compagnon (ouvre le Vestiaire), les boosts à emporter (cochés ici ; un boost sans stock ouvre la Boutique) et JOUER.
- **Les ères** : une carte illustrée par ère (scène peinte en SVG : temple et soleil aztèques, pyramides, citadelle, cité vapeur, ville néon). Une ère verrouillée est en gris et affiche ses conditions d'ouverture, cochées au fur et à mesure.
- **Le menu d'une ère** : bandeau illustré, jauge des boulets secourus avec le seuil de l'ère suivante, état du boss, puis la liste des niveaux. Il se place de lui-même sur le prochain niveau à jouer ; après une partie, on y revient directement.

Toute l'interface (fonds, boutons, fiches, pause, célébration) prend la palette et la frise de l'ère en cours (`src/ui/eras.ts`, variables CSS).

**Déblocage** : la première ère est ouverte. Chaque ère suivante exige, dans l'ère précédente, **le boss vaincu** et **au moins la moitié de ses boulets secourus** (9 sur 17 pour les Ruines Aztèques). Dans une ère, chaque niveau ouvre le suivant ; le boss exige tous les niveaux de son ère.

**Identité visuelle** : dalles sculptées, pierres du soleil et méandres aztèques peints dans chaque salle, lianes, torches, jungle en parallaxe, une ambiance colorée par section (aube, jungle, crépuscule, brasier, lagune), têtes de Tlaloc en bumpers, flippers de jade, police *Lilita One*.

### Règles
- **Combo** : chaque coup qui rapporte ajoute au combo et relance un timer de 3 s. Le multiplicateur monte d’un cran tous les 8 coups (×10 au maximum) ; le médaillon solaire en haut à droite le montre, son anneau se vide avec le timer, et il s'embrase à ×5 (orange) puis ×10 (bleu).
- **Combo en feu** : à **×5**, des flammes orange lèchent le pourtour de l'écran et le boulet s'enflamme : **dégâts ×2** (cages, parois, boucliers ; le boss perd 2 points). À **×10**, les flammes deviennent **bleues** : **dégâts ×5**.
- **Totem-Compteur** : fragile ; il rapporte +2 au combo et +2 s au timer.
- **Porteur de Bouclier** : il faut toucher son déclencheur (losange) pour baisser le bouclier pendant 5 s.
- **Brouilleur** : chargé (rouge), il fait perdre un cran de multiplicateur au contact ; déchargé (bleu), il se brise.
- **Vies** (cœur × nombre dans le bandeau) : 3 au départ, +1 pour chaque boulet libéré. Une **cage dont le boulet a déjà été sauvé** dans une partie précédente ne le montre plus : elle renferme une **vie bonus** (cœur au « + » vert). Une bille perdue coûte une vie ; un **canon** surgit alors en bas au centre de la salle, entre les flippers. On l'oriente avec les **flèches** de part et d'autre du bouton **TIRER** (un appui bref tourne lentement pour viser finement, maintenir accélère ; 63° au plus de chaque côté de la verticale) ; la trajectoire prévue s'affiche en pointillés avec une cible au premier obstacle. Les flippers ne bougent pas pendant la visée. Quand il n’en reste plus, on peut reprendre au dernier checkpoint (−15 % de score, combo perdu, 3 boulets) ou recommencer le niveau.
- **Chrono** : un seul mode de jeu. Le HUD affiche le temps écoulé, en **or**, puis **argent**, puis **bronze** tant que la médaille correspondante tient, puis en blanc ; la partie ne s'arrête jamais au temps.
- **Anti-blocage** : le boulet ne doit jamais rester coincé au point que seule la secousse le sauve.
  - À la sortie du couloir d'entrée, il est dévié vers l'intérieur de la salle : un obstacle plat au-dessus (planche, porte de sable, mur) ne le renvoie plus dans le couloir, qui le relançait en boucle. Si la sortie du plafond est juste au-dessus et ouverte, il file tout droit, sauf s'il est déjà retombé (passage barré).
  - Un boulet qui fait le yo-yo ou tourne dans un mouchoir de poche pendant 4 s, loin des flippers, reçoit une pichenette « HOP ! » vers le centre.
  - Le bout aval d'un courant horizontal lâche le boulet au lieu de le plaquer contre le mur ; un miroir désarmé contre lequel le boulet s'immobilise se réarme.
  - Test `src/game/softlock.test.ts` : dans chaque salle de chaque niveau, le boulet lâché à des dizaines d'endroits finit toujours par redescendre, et le couloir d'entrée ne le relance jamais en boucle.
- **Fin de niveau** : bonus de temps, bonus boulets et bonus **sans perdre de vie** (aucune bille perdue). Les records sont enregistrés dans `localStorage` : meilleur score, meilleur temps, boulets `X / Y`, badge Perfect.
- **Chevaliers boulets** : on choisit un compagnon actif avant chaque niveau.
  - Brise-Roc : dégâts ×3 sur les cages, les parois et les boucliers.
  - Tonnerre : la secousse crée une onde de choc.
  - Aimant : attire le boulet vers les cibles encore éteintes.
  - Vapeur : la secousse se recharge deux fois plus vite et projette le boulet plus haut.
  - Nova : le combo démarre à ×2 et ne retombe jamais en dessous.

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
│   ├── scoring.ts     RunState : score, combo, multiplicateur, boulets disponibles et libérés, snapshot de checkpoint
│   ├── puzzles.ts     énigmes « all », « timed » et « sequence » (avec réarmement pour les boss)
│   ├── entities.ts    bumpers, cibles, totems, porteurs, brouilleurs, cages, parois, portes, portail, boss
│   ├── level-runtime.ts  empile les sous-zones et instancie colliders et entités en coordonnées monde
│   ├── session.ts     boucle à pas fixe (120 Hz), hitstop, sections, checkpoints, vidange, canon de relance, temps à battre, fin de niveau
│   └── progress.ts    records persistants, chevaliers, déblocages (stockage injectable)
├── render/          Canvas 2D
│   ├── camera.ts      caméra par sous-zone, glissement vertical, tremblement
│   ├── renderer.ts    décor procédural mis en cache par salle, entités, flippers, traînée
│   ├── boulet.ts      le boulet expressif (fourrure, yeux, humeur, casque de chevalier) et ses icônes
│   ├── backdrops.ts   tableaux de fond, un par ambiance (jungle et temples, cénote, volcan, désert, tombeau, Nil, remparts, forge, lice, cachot, antre, gare, tuyauteries, usine, dirigeable, chaufferie, orbite, serre, quantique, ville néon, cœur)
│   ├── modern.ts      Cité Vapeur et Néo-Orbite : machines, boss, habillages et décor des deux dernières ères
│   ├── particles.ts   particules (étincelles, éclats, feuilles, confettis d’or, vapeur, néon)
│   ├── fire.ts        cœur de vie, flammes du combo en feu (pourtour de l'écran, boulet)
│   └── hud.ts         bandeau qui laisse libre le haut-centre (encoche / Dynamic Island) : chrono coloré par médaille à gauche de l'encoche, médaillon du combo à droite ; dessous, vies et pièces à gauche, score centré entre eux et le médaillon, à mi-hauteur, coloré par palier ; boulets du niveau (silhouettes tant qu’ils sont captifs) ; bannières, SECOUSSE / TIRER et flèches de visée
├── ui/              écrans DOM : ères, menu d'une ère, fiche (étoiles, compagnon, boosts), pause, plus de boulets, célébration ; eras.ts : identité visuelle de chaque ère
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
