// Mise en forme des nombres et des listes
const LETTRES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf", "vingt"];

/** Écrit un petit nombre en toutes lettres (« 8 » → « huit »), sinon en chiffres. */
export const enLettres = (n: number): string => LETTRES[n] ?? String(n);

/** Met la première lettre en majuscule. */
export const majuscule = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Trie des entrées de contenu selon leur champ « ordre ». */
export const parOrdre = <T extends { data: { ordre: number } }>(a: T, b: T): number => a.data.ordre - b.data.ordre;
