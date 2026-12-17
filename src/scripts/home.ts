// NextGen Africa Finance — animations de la page d'accueil
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// L'Afrique en particules : le continent se compose au chargement, puis son contour se dessine ;
// le Burkina Faso et la Côte d'Ivoire sont mis en avant. Ensuite, des vagues parcourent le continent
// en permanence, avec un reflet doré, y compris pendant le défilement de la page. Les particules
// s'écartent au passage de la souris.
//
// Le site navigue sans recharger la page (Astro ClientRouter) : l'animation démarre à chaque
// arrivée sur l'accueil (« astro:page-load ») et s'arrête proprement avant de le quitter.
gsap.registerPlugin(ScrollTrigger);
const nettoyages: Array<() => void> = [];

function demarrer(): void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hero = document.querySelector<HTMLElement>(".hero");
  const figure = hero?.querySelector<HTMLElement>(".hero-figure");
  const svg = figure?.querySelector<SVGSVGElement>(".hero-map");
  if (!hero || !svg || reduce) return;

  // ---------- Hasard reproductible ----------
  let seed = 20270201;
  const rand = () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---------- Réglages selon l'appareil ----------
  const VB = { x: -20, y: -10, w: 740, h: 750 };
  const mobile = window.matchMedia("(max-width: 720px)").matches;
  const modeste = mobile || (navigator.hardwareConcurrency ?? 8) <= 4;
  const STEP = mobile ? 7.5 : modeste ? 6 : 5;          // écart entre particules : moins de particules sur petit appareil
  const IMAGE_MS = mobile ? 1000 / 30 : 0;                // 30 images par seconde sur téléphone, 60 ailleurs

  hero.classList.add("has-particles");

  // Les calculs lourds attendent que la page soit affichée et interactive.
  let detruit = false;
  const lancer = (): void => {
    if (detruit) return;
    // ---------- Échantillonnage du continent ----------
    const off = document.createElement("canvas");
    off.width = VB.w; off.height = VB.h;
    const octx = off.getContext("2d", { willReadFrequently: true })!;
    octx.translate(-VB.x, -VB.y);
    const remplir = (sel: string, color: string) => svg.querySelectorAll(sel).forEach((p) => { octx.fillStyle = color; octx.fill(new Path2D(p.getAttribute("d") ?? "")); });
    remplir("path.land", "#0000ff");
    remplir("path.uemoa", "#ff0000");
    remplir("path.uemoa.bf", "#00ff00");
    remplir("path.uemoa.ci", "#ff00ff");
    const img = octx.getImageData(0, 0, VB.w, VB.h).data;

    const hx: number[] = [], hy: number[] = [], kind: number[] = [];
    for (let y = 0; y < VB.h; y += STEP) {
      for (let x = 0; x < VB.w; x += STEP) {
        const sx = Math.min(VB.w - 1, Math.round(x + (rand() - 0.5) * STEP * 0.9));
        const sy = Math.min(VB.h - 1, Math.round(y + (rand() - 0.5) * STEP * 0.9));
        const i = (sy * VB.w + sx) * 4;
        if (img[i + 3] < 200) continue;
        hx.push(sx); hy.push(sy);
        // 0 continent, 1 autres pays de l'UEMOA, 2 Burkina Faso, 3 Côte d'Ivoire
        const r = img[i], gg = img[i + 1], b = img[i + 2];
        kind.push(gg > 128 ? 2 : r > 128 && b > 128 ? 3 : r > 128 ? 1 : 0);
      }
    }
    // particules regroupées par couleur : une seule couleur à régler par groupe
    const ordre = [...hx.keys()].sort((a, b) => kind[a] - kind[b]);
    const N = ordre.length;
    const STARS = mobile ? 60 : 140;
    const T = N + STARS;
    const px = new Float32Array(N), py = new Float32Array(N), k8 = new Uint8Array(N);
    ordre.forEach((src, i) => { px[i] = hx[src]; py[i] = hy[src]; k8[i] = kind[src]; });
    const pz = new Float32Array(T);
    const ox = new Float32Array(T), oy = new Float32Array(T), vx = new Float32Array(T), vy = new Float32Array(T);
    const delay = new Float32Array(T), phase = new Float32Array(T), sx0 = new Float32Array(T), sy0 = new Float32Array(T);
    for (let i = 0; i < T; i++) {
      pz[i] = rand() * 2 - 1;
      delay[i] = rand() * 0.55;
      phase[i] = rand() * Math.PI * 2;
      sx0[i] = rand(); sy0[i] = rand();
    }
    const centre = (k: number): [number, number] => { let x = 0, y = 0, n = 0; for (let i = 0; i < N; i++) if (k8[i] === k) { x += px[i]; y += py[i]; n++; } return [x / (n || 1), y / (n || 1)]; };
    const [bfx, bfy] = centre(2), [cix, ciy] = centre(3);
    const debutGroupe = [0, 1, 2, 3, 4].map((k) => { const i = k8.findIndex((v) => v >= k); return i === -1 ? N : i; });
    const formes = (sel: string) => [...svg.querySelectorAll(sel)].map((p) => new Path2D(p.getAttribute("d") ?? ""));
    const tousPays = formes("path.land, path.uemoa"), bfForme = formes("path.uemoa.bf"), ciForme = formes("path.uemoa.ci"), uemoaFormes = formes("path.uemoa");

    // ---------- Toile et couches précalculées ----------
    const canvas = document.createElement("canvas");
    canvas.className = "hero-particles";
    canvas.setAttribute("aria-hidden", "true");
    // sur téléphone, la toile ne couvre que la carte (trois fois moins de pixels à redessiner)
    const conteneur: HTMLElement = mobile && figure ? figure : hero;
    if (conteneur !== hero) canvas.classList.add("hero-particles-carte");
    conteneur.prepend(canvas);
    const ctx = canvas.getContext("2d")!;
    const nouvelleCouche = () => document.createElement("canvas");
    const contours = nouvelleCouche();   // frontières et pays mis en avant, dessinés une fois
    const repos = nouvelleCouche();      // particules au repos, dessinées une fois
    const halo = nouvelleCouche();       // halo doré réutilisable
    halo.width = halo.height = 128;
    {
      const h = halo.getContext("2d")!;
      const g = h.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(217,182,114,1)"); g.addColorStop(1, "rgba(217,182,114,0)");
      h.fillStyle = g; h.fillRect(0, 0, 128, 128);
    }
    let W = 0, H = 0, dpr = 1, scale = 1, mx = 0, my = 0, reposAJour = false;

    // continent, autres pays de l'UEMOA, Burkina Faso, Côte d'Ivoire
    const COLORS = ["rgb(255,240,205)", "rgb(255,236,190)", "rgb(255,255,250)", "rgb(255,246,220)"];
    const ALPHA = [0.38, 0.5, 0.9, 0.8];
    const SIZE = [1.25, 1.4, 1.8, 1.7];
    const taille = (i: number) => SIZE[k8[i]] * (0.85 + scale * 0.5) * (0.8 + 0.2 * (pz[i] + 1));

    // Les couches précalculées ne couvrent que le cadre de la carte (X0, Y0 : son coin, en pixels de la toile).
    // Sur petit appareil, elles sont préparées en résolution standard puis agrandies : deux fois moins de pixels.
    let X0 = 0, Y0 = 0, dprCouche = 1;
    const cadre = () => ({ x: mx, y: my - 24, w: VB.w * scale, h: VB.h * scale + 48 });
    const dessinerContours = () => {
      const f = cadre();
      contours.width = Math.ceil(f.w * dprCouche) + 2; contours.height = Math.ceil(f.h * dprCouche) + 2;
      const c = contours.getContext("2d")!;
      c.setTransform(dprCouche * scale, 0, 0, dprCouche * scale, dprCouche * (mx - VB.x * scale - f.x), dprCouche * (my - VB.y * scale - f.y));
      c.lineJoin = "round";
      // continent doré en volume : dégradé or, ombre portée, puis reflet clair en haut à gauche
      const or = c.createLinearGradient(40, 0, 620, 740);
      or.addColorStop(0, "#F1D9A2"); or.addColorStop(0.35, "#DDB872"); or.addColorStop(0.7, "#B89050"); or.addColorStop(1, "#7A5A24");
      c.save();
      c.shadowColor = "rgba(0,0,0,0.55)"; c.shadowBlur = 30 * dprCouche; c.shadowOffsetY = 18 * dprCouche;
      c.fillStyle = or; tousPays.forEach((f) => c.fill(f));
      c.restore();
      // second passage sans ombre : chaque pays projetait son ombre sur ses voisins
      c.fillStyle = or; tousPays.forEach((f) => c.fill(f));
      const reflet = c.createLinearGradient(0, 0, 700, 740);
      reflet.addColorStop(0, "rgba(255,255,255,0.3)"); reflet.addColorStop(0.4, "rgba(255,255,255,0)");
      c.fillStyle = reflet; tousPays.forEach((f) => c.fill(f));
      // frontières fines et pays mis en avant
      c.lineWidth = 0.8 / scale; c.strokeStyle = "rgba(3,13,39,0.28)";
      tousPays.forEach((f) => c.stroke(f));
      c.fillStyle = "rgba(255,244,214,0.16)"; uemoaFormes.forEach((f) => c.fill(f));
      c.fillStyle = "rgba(255,241,208,0.6)"; ciForme.forEach((f) => c.fill(f));
      c.fillStyle = "rgba(255,247,226,0.88)"; bfForme.forEach((f) => c.fill(f));
      c.lineWidth = 2 / scale;
      c.strokeStyle = "rgba(255,250,235,0.95)"; ciForme.forEach((f) => c.stroke(f));
      c.strokeStyle = "rgba(255,255,255,1)"; bfForme.forEach((f) => c.stroke(f));
    };
    // image au repos : contours et particules fusionnés en une seule couche
    const dessinerRepos = () => {
      const f = cadre();
      repos.width = contours.width; repos.height = contours.height;
      const c = repos.getContext("2d")!;
      c.drawImage(contours, 0, 0);
      c.setTransform(dprCouche, 0, 0, dprCouche, -f.x * dprCouche, -f.y * dprCouche);
      for (let k = 0; k < 4; k++) {
        c.fillStyle = COLORS[k]; c.globalAlpha = ALPHA[k] * 0.875;
        for (let i = debutGroupe[k]; i < debutGroupe[k + 1]; i++) { const s = taille(i); c.fillRect(mx + px[i] * scale, my + py[i] * scale, s, s); }
      }
      reposAJour = true;
    };
    const layout = (): void => {
      dpr = Math.min(window.devicePixelRatio || 1, modeste ? 1.5 : 2);
      W = conteneur.clientWidth; H = conteneur.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      const hr = conteneur.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      scale = Math.min(sr.width / VB.w, sr.height / VB.h);
      mx = sr.left - hr.left + (sr.width - VB.w * scale) / 2;
      my = sr.top - hr.top + (sr.height - VB.h * scale) / 2;
      dprCouche = modeste ? 1 : dpr;
      X0 = Math.round(cadre().x * dpr); Y0 = Math.round(cadre().y * dpr);
      dessinerContours();
      reposAJour = false;
    };
    layout();
    const observateur = new ResizeObserver(layout);
    observateur.observe(conteneur);
    observateur.observe(svg);
    document.fonts?.ready.then(layout);

    // ---------- Souris ----------
    let mouseX = -9999, mouseY = -9999, dernierMouvement = -1e9;
    hero.addEventListener("pointermove", (e) => {
      const r = conteneur.getBoundingClientRect();
      mouseX = e.clientX - r.left; mouseY = e.clientY - r.top;
      dernierMouvement = performance.now();
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { mouseX = mouseY = -9999; });

    // ---------- Rendu ----------
    const start = performance.now();
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
    let running = true, derniereImage = 0, agitation = 1, visible = true;

    // Vagues : le continent est découpé en fines bandes verticales, chacune décalée selon deux ondes
    // qui se superposent. Toutes les couches (contours, particules, halos, repères) suivent la même onde.
    const BANDE = mobile ? 5 : modeste ? 4 : 3;          // largeur d'une bande, en pixels écran
    let decalages = new Float32Array(0);                 // décalage vertical de chaque bande pour l'image en cours
    const vagueEn = (x: number): number => {
      const i = Math.floor((x - mx) / BANDE);
      return decalages[Math.min(Math.max(i, 0), decalages.length - 1)] ?? 0;
    };
    const calculerVagues = (t: number): void => {
      const n = Math.ceil((VB.w * scale) / BANDE) + 1;
      if (decalages.length !== n) decalages = new Float32Array(n);
      const a1 = 7 * Math.max(scale, 0.55), a2 = 2.6 * Math.max(scale, 0.55);   // houle douce
      for (let i = 0; i < n; i++) {
        const x = i * BANDE;
        decalages[i] = a1 * Math.sin(x * 0.022 - t * 0.0011) + a2 * Math.sin(x * 0.061 + t * 0.0015 + 1.3);
      }
    };
    // recopie une couche précalculée en la faisant onduler, bande par bande (toile en pixels réels)
    const onduler = (source: HTMLCanvasElement): void => {
      const k = dpr / dprCouche;
      const pas = Math.max(1, Math.round(BANDE * dprCouche));
      for (let x = 0, i = 0; x < source.width; x += pas, i++) {
        const l = Math.min(pas, source.width - x);
        ctx.drawImage(source, x, 0, l, source.height, X0 + x * k, Y0 + (decalages[i] ?? 0) * dpr, l * k, source.height * k);
      }
    };

    function frame(now: number): void {
      if (!running) return;
      requestAnimationFrame(frame);
      if (IMAGE_MS && now - derniereImage < IMAGE_MS - 1) return;
      derniereImage = now;

      const t = now - start;
      const intro = Math.min(1, t / 2600);
      const lines = Math.min(1, Math.max(0, (t - 1500) / 1400));   // les contours apparaissent après l'assemblage
      calculerVagues(t);
      // calcul particule par particule seulement pendant l'assemblage ou au passage de la souris ;
      // le reste du temps, on fait onduler l'image déjà dessinée (beaucoup plus léger)
      const actif = intro < 1 || now - dernierMouvement < 1500 || agitation > 0.05;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // halos : Burkina Faso et Côte d'Ivoire
      const pulse = 0.6 + 0.4 * Math.sin(t * 0.0021);
      const dessinerHalo = (x: number, y: number, rayon: number, a: number) => {
        if (a <= 0.005) return;
        const r = rayon * scale + 30, cx = mx + x * scale;
        ctx.globalAlpha = a;
        ctx.drawImage(halo, cx - r, my + y * scale + vagueEn(cx) - r, r * 2, r * 2);
      };
      dessinerHalo(bfx, bfy, 120, 0.30 * pulse * intro);
      dessinerHalo(cix, ciy, 110, 0.22 * (1.4 - pulse) * intro);

      if (actif) {
        reposAJour = reposAJour && intro >= 1;
        // contours ondulés
        if (lines > 0) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = lines;
          onduler(contours);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        const R = 80 * Math.max(scale, 0.6), R2 = R * R;
        let energie = 0;
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = COLORS[k];
          const base = ALPHA[k];
          let alphaCourant = -1;
          for (let i = debutGroupe[k]; i < debutGroupe[k + 1]; i++) {
            let x = mx + px[i] * scale;
            let y = my + py[i] * scale + vagueEn(x);
            // assemblage au chargement
            const a = intro < 1 ? easeOut(Math.min(1, Math.max(0, (intro - delay[i]) / (1 - delay[i] + 1e-6)))) : 1;
            if (a < 1) { x = sx0[i] * W + (x - sx0[i] * W) * a; y = sy0[i] * H + (y - sy0[i] * H) * a; }
            // la souris écarte les particules, un ressort les ramène
            const ddx = x + ox[i] - mouseX, ddy = y + oy[i] - mouseY, d2 = ddx * ddx + ddy * ddy;
            if (d2 < R2) { const n = Math.sqrt(d2) || 1; const f = (1 - n / R) * 2.2; vx[i] += (ddx / n) * f; vy[i] += (ddy / n) * f; }
            if (vx[i] !== 0 || ox[i] !== 0 || vy[i] !== 0 || oy[i] !== 0) {
              vx[i] = (vx[i] - ox[i] * 0.06) * 0.86; vy[i] = (vy[i] - oy[i] * 0.06) * 0.86;
              ox[i] += vx[i]; oy[i] += vy[i];
              const e = Math.abs(ox[i]) + Math.abs(oy[i]);
              if (e < 0.01 && Math.abs(vx[i]) + Math.abs(vy[i]) < 0.01) { ox[i] = oy[i] = vx[i] = vy[i] = 0; } else energie += e;
            }
            // transparence arrondie : moins de changements d'état, beaucoup plus rapide
            const alpha = Math.round(base * (0.25 + 0.75 * a) * 16) / 16;
            if (alpha !== alphaCourant) { ctx.globalAlpha = alpha; alphaCourant = alpha; }
            const s = taille(i);
            ctx.fillRect(x + ox[i], y + oy[i], s, s);
          }
        }
        agitation = energie / Math.max(1, N) * 50;
      } else {
        if (!reposAJour) dessinerRepos();
        // continent ondulé (une seule couche), puis reflet doré appliqué sur ce qui est déjà dessiné
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        onduler(repos);
        const bw = repos.width * (dpr / dprCouche), bh = repos.height * (dpr / dprCouche);
        // le reflet traverse le continent d'ouest en est toutes les 7 secondes environ
        const cycle = (t % 7000) / 7000;
        const rx = X0 + (cycle * 1.6 - 0.3) * bw, larg = 150 * scale * dpr + 40;
        const g = ctx.createLinearGradient(rx - larg, Y0, rx + larg, Y0 + bh * 0.35);
        g.addColorStop(0, "rgba(255,244,214,0)"); g.addColorStop(0.5, "rgba(255,244,214,0.5)"); g.addColorStop(1, "rgba(255,244,214,0)");
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = g;
        ctx.fillRect(X0, Y0, bw, bh);
        ctx.globalCompositeOperation = "source-over";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        // scintillement : quelques particules s'illuminent à tour de rôle
        const pas = 18, decalage = Math.floor(t / 90) % pas;
        ctx.fillStyle = "rgb(255,248,230)";
        for (let i = decalage; i < N; i += pas) {
          const lueur = Math.sin(t * 0.004 + phase[i] * 3);
          if (lueur < 0.55) continue;
          ctx.globalAlpha = (lueur - 0.55) * 1.6;
          const s = taille(i), x = mx + px[i] * scale;
          ctx.fillRect(x, my + py[i] * scale + vagueEn(x), s, s);
        }
      }

      // repère de la BRVM (Abidjan), comme dans la légende
      {
        const ax = mx + 160 * scale, ay = my + 337 * scale + vagueEn(ax);
        const ring = (t / 2200) % 1;
        ctx.strokeStyle = "#fff";
        ctx.globalAlpha = intro; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(ax, ay, 5.5, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = intro * (1 - ring); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(ax, ay, 6 + 16 * ring, 0, Math.PI * 2); ctx.stroke();
      }
      // étiquettes reliées par un trait fin : Burkina Faso et Côte d'Ivoire
      if (lines > 0 && W > 720) {
        const etiquette = (x: number, y: number, lx: number, ly: number, text: string, color: string) => {
          const ax0 = mx + x * scale, ay = my + y * scale + vagueEn(ax0);
          const bx0 = mx + lx * scale, by0 = my + ly * scale + vagueEn(ax0);
          ctx.globalAlpha = lines;
          ctx.strokeStyle = color; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(ax0, ay); ctx.lineTo(bx0, by0); ctx.lineTo(bx0 + (lx < x ? -14 : 14), by0); ctx.stroke();
          ctx.beginPath(); ctx.arc(ax0, ay, 2.5, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
          ctx.font = "500 14px Sora, system-ui, sans-serif";
          ctx.textBaseline = "middle"; ctx.textAlign = lx < x ? "right" : "left";
          const tx = bx0 + (lx < x ? -20 : 20);
          // étiquette sur pastille bleu nuit, lisible sur le continent doré comme sur le fond
          const lt = ctx.measureText(text).width, px0 = lx < x ? tx - lt - 10 : tx - 10;
          ctx.fillStyle = "rgba(3,13,39,0.88)";
          ctx.beginPath(); ctx.roundRect(px0, by0 - 13, lt + 20, 26, 13); ctx.fill();
          ctx.fillStyle = color; ctx.fillText(text, tx, by0);
        };
        etiquette(bfx, bfy, bfx + 70, bfy - 150, "Burkina Faso", "rgb(252,238,205)");
        etiquette(cix, ciy + 8, cix - 20, ciy + 120, "Côte d'Ivoire", "rgb(232,200,135)");
        ctx.textAlign = "left";
      }
      // étoiles de fond
      ctx.fillStyle = "#fff";
      for (let i = N; i < T; i++) {
        ctx.globalAlpha = (0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.0012 + phase[i]))) * intro;
        const s = 1 + (pz[i] + 1) * 0.6;
        ctx.fillRect(sx0[i] * W, sy0[i] * H, s, s);
      }
      ctx.globalAlpha = 1;
    }
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      const was = running; running = visible && !detruit;
      if (running && !was) requestAnimationFrame(frame);
    });
    io.observe(hero);
    requestAnimationFrame(frame);
    nettoyages.push(() => { running = false; observateur.disconnect(); io.disconnect(); });
  };
  nettoyages.push(() => { detruit = true; });

  if ("requestIdleCallback" in window) window.requestIdleCallback(lancer, { timeout: 500 });
  else setTimeout(lancer, 60);

  // ---------- Défilement (GSAP + ScrollTrigger) ----------
  // tout ce que crée GSAP est rangé dans une « portée » annulable d'un coup en quittant la page
  const portee = gsap.context(() => {
  // ---------- Le parcours s'allume étape par étape ----------
  const steps = document.querySelector(".journey .steps");
  if (steps) {
    const items = [...steps.children] as HTMLElement[];
    steps.classList.add("js-progress");
    ScrollTrigger.create({
      trigger: steps, start: "top 80%", end: "bottom 50%", scrub: true,
      onUpdate: (s) => {
        const pos = s.progress * (items.length - 1);
        items.forEach((li, i) => {
          li.classList.toggle("is-active", s.progress > 0 && pos >= i - 0.02);
          li.style.setProperty("--fill", Math.min(1, Math.max(0, pos - i)).toFixed(3));
        });
      },
    });
  }

  // ---------- La phrase forte s'allume mot à mot ----------
  const statement = document.querySelector<HTMLElement>(".statement h2");
  if (statement) {
    statement.setAttribute("aria-label", statement.textContent);
    statement.innerHTML = statement.textContent.trim().split(/\s+/)
      .map((w) => `<span class="word" aria-hidden="true">${w}</span>`).join(" ");
    // départ en gris lisible (contraste suffisant), arrivée dans la couleur du titre
    gsap.fromTo(statement.querySelectorAll(".word"), { color: "#646E86" }, {
      color: getComputedStyle(statement).color, stagger: 0.08, ease: "none",
      scrollTrigger: { trigger: statement, start: "top 85%", end: "bottom 45%", scrub: true },
    });
  }

  // ---------- Les chiffres clés défilent ----------
  document.querySelectorAll(".facts dt").forEach((dt) => {
    const end = parseInt(dt.textContent, 10);
    if (!end) return;
    const from = end > 1000 ? end - 12 : 0;
    const obj = { v: from };
    dt.textContent = String(from);
    gsap.to(obj, {
      v: end, duration: end > 1000 ? 1.4 : 1.6, ease: "power2.out",
      onUpdate: () => { dt.textContent = String(Math.round(obj.v)); },
      scrollTrigger: { trigger: dt, start: "top 88%", once: true },
    });
  });

  // ---------- Faisceau de lumière dans l'appel à l'action ----------
  const band = document.querySelector(".cta-band");
  if (band) {
    const beam = document.createElement("div");
    beam.className = "beam"; beam.setAttribute("aria-hidden", "true");
    band.prepend(beam);
    gsap.fromTo(beam, { scaleY: 0, opacity: 0 }, {
      scaleY: 1, opacity: 1, ease: "power2.out", duration: 1.6,
      scrollTrigger: { trigger: band, start: "top 80%", once: true },
    });
  }

  // les polices et la carte modifient la mise en page : on recalcule
  });
  nettoyages.push(() => portee.revert());

  // les polices et images modifient la mise en page : on recalcule les déclencheurs
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  if (document.readyState !== "complete") window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
}

/** Lance les animations de l'accueil (appelé par la page, une fois celle-ci affichée). */
export function lancerAccueil(): void {
  if (document.querySelector(".hero")) demarrer();
}
/** Arrête proprement les animations avant de quitter l'accueil. */
export function arreterAccueil(): void {
  nettoyages.splice(0).forEach((arreter) => arreter());
}
