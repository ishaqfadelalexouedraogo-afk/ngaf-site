// Simulateur d'épargne : le graphique se construit dès qu'un montant est saisi,
// et se met à jour à chaque frappe.
import { anneesPourDoubler, fcfa, lireMontant, moisPourObjectif, simuler, versementNecessaire, type Annee } from "../lib/simulation";

const NS = "http://www.w3.org/2000/svg";
const el = <K extends keyof SVGElementTagNameMap>(nom: K, attrs: Record<string, string | number>) => {
  const n = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};
const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const compact = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Md` : v >= 1e6 ? `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : v >= 1e3 ? `${Math.round(v / 1e3)} k` : String(Math.round(v)));
const duree = (mois: number) => {
  const a = Math.floor(mois / 12), m = mois % 12;
  return [a && `${a} an${a > 1 ? "s" : ""}`, m && `${m} mois`].filter(Boolean).join(" et ") || "moins d'un mois";
};

/** Reformate un champ montant (« 150000 » → « 150 000 ») sans déplacer le curseur. */
function formaterMontant(champ: HTMLInputElement): void {
  const pos = champ.selectionStart ?? champ.value.length;
  const chiffresAvant = champ.value.slice(0, pos).replace(/\D/g, "").length;
  const v = lireMontant(champ.value);
  const texte = champ.value.replace(/\D/g, "") ? nf.format(v) : "";
  if (texte === champ.value) return;
  champ.value = texte;
  let i = 0, vus = 0;
  while (i < texte.length && vus < chiffresAvant) { if (/\d/.test(texte[i]!)) vus++; i++; }
  if (document.activeElement === champ) champ.setSelectionRange(i, i);
}

function dessiner(svg: SVGSVGElement, bulle: HTMLElement, annees: Annee[], objectif: number): void {
  svg.replaceChildren();
  const L = 640, H = 260, G = 56, D = 8, Hh = 14, B = 28;
  const donnees = annees.slice(1);
  const max = Math.max(...donnees.map((a) => a.capital), objectif, 1);
  const pas = (() => { const e = max / 5; const p = 10 ** Math.floor(Math.log10(e)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= e)!; })();
  const haut = Math.ceil(max / pas) * pas;
  const y = (v: number) => Hh + (1 - v / haut) * (H - Hh - B);
  for (let v = 0; v <= haut + 1; v += pas) {
    svg.append(el("line", { x1: G, x2: L - D, y1: y(v), y2: y(v), class: "simu-grille" }));
    const t = el("text", { x: G - 8, y: y(v) + 4, class: "simu-axe", "text-anchor": "end" }); t.textContent = compact(v); svg.append(t);
  }
  const largeur = (L - G - D) / donnees.length;
  const barre = Math.max(3, Math.min(28, largeur - 4));
  donnees.forEach((a, i) => {
    const cx = G + largeur * (i + 0.5), x = cx - barre / 2;
    const yVerse = y(Math.min(a.verse, a.capital)), yCap = y(a.capital), base = y(0);
    svg.append(el("rect", { x, y: yVerse, width: barre, height: Math.max(0, base - yVerse), class: "simu-barre-verse" }));
    if (a.capital > a.verse) svg.append(el("rect", { x, y: yCap, width: barre, height: Math.max(0, yVerse - yCap - 2), rx: 3, class: "simu-barre-gains" }));
    const cible = el("rect", { x: G + largeur * i, y: Hh, width: largeur, height: H - Hh - B, class: "simu-cible", tabindex: 0, role: "group", "aria-label": `Année ${a.annee} : ${fcfa(a.capital)}` });
    const montrer = () => {
      bulle.querySelector("strong")!.textContent = fcfa(a.capital);
      bulle.querySelector("span")!.textContent = `Année ${a.annee} · versé ${fcfa(a.verse)}`;
      bulle.hidden = false;
      const k = svg.getBoundingClientRect().width / L;
      bulle.style.left = `${Math.min(Math.max(cx * k, 90), svg.getBoundingClientRect().width - 90)}px`;
      bulle.style.top = `${yCap * k}px`;
    };
    cible.addEventListener("pointerenter", montrer); cible.addEventListener("focus", montrer);
    cible.addEventListener("pointerleave", () => (bulle.hidden = true)); cible.addEventListener("blur", () => (bulle.hidden = true));
    svg.append(cible);
    if (donnees.length <= 12 || (i + 1) % 5 === 0 || i === 0) {
      const t = el("text", { x: cx, y: H - 8, class: "simu-axe", "text-anchor": "middle" }); t.textContent = String(a.annee); svg.append(t);
    }
  });
  if (objectif > 0) {
    const yo = y(objectif);
    svg.append(el("line", { x1: G, x2: L - D, y1: yo, y2: yo, class: "simu-ligne-objectif" }));
    const t = el("text", { x: L - D, y: yo - 6, class: "simu-axe simu-axe-objectif", "text-anchor": "end" });
    t.textContent = `Objectif ${compact(objectif)}`; svg.append(t);
  }
}

document.addEventListener("astro:page-load", () => {
  const racine = document.querySelector<HTMLElement>("#simulateur");
  if (!racine) return;
  const form = racine.querySelector<HTMLFormElement>("form")!;
  const svg = racine.querySelector<SVGSVGElement>(".simu-graphique svg")!;
  const bulle = racine.querySelector<HTMLElement>(".simu-graphique .graphique-bulle")!;
  const corps = racine.querySelector<HTMLTableSectionElement>(".simu-tableau tbody")!;
  const vide = racine.querySelector<HTMLElement>("[data-vide]")!;
  const plein = racine.querySelector<HTMLElement>("[data-plein]")!;
  const blocObjectif = racine.querySelector<HTMLElement>("[data-objectif]")!;
  const legendeObjectif = racine.querySelector<HTMLElement>("[data-legende-objectif]")!;
  const champ = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const r = (n: string) => racine.querySelector<HTMLElement>(`[data-r="${n}"]`)!;
  const nombre = (n: string) => { const v = Number(champ(n).value.replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };

  const calculer = () => {
    const capital = lireMontant(champ("capital").value), mensuel = lireMontant(champ("mensuel").value), objectif = lireMontant(champ("objectif").value);
    const annees = Math.min(40, Math.max(1, Math.round(nombre("duree")) || 1));
    const frais = nombre("frais"), taux = Math.min(30, Math.max(-30, nombre("taux")));
    (form.elements.namedItem("frais-affiches") as HTMLOutputElement).value = `${frais.toLocaleString("fr-FR")} %`;

    const pret = capital > 0 || mensuel > 0;
    vide.hidden = pret; plein.hidden = !pret;
    if (!pret) return;

    const p = { capitalInitial: capital, versementMensuel: mensuel, dureeAnnees: annees, tauxAnnuel: taux, fraisAnnuels: frais };
    const serie = simuler(p);
    const fin = serie.at(-1)!;
    r("duree").textContent = `${annees} an${annees > 1 ? "s" : ""}`;
    r("capital").textContent = fcfa(fin.capital);
    r("verse").textContent = fcfa(fin.verse);
    const gains = fin.capital - fin.verse;
    r("gains").textContent = `${gains < 0 ? "−" : ""}${fcfa(Math.abs(gains))}`;

    // objectif
    blocObjectif.hidden = objectif <= 0; legendeObjectif.hidden = objectif <= 0;
    if (objectif > 0) {
      const pct = Math.min(100, (fin.capital / objectif) * 100);
      const atteint = fin.capital >= objectif;
      blocObjectif.classList.toggle("est-atteint", atteint);
      r("jauge").style.width = `${pct}%`;
      r("objectif-pct").textContent = `${Math.floor(pct)} %`;
      if (atteint) {
        const mois = moisPourObjectif(p, objectif)!;
        r("objectif-titre").textContent = `Objectif de ${fcfa(objectif)} atteint`;
        r("objectif-texte").textContent = `Avec ces hypothèses, vous l'atteindriez au bout d'environ ${duree(mois)}.`;
      } else {
        const besoin = versementNecessaire(p, objectif);
        const mois = moisPourObjectif(p, objectif);
        r("objectif-titre").textContent = `Il manque ${fcfa(objectif - fin.capital)} pour atteindre ${fcfa(objectif)}`;
        r("objectif-texte").textContent = `Pour l'atteindre en ${annees} an${annees > 1 ? "s" : ""}, il faudrait verser environ ${fcfa(Math.ceil(besoin / 500) * 500)} par mois.`
          + (mois !== null ? ` À votre rythme actuel, il faudrait environ ${duree(mois)}.` : "");
      }
    }

    const net = taux - frais, doublement = anneesPourDoubler(net);
    r("doublement").textContent = net > 0
      ? `À ${net.toLocaleString("fr-FR")} % net par an, un capital met environ ${Math.round(doublement)} ans à doubler.`
      : "Avec un rendement net nul ou négatif, le capital ne grandit pas : il peut même diminuer.";
    dessiner(svg, bulle, serie, objectif);
    corps.replaceChildren(...serie.slice(1).map((a) => {
      const tr = document.createElement("tr");
      for (const v of [String(a.annee), fcfa(a.verse), fcfa(a.capital)]) { const td = document.createElement("td"); td.textContent = v; tr.append(td); }
      return tr;
    }));
  };

  // première utilisation du simulateur sur cette page (pour la mesure d'audience, sans les montants)
  form.addEventListener("input", () => document.dispatchEvent(new CustomEvent("ngaf:mesure", { detail: { nom: "simulateur" } })), { once: true });
  form.addEventListener("input", (e) => {
    const cible = e.target as HTMLInputElement;
    if (cible.matches("[data-montant]")) formaterMontant(cible);
    if (cible.name === "duree-curseur") champ("duree").value = cible.value;
    if (cible.name === "duree") { cible.value = cible.value.replace(/\D/g, ""); if (cible.value) champ("duree-curseur").value = String(Math.min(40, Math.max(1, Number(cible.value)))); }
    if (cible.name === "scenario") champ("taux").value = cible.value;
    if (cible.name === "taux") form.querySelectorAll<HTMLInputElement>('input[name="scenario"]').forEach((s) => (s.checked = Number(s.value) === nombre("taux")));
    calculer();
  });
  form.addEventListener("change", (e) => {
    const cible = e.target as HTMLInputElement;
    if (cible.name === "duree" && !cible.value) cible.value = champ("duree-curseur").value;
    if (cible.name === "scenario") { champ("taux").value = cible.value; calculer(); }
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  form.querySelectorAll<HTMLButtonElement>("[data-mensuel]").forEach((b) => b.addEventListener("click", () => {
    champ("mensuel").value = nf.format(Number(b.dataset.mensuel)); calculer();
  }));
  racine.querySelector("[data-exemple]")!.addEventListener("click", () => {
    champ("objectif").value = nf.format(5_000_000); champ("capital").value = nf.format(100_000); champ("mensuel").value = nf.format(25_000);
    calculer(); champ("mensuel").focus();
  });
  calculer();
});
