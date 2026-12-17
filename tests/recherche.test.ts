import { test } from "node:test";
import assert from "node:assert/strict";
import { chercherSite, normaliser, type Entree } from "../src/lib/recherche-site.ts";

const index: Entree[] = [
  { t: "Sonatel (SNTS)", u: "societe-snts.html", c: "Société", k: "SNTS Télécommunications Sénégal" },
  { t: "Société Générale Côte d'Ivoire (SGBC)", u: "societe-sgbc.html", c: "Société", k: "SGBC Finances" },
  { t: "Dividende", u: "glossaire.html#dividende", c: "Glossaire", d: "La part du bénéfice versée aux actionnaires." },
  { t: "Marchés", u: "marches.html", c: "Page" },
  { t: "Inflation et taux directeur de la BCEAO", u: "analyse-x.html", c: "Analyse", d: "Le taux de la BCEAO baisse." },
];

test("normaliser retire accents et ponctuation", () => {
  assert.equal(normaliser("  Côte d'Ivoire ! "), "cote d ivoire");
});

test("trouve une société par son nom, son symbole ou son pays, sans accents", () => {
  assert.equal(chercherSite("sonatel", index)[0]?.u, "societe-snts.html");
  assert.equal(chercherSite("snts", index)[0]?.u, "societe-snts.html");
  assert.equal(chercherSite("senegal", index)[0]?.u, "societe-snts.html");
  assert.equal(chercherSite("cote ivoire", index)[0]?.u, "societe-sgbc.html");
});

test("recherche par début de mot, tous les mots exigés", () => {
  assert.equal(chercherSite("divid", index)[0]?.u, "glossaire.html#dividende");
  assert.deepEqual(chercherSite("sonatel dividende", index), []);
  assert.deepEqual(chercherSite("onatel", index), []);
  assert.deepEqual(chercherSite("   ", index), []);
});

test("le titre compte plus que la description", () => {
  const r = chercherSite("bceao", index);
  assert.equal(r[0]?.u, "analyse-x.html");
  assert.equal(chercherSite("marches", index)[0]?.c, "Page");
});
