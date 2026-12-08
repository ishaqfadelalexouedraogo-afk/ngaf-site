// Données du tableau de bord des marchés (src/content/marches.json), vérifiées à la construction.
import { z } from "astro/zod";
import brut from "../content/marches.json";

const indice = z.object({ nom: z.string(), valeur: z.number(), variationJour: z.number(), variationAnnuelle: z.number() });
const societe = z.object({
  symbole: z.string(), nom: z.string(), compartiment: z.enum(["Prestige", "Principal"]), secteur: z.string().nullable(), pays: z.string().nullable(),
  suspendu: z.boolean(), cours: z.number(), precedent: z.number(), ouverture: z.number().nullable(), variationJour: z.number(),
  volume: z.number(), valeur: z.number(), variationAnnuelle: z.number().nullable(), dividende: z.number().nullable(),
  dateDividende: z.string().nullable(), rendement: z.number().nullable(), per: z.number().nullable(),
});
export type Societe = z.infer<typeof societe>;
const schema = z.object({
  source: z.string(),
  sourceUrl: z.url(),
  derniereSeance: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    numero: z.number().int(),
    url: z.url(),
    indices: z.array(indice).min(3),
    sectoriels: z.array(indice),
    capitalisation: z.object({ actions: z.number(), obligations: z.number() }).nullable(),
    cote: z.array(societe).default([]),
  }),
  historique: z.array(z.object({ date: z.string(), composite: z.number(), brvm30: z.number(), prestige: z.number(), principal: z.number().nullable().optional() })),
});

export const MARCHES = schema.parse(brut);
export type Marches = z.infer<typeof schema>;

const enDate = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const dateLongue = (iso: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(enDate(iso));
export const dateCourte = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).format(enDate(iso));
export const points = (v: number) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
export const pourcent = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(v))} %`;
export const milliards = (v: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(v / 1e9)} milliards FCFA`;

/** Séances récentes (moins de 120 jours avant la dernière) : évite de relier des points trop espacés. */
export function seancesRecentes(m: Marches) {
  const fin = enDate(m.derniereSeance.date).getTime();
  return m.historique.filter((h) => fin - enDate(h.date).getTime() <= 120 * 86400e3);
}
