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
const HISTORIQUE_MAX = 800;   // environ trois ans de séances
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

const PAYS = { CI: "Côte d'Ivoire", SN: "Sénégal", SENEGAL: "Sénégal", BF: "Burkina Faso", BN: "Bénin", BJ: "Bénin", ML: "Mali", NG: "Niger", NE: "Niger", TG: "Togo", TOGO: "Togo", GB: "Guinée-Bissau" };
const SECTEUR_CODE = { CB: "Consommation de base", CD: "Consommation discrétionnaire", ENE: "Énergie", FIN: "Services financiers", IND: "Industriels", SPU: "Services publics", TEL: "Télécommunications" };
const DATE_COURTE = /^(\d{1,2})-([a-zéû]+)\.?-(\d{2})$/i;
const MOIS_COURTS = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"];

/**
 * Lit la cote des actions d'un BOC : une ligne par société cotée
 * (cours, variation, volume, dernier dividende, rendement, PER).
 */
export function lireCote(texte) {
  const t = texte.replace(/\u00a0|\u202f/g, " ");
  const debut = t.search(/COMPARTIMENT PRESTIGE/i), fin = t.search(/TOTAL - MARCH[EÉ] DES ACTIONS/i);
  if (debut < 0 || fin < 0) throw new Error("cote des actions introuvable");
  const lignes = t.slice(debut, fin).split("\n");
  const societes = [];
  let compartiment = "Prestige";
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i];
    if (/COMPARTIMENT PRINCIPAL/i.test(l)) compartiment = "Principal";
    const m = l.match(/^\s{4,}([A-Z]{3,6})\s{2,}(.+)$/);
    if (!m || m[1] === "TOTAL") continue;
    // colonnes séparées par au moins deux espaces ; « 704 18-sept.-26 » : dividende et date collés
    const cols = m[2].trim().split(/\s{2,}/).flatMap((c) => { const d = c.match(/^(\S+) (\d{1,2}-\S+-\d{2})$/) ?? c.match(/^(-?[\d ,]+ %) (\S+)$/); return d ? [d[1], d[2]] : [c]; });
    let nom = cols.shift();
    // ligne suivante : code du secteur, et parfois la fin du nom
    const suite = (lignes[i + 1] ?? "").match(/^\s*([A-Z]{2,3})\b\s*(.*)$/);
    let secteur = null;
    // la ligne suivante peut aussi porter la fin d'un montant trop long (« 1 394 374 » puis « 965 ») :
    // le texte complète le nom, les chiffres complètent la valeur échangée
    let finValeur = "";
    if (suite && SECTEUR_CODE[suite[1]]) {
      secteur = SECTEUR_CODE[suite[1]];
      const reste = suite[2].trim().match(/^(.*?)\s*(\d[\d ]*)?$/) ?? ["", "", ""];
      if (reste[1].trim()) nom += ` ${reste[1].trim()}`;
      finValeur = (reste[2] ?? "").trim();
    }
    const num = (c) => (c && /^-?(\d[\d ]*)?(,\d+)?$/.test(c) && /\d/.test(c) ? nombre(c.replace(/^(-?),/, "$10,")) : null);
    const pct = (c) => (c && /%$/.test(c) ? nombre(c.replace("%", "")) : null);
    const precedent = num(cols[0]), ouverture = num(cols[1]), cloture = num(cols[2]);
    const suspendu = cols[1] === "SP";
    const variationJour = pct(cols[3]);
    let k = 4;
    const avant = [];
    while (k < cols.length && pct(cols[k]) === null) avant.push(cols[k++]);
    const variationAnnuelle = pct(cols[k++]);
    if (finValeur && avant.length >= 3) avant[1] = `${avant[1]} ${finValeur}`;
    const [volume, valeur, reference] = avant.length >= 3 ? avant.map(num) : [null, null, num(avant.at(-1))];
    const dividende = num(cols[k]);
    let dateDividende = null;
    const dd = (cols[k + 1] ?? "").match(DATE_COURTE);
    if (dd) {
      const mo = MOIS_COURTS.findIndex((x) => dd[2].toLowerCase().startsWith(x));
      if (mo >= 0) dateDividende = `20${dd[3]}-${String(mo + 1).padStart(2, "0")}-${dd[1].padStart(2, "0")}`;
    }
    let rendement = null, per = null;
    if (dd) {
      const reste = cols.slice(k + 2);
      if (pct(reste[0]) !== null) rendement = pct(reste.shift());
      per = num(reste[0]);
    }
    if (precedent === null || variationJour === null) continue;
    nom = nom.replace(/''/g, "'").replace(/\s+/g, " ").trim();
    // pays : dernier mot du nom (« SONATEL SN »), sinon convention des symboles BRVM (SNTS → S → Sénégal)
    const SUFFIXE = { C: "CI", S: "SN", B: "BN", M: "ML", N: "NG", T: "TG" };
    const codePays = PAYS[nom.split(" ").at(-1)] ? nom.split(" ").at(-1) : m[1].endsWith("BF") ? "BF" : SUFFIXE[m[1].at(-1)];
    societes.push({
      symbole: m[1], nom, compartiment, secteur, pays: PAYS[codePays] ?? null, suspendu,
      cours: cloture ?? reference ?? precedent, precedent, ouverture, variationJour, volume: volume ?? 0, valeur: valeur ?? 0,
      variationAnnuelle, dividende: dd ? dividende : null, dateDividende, rendement, per,
    });
  }
  if (societes.length < 30) throw new Error(`cote incomplète (${societes.length} sociétés)`);
  return societes;
}

const COURS = new URL("../src/content/cours.json", import.meta.url);

/** Adresses possibles du BOC d'une date (la BRVM ajoute parfois un suffixe). */
const adressesDuJour = (iso) => ["_2", "", "_1", "_3"].map((x) => `${SITE}/sites/default/files/boc_${iso.replaceAll("-", "")}${x}.pdf`);

/** Jours ouvrés entre deux dates (les jours sans séance sont simplement introuvables). */
function joursOuvres(depuis, jusqua) {
  const jours = [];
  for (let d = new Date(`${depuis}T00:00:00Z`); d <= jusqua; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() % 6 !== 0) jours.push(d.toISOString().slice(0, 10));
  }
  return jours;
}

async function lirePdf(url, dossier) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (site NextGen Africa Finance)" } });
  if (!r.ok) return null;
  const pdf = join(dossier, "boc.pdf");
  writeFileSync(pdf, Buffer.from(await r.arrayBuffer()));
  return execFileSync("pdftotext", ["-layout", pdf, "-"], { encoding: "utf8" });
}

async function principalScript() {
  let donnees = { historique: [] };
  try { donnees = JSON.parse(readFileSync(FICHIER, "utf8")); } catch { /* premier lancement */ }
  let cours = { dates: [], titres: {} };
  try { cours = JSON.parse(readFileSync(COURS, "utf8")); } catch { /* premier lancement */ }
  const connues = new Set((donnees.historique ?? []).map((h) => h.date));

  // 1. les bulletins listés sur la page de la BRVM ; 2. avec DEPUIS=AAAA-MM-JJ, tous les jours ouvrés depuis cette date
  const page = (await telecharger(LISTE)).toString("utf8");
  const aLire = [...new Set(page.match(/https:\/\/www\.brvm\.org\/sites\/default\/files\/boc_\d{8}[^"']*\.pdf/g) ?? [])].map((u) => [u]);
  const depuis = process.env.DEPUIS;
  if (depuis) {
    const listees = new Set(aLire.map(([u]) => u.match(/boc_(\d{8})/)[1]));
    for (const jour of joursOuvres(depuis, new Date())) {
      // FORCER=1 relit aussi les séances déjà connues (par exemple après une amélioration de la lecture)
      if (!listees.has(jour.replaceAll("-", "")) && (process.env.FORCER || !connues.has(jour))) aLire.push(adressesDuJour(jour));
    }
  }
  if (!aLire.length) throw new Error("aucun bulletin trouvé sur la page de la BRVM");

  const dossier = mkdtempSync(join(tmpdir(), "boc-"));
  const lus = [];
  try {
    let n = 0;
    for (const adresses of aLire) {
      n++;
      for (const url of adresses) {
        const texte = await lirePdf(url, dossier).catch(() => null);
        if (!texte) continue;
        try {
          const b = lireBulletin(texte, url);
          try { b.cote = lireCote(texte); } catch (e) { console.warn(`cote ignorée ${url} : ${e.message}`); }
          lus.push(b);
        } catch (e) { console.warn(`ignoré ${url} : ${e.message}`); }
        break;
      }
      if (depuis && n % 20 === 0) console.log(`… ${n}/${aLire.length} jours examinés, ${lus.length} bulletins lus`);
    }
  } finally { rmSync(dossier, { recursive: true, force: true }); }
  if (!lus.length) throw new Error("aucun bulletin lisible");
  lus.sort((a, b) => a.date.localeCompare(b.date));

  // indices
  const historique = new Map((donnees.historique ?? []).map((h) => [h.date, h]));
  for (const b of lus) {
    const v = (nom) => b.indices.find((i) => i.nom === nom)?.valeur ?? null;
    historique.set(b.date, { date: b.date, composite: v("BRVM Composite"), brvm30: v("BRVM 30"), prestige: v("BRVM Prestige"), principal: v("BRVM Principal") });
  }
  const derniere = lus.findLast((b) => b.cote) ?? lus.at(-1);
  const sortie = {
    source: "Bulletin officiel de la cote (BOC), BRVM",
    sourceUrl: LISTE,
    derniereSeance: derniere,
    historique: [...historique.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-HISTORIQUE_MAX),
  };
  writeFileSync(FICHIER, JSON.stringify(sortie, null, 2) + "\n");

  // cours de clôture et volumes de chaque société, séance par séance
  const parDate = new Map();
  cours.dates.forEach((d, i) => {
    const ligne = {};
    for (const [sym, t] of Object.entries(cours.titres)) if (t.c[i] != null) ligne[sym] = [t.c[i], t.v[i], t.p?.[i] ?? null];
    parDate.set(d, ligne);
  });
  const noms = Object.fromEntries(Object.entries(cours.titres).map(([s, t]) => [s, t.nom]));
  for (const b of lus) {
    if (!b.cote) continue;
    parDate.set(b.date, Object.fromEntries(b.cote.map((s) => [s.symbole, [s.cours, s.volume, s.precedent]])));
    for (const s of b.cote) noms[s.symbole] = s.nom;
  }
  const dates = [...parDate.keys()].sort().slice(-HISTORIQUE_MAX);
  const titres = {};
  for (const sym of Object.keys(noms).sort()) {
    titres[sym] = {
      nom: noms[sym],
      c: dates.map((d) => parDate.get(d)[sym]?.[0] ?? null),   // cours de clôture
      v: dates.map((d) => parDate.get(d)[sym]?.[1] ?? null),   // titres échangés
      p: dates.map((d) => parDate.get(d)[sym]?.[2] ?? null),   // cours précédent publié (sert à repérer les divisions de titres)
    };
  }
  writeFileSync(COURS, JSON.stringify({ source: sortie.source, dates, titres }) + "\n");

  console.log(`séance du ${derniere.date} (BOC n° ${derniere.numero}) ; ${lus.filter((b) => !connues.has(b.date)).length} nouvelle(s) séance(s) ; historique : ${sortie.historique.length} séances ; cote : ${derniere.cote?.length ?? 0} sociétés`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principalScript().catch((e) => { console.error(`Échec de la mise à jour des marchés : ${e.message}`); process.exit(1); });
}
