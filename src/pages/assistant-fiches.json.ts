// Fiches de réponse de l'assistant en mode sans IA : questions fréquentes, guides, formations,
// services et lexique, chacune avec la page où en savoir plus.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { parOrdre } from "../lib/format";
import { parDate } from "../lib/analyses";
import { MARCHES, dateLongue, points, pourcent } from "../lib/marches";

const brut = (s: string) => s.replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g, "[$2]($1)").replace(/<[^>]+>/g, "").replace(/ /g, " ").trim();
const resumeMarkdown = (md: string) => md.replace(/^#+ .*$/gm, "").replace(/^>\s?/gm, "").replace(/ /g, " ").trim().split(/\n\s*\n/).slice(0, 2).join("\n\n");

export type Fiche = { titre: string; texte: string; lien: string; libelle: string; mots: string };

export const GET: APIRoute = async () => {
  const fiches: Fiche[] = [];
  for (const { data: q } of (await getCollection("faq")).sort(parOrdre))
    fiches.push({ titre: brut(q.question), texte: brut(q.reponse), lien: "faq.html", libelle: "les questions fréquentes", mots: q.categorie });
  for (const g of (await getCollection("guides")).sort(parOrdre))
    fiches.push({ titre: g.data.titre.replace(/ /g, " "), texte: resumeMarkdown(g.body ?? g.data.resume), lien: `ressources.html#${g.id}`, libelle: "le guide complet", mots: g.data.resume });
  for (const { id, data: f } of (await getCollection("formations")).sort(parOrdre))
    fiches.push({ titre: `Formation ${f.titre}`, texte: `Pour qui : ${f.public}\n${f.objectifs.map((o) => `- ${o}`).join("\n")}`, lien: `formations.html#${id}`, libelle: "le programme", mots: `formation ${f.niveau ?? ""} ${f.programme.join(" ")}` });
  for (const { data: s } of (await getCollection("services")).sort(parOrdre))
    fiches.push({ titre: s.titre, texte: s.description, lien: s.lien, libelle: "en savoir plus", mots: "service" });
  for (const { id, data: m } of (await getCollection("glossaire")).sort(parOrdre))
    fiches.push({ titre: `${m.terme}`, texte: `**${m.terme}** : ${m.definition.replace(/\u00a0/g, " ")}`, lien: `glossaire.html#${id}`, libelle: "le glossaire", mots: `définition ${m.terme} c'est quoi` });
  for (const a of (await getCollection("analyses")).sort(parDate))
    fiches.push({ titre: a.data.titre, texte: a.data.resume, lien: `analyse-${a.id}.html`, libelle: "l'analyse complète", mots: `analyse ${a.data.theme}` });
  const composite = MARCHES.derniereSeance.indices[0]!;
  fiches.push({
    titre: "Indices de la BRVM",
    texte: `Lors de la séance du ${dateLongue(MARCHES.derniereSeance.date)}, le BRVM Composite était à ${points(composite.valeur)} points (${pourcent(composite.variationJour)} sur la séance, ${pourcent(composite.variationAnnuelle)} depuis le début de l'année). Source : Bulletin officiel de la cote de la BRVM.`,
    lien: "marches.html", libelle: "le tableau de bord des marchés", mots: "indice composite brvm 30 prestige cours marché bourse aujourd'hui",
  });
  for (const c of MARCHES.derniereSeance.cote)
    fiches.push({
      titre: `${c.nom} (${c.symbole})`,
      texte: `À la séance du ${dateLongue(MARCHES.derniereSeance.date)}, ${c.nom} cotait ${c.cours.toLocaleString("fr-FR")} FCFA (${pourcent(c.variationJour)} sur la séance${c.variationAnnuelle == null ? "" : `, ${pourcent(c.variationAnnuelle)} depuis le 1er janvier`}). Source : Bulletin officiel de la cote de la BRVM. Ce n'est pas un conseil d'achat.`,
      lien: `societe-${c.symbole.toLowerCase()}.html`, libelle: "la fiche de la société", mots: `${c.symbole} ${c.nom} ${c.secteur ?? ""} ${c.pays ?? ""} cours action`,
    });
  fiches.push({
    titre: "Actualité économique de l'UEMOA",
    texte: "Les derniers titres des médias et institutions économiques de la sous-région (BCEAO, Sika Finance, Financial Afrik, Lefaso.net…) sont rassemblés sur la page Actualités.",
    lien: "actualites.html", libelle: "la page Actualités", mots: "actualité actualités news infos économie uemoa nouvelles",
  });
  fiches.push({
    titre: "Simulateur d'épargne",
    texte: "Le simulateur montre comment une épargne régulière grandit selon la durée, un rendement supposé et les frais. C'est un outil pédagogique : il ne promet aucun rendement.",
    lien: "simulateur.html", libelle: "le simulateur", mots: "simuler épargne combien intérêts composés calcul placement",
  });
  return new Response(JSON.stringify(fiches), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
