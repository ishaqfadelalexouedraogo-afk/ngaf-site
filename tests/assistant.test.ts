// Tests du cœur de l'assistant, avec un faux client Claude (aucun appel réel, aucune clé nécessaire).
// Lancer : npm run test:assistant
import { test } from "node:test";
import assert from "node:assert/strict";
import { DemandeInvalide, Limiteur, MODELE, repondre, valider } from "../supabase/functions/assistant/coeur.ts";

type Requete = Record<string, any>;
function fauxClient(morceaux: string[], options: { stop?: string; erreur?: boolean } = {}) {
  const requetes: Requete[] = [];
  const client = {
    beta: {
      messages: {
        stream(params: Requete) {
          requetes.push(params);
          return {
            async *[Symbol.asyncIterator]() {
              for (const texte of morceaux) yield { type: "content_block_delta", delta: { type: "text_delta", text: texte } };
              if (options.erreur) throw new Error("panne réseau");
            },
            async finalMessage() { return { stop_reason: options.stop ?? "end_turn" }; },
          };
        },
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

test("transmet la réponse au fil de l'eau, avec consignes, connaissances en cache et repli de sécurité", async () => {
  const { client, requetes } = fauxClient(["La BRVM est ", "la bourse commune ", "de l'UEMOA."]);
  const texte = await lire(repondre(client, "BASE-DE-TEST", [{ role: "user", content: "BRVM ?" }]));
  assert.equal(texte, "La BRVM est la bourse commune de l'UEMOA.");
  const r = requetes[0]!;
  assert.equal(r.model, MODELE);
  assert.equal(r.fallbacks, "default");
  assert.deepEqual(r.betas, ["server-side-fallback-2026-07-01"]);
  assert.match(r.system[0].text, /ne recommandes jamais d'acheter/);
  assert.match(r.system[1].text, /BASE-DE-TEST/);
  assert.deepEqual(r.system[1].cache_control, { type: "ephemeral" });
  assert.equal(r.thinking, undefined);               // Claude Opus 5.5 : réflexion toujours active, réglée par l'effort
});

test("répond poliment si le modèle refuse", async () => {
  const { client } = fauxClient([], { stop: "refusal" });
  assert.match(await lire(repondre(client, "", [{ role: "user", content: "x" }])), /contact\.html/);
});

test("signale une panne sans casser la réponse déjà affichée", async () => {
  const { client } = fauxClient(["Début de réponse"], { erreur: true });
  const texte = await lire(repondre(client, "", [{ role: "user", content: "x" }]));
  assert.ok(texte.startsWith("Début de réponse"));
  assert.match(texte, /problème momentané/);
});
