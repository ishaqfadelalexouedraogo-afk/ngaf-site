// Base de connaissances de l'assistant : tout le contenu utile du site, en texte brut.
// Générée à chaque construction, elle reste à jour avec les contenus de src/content.
// La fonction de l'assistant (supabase/functions/assistant) la télécharge depuis le site publié.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { SITE } from "../config";
import { parOrdre } from "../lib/format";
import { parDate } from "../lib/analyses";
import { MARCHES, dateLongue, points, pourcent } from "../lib/marches";
import { ACTUALITES } from "../lib/actualites";

const sansHtml = (s: string) => s.replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g, "$2 ($1)").replace(/<[^>]+>/g, "").replace(/ /g, " ");

export const GET: APIRoute = async () => {
  const services = (await getCollection("services")).sort(parOrdre);
  const formations = (await getCollection("formations")).sort(parOrdre);
  const evenements = (await getCollection("evenements")).sort((a, b) => a.data.date.valueOf() - b.data.date.valueOf());
  const faq = (await getCollection("faq")).sort(parOrdre);
  const guides = (await getCollection("guides")).sort(parOrdre);
  const glossaire = (await getCollection("glossaire")).sort(parOrdre);
  const poles = (await getCollection("poles")).sort(parOrdre);
  const mois = (d: Date) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);

  const t: string[] = [];
  t.push(`# ${SITE.nom}`, `Signature : ${SITE.signature} Basée à ${SITE.ville}. Société en cours de constitution, ${SITE.associes} associés fondateurs répartis en ${poles.length} pôles.`);
  t.push(`Ce que fait ${SITE.nom} : éducation financière (formations à la bourse régionale BRVM, formation IA et finance), conseil en gestion financière aux PME, ateliers en entreprise, panels et conférences.`);
  t.push(`Ce que ${SITE.nom} ne fait pas : recommander un titre à acheter ou à vendre ; gérer l'argent de quelqu'un ou recevoir des fonds ; transmettre des ordres de bourse ; promettre un rendement ; mettre en relation investisseurs et projets avant l'obtention des agréments de l'AMF-UMOA.`);

  t.push("\n## Pages du site", "index.html (accueil), a-propos.html, formations.html, entreprises.html, ressources.html (guides), marches.html (terminal de marché : indices, graphique, cote complète des sociétés cotées), actualites.html (actualité économique de l'UEMOA), simulateur.html (simulateur pédagogique d'épargne), analyses.html (analyses économiques et financières), glossaire.html (glossaire), agenda.html, faq.html, contact.html (formulaire ; contact.html?objet=formation pour être prévenu d'une formation, ?objet=entreprise, ?objet=atelier, ?objet=partenariat), mentions-legales.html, confidentialite.html.");
  t.push(`Coordonnées publiées : ${[SITE.contact.email && `e-mail ${SITE.contact.email}`, SITE.contact.whatsapp && `WhatsApp +${SITE.contact.whatsapp}`].filter(Boolean).join(", ") || "aucun e-mail ni téléphone publié pour l'instant ; passer par le formulaire de contact.html"}.`);

  t.push("\n## Services");
  for (const { data: s } of services) t.push(`- ${s.titre}${s.bientot ? " (BIENTÔT, pas encore ouvert)" : ""} : ${s.description} (${s.lien})`);

  t.push("\n## Formations");
  for (const { data: f } of formations) {
    t.push(`### ${f.niveau ? `${f.niveau} – ` : ""}${f.titre}`, `Pour qui : ${f.public}`, `Objectifs : ${f.objectifs.join(" ; ")}`, `Programme : ${f.programme.join(" ; ")}`);
  }
  t.push("Formats : en groupe (sessions en salle), en entreprise (ateliers sur site), en individuel (séances sur demande). Les dates, lieux et tarifs sont annoncés à l'ouverture des inscriptions.");

  t.push("\n## Agenda");
  for (const { data: e } of evenements) t.push(`- ${e.datePrecise ? e.date.toISOString().slice(0, 10) : mois(e.date)} : ${e.titre}. ${e.description}`);

  t.push("\n## Pôles de l'équipe");
  for (const { data: p } of poles) t.push(`- ${p.nom}${p.responsable ? ` (responsable : ${p.responsable})` : ""} : ${p.mission}`);

  t.push("\n## Questions fréquentes");
  for (const { data: q } of faq) t.push(`Q : ${sansHtml(q.question)}`, `R : ${sansHtml(q.reponse)}`);

  t.push("\n## Guides (ressources.html)");
  for (const g of guides) t.push(`### ${g.data.titre}`, (g.body ?? "").replace(/ /g, " ").trim());

  const m = MARCHES.derniereSeance;
  t.push(`\n## Marchés (marches.html) – séance du ${dateLongue(m.date)}, source : Bulletin officiel de la cote n° ${m.numero} de la BRVM`);
  for (const i of [...m.indices, ...m.sectoriels]) t.push(`- ${i.nom} : ${points(i.valeur)} points, ${pourcent(i.variationJour)} sur la séance, ${pourcent(i.variationAnnuelle)} depuis le 31 décembre précédent`);
  if (m.cote.length) {
    t.push(`\n## Cote des actions – séance du ${dateLongue(m.date)} (fiche de chaque société : societe-<symbole en minuscules>.html)`);
    for (const c of m.cote) t.push(`- ${c.nom} (${c.symbole}, ${c.pays ?? "pays non précisé"}, ${c.secteur ?? "secteur non précisé"}) : ${c.cours} FCFA, ${pourcent(c.variationJour)} sur la séance${c.variationAnnuelle == null ? "" : `, ${pourcent(c.variationAnnuelle)} depuis le 1er janvier`}${c.rendement == null ? "" : `, rendement net ${c.rendement} %`}${c.per == null ? "" : `, PER ${c.per}`}${c.suspendu ? " (cotation suspendue)" : ""}`);
  }
  t.push("Ces chiffres sont passés : ne jamais en déduire une prévision ni un conseil d'achat.");

  t.push(`\n## Derniers titres de l'actualité économique (actualites.html, mise à jour ${ACTUALITES.miseAJour.slice(0, 16).replace("T", " ")} UTC)`);
  for (const a of ACTUALITES.articles.slice(0, 40)) t.push(`- [${a.source}${a.date ? `, ${a.date.slice(0, 10)}` : ""}] ${a.titre} (${a.lien})`);
  t.push("Ce sont des titres de presse : renvoyer vers l'article de l'éditeur, sans inventer son contenu.");

  t.push("\n## Analyses (analyses.html)");
  for (const a of (await getCollection("analyses")).sort(parDate)) t.push(`### ${a.data.titre} (analyse-${a.id}.html, ${a.data.date.toISOString().slice(0, 10)})`, (a.body ?? "").replace(/ /g, " ").trim());

  t.push("\n## Lexique (glossaire.html)");
  for (const { data: m } of glossaire) t.push(`- ${m.terme} : ${m.definition.replace(/ /g, " ")}`);

  return new Response(t.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
