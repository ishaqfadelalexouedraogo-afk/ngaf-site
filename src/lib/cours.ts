// Cours de clôture et volumes de chaque société cotée, séance par séance (src/content/cours.json,
// rempli par npm run maj-marches à partir des Bulletins officiels de la cote).
import { z } from "astro/zod";
import brut from "../content/cours.json";

const schema = z.object({
  source: z.string(),
  dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  titres: z.record(z.string(), z.object({ nom: z.string(), c: z.array(z.number().nullable()), v: z.array(z.number().nullable()) })),
});
export const COURS = schema.parse(brut);

export type Point = { time: string; value: number; volume?: number };

/** Série d'une société, sans les séances où elle n'était pas cotée. */
export function serieSociete(symbole: string): Point[] {
  const t = COURS.titres[symbole];
  if (!t) return [];
  return COURS.dates.flatMap((d, i) => (t.c[i] == null ? [] : [{ time: d, value: t.c[i]!, volume: t.v[i] ?? 0 }]));
}
