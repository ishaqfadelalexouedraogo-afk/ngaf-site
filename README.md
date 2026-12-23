# Site web de NextGen Africa Finance

Site de NextGen Africa Finance (Ouagadougou, Burkina Faso) : éducation financière, formations à la bourse régionale (BRVM) et conseil aux PME.

- **Framework** : [Astro 7](https://astro.build), qui produit un site 100 % statique, rapide et hébergeable gratuitement.
- **Base de données** : PostgreSQL sur [Supabase](https://supabase.com), pour les demandes envoyées par le formulaire.
- **Qualité** : TypeScript strict, 63 tests automatiques (Playwright et axe pour l'accessibilité) et 23 tests de sécurité de la base.
- **Publication** : automatique sur GitHub Pages, après vérification, à chaque modification de la branche `main`.

L'audit qui a mené à cette version est dans [`docs/audit.md`](docs/audit.md).

## Mettre à jour les contenus (sans connaissances techniques)

Les contenus sont dans `src/content/`. On peut les modifier directement sur GitHub (bouton crayon), puis valider : le site se republie tout seul.

| Fichier | Contenu |
|---|---|
| `poles.json` | Les 8 pôles. Pour présenter un responsable, remplir `"responsable": "Prénom Nom"`. Pour sa photo, déposer l'image (carrée, au moins 400 × 400 pixels) dans `src/assets/equipe/` et indiquer son nom de fichier dans `"photo"`. `"accueil": true` affiche le pôle sur la page d'accueil. |
| `formations.json` | Les formations : public, objectifs, programme |
| `evenements.json` | L'agenda. `"date": "2027-02-01"` ; `"datePrecise": false` si seul le mois est connu. |
| `faq.json` | Les questions fréquentes (les réponses peuvent contenir des liens) |
| `glossaire.json` | Le glossaire (page `glossaire.html`, classé de A à Z automatiquement) |
| `analyses/*.md` | Les analyses économiques et financières. Un nouveau fichier crée un nouvel article (`analyse-<nom-du-fichier>.html`). En-tête : `titre`, `date`, `theme` (Marchés, Économie ou Entreprises), `resume`, et `sources` (libellé + adresse) : **chaque chiffre cité doit venir d'une source publique indiquée**. |
| `marches.json` | Les indices de la BRVM. **Ne pas modifier à la main** : il est rempli par `npm run maj-marches` (voir plus bas). |
| `services.json` | Les 6 services de la page d'accueil |
| `guides/*.md` | Les guides de la page Ressources, en Markdown. Un nouveau fichier crée un nouveau guide. |
| Photo d'un guide | Déposer la photo dans `src/assets/guides/` puis ajouter dans l'en-tête du guide : `photo:` avec `fichier`, `alt` (description) et `credit` (auteur). Elle remplace alors l'illustration. **Uniquement une photo dont vous avez les droits** : la vôtre, ou une photo avec autorisation écrite de son auteur. |

Chaque fichier est vérifié avant publication (`src/content.config.ts`). En cas d'oubli d'un champ obligatoire, la publication s'arrête et GitHub indique le fichier et le champ en cause : le site en ligne n'est jamais cassé.

Les textes des autres pages sont dans `src/pages/*.astro`.

## Marchés de la BRVM (marches.html et fiches societe-*.html)

Les chiffres viennent uniquement des **Bulletins officiels de la cote** publiés par la BRVM (brvm.org), jamais d'une autre source ni d'une saisie manuelle. La commande `npm run maj-marches` (il faut l'outil `pdftotext`, paquet `poppler-utils`) télécharge les derniers bulletins et en extrait :

- les indices (Composite, BRVM 30, Prestige, Principal), les indices sectoriels et la capitalisation → `src/content/marches.json` ;
- la **cote complète** : pour chacune des sociétés cotées, cours, variation, volume, dernier dividende, rendement et PER → `marches.json` ;
- le **cours de clôture et le volume de chaque société, séance par séance** → `src/content/cours.json`.

Pour reconstituer l'historique depuis une date : `DEPUIS=2025-01-01 npm run maj-marches` (les bulletins anciens restent en ligne sur brvm.org ; compter une vingtaine de minutes par année).

Le **terminal de marché** utilise [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/) (bibliothèque libre, licence Apache 2.0 ; le petit logo TradingView du graphique est l'attribution demandée par sa licence) : choix de l'indice ou de la société, périodes (1 mois à tout l'historique), aire ou ligne, volumes, liste de suivi (indices, plus fortes hausses et baisses, plus gros volumes). Chaque société a sa fiche `societe-<symbole>.html`, créée automatiquement.

Toutes les deux heures, GitHub relance cette mise à jour, vérifie le site, le republie, puis enregistre `marches.json` et `cours.json` dans la branche `main` s'il y a une nouvelle séance (message « Marchés : bulletin officiel de la cote du … ») : l'historique s'allonge ainsi de séance en séance. Cet enregistrement automatique ne touche à aucun autre fichier. Si la branche `main` est protégée, autoriser GitHub Actions à y écrire (Settings → Branches), sinon l'étape « Enregistrer les données des marchés » échouera sans gêner la publication. Pour lancer la mise à jour à la main : onglet Actions → Site → Run workflow.

**Limite à connaître** : la BRVM publie ses chiffres une fois par séance. Le site n'affiche donc pas de cours en continu pendant la séance ; un flux en temps réel nécessiterait un abonnement aux données de la BRVM (licence payante).

## Actualité économique (actualites.html)

`npm run maj-actualites` lit les flux RSS publics de la BRVM, de Sika Finance, Financial Afrik, la BCEAO, l'UEMOA, Lefaso.net et Jeune Afrique (pour ces deux derniers, seuls les titres économiques sont gardés), classe chaque titre « UEMOA » ou « Afrique » et repère le pays cité. Seuls le **titre, la date, la source et le lien** sont repris : l'article se lit chez son éditeur (droit d'auteur respecté). La liste des sources est en tête de `scripts/maj-actualites.mjs` ; une source indisponible est simplement ignorée. Sur GitHub, les titres sont rafraîchis toutes les heures (GitHub peut retarder certains passages) et à chaque publication du site : un site mis en ligne n'affiche jamais une actualité ancienne. Les titres tout en majuscules sont remis en casse normale.

**Contexte du graphique des marchés, automatique.** Le même passage classe les titres (`scripts/contexte-auto.mjs`) : une société cotée citée avec un fait qui touche sa valeur (résultats, dividende, acquisition, OPV, entrée en bourse…) devient un événement « Sociétés » ; dans la zone UEMOA, un titre de politique monétaire, de budget, de dette ou de notation devient « Macroéconomie », et un titre d'élection, de sanctions, de CEDEAO/AES ou de sécurité devient « Géopolitique ». Les annonces administratives (appels d'offres, recrutements, sanctions disciplinaires) sont écartées. Pour éviter l'encombrement : au plus un événement par société et par jour, un par semaine pour la macroéconomie et la géopolitique, en préférant les sources institutionnelles. L'historique (400 jours) est enregistré dans `src/content/contexte-auto.json`. Les événements vérifiés à la main restent dans `contexte.json` et priment : un titre automatique qui double un événement vérifié (même catégorie, à 3 jours près) n'est pas affiché.

## Simulateur d'épargne (simulateur.html)

Calcul mensuel avec intérêts composés, versements en début de mois et frais annuels déduits (`src/lib/simulation.ts`, testé par `tests/simulation.test.ts`). Le rendement est une hypothèse choisie par le visiteur : la page le rappelle, avec les risques de perte.

## Réglages : coordonnées et base de données

Les réglages se font dans GitHub, onglet **Settings → Secrets and variables → Actions → Variables** :

| Variable | Valeur |
|---|---|
| `PUBLIC_SITE_URL` | Adresse du site, par exemple `https://ishaqfadelalexouedraogo-afk.github.io/ngaf-site/` |
| `PUBLIC_CONTACT_EMAIL` | E-mail de contact (laisser vide pour le masquer) |
| `PUBLIC_CONTACT_WHATSAPP` | Numéro WhatsApp au format international sans « + », par exemple `22670000000` |
| `PUBLIC_ASSISTANT_URL` | Adresse de la fonction de l'assistant IA (vide : assistant masqué) |
| `PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `PUBLIC_SUPABASE_ANON_KEY` | Clé publique Supabase (« publishable » ou « anon ») |

### Mettre en place la base de données (une seule fois, environ 10 minutes)

1. Créer un compte et un projet gratuit sur [supabase.com](https://supabase.com). Choisir une région proche, par exemple Europe (Francfort).
2. Dans le projet, ouvrir **SQL Editor**, coller le contenu de `supabase/migrations/20261128000000_demandes.sql` et cliquer sur **Run**.
3. Dans **Project Settings → API**, copier l'URL du projet et la clé publique dans les variables GitHub ci-dessus.
4. Relancer la publication (onglet **Actions → Site → Run workflow**).

Les demandes arrivent dans **Table Editor → demandes**. On peut y suivre chacune (`statut` : nouveau, en cours, traité, archivé) et ajouter une `note_interne`.

La clé publique est faite pour être visible dans le navigateur. La sécurité repose sur les règles de la base :
- le site public peut seulement **déposer** une demande ;
- il ne peut ni lire, ni modifier, ni supprimer quoi que ce soit ;
- les envois en rafale sont bloqués ;
- un champ piège écarte les robots.

**Ne jamais** mettre la clé secrète (« service_role » ou « secret ») dans le site ou dans GitHub.

Sans base de données configurée, le formulaire ouvre la messagerie ou WhatsApp du visiteur avec le message prérempli.

## Espace membre (connexion)

Les visiteurs peuvent créer un compte pour poser leurs questions sur les formations : bouton « Connexion » en haut du site, et lien « Poser une question sur cette formation » sous chaque formation.

- **Connexion par lien e-mail** (Supabase Auth) : pas de mot de passe. Le compte est créé à la première connexion.
- **Mon espace** (`espace.html`) : poser une question sur une formation, voir ses questions et les réponses de NGAF.
- **Confidentialité** : chaque membre ne voit que ses propres questions ; seuls les comptes de l'équipe voient tout (règles de la base, testées par `npm run test:db`).

**Mise en service**, une fois la base de données en place :
1. Dans Supabase, **SQL Editor** : exécuter `supabase/migrations/20261208000000_espace_membre.sql`.
2. **Authentication → URL Configuration** : *Site URL* = l'adresse du site ; ajouter `…/espace.html` dans *Redirect URLs*.
3. **Authentication → Emails** : personnaliser en français le modèle « Magic Link ». Pour un envoi fiable en volume, brancher un service d'e-mail (SMTP) : l'envoi fourni par défaut par Supabase est très limité.
4. Ajouter chaque membre de l'équipe (après sa première connexion) : `insert into public.equipe (user_id) select id from auth.users where email = 'prenom@exemple.com';`
5. Répondre aux questions : **Table Editor → questions_formation**, colonnes `reponse` et `repondu_le`. Le membre voit la réponse dans son espace.

Sans base configurée, la page de connexion affiche « Bientôt disponible » et renvoie vers le formulaire de contact.

## Assistant IA

Un assistant répond aux questions des visiteurs dans une fenêtre en bas à droite de toutes les pages.

**Deux modes**
- **Sans IA** (par défaut, tant que `PUBLIC_ASSISTANT_URL` est vide) : l'assistant cherche la fiche la plus proche dans les contenus du site (FAQ, guides, formations, services, lexique, publiés dans `assistant-fiches.json`) et renvoie vers la bonne page. Aucun coût, aucun service externe.
- **Avec Gemini** (Google AI Studio, une fois la fonction mise en service, ci-dessous) : chaque question est envoyée à Gemini avec les consignes de NGAF et toute la base de connaissances du site ; réponses rédigées, au fil de l'eau.

**Comment il fonctionne**
- **Le modèle** : Gemini de Google (`gemini-3.8-flash` par défaut, modifiable avec le secret `GEMINI_MODELE`), via une clé Google AI Studio. Si Gemini bloque une réponse, le visiteur est poliment orienté vers le formulaire de contact.
- **Le serveur** : une fonction Supabase (`supabase/functions/assistant/`) garde la clé Google AI Studio secrète, vérifie chaque demande, limite les abus (20 questions par visiteur en 10 minutes, 400 par heure au total) et transmet la réponse mot à mot.
- **Ses connaissances** : le contenu du site, regroupé à chaque construction dans `assistant-connaissances.txt` (FAQ, formations, guides, lexique, agenda, pôles). Modifier un contenu met l'assistant à jour, sans rien d'autre à faire.
- **Ses règles** (`supabase/functions/assistant/consignes.ts`) : éducation financière uniquement, jamais de recommandation d'achat ou de vente, jamais de date, de prix ni de nom inventé, alerte en cas de fraude au nom de NGAF, renvoi vers les pages du site.

**Mise en service (environ 15 minutes)**

1. Sur [aistudio.google.com](https://aistudio.google.com), se connecter avec un compte Google, puis **Get API key → Create API key**. Activer la facturation du projet Google Cloud associé (niveau payant) : selon les conditions de Google, les échanges du niveau gratuit peuvent servir à améliorer leurs produits, ce qui ne convient pas aux questions de vos visiteurs. Fixer un budget et des alertes dans Google Cloud.
   Pour tester des consignes dans AI Studio avant de les mettre en ligne : copier le contenu de `supabase/functions/assistant/consignes.ts` dans les « System instructions » d'AI Studio, puis reporter vos ajustements dans ce fichier.
2. Installer l'outil Supabase sur votre ordinateur ([instructions](https://supabase.com/docs/guides/cli)) et se connecter au projet :

   ```bash
   supabase login
   ```

   ```bash
   supabase link --project-ref VOTRE_PROJET
   ```

3. Enregistrer les réglages secrets de la fonction (la clé ne va jamais dans GitHub ni dans le site) :

   ```bash
   supabase secrets set GEMINI_API_KEY=VOTRE_CLE_AI_STUDIO SITE_URL=https://ishaqfadelalexouedraogo-afk.github.io/ngaf-site/ ORIGINES_AUTORISEES=https://ishaqfadelalexouedraogo-afk.github.io
   ```

4. Déployer la fonction :

   ```bash
   supabase functions deploy assistant --no-verify-jwt
   ```

5. Dans GitHub, ajouter la variable `PUBLIC_ASSISTANT_URL` = `https://VOTRE_PROJET.supabase.co/functions/v1/assistant`, puis relancer la publication. Tant que cette variable est vide, l'assistant n'apparaît pas.

**Coût** : il dépend du modèle Gemini choisi et du nombre de questions ; chaque question envoie environ 4 000 jetons (consignes et base de connaissances) plus la conversation. Consultez la grille tarifaire de Google et suivez la consommation dans AI Studio les premiers jours.

**Tests** : `npm run test:assistant` vérifie le cœur de l'assistant avec un faux modèle, sans clé ni frais. Les tests du site vérifient la fenêtre de discussion.

## Publication sur GitHub Pages

1. Sur GitHub : **Settings → Pages → Source : GitHub Actions**.
2. Chaque modification de `main` lance le workflow `.github/workflows/site.yml` : vérification des types, construction, tests du site et de la base, puis publication.

## Développer sur son ordinateur

Il faut Node.js 22 ou plus récent.

```bash
npm install
```

```bash
npm run dev
```

Le site s'ouvre sur `http://localhost:4321`.

```bash
npm run build
```

Cette commande vérifie les types et construit le site dans `dist/`.

```bash
npm test
```

Cette commande lance les tests du site. La première fois, installer le navigateur de test avec `npx playwright install chromium`.

```bash
DATABASE_URL=postgresql://postgres@localhost:5432/postgres npm run test:db
```

Cette commande teste les règles de sécurité de la base sur un PostgreSQL local.

Pour régler les variables en local, copier `.env.example` en `.env`.

## Organisation du code

```
src/
  content/          contenus (JSON et Markdown), vérifiés par src/content.config.ts
  pages/            une page = un fichier (index, a-propos, formations…)
  layouts/          mise en page commune (balises de référencement, en-tête, pied de page)
  components/       en-tête, pied de page, carte, cartes de pôle et de formation, formulaire…
  scripts/          comportements : menu, formulaire, animations de l'accueil
  styles/           polices et feuille de style
  assets/           logo, icône, polices (optimisés à la construction)
  config.ts         réglages (lus depuis les variables d'environnement)
supabase/
  migrations/       schéma de la base de données
  tests/            vérifications des règles de sécurité
tests/              tests du site (Playwright)
integrations/       rend les chemins relatifs, pour que le site marche dans n'importe quel dossier
```

## Règle de contenu à respecter

Les règles complètes (marque, ton, couleurs, qualité) sont dans `.claude/skills/nextgen/SKILL.md`, lu automatiquement par Claude Code.

NGAF n'a pas encore d'agrément de l'AMF-UMOA. Le site ne doit donc jamais :

- recommander un titre à acheter ou à vendre ;
- proposer de gérer l'argent de quelqu'un ou de recevoir des fonds ;
- présenter la mise en relation avec des investisseurs comme déjà ouverte.

Le service « Mise en relation » reste affiché « Bientôt » jusqu'à l'obtention des agréments et l'avis d'un juriste.

## Fluidité

- **Navigation instantanée** (Astro ClientRouter) : au clic sur un onglet, seul le contenu change. Le style, les polices, les scripts et l'en-tête restent en place, sans rechargement complet. Les scripts se relancent à chaque arrivée sur une page (événement `astro:page-load`) et s'arrêtent proprement avant de la quitter (`astro:before-swap`).
- La page visée est préchargée au survol (souris) ou dès l'appui (téléphone), et les pages du menu à son ouverture. Les autres liens ne sont pas préchargés, pour ne pas occuper une connexion lente.
- La carte animée de l'accueil s'assemble au chargement, puis des ondes partent de la BRVM et des lueurs rejoignent les autres places boursières africaines. Le continent est dessiné une seule fois ; seuls les points traversés par une onde sont redessinés. Si un téléphone ne suit pas, la carte devient fixe.
- Le graphique des marchés ne se charge que lorsqu'il approche de l'écran.
- Sur téléphone et sur les petits ordinateurs : moins de particules, 30 images par seconde, toile limitée à la carte et couches préparées en résolution standard.

## Animations et accessibilité

Les animations de l'accueil se coupent automatiquement pour les visiteurs qui ont activé « Réduire les animations » : la carte s'affiche alors fixe. Elle s'affiche aussi sans JavaScript.
