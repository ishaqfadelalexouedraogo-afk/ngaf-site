// Fonction Supabase « assistant » (Deno). Garde la clé Google AI Studio (Gemini) côté serveur.
// Déploiement et réglages : voir README, section « Assistant IA ».
import { GoogleGenAI } from "@google/genai";
import { DemandeInvalide, Limiteur, MODELE_PAR_DEFAUT, repondre, valider } from "./coeur.ts";

const SITE_URL = (Deno.env.get("SITE_URL") ?? "").replace(/\/?$/, "/");
// origines autorisées à appeler l'assistant (le site publié, et éventuellement un aperçu), séparées par des virgules
const ORIGINES = (Deno.env.get("ORIGINES_AUTORISEES") ?? new URL(SITE_URL).origin).split(",").map((o) => o.trim()).filter(Boolean);

const client = new GoogleGenAI({ apiKey: Deno.env.get("GEMINI_API_KEY") ?? "" });   // clé créée dans Google AI Studio
const MODELE = Deno.env.get("GEMINI_MODELE") || MODELE_PAR_DEFAUT;
const limiteur = new Limiteur(20, 10 * 60_000);
const limiteurGlobal = new Limiteur(400, 60 * 60_000);   // plafond général contre les abus

let cache: { texte: string; expire: number } | undefined;
async function connaissances(): Promise<string> {
  if (cache && cache.expire > Date.now()) return cache.texte;
  const reponse = await fetch(new URL("assistant-connaissances.txt", SITE_URL));
  if (!reponse.ok) throw new Error(`base de connaissances introuvable (${reponse.status})`);
  cache = { texte: await reponse.text(), expire: Date.now() + 10 * 60_000 };
  return cache.texte;
}

Deno.serve(async (req) => {
  const origine = req.headers.get("Origin") ?? "";
  const autorisee = ORIGINES.includes(origine);
  const entetes = {
    "Access-Control-Allow-Origin": autorisee ? origine : ORIGINES[0] ?? "",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, apikey, authorization, x-client-info",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: entetes });
  if (req.method !== "POST") return new Response("Méthode non autorisée", { status: 405, headers: entetes });
  if (!autorisee) return new Response("Origine non autorisée", { status: 403, headers: entetes });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "inconnue";
  if (!limiteur.autoriser(ip) || !limiteurGlobal.autoriser("tous")) {
    return new Response("Vous avez posé beaucoup de questions en peu de temps. Réessayez dans quelques minutes.", { status: 429, headers: entetes });
  }

  try {
    const messages = valider(await req.json().catch(() => null));
    const flux = repondre(client, await connaissances(), messages, MODELE);
    return new Response(flux, { headers: { ...entetes, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (erreur) {
    if (erreur instanceof DemandeInvalide) return new Response(erreur.message, { status: 400, headers: entetes });
    console.error("assistant :", erreur);
    return new Response("L'assistant est momentanément indisponible.", { status: 503, headers: entetes });
  }
});
