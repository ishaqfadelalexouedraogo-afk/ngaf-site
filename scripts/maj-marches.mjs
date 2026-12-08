// Met à jour les données du tableau de bord (src/content/marches.json) à partir des
// Bulletins officiels de la cote (BOC) publiés chaque jour de séance par la BRVM.
// Lancer : npm run maj-marches   (nécessite pdftotext, paquet poppler-utils)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const SITE = "https://www.brvm.org";
const LISTE = `${SITE}/fr/bulletins-officiels-de-la-cote`;
const FICHIER = new URL("../src/content/marches.json", import.meta.url);
const HISTORIQUE_MAX = 400;
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// le bulletin écrit les secteurs en capitales sans accents
const SECTEURS = {
  "TELECOMMUNICATIONS": "Télécommunications", "CONSOMMATION DISCRETIONNAIRE": "Consommation discrétionnaire",
  "SERVICES FINANCIERS": "Services financiers", "CONSOMMATION DE BASE": "Consommation de base",
  "INDUSTRIELS": "Industriels", "ENERGIE": "Énergie", "SERVICES PUBLICS": "Services publics",
};
const nombre = (s) => Number(String(s).replace(/[\s  ]/g, "").replace(",", "."));

async function telecharger(url) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (site NextGen Africa Finance)" } });
  if (!r.ok) throw new Error(`${url} : ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/** Lit le texte d'un BOC et en extrait les chiffres utiles. */
export function lireBulletin(texte, url) {
  const t = texte.replace(/ /g, " ");
  const d = t.match(/(lundi|mardi|mercredi|jeudi|vendredi)\s+(\d{1,2})\s+(\S+)\s+(\d{4})\s+N°\s*(\d+)/i);
  if (!d) throw new Error("date introuvable");
  const mois = MOIS.indexOf(d[3].toLowerCase());
  if (mois < 0) throw new Error(`mois inconnu : ${d[3]}`);
  const date = `${d[4]}-${String(mois + 1).padStart(2, "0")}-${d[2].padStart(2, "0")}`;
  const V = String.raw`(\d[\d ]*,\d+)`, P = String.raw`(-?\d[\d ]*,\d+) %`;
  const tete = t.match(new RegExp(String.raw`BRVM COMPOSITE\s+${V}\s+BRVM 30\s+${V}\s+BRVM PRESTIGE\s+${V}`));
  const jour = t.match(new RegExp(String.raw`Variation Jour\s+${P}\s+Variation Jour\s+${P}\s+Variation Jour\s+${P}`));
  const an = t.match(new RegExp(String.raw`Variation annuelle\s+${P}\s+Variation annuelle\s+${P}\s+Variation annuelle\s+${P}`));
  if (!tete || !jour || !an) throw new Error("indices principaux introuvables");
  const indices = ["BRVM Composite", "BRVM 30", "BRVM Prestige"].map((nom, i) => ({
    nom, valeur: nombre(tete[i + 1]), variationJour: nombre(jour[i + 1]), variationAnnuelle: nombre(an[i + 1]),
  }));
  const ligne = (nom) => {
    const m = t.match(new RegExp(String.raw`${nom}\s+(?:\(\*\*\)\s+)?(\d+)\s+${V}\s+${P}\s+${P}`));
    return m ? { societes: Number(m[1]), valeur: nombre(m[2]), variationJour: nombre(m[3]), variationAnnuelle: nombre(m[4]) } : null;
  };
  const principal = ligne("BRVM-PRINCIPAL");
  if (principal) indices.push({ nom: "BRVM Principal", valeur: principal.valeur, variationJour: principal.variationJour, variationAnnuelle: principal.variationAnnuelle });
  // montants écrits par groupes de trois chiffres séparés d'une seule espace (« 19 157 757 864 580 »)
  const cap = t.match(/Capitalisation boursière \(FCFA\)\(Actions & Droits\)\s+(\d{1,3}(?: \d{3})+)\s.*?Capitalisation boursière \(FCFA\)\s+(\d{1,3}(?: \d{3})+)\s/);
  const sectoriels = [];
  const bloc = t.split("INDICES SECTORIELS")[1] ?? "";
  for (const m of bloc.matchAll(new RegExp(String.raw`BRVM - ([A-ZÉÈ' ]+?)\s+(?:\(\*\*\)\s+)?(\d+)\s+${V}\s+${P}\s+${P}`, "g"))) {
    const brut = m[1].trim();
    const nom = SECTEURS[brut] ?? brut.toLowerCase().replace(/^./, (c) => c.toUpperCase());
    sectoriels.push({ nom, valeur: nombre(m[3]), variationJour: nombre(m[4]), variationAnnuelle: nombre(m[5]) });
  }
  return {
    date, numero: Number(d[5]), url, indices, sectoriels,
    capitalisation: cap ? { actions: nombre(cap[1]), obligations: nombre(cap[2]) } : null,
  };
}

async function principalScript() {
  const page = (await telecharger(LISTE)).toString("utf8");
  const urls = [...new Set(page.match(/https:\/\/www\.brvm\.org\/sites\/default\/files\/boc_\d{8}[^"']*\.pdf/g) ?? [])];
  if (!urls.length) throw new Error("aucun bulletin trouvé sur la page de la BRVM");
  let donnees = { historique: [] };
  try { donnees = JSON.parse(readFileSync(FICHIER, "utf8")); } catch { /* premier lancement */ }
  const connues = new Set((donnees.historique ?? []).map((h) => h.date));
  const dossier = mkdtempSync(join(tmpdir(), "boc-"));
  const lus = [];
  try {
    for (const url of urls) {
      const pdf = join(dossier, "boc.pdf");
      writeFileSync(pdf, await telecharger(url));
      const texte = execFileSync("pdftotext", ["-layout", pdf, "-"], { encoding: "utf8" });
      try { lus.push(lireBulletin(texte, url)); } catch (e) { console.warn(`ignoré ${url} : ${e.message}`); }
    }
  } finally { rmSync(dossier, { recursive: true, force: true }); }
  if (!lus.length) throw new Error("aucun bulletin lisible");
  lus.sort((a, b) => a.date.localeCompare(b.date));
  const historique = new Map((donnees.historique ?? []).map((h) => [h.date, h]));
  for (const b of lus) historique.set(b.date, { date: b.date, composite: b.indices[0].valeur, brvm30: b.indices[1].valeur, prestige: b.indices[2].valeur });
  const derniere = lus.at(-1);
  const sortie = {
    source: "Bulletin officiel de la cote (BOC), BRVM",
    sourceUrl: LISTE,
    derniereSeance: derniere,
    historique: [...historique.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-HISTORIQUE_MAX),
  };
  writeFileSync(FICHIER, JSON.stringify(sortie, null, 2) + "\n");
  console.log(`séance du ${derniere.date} (BOC n° ${derniere.numero}) ; ${lus.filter((b) => !connues.has(b.date)).length} nouvelle(s) séance(s) ; historique : ${sortie.historique.length} séances`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principalScript().catch((e) => { console.error(`Échec de la mise à jour des marchés : ${e.message}`); process.exit(1); });
}
