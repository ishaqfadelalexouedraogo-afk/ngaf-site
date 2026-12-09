// Formulaire de contact : enregistre la demande dans la base de données (Supabase)
// quand elle est configurée, sinon ouvre la messagerie ou WhatsApp avec le message prérempli.
import { qs } from "../lib/dom";

// Relancé à chaque arrivée sur la page Contact (navigation sans rechargement)
document.addEventListener("astro:page-load", () => {
const form = qs<HTMLFormElement>("#contact-form");
if (form) {
  const erreur = qs<HTMLElement>("#form-error", form)!;
  const succes = qs<HTMLElement>("#form-success", form)!;
  const bouton = qs<HTMLButtonElement>("button[type=submit]", form)!;
  const objet = qs<HTMLSelectElement>("select[name=objet]", form)!;

  // Objet présélectionné depuis le lien (contact.html?objet=entreprise)
  const voulu = new URLSearchParams(window.location.search).get("objet");
  if (voulu && [...objet.options].some((o) => o.value === voulu)) objet.value = voulu;

  const afficher = (zone: HTMLElement, autre: HTMLElement, texte: string) => {
    autre.hidden = true;
    zone.textContent = texte;
    zone.hidden = false;
  };
  const montrerErreur = (texte: string) => afficher(erreur, succes, texte);
  const montrerSucces = (texte: string) => afficher(succes, erreur, texte);

  // Confirmation d'envoi : le formulaire laisse place à un récapitulatif
  const recap = document.querySelector<HTMLElement>("#contact-confirmation");
  const libelleObjetPiege = () => objet.options[objet.selectedIndex]?.text ?? "";
  const confirmer = (nom: string, sujet: string, contact: string) => {
    if (!recap) { montrerSucces("Message envoyé. Merci !"); return; }
    recap.querySelector('[data-champ="nom"]')!.textContent = nom.split(/\s+/)[0] ?? nom;
    recap.querySelector('[data-champ="objet"]')!.textContent = sujet;
    recap.querySelector('[data-champ="contact"]')!.textContent = contact;
    erreur.hidden = true; succes.hidden = true;
    form.hidden = true; recap.hidden = false;
    recap.scrollIntoView({ block: "center", behavior: "smooth" });
    recap.focus({ preventScroll: true });
  };
  recap?.querySelector('[data-action="nouveau-message"]')?.addEventListener("click", () => {
    recap.hidden = true; form.hidden = false; form.nom.focus();
  });

  const contactValide = (v: string) =>
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || /^\d{8,15}$/.test(v.replace(/\D/g, ""));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    erreur.hidden = true;
    // Configuration lue au moment de l'envoi (fournie par la page, voir ContactForm.astro)
    const { supabaseUrl, supabaseCle, email, whatsapp } = form.dataset;
    const donnees = new FormData(form);
    const champ = (nom: string) => String(donnees.get(nom) ?? "").trim();
    const nom = champ("nom"), contact = champ("contact"), message = champ("message");
    const consentement = donnees.get("consentement") === "on";

    if (nom.length < 2) { montrerErreur("Indiquez votre nom et prénom."); form.nom.focus(); return; }
    if (!contactValide(contact)) { montrerErreur("Indiquez un numéro de téléphone (8 chiffres au moins) ou une adresse e-mail valide."); form.contact.focus(); return; }
    if (!consentement) { montrerErreur("Cochez la case d'acceptation pour que nous puissions vous répondre."); return; }

    // Un robot a rempli le champ piège : on fait comme si tout allait bien, sans rien envoyer
    if (champ("site_web")) { form.reset(); confirmer(nom, libelleObjetPiege(), contact); return; }

    const libelleObjet = objet.options[objet.selectedIndex]?.text ?? "";

    if (supabaseUrl && supabaseCle) {
      bouton.disabled = true;
      bouton.setAttribute("aria-busy", "true");
      try {
        const reponse = await fetch(`${supabaseUrl}/rest/v1/demandes`, {
          method: "POST",
          headers: {
            apikey: supabaseCle,
            Authorization: `Bearer ${supabaseCle}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({ nom, contact, objet: objet.value, message, consentement, page_origine: (window.location.pathname.split("/").pop() + window.location.search).slice(0, 200) }),
        });
        if (!reponse.ok) {
          const corps = await reponse.json().catch(() => ({}) as { message?: string });
          throw new Error(typeof corps.message === "string" && corps.message.startsWith("Trop de demandes") ? corps.message : "envoi");
        }
        form.reset();
        objet.value = voulu ?? objet.options[0]?.value ?? "";
        confirmer(nom, libelleObjet, contact);
        document.dispatchEvent(new CustomEvent("ngaf:mesure", { detail: { nom: "contact" } }));
      } catch (err) {
        const texte = err instanceof Error && err.message !== "envoi" ? err.message : "Le message n'a pas pu être envoyé. Vérifiez votre connexion et réessayez.";
        montrerErreur(texte);
      } finally {
        bouton.disabled = false;
        bouton.removeAttribute("aria-busy");
      }
      return;
    }

    const corps = `Nom : ${nom}\nContact : ${contact}\n\n${message}`;
    if (email) {
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(libelleObjet)}&body=${encodeURIComponent(corps)}`;
      montrerSucces("Votre messagerie s'ouvre avec le message prérempli : il ne reste qu'à l'envoyer.");
    } else if (whatsapp) {
      window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(`${libelleObjet}\n${corps}`)}`, "_blank", "noopener");
      montrerSucces("WhatsApp s'ouvre avec le message prérempli : il ne reste qu'à l'envoyer.");
    } else {
      montrerErreur("L'envoi n'est pas encore activé : la base de données ou les coordonnées de contact restent à configurer.");
    }
  });
}
});
