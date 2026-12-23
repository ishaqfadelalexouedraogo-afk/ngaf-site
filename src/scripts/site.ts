// Comportements communs à toutes les pages.
// Le site navigue sans recharger la page (Astro ClientRouter) : ce qui dépend du contenu
// est relancé à chaque arrivée sur une page (« astro:page-load »).
import { prefetch } from "astro:prefetch";
import { qs, qsa } from "../lib/dom";
import { sessionEnregistree } from "../lib/supabase";

// ---------- Menu sur téléphone ----------
const fermerMenu = () => {
  qs("#menu")?.classList.remove("open");
  qs(".menu-toggle")?.setAttribute("aria-expanded", "false");
};
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerMenu(); });

function brancherMenu(): void {
  const toggle = qs<HTMLButtonElement>(".menu-toggle");
  const menu = qs("#menu");
  if (!toggle || !menu) return;
  toggle.addEventListener("click", () => {
    const ouvert = menu.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(ouvert));
    // les liens cachés dans le menu n'étaient pas à l'écran : on prépare leurs pages dès l'ouverture
    if (ouvert) qsa<HTMLAnchorElement>("a", menu).forEach((a) => prefetch(a.href));
  });
  qsa("a", menu).forEach((a) => a.addEventListener("click", fermerMenu));
}

// ---------- Préchargement ----------
// Au doigt, la page visée se charge dès l'appui (réglage « tap » d'astro.config.mjs) ; à la souris, dès le survol.
// On ne précharge plus tous les liens visibles : sur téléphone, cela occupait la connexion pour rien.
if (matchMedia("(hover: hover)").matches) {
  document.addEventListener("mouseover", (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
    if (a && a.origin === location.origin && a.pathname !== location.pathname) prefetch(a.href);
  }, { passive: true });
}

// ---------- En-tête en verre dépoli dès que l'on fait défiler la page ----------
const majEntete = () => qs(".site-header")?.classList.toggle("is-scrolled", window.scrollY > 8);
window.addEventListener("scroll", majEntete, { passive: true });

// ---------- Apparition en douceur des blocs au défilement ----------
const SELECTEUR = [
  ".section-head", ".service", ".insight", ".member", ".course", ".offer-grid > div", ".pillars > div",
  ".dodont > div", ".guide", ".faq-cat", ".faq details", ".event", ".check-list li", ".commit-list > div",
  ".intro-item", ".contact-grid > *", ".split > *", ".glossary > div", ".notice-info",
].join(", ");
let observateur: IntersectionObserver | undefined;

function brancherApparitions(): void {
  observateur?.disconnect();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const obs = new IntersectionObserver((entrees) => {
    for (const e of entrees) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("is-visible");
      obs.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  observateur = obs;
  // seuls les blocs encore sous la ligne de flottaison sont animés : rien ne clignote à l'arrivée
  qsa(SELECTEUR)
    .filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.92)
    .forEach((el) => {
      const freres = el.parentElement ? [...el.parentElement.children].filter((c) => c.matches(SELECTEUR)) : [];
      el.style.setProperty("--i", String(Math.min(Math.max(freres.indexOf(el), 0), 6)));
      el.classList.add("reveal");
      obs.observe(el);
    });
}

// Lien du compte : « Mon espace » si le visiteur est connecté
function majLienCompte(): void {
  const lien = qs<HTMLAnchorElement>(".lien-compte");
  if (!lien || !sessionEnregistree()) return;
  lien.href = "espace.html";
  const texte = qs("span", lien);
  if (texte) texte.textContent = "Mon espace";
}

document.addEventListener("astro:page-load", () => {
  majLienCompte();
  brancherMenu();
  majEntete();
  brancherApparitions();
});
