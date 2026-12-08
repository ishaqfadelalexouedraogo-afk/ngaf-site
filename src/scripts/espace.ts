// Espace membre : questions sur les formations (réservé aux visiteurs connectés).
import { supabase } from "../lib/supabase";

type Question = { id: number; formation: string; question: string; reponse: string | null; repondu_le: string | null; cree_le: string };
const date = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

document.addEventListener("astro:page-load", async () => {
  const racine = document.querySelector<HTMLElement>("#espace");
  if (!racine) return;
  const etats = racine.querySelectorAll<HTMLElement>("[data-etat]");
  const montrer = (nom: string) => etats.forEach((e) => (e.hidden = e.dataset.etat !== nom));
  const client = supabase();
  if (!client) { montrer("indisponible"); return; }

  const params = new URLSearchParams(location.search);
  const { data } = await client.auth.getSession();
  if (!data.session) {
    // pas connecté : connexion d'abord, puis retour ici (avec la formation choisie)
    const retour = `espace.html${params.get("formation") ? `?formation=${encodeURIComponent(params.get("formation")!)}` : ""}`;
    location.replace(`connexion.html?retour=${encodeURIComponent(retour)}`);
    return;
  }
  // nettoie l'adresse après le retour du lien de connexion
  if (params.has("code")) history.replaceState(null, "", `espace.html${params.get("formation") ? `?formation=${params.get("formation")}` : ""}`);

  racine.querySelector('[data-champ="email"]')!.textContent = data.session.user.email ?? "";
  montrer("connecte");

  const form = racine.querySelector<HTMLFormElement>("#form-question")!;
  const select = form.querySelector<HTMLSelectElement>("#formation")!;
  const erreur = form.querySelector<HTMLElement>(".form-error")!;
  const bouton = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  const zoneQuestion = racine.querySelector<HTMLElement>('[data-zone="question"]')!;
  const zoneEnvoyee = racine.querySelector<HTMLElement>('[data-zone="question-envoyee"]')!;
  const liste = racine.querySelector<HTMLOListElement>(".questions")!;
  const vide = racine.querySelector<HTMLElement>(".compte-vide")!;
  const libelles = new Map([...select.options].map((o) => [o.value, o.text]));
  const voulue = params.get("formation");
  if (voulue && libelles.has(voulue)) select.value = voulue;

  const afficher = (questions: Question[]) => {
    liste.replaceChildren(...questions.map((q) => {
      const li = document.createElement("li");
      li.className = `question${q.reponse ? " question-repondue" : ""}`;
      const meta = document.createElement("p"); meta.className = "question-meta";
      meta.textContent = `${libelles.get(q.formation) ?? q.formation} · ${date(q.cree_le)}`;
      const texte = document.createElement("p"); texte.className = "question-texte"; texte.textContent = q.question;
      const statut = document.createElement("div"); statut.className = "question-reponse";
      if (q.reponse) {
        const titre = document.createElement("strong"); titre.textContent = "Réponse de NGAF";
        const rep = document.createElement("p"); rep.textContent = q.reponse;
        statut.append(titre, rep);
      } else {
        statut.textContent = "En attente de réponse";
        statut.classList.add("question-attente");
      }
      li.append(meta, texte, statut);
      return li;
    }));
    vide.hidden = questions.length > 0;
  };
  const charger = async () => {
    const { data: questions, error } = await client.from("questions_formation").select("id, formation, question, reponse, repondu_le, cree_le").order("cree_le", { ascending: false });
    if (!error) afficher((questions ?? []) as Question[]);
  };
  await charger();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    erreur.hidden = true;
    const question = String(new FormData(form).get("question") ?? "").trim();
    if (question.length < 5) { erreur.textContent = "Écrivez votre question (5 caractères au moins)."; erreur.hidden = false; return; }
    bouton.disabled = true; bouton.setAttribute("aria-busy", "true");
    const { error } = await client.from("questions_formation").insert({ formation: select.value, question });
    bouton.disabled = false; bouton.removeAttribute("aria-busy");
    if (error) {
      erreur.textContent = error.message.startsWith("Vous avez déjà posé") ? error.message : "La question n'a pas pu être envoyée. Vérifiez votre connexion et réessayez.";
      erreur.hidden = false;
      return;
    }
    form.reset();
    if (voulue && libelles.has(voulue)) select.value = voulue;
    zoneQuestion.hidden = true; zoneEnvoyee.hidden = false; zoneEnvoyee.focus();
    await charger();
  });
  racine.querySelector('[data-action="nouvelle-question"]')!.addEventListener("click", () => { zoneEnvoyee.hidden = true; zoneQuestion.hidden = false; form.question.focus(); });
  racine.querySelector('[data-action="deconnexion"]')!.addEventListener("click", async () => { await client.auth.signOut(); location.href = "index.html"; });
});
