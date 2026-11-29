// Comportements communs à toutes les pages
import { prefetch } from "astro:prefetch";
import { qs, qsa } from "../lib/dom";

// Menu sur téléphone
const toggle = qs<HTMLButtonElement>(".menu-toggle");
const menu = document.getElementById("menu");
if (toggle && menu) {
  const fermer = () => { menu.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); };
  toggle.addEventListener("click", () => {
    const ouvert = menu.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(ouvert));
    // les liens cachés dans le menu n'étaient pas à l'écran : on prépare leurs pages dès l'ouverture
    if (ouvert) qsa<HTMLAnchorElement>("a", menu).forEach((a) => prefetch(a.href, { ignoreSlowConnection: true }));
  });
  qsa("a", menu).forEach((a) => a.addEventListener("click", fermer));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(); });
}

// En-tête en verre dépoli dès que l'on fait défiler la page
const entete = qs(".site-header");
if (entete) {
  const auDefilement = () => entete.classList.toggle("is-scrolled", window.scrollY > 8);
  window.addEventListener("scroll", auDefilement, { passive: true });
  auDefilement();
}

// Apparition en douceur des blocs au défilement (sauf si le visiteur réduit les animations)
const SELECTEUR = [
  ".section-head", ".service", ".insight", ".member", ".course", ".offer-grid > div", ".pillars > div",
  ".dodont > div", ".guide", ".faq-cat", ".faq details", ".event", ".check-list li", ".commit-list > div",
  ".intro-item", ".contact-grid > *", ".split > *", ".glossary > div", ".notice-info",
].join(", ");
const animer = !window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window;
if (animer) {
  const observateur = new IntersectionObserver((entrees) => {
    for (const e of entrees) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("is-visible");
      observateur.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  // seuls les blocs encore sous la ligne de flottaison sont animés : rien ne clignote au chargement
  qsa(SELECTEUR)
    .filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.92)
    .forEach((el) => {
      const freres = el.parentElement ? [...el.parentElement.children].filter((c) => c.matches(SELECTEUR)) : [];
      el.style.setProperty("--i", String(Math.min(Math.max(freres.indexOf(el), 0), 6)));
      el.classList.add("reveal");
      observateur.observe(el);
    });
}
