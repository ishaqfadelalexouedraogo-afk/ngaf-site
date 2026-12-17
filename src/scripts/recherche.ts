// Fenêtre de recherche du site : l'index n'est chargé qu'à la première ouverture.
import { chercherSite, type Entree } from "../lib/recherche-site";

let index: Promise<Entree[]> | null = null;
const charger = () => (index ??= fetch("recherche-index.json").then((r) => (r.ok ? r.json() : [])).catch(() => { index = null; return []; }));

function monter(): void {
  const dlg = document.querySelector<HTMLDialogElement>("[data-recherche-site]");
  const champ = dlg?.querySelector<HTMLInputElement>("[data-recherche-champ]");
  const liste = dlg?.querySelector<HTMLUListElement>(".recherche-resultats");
  const etat = dlg?.querySelector<HTMLElement>("[data-recherche-etat]");
  if (!dlg || !champ || !liste || !etat || dlg.dataset.pret) return;
  dlg.dataset.pret = "1";
  const aide = etat.textContent ?? "";
  let actif = -1;

  const choisir = (i: number) => {
    const items = [...liste.querySelectorAll<HTMLElement>("[role=option]")];
    actif = items.length ? (i + items.length) % items.length : -1;
    items.forEach((el, j) => el.setAttribute("aria-selected", String(j === actif)));
    const el = items[actif];
    if (el) { champ.setAttribute("aria-activedescendant", el.id); el.scrollIntoView({ block: "nearest" }); }
    else champ.removeAttribute("aria-activedescendant");
  };

  const afficher = async () => {
    const q = champ.value.trim();
    if (!q) { liste.replaceChildren(); etat.textContent = aide; champ.setAttribute("aria-expanded", "false"); actif = -1; return; }
    const res = chercherSite(q, await charger());
    if (champ.value.trim() !== q) return;
    liste.replaceChildren(...res.map((e, i) => {
      const li = document.createElement("li");
      li.id = `recherche-option-${i}`; li.setAttribute("role", "option"); li.setAttribute("aria-selected", "false");
      const a = document.createElement("a");
      a.href = e.u; a.tabIndex = -1;
      if (e.ext) { a.target = "_blank"; a.rel = "noopener"; }
      const cat = document.createElement("span"); cat.className = "recherche-cat"; cat.textContent = e.c;
      const titre = document.createElement("span"); titre.className = "recherche-titre"; titre.textContent = e.t;
      a.append(cat, titre);
      if (e.d) { const d = document.createElement("span"); d.className = "recherche-desc"; d.textContent = e.d; a.append(d); }
      li.append(a);
      li.addEventListener("mousemove", () => { if (actif !== i) choisir(i); });
      return li;
    }));
    champ.setAttribute("aria-expanded", String(res.length > 0));
    etat.textContent = res.length ? `${res.length} résultat${res.length > 1 ? "s" : ""}` : `Aucun résultat pour « ${q} ». Essayez un autre mot, ou le symbole d'une société (ex. ORAC).`;
    choisir(res.length ? 0 : -1);
  };

  const ouvrir = () => { if (!dlg.open) { dlg.showModal(); void charger(); champ.select(); } };
  document.querySelectorAll("[data-recherche-ouvrir]").forEach((b) => b.addEventListener("click", ouvrir));
  dlg.querySelector("[data-recherche-fermer]")?.addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => { champ.value = ""; void afficher(); });
  champ.addEventListener("input", () => void afficher());
  champ.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); choisir(actif + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); choisir(actif - 1); }
    else if (e.key === "Enter") {
      const a = liste.querySelector<HTMLAnchorElement>(`#recherche-option-${actif} a`);
      if (a) { e.preventDefault(); dlg.close(); a.click(); }
    }
  });
  liste.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("a")) dlg.close(); });
}

// Raccourcis : Ctrl + K (ou Cmd + K) et « / » hors d'un champ de saisie.
document.addEventListener("keydown", (e) => {
  const cible = e.target as HTMLElement;
  const saisie = cible.closest("input, textarea, select, [contenteditable=true]");
  if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !saisie)) {
    const b = document.querySelector<HTMLElement>("[data-recherche-ouvrir]");
    if (b) { e.preventDefault(); b.click(); }
  }
});
document.addEventListener("astro:page-load", monter);
