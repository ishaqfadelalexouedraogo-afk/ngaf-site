// Mesure d'audience anonyme, sans cookie ni stockage dans le navigateur.
// Pour chaque page : l'heure d'arrivée, le temps réellement passé (onglet visible et actif),
// le défilement, la vitesse d'affichage ressentie et quelques actions (clic WhatsApp, envoi du
// formulaire, usage du simulateur…). Aucune donnée saisie n'est transmise.
// Les mesures partent vers le Worker « collecte » (Cloudflare), qui ne garde pas l'adresse IP.
import { SITE } from "../config";

type Message = Record<string, string | number | null>;
type Vue = { id: string; complete: boolean; temps: number; dernierTick: number; derniereActivite: number; defilement: number };

const ADRESSE = SITE.mesure;
const INACTIVITE = 60_000;   // sans geste pendant 1 min, le temps ne compte plus
const refus = typeof navigator !== "undefined" && (navigator.webdriver || navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
const actif = Boolean(ADRESSE) && !refus && !/^(localhost|127\.)/.test(location.hostname);

let vue: Vue | null = null;
let premiere = true;
// vitesse ressentie : mesurée pendant le chargement complet de la première page ;
// la stabilité (CLS) et la réactivité (INP) sont remises à zéro à chaque changement de page
let lcp: number | null = null, fcp: number | null = null, cls = 0, inp = 0;

const nouvelId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((o) => (o % 36).toString(36)).join("");

function envoyer(messages: Message[]) {
  if (!actif || !messages.length) return;
  const corps = JSON.stringify(messages.length === 1 ? messages[0] : messages);
  try {
    if (navigator.sendBeacon?.(ADRESSE, corps)) return;
  } catch { /* on tente fetch */ }
  fetch(ADRESSE, { method: "POST", body: corps, keepalive: true, mode: "no-cors" }).catch(() => {});
}

function compter() {
  if (!vue) return;
  const t = performance.now();
  if (document.visibilityState === "visible" && Date.now() - vue.derniereActivite < INACTIVITE) vue.temps += t - vue.dernierTick;
  vue.dernierTick = t;
}

function defiler() {
  if (!vue) return;
  const hauteur = document.documentElement.scrollHeight - innerHeight;
  const part = hauteur <= 0 ? 100 : Math.round(((scrollY + innerHeight) / document.documentElement.scrollHeight) * 100);
  vue.defilement = Math.max(vue.defilement, Math.min(100, part));
}

function activite() {
  compter();
  if (vue) vue.derniereActivite = Date.now();
}

/** Envoie le bilan de la page en cours (le Worker garde le plus grand temps reçu). */
function bilan() {
  if (!vue) return;
  compter();
  const nav = vue.complete ? (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined) : undefined;
  envoyer([{ t: "fin", id: vue.id, d: Math.round(vue.temps), s: vue.defilement, cls: Math.round(cls * 1000) / 1000, inp: inp || null,
    lcp: vue.complete ? lcp : null, fcp: vue.complete ? fcp : null, ttfb: nav ? Math.round(nav.responseStart) : null }]);
}

function demarrer() {
  const maintenant = performance.now();
  vue = { id: nouvelId(), complete: premiere, temps: 0, dernierTick: maintenant, derniereActivite: Date.now(), defilement: 0 };
  defiler();
  envoyer([{ t: "vue", id: vue.id, p: location.pathname, r: premiere ? document.referrer : "", u: new URLSearchParams(location.search).get("utm_source") ?? "", w: innerWidth, l: navigator.language, n: premiere ? "complete" : "douce" }]);
  premiere = false;
}

/** Action notable sur la page (voir la liste dans le tableau de bord). */
export function signaler(nom: string, detail?: string) {
  if (vue) envoyer([{ t: "evt", id: vue.id, e: nom, x: detail ?? null }]);
}

function observer() {
  const suivre = (type: string, rappel: (e: PerformanceEntry) => void, options: Record<string, unknown> = {}) => {
    try { new PerformanceObserver((liste) => liste.getEntries().forEach(rappel)).observe({ type, buffered: true, ...options } as PerformanceObserverInit); }
    catch { /* mesure non prise en charge par ce navigateur */ }
  };
  suivre("largest-contentful-paint", (e) => { lcp = Math.round(e.startTime); });
  suivre("paint", (e) => { if (e.name === "first-contentful-paint") fcp = Math.round(e.startTime); });
  suivre("layout-shift", (e) => { const d = e as PerformanceEntry & { value: number; hadRecentInput: boolean }; if (!d.hadRecentInput) cls += d.value; });
  // réactivité : la plus lente des réponses aux gestes (approximation de l'INP de Google)
  suivre("event", (e) => { if ((e as PerformanceEntry & { interactionId?: number }).interactionId) inp = Math.max(inp, Math.round(e.duration)); }, { durationThreshold: 40 });
}

function actions(e: MouseEvent) {
  const cible = e.target instanceof Element ? e.target : null;
  const lien = cible?.closest("a");
  const href = lien?.getAttribute("href") ?? "";
  if (href.startsWith("https://wa.me")) signaler("whatsapp");
  else if (href.startsWith("mailto:")) signaler("email");
  else if (/(^|\/)contact\.html/.test(href) && !location.pathname.endsWith("contact.html")) signaler("vers-contact");
  else if (lien?.closest(".actu")) signaler("actualite", lien.closest<HTMLElement>(".actu")?.dataset.source);
  else if (lien?.classList.contains("langue-en")) signaler("anglais");
  else if (lien?.closest(".course-card, .formation")) signaler("formation");
  const voir = cible?.closest<HTMLElement>("[data-voir]");
  if (voir) signaler("graphique", voir.dataset.voir);
  const ia = cible?.closest(".ia-bouton");
  if (ia && ia.getAttribute("aria-expanded") !== "true") signaler("assistant");
}

if (actif) {
  observer();
  document.addEventListener("astro:page-load", demarrer);
  document.addEventListener("astro:before-swap", () => { bilan(); vue = null; cls = 0; inp = 0; });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") bilan(); else if (vue) { vue.dernierTick = performance.now(); vue.derniereActivite = Date.now(); } });
  addEventListener("pagehide", bilan);
  for (const type of ["pointerdown", "keydown", "touchstart"]) addEventListener(type, activite, { passive: true });
  let attente = 0;
  addEventListener("scroll", () => { if (!attente) attente = setTimeout(() => { attente = 0; activite(); defiler(); }, 250) as unknown as number; }, { passive: true });
  addEventListener("mousemove", () => { if (vue && Date.now() - vue.derniereActivite > 5_000) activite(); }, { passive: true });
  setInterval(compter, 5_000);
  document.addEventListener("click", actions, { capture: true });
  // actions signalées par les autres scripts du site (formulaire envoyé, simulateur utilisé…)
  document.addEventListener("ngaf:mesure", (e) => { const d = (e as CustomEvent<{ nom: string; detail?: string }>).detail; if (d?.nom) signaler(d.nom, d.detail); });
}
