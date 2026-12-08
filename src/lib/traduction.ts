// Lien vers la traduction automatique d'une page par Google Traduction (sans script ni cookie sur le site).
// Format du service : https://<domaine avec « - » doublés et « . » remplacés par « - »>.translate.goog/<chemin>
export function lienTraduction(page: URL, langue = "en"): string {
  const hote = page.hostname.replace(/-/g, "--").replace(/\./g, "-");
  const cible = new URL(`https://${hote}.translate.goog${page.pathname}`);
  cible.searchParams.set("_x_tr_sl", "fr");
  cible.searchParams.set("_x_tr_tl", langue);
  cible.searchParams.set("_x_tr_hl", langue);
  return cible.href;
}
