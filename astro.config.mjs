// @ts-check
import process from "node:process";
import { defineConfig } from "astro/config";
import relativeAssets from "./integrations/relative-assets.mjs";

const site = process.env.PUBLIC_SITE_URL || "https://ishaqfadelalexouedraogo-afk.github.io/ngaf-site/";

export default defineConfig({
  site,
  // Pages en « a-propos.html » : mêmes adresses que la version précédente du site
  build: { format: "file", assets: "assets", inlineStylesheets: "never" },
  trailingSlash: "ignore",
  // Les pages liées sont téléchargées dès que leur lien apparaît à l'écran (quelques Ko chacune) :
  // au clic, la page est déjà là et s'affiche presque instantanément, y compris sur téléphone
  prefetch: { prefetchAll: true, defaultStrategy: "viewport" },
  compressHTML: true,
  devToolbar: { enabled: false },
  integrations: [relativeAssets()],
});
