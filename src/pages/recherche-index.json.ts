// Index de la recherche du site : pages, sociétés, analyses, guides, formations, glossaire, FAQ, actualités.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { NAVIGATION } from "../config";
import { MARCHES } from "../lib/marches";
import { ACTUALITES } from "../lib/actualites";
import type { Entree } from "../lib/recherche-site";

const court = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export const GET: APIRoute = async () => {
  const pages: Entree[] = [
    { t: "Accueil", u: "index.html", c: "Page" },
    ...NAVIGATION.map((l) => ({ t: l.label, u: l.href, c: "Page" as const })),
    { t: "Actualités de l'UEMOA", u: "actualites.html", c: "Page", k: "actualité économie presse" },
    { t: "Analyses", u: "analyses.html", c: "Page", k: "articles marchés économie" },
    { t: "Simulateur d'épargne", u: "simulateur.html", c: "Page", k: "épargne placement intérêts composés calcul" },
    { t: "Glossaire", u: "glossaire.html", c: "Page", k: "définitions lexique" },
    { t: "Agenda", u: "agenda.html", c: "Page", k: "dates événements" },
    { t: "Questions fréquentes", u: "faq.html", c: "Page", k: "faq aide" },
    { t: "Contact", u: "contact.html", c: "Page", k: "écrire whatsapp email rendez-vous" },
    { t: "Cote de la BRVM", u: "marches.html#cote", c: "Page", k: "bourse cours actions sociétés cotées" },
  ];
  const societes: Entree[] = MARCHES.derniereSeance.cote.map((s) => ({
    t: `${s.nom} (${s.symbole})`, u: `societe-${s.symbole.toLowerCase()}.html`, c: "Société", k: [s.symbole, s.secteur, s.pays, s.compartiment].filter(Boolean).join(" "),
  }));
  const analyses: Entree[] = (await getCollection("analyses")).map((a) => ({ t: a.data.titre, u: `analyse-${a.id}.html`, c: "Analyse", d: court(a.data.resume), k: a.data.theme }));
  const guides: Entree[] = (await getCollection("guides")).map((g) => ({ t: g.data.titre, u: `ressources.html#${g.id}`, c: "Guide", d: court(g.data.resume) }));
  const formations: Entree[] = (await getCollection("formations")).map((f) => ({ t: `Formation ${f.data.titre}`, u: "formations.html#niveaux", c: "Formation", d: court(`${f.data.niveau} : ${f.data.public}`) }));
  const glossaire: Entree[] = (await getCollection("glossaire")).map((g) => ({ t: g.data.terme, u: `glossaire.html#${g.id}`, c: "Glossaire", d: court(g.data.definition) }));
  const faq: Entree[] = (await getCollection("faq")).map((q) => ({ t: q.data.question, u: "faq.html", c: "Question" }));
  const actus: Entree[] = ACTUALITES.articles.map((a) => ({ t: a.titre, u: a.lien, c: "Actualité", d: a.source, k: `${a.pays ?? ""} ${a.theme ?? ""}`, ext: true }));
  return new Response(JSON.stringify([...pages, ...societes, ...analyses, ...guides, ...formations, ...glossaire, ...faq, ...actus]), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
