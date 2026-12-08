// Calcul du simulateur d'épargne : versements mensuels capitalisés à un taux annuel supposé constant.
// Purement pédagogique : aucun rendement n'est garanti dans la réalité.

export type Parametres = {
  capitalInitial: number;   // montant placé au départ (FCFA)
  versementMensuel: number; // montant ajouté chaque mois (FCFA)
  dureeAnnees: number;      // durée de placement
  tauxAnnuel: number;       // rendement annuel supposé, en % (ex. 6 pour 6 %)
  fraisAnnuels?: number;    // frais annuels supposés, en % (ex. 1)
};

export type Annee = { annee: number; verse: number; capital: number };

/** Capital fin d'année par année. Intérêts composés mensuellement, versements en début de mois. */
export function simuler(p: Parametres): Annee[] {
  const mois = Math.round(Math.max(0, p.dureeAnnees) * 12);
  const tauxNet = (p.tauxAnnuel - (p.fraisAnnuels ?? 0)) / 100;
  const r = Math.pow(1 + tauxNet, 1 / 12) - 1;          // taux mensuel équivalent
  let capital = Math.max(0, p.capitalInitial);
  let verse = capital;
  const resultat: Annee[] = [{ annee: 0, verse, capital }];
  for (let m = 1; m <= mois; m++) {
    capital += Math.max(0, p.versementMensuel);
    verse += Math.max(0, p.versementMensuel);
    capital *= 1 + r;
    if (m % 12 === 0 || m === mois) resultat.push({ annee: m / 12, verse, capital });
  }
  return resultat;
}

/** Durée nécessaire (en années) pour doubler un capital à un taux donné (règle exacte, pas la règle de 72). */
export const anneesPourDoubler = (tauxAnnuel: number): number => (tauxAnnuel > 0 ? Math.log(2) / Math.log(1 + tauxAnnuel / 100) : Infinity);

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
export const fcfa = (n: number): string => `${nf.format(Math.round(n))} FCFA`;

/** Taux mensuel équivalent, net de frais. */
const tauxMensuel = (p: Parametres) => Math.pow(1 + (p.tauxAnnuel - (p.fraisAnnuels ?? 0)) / 100, 1 / 12) - 1;

/**
 * Versement mensuel nécessaire pour atteindre un objectif au bout de la durée choisie
 * (mêmes hypothèses que simuler). 0 si le capital de départ suffit déjà.
 */
export function versementNecessaire(p: Parametres, objectif: number): number {
  const n = Math.round(Math.max(0, p.dureeAnnees) * 12);
  if (n === 0) return Infinity;
  const r = tauxMensuel(p);
  const croissance = Math.pow(1 + r, n);
  const reste = objectif - Math.max(0, p.capitalInitial) * croissance;
  if (reste <= 0) return 0;
  const facteur = Math.abs(r) < 1e-12 ? n : ((1 + r) * (croissance - 1)) / r;
  return reste / facteur;
}

/** Nombre de mois nécessaires pour atteindre l'objectif avec ces versements (null au-delà de maxAnnees). */
export function moisPourObjectif(p: Parametres, objectif: number, maxAnnees = 60): number | null {
  const r = tauxMensuel(p);
  let capital = Math.max(0, p.capitalInitial);
  if (capital >= objectif) return 0;
  for (let m = 1; m <= maxAnnees * 12; m++) {
    capital = (capital + Math.max(0, p.versementMensuel)) * (1 + r);
    if (capital >= objectif) return m;
  }
  return null;
}

/** Lit un montant tapé librement : « 150 000 », « 150.000 », « 150000 FCFA »… */
export const lireMontant = (texte: string): number => {
  const chiffres = texte.replace(/\D/g, "");
  return chiffres ? Math.min(Number(chiffres), 1e13) : 0;
};
