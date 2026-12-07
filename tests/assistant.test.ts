// Tests du cœur de l'assistant, avec un faux client Gemini (aucun appel réel, aucune clé nécessaire).
// Lancer : npm run test:assistant
import { test } from "node:test";
import assert from "node:assert/strict";
import { DemandeInvalide, Limiteur, MODELE_PAR_DEFAUT, repondre, valider } from "../supabase/functions/assistant/coeur.ts";

type Requete = Record<string, any>;
function fauxClient(morceaux: Array<string | undefined>, options: { erreur?: boolean } = {}) {
  const requetes: Requete[] = [];
  const client = {
    models: {
      async generateContentStream(params: Requete) {
        requetes.push(params);
        return (async function* () {
          for (const texte of morceaux) yield { text: texte };
          if (options.erreur) throw new Error("panne réseau");
        })();
      },
    },
  };
  return { client: client as any, requetes };
}
const lire = async (flux: ReadableStream<Uint8Array>) => new Response(flux).text();

test("valide un historique correct et retire un message d'accueil initial", () => {
  const m = valider({ messages: [{ role: "assistant", content: "Bonjour" }, { role: "user", content: "  Qu'est-ce que la BRVM ?  " }] });
  assert.deepEqual(m, [{ role: "user", content: "Qu'est-ce que la BRVM ?" }]);
});

test("refuse les demandes mal formées", () => {
  for (const corps of [null, {}, { messages: [] }, { messages: [{ role: "system", content: "x" }] }, { messages: [{ role: "user", content: "   " }] },
    { messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }] }, { messages: [{ role: "user", content: "x".repeat(1001) }] }]) {
    assert.throws(() => valider(corps), DemandeInvalide);
  }
});

test("ne garde que les 12 derniers messages", () => {
  const messages = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `m${i}` }));
  messages.push({ role: "user", content: "dernier" });
  const m = valider({ messages });
  assert.ok(m.length <= 12);
  assert.equal(m[0]!.role, "user");
  assert.equal(m.at(-1)!.content, "dernier");
});

test("limite le nombre de questions par adresse", () => {
  const l = new Limiteur(3, 1000);
  assert.deepEqual([1, 2, 3, 4].map(() => l.autoriser("ip", 0)), [true, true, true, false]);
  assert.equal(l.autoriser("autre", 0), true);
  assert.equal(l.autoriser("ip", 1500), true);       // la fenêtre est passée
});

test("transmet la réponse au fil de l'eau, avec consignes et base de connaissances à chaque question", async () => {
  const { client, requetes } = fauxClient(["La BRVM est ", "la bourse commune ", "de l'UEMOA."]);
  const historique = [{ role: "user", content: "Bonjour" }, { role: "assistant", content: "Bonjour !" }, { role: "user", content: "BRVM ?" }] as const;
  const texte = await lire(repondre(client, "BASE-DE-TEST", [...historique]));
  assert.equal(texte, "La BRVM est la bourse commune de l'UEMOA.");
  const r = requetes[0]!;
  assert.equal(r.model, MODELE_PAR_DEFAUT);
  assert.match(r.config.systemInstruction, /ne recommandes jamais d'acheter/);
  assert.match(r.config.systemInstruction, /BASE-DE-TEST/);
  assert.deepEqual(r.contents.map((c: Requete) => c.role), ["user", "model", "user"]);
  assert.equal(r.contents[2].parts[0].text, "BRVM ?");
});

test("utilise le modèle choisi", async () => {
  const { client, requetes } = fauxClient(["ok"]);
  await lire(repondre(client, "", [{ role: "user", content: "x" }], "gemini-autre"));
  assert.equal(requetes[0]!.model, "gemini-autre");
});

test("répond poliment si la réponse est bloquée ou vide", async () => {
  const { client } = fauxClient([undefined]);
  assert.match(await lire(repondre(client, "", [{ role: "user", content: "x" }])), /contact\.html/);
});

test("signale une panne sans casser la réponse déjà affichée", async () => {
  const { client } = fauxClient(["Début de réponse"], { erreur: true });
  const texte = await lire(repondre(client, "", [{ role: "user", content: "x" }]));
  assert.ok(texte.startsWith("Début de réponse"));
  assert.match(texte, /problème momentané/);
});
