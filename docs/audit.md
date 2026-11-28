# Audit du site — novembre 2026

Audit de la version 1 (HTML statique, commit `783f220`) et ce qui a été corrigé dans la version 2.

## Méthode

- Lecture du code (HTML, CSS, JavaScript) et de l'organisation des fichiers.
- Test d'accessibilité automatique (axe-core, règles WCAG 2.1 AA) sur les 10 pages.
- Mesure du poids de chaque page et des fichiers les plus lourds.
- Comparaison pixel par pixel des pages avant et après la refonte technique.

## Critiques de la version 1

| # | Constat | Gravité | Conséquence |
|---|---|---|---|
| 1 | L'en-tête, le pied de page et les balises de référencement étaient **copiés dans 11 fichiers HTML**, générés par un script resté hors du dépôt. | Élevée | Toute modification du menu devait être faite 11 fois. Le script perdu, la maintenance devenait risquée. |
| 2 | **Aucune base de données** : le formulaire ouvrait seulement la messagerie ou WhatsApp du visiteur. | Élevée | Des demandes perdues (le visiteur n'envoie pas toujours le message préparé), aucun suivi, aucune liste des personnes à prévenir. |
| 3 | **Contenus mêlés au code** : pôles, formations, agenda et questions fréquentes étaient écrits dans le HTML. | Moyenne | Mettre à jour un pôle ou une date demandait de modifier du code. Des incohérences étaient possibles (« 7 pôles » ici, « 8 » ailleurs). |
| 4 | **Logo de 145 Ko et icône de 65 Ko** pour une image affichée en 58 pixels de haut. | Moyenne | 210 Ko sur environ 320 Ko par page : un chargement plus lent, surtout en 3G. |
| 5 | **Contraste insuffisant** du badge « Bientôt » (axe : « serious »). | Moyenne | Texte difficile à lire pour les personnes malvoyantes. |
| 6 | **Aucun test automatique** ni vérification de types. | Moyenne | Une erreur (lien cassé, faute dans un script) pouvait passer en ligne sans être vue. |
| 7 | Bibliothèque d'animation copiée à la main dans le dépôt. | Faible | Mises à jour de sécurité manuelles et non tracées. |
| 8 | Pas de case de consentement sur le formulaire. | Faible tant qu'aucune donnée n'est stockée, **bloquant avec une base de données**. | Exigence de la protection des données personnelles. |
| 9 | Le fichier `robots.txt` et le plan du site contenaient l'adresse du site en dur. | Faible | À corriger à la main en cas de nom de domaine. |

## Ce que corrige la version 2

| # | Correction |
|---|---|
| 1 | **Astro 7** (framework de sites statiques) : une seule mise en page (`BaseLayout`), des composants réutilisables (en-tête, pied de page, cartes…). Les pages restent du HTML statique, rapide et hébergeable gratuitement. |
| 2 | **Base de données PostgreSQL (Supabase)** pour les demandes : le site public peut seulement déposer une demande (règles RLS et droits par colonne), il ne peut ni lire ni modifier. Limitation des envois en rafale, champ piège contre les robots, purge après 24 mois. **23 vérifications de sécurité automatisées**. |
| 3 | **Contenus typés** dans `src/content/` (pôles, formations, agenda, FAQ, glossaire, services, guides en Markdown). Chaque fichier est vérifié à la construction : une erreur bloque la publication au lieu de casser une page. Les chiffres (nombre de pôles, année de la formation) sont calculés à partir des contenus. |
| 4 | Images converties automatiquement en **WebP** aux bonnes dimensions : logo 3 à 7 Ko, icône 1 à 2 Ko. |
| 5 | Contraste du badge corrigé. |
| 6 | **TypeScript strict**, `astro check`, et **63 tests Playwright** sur ordinateur et téléphone : affichage sans erreur, accessibilité (axe), liens et ancres, identifiants uniques, formulaire, carte animée et version sans animation. |
| 7 | GSAP installé comme dépendance (version figée dans `package-lock.json`). |
| 8 | Case de consentement obligatoire, contrôlée aussi par la base de données. Politique de confidentialité mise à jour (Supabase, durée de conservation). |
| 9 | `robots.txt` et `sitemap.xml` générés à partir de l'adresse configurée. |
| — | **Publication automatique** : à chaque modification de `main`, GitHub vérifie, teste puis publie le site (`.github/workflows/site.yml`). |

## Points restants

- **Effet « mot à mot »** de l'accueil : pendant le défilement, les mots pas encore « allumés » ont un contraste faible. C'est voulu et temporaire, mais axe le signale. L'effet est coupé pour les visiteurs qui réduisent les animations.
- **Page 404** : ses liens sont relatifs, donc elle s'affiche sans mise en forme si l'adresse erronée contient un sous-dossier (par exemple `/ngaf-site/a/b`). Ce cas est rare.
- **Contenus à fournir** : noms et photos des responsables de pôle, coordonnées, mentions légales, date et lieu de la première formation.
- **Tableau de suivi des demandes** : aujourd'hui, l'équipe les consulte dans le tableau de bord Supabase. Un petit espace d'administration est possible plus tard.
