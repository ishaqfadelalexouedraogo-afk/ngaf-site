// Comportements communs à toutes les pages
import { qs, qsa } from "../lib/dom";

// Menu sur téléphone
const toggle = qs<HTMLButtonElement>(".menu-toggle");
const menu = document.getElementById("menu");
if (toggle && menu) {
  const fermer = () => { menu.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); };
  toggle.addEventListener("click", () => {
    const ouvert = menu.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(ouvert));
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
