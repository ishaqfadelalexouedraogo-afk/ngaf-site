import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = [
  "index.html", "a-propos.html", "formations.html", "entreprises.html", "ressources.html",
  "agenda.html", "faq.html", "contact.html", "mentions-legales.html", "confidentialite.html",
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
    await expect(page.locator(".hero-filigrane")).toHaveText("NGAF");
    await expect(page.locator(".hero .verre-engagement")).toContainText("Aucun argent reçu");
    await expect(page.locator(".hero .verre-engagement")).toBeVisible({ timeout: 8000 });
  });

  test("sans animations, la carte fixe s'affiche", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("index.html");
    await expect(page.locator(".hero-particles")).toHaveCount(0);
    await expect(page.locator(".hero-map")).toBeVisible();
    await expect(page.locator(".hero-map .uemoa.bf")).toHaveCount(1);
    await expect(page.locator(".hero-map .uemoa.ci")).toHaveCount(1);
  });

  test("les chiffres clés reflètent les contenus", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("index.html");
    await expect(page.locator(".facts dt").nth(1)).toHaveText("8");
    await expect(page.locator(".team-grid .member")).toHaveCount(4);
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
    await expect(page.locator("#form-success")).toContainText("bien enregistrée");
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
    await expect(page.locator("#form-success")).toBeVisible();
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
    await expect(page.locator("h1")).toContainText("Comprendre la bourse");
    await expect(page.locator(".hero-particles")).toHaveCount(1);
    await ouvrirMenu();
    await page.locator('#menu a[href="contact.html"]').click();
    await expect(page.locator("h1")).toContainText("Parlons de votre projet");
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    await page.getByRole("button", { name: "Envoyer le message" }).click();
    await expect(page.locator("#form-error")).toContainText("nom");
    await page.goBack();
    await expect(page.locator("h1")).toContainText("Comprendre la bourse");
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
