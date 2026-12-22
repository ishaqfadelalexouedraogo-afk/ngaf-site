// Événements de contexte du graphique des marchés, repérés automatiquement dans les titres de l'actualité :
// géopolitique et macroéconomie de l'UEMOA, et vie des sociétés cotées à la BRVM.
// Seuls le titre, la date, la source et le lien sont repris (comme sur la page Actualités).
// Écrit src/content/contexte-auto.json ; les événements vérifiés à la main restent dans contexte.json.

const JOUR = 864e5;
export const CONSERVATION_JOURS = 400;

// Sociétés cotées : noms tels qu'ils apparaissent dans la presse (le pays lève les ambiguïtés)
const BOA = [["BOAB", /b[ée]nin/i], ["BOABF", /burkina/i], ["BOAC", /c[ôo]te d.ivoire/i], ["BOAM", /\bmali\b/i], ["BOAN", /\bniger\b/i], ["BOAS", /s[ée]n[ée]gal/i]];
const CI = "(?:C[ôo]te d.Ivoire|CI\\b)";
export const SOCIETES = [
  ["SNTS", /\bSonatel\b/i], ["ORAC", new RegExp(`Orange ${CI}`, "i")], ["ONTBF", /\bOnatel\b/i],
  ["ECOC", new RegExp(`Ecobank ${CI}`, "i")], ["ETIT", /Ecobank Transnational|\bETI\b/],
  ["SGBC", new RegExp(`Soci[ée]t[ée] G[ée]n[ée]rale ${CI}|\\bSGBCI\\b|\\bSGCI\\b`, "i")], ["SIBC", /Soci[ée]t[ée] Ivoirienne de Banque|\bSIB\b/],
  ["CBIBF", /Coris Bank International|Coris Bank(?! (?:B[ée]nin|S[ée]n[ée]gal|Mali|Niger|Togo|C[ôo]te))/i], ["NSBC", /NSIA Banque/i], ["ORGT", /\bOragroup\b/i], ["BBGC", /Bridge Bank/i], ["BICC", /\bBICICI\b|\bBICI CI\b/i], ["BICB", /\bBIIC\b/],
  ["NTLC", new RegExp(`Nestl[ée] ${CI}`, "i")], ["PALC", /\bPalm ?CI\b/i], ["SPHC", /\bSAPH\b/], ["SOGC", /\bSOGB\b/], ["SLBC", /\bSolibra\b/i], ["SCRC", /\bSucrivoire\b/i],
  ["UNLC", new RegExp(`Unilever ${CI}`, "i")], ["CIEC", /Compagnie ivoirienne d.[ée]lectricit[ée]|\bCIE\b.{0,40}(?:[ée]lectricit|C[ôo]te d.Ivoire)/i], ["SDCC", /\bSODECI\b/],
  ["SHEC", new RegExp(`Vivo Energy ${CI}`, "i")], ["TTLC", new RegExp(`TotalEnergies Marketing ${CI}`, "i")], ["TTLS", /TotalEnergies Marketing S[ée]n[ée]gal/i],
  ["CFAC", /CFAO Motors/i], ["LNBB", /Loterie nationale du B[ée]nin/i], ["SDSC", new RegExp(`(?:Africa Global Logistics|\\bAGL\\b) ${CI}`, "i")], ["FTSC", /\bFiltisac\b/i],
  ["CABC", /\bSicable\b/i], ["UNXC", /\bUniwax\b/i], ["STBC", /\bSitab\b/i], ["NEIC", /NEI-CEDA/i], ["PRSC", /Tractafric/i], ["ABJC", /Servair Abidjan/i],
  ["BNBC", /\bBernab[ée]\b/i], ["SAFC", /\bSAFCA\b/], ["SIVC", /\bErium\b/i], ["STAC", /\bSETAO\b/], ["SICC", /\bSicor\b/i], ["SMBC", /\bSMB CI\b/i],
];

export const MACRO = /taux directeur|politique mon[ée]taire|\binflation\b|\bPIB\b|croissance [ée]conomique|loi de finances|budget (?:de l.[ÉE]tat|20\d\d)|eurobond|emprunt obligataire|appel public [àa] l.[ée]pargne|notation souveraine|Moody.s|\bFitch\b|\bS&P\b|\bFMI\b|Banque mondiale|dette publique|r[ée]serves de change|balance commerciale/i;
export const GEOPOLITIQUE = /(?<![A-Za-zÀ-ÿ])[ée]lections?\b|pr[ée]sidentielle|l[ée]gislatives|coup d.[ÉE]tat|putsch|sanctions?\b|\bCEDEAO\b|\bAES\b|Alliance des [ÉE]tats du Sahel|transition politique|fronti[èe]res?\b|attaque|terroris|jihadis|accord de paix|droits de douane|r[ée]f[ée]rendum/i;

// annonces administratives des institutions (marchés publics, recrutements, discipline bancaire) : jamais des événements
export const EXCLUS = /appel d.offres|d[ée]pouillement|prestataire|recrut|avis (?:de|d.)|manifestation d.int[ée]r[êe]t|s[ée]lection d|disciplinaire|p[ée]cuniaire|stage|bourse d.[ée]tudes|concours/i;
// pour une société, seuls les faits qui touchent sa valeur ou sa cotation
export const FAIT_SOCIETE = /r[ée]sultat|b[ée]n[ée]fice|chiffre d.affaires|dividende|acqui[eè]r|acquisition|rachat|cession|fusion|\bOP[VAE]\b|introduction|entr[ée]e [àa] la BRVM|cotation|augmentation de capital|emprunt|obligat|hausse|baisse|rebond|recul|bondi|chute|plonge|envole|performance|perte|\bPNB\b|produit net|semaine \d+|s[ée]ance|assembl[ée]e g[ée]n[ée]rale|nomination|nouveau (?:DG|directeur)|notation|licence|investi|milliards?|\d+ ?%/i;

/** Sociétés cotées citées dans un titre. */
export function societesCitees(titre) {
  const syms = SOCIETES.filter(([, r]) => r.test(titre)).map(([s]) => s);
  if (/Bank of Africa|\bBOA\b/.test(titre)) for (const [s, pays] of BOA) if (pays.test(titre)) syms.push(s);
  return [...new Set(syms)];
}

/** Classe un article en événement de contexte, ou null s'il n'en est pas un. */
export function evenementDe(a) {
  if (!a.date || !a.titre) return null;
  const base = { date: a.date.slice(0, 10), titre: a.titre, detail: "Titre de presse repéré automatiquement.", source: a.source, lien: a.lien, auto: true };
  if (EXCLUS.test(a.titre)) return null;
  const syms = societesCitees(a.titre);
  if (syms.length) return FAIT_SOCIETE.test(a.titre) ? { ...base, categorie: "micro", symboles: syms } : null;
  if (a.region !== "UEMOA") return null;          // macro et géopolitique : zone UEMOA seulement
  if (MACRO.test(a.titre)) return { ...base, categorie: "macro" };
  if (GEOPOLITIQUE.test(a.titre)) return { ...base, categorie: "geopolitique" };
  return null;
}

const semaine = (date) => Math.floor(Date.parse(`${date}T00:00:00Z`) / (7 * JOUR));
/** Sources par ordre de fiabilité : on garde la meilleure quand plusieurs titres parlent de la même semaine. */
const RANG = ["BCEAO", "UEMOA", "BRVM", "Sika Finance", "Financial Afrik", "Lefaso.net", "Jeune Afrique"];
const rang = (e) => { const i = RANG.indexOf(e.source); return i < 0 ? RANG.length : i; };

/**
 * Fusionne les événements déjà connus et ceux des nouveaux articles, sans doublon, en limitant le bruit :
 * au plus un événement par société et par jour, et un par semaine pour la macroéconomie et la géopolitique.
 */
export function fusionner(anciens, articles, maintenant = Date.now()) {
  const limite = new Date(maintenant - CONSERVATION_JOURS * JOUR).toISOString().slice(0, 10);
  const candidats = [...anciens, ...articles.map(evenementDe).filter(Boolean)]
    .filter((e) => e.date >= limite && Date.parse(e.date) <= maintenant + JOUR)
    .sort((a, b) => rang(a) - rang(b) || a.date.localeCompare(b.date));
  const liens = new Set(), places = new Set(), gardes = [];
  for (const e of candidats) {
    if (liens.has(e.lien)) continue;
    const cles = e.categorie === "micro" ? e.symboles.map((s) => `micro|${s}|${e.date}`) : [`${e.categorie}|${semaine(e.date)}`];
    if (cles.every((c) => places.has(c))) continue;
    cles.forEach((c) => places.add(c)); liens.add(e.lien); gardes.push(e);
  }
  return gardes.sort((a, b) => b.date.localeCompare(a.date));
}
