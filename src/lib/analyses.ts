// Outils communs aux pages d'analyses.
import type { CollectionEntry } from "astro:content";

export const dateAnalyse = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);

/** Temps de lecture estimé, à 200 mots par minute. */
export const tempsLecture = (a: CollectionEntry<"analyses">) =>
  Math.max(1, Math.round((a.body ?? "").split(/\s+/).filter(Boolean).length / 200));

export const parDate = (a: CollectionEntry<"analyses">, b: CollectionEntry<"analyses">) =>
  b.data.date.valueOf() - a.data.date.valueOf();
