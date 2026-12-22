// Lecture des flux RSS de l'actualité économique et classement UEMOA / Afrique.
import { test } from "node:test";
import assert from "node:assert/strict";
import { classer, decoder, lireFlux } from "../scripts/maj-actualites.mjs";

const RSS = `<?xml version="1.0"?><rss><channel><title>Exemple</title>
<item><title><![CDATA[BOA Mali : bénéfice en hausse de 27&nbsp;%]]></title><link>https://exemple.org/a</link><pubDate>Tue, 08 Dec 2026 08:18:00 +0000</pubDate></item>
<item><title>Kenya : la Bourse de Nairobi accueille un ETF</title><link>http://exemple.org/b</link><pubDate>Tue, 08 Dec 2026 09:51:41 +0000</pubDate></item>
<item><title>Match de football à Ouagadougou</title><link>https://exemple.org/c</link></item>
<item><title>Sans lien</title></item>
</channel></rss>`;

test("lit les articles d'un flux RSS, en HTTPS", () => {
  const a = lireFlux(RSS, { nom: "Exemple", theme: "Finance" });
  assert.equal(a.length, 3);
  assert.equal(a[0].titre, "BOA Mali : bénéfice en hausse de 27 %");
  assert.equal(a[0].date, "2026-12-08T08:18:00.000Z");
  assert.equal(a[1].lien, "https://exemple.org/b");
});

test("un flux généraliste ne garde que l'économie", () => {
  const a = lireFlux(RSS, { nom: "Généraliste", theme: "Afrique", economie: true });
  assert.deepEqual(a.map((x: { titre: string }) => x.titre), ["BOA Mali : bénéfice en hausse de 27 %", "Kenya : la Bourse de Nairobi accueille un ETF"]);
});

test("classe les titres UEMOA ou Afrique", () => {
  assert.deepEqual(classer("BOA Mali : bénéfice en hausse", "Sika Finance"), { region: "UEMOA", pays: ["Mali"] });
  assert.deepEqual(classer("BCEAO : les réserves de change progressent", "Sika Finance"), { region: "UEMOA", pays: [] });
  assert.equal(classer("Kenya : la Bourse de Nairobi accueille un ETF", "Financial Afrik").region, "Afrique");
});

test("décode les entités HTML", () => {
  assert.equal(decoder("Syst&#232;me &amp; qualit&#233; &laquo;&nbsp;ISO&nbsp;&raquo;"), "Système & qualité « ISO »");
});

import { casseNormale } from "../scripts/maj-actualites.mjs";
import { evenementDe, fusionner, societesCitees } from "../scripts/contexte-auto.mjs";

test("titre tout en majuscules remis en casse normale, sigles et pays conservés", () => {
  assert.equal(casseNormale("BRIDGE BANK GROUP CÔTE D’IVOIRE FAIT SON ENTRÉE À LA BRVM"), "Bridge Bank Group Côte d’Ivoire fait son entrée à la BRVM");
  assert.equal(casseNormale("La BRVM recrute"), "La BRVM recrute");
});

const art = (titre: string, extra = {}) => ({ titre, date: "2026-12-08T09:00:00.000Z", lien: `https://ex.org/${encodeURIComponent(titre)}`, source: "Sika Finance", region: "UEMOA", ...extra });

test("sociétés cotées reconnues dans les titres, sans confusion de pays", () => {
  assert.deepEqual(societesCitees("Télécoms : Sonatel acquiert 35 % de Comium Gambia"), ["SNTS"]);
  assert.deepEqual(societesCitees("BOA Mali consolide ses performances"), ["BOAM"]);
  assert.deepEqual(societesCitees("L'OPV de Coris Bank Bénin freine le marché"), []);
  assert.deepEqual(societesCitees("Orange Côte d'Ivoire publie ses résultats"), ["ORAC"]);
  assert.deepEqual(societesCitees("Orange Mali lance une offre"), []);
});

test("classement en événements de contexte", () => {
  assert.equal(evenementDe(art("Sonatel acquiert 35 % de Comium Gambia"))?.categorie, "micro");
  assert.equal(evenementDe(art("Sonatel réaffirme son engagement auprès des familles")), null);
  assert.equal(evenementDe(art("BCEAO : le taux directeur maintenu à 3,25 %"))?.categorie, "macro");
  assert.equal(evenementDe(art("Présidentielle au Togo : les résultats proclamés"))?.categorie, "geopolitique");
  assert.equal(evenementDe(art("Sénégal : SunuChampions lance la sélection de 15 champions")), null);
  assert.equal(evenementDe(art("Sélection d'un prestataire pour le nettoyage des immeubles", { source: "BCEAO" })), null);
  assert.equal(evenementDe(art("Kenya : nouvelle élection présidentielle", { region: "Afrique" })), null);
  assert.equal(evenementDe(art("Sans date", { date: null })), null);
});

test("fusion : historique conservé, pas de doublon, une seule macro par semaine", () => {
  const maintenant = Date.parse("2026-12-10T00:00:00Z");
  const ancien = { ...evenementDe(art("BCEAO : réserves de change en hausse", { source: "BCEAO" }))!, date: "2026-11-02" };
  const r = fusionner([ancien], [
    art("BCEAO : le taux directeur maintenu"), art("FMI : la croissance du Sénégal révisée", { date: "2026-12-09T08:00:00.000Z" }),
    art("Sonatel : bénéfice en hausse de 10 %"), art("Sonatel : bénéfice en hausse de 10 %"),
  ], maintenant);
  assert.equal(r.filter((e) => e.categorie === "macro").length, 2);   // novembre (conservé) + une pour la semaine du 7 décembre
  assert.equal(r.filter((e) => e.categorie === "micro").length, 1);
  assert.ok(r.some((e) => e.date === "2026-11-02"));
  assert.equal(fusionner([{ ...ancien, date: "2025-01-01" }], [], maintenant).length, 0);  // plus de 400 jours : oublié
});
