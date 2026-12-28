import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = [
  "index.html", "a-propos.html", "formations.html", "entreprises.html", "ressources.html",
  "agenda.html", "faq.html", "contact.html", "mentions-legales.html", "confidentialite.html",
  "marches.html", "simulateur.html", "analyses.html", "analyse-brvm-2026-indices.html", "glossaire.html",
  "actualites.html", "societe-snts.html",
];

/** Relève les erreurs JavaScript et les fichiers introuvables pendant la visite. */
function surveiller(page: Page) {
  const problemes: string[] = [];
  page.on("pageerror", (e) => problemes.push(`erreur JS : ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") problemes.push(`console : ${m.text()}`); });
  page.on("response", (r) => { if (r.status() >= 400) problemes.push(`${r.status()} : ${r.url()}`); });
  return problemes;
}

test.describe("Toutes les pages", () => {
  for (const chemin of PAGES) {
    test(`${chemin} s'affiche sans erreur`, async ({ page }) => {
      const problemes = surveiller(page);
      const reponse = await page.goto(chemin);
      expect(reponse?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page).toHaveTitle(/NextGen Africa Finance/);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{50,}/);
      const largeur = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(largeur, "aucun débordement horizontal").toBeLessThanOrEqual(0);
      await page.waitForLoadState("networkidle");
      expect(problemes).toEqual([]);
    });

    test(`${chemin} respecte les règles d'accessibilité`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(chemin);
      const resultat = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const graves = resultat.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(graves.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }

  test("tous les liens internes mènent à une page et une ancre existantes", async ({ page, request }) => {
    const verifies = new Set<string>();
    for (const chemin of PAGES) {
      await page.goto(chemin);
      const liens = await page.$$eval("a[href]", (as) => as.map((a) => (a as HTMLAnchorElement).href));
      for (const lien of liens) {
        const url = new URL(lien);
        if (url.origin !== new URL(page.url()).origin || verifies.has(url.pathname + url.hash)) continue;
        verifies.add(url.pathname + url.hash);
        const reponse = await request.get(url.pathname);
        expect(reponse.status(), `lien ${lien} depuis ${chemin}`).toBe(200);
        if (url.hash) {
          const html = await reponse.text();
          expect(html, `ancre ${url.hash} depuis ${chemin}`).toContain(`id="${decodeURIComponent(url.hash.slice(1))}"`);
        }
      }
    }
  });

  test("chaque identifiant est unique dans sa page", async ({ page }) => {
    for (const chemin of PAGES) {
      await page.goto(chemin);
      const doublons = await page.$$eval("[id]", (els) => {
        const vus = new Map<string, number>();
        els.forEach((e) => vus.set(e.id, (vus.get(e.id) ?? 0) + 1));
        return [...vus].filter(([, n]) => n > 1).map(([id]) => id);
      });
      expect(doublons, chemin).toEqual([]);
    }
  });

  test("le plan du site et les consignes aux robots sont publiés", async ({ request }) => {
    const plan = await request.get("sitemap.xml");
    expect(plan.status()).toBe(200);
    for (const chemin of PAGES.filter((p) => p !== "index.html")) expect(await plan.text()).toContain(chemin);
    expect(await (await request.get("robots.txt")).text()).toContain("sitemap.xml");
  });
});

test.describe("Accueil", () => {
  test("la carte se dessine en particules", async ({ page }) => {
    await page.goto("index.html");
    await expect(page.locator(".hero-particles")).toHaveCount(1);
    await expect(page.locator(".hero")).toHaveClass(/has-particles/);
  });

  test("la carte ondule seule, au repos comme pendant le défilement", async ({ page }) => {
    await page.goto("index.html");
    await page.waitForTimeout(4500);   // assemblage terminé
    const bouge = () => page.evaluate(async () => {
      const c = document.querySelector<HTMLCanvasElement>(".hero-particles")!;
      const ctx = c.getContext("2d")!;
      const lire = () => ctx.getImageData(0, 0, c.width, c.height).data;
      const a = lire();
      await new Promise((r) => setTimeout(r, 500));
      const b = lire();
      let d = 0;
      for (let i = 3; i < a.length; i += 16) d += Math.abs(a[i]! - b[i]!);
      return d;
    });
    expect(await bouge(), "la carte bouge sans intervention").toBeGreaterThan(1000);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(600);
    expect(await bouge(), "la carte bouge encore pendant le défilement").toBeGreaterThan(1000);
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
  });

  test("le bandeau présente le filigrane et les cartes NextGen", async ({ page }) => {
    await page.goto("index.html");
    await expect(page.locator(".hero-filigrane")).toHaveAttribute("data-texte", "NGAF");
    await expect(page.locator(".hero .verre-engagement")).toContainText("Aucun argent reçu");
    await expect(page.locator(".hero .verre-engagement")).toBeVisible({ timeout: 8000 });
  });

  test("le bandeau de cours défile et se met en pause", async ({ page }) => {
    await page.goto("index.html");
    const piste = page.locator(".bande-piste");
    const x = () => piste.evaluate((e) => e.getBoundingClientRect().x);
    const a = await x(); await page.waitForTimeout(500);
    expect(await x()).toBeLessThan(a);
    await page.getByRole("button", { name: "Arrêter le défilement des cours" }).click();
    await expect(piste).toHaveCSS("animation-play-state", "paused");
    await page.waitForTimeout(100);   // l'arrêt prend effet à l'image suivante
    const b = await x(); await page.waitForTimeout(400);
    expect(await x()).toBe(b);
    await expect(page.locator(".bande-cours a").first()).toHaveAttribute("href", "marches.html");
  });

  test("le simulateur express calcule en direct", async ({ page }) => {
    await page.goto("index.html");
    const total = page.locator("[data-total]"), avant = await total.textContent();
    await page.locator("[name=mini-duree]").fill("20");
    await expect(total).not.toHaveText(avant!);
    await expect(page.locator("[data-verse]")).toHaveText(/6\s000\s000 FCFA/);
    await expect(page.locator(".mini-note")).toContainText("jamais garanti");
  });

  test("sans animations, la carte fixe s'affiche", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("index.html");
    await expect(page.locator(".hero-particles")).toHaveCount(0);
    await expect(page.locator(".hero-map")).toBeVisible();
    await expect(page.locator(".hero-map .uemoa.bf")).toHaveCount(1);
    await expect(page.locator(".hero-map .uemoa.ci")).toHaveCount(1);
  });

  test("l'accueil reste court : six sections, l'équipe est sur À propos", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("index.html");
    await expect(page.locator("main > section, main > .cta-band")).toHaveCount(6);
    await page.goto("a-propos.html");
    await expect(page.getByRole("heading", { name: "Notre façon de travailler" })).toBeVisible();
    await expect(page.locator("#equipe .member").first()).toBeVisible();
    await expect(page.locator("#direction .member")).toHaveCount(4);
    await expect(page.locator("#direction .member").first()).toContainText("Alex OUEDRAOGO");
    await expect(page.locator("#direction .member").first()).toContainText("Président-directeur général");
  });
});

test.describe("Menu sur téléphone", () => {
  test("s'ouvre et se ferme", async ({ page, isMobile }) => {
    test.skip(!isMobile, "menu réservé aux petits écrans");
    await page.goto("index.html");
    const bouton = page.locator(".menu-toggle");
    await bouton.click();
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("Formulaire de contact", () => {
  const SUPABASE = "https://projet-test.supabase.co";

  async function configurer(page: Page) {
    await page.locator("#contact-form").evaluate((f, url) => {
      (f as HTMLFormElement).dataset.supabaseUrl = url;
      (f as HTMLFormElement).dataset.supabaseCle = "cle-publique-de-test";
    }, SUPABASE);
  }

  async function remplir(page: Page) {
    await page.getByLabel("Nom et prénom").fill("Awa Ouédraogo");
    await page.getByLabel("Téléphone ou e-mail").fill("awa@example.org");
    await page.getByLabel("Message").fill("Bonjour, je souhaite être prévenue.");
    await page.locator("input[name=consentement]").check();
  }

  test("l'objet est présélectionné depuis le lien", async ({ page }) => {
    await page.goto("contact.html?objet=entreprise");
    await expect(page.locator("#objet")).toHaveValue("entreprise");
  });

  test("signale les champs manquants", async ({ page }) => {
    await page.goto("contact.html");
    await page.getByRole("button", { name: "Envoyer le message" }).click();
    await expect(page.locator("#form-error")).toContainText("nom");
    await page.getByLabel("Nom et prénom").fill("Awa Ouédraogo");
    await page.getByLabel("Téléphone ou e-mail").fill("abc");
    await page.getByRole("button", { name: "Envoyer le message" }).click();
    await expect(page.locator("#form-error")).toContainText("téléphone");
    await page.getByLabel("Téléphone ou e-mail").fill("70 00 00 00");
    await page.getByRole("button", { name: "Envoyer le message" }).click();
    await expect(page.locator("#form-error")).toContainText("Cochez");
  });

  test("enregistre la demande dans la base de données", async ({ page }) => {
    let requete: { headers: Record<string, string>; corps: Record<string, unknown> } | undefined;
    await page.route(`${SUPABASE}/rest/v1/demandes`, async (route) => {
      requete = { headers: route.request().headers(), corps: route.request().postDataJSON() };
      await route.fulfill({ status: 201, body: "" });
    });
    await page.goto("contact.html?objet=formation");
    await configurer(page);
    await remplir(page);
    await page.getByRole("button", { name: "Envoyer le message" }).click();
    const confirmation = page.locator("#contact-confirmation");
    await expect(confirmation).toBeVisible();
    await expect(confirmation).toContainText("Message envoyé");
    await expect(confirmation).toContainText("Awa");
    await expect(confirmation).toContainText("awa@example.org");
    await expect(confirmation).toContainText("Être prévenu de la prochaine formation");
    await expect(page.locator("#contact-form")).toBeHidden();
    await confirmation.getByRole("button", { name: "Envoyer un autre message" }).click();
    await expect(page.locator("#contact-form")).toBeVisible();
    expect(requete?.headers["apikey"]).toBe("cle-publique-de-test");
    expect(requete?.corps).toMatchObject({
      nom: "Awa Ouédraogo", contact: "awa@example.org", objet: "formation", consentement: true,
      page_origine: "contact.html?objet=formation",
    });
    await expect(page.getByLabel("Nom et prénom")).toHaveValue("");
  });

  test("affiche le refus de la base en cas d'envois répétés", async ({ page }) => {
    await page.route(`${SUPABASE}/rest/v1/demandes`, (route) =>
      route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "P0001", message: "Trop de demandes envoyées récemment depuis ce contact." }) }));
    await page.goto("contact.html");
    await configurer(page);
    await remplir(page);
    await page.getByRole("button", { name: "Envoyer le message" }).click();
    await expect(page.locator("#form-error")).toContainText("Trop de demandes");
  });

  test("n'envoie rien quand un robot remplit le champ piège", async ({ page }) => {
    let appels = 0;
    await page.route(`${SUPABASE}/rest/v1/demandes`, (route) => { appels++; return route.fulfill({ status: 201, body: "" }); });
    await page.goto("contact.html");
    await configurer(page);
    await remplir(page);
    await page.locator("input[name=site_web]").fill("http://spam.example", { force: true });
    await page.getByRole("button", { name: "Envoyer le message" }).click();
    await expect(page.locator("#contact-confirmation")).toBeVisible();
    expect(appels).toBe(0);
  });
});

test.describe("Navigation sans rechargement", () => {
  test("les onglets changent de page sans recharger le site", async ({ page, isMobile }) => {
    const problemes = surveiller(page);
    await page.goto("index.html");
    const marqueur = await page.evaluate(() => ((window as unknown as { marqueur: number }).marqueur = Math.random()));
    const ouvrirMenu = async () => { if (isMobile) await page.click(".menu-toggle"); };
    await ouvrirMenu();
    await page.locator('#menu a[href="formations.html"]').click();
    await expect(page.locator("h1")).toContainText("pas à pas");
    await expect(page).toHaveURL(/formations\.html$/);
    await expect(page.locator('#menu a[aria-current="page"]')).toHaveText("Formations");
    // la même page JavaScript continue : aucun rechargement complet
    expect(await page.evaluate(() => (window as unknown as { marqueur?: number }).marqueur)).toBe(marqueur);
    // retour à l'accueil : l'animation redémarre une seule fois, sans reste de la visite précédente
    await page.locator("a.brand").click();
    await expect(page.locator("h1")).toContainText("Investir, ça s'apprend");
    await expect(page.locator(".hero-particles")).toHaveCount(1);
    await page.locator('.site-footer a.btn[href="contact.html"]').click();
    await expect(page.locator("h1")).toContainText("Parlons de votre projet");
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    await page.getByRole("button", { name: "Envoyer le message" }).click();
    await expect(page.locator("#form-error")).toContainText("nom");
    await page.goBack();
    await expect(page.locator("h1")).toContainText("Investir, ça s'apprend");
    expect(problemes).toEqual([]);
  });
});

test.describe("Assistant IA", () => {
  const URL_ASSISTANT = "https://projet-test.supabase.co/functions/v1/assistant";
  test.skip(!process.env.PUBLIC_ASSISTANT_URL, "assistant non configuré dans cette construction");

  test("répond au fil de l'eau, garde la conversation d'une page à l'autre", async ({ page, isMobile }) => {
    let corps: { messages: Array<{ role: string; content: string }> } | undefined;
    await page.route(URL_ASSISTANT, async (route) => {
      corps = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: "text/plain; charset=utf-8",
        body: "La **BRVM** est la bourse commune aux huit pays de l'UEMOA.\n- Siège à Abidjan\n- Accès par une SGI agréée\n\nVoir [nos formations](formations.html)." });
    });
    await page.goto("index.html");
    await page.locator(".ia-bouton").click();
    await expect(page.locator("#ia-fenetre")).toBeVisible();
    await page.locator(".ia-suggestion").first().click();
    const reponse = page.locator(".ia-msg-ia").last();
    await expect(reponse.locator("strong")).toHaveText("BRVM");
    await expect(reponse.locator("li")).toHaveCount(2);
    await expect(reponse.locator('a[href="formations.html"]')).toHaveText("nos formations");
    expect(corps?.messages.at(-1)).toEqual({ role: "user", content: "Qu'est-ce que la BRVM ?" });
    // la conversation reste ouverte en changeant de page
    if (isMobile) await page.locator(".ia-fermer").click();
    await page.locator('#menu a[href="formations.html"], a.brand').first().click({ force: true });
    await expect(page.locator(".ia-msg-moi")).toHaveCount(1);
  });

  test("n'interprète jamais le HTML reçu et signale les pannes", async ({ page }) => {
    await page.route(URL_ASSISTANT, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: '<img src=x onerror="window.pirate=1">[piège](javascript:alert(1))' }));
    await page.goto("index.html");
    await page.locator(".ia-bouton").click();
    await page.locator("#ia-question").fill("test");
    await page.keyboard.press("Enter");
    await expect(page.locator(".ia-msg-ia").last()).toContainText("<img");
    expect(await page.evaluate(() => (window as unknown as { pirate?: number }).pirate)).toBeUndefined();
    await expect(page.locator(".ia-msg-ia a")).toHaveCount(0);
    await page.unroute(URL_ASSISTANT);
    await page.route(URL_ASSISTANT, (route) => route.fulfill({ status: 429, body: "Vous avez posé beaucoup de questions en peu de temps." }));
    await page.locator("#ia-question").fill("encore");
    await page.keyboard.press("Enter");
    await expect(page.locator(".ia-msg-erreur")).toContainText("beaucoup de questions");
  });
});

test.describe("Assistant sans IA (réponses tirées du site)", () => {
  test.skip(!!process.env.PUBLIC_ASSISTANT_URL, "assistant IA configuré dans cette construction");

  test("répond à partir des guides et de la FAQ, et oriente sinon vers le contact", async ({ page }) => {
    await page.goto("index.html");
    await page.locator(".ia-bouton").click();
    await page.locator(".ia-suggestion", { hasText: "SGI" }).click();
    const reponse = page.locator(".ia-msg-ia").last();
    await expect(reponse).toContainText("Choisir une SGI");
    await expect(reponse.locator('a[href="ressources.html#choisir-sgi"]')).toBeVisible();
    await page.locator("#ia-question").fill("Est-ce que vous gérez mon argent ?");
    await page.keyboard.press("Enter");
    await expect(page.locator(".ia-msg-ia").last()).toContainText("Nous ne recevons jamais de fonds");
    await page.locator("#ia-question").fill("Quel temps fait-il demain ?");
    await page.keyboard.press("Enter");
    await expect(page.locator(".ia-msg-ia").last().locator('a[href="contact.html"]')).toBeVisible();
  });
});

test.describe("Espace membre", () => {
  const SB = process.env.PUBLIC_SUPABASE_URL ?? "";
  const CLE_SESSION = SB ? `sb-${new URL(SB).hostname.split(".")[0]}-auth-token` : "";

  test("sans base configurée, la connexion est annoncée « bientôt »", async ({ page }) => {
    test.skip(!!SB, "base configurée dans cette construction");
    await page.goto("connexion.html");
    await expect(page.getByRole("heading", { name: "Bientôt disponible" })).toBeVisible();
    await page.goto("formations.html");
    await expect(page.locator(".course-question").first()).toHaveAttribute("href", "espace.html?formation=decouverte");
  });

  test.describe("avec la base configurée", () => {
    test.skip(!SB, "base non configurée dans cette construction");

    test("envoie un lien de connexion et le confirme", async ({ page }) => {
      let corps: Record<string, unknown> | undefined;
      await page.route(`${SB}/auth/v1/otp*`, async (route) => { corps = route.request().postDataJSON(); await route.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
      await page.goto("connexion.html?retour=espace.html%3Fformation%3Davance");
      await page.getByLabel("Adresse e-mail").fill("awa@example.org");
      await page.locator("#form-connexion input[name=consentement]").check();
      await page.getByRole("button", { name: "Recevoir mon lien de connexion" }).click();
      await expect(page.getByRole("heading", { name: "Vérifiez votre boîte e-mail" })).toBeVisible();
      await expect(page.locator('[data-champ="email"]')).toHaveText("awa@example.org");
      expect(corps?.["email"]).toBe("awa@example.org");
    });

    test("sans connexion, l'espace renvoie vers la page de connexion", async ({ page }) => {
      await page.goto("espace.html?formation=avance");
      await expect(page).toHaveURL(/connexion\.html\?retour=espace\.html%3Fformation%3Davance/);
    });

    test("un membre connecté pose une question et voit la confirmation et les réponses", async ({ page }) => {
      const maintenant = Math.floor(Date.now() / 1000);
      const session = { access_token: "jeton-test", refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: maintenant + 3600,
        user: { id: "11111111-1111-1111-1111-111111111111", email: "awa@example.org", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
      await page.addInitScript(([cle, valeur]) => localStorage.setItem(cle!, valeur!), [CLE_SESSION, JSON.stringify(session)]);
      const questions = [{ id: 1, formation: "decouverte", question: "Faut-il un ordinateur ?", reponse: "Un téléphone suffit.", repondu_le: new Date().toISOString(), cree_le: new Date().toISOString() }];
      let insere: Record<string, unknown> | undefined;
      await page.route(`${SB}/rest/v1/questions_formation*`, async (route) => {
        if (route.request().method() === "POST") { insere = route.request().postDataJSON(); return route.fulfill({ status: 201, body: "" }); }
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(questions) });
      });
      await page.goto("espace.html?formation=avance");
      await expect(page.locator('[data-champ="email"]')).toHaveText("awa@example.org");
      await expect(page.locator("#formation")).toHaveValue("avance");
      await expect(page.locator(".question-repondue")).toContainText("Un téléphone suffit.");
      await page.getByLabel("Votre question").fill("Quelle est la durée de la formation avancée ?");
      await page.getByRole("button", { name: "Envoyer ma question" }).click();
      await expect(page.getByRole("heading", { name: "Question envoyée" })).toBeVisible();
      expect(insere).toEqual({ formation: "avance", question: "Quelle est la durée de la formation avancée ?" });
      await expect(page.locator(".lien-compte")).toContainText("Mon espace");
    });
  });
});

test.describe("Version anglaise", () => {
  test("chaque page propose sa traduction automatique en anglais", async ({ page }) => {
    await page.goto("formations.html");
    const lien = page.locator(".langue-en");
    await expect(lien).toBeVisible();
    const href = await lien.getAttribute("href");
    const url = new URL(href!);
    expect(url.hostname).toMatch(/\.translate\.goog$/);
    expect(url.pathname).toMatch(/formations\.html$/);
    expect(url.searchParams.get("_x_tr_sl")).toBe("fr");
    expect(url.searchParams.get("_x_tr_tl")).toBe("en");
    await expect(page.locator(".brand")).toHaveAttribute("translate", "no");
  });
});

test.describe("Outils pédagogiques", () => {
  test("le tableau de bord affiche les indices et cite le bulletin officiel", async ({ page }) => {
    await page.goto("marches.html");
    await expect(page.locator(".indice")).toHaveCount(4);
    await expect(page.locator(".indice").first()).toContainText("BRVM Composite");
    await expect(page.locator("a[href*='brvm.org']").first()).toBeVisible();
  });

  test("le terminal trace l'indice puis une société choisie dans la cote", async ({ page }) => {
    await page.goto("marches.html");
    await expect(page.locator(".terminal-graphique canvas").first()).toBeVisible();
    await expect(page.locator(".tl-symbole")).toHaveText("BRVMC");
    await page.locator('[data-periode="1M"]').click();
    await expect(page.locator('[data-periode="1M"]')).toHaveAttribute("aria-pressed", "true");
    await page.locator('[data-voir="SNTS"]').click();
    await expect(page.locator(".tl-symbole")).toHaveText("SNTS");
    await expect(page.locator(".tl-valeur")).toContainText("FCFA");
  });

  test("la cote se filtre et se trie", async ({ page }) => {
    await page.goto("marches.html");
    const lignes = page.locator(".cote-table tbody tr:visible");
    expect(await lignes.count()).toBeGreaterThan(40);
    await page.locator("[data-cote-recherche]").fill("sonatel");
    await expect(lignes).toHaveCount(1);
    await page.locator("[data-cote-recherche]").fill("");
    await page.locator("[data-cote-pays]").selectOption("Burkina Faso");
    await expect(lignes.first()).toContainText("BF");
    await page.locator('[data-tri="cours"]').click();
    await expect(page.locator('th[aria-sort="descending"]')).toHaveCount(1);
  });

  test("la fiche d'une société donne ses chiffres et sa source", async ({ page }) => {
    await page.goto("societe-snts.html");
    await expect(page.locator("h1")).toHaveText("SONATEL SN");
    await expect(page.locator(".societe-chiffres").first()).toContainText("FCFA");
    await expect(page.locator(".terminal-graphique canvas").first()).toBeVisible();
    await expect(page.locator("a[href*='brvm.org']").first()).toBeVisible();
  });

  test("l'actualité se filtre par zone et renvoie vers les éditeurs", async ({ page }) => {
    await page.goto("actualites.html");
    const visibles = page.locator(".actu:visible");
    // toute l'Afrique par défaut, puis l'UEMOA seule
    const afrique = await visibles.count();
    await page.getByRole("button", { name: "UEMOA", exact: true }).click();
    const uemoa = await visibles.count();
    expect(uemoa).toBeGreaterThan(0);
    expect(afrique).toBeGreaterThanOrEqual(uemoa);
    await expect(page.locator('.actu:visible[data-region="Afrique"]')).toHaveCount(0);
    await expect(page.locator(".actu a").first()).toHaveAttribute("target", "_blank");
  });

  test("le simulateur accepte les montants tapés librement et montre l'objectif", async ({ page }) => {
    await page.goto("simulateur.html");
    await expect(page.locator("[data-vide]")).toBeVisible();
    await expect(page.locator(".simu-graphique")).toBeHidden();
    await page.locator('input[name="frais"]').fill("0");
    await page.locator('input[name="scenario"][value="3"]').check();
    await page.locator('input[name="taux"]').fill("0");
    await page.locator('input[name="duree"]').fill("1");
    await page.locator('input[name="mensuel"]').pressSequentially("10 000");
    await expect(page.locator('input[name="mensuel"]')).toHaveValue(/^10\s000$/);
    await expect(page.locator(".simu-graphique")).toBeVisible();
    await expect(page.locator('[data-r="capital"]')).toHaveText(/^120\s000\sFCFA$/);
    await expect(page.locator(".simu-graphique svg rect.simu-barre-verse")).toHaveCount(1);
    await page.locator('input[name="objectif"]').pressSequentially("240000");
    await expect(page.locator('input[name="objectif"]')).toHaveValue(/^240\s000$/);
    await expect(page.locator(".simu-ligne-objectif")).toHaveCount(1);
    await expect(page.locator("[data-objectif]")).toContainText(/20\s000\sFCFA par mois/);
    await expect(page.locator("[data-objectif]")).toContainText("2 ans");
  });

  test("le glossaire se filtre en tapant un mot", async ({ page }) => {
    await page.goto("glossaire.html");
    await page.locator("[data-recherche]").fill("dividende");
    await expect(page.locator("#dividende")).toBeVisible();
    await expect(page.locator("#obligation")).toBeHidden();
    await page.locator("[data-recherche]").fill("zzzz");
    await expect(page.locator("[data-vide]")).toBeVisible();
  });

  test("les analyses se filtrent par thème et citent leurs sources", async ({ page }) => {
    await page.goto("analyses.html");
    await page.getByRole("button", { name: "Entreprises" }).click();
    await expect(page.locator(".analyse-une:visible, .analyse-carte:visible")).toHaveCount(1);
    await page.goto("analyse-brvm-2026-indices.html");
    await expect(page.locator(".analyse-sources a").first()).toHaveAttribute("href", /brvm\.org/);
  });
});
