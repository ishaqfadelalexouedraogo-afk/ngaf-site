// Plan du site pour les moteurs de recherche, généré à partir des pages existantes
import type { APIRoute } from "astro";

const pages = import.meta.glob("./*.astro");

export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL("https://example.org/");
  const urls = Object.keys(pages)
    .map((f) => f.replace("./", "").replace(".astro", ""))
    .filter((nom) => !["404", "connexion", "espace"].includes(nom))
    .sort((a, b) => (a === "index" ? -1 : b === "index" ? 1 : a.localeCompare(b)))
    .map((nom) => `  <url><loc>${new URL(nom === "index" ? "" : `${nom}.html`, base).href}</loc></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
