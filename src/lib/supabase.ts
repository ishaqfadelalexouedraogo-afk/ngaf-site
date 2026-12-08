// Client Supabase partagé (connexion des membres et espace membre).
// Renvoie null tant que la base n'est pas configurée (variables PUBLIC_SUPABASE_*).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

export function supabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = (import.meta.env.PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
  const cle = (import.meta.env.PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  client = url && cle
    ? createClient(url, cle, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } })
    : null;
  return client;
}

/** Indique, sans charger Supabase, si une session de membre est enregistrée dans ce navigateur. */
export function sessionEnregistree(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) ?? "")) return true;
  } catch { /* stockage indisponible */ }
  return false;
}
