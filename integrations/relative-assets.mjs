// Rend les chemins des fichiers générés relatifs (« _astro/… » au lieu de « /_astro/… »).
// Le site fonctionne ainsi tel quel à la racine d'un domaine, dans un sous-dossier
// (GitHub Pages : /ngaf-site/) ou dans un aperçu, sans dépendre de l'adresse finale.
// Toutes les pages sont à la racine du site, ce qui rend cette réécriture sûre.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

export default function relativeAssets() {
  return {
    name: "relative-assets",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        let count = 0;
        for await (const file of walk(root)) {
          const ext = extname(file);
          if (![".html", ".css", ".js"].includes(ext)) continue;
          const inAssets = file.startsWith(join(root, "_astro"));
          const source = await readFile(file, "utf8");
          const prefix = inAssets ? "./" : "_astro/";
          const output = source.replace(/(["'(=\s,])\/_astro\//g, `$1${prefix}`);
          if (output !== source) { await writeFile(file, output); count++; }
        }
        logger.info(`chemins relatifs appliqués à ${count} fichiers`);
      },
    },
  };
}
