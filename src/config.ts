// Réglages du site. Les valeurs viennent des variables d'environnement
// (voir .env.example) pour ne rien coder en dur.
const env = import.meta.env;

export const SITE = {
  nom: "NextGen Africa Finance",
  signature: "Connect. Empower. Transform.",
  ville: "Ouagadougou, Burkina Faso",
  associes: 14,
  paysUemoa: 8,
  contact: {
    email: (env.PUBLIC_CONTACT_EMAIL ?? "").trim(),
    whatsapp: (env.PUBLIC_CONTACT_WHATSAPP ?? "").replace(/\D/g, ""),
  },
  // adresse de la fonction de l'assistant IA (vide : l'assistant n'apparaît pas)
  assistant: (env.PUBLIC_ASSISTANT_URL ?? "").trim(),
  // mesure d'audience anonyme (Worker « collecte » sur Cloudflare) ; mettre une valeur vide pour la couper
  mesure: env.PUBLIC_MESURE_URL === undefined ? "https://collecte.ishaqfadelalex-ouedraogo.workers.dev/e" : env.PUBLIC_MESURE_URL.trim(),
  supabase: {
    url: (env.PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/$/, ""),
    cle: (env.PUBLIC_SUPABASE_ANON_KEY ?? "").trim(),
  },
} as const;

export const NAVIGATION = [
  { href: "a-propos.html", label: "À propos" },
  // une seule entrée pour l'actualité de la sous-région et nos analyses ; des onglets relient les deux pages
  { href: "actualites.html", label: "Actualités & analyses", pages: ["actualites.html", "analyses.html"] },
  { href: "formations.html", label: "Formations" },
  { href: "entreprises.html", label: "Entreprises" },
  { href: "marches.html", label: "Marchés" },
  { href: "ressources.html", label: "Ressources" },
] as const;

// Objets du formulaire de contact : la même liste est imposée par la base de données
export const OBJETS_CONTACT = [
  { valeur: "formation", libelle: "Être prévenu de la prochaine formation" },
  { valeur: "ia", libelle: "Formation IA et finance" },
  { valeur: "entreprise", libelle: "Conseil pour mon entreprise" },
  { valeur: "atelier", libelle: "Atelier en entreprise" },
  { valeur: "partenariat", libelle: "Partenariat ou sponsoring" },
  { valeur: "autre", libelle: "Autre question" },
] as const;
