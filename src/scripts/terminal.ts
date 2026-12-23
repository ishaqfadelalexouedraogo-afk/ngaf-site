// Terminal de marché : graphique interactif (TradingView Lightweight Charts™, licence Apache 2.0),
// liste de suivi, choix de la période et du type de tracé. Les données viennent des Bulletins officiels de la cote.
import {
  AreaSeries, ColorType, CrosshairMode, HistogramSeries, LineSeries, LineStyle, createChart, createSeriesMarkers, createTextWatermark,
  type IChartApi, type ISeriesApi, type ISeriesMarkersPluginApi, type MouseEventParams, type SeriesMarker, type Time,
} from "lightweight-charts";

export type Point = { time: string; value: number; volume?: number };
type Serie = { symbole: string; nom: string; unite: string; points: Point[] };
/** Événement de contexte : géopolitique, macroéconomie ou vie d'une société (micro). */
type Evt = { date: string; categorie: "geopolitique" | "macro" | "micro"; symboles?: string[]; titre: string; detail: string; source: string; lien?: string };
const CAT = {
  geopolitique: { nom: "Géopolitique", lettre: "G", couleur: "#E07A63" },
  macro: { nom: "Macroéconomie", lettre: "M", couleur: "#6F93F2" },
  micro: { nom: "Société", lettre: "S", couleur: "#5FC28F" },
} as const;

const C = {
  fond: "#030D27", texte: "rgba(232,236,245,.78)", grille: "rgba(255,255,255,.055)", or: "#D9B672", orFonce: "#B89050",
  hausse: "#6F93F2", baisse: "#E07A63", repere: "rgba(217,182,114,.55)",
};
const nf2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const dateFr = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const enDate = (t: Time) => (typeof t === "string" ? new Date(`${t}T00:00:00Z`) : typeof t === "number" ? new Date(t * 1000) : new Date(Date.UTC(t.year, t.month - 1, t.day)));
const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf2.format(Math.abs(v))} %`;

const PERIODES: Record<string, number | "ytd" | "tout"> = { "1M": 1, "3M": 3, "6M": 6, "YTD": "ytd", "1A": 12, "Tout": "tout" };

class Terminal {
  private chart: IChartApi;
  private prix: ISeriesApi<"Area"> | ISeriesApi<"Line">;
  private volume: ISeriesApi<"Histogram">;
  private serie: Serie | null = null;
  private type: "aire" | "ligne" = "aire";
  private periode = "Tout";
  private filigrane;
  private observateur: ResizeObserver;
  private marqueurs!: ISeriesMarkersPluginApi<Time>;
  private categories = new Set<string>(Object.keys(CAT));
  private largeur = 0;
  private contexteAffiche = "";
  private places: { evt: Evt; time: string }[] = [];

  constructor(private racine: HTMLElement, private zone: HTMLElement, private legende: HTMLElement, private evenements: Evt[] = []) {
    const petit = zone.clientWidth < 560;
    this.chart = createChart(zone, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: C.fond }, textColor: C.texte, fontFamily: "Sora, system-ui, sans-serif", fontSize: petit ? 11 : 12, attributionLogo: false },
      grid: { vertLines: { color: C.grille }, horzLines: { color: C.grille } },
      crosshair: { mode: CrosshairMode.Magnet, vertLine: { color: C.repere, style: LineStyle.Dashed, labelBackgroundColor: C.orFonce }, horzLine: { color: C.repere, style: LineStyle.Dashed, labelBackgroundColor: C.orFonce } },
      rightPriceScale: { borderColor: "rgba(255,255,255,.12)", scaleMargins: { top: 0.12, bottom: 0.08 } },
      timeScale: { borderColor: "rgba(255,255,255,.12)", rightOffset: 4, fixLeftEdge: true, fixRightEdge: true, lockVisibleTimeRangeOnResize: true },
      localization: { locale: "fr-FR", priceFormatter: (p: number) => nf2.format(p), timeFormatter: (t: Time) => dateFr.format(enDate(t)) },
      handleScroll: { vertTouchDrag: false },
    });
    this.prix = this.creerPrix();
    this.marqueurs = createSeriesMarkers(this.prix, []);
    this.volume = this.chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false }, 1);
    this.chart.panes()[1]?.setHeight(petit ? 56 : 84);
    this.filigrane = createTextWatermark(this.chart.panes()[0]!, { horzAlign: "center", vertAlign: "center", lines: [{ text: "", color: "rgba(217,182,114,.07)", fontSize: petit ? 36 : 64, fontStyle: "600" }] });
    this.chart.subscribeCrosshairMove((p) => this.majLegende(p));
    this.chart.timeScale().subscribeVisibleTimeRangeChange(() => this.majContexte());
    this.observateur = new ResizeObserver(() => {
      // la première mesure ne change rien : le graphique vient d'être dessiné à cette taille
      if (zone.clientWidth === this.largeur) return;
      this.largeur = zone.clientWidth;
      this.appliquerPeriode();
    });
    this.largeur = zone.clientWidth;
    this.observateur.observe(zone);
  }

  private creerPrix() {
    const commun = { priceLineColor: C.or, priceLineStyle: LineStyle.Dotted, lastValueVisible: true, lineWidth: 2 as const, crosshairMarkerRadius: 5, crosshairMarkerBorderColor: C.fond, crosshairMarkerBackgroundColor: C.or };
    return this.type === "aire"
      ? this.chart.addSeries(AreaSeries, { ...commun, lineColor: C.or, topColor: "rgba(217,182,114,.38)", bottomColor: "rgba(217,182,114,.02)" }, 0)
      : this.chart.addSeries(LineSeries, { ...commun, color: C.or }, 0);
  }

  afficher(serie: Serie): void {
    this.serie = serie;
    const pts = serie.points;
    this.prix.setData(pts.map((p) => ({ time: p.time as Time, value: p.value })));
    const avecVolume = pts.some((p) => p.volume != null && p.volume > 0);
    this.volume.setData(avecVolume ? pts.map((p, i) => ({ time: p.time as Time, value: p.volume ?? 0, color: i && p.value < pts[i - 1]!.value ? "rgba(224,122,99,.55)" : "rgba(111,147,242,.55)" })) : []);
    this.chart.panes()[1]?.setHeight(avecVolume ? (this.zone.clientWidth < 560 ? 56 : 84) : 0);
    this.prix.applyOptions({ priceFormat: serie.unite === "FCFA" ? { type: "price", precision: 0, minMove: 1 } : { type: "price", precision: 2, minMove: 0.01 } });
    this.filigrane.applyOptions({ lines: [{ text: serie.symbole, color: "rgba(217,182,114,.07)", fontSize: this.zone.clientWidth < 560 ? 36 : 64, fontStyle: "600" }] });
    this.placerEvenements();
    this.appliquerPeriode();
    this.majLegende();
    this.racine.querySelectorAll<HTMLElement>("[data-symbole]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.symbole === serie.symbole)));
  }

  changerType(type: "aire" | "ligne"): void {
    if (type === this.type) return;
    this.chart.removeSeries(this.prix);
    this.type = type;
    this.prix = this.creerPrix();
    this.marqueurs = createSeriesMarkers(this.prix, []);
    if (this.serie) this.afficher(this.serie);
  }

  /** Active ou masque une catégorie de contexte. */
  basculerCategorie(c: string): boolean {
    if (this.categories.has(c)) this.categories.delete(c); else this.categories.add(c);
    this.placerEvenements();
    this.majLegende();
    return this.categories.has(c);
  }

  /** Place chaque événement pertinent sur la première séance qui suit (ou égale) sa date. */
  private placerEvenements(): void {
    const s = this.serie;
    this.places = [];
    if (s?.points.length) {
      const premier = s.points[0]!.time, dernier = s.points.at(-1)!.time;
      for (const evt of this.evenements) {
        if (!this.categories.has(evt.categorie)) continue;
        if (evt.categorie === "micro" && !evt.symboles?.includes(s.symbole)) continue;
        if (evt.date < premier || evt.date > dernier) continue;
        const p = s.points.find((x) => x.time >= evt.date);
        if (p) this.places.push({ evt, time: p.time });
      }
    }
    const marques: SeriesMarker<Time>[] = this.places.map(({ evt, time }) => ({
      time: time as Time, position: "aboveBar", shape: "circle", color: CAT[evt.categorie].couleur, text: CAT[evt.categorie].lettre, size: 1,
    }));
    this.marqueurs.setMarkers(marques);
    this.majContexte();
  }

  /** Liste, sous le graphique, des événements de la période visible. */
  private majContexte(): void {
    const liste = this.racine.querySelector<HTMLOListElement>("[data-contexte-liste]");
    const vide = this.racine.querySelector<HTMLElement>("[data-contexte-vide]");
    if (!liste) return;
    const r = this.chart.timeScale().getVisibleRange();
    const de = r ? (typeof r.from === "string" ? r.from : enDate(r.from).toISOString().slice(0, 10)) : "";
    const a = r ? (typeof r.to === "string" ? r.to : enDate(r.to).toISOString().slice(0, 10)) : "9999";
    const visibles = this.places.filter((p) => p.time >= de && p.time <= a).reverse();
    // appelé à chaque déplacement du graphique : on ne réécrit la liste que si elle change
    const cle = visibles.map(({ evt }) => `${evt.date}${evt.titre}`).join("|") || "vide";
    if (cle === this.contexteAffiche) return;
    this.contexteAffiche = cle;
    liste.replaceChildren(...visibles.map(({ evt }) => {
      const li = document.createElement("li");
      li.className = `tc-evt tc-${evt.categorie}`;
      const tete = document.createElement("p");
      tete.className = "tc-tete";
      const pastille = document.createElement("span");
      pastille.className = `tf-pastille tf-${evt.categorie}`; pastille.textContent = CAT[evt.categorie].lettre; pastille.setAttribute("aria-hidden", "true");
      const date = document.createElement("time");
      date.dateTime = evt.date; date.textContent = dateFr.format(new Date(`${evt.date}T00:00:00Z`));
      const cat = document.createElement("span");
      cat.className = "tc-cat"; cat.textContent = CAT[evt.categorie].nom;
      tete.append(pastille, date, cat);
      const titre = document.createElement("p");
      titre.className = "tc-titre-evt"; titre.textContent = evt.titre;
      const detail = document.createElement("p");
      detail.className = "tc-detail"; detail.textContent = evt.detail + " ";
      const src = evt.lien ? document.createElement("a") : document.createElement("span");
      src.className = "tc-source"; src.textContent = `Source : ${evt.source}`;
      if (src instanceof HTMLAnchorElement) { src.href = evt.lien!; src.rel = "noopener"; src.target = "_blank"; }
      detail.append(src);
      li.append(tete, titre, detail);
      return li;
    }));
    if (vide) vide.hidden = visibles.length > 0;
  }

  changerPeriode(p: string): void { this.periode = p; this.appliquerPeriode(); this.majLegende(); }

  private debutPeriode(): string | null {
    const pts = this.serie?.points;
    if (!pts?.length) return null;
    const fin = new Date(`${pts.at(-1)!.time}T00:00:00Z`);
    const regle = PERIODES[this.periode];
    if (regle === "tout") return pts[0]!.time;
    if (regle === "ytd") return `${fin.getUTCFullYear() - 0}-01-01`;
    const d = new Date(fin); d.setUTCMonth(d.getUTCMonth() - (regle as number));
    return d.toISOString().slice(0, 10);
  }

  private appliquerPeriode(): void {
    const pts = this.serie?.points;
    if (!pts?.length) return;
    const debut = this.debutPeriode()!;
    const dedans = pts.filter((p) => p.time >= debut);
    if (dedans.length < 2) { this.chart.timeScale().fitContent(); return; }
    this.chart.timeScale().setVisibleRange({ from: dedans[0]!.time as Time, to: pts.at(-1)!.time as Time });
    this.racine.querySelectorAll<HTMLButtonElement>("[data-periode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.periode === this.periode)));
  }

  private majLegende(p?: MouseEventParams): void {
    const s = this.serie;
    if (!s?.points.length) return;
    let point = s.points.at(-1)!;
    if (p?.time !== undefined) {
      const t = typeof p.time === "string" ? p.time : enDate(p.time).toISOString().slice(0, 10);
      point = s.points.find((x) => x.time === t) ?? point;
    }
    // variation sur la période affichée, mesurée jusqu'au point survolé
    const debut = this.debutPeriode()!;
    const premier = s.points.find((x) => x.time >= debut) ?? s.points[0]!;
    const varPeriode = ((point.value - premier.value) / premier.value) * 100;
    const i = s.points.indexOf(point);
    const varJour = i > 0 ? ((point.value - s.points[i - 1]!.value) / s.points[i - 1]!.value) * 100 : 0;
    const sens = (v: number) => (v > 0 ? "hausse" : v < 0 ? "baisse" : "stable");
    const valeur = s.unite === "FCFA" ? `${nf0.format(point.value)} FCFA` : `${nf2.format(point.value)} pts`;
    this.legende.replaceChildren();
    const ligne = (cls: string, texte: string) => { const e = document.createElement("span"); e.className = cls; e.textContent = texte; this.legende.append(e); };
    ligne("tl-symbole", s.symbole);
    ligne("tl-nom", s.nom);
    ligne("tl-valeur", valeur);
    ligne(`tl-var tl-${sens(varJour)}`, `${pct(varJour)} jour`);
    ligne(`tl-var tl-${sens(varPeriode)}`, `${pct(varPeriode)} ${this.periode === "Tout" ? "sur l'historique" : this.periode === "YTD" ? "depuis janvier" : `sur ${this.periode.replace("M", " mois").replace("1A", "1 an")}`}`);
    if (point.volume) ligne("tl-vol", `Vol. ${nf0.format(point.volume)}`);
    ligne("tl-date", dateFr.format(new Date(`${point.time}T00:00:00Z`)));
    for (const { evt } of this.places.filter((x) => x.time === point.time)) ligne(`tl-evt tl-evt-${evt.categorie}`, `${CAT[evt.categorie].lettre} · ${evt.titre}`);
  }

  detruire(): void { this.observateur.disconnect(); this.chart.remove(); }
}

let actif: Terminal | null = null;

/** Installe le graphique (appelé par le composant Terminal, une fois le graphique proche de l'écran). */
export async function monter(racine: HTMLElement): Promise<void> {
  const zone = racine.querySelector<HTMLElement>(".terminal-graphique")!;
  const legende = racine.querySelector<HTMLElement>(".terminal-legende")!;
  const series = new Map<string, Serie>(
    (JSON.parse(racine.querySelector("script[data-series]")!.textContent!) as Serie[]).map((s) => [s.symbole, s]),
  );
  const urlCours = racine.dataset.cours;
  type Compact = { dates: string[]; titres: Record<string, { nom: string; c: (number | null)[]; v: (number | null)[] }> };
  let tousLesCours: Promise<Compact> | null = null;
  const chargerSerie = async (sym: string): Promise<Serie | undefined> => {
    if (series.has(sym)) return series.get(sym);
    if (!urlCours) return undefined;
    tousLesCours ??= fetch(urlCours).then((r) => r.json() as Promise<Compact>);
    const { dates, titres } = await tousLesCours;
    const t = titres[sym];
    if (!t) return undefined;
    const s: Serie = { symbole: sym, nom: t.nom, unite: "FCFA", points: dates.flatMap((d, i) => (t.c[i] == null ? [] : [{ time: d, value: t.c[i]!, volume: t.v[i] ?? 0 }])) };
    series.set(sym, s);
    return s;
  };
  const evenements = JSON.parse(racine.querySelector("script[data-contexte]")?.textContent ?? "[]") as Evt[];
  const t = new Terminal(racine, zone, legende, evenements);
  actif = t;
  const initial = racine.dataset.initial ?? [...series.keys()][0]!;
  const choisir = async (sym: string, defiler = false): Promise<void> => {
    const s = await chargerSerie(sym);
    if (!s) return;
    t.afficher(s);
    const choix = racine.querySelector<HTMLSelectElement>("[data-choix]");
    if (choix) choix.value = sym;
    if (defiler) racine.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  const demande = new URLSearchParams(location.search).get("titre");
  if (!(demande && (await chargerSerie(demande).catch(() => undefined)))) await choisir(initial);
  else await choisir(demande);

  racine.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-periode],[data-type],[data-symbole],[data-onglet],[data-categorie]");
    if (!b) return;
    if (b.dataset.categorie) b.setAttribute("aria-pressed", String(t.basculerCategorie(b.dataset.categorie)));
    if (b.dataset.periode) t.changerPeriode(b.dataset.periode);
    if (b.dataset.type) { t.changerType(b.dataset.type as "aire" | "ligne"); racine.querySelectorAll("[data-type]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }
    if (b.dataset.symbole) void choisir(b.dataset.symbole);
    if (b.dataset.onglet) {
      racine.querySelectorAll<HTMLElement>("[data-onglet]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      racine.querySelectorAll<HTMLElement>("[data-liste]").forEach((l) => (l.hidden = l.dataset.liste !== b.dataset.onglet));
    }
  });
  racine.querySelector<HTMLSelectElement>("[data-choix]")?.addEventListener("change", (e) => void choisir((e.target as HTMLSelectElement).value));
  // un clic sur une ligne de la cote affiche la société dans le graphique
  document.querySelectorAll<HTMLElement>("[data-voir]").forEach((b) => b.addEventListener("click", () => void choisir(b.dataset.voir!, true)));
}

/** Retire le graphique avant de quitter la page. */
export function demonter(): void { actif?.detruire(); actif = null; }
