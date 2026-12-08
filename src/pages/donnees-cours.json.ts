// Cours de toutes les sociétés cotées, chargés par le terminal de la page Marchés quand on choisit une société.
import type { APIRoute } from "astro";
import { COURS, serieSociete } from "../lib/cours";

export const GET: APIRoute = () => {
  const toutes = Object.fromEntries(Object.entries(COURS.titres).map(([sym, t]) => [sym, { symbole: sym, nom: t.nom, unite: "FCFA", points: serieSociete(sym) }]));
  return new Response(JSON.stringify(toutes), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
