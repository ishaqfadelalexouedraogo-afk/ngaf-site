// Rassemble les derniers titres de l'actualité économique de l'UEMOA à partir des flux RSS
// publics de médias et d'institutions de la sous-région, et les écrit dans src/content/actualites.json.
// Seuls le titre, la date, la source et le lien sont repris : chaque article se lit chez son éditeur.
// Lancer : npm run maj-actualites
import { readFileSync, writeFileSync } from "node:fs";
import { fusionner } from "./contexte-auto.mjs";

const FICHIER = new URL("../src/content/actualites.json", import.meta.url);
const CONTEXTE = new URL("../src/content/contexte-auto.json", import.meta.url);
const MAX = 80;

// economie: true => le flux est généraliste ; on ne garde que les titres qui parlent d'économie
export const SOURCES = [
  { nom: "BRVM", url: "https://www.brvm.org/fr/rss.xml", site: "https://www.brvm.org", theme: "Marchés" },
  { nom: "Sika Finance", url: "https://www.sikafinance.com/rss/actualites_bourse_brvm", site: "https://www.sikafinance.com", theme: "Marchés" },
  { nom: "Financial Afrik", url: "https://www.financialafrik.com/feed/", site: "https://www.financialafrik.com", theme: "Finance" },
  { nom: "BCEAO", url: "https://www.bceao.int/fr/rss.xml", site: "https://www.bceao.int", theme: "Institutions" },
  { nom: "UEMOA", url: "https://www.uemoa.int/rss.xml", site: "https://www.uemoa.int", theme: "Institutions" },
  { nom: "Lefaso.net", url: "https://lefaso.net/spip.php?page=backend", site: "https://lefaso.net", theme: "Burkina Faso", economie: true },
  { nom: "Jeune Afrique", url: "https://www.jeuneafrique.com/feed/", site: "https://www.jeuneafrique.com", theme: "Afrique", economie: true },
];

const MOTS_ECONOMIE = /\b(économi|financ|banqu|bours|BRVM|BCEAO|UEMOA|UMOA|budget|investiss|inflation|croissance|PIB|dette|emprunt|obligat|crédit|taux|march[ée]|entrepr|PME|commerc|export|import|or\b|coton|cajou|minier|mines?\b|pétrol|énergi|agricul|fiscal|impôt|douane|monnaie|FCFA|franc CFA|assuranc|microfinance|bénéfice|chiffre d'affaires|dividende|action|cotation)/i;

// pays de l'UEMOA et institutions communes : sert à classer les titres « UEMOA » ou « Afrique »
const PAYS_UEMOA = [
  ["Burkina Faso", /burkina|ouagadougou|bobo-dioulasso|burkinab/i],
  ["Côte d'Ivoire", /c[ôo]te d.ivoire|ivoirien|abidjan|\bCI\b/i],
  ["Sénégal", /s[ée]n[ée]gal|dakar/i],
  ["Mali", /\bmali\b|malien|bamako/i],
  ["Niger", /\bniger\b|nig[ée]rien|niamey/i],
  ["Bénin", /b[ée]nin|cotonou/i],
  ["Togo", /\btogo|lom[ée]\b/i],
  ["Guinée-Bissau", /guin[ée]e-bissau|bissau/i],
];
const ZONE = /UEMOA|UMOA|BCEAO|BRVM|AES\b|zone franc|franc CFA|FCFA|BOAD/i;
export function classer(titre, source) {
  const pays = PAYS_UEMOA.filter(([, r]) => r.test(titre)).map(([n]) => n);
  const uemoa = pays.length > 0 || ZONE.test(titre) || ["BCEAO", "UEMOA", "BRVM", "Lefaso.net"].includes(source);
  return { region: uemoa ? "UEMOA" : "Afrique", pays };
}

const ENTITES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", laquo: "«", raquo: "»", hellip: "…", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", ecirc: "ê", ocirc: "ô", ucirc: "û", icirc: "î" };
export const decoder = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/<[^>]+>/g, "")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITES[n.toLowerCase()] ?? m)
  .replace(/\s+/g, " ").trim();

// sigles gardés en capitales quand un titre écrit tout en majuscules est remis en casse normale
const SIGLES = /\b(brvm|uemoa|umoa|bceao|cedeao|boad|aes|fcfa|cfa|sgi|pme|pib|fmi|ue|onu|ci|sn|bf|tg|ml|ng|bn|esg|ipo|ope|opa|dg|pdg|ceo|tva|sa|sarl|tic|ia|sonatel|onatel|sodeci|cie|saph|sogb|siem|biic|bici|bicici|nsia|boa|eti)\b/gi;
const NOMS_PROPRES = ["Côte d'Ivoire", "Côte d’Ivoire", "Sénégal", "Burkina Faso", "Mali", "Niger", "Bénin", "Togo", "Guinée-Bissau", "Abidjan", "Dakar", "Ouagadougou", "Afrique", "Afrique de l'Ouest", "Bridge Bank Group", "Senelec", "BRVM Academy", "Ring the Bell", "Bourse Régionale des Valeurs Mobilières", "Chapter"];
/** « LA BRVM LANCE… » devient « La BRVM lance… ». */
export function casseNormale(titre) {
  const lettres = titre.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (lettres.length < 8 || lettres !== lettres.toUpperCase()) return titre;
  let t = titre.toLowerCase().replace(SIGLES, (m) => m.toUpperCase());
  for (const nom of NOMS_PROPRES) t = t.replace(new RegExp(nom.replace(/[’']/g, "[’']"), "gi"), nom);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Lit un flux RSS 2.0 (ou Atom) et renvoie ses articles. */
export function lireFlux(xml, source) {
  const articles = [];
  for (const [, bloc] of xml.matchAll(/<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/g)) {
    const champ = (nom) => bloc.match(new RegExp(`<${nom}\\b[^>]*>([\\s\\S]*?)</${nom}>`))?.[1];
    const titre = casseNormale(decoder(champ("title") ?? ""));
    let lien = decoder(champ("link") ?? "") || (bloc.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? "");
    const brut = champ("pubDate") ?? champ("dc:date") ?? champ("published") ?? champ("updated");
    const date = brut ? new Date(decoder(brut)) : null;
    if (!titre || !/^https?:\/\//.test(lien)) continue;
    if (lien.startsWith("http://")) lien = lien.replace("http://", "https://");
    if (source.economie && !MOTS_ECONOMIE.test(titre)) continue;
    articles.push({ titre, lien, source: source.nom, theme: source.theme, ...classer(titre, source.nom), date: date && !isNaN(date.valueOf()) ? date.toISOString() : null });
  }
  return articles;
}

async function principal() {
  let ancien = { articles: [] };
  try { ancien = JSON.parse(readFileSync(FICHIER, "utf8")); } catch { /* premier lancement */ }
  const tous = [];
  const etat = [];
  for (const s of SOURCES) {
    try {
      const r = await fetch(s.url, { headers: { "User-Agent": "Mozilla/5.0 (site NextGen Africa Finance)" }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const a = lireFlux(await r.text(), s);
      tous.push(...a.slice(0, 20));
      etat.push(`${s.nom} : ${a.length}`);
    } catch (e) { etat.push(`${s.nom} : indisponible (${e.message})`); }
  }
  // on garde les titres déjà connus d'une source momentanément indisponible
  const vus = new Set(tous.map((a) => a.lien));
  for (const a of ancien.articles ?? []) if (!vus.has(a.lien)) { tous.push({ ...a, ...classer(a.titre, a.source) }); vus.add(a.lien); }
  const maintenant = Date.now();
  const articles = tous
    .filter((a) => !a.date || Date.parse(a.date) <= maintenant + 36e5)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, MAX);
  if (!articles.length) throw new Error("aucun article récupéré");
  writeFileSync(FICHIER, JSON.stringify({ miseAJour: new Date().toISOString(), sources: SOURCES.map(({ nom, site }) => ({ nom, site })), articles }, null, 2) + "\n");
  console.log(`${articles.length} articles · ${etat.join(" · ")}`);

  // événements de contexte du graphique des marchés (historique conservé d'une mise à jour à l'autre)
  let contexte = { evenements: [] };
  try { contexte = JSON.parse(readFileSync(CONTEXTE, "utf8")); } catch { /* premier lancement */ }
  const evenements = fusionner(contexte.evenements ?? [], tous);
  const avant = JSON.stringify(contexte.evenements ?? []);
  if (JSON.stringify(evenements) !== avant) {
    writeFileSync(CONTEXTE, JSON.stringify({ note: "Généré par scripts/maj-actualites.mjs à partir des titres de presse ; ne pas modifier à la main (les événements vérifiés sont dans contexte.json).", evenements }, null, 2) + "\n");
  }
  console.log(`${evenements.length} événements de contexte automatiques`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().catch((e) => { console.error(`Échec de la mise à jour des actualités : ${e.message}`); process.exit(1); });
}
