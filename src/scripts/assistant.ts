// Fenêtre de discussion de l'assistant. Avec Gemini branché (data-url), la réponse s'affiche au fur et
// à mesure qu'elle arrive ; sinon, l'assistant répond à partir des fiches du site (mode sans IA).
import { chercher, type Fiche } from "../lib/recherche";
type Echange = { role: "user" | "assistant"; content: string };

const CLE_STOCKAGE = "ngaf-assistant";
const echapper = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Mise en forme minimale et sûre : liens vers les pages du site, gras, listes, paragraphes. */
export function versHtml(texte: string): string {
  const ligne = (l: string) => echapper(l)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([a-z0-9-]+\.html(?:[?#][\w=&-]*)?)\)/gi, '<a href="$2">$1</a>');
  const blocs: string[] = [];
  let liste: string[] = [];
  const fermerListe = () => { if (liste.length) { blocs.push(`<ul>${liste.map((l) => `<li>${l}</li>`).join("")}</ul>`); liste = []; } };
  for (const brut of texte.split("\n")) {
    const l = brut.trim();
    const puce = l.match(/^[-*•]\s+(.*)$/);
    if (puce) { liste.push(ligne(puce[1]!)); continue; }
    fermerListe();
    if (l) blocs.push(`<p>${ligne(l)}</p>`);
  }
  fermerListe();
  return blocs.join("");
}

function brancher(): void {
  const racine = document.querySelector<HTMLElement>(".ia");
  if (!racine || racine.dataset.pret) return;
  racine.dataset.pret = "1";
  const bouton = racine.querySelector<HTMLButtonElement>(".ia-bouton")!;
  const fenetre = racine.querySelector<HTMLElement>(".ia-fenetre")!;
  const fil = racine.querySelector<HTMLElement>(".ia-fil")!;
  const form = racine.querySelector<HTMLFormElement>(".ia-saisie")!;
  const champ = racine.querySelector<HTMLTextAreaElement>("#ia-question")!;
  const envoyer = form.querySelector<HTMLButtonElement>("button")!;
  const { url, cle } = racine.dataset;
  let historique: Echange[] = [];
  let occupe = false;

  try { historique = JSON.parse(sessionStorage.getItem(CLE_STOCKAGE) ?? "[]") as Echange[]; } catch { historique = []; }
  const sauver = () => { try { sessionStorage.setItem(CLE_STOCKAGE, JSON.stringify(historique.slice(-12))); } catch { /* stockage indisponible */ } };

  const bulle = (role: Echange["role"], html: string) => {
    const div = document.createElement("div");
    div.className = `ia-msg ${role === "user" ? "ia-msg-moi" : "ia-msg-ia"}`;
    div.innerHTML = html;
    fil.append(div);
    fil.scrollTop = fil.scrollHeight;
    return div;
  };
  for (const e of historique) bulle(e.role, e.role === "user" ? `<p>${echapper(e.content)}</p>` : versHtml(e.content));
  if (historique.length) racine.querySelector(".ia-suggestions")?.remove();

  const ouvrir = (ouvert: boolean) => {
    fenetre.hidden = !ouvert;
    bouton.setAttribute("aria-expanded", String(ouvert));
    racine.classList.toggle("est-ouvert", ouvert);
    if (ouvert) { champ.focus(); fil.scrollTop = fil.scrollHeight; } else bouton.focus();
  };
  bouton.addEventListener("click", () => ouvrir(fenetre.hidden));

  // pendant la lecture, le bouton ne doit pas masquer le texte : il s'efface en descendant et revient en remontant
  let dernierY = window.scrollY;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    const bas = window.innerHeight + y >= document.documentElement.scrollHeight - 80;
    if (y < 200 || bas || y < dernierY - 6) racine.classList.remove("est-cache");
    else if (y > dernierY + 6) racine.classList.add("est-cache");
    if (Math.abs(y - dernierY) > 6) dernierY = y;
  }, { passive: true });
  racine.querySelector(".ia-fermer")!.addEventListener("click", () => ouvrir(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !fenetre.hidden) ouvrir(false); });

  let fiches: Promise<Fiche[]> | undefined;
  const reponseLocale = async (question: string): Promise<string> => {
    fiches ??= fetch("assistant-fiches.json").then((r) => r.json() as Promise<Fiche[]>);
    const trouvees = chercher(question, await fiches);
    if (!trouvees.length) {
      return "Je n'ai pas trouvé de réponse à cette question dans nos contenus. Vous pouvez consulter [les questions fréquentes](faq.html) ou [nous écrire](contact.html) : nous vous répondrons.";
    }
    const [premiere, autre] = trouvees;
    let texte = `**${premiere!.titre}**\n${premiere!.texte}\n\nPour aller plus loin : [${premiere!.libelle}](${premiere!.lien}).`;
    if (autre && autre.lien !== premiere!.lien) texte += `\n\nÀ lire aussi : [${autre.titre}](${autre.lien}).`;
    return texte;
  };

  const poser = async (question: string) => {
    if (occupe) return;
    const texte = question.trim().slice(0, 1000);
    if (!texte) return;
    occupe = true; envoyer.disabled = true;
    racine.querySelector(".ia-suggestions")?.remove();
    historique.push({ role: "user", content: texte });
    bulle("user", `<p>${echapper(texte)}</p>`);
    const reponse = bulle("assistant", '<span class="ia-attente" aria-label="L\'assistant écrit"><i></i><i></i><i></i></span>');
    let recu = "";
    if (!url) {
      try { recu = await reponseLocale(texte); } catch { recu = "Le service est momentanément indisponible. Vous pouvez [nous écrire](contact.html)."; }
      await new Promise((r) => setTimeout(r, 350));          // laisse voir l'indicateur d'écriture
      reponse.innerHTML = versHtml(recu);
      fil.scrollTop = fil.scrollHeight;
      historique.push({ role: "assistant", content: recu });
      sauver();
      occupe = false; envoyer.disabled = false; champ.focus();
      return;
    }
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(cle ? { apikey: cle, Authorization: `Bearer ${cle}` } : {}) },
        body: JSON.stringify({ messages: historique.slice(-12) }),
      });
      if (!r.ok || !r.body) throw new Error((await r.text().catch(() => "")) || "indisponible");
      const lecteur = r.body.getReader(); const decodeur = new TextDecoder();
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        recu += decodeur.decode(value, { stream: true });
        reponse.innerHTML = versHtml(recu);
        fil.scrollTop = fil.scrollHeight;
      }
      historique.push({ role: "assistant", content: recu });
      sauver();
    } catch (e) {
      historique.pop();
      const message = e instanceof Error && e.message !== "indisponible" && e.message.length < 200 ? e.message : "L'assistant est momentanément indisponible.";
      reponse.innerHTML = `<p>${echapper(message)} Vous pouvez aussi <a href="contact.html">nous écrire</a>.</p>`;
      reponse.classList.add("ia-msg-erreur");
    } finally {
      occupe = false; envoyer.disabled = false; champ.focus();
    }
  };

  form.addEventListener("submit", (e) => { e.preventDefault(); const q = champ.value; if (q.trim()) document.dispatchEvent(new CustomEvent("ngaf:mesure", { detail: { nom: "question-assistant" } })); champ.value = ""; champ.style.height = ""; void poser(q); });
  champ.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  champ.addEventListener("input", () => { champ.style.height = "auto"; champ.style.height = `${Math.min(champ.scrollHeight, 120)}px`; });
  racine.querySelectorAll<HTMLButtonElement>(".ia-suggestion").forEach((b) => b.addEventListener("click", () => void poser(b.textContent ?? "")));
}

document.addEventListener("astro:page-load", brancher);
