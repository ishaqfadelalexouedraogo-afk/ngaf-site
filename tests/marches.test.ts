// Lecture d'un vrai Bulletin officiel de la cote (BRVM, 4 décembre 2026), converti en texte.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireBulletin } from "../scripts/maj-marches.mjs";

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
