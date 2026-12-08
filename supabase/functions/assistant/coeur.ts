// Cœur de l'assistant : vérifie la demande, interroge Gemini (Google AI Studio) et renvoie la réponse
// au fil de l'eau. Indépendant de Deno pour pouvoir être testé avec Node (tests/assistant.test.ts).
import type { GoogleGenAI } from "@google/genai";
import { CONSIGNES } from "./consignes.ts";

/** Modèle Gemini utilisé par défaut ; modifiable avec le secret GEMINI_MODELE. */
export const MODELE_PAR_DEFAUT = "gemini-3.8-flash";
const MAX_MESSAGES = 12;          // historique conservé (6 échanges)
const MAX_CARACTERES = 1000;      // longueur maximale d'un message du visiteur

export type Echange = { role: "user" | "assistant"; content: string };

export class DemandeInvalide extends Error {}

/** Vérifie et nettoie l'historique envoyé par le navigateur. */
export function valider(corps: unknown): Echange[] {
  const messages = (corps as { messages?: unknown })?.messages;
  if (!Array.isArray(messages) || messages.length === 0) throw new DemandeInvalide("Aucun message.");
  const propres = messages.slice(-MAX_MESSAGES).map((m) => {
    const { role, content } = (m ?? {}) as { role?: unknown; content?: unknown };
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") throw new DemandeInvalide("Message mal formé.");
    const texte = content.trim();
    if (!texte) throw new DemandeInvalide("Message vide.");
    if (role === "user" && texte.length > MAX_CARACTERES) throw new DemandeInvalide(`Message trop long (${MAX_CARACTERES} caractères au plus).`);
    return { role, content: texte.slice(0, 4000) } as Echange;
  });
  while (propres[0]?.role === "assistant") propres.shift();   // la conversation commence par le visiteur
  if (propres.at(-1)?.role !== "user") throw new DemandeInvalide("Le dernier message doit venir du visiteur.");
  return propres;
}

/** Limite simple par adresse : au plus `max` questions par fenêtre glissante. */
export class Limiteur {
  private visites = new Map<string, number[]>();
  private max: number;
  private fenetreMs: number;
  constructor(max = 20, fenetreMs = 10 * 60_000) { this.max = max; this.fenetreMs = fenetreMs; }
  autoriser(cle: string, maintenant = Date.now()): boolean {
    const recentes = (this.visites.get(cle) ?? []).filter((t) => maintenant - t < this.fenetreMs);
    if (recentes.length >= this.max) { this.visites.set(cle, recentes); return false; }
    recentes.push(maintenant);
    this.visites.set(cle, recentes);
    if (this.visites.size > 5000) this.visites.clear();     // garde-fou mémoire
    return true;
  }
}

const REPLI = "Je ne peux pas répondre à cette demande. Pour toute question, vous pouvez [nous écrire](contact.html).";
const PANNE = "\n\nL'assistant rencontre un problème momentané. Réessayez dans un instant, ou [écrivez-nous](contact.html).";

/** Interroge Gemini et renvoie un flux de texte (la réponse s'affiche au fur et à mesure). */
export function repondre(client: GoogleGenAI, connaissances: string, messages: Echange[], modele = MODELE_PAR_DEFAUT): ReadableStream<Uint8Array> {
  const encodeur = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controleur) {
      let ecrit = false;
      try {
        const flux = await client.models.generateContentStream({
          model: modele,
          // Gemini nomme « model » les réponses de l'assistant
          contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
          config: {
            // chaque question est traitée avec les consignes de NGAF et toute la base de connaissances du site
            systemInstruction: `${CONSIGNES}\n\nBase de connaissances du site (à jour) :\n\n${connaissances}`,
            maxOutputTokens: 2000,
          },
        });
        for await (const morceau of flux) {
          const texte = morceau.text;
          if (texte) { ecrit = true; controleur.enqueue(encodeur.encode(texte)); }
        }
        // réponse bloquée par les filtres de sécurité de Google, ou vide : réponse polie
        if (!ecrit) controleur.enqueue(encodeur.encode(REPLI));
      } catch (erreur) {
        console.error("assistant :", erreur instanceof Error ? erreur.message : erreur);
        controleur.enqueue(encodeur.encode(ecrit ? PANNE : PANNE.trim()));
      } finally {
        controleur.close();
      }
    },
  });
}
