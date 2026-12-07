// Recherche simple de la fiche la plus proche d'une question (mode sans IA de l'assistant).
export type Fiche = { titre: string; texte: string; lien: string; libelle: string; mots: string };

const VIDES = new Set("a au aux avec ce ces c cela comment d dans de des du elle en est et etre il je j l la le les leur lui ma me mes mon ne nos notre nous on ou par pas pour qu que quel quelle quels quelles qui sa se ses son sur ta te tes ton tu un une vos votre vous y est-ce quoi faut peux puis-je sont fait faire".split(" "));

export const mots = (s: string): string[] =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").split(" ")
    .filter((m) => m.length > 1 && !VIDES.has(m)).map((m) => (m.length > 4 ? m.replace(/(es|s|x)$/, "") : m));

/** Renvoie les fiches classées par pertinence (titre compté trois fois plus que le texte). */
export function chercher(question: string, fiches: Fiche[], max = 2): Fiche[] {
  const q = new Set(mots(question));
  if (!q.size) return [];
  return fiches
    .map((f) => {
      const titre = new Set(mots(f.titre)), corps = new Set(mots(`${f.texte} ${f.mots}`));
      let score = 0;
      for (const m of q) score += titre.has(m) ? 3 : corps.has(m) ? 1 : 0;
      return { f, score: score / Math.sqrt(titre.size + 2) };
    })
    .filter((r) => r.score >= 0.6)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((r) => r.f);
}
