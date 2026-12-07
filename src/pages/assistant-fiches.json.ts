// Fiches de réponse de l'assistant en mode sans IA : questions fréquentes, guides, formations,
// services et lexique, chacune avec la page où en savoir plus.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { parOrdre } from "../lib/format";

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
  for (const { data: m } of (await getCollection("glossaire")).sort(parOrdre))
    fiches.push({ titre: `${m.terme}`, texte: `**${m.terme}** : ${m.definition.replace(/ /g, " ")}`, lien: "ressources.html#lexique", libelle: "le lexique", mots: `définition ${m.terme} c'est quoi` });
  return new Response(JSON.stringify(fiches), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
