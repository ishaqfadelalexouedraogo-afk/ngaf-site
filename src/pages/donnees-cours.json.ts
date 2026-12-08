// Cours de toutes les sociétés cotées (ajustés des divisions de titres), chargés par le terminal de la
// page Marchés quand on choisit une société. Format compact : une liste de dates commune, puis pour
// chaque société ses cours et volumes alignés sur ces dates (null quand elle n'était pas cotée).
import type { APIRoute } from "astro";
import { COURS, serieSociete } from "../lib/cours";

export const GET: APIRoute = () => {
  const titres = Object.fromEntries(Object.entries(COURS.titres).map(([sym, t]) => {
    const parDate = new Map(serieSociete(sym).map((p) => [p.time, p]));
    return [sym, { nom: t.nom, c: COURS.dates.map((d) => parDate.get(d)?.value ?? null), v: COURS.dates.map((d) => parDate.get(d)?.volume ?? null) }];
  }));
  return new Response(JSON.stringify({ dates: COURS.dates, titres }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
