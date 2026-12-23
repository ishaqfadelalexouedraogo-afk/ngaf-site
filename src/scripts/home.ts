// NextGen Africa Finance — animations de la page d'accueil

// L'Afrique en points de lumière : le continent se compose au chargement. Ensuite, des ondes partent
// de la BRVM (Abidjan) et traversent le continent, et une lueur relie Abidjan aux autres grandes places
// boursières du continent, dont le nom s'éclaire à son arrivée. Le curseur fait naître de petites ondes là où il passe.
//
// Le site navigue sans recharger la page (Astro ClientRouter) : l'animation démarre à chaque
// arrivée sur l'accueil (« astro:page-load ») et s'arrête proprement avant de le quitter.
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
    const img = octx.getImageData(0, 0, VB.w, VB.h).data;

    const hx: number[] = [], hy: number[] = [], kind: number[] = [];
    for (let y = 0; y < VB.h; y += STEP) {
      for (let x = 0; x < VB.w; x += STEP) {
        const sx = Math.min(VB.w - 1, Math.round(x + (rand() - 0.5) * STEP * 0.9));
        const sy = Math.min(VB.h - 1, Math.round(y + (rand() - 0.5) * STEP * 0.9));
        const i = (sy * VB.w + sx) * 4;
        if (sy < 8 || img[i + 3] < 200) continue;   // rien au-dessus de la Tunisie
        hx.push(sx); hy.push(sy);
        // 0 continent, 1 pays de la BRVM, un peu plus clairs
        kind.push(img[i] > 128 ? 1 : 0);
      }
    }
    // particules regroupées par couleur : une seule couleur à régler par groupe
    const ordre = [...hx.keys()].sort((a, b) => kind[a] - kind[b]);
    const N = ordre.length;
    const STARS = mobile ? 60 : 140;
    const T = N + STARS;
    const px = new Float32Array(N), py = new Float32Array(N), k8 = new Uint8Array(N);
    ordre.forEach((src, i) => { px[i] = hx[src]; py[i] = hy[src]; k8[i] = kind[src]; });
    const pz = new Float32Array(T), delay = new Float32Array(T), phase = new Float32Array(T), sx0 = new Float32Array(T), sy0 = new Float32Array(T);
    for (let i = 0; i < T; i++) {
      pz[i] = rand() * 2 - 1;
      delay[i] = rand() * 0.55;
      phase[i] = rand() * Math.PI * 2;
      sx0[i] = rand(); sy0[i] = rand();
    }
    const debutGroupe = [0, 1, 2].map((k) => { const i = k8.findIndex((v) => v >= k); return i === -1 ? N : i; });
    const formes = (sel: string) => [...svg.querySelectorAll(sel)].map((p) => new Path2D(p.getAttribute("d") ?? ""));
    const tousPays = formes("path.land, path.uemoa"), uemoaFormes = formes("path.uemoa");

    // ---------- Géographie du récit : la BRVM à Abidjan, reliée aux grandes places boursières africaines ----------
    // mêmes repères que les points : l'origine est le coin de la carte (VB), pas le zéro du dessin
    const ABIDJAN = { x: 140 - VB.x, y: 327 - VB.y };
    const villes = [...svg.querySelectorAll<SVGCircleElement>("circle.city")].map((c) => ({ x: +c.getAttribute("cx")! - VB.x, y: +c.getAttribute("cy")! - VB.y, nom: c.dataset.nom ?? "" }));
    // arc entre Abidjan et chaque place : courbe tendue vers le nord
    const arcs = villes.map((v) => {
      const dx = v.x - ABIDJAN.x, dy = v.y - ABIDJAN.y, l = Math.hypot(dx, dy) || 1;
      const sens = dx >= 0 ? -1 : 1;
      return { x0: ABIDJAN.x, y0: ABIDJAN.y, x1: v.x, y1: v.y, cx: (ABIDJAN.x + v.x) / 2 + sens * (dy / l) * l * 0.28, cy: (ABIDJAN.y + v.y) / 2 - sens * (dx / l) * l * 0.28 - l * 0.12 };
    });
    const surArc = (a: typeof arcs[number], u: number): [number, number] => {
      const m = 1 - u;
      return [m * m * a.x0 + 2 * m * u * a.cx + u * u * a.x1, m * m * a.y0 + 2 * m * u * a.cy + u * u * a.y1];
    };
    // distance de chaque point à Abidjan (en unités de la carte) : sert aux ondes et à la lumière
    const dA = new Float32Array(N);
    for (let i = 0; i < N; i++) dA[i] = Math.hypot(px[i] - ABIDJAN.x, py[i] - ABIDJAN.y);

    // ---------- Toile et couche fixe ----------
    const canvas = document.createElement("canvas");
    canvas.className = "hero-particles";
    canvas.setAttribute("aria-hidden", "true");
    // sur téléphone, la toile ne couvre que la carte (trois fois moins de pixels à redessiner)
    const conteneur: HTMLElement = mobile && figure ? figure : hero;
    if (conteneur !== hero) canvas.classList.add("hero-particles-carte");
    conteneur.prepend(canvas);
    const ctx = canvas.getContext("2d")!;
    const fixe = document.createElement("canvas");   // continent en points, frontières et arcs : dessinés une seule fois
    const halo = document.createElement("canvas");   // halo doré réutilisable
    halo.width = halo.height = 128;
    {
      const h = halo.getContext("2d")!;
      const g = h.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,226,160,1)"); g.addColorStop(0.35, "rgba(217,182,114,.45)"); g.addColorStop(1, "rgba(217,182,114,0)");
      h.fillStyle = g; h.fillRect(0, 0, 128, 128);
    }
    let W = 0, H = 0, dpr = 1, scale = 1, mx = 0, my = 0, fixeAJour = false;

    // continent, pays de la BRVM
    const COLORS = ["rgb(217,182,114)", "rgb(228,196,133)"];
    const ALPHA = [0.8, 0.9];
    const SIZE = [1.55, 1.7];
    // la lumière vient de la BRVM : les points s'éteignent doucement en s'éloignant d'Abidjan
    const lumiere = (i: number) => (k8[i] === 0 ? 0.72 + 0.28 * Math.exp(-dA[i] / 480) : 1);
    const taille = (i: number) => SIZE[k8[i]] * (0.8 + scale * 0.55) * (0.8 + 0.2 * (pz[i] + 1));

    let X0 = 0, Y0 = 0, dprCouche = 1;
    const cadre = () => ({ x: mx - 10, y: my - 10, w: VB.w * scale + 20, h: VB.h * scale + 20 });
    const dessinerFixe = () => {
      const f = cadre();
      fixe.width = Math.ceil(f.w * dprCouche); fixe.height = Math.ceil(f.h * dprCouche);
      const c = fixe.getContext("2d")!;
      // dans le repère de la carte
      c.setTransform(dprCouche * scale, 0, 0, dprCouche * scale, dprCouche * (mx - VB.x * scale - f.x), dprCouche * (my - VB.y * scale - f.y));
      c.lineJoin = "round";
      c.fillStyle = "rgba(217,182,114,0.05)"; tousPays.forEach((p) => c.fill(p));
      c.fillStyle = "rgba(240,214,160,0.08)"; uemoaFormes.forEach((p) => c.fill(p));
      c.lineWidth = 1 / scale; c.strokeStyle = "rgba(240,214,160,0.2)"; uemoaFormes.forEach((p) => c.stroke(p));
      // arcs fins entre Abidjan et les autres places
      c.translate(VB.x, VB.y);
      c.lineWidth = 1.1 / scale; c.strokeStyle = "rgba(255,236,196,0.42)";
      for (const a of arcs) { c.beginPath(); c.moveTo(a.x0, a.y0); c.quadraticCurveTo(a.cx, a.cy, a.x1, a.y1); c.stroke(); }
      // points du continent, groupés par couleur
      c.setTransform(dprCouche, 0, 0, dprCouche, -f.x * dprCouche, -f.y * dprCouche);
      for (let k = 0; k < 2; k++) {
        c.fillStyle = COLORS[k];
        for (let i = debutGroupe[k]; i < debutGroupe[k + 1]; i++) {
          c.globalAlpha = ALPHA[k] * lumiere(i);
          const s = taille(i);
          c.beginPath(); c.arc(mx + px[i] * scale, my + py[i] * scale, s / 2, 0, Math.PI * 2); c.fill();
        }
      }
      c.globalAlpha = 1;
      // places boursières
      c.fillStyle = "rgb(255,246,224)";
      for (const v of villes) { c.beginPath(); c.arc(mx + v.x * scale, my + v.y * scale, 3, 0, Math.PI * 2); c.fill(); }
      fixeAJour = true;
    };
    const layout = (): void => {
      dpr = Math.min(window.devicePixelRatio || 1, modeste ? 1.5 : 2);
      W = conteneur.clientWidth; H = conteneur.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      const hr = conteneur.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      scale = Math.min(sr.width / VB.w, sr.height / VB.h);
      mx = sr.left - hr.left + (sr.width - VB.w * scale) / 2;
      my = sr.top - hr.top + (sr.height - VB.h * scale) / 2;
      dprCouche = modeste ? Math.min(dpr, 1.5) : dpr;
      X0 = Math.round(cadre().x * dpr); Y0 = Math.round(cadre().y * dpr);
      fixeAJour = false;
    };
    layout();
    const observateur = new ResizeObserver(layout);
    observateur.observe(conteneur);
    observateur.observe(svg);
    document.fonts?.ready.then(layout);

    // ---------- Ondes ----------
    // Une onde part de la BRVM toutes les 3,4 secondes et traverse le continent en s'affaiblissant.
    // Le curseur fait naître de petites ondes locales là où il passe sur la carte.
    const PERIODE = 3400, VIE = 7600, RMAX = 860, LARGEUR = 18;
    type Onde = { x: number; y: number; debut: number; vie: number; rmax: number; force: number };
    const ondesCurseur: Onde[] = [];
    let derniereOndeCurseur = 0;
    hero.addEventListener("pointermove", (e) => {
      const now = performance.now();
      if (now - derniereOndeCurseur < 320) return;
      const r = conteneur.getBoundingClientRect();
      const x = (e.clientX - r.left - mx) / scale, y = (e.clientY - r.top - my) / scale;
      if (x < 0 || y < 0 || x > VB.w || y > VB.h) return;
      derniereOndeCurseur = now;
      ondesCurseur.push({ x, y, debut: now, vie: 1500, rmax: 150, force: 0.85 });
      if (ondesCurseur.length > 6) ondesCurseur.shift();
    }, { passive: true });

    // ---------- Rendu ----------
    const start = performance.now();
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
    let running = true, derniereImage = 0, visible = true, lenteur = IMAGE_MS, figee = false;
    const INTRO = 2600;

    function frame(now: number): void {
      if (!running) return;
      requestAnimationFrame(frame);
      const ecart = now - derniereImage;
      if (IMAGE_MS && ecart < IMAGE_MS - 1) return;
      derniereImage = now;
      // téléphone qui ne suit pas (moins de 18 images par seconde en moyenne) : la carte reste affichée, sans ondes
      if (mobile && now - start > INTRO && ecart < 1000) {
        lenteur = lenteur * 0.95 + ecart * 0.05;
        if (lenteur > 55) figee = true;
      }

      const t = now - start;
      const intro = Math.min(1, t / INTRO);
      const lignes = Math.min(1, Math.max(0, (t - 1500) / 1400));   // arcs et étiquettes après l'assemblage

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // halo de la BRVM
      const ax = mx + ABIDJAN.x * scale, ay = my + ABIDJAN.y * scale;
      const pouls = 0.75 + 0.25 * Math.sin(t * 0.0019);
      {
        const r = 150 * scale + 24;
        ctx.globalAlpha = 0.32 * pouls * intro;
        ctx.drawImage(halo, ax - r, ay - r, r * 2, r * 2);
      }

      if (intro < 1) {
        // assemblage : chaque point rejoint sa place
        for (let k = 0; k < 2; k++) {
          ctx.fillStyle = COLORS[k];
          for (let i = debutGroupe[k]; i < debutGroupe[k + 1]; i++) {
            const a = easeOut(Math.min(1, Math.max(0, (intro - delay[i]) / (1 - delay[i] + 1e-6))));
            const x = mx + px[i] * scale, y = my + py[i] * scale;
            ctx.globalAlpha = Math.round(ALPHA[k] * lumiere(i) * (0.25 + 0.75 * a) * 16) / 16;
            const s = taille(i);
            ctx.fillRect(sx0[i] * W + (x - sx0[i] * W) * a - s / 2, sy0[i] * H + (y - sy0[i] * H) * a - s / 2, s, s);
          }
        }
      } else {
        if (!fixeAJour) dessinerFixe();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        const k = dpr / dprCouche;
        ctx.drawImage(fixe, X0, Y0, fixe.width * k, fixe.height * k);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // ondes de la BRVM : la première part à la fin de l'assemblage
        const tO = t - INTRO;
        const rayons: Array<[number, number]> = [];
        for (let n = figee ? -1 : Math.floor(tO / PERIODE); n >= 0; n--) {
          const age = tO - n * PERIODE;
          if (age > VIE) break;
          const r = RMAX * easeOut(age / VIE) ** 0.85;
          rayons.push([r, Math.pow(1 - age / VIE, 1.3)]);
        }
        // anneau très discret sur l'océan, pour qu'on lise l'onde en entier
        ctx.lineWidth = 1;
        for (const [r, f] of rayons) {
          ctx.strokeStyle = "rgb(255,236,196)"; ctx.globalAlpha = 0.11 * f;
          ctx.beginPath(); ctx.arc(ax, ay, r * scale, 0, Math.PI * 2); ctx.stroke();
        }
        const curseur = ondesCurseur.filter((o) => now - o.debut < o.vie).map((o) => {
          const u = (now - o.debut) / o.vie;
          return { x: o.x, y: o.y, r: o.rmax * easeOut(u), f: o.force * (1 - u) };
        });
        // points traversés par une onde : plus clairs, plus gros, légèrement soulevés
        ctx.fillStyle = "rgb(255,236,192)";
        const L2 = LARGEUR * LARGEUR;
        for (let i = 0; i < N; i++) {
          let I = 0, dxo = 0, dyo = 0;
          for (const [r, f] of rayons) {
            const e = dA[i] - r;
            if (e > -3 * LARGEUR && e < 3 * LARGEUR) {
              const g = Math.exp(-(e * e) / L2) * f;
              I += g;
              const l = dA[i] || 1;
              dxo += ((px[i] - ABIDJAN.x) / l) * g * 4; dyo += ((py[i] - ABIDJAN.y) / l) * g * 4;
            }
          }
          for (const o of curseur) {
            const ddx = px[i] - o.x, ddy = py[i] - o.y;
            if (Math.abs(ddx) > o.r + 40 || Math.abs(ddy) > o.r + 40) continue;
            const d = Math.hypot(ddx, ddy), e = d - o.r;
            if (e > -36 && e < 36) { const g = Math.exp(-(e * e) / 160) * o.f; I += g; dxo += (ddx / (d || 1)) * g * 3; dyo += (ddy / (d || 1)) * g * 3; }
          }
          if (I < 0.05) continue;
          ctx.globalAlpha = Math.min(0.85, Math.round(I * 0.8 * 16) / 16);
          const s = taille(i) * (1 + 0.4 * Math.min(1, I));
          ctx.beginPath(); ctx.arc(mx + (px[i] + dxo) * scale, my + (py[i] + dyo) * scale, s / 2, 0, Math.PI * 2); ctx.fill();
        }

        // flux : une lueur part d'Abidjan vers chaque place, l'une après l'autre
        for (let j = 0; !figee && j < arcs.length; j++) {
          const cycle = ((tO + j * 640) % 5200) / 5200;
          const u = cycle / 0.42;               // trajet pendant 42 % du cycle, puis repos
          if (u > 1.25) continue;
          const a = arcs[j];
          for (let q = 0; q < 9; q++) {
            const uu = u - q * 0.025;
            if (uu < 0 || uu > 1) continue;
            const [x, y] = surArc(a, uu);
            ctx.globalAlpha = (1 - q / 9) * 0.95 * (u > 1 ? 1 - (u - 1) / 0.25 : 1);
            ctx.fillStyle = "rgb(255,246,226)";
            const s = (2.6 - q * 0.2) * (0.8 + scale * 0.4);
            ctx.beginPath(); ctx.arc(mx + x * scale, my + y * scale, s, 0, Math.PI * 2); ctx.fill();
          }
          // la place s'allume à l'arrivée
          if (u > 1 && u < 1.25) {
            const g = 1 - (u - 1) / 0.25, cx = mx + a.x1 * scale, cy = my + a.y1 * scale;
            ctx.globalAlpha = 0.5 * g; ctx.strokeStyle = "rgb(255,246,226)"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(cx, cy, 3 + 10 * (1 - g), 0, Math.PI * 2); ctx.stroke();
          }
        }
      }

      // la BRVM : cœur lumineux
      ctx.globalAlpha = intro;
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(ax, ay, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ax, ay, 7.5, 0, Math.PI * 2); ctx.stroke();

      // étiquettes posées sur la carte, reliées par un trait fin
      if (lignes > 0) {
        const petit = W < 720;
        const etiquette = (x: number, y: number, lx: number, ly: number, texte: string, sous: string) => {
          const x0 = mx + x * scale, y0 = my + y * scale, x1 = mx + lx * scale, y1 = my + ly * scale;
          const gauche = lx < x;
          ctx.globalAlpha = lignes;
          ctx.strokeStyle = "rgba(255,246,226,.7)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.font = `600 ${petit ? 12 : 14}px Sora, system-ui, sans-serif`;
          const l1 = ctx.measureText(texte).width;
          ctx.font = `400 ${petit ? 11 : 12.5}px Sora, system-ui, sans-serif`;
          const l2 = sous ? ctx.measureText(sous).width : 0;
          const lw = Math.max(l1, l2) + 24, lh = sous ? (petit ? 40 : 46) : (petit ? 26 : 30);
          const bx = gauche ? x1 - lw : x1, by = y1 - lh / 2;
          ctx.fillStyle = "rgba(3,13,39,.86)"; ctx.strokeStyle = "rgba(240,214,160,.45)";
          ctx.beginPath(); ctx.roundRect(bx, by, lw, lh, 10); ctx.fill(); ctx.stroke();
          ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.fillStyle = "rgb(255,246,226)";
          ctx.font = `600 ${petit ? 12 : 14}px Sora, system-ui, sans-serif`;
          ctx.fillText(texte, bx + 12, sous ? by + lh * 0.33 : y1);
          if (sous) {
            ctx.fillStyle = "rgba(240,214,160,.95)";
            ctx.font = `400 ${petit ? 11 : 12.5}px Sora, system-ui, sans-serif`;
            ctx.fillText(sous, bx + 12, by + lh * 0.7);
          }
        };
        etiquette(ABIDJAN.x, ABIDJAN.y, ABIDJAN.x + (petit ? 5 : -50), ABIDJAN.y + (petit ? 145 : 95), "BRVM", "Abidjan, Côte d'Ivoire");
        // nom des places : discret, puis éclairé quand la lueur arrive
        ctx.font = `600 ${petit ? 11 : 13}px Sora, system-ui, sans-serif`;
        ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = "rgb(255,246,226)";
        ctx.strokeStyle = "rgb(4,15,46)"; ctx.lineWidth = petit ? 5 : 6; ctx.lineJoin = "round";   // contour sombre : le nom reste lisible sur les points
        villes.forEach((v, j) => {
          const u = ((((t - INTRO + j * 640) % 5200) + 5200) % 5200) / 5200 / 0.42;
          const eclat = figee || t < INTRO || u < 1 ? 0 : Math.max(0, 1 - (u - 1) / 0.9);
          ctx.globalAlpha = lignes * (0.85 + 0.15 * eclat);
          const x = mx + v.x * scale + 9, y = my + v.y * scale;
          ctx.strokeText(v.nom, x, y); ctx.fillText(v.nom, x, y);
        });
      }

      // étoiles de fond
      ctx.fillStyle = "#fff";
      for (let i = N; i < T; i++) {
        ctx.globalAlpha = (0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.0012 + phase[i]))) * intro;
        const s = 1 + (pz[i] + 1) * 0.6;
        ctx.fillRect(sx0[i] * W, sy0[i] * H, s, s);
      }
      ctx.globalAlpha = 1;
      if (figee) running = false;   // dernière image : plus aucun calcul ensuite
    }
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      const was = running; running = visible && !detruit && !figee;
      if (running && !was) requestAnimationFrame(frame);
    });
    io.observe(hero);
    requestAnimationFrame(frame);
    nettoyages.push(() => { running = false; observateur.disconnect(); io.disconnect(); });
  };
  nettoyages.push(() => { detruit = true; });

  if ("requestIdleCallback" in window) window.requestIdleCallback(lancer, { timeout: 500 });
  else setTimeout(lancer, 60);

  // ---------- La courbe du Composite se trace à son arrivée à l'écran ----------
  const courbe = document.querySelector(".outil-courbe");
  if (courbe && courbe.getBoundingClientRect().top > window.innerHeight) {
    courbe.classList.add("a-tracer");
    const vue = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { courbe.classList.add("tracee"); vue.disconnect(); } }, { threshold: 0.6 });
    vue.observe(courbe);
    nettoyages.push(() => vue.disconnect());
  }

  // ---------- Le parcours s'allume étape par étape au défilement ----------
  const steps = document.querySelector<HTMLElement>(".journey .steps");
  if (steps) {
    const items = [...steps.children] as HTMLElement[];
    steps.classList.add("js-progress");
    let demande = 0;
    const majParcours = () => {
      demande = 0;
      // 0 quand le haut du bloc est à 80 % de l'écran, 1 quand le bas est à 50 %
      const r = steps.getBoundingClientRect(), h = window.innerHeight;
      const avance = Math.min(1, Math.max(0, (h * 0.8 - r.top) / (r.height + h * 0.3)));
      const pos = avance * (items.length - 1);
      items.forEach((li, i) => {
        li.classList.toggle("is-active", avance > 0 && pos >= i - 0.02);
        li.style.setProperty("--fill", Math.min(1, Math.max(0, pos - i)).toFixed(3));
      });
    };
    const demander = () => { demande ||= requestAnimationFrame(majParcours); };
    // on n'écoute le défilement que lorsque le bloc est proche de l'écran
    const proche = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) window.addEventListener("scroll", demander, { passive: true });
      else window.removeEventListener("scroll", demander);
      demander();
    });
    proche.observe(steps);
    nettoyages.push(() => { proche.disconnect(); window.removeEventListener("scroll", demander); cancelAnimationFrame(demande); });
  }
}

/** Lance les animations de l'accueil (appelé par la page, une fois celle-ci affichée). */
export function lancerAccueil(): void {
  if (document.querySelector(".hero")) demarrer();
}
/** Arrête proprement les animations avant de quitter l'accueil. */
export function arreterAccueil(): void {
  nettoyages.splice(0).forEach((arreter) => arreter());
}
