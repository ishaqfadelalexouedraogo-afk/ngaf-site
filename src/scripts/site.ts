// Comportements communs à toutes les pages.
// Le site navigue sans recharger la page (Astro ClientRouter) : ce qui dépend du contenu
// est relancé à chaque arrivée sur une page (« astro:page-load »).
import { prefetch } from "astro:prefetch";
import { qs, qsa } from "../lib/dom";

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
    if (ouvert) qsa<HTMLAnchorElement>("a", menu).forEach((a) => prefetch(a.href, { ignoreSlowConnection: true }));
  });
  qsa("a", menu).forEach((a) => a.addEventListener("click", fermerMenu));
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

document.addEventListener("astro:page-load", () => {
  brancherMenu();
  majEntete();
  brancherApparitions();
});
