// Derniers titres de l'actualité économique (src/content/actualites.json, rempli par npm run maj-actualites).
import { z } from "astro/zod";
import brut from "../content/actualites.json";

const schema = z.object({
  miseAJour: z.string(),
  sources: z.array(z.object({ nom: z.string(), site: z.url() })),
  articles: z.array(z.object({
    titre: z.string(), lien: z.url(), source: z.string(), theme: z.string(),
    region: z.enum(["UEMOA", "Afrique"]), pays: z.array(z.string()), date: z.string().nullable(),
  })),
});
export const ACTUALITES = schema.parse(brut);
export type Article = (typeof ACTUALITES.articles)[number];

const heure = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Ouagadougou" });
export const quand = (iso: string | null) => (iso ? heure.format(new Date(iso)).replace(":", " h ") : "");

/** Articles qui citent une société (par son nom, sans les mots génériques). */
export function articlesSur(nom: string): Article[] {
  const generiques = /^(CI|SN|BF|BN|ML|NG|TG|COTE|D'IVOIRE|IVOIRE|BANK|BANQUE|OF|AFRICA|DE|DU|LA|LE|SOCIETE|GROUP|INTERNATIONAL|MOTORS|SENEGAL|TOGO|NATIONALE|CIE|S\.)$/i;
  const mots = nom.replace(/\(.*?\)/g, "").split(/\s+/).filter((m) => m.length >= 4 && !generiques.test(m));
  if (!mots.length) return [];
  const motif = new RegExp(`\\b(${mots.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i");
  return ACTUALITES.articles.filter((a) => motif.test(a.titre));
}
