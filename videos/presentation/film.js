// NextGen Africa Finance, film de présentation. Fonction pure du temps : seek(t) peint l'image t.
// Fil conducteur : des points d'or. Emmêlés, ils deviennent l'Afrique, puis une courbe, puis le logo.
import * as M from './lib/motion.js';
import { TERRE } from './carte.js';
import { COURBE } from './courbe.js';
import { CIBLES } from './cibles.js';
const { W, H, FORMAT, E, prog, lerp, clamp, springU, springKeys, SPRING, hash01, noise1, font, layout, text, bump } = M;
const P = FORMAT.portrait, S = FORMAT.safe;
const C = { nuit: '#030D27', nuit9: '#071A4A', nuit8: '#0C2A78', or: '#B89050', orc: '#D9B672', papier: '#FFFFFF', brume: '#F1F3F7' };
const MARGE = P ? 80 : 130;
const TITRE = P ? 116 : 138, CAP = P ? 96 : 84, NOTE = P ? 38 : 34;
const DOUX = { stiffness: 90, damping: 19 }, VIF = { stiffness: 210, damping: 24 };

// notes accordées à la musique (sfx.mjs) ; les autres accents sont sonorisés par audio/bruitages.py
const HITS = [
  [0, 'question'],
  [4.6, 'les courbes se démêlent'],
  [6, 'Investir', 'tok', { pitch: 'D5', gain: 0.51 }], [7, 'ça s\'apprend'], [7, 'surlignage', 'tok', { pitch: 'A5', gain: 0.51 }],
  [8, 'arc 1', 'blip', { pitch: 'D6', gain: 0.31, pan: -.3 }], [8.5, 'arc 2', 'blip', { pitch: 'F#6', gain: 0.31 }], [9, 'arc 3', 'blip', { pitch: 'A6', gain: 0.31, pan: .4 }], [9.5, 'arc 4', 'blip', { pitch: 'C#7', gain: 0.26, pan: .4 }], [10, 'arc 5', 'blip', { pitch: 'D7', gain: 0.26, pan: .3 }],
  [12, 'montée vers le point'], [12, 'plein or'],
  [13.5, 'Comparer'], [15, 'Puis décider'],
  [17, 'vers les outils'],
  [19.9, 'fin de courbe', 'bell', { pitch: 'A5', gain: 0.20 }],
  [20.9, 'simulateur'],
  [22.5, 'curseur 1'], [22.85, 'curseur 2'], [23.2, 'curseur 3'], [23.55, 'curseur 4'], [23.9, 'curseur 5'],
  [24.9, 'niveau 1'], [25, 'niveau 1 posé'], [25.75, 'niveau 2'], [26.5, 'niveau 3'],
  [29, 'entreprises'],
  [30, 'conseil', 'tok', { pitch: 'D5', gain: 0.37 }], [30.75, 'ateliers', 'tok', { pitch: 'F#5', gain: 0.37 }], [31.5, 'panels', 'tok', { pitch: 'A5', gain: 0.37 }],
  [33.8, 'le blanc s\'ouvre'],
  [36, 'les points se posent'], [36, 'logo'], [36.05, 'éclat', 'bell', { pitch: 'D6', gain: 0.31 }], [36.4, 'éclat 2', 'bell', { pitch: 'A6', gain: 0.17 }],
  [38, 'signature', 'tok', { pitch: 'D5', gain: 0.37 }],
];

// ------------------------------------------------------------ points d'or
const VB = { x: -20, y: -10, w: 740, h: 750 };
const HUB = { x: 140, y: 327 };
const VILLES = [[105, 45], [214, 316], [493, 80], [549, 393], [461, 642]];
let PTS = [];
function semer() {
  const c = document.createElement('canvas'); c.width = VB.w; c.height = VB.h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.translate(-VB.x, -VB.y); x.fill(new Path2D(TERRE));
  const d = x.getImageData(0, 0, VB.w, VB.h).data; let i = 0;
  for (let b = 4; b < VB.h; b += 8.4) for (let a = 4; a < VB.w; a += 8.4) {
    i++; const px = a + (hash01(i, 1) - .5) * 5, py = b + (hash01(i, 2) - .5) * 5;
    if (d[(Math.round(py) * VB.w + Math.round(px)) * 4 + 3] < 200) continue;
    PTS.push({ x: px + VB.x, y: py + VB.y, h: hash01(i, 3), k: hash01(i, 4), s: hash01(i, 5), c: Math.floor(hash01(i, 6) * 13) });
  }
}
const CARTE = P ? { cx: W * .5, cy: 1075, z: 1.2 } : { cx: 1370, cy: 552, z: 1.28 };
const surCarte = (x, y) => [CARTE.cx + (x - 350) * CARTE.z, CARTE.cy + (y - 365) * CARTE.z];
// treize courbes de marché emmêlées : la bourse vue de loin
function fouillis(p, u) {
  const s = (p.s + u * (.006 + .004 * (p.c % 3))) % 1;
  const amp = H * (P ? .2 : .34), ph = p.c * 7.3, x = -40 + s * (W + 80);
  const y = (P ? 1130 : H * .5) + (p.c - 6) * (P ? 34 : 24) + amp * (.62 * noise1(s * 5 + ph + u * .05, p.c + 1) + .3 * noise1(s * 17 + ph, p.c + 20) + .1 * noise1(s * 46 + ph, p.c + 40));
  return [x, y + (p.k - .5) * 5];
}
const LOGO = P ? { w: 900, x: (W - 900) / 2, y: 690 } : { w: 1000, x: (W - 1000) / 2, y: 290 };
// les points se posent sur l'or de l'icône du logo d'origine (1000 x 344)
const versLogo = (i) => { const z = LOGO.w / 1000, c = CIBLES[i % CIBLES.length]; return [LOGO.x + c[0] * z, LOGO.y + c[1] * z]; };
function points(ctx, u) {
  const fin = u > 30, cam = fin ? 1 : Math.exp(5.2 * E.inCubic(prog(u, 10.6, 12.15)));
  const [bx, by] = surCarte(HUB.x, HUB.y);
  const vis = fin ? prog(u, 33.7, 34.4) * (1 - prog(u, 36.1, 36.8)) : 1;
  if (vis <= 0) return;
  const seaux = [[], [], []];
  for (let n = 0; n < PTS.length; n++) {
    const p = PTS[n]; let x, y;
    if (fin) {
      const [lx, ly] = versLogo(n), a = p.h * 6.283, r = (P ? 1200 : 1150) * (.12 + .88 * p.k);
      const k = E.inOutCubic(prog(u, 33.5 + p.s * .5, 35.3 + p.s * .5));
      const tw = (1 - k) * 1.1; const rx = Math.cos(a + tw) * r, ry = Math.sin(a + tw) * r * .7;
      x = lerp(W / 2 + rx, lx, k); y = lerp(H / 2 + ry, ly, k);
    } else {
      const [fx, fy] = fouillis(p, u), [mx, my] = surCarte(p.x, p.y);
      const d = .9 * p.h, k = E.inOutCubic(prog(u, 3.7 + d, 5.4 + d));
      const arc = Math.sin(k * Math.PI) * (p.k - .5) * 260;
      x = lerp(fx, mx, k) + arc * .5; y = lerp(fy, my, k) + arc;
      if (k >= 1) { // une onde part de la BRVM et traverse le continent
        const dist = Math.hypot(p.x - HUB.x, p.y - HUB.y), o = bump(u, 6 + dist / 260, .5) + bump(u, 8 + dist / 260, .5);
        y -= o * 9; p.o = o;
      } else p.o = 0;
      x = bx + (x - bx) * cam; y = by + (y - by) * cam;
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    }
    seaux[p.k > .8 ? 2 : p.k > .35 ? 1 : 0].push(x, y, (fin ? 1 : 1 + .55 * (p.o || 0)) * Math.min(cam, 14));
  }
  const tail = fin ? lerp(10, 4.4, prog(u, 34, 35.9)) : lerp(P ? 7.2 : 7.4, P ? 6 : 6.2, prog(u, 4, 6));
  (fin ? [['#94702F', .95, .85], ['#B08A3E', 1, 1], ['#CFA84F', 1, 1.1]] : [['#A47C3C', .85, .8], [C.orc, .9, 1], ['#F3DCA6', 1, 1.15]]).forEach(([col, al, t], j) => {
    ctx.fillStyle = col; ctx.globalAlpha = al * vis; ctx.beginPath(); const s = seaux[j];
    for (let i = 0; i < s.length; i += 3) { const r = tail * t * s[i + 2] / 2; ctx.moveTo(s[i] + r, s[i + 1]); ctx.arc(s[i], s[i + 1], r, 0, 6.2832); }
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}
function arcs(ctx, u) {
  const cam = Math.exp(5.2 * E.inCubic(prog(u, 10.6, 12.15))), [bx, by] = surCarte(HUB.x, HUB.y);
  const pt = (x, y) => { const [a, b] = surCarte(x, y); return [bx + (a - bx) * cam, by + (b - by) * cam]; };
  ctx.lineCap = 'round';
  VILLES.forEach(([x, y], i) => {
    const k = E.outCubic(prog(u, 8 + i * .5, 9.1 + i * .5)); if (k <= 0) return;
    const dx = x - HUB.x, dy = y - HUB.y, l = Math.hypot(dx, dy), se = dx >= 0 ? -1 : 1;
    const cx = (HUB.x + x) / 2 + se * dy * .28, cy = (HUB.y + y) / 2 - se * dx * .28 - l * .12;
    ctx.beginPath();
    for (let q = 0; q <= 32; q++) { const a = k * q / 32, X = (1 - a) ** 2 * HUB.x + 2 * a * (1 - a) * cx + a * a * x, Y = (1 - a) ** 2 * HUB.y + 2 * a * (1 - a) * cy + a * a * y; const [e, f] = pt(X, Y); q ? ctx.lineTo(e, f) : ctx.moveTo(e, f); }
    ctx.strokeStyle = '#FFF1CF'; ctx.lineWidth = 4; ctx.stroke();
    const s = springU(u, 8.7 + i * .5, SPRING.bouncy); if (s > 0) { const [e, f] = pt(x, y); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(e, f, 10 * s, 0, 6.3); ctx.fill(); }
  });
  const s = springU(u, 5.6, SPRING.bouncy);
  if (s > 0) { ctx.fillStyle = C.orc; ctx.beginPath(); ctx.arc(bx, by, 17 * s * cam ** 1.2, 0, 6.3); ctx.fill();
    if (u > 11.4) { ctx.save(); ctx.clip(); motsOr(ctx, u); ctx.restore(); } }
}

// ------------------------------------------------------------ typographie
// lumière qui balaie la phrase : lettres d'abord éteintes, puis allumées dans l'ordre de lecture
function balayage(ctx, lignes, x, y, taille, lh, u, u0, u1, { poids = 600, on = '#FFFFFF', off = .16, a = 1 } = {}) {
  const f = font(taille, poids, 'Sora'), tr = -.025 * taille, n = lignes.join('').length; let i = 0;
  ctx.textAlign = 'left';
  lignes.forEach((l, j) => {
    const L = layout(ctx, l, f, tr);
    L.glyphs.forEach((g) => { const k = prog(u, u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * i / n + .35); i++; ctx.globalAlpha = a * lerp(off, 1, k); ctx.font = f; ctx.fillStyle = on; ctx.fillText(g.ch, x + g.x, y + j * lh); });
  });
  ctx.globalAlpha = 1;
}
// mot qui monte derrière un masque
function leve(ctx, mot, x, y, f, col, k, tr = 0, al = 'left') {
  if (k <= 0) return; const T = parseInt(f.split(' ')[1]);
  ctx.save(); ctx.beginPath(); ctx.rect(0, y - T * 1.05, W, T * 1.38); ctx.clip(); text(ctx, mot, x, y + (1 - k) * T * 1.4, f, col, al, tr); ctx.restore();
}
function fond(ctx, u) {
  ctx.fillStyle = C.nuit; ctx.fillRect(0, 0, W, H);
  const x = W * (.7 + .12 * Math.sin(u * .12)), y = H * (.55 + .1 * Math.cos(u * .1)), g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(W, H) * .62);
  g.addColorStop(0, 'rgba(12,42,120,.5)'); g.addColorStop(1, 'rgba(12,42,120,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// ------------------------------------------------------------ scènes
function ouverture(ctx, u) {
  points(ctx, u);
  if (u > 5.4) arcs(ctx, u);
  // question
  const sortie = E.inCubic(prog(u, 4.1, 4.9));
  if (sortie < 1) {
    const y = P ? 470 : 480;
    // voile sombre derrière la phrase : contraste garanti sur les courbes
    if (!P) { const g = ctx.createLinearGradient(0, 0, 1350, 0); for (let q = 0; q <= 10; q++) g.addColorStop(q / 10, `rgba(3,13,39,${.9 * (1 - sortie) * (1 - E.inOutSine(clamp((q / 10 - .42) / .58)))})`); ctx.fillStyle = g; ctx.fillRect(0, 0, 1350, H); }
    balayage(ctx, P ? ['La bourse', 'paraît', 'compliquée ?'] : ['La bourse', 'paraît', 'compliquée ?'], MARGE - sortie * 0, y - sortie * 120, TITRE, TITRE * 1.12, u, -1.2, 2, { a: 1 - sortie });
  }
  // promesse
  const z = Math.exp(1.1 * E.inCubic(prog(u, 10.6, 12.1))), dx = -E.inCubic(prog(u, 10.8, 12)) * 1300;
  if (u > 5.8) {
    ctx.save(); if (P) ctx.translate(0, dx * .8); else ctx.translate(dx, 0);
    const T = P ? 124 : 128, f = font(T, 600, 'Sora'), tr = -.03 * T, y = P ? 400 : 500, x = MARGE;
    leve(ctx, 'Investir,', x, y, f, '#FFFFFF', springU(u, 5.95, VIF), tr);
    const L = layout(ctx, 'ça s\'apprend.', f, tr), k = E.outQuint(prog(u, 6.85, 7.6)), y2 = y + T * 1.38, pad = T * .2;
    if (k > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(x - pad * .4, y2 - T * 1.02, (L.width + pad * 2) * k, T * 1.36); ctx.clip();
      ctx.fillStyle = C.orc; ctx.fillRect(x - pad * .4, y2 - T * 1.02, L.width + pad * 2, T * 1.36);
      text(ctx, 'ça s\'apprend.', x + pad * .6, y2, f, C.nuit, 'left', tr); ctx.restore();
    }
    ctx.restore();
  }
}
const MOTS = [['Comprendre.', 12.1], ['Comparer.', 13.5], ['Puis décider.', 15]];
function motsOr(ctx, u) {
  const T = P ? 138 : 214, lh = T * 1.18, y0 = P ? 800 : 330, f = font(T, 600, 'Sora');
  MOTS.forEach(([t, u0], i) => {
    const suiv = MOTS[i + 1], att = suiv ? E.outCubic(prog(u, suiv[1], suiv[1] + .4)) : 0;
    ctx.globalAlpha = 1 - .62 * att * (1 - prog(u, 15.9, 16.3)); leve(ctx, t, MARGE, y0 + i * lh, f, C.nuit, i === 0 ? E.outQuint(prog(u, 11.45, 12.1)) : springU(u, u0 - .08, VIF), -.035 * T); ctx.globalAlpha = 1;
  });
}
function pleinOr(ctx, u) {
  const m = E.inOutCubic(prog(u, 16.55, 17.35)) * (H + 60);
  ctx.save(); ctx.translate(0, -m); ctx.fillStyle = C.orc; ctx.fillRect(0, 0, W, H);
  motsOr(ctx, u);
  ctx.restore();
}
// capture inclinée dans l'espace (rotation autour de l'axe vertical), découpée en bandes
function plaque(ctx, img, cx, cy, w, h, ry, clipK = 1) {
  const n = Math.abs(ry) < .003 ? 1 : 96, f = 2600, c = Math.cos(ry), s = Math.sin(ry);
  const px = (a) => { const X = a * w * c, Z = a * w * s, q = f / (f + Z); return [cx + X * q, q]; };
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 30;
  const [xa, qa] = px(-.5), [xb, qb] = px(.5);
  ctx.fillStyle = C.nuit; ctx.beginPath(); ctx.moveTo(xa, cy - h / 2 * qa); ctx.lineTo(xb, cy - h / 2 * qb); ctx.lineTo(xb, cy + h / 2 * qb); ctx.lineTo(xa, cy + h / 2 * qa); ctx.fill(); ctx.restore();
  ctx.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n; if (a >= clipK) break;
    const [x0, q0] = px(a - .5), [x1, q1] = px(b - .5), q = (q0 + q1) / 2;
    ctx.drawImage(img, a * img.width, 0, img.width / n, img.height, x0, cy - h / 2 * q, x1 - x0 + (n > 1 && i < n - 1 ? 1 : 0), h * q);
  }
  // filet or en haut, comme les blocs du site
  ctx.strokeStyle = C.or; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(xa, cy - h / 2 * qa); ctx.lineTo(xb, cy - h / 2 * qb); ctx.stroke();
  return (u, v) => { const [x, q] = px(u - .5); return [x, cy + (v - .5) * h * q]; };
}
function legende(ctx, lignes, note, u, u0, on = '#FFFFFF', sec = '#D5DBEA') {
  const x = MARGE, y = P ? 370 : 420, lh = CAP * 1.14;
  balayage(ctx, lignes, x, y, CAP, lh, u, u0, u0 + 1.3, { on });
  const k = E.outCubic(prog(u, u0 + .9, u0 + 1.5));
  if (k > 0 && note) { ctx.globalAlpha = k; note.forEach((n, i) => text(ctx, n, x, (P ? 1530 : y + lignes.length * lh + 10) + i * NOTE * 1.45, font(NOTE, 400, 'Sora'), sec)); ctx.globalAlpha = 1; }
}
function ecrans(ctx, u, IMG) {
  const v = springKeys(u, [[16.5, 0], [20.75, 1], [24.75, 2], [28.7, 3]], DOUX), s = P ? '_m' : '_d';
  // 1. graphique réel de la BRVM
  if (v < .98) {
    ctx.save(); ctx.translate(0, -v * H * 1.05);
    legende(ctx, P ? ['Suivre', 'les marchés'] : ['Suivre', 'les marchés'], P ? ['BRVM Composite, janvier 2025 au 24 décembre', '2026. Un cours monte et baisse.'] : ['BRVM Composite, janvier 2025', 'au 24 décembre 2026.', 'Un cours monte et baisse.'], u, 17.1);
    const img = IMG['graph' + s], k = E.inOutCubic(prog(u, 17.2, 19.9)), z = 1 + .05 * prog(u, 17, 21), w = (P ? 960 : 1130) * z, h = w * img.height / img.width;
    const pos = plaque(ctx, img, P ? W / 2 : 1300, P ? 990 : 545, w, h, lerp(-.5, -.16, springU(u, 16.9, DOUX)));
    // le voile s'ouvre avec le point d'or qui suit la vraie courbe
    const pts = COURBE['graph' + s], q = k * (pts.length - 1), i = Math.floor(q), a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)], vx = lerp(a[0], b[0], q - i), vy = lerp(a[1], b[1], q - i);
    if (k < 1) { const fx = pts[pts.length - 1][0] + .012, A = pos(vx, .004), B = pos(fx, .004), D = pos(fx, 1), F = pos(vx, 1); ctx.fillStyle = '#050D27'; ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...D); ctx.lineTo(...F); ctx.fill(); }
    const [gx, gy] = pos(vx, vy); ctx.fillStyle = 'rgba(217,182,114,.28)'; ctx.beginPath(); ctx.arc(gx, gy, 30, 0, 6.3); ctx.fill(); ctx.fillStyle = '#FFF1CF'; ctx.beginPath(); ctx.arc(gx, gy, 12, 0, 6.3); ctx.fill();
    ctx.restore();
  }
  // 2. simulateur réel, curseur de durée déplacé
  if (v > .02 && v < 1.98) {
    ctx.save(); ctx.translate(0, (1 - v) * H * 1.05);
    legende(ctx, ['Simuler', 'son épargne'], P ? ['Calcul pédagogique : 6 % par an supposés,', '1 % de frais. Rendement jamais garanti.'] : ['Calcul pédagogique :', '6 % par an supposés, 1 % de frais.', 'Rendement jamais garanti.'], u, 21.1);
    const n = clamp(Math.floor((u - 22.5) / .35) + 1, 0, 5), img = IMG['sim' + n + s], h = P ? 850 : 830, w = h * img.width / img.height;
    const z = 1 + .035 * prog(u, 21, 25);
    plaque(ctx, img, P ? W / 2 : 1300, P ? 990 : 545, w * z, h * z, lerp(.5, .12, springU(u, 20.8, DOUX)));
    ctx.restore();
  }
  // 3. les trois niveaux de formation
  if (v > 1.02 && v < 2.98) {
    ctx.save(); ctx.translate(0, (2 - v) * H * 1.05); ctx.fillStyle = C.brume; ctx.fillRect(0, -H * .025, W, H * 1.05);
    legende(ctx, P ? ['Se former,', 'pas à pas'] : ['Se former,', 'pas à pas'], P ? null : ['Trois niveaux, de la', 'découverte à l\'analyse', 'd\'une société.'], u, 25, C.nuit, '#555E75');
    const w = P ? 590 : 560, dx = P ? (W - 2 * MARGE - w) / 2 : 220, x0 = P ? MARGE : 830, y0 = P ? 560 : 62, dy = P ? 342 : 332;
    [1, 2, 3].forEach((k) => {
      const img = IMG['niv' + k + s], h = w * img.height / img.width, e = springU(u, 24.9 + (k - 1) * .75, { stiffness: 130, damping: 17 });
      if (e > 0) plaque(ctx, img, x0 + w / 2 + (k - 1) * dx + (1 - e) * 1100, y0 + (k - 1) * dy + h / 2, w, h, lerp(.5, 0, clamp(e)));
    });
    ctx.restore();
  }
}
const OFFRES = [['Conseil aux PME', 30], ['Ateliers en entreprise', 30.75], ['Panels et conférences', 31.5]];
function publics(ctx, u) {
  const e = E.outQuint(prog(u, 28.75, 29.6)), s = E.inOutCubic(prog(u, 33.3, 34.2));
  if (e <= 0) return;
  // le panneau clair entre par la droite (ou par le bas), le titre le précède
  const T = P ? 104 : 104, lh = T * 1.14;
  ctx.save(); ctx.globalAlpha = 1 - prog(u, 33.1, 33.5);
  balayage(ctx, P ? ['Et pour votre', 'entreprise'] : ['Et pour', 'votre', 'entreprise'], MARGE, P ? 470 : 425, T, lh, u, 29, 30.2, { a: (1 - prog(u, 33.1, 33.5)) * prog(u, 28.9, 29.3) }); ctx.restore();
  const X = P ? 0 : lerp(W, W * .44, e) * (1 - s) - 8 * s, Y = P ? lerp(H, 760, e) * (1 - s) - 8 * s : 0;
  ctx.fillStyle = C.papier; ctx.fillRect(X, Y, W + 8, H + 8); ctx.fillStyle = C.or; if (P) ctx.fillRect(0, Y, W, 8); else ctx.fillRect(X, 0, 8, H);
  const T2 = P ? 78 : 80, pas = P ? 200 : 225, y0 = P ? lerp(H, 760, e) + 200 : 350, x = P ? MARGE : lerp(W, W * .44, e) + 110;
  OFFRES.forEach(([t, u0], i) => {
    const q = E.inCubic(prog(u, 32.95 + i * .1, 33.5 + i * .1)); if (q >= 1) return;
    const k = springU(u, u0 - .08, VIF), y = y0 + i * pas - q * 60; ctx.globalAlpha = 1 - q; leve(ctx, t, x, y, font(T2, 400, 'Sora'), C.nuit, k, -.02 * T2);
    const l = E.outCubic(prog(u, u0, u0 + .8)) * (P ? W - 2 * MARGE : W - W * .44 - 200); ctx.fillStyle = C.or; ctx.fillRect(x, y + 56, l, 4); ctx.globalAlpha = 1;
  });
}
function fin(ctx, u, IMG) {
  // fond blanc : le logo d'origine garde toutes ses couleurs ; il n'est ni redessiné ni déformé
  if (u >= 34.2) { ctx.fillStyle = C.papier; ctx.fillRect(0, 0, W, H); }
  const z = 1 + .025 * E.inOutSine(prog(u, 36, 44)), h = LOGO.w * 344 / 1000, my = LOGO.y + h / 2;
  ctx.save(); ctx.translate(W / 2, my); ctx.scale(z, z); ctx.translate(-W / 2, -my);
  const ic = prog(u, 35.9, 36.5), k = E.inOutCubic(prog(u, 36, 37.3)), img = IMG.logo; ctx.imageSmoothingQuality = 'high';
  if (ic > 0) {
    const coupe = 355 / 1000; // l'icône apparaît sous les points, puis le nom se dévoile
    ctx.globalAlpha = ic; ctx.drawImage(img, 0, 0, img.width * coupe, img.height, LOGO.x, LOGO.y, LOGO.w * coupe, h); ctx.globalAlpha = 1;
    const l = (LOGO.w * (1 - coupe)) * k; if (l > 1) { ctx.save(); ctx.beginPath(); ctx.rect(LOGO.x + LOGO.w * coupe, LOGO.y - 5, l, h + 10); ctx.clip(); ctx.drawImage(img, LOGO.x - (1 - k) * 40, LOGO.y, LOGO.w, h); ctx.restore(); }
  }
  points(ctx, u);
  ctx.restore();
  const T = P ? 70 : 62, L = P ? ['Nous formons.', 'Vous décidez.'] : ['Nous formons. Vous décidez.'], f = font(T, 400, 'Sora');
  L.forEach((t, i) => leve(ctx, t, W / 2, LOGO.y + h + (P ? 190 : 170) + i * T * 1.4, f, C.nuit, springU(u, 38 + i * .5, VIF), -.01 * T, 'center'));
}
// grain très fin : évite les bandes dans les dégradés bleu nuit
let GRAIN = null;
function grain(ctx, u, t) {
  if (!GRAIN) { GRAIN = document.createElement('canvas'); GRAIN.width = GRAIN.height = 512; const g = GRAIN.getContext('2d'), d = g.createImageData(512, 512); for (let i = 0; i < 262144; i++) { const v = hash01(i, 91) * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); }
  if (u >= 33.6) return;
  const n = Math.round(t * 30), ox = Math.floor(hash01(n, 7) * 512), oy = Math.floor(hash01(n, 8) * 512);
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .07; ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(GRAIN, 'repeat'); ctx.fillRect(0, 0, W + 512, H + 512); ctx.restore();
}
const images = { logo: 'assets/logo-fin.png' };
const sfx = P ? '_m' : '_d'; images['graph' + sfx] = `assets/graph${sfx}.png`;
for (let i = 0; i < 6; i++) images['sim' + i + sfx] = `assets/sim${i}${sfx}.png`;
for (let i = 1; i < 4; i++) images['niv' + i + sfx] = `assets/niv${i}_m.png`;
M.film({
  fonts: [font(100, 600, 'Sora'), font(40, 400, 'Sora')], images, hits: HITS, samples: 8,
  init() { semer(); },
  post: grain,
  draw(ctx, u, t, IMG) {
    fond(ctx, u);
    if (u < 12.2) ouverture(ctx, u);
    if (u >= 16.4 && u < 29.8) ecrans(ctx, u, IMG);
    if (u >= 12.05 && u < 17.5) pleinOr(ctx, u);
    if (u >= 28.7 && u < 34.3) publics(ctx, u);
    if (u >= 33.5) fin(ctx, u, IMG);
  },
});
