// Recherche dans tout le site : index construit à la publication, recherche faite dans le navigateur.
export type Entree = { t: string; u: string; c: Categorie; d?: string; k?: string; ext?: boolean };
export type Categorie = "Page" | "Société" | "Analyse" | "Glossaire" | "Guide" | "Formation" | "Actualité" | "Question";

/** Minuscules, sans accents ni ponctuation. */
export const normaliser = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

const ORDRE: Record<Categorie, number> = { Page: 0, Société: 1, Analyse: 2, Guide: 3, Formation: 4, Glossaire: 5, Question: 6, Actualité: 7 };

/**
 * Chaque mot tapé doit se retrouver (au début d'un mot) dans le titre, les mots-clés ou la description.
 * Le titre compte davantage ; un titre qui commence par la recherche passe en tête.
 */
export function chercherSite(requete: string, index: Entree[], max = 12): Entree[] {
  const q = normaliser(requete).split(" ").filter(Boolean);
  if (!q.length) return [];
  const res: { e: Entree; s: number }[] = [];
  for (const e of index) {
    const titre = ` ${normaliser(e.t)}`, reste = ` ${normaliser(`${e.k ?? ""} ${e.d ?? ""}`)}`;
    let s = 0, ok = true;
    for (const m of q) {
      if (titre.includes(` ${m}`)) s += 3;
      else if (reste.includes(` ${m}`)) s += 1;
      else { ok = false; break; }
    }
    if (!ok) continue;
    if (titre.startsWith(` ${q.join(" ")}`)) s += 2;
    res.push({ e, s });
  }
  return res.sort((a, b) => b.s - a.s || ORDRE[a.e.c] - ORDRE[b.e.c] || a.e.t.localeCompare(b.e.t, "fr")).slice(0, max).map((r) => r.e);
}
