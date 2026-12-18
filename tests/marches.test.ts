// Lecture d'un vrai Bulletin officiel de la cote (BRVM, 4 décembre 2026), converti en texte.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireBulletin, lireCote } from "../scripts/maj-marches.mjs";

const texte = readFileSync(new URL("./fixtures/boc-20261204.txt", import.meta.url), "utf8");
const b = lireBulletin(texte, "https://www.brvm.org/sites/default/files/boc_20261204_2.pdf");

test("date et numéro du bulletin", () => {
  assert.equal(b.date, "2026-12-04");
  assert.equal(b.numero, 232);
});

test("indices principaux", () => {
  assert.deepEqual(b.indices.map((i: { nom: string }) => i.nom), ["BRVM Composite", "BRVM 30", "BRVM Prestige", "BRVM Principal"]);
  assert.deepEqual(b.indices[0], { nom: "BRVM Composite", valeur: 488.53, variationJour: 0.6, variationAnnuelle: 41.3 });
  assert.equal(b.indices[2].variationAnnuelle, 26.83);
});

test("capitalisation et indices sectoriels", () => {
  assert.deepEqual(b.capitalisation, { actions: 19157757864580, obligations: 13442234594668 });
  assert.equal(b.sectoriels.length, 7);
  const conso = b.sectoriels.find((s: { nom: string }) => s.nom === "Consommation discrétionnaire");
  assert.equal(conso?.variationAnnuelle, -8.43);
});

test("refuse un texte qui n'est pas un bulletin", () => {
  assert.throws(() => lireBulletin("bonjour", "x"));
});

test("cote complète : les 48 sociétés et leurs chiffres", () => {
  const cote = lireCote(texte);
  const titre = (sym: string) => { const t = cote.find((s: { symbole: string }) => s.symbole === sym); assert.ok(t, sym); return t; };
  assert.equal(cote.length, 48);
  const snts = titre("SNTS");
  assert.deepEqual(
    { nom: snts.nom, pays: snts.pays, secteur: snts.secteur, cours: snts.cours, jour: snts.variationJour, volume: snts.volume, an: snts.variationAnnuelle, div: snts.dividende, date: snts.dateDividende, rdt: snts.rendement, per: snts.per },
    { nom: "SONATEL SN", pays: "Sénégal", secteur: "Télécommunications", cours: 4100, jour: 0.49, volume: 86244, an: 56.97, div: 174, date: "2026-05-26", rdt: 4.24, per: 9.91 },
  );
  // nom sur deux lignes, pays déduit du symbole
  const sgbc = titre("SGBC");
  assert.equal(sgbc.nom, "SOCIETE GENERALE COTE D'IVOIRE");
  assert.equal(sgbc.pays, "Côte d'Ivoire");
  // dividende écrit « ,92 » et rendement collé au PER
  assert.equal(titre("ETIT").dividende, 0.92);
  assert.equal(titre("SDSC").per, 169.9);
  // cotation suspendue : le cours de référence est repris
  const sicc = titre("SICC");
  assert.equal(sicc.suspendu, true);
  assert.equal(sicc.cours, 8400);
});

test("un montant coupé sur deux lignes complète la valeur, pas le nom (bulletin du 14 déc. 2026)", () => {
  const cote = lireCote(readFileSync(new URL("./fixtures/boc-20261214.txt", import.meta.url), "utf8"));
  assert.equal(cote.length, 48);
  const snts = cote.find((s: { symbole: string }) => s.symbole === "SNTS");
  assert.ok(snts);
  assert.equal(snts.nom, "SONATEL SN");
  assert.equal(snts.valeur, 1394374965);
  assert.equal(snts.volume, 357562);
  assert.ok(cote.every((s: { nom: string }) => !/\d/.test(s.nom)));
});
