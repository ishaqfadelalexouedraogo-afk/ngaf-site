// Cours de clôture et volumes de chaque société cotée, séance par séance (src/content/cours.json,
// rempli par npm run maj-marches à partir des Bulletins officiels de la cote).
import { z } from "astro/zod";
import brut from "../content/cours.json";

const schema = z.object({
  source: z.string(),
  dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  titres: z.record(z.string(), z.object({
    nom: z.string(), c: z.array(z.number().nullable()), v: z.array(z.number().nullable()), p: z.array(z.number().nullable()).optional(),
  })),
});
export const COURS = schema.parse(brut);

export type Point = { time: string; value: number; volume?: number };

/**
 * Série d'une société, sans les séances où elle n'était pas cotée, avec les cours passés ajustés des
 * divisions (ou regroupements) de titres, comme le font les plateformes boursières.
 * Une division se repère quand le « cours précédent » publié par la BRVM s'écarte nettement de la
 * clôture de la veille : la variation quotidienne étant plafonnée à la BRVM, un écart de plus de 25 %
 * ne peut venir que d'un ajustement du titre.
 */
export function serieSociete(symbole: string): Point[] {
  const t = COURS.titres[symbole];
  if (!t) return [];
  const idx = COURS.dates.flatMap((_, i) => (t.c[i] == null ? [] : [i]));
  const facteurs = idx.map(() => 1);
  let facteur = 1;
  for (let k = idx.length - 1; k >= 0; k--) {
    facteurs[k] = facteur;
    const i = idx[k]!, avant = idx[k - 1];
    const precedent = t.p?.[i], veille = avant === undefined ? null : t.c[avant];
    if (precedent && veille && Math.abs(precedent / veille - 1) > 0.25) facteur *= precedent / veille;
  }
  return idx.map((i, k) => ({
    time: COURS.dates[i]!,
    value: Math.round(t.c[i]! * facteurs[k]! * 100) / 100,
    volume: Math.round((t.v[i] ?? 0) / facteurs[k]!),
  }));
}

/** Divisions de titres repérées dans l'historique d'une société (date et rapport). */
export function divisions(symbole: string): { date: string; rapport: number }[] {
  const t = COURS.titres[symbole];
  if (!t?.p) return [];
  const idx = COURS.dates.flatMap((_, i) => (t.c[i] == null ? [] : [i]));
  return idx.slice(1).flatMap((i, k) => {
    const veille = t.c[idx[k]!]!, precedent = t.p![i];
    return precedent && Math.abs(precedent / veille - 1) > 0.25 ? [{ date: COURS.dates[i]!, rapport: Math.round((veille / precedent) * 100) / 100 }] : [];
  });
}
