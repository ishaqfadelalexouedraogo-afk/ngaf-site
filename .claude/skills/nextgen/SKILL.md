---
name: nextgen
description: Règles de marque, de contenu et de qualité de NextGen Africa Finance (NGAF). À utiliser pour toute création ou modification du site (page, texte, section, animation, graphique) et pour tout support de communication NextGen (affiche, publication, e-mail, présentation).
---

# NextGen Africa Finance

Éducation financière et conseil aux entreprises. Promesse : « Investir, ça s'apprend. » Signature : « Connect. Empower. Transform. »

Ces règles passent avant les conseils généraux des autres skills de design (`impeccable`, `frontend-design`). Une demande explicite de l'équipe passe avant ces règles, sauf la partie « Interdits ».

## Interdits

NGAF n'a pas encore d'agrément de l'AMF-UMOA. Ne jamais :

- recommander un titre à acheter ou à vendre, ni promettre ou suggérer un rendement ;
- proposer de gérer de l'argent, de recevoir des fonds ou de passer des ordres ;
- présenter la mise en relation avec des investisseurs comme ouverte (elle reste « Bientôt ») ;
- inventer un chiffre, un témoignage, un partenaire, un parcours ou une date. Une donnée manquante se demande ; un exemple fictif porte la mention « fictif » ;
- présenter un visage créé par IA comme un membre de l'équipe ou un client ;
- reprendre une image ou le texte d'un article protégé. Pour l'actualité : titre, source et lien seulement ;
- écrire une clé secrète, un mot de passe ou une donnée de membre dans ce dépôt, qui est public ;
- poser un cookie de suivi ou enregistrer une adresse IP.

Toute simulation affiche ses hypothèses et rappelle qu'un rendement n'est jamais garanti. Tout chiffre de marché affiche sa source et la date de séance.

## Message

- **Échelle : l'Afrique.** Ne pas centrer un texte sur le Burkina Faso ni le limiter à l'UEMOA. Dire « en Afrique », « du continent », « une équipe africaine ».
- **Exception : les faits.** Garder la BRVM, l'UEMOA, les SGI, l'AMF-UMOA et Ouagadougou quand ils sont exacts et utiles : règles, lieu d'une formation, mentions légales.
- Ne pas laisser croire à une présence, un agrément ou un partenariat dans un pays où NGAF n'en a pas.

## Ton

- Français simple, vouvoiement, phrases courtes, voix active. Expliquer chaque terme technique à sa première apparition.
- Calme et précis, jamais vendeur. Pas de superlatif, d'urgence artificielle ni de « gagnez ».
- Un bouton dit ce qui va se passer : « Être prévenu de la prochaine formation », pas « En savoir plus ».
- Titres en minuscules avec majuscule initiale. Pas de capitales décoratives ni de petit label au-dessus de chaque titre.
- Montants : `25 000 FCFA`. Pourcentages : `+1,25 %`. Utiliser `src/lib/format.ts`, `marches.ts` et `simulation.ts` au lieu de reformater à la main.

## Identité visuelle

Les couleurs et polices sont des variables de `src/styles/global.css`. Ne pas en ajouter sans demande.

| Rôle | Variable | Valeur |
|---|---|---|
| Fond sombre, titres | `--navy-950` | `#030D27` |
| Dégradés, aplats bleus | `--navy-900`, `--navy-800` | `#071A4A`, `#0C2A78` |
| Liens | `--royal` | `#1B3A8C` |
| Filets, traits, courbes | `--gold` | `#B89050` |
| Boutons, texte or sur fond sombre | `--gold-light` | `#D9B672` |
| Texte or sur fond blanc | `--gold-dark` | `#8E6B2F` |
| Texte secondaire, fond clair | `--muted`, `--mist` | `#555E75`, `#F1F3F7` |

- `--gold` est trop pâle pour du texte sur fond blanc (contraste 2,9). Sur fond blanc, le texte or utilise `--gold-dark` (4,9) ; éviter l'or pour du petit texte sur `--mist` (4,4).
- Hausse en bleu, baisse en corail, toujours avec ▲ ou ▼ et un signe. Jamais la couleur seule.
- **Sora** (`--sans`) pour l'interface et les titres. **Newsreader** (`--serif`) pour les grands chiffres et les titres éditoriaux.
- Angles droits et filet or en haut pour les blocs ; le bouton arrondi `.pilule` est réservé au bandeau d'accueil. Beaucoup d'espace.
- **Logo** : `logo-ngaf.png` sur fond clair, `logo-ngaf-clair.png` sur fond sombre (`src/assets/img/`). Ne jamais le redessiner, le recolorer, le déformer ni le faire refaire par une IA : on pose le fichier d'origine.
- Motif de marque : l'Afrique en points de lumière dorés, avec des lueurs qui partent de la BRVM.

## Mouvement

- Un mouvement doit expliquer quelque chose ou répondre à un geste. Un seul moment fort par page.
- Animer `transform` et `opacity`. Pas de bibliothèque d'animation, pas de flou animé sur téléphone.
- Ce qui bouge plus de 5 secondes a un bouton pause ; tout s'arrête hors de l'écran et avec `prefers-reduced-motion`.
- Le site navigue sans rechargement : lancer les scripts sur `astro:page-load`, les arrêter sur `astro:before-swap`.

## Téléphone et vitesse

La plupart des visiteurs sont sur téléphone, souvent avec une connexion lente.

- Concevoir d'abord à 393 px. Aucun débordement horizontal, zones tactiles d'au moins 44 px, texte d'au moins 14 px.
- Charger un script lourd seulement quand son bloc approche de l'écran (exemple : `Terminal.astro`).
- Accueil : rester sous 200 Ko transférés. Mesurer avant et après tout ajout, et signaler une perte de vitesse.

## Avant de livrer

1. `npm run build`, `npm run test:unitaires` et `npx playwright test --trace off` réussissent. Ne jamais désactiver un test pour passer.
2. Regarder des captures sur ordinateur et sur téléphone, animations actives puis réduites.
3. Relire les textes avec les parties « Interdits » et « Message ».
4. Montrer les captures à l'équipe et attendre son accord avant la mise en ligne.
5. Expliquer le résultat en français simple, sans jargon, avec ce qui n'est pas fait ou pas vérifié.

## Supports de communication

Une seule idée par visuel, très peu de texte : un titre, le logo, un contact. Même palette, mêmes interdits. Si une image est créée par IA, demander un espace vide pour le logo et le poser ensuite avec le fichier d'origine.
