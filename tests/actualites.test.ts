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
