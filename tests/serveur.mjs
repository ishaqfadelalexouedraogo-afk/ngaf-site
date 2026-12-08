// Petit serveur de fichiers pour les tests : sert le site construit (dist/) au premier plan.
// (« astro preview » passe en arrière-plan dans les environnements automatisés.)
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const RACINE = join(process.cwd(), "dist");
const PORT = Number(process.env.PORT ?? 4321);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8",
  ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2",
};

createServer(async (req, res) => {
  const chemin = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
  let fichier = normalize(join(RACINE, chemin));
  if (!fichier.startsWith(RACINE)) { res.writeHead(403).end(); return; }
  try {
    if ((await stat(fichier)).isDirectory()) fichier = join(fichier, "index.html");
    res.writeHead(200, { "Content-Type": TYPES[extname(fichier)] ?? "application/octet-stream" }).end(await readFile(fichier));
  } catch {
    res.writeHead(404, { "Content-Type": TYPES[".html"] }).end(await readFile(join(RACINE, "404.html")).catch(() => "Introuvable"));
  }
}).listen(PORT, () => console.log(`Site servi sur http://localhost:${PORT}/`));
