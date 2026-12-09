// Page de connexion : envoi d'un lien de connexion par e-mail (Supabase Auth).
import { supabase } from "../lib/supabase";

document.addEventListener("astro:page-load", async () => {
  const carte = document.querySelector<HTMLElement>("#connexion");
  if (!carte) return;
  const etats = carte.querySelectorAll<HTMLElement>("[data-etat]");
  const montrer = (nom: string) => etats.forEach((e) => (e.hidden = e.dataset.etat !== nom));
  const client = supabase();
  if (!client) { montrer("indisponible"); return; }

  const params = new URLSearchParams(location.search);
  const retour = params.get("retour") ?? "espace.html";
  const destination = /^[a-z0-9-]+\.html(\?[\w=&-]*)?$/i.test(retour) ? retour : "espace.html";

  // déjà connecté : direction l'espace membre
  const { data } = await client.auth.getSession();
  if (data.session) { location.replace(destination); return; }

  const form = carte.querySelector<HTMLFormElement>("#form-connexion")!;
  const erreur = form.querySelector<HTMLElement>(".form-error")!;
  const bouton = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  const confirmation = carte.querySelector<HTMLElement>('[data-etat="envoye"]')!;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    erreur.hidden = true;
    const email = String(new FormData(form).get("email") ?? "").trim();
    const accord = new FormData(form).get("consentement") === "on";
    const signaler = (t: string) => { erreur.textContent = t; erreur.hidden = false; };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { signaler("Indiquez une adresse e-mail valide."); return; }
    if (!accord) { signaler("Cochez la case d'acceptation pour continuer."); return; }
    bouton.disabled = true; bouton.setAttribute("aria-busy", "true");
    const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: new URL(destination, location.href).href } });
    bouton.disabled = false; bouton.removeAttribute("aria-busy");
    if (error) {
      signaler(error.status === 429 ? "Trop de demandes de lien en peu de temps. Patientez une minute puis réessayez." : "Le lien n'a pas pu être envoyé. Vérifiez l'adresse et réessayez.");
      return;
    }
    confirmation.querySelector('[data-champ="email"]')!.textContent = email;
    document.dispatchEvent(new CustomEvent("ngaf:mesure", { detail: { nom: "connexion" } }));
    montrer("envoye");
    confirmation.focus();
  });

  carte.querySelector('[data-action="recommencer"]')?.addEventListener("click", () => { form.reset(); montrer("formulaire"); form.email.focus(); });
});
