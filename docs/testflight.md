# Tester « Les Boulets » sur iPhone avec TestFlight

Le jeu web est embarqué dans une app iOS ([Capacitor](https://capacitorjs.com)).
Un workflow GitHub Actions la compile sur un Mac de GitHub, la signe et l'envoie
sur TestFlight. Aucun Mac n'est nécessaire de votre côté.

**Identifiant de l'app (bundle ID) : `com.guigousse.lesboulets`**

## Une seule fois : préparer Apple

1. **Accords** : dans [App Store Connect](https://appstoreconnect.apple.com) → *Accords, taxes et activités bancaires*, acceptez le contrat en attente s'il y en a un (sinon l'envoi est refusé).
2. **Bundle ID** : [developer.apple.com](https://developer.apple.com/account/resources/identifiers/list) → *Certificates, Identifiers & Profiles* → *Identifiers* → **+** → *App IDs* → *App* → description `Les Boulets`, *Explicit* : `com.guigousse.lesboulets` → *Register*.
3. **Fiche de l'app** : App Store Connect → *Apps* → **+** → *Nouvelle app* :
   - plateforme **iOS**, nom **Les Boulets** (s'il est déjà pris sur l'App Store, prenez par exemple « Les Boulets – Flipper ») ;
   - langue **Français**, bundle ID `com.guigousse.lesboulets`, SKU `lesboulets`, accès complet.
4. **Clé API** : App Store Connect → *Utilisateurs et accès* → *Intégrations* → *Clés API App Store Connect* → **Générer une clé** :
   - nom `GitHub TestFlight`, accès **Admin** (nécessaire pour que Xcode crée lui-même le certificat de distribution) ;
   - téléchargez le fichier `AuthKey_XXXXXXXXXX.p8` (**une seule fois possible**) ;
   - notez l'**ID de la clé** et l'**Issuer ID** affiché en haut de la page.
5. **Team ID** : [developer.apple.com/account](https://developer.apple.com/account) → *Membership details* → *Team ID* (10 caractères).

## Une seule fois : les secrets GitHub

Ce sont **les mêmes valeurs que pour Brew it** : la clé API et le Team ID valent pour tout le compte Apple. Mais GitHub range les secrets par dépôt et ne permet jamais de relire leur valeur : il faut les saisir à nouveau dans ce dépôt-ci (si le fichier `.p8` est perdu, générez une nouvelle clé API, rôle Admin).

Dépôt `guigousse/Les-Boulets` → *Settings* → *Secrets and variables* → *Actions* → **New repository secret** :

| Nom | Valeur |
|---|---|
| `APPLE_TEAM_ID` | le Team ID |
| `ASC_KEY_ID` | l'ID de la clé API |
| `ASC_ISSUER_ID` | l'Issuer ID |
| `ASC_KEY_P8` | tout le contenu du fichier `.p8`, lignes `-----BEGIN PRIVATE KEY-----` et `-----END PRIVATE KEY-----` comprises |

## À chaque nouvelle version

1. Dépôt GitHub → onglet **Actions** → **iOS → TestFlight** → **Run workflow** (branche `claude/les-boulets-pinball-prototype-1dwfw9`).
   On peut aussi ajouter une ligne au fichier `.github/testflight-request` et la pousser : le build part tout seul.
2. Compter 10 à 15 minutes de compilation, puis 5 à 30 minutes de traitement chez Apple.
3. App Store Connect → l'app → **TestFlight** → *Tests internes* → créez un groupe, ajoutez-vous comme testeur.
4. Sur l'iPhone : installez l'app **TestFlight**, acceptez l'invitation, installez « Les Boulets ».

Le numéro de build est le numéro d'exécution du workflow : chaque envoi est donc accepté.

## Bon à savoir

- **Minutes GitHub** : sur un dépôt privé, une minute de Mac compte pour 10 minutes du quota gratuit (2 000 min/mois sur un compte gratuit), soit environ 10 à 15 envois par mois.
- **Signature** : l'archive est construite sans signature, puis signée à l'export par la signature cloud d'Apple. Signer l'archive créerait un certificat de développement à chaque build, jusqu'au plafond du compte.
- **Sauvegarde** : dans l'app, la progression est enregistrée sur l'iPhone (pas de synchronisation avec la version web sur claude.ai).
- **En cas d'échec**, l'onglet Actions affiche l'étape fautive :
  - *Secret … manquant* : un secret n'est pas renseigné ;
  - *No profiles / No signing certificate* : la clé API n'a pas le rôle Admin ;
  - *No suitable application records were found* : la fiche de l'app (étape 3) n'existe pas ou n'a pas le bon bundle ID.
- **Changer le bundle ID** : modifiez `appId` dans `capacitor.config.ts` et `PRODUCT_BUNDLE_IDENTIFIER` dans `ios/App/App.xcodeproj/project.pbxproj`.
- **Icône et écran de lancement** : générés par `tools/icons.html` (ouvrir avec `npm run dev`).
