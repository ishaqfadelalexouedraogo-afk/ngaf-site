import { test } from "node:test";
import assert from "node:assert/strict";
import { anneesPourDoubler, lireMontant, moisPourObjectif, simuler, versementNecessaire } from "../src/lib/simulation.ts";

const proche = (a: number, b: number, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test("sans rendement, le capital égale les versements", () => {
  const r = simuler({ capitalInitial: 100_000, versementMensuel: 10_000, dureeAnnees: 5, tauxAnnuel: 0 });
  assert.equal(r.length, 6);
  proche(r.at(-1)!.capital, 100_000 + 60 * 10_000);
  proche(r.at(-1)!.verse, 700_000);
});

test("un capital seul suit les intérêts composés annuels", () => {
  const r = simuler({ capitalInitial: 1_000_000, versementMensuel: 0, dureeAnnees: 10, tauxAnnuel: 6 });
  proche(r.at(-1)!.capital, 1_000_000 * 1.06 ** 10);
});

test("versements mensuels : valeur acquise d'une suite de versements en début de mois", () => {
  const r = simuler({ capitalInitial: 0, versementMensuel: 25_000, dureeAnnees: 10, tauxAnnuel: 6 });
  const i = 1.06 ** (1 / 12) - 1, n = 120;
  proche(r.at(-1)!.capital, 25_000 * ((1 + i) ** n - 1) / i * (1 + i));
});

test("les frais réduisent le rendement", () => {
  const sans = simuler({ capitalInitial: 1_000_000, versementMensuel: 0, dureeAnnees: 10, tauxAnnuel: 6 }).at(-1)!.capital;
  const avec = simuler({ capitalInitial: 1_000_000, versementMensuel: 0, dureeAnnees: 10, tauxAnnuel: 6, fraisAnnuels: 1 }).at(-1)!.capital;
  proche(avec, 1_000_000 * 1.05 ** 10);
  assert.ok(avec < sans);
});

test("un rendement négatif fait perdre de l'argent", () => {
  const r = simuler({ capitalInitial: 1_000_000, versementMensuel: 0, dureeAnnees: 3, tauxAnnuel: -10 });
  assert.ok(r.at(-1)!.capital < 1_000_000);
});

test("durée de doublement", () => {
  proche(anneesPourDoubler(7.2), 9.97, 0.05);
  assert.equal(anneesPourDoubler(0), Infinity);
});

test("versement nécessaire pour un objectif : on retombe sur l'objectif", () => {

  const p = { capitalInitial: 100000, versementMensuel: 0, dureeAnnees: 10, tauxAnnuel: 6, fraisAnnuels: 1 };
  const m = versementNecessaire(p, 5_000_000);
  const fin = simuler({ ...p, versementMensuel: m }).at(-1)!;
  assert.ok(Math.abs(fin.capital - 5_000_000) < 1);
  assert.equal(versementNecessaire({ ...p, tauxAnnuel: 0, fraisAnnuels: 0, capitalInitial: 0 }, 1_200_000), 10_000);
  assert.equal(versementNecessaire(p, 50_000), 0);
});

test("mois pour atteindre un objectif", () => {

  const p = { capitalInitial: 0, versementMensuel: 10000, dureeAnnees: 1, tauxAnnuel: 0 };
  assert.equal(moisPourObjectif(p, 120000), 12);
  assert.equal(moisPourObjectif({ ...p, versementMensuel: 0 }, 1), null);
});

test("lecture des montants tapés librement", () => {

  assert.equal(lireMontant("150 000"), 150000);
  assert.equal(lireMontant("1.250.000 FCFA"), 1250000);
  assert.equal(lireMontant("150 000"), 150000);
  assert.equal(lireMontant(""), 0);
});
