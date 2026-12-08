// Simulateur d'épargne : recalcule et redessine à chaque changement de réglage.
import { anneesPourDoubler, fcfa, simuler, type Annee } from "../lib/simulation";

const NS = "http://www.w3.org/2000/svg";
const el = <K extends keyof SVGElementTagNameMap>(nom: K, attrs: Record<string, string | number>) => {
  const n = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};
const compact = (v: number) => (v >= 1e9 ? `${(v / 1e9).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Md` : v >= 1e6 ? `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : v >= 1e3 ? `${Math.round(v / 1e3)} k` : String(Math.round(v)));

function dessiner(svg: SVGSVGElement, bulle: HTMLElement, annees: Annee[]): void {
  svg.replaceChildren();
  const L = 640, H = 260, G = 56, D = 8, Hh = 12, B = 28;
  const donnees = annees.slice(1);
  const max = Math.max(...donnees.map((a) => a.capital), 1);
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
    // versements en bas, gains au-dessus, séparés par un filet blanc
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
}

document.addEventListener("astro:page-load", () => {
  const racine = document.querySelector<HTMLElement>("#simulateur");
  if (!racine) return;
  const form = racine.querySelector<HTMLFormElement>("form")!;
  const svg = racine.querySelector<SVGSVGElement>(".simu-graphique svg")!;
  const bulle = racine.querySelector<HTMLElement>(".simu-graphique .graphique-bulle")!;
  const corps = racine.querySelector<HTMLTableSectionElement>(".simu-tableau tbody")!;
  const champ = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const sortie = (n: string) => form.elements.namedItem(n) as HTMLOutputElement;
  const r = (n: string) => racine.querySelector<HTMLElement>(`[data-r="${n}"]`)!;
  const nombre = (n: string) => { const v = Number(champ(n).value.replace(",", ".")); return Number.isFinite(v) ? v : 0; };

  const calculer = () => {
    const duree = nombre("duree"), frais = nombre("frais"), taux = Math.min(20, Math.max(-20, nombre("taux")));
    sortie("duree-affichee").value = `${duree} an${duree > 1 ? "s" : ""}`;
    sortie("frais-affiches").value = `${frais.toLocaleString("fr-FR")} %`;
    const annees = simuler({ capitalInitial: nombre("capital"), versementMensuel: nombre("mensuel"), dureeAnnees: duree, tauxAnnuel: taux, fraisAnnuels: frais });
    const fin = annees.at(-1)!;
    r("duree").textContent = `${duree} an${duree > 1 ? "s" : ""}`;
    r("capital").textContent = fcfa(fin.capital);
    r("verse").textContent = fcfa(fin.verse);
    const gains = fin.capital - fin.verse;
    r("gains").textContent = `${gains < 0 ? "−" : ""}${fcfa(Math.abs(gains))}`;
    const net = taux - frais, doublement = anneesPourDoubler(net);
    r("doublement").textContent = net > 0
      ? `À ${net.toLocaleString("fr-FR")} % net par an, un capital met environ ${Math.round(doublement)} ans à doubler.`
      : "Avec un rendement net nul ou négatif, le capital ne grandit pas : il peut même diminuer.";
    dessiner(svg, bulle, annees);
    corps.replaceChildren(...annees.slice(1).map((a) => {
      const tr = document.createElement("tr");
      for (const v of [String(a.annee), fcfa(a.verse), fcfa(a.capital)]) { const td = document.createElement("td"); td.textContent = v; tr.append(td); }
      return tr;
    }));
  };

  form.addEventListener("change", (e) => {
    const cible = e.target as HTMLInputElement;
    if (cible.name === "scenario") champ("taux").value = cible.value;
    if (cible.name === "taux") form.querySelectorAll<HTMLInputElement>('input[name="scenario"]').forEach((s) => (s.checked = s.value === cible.value));
    calculer();
  });
  form.addEventListener("input", calculer);
  calculer();
});
