/* L'arbre en éventail, dessiné sur un canevas : on zoome, les noms apparaissent. */
const COUL = [['#cfc6ad', '#e8e2d8'], ['#b9ddb3', '#deeedb'], ['#abc6d2', '#d9e4e8'], ['#cfb4b3', '#ead9d9']];   // père du père, mère du père, père de la mère, mère de la mère
const ANGLE = 208, ANNEAU = 72, CENTRE = 150, LARGE = 145;                       // largeurs des anneaux, à l'échelle 1
const rayon = g => g < 1 ? 0 : g <= 3 ? CENTRE + LARGE * (g - 1) : CENTRE + LARGE * 2 + ANNEAU * (g - 3);
const cent = k => k * ANNEAU / 134 * 100;                                          // pour l'affichage du zoom
const etatArbre = {racine: MOI, nb: 0, mode: 'eventail', pos: null, vise: null};

/* Place chaque ancêtre. Les branches fournies reçoivent un peu plus de place que les branches courtes. */
function disposer(racine, nb) {
  const VIDE = .35, l = [];
  const pousser = (id, g) => {
    const p = P[id], n = {id, g, p};
    if (g < nb) { if (p.pere) n.a = pousser(p.pere, g + 1); if (p.mere) n.b = pousser(p.mere, g + 1); }
    n.w = n.a || n.b ? (n.a ? n.a.w : VIDE) + (n.b ? n.b.w : VIDE) : 1;
    return n;
  };
  (function placer(n, a0, a1, q) {
    n.a0 = a0; n.a1 = a1; n.q = q; n.r0 = rayon(n.g - 1); n.r1 = rayon(n.g); l.push(n);
    if (!n.a && !n.b) return;
    let m = (a0 + a1) / 2;
    if (n.g > 2) { const u = Math.pow(n.a ? n.a.w : VIDE, .8), v = Math.pow(n.b ? n.b.w : VIDE, .8); m = a0 + (a1 - a0) * u / (u + v); }
    if (n.a) placer(n.a, a0, m, n.g === 1 ? 0 : n.g === 2 ? q : q);
    if (n.b) placer(n.b, m, a1, n.g === 1 ? 2 : n.g === 2 ? q + 1 : q);
  })(pousser(racine, 1), -ANGLE / 2, ANGLE / 2, 0);
  return l;
}
const rad = a => (a - 90) * Math.PI / 180;
const doux = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/* Largeur d'un texte pour une taille de 100, gardée en mémoire */
const largeurs = new Map(), mesure = document.createElement('canvas').getContext('2d');
const large100 = (t, f) => { const c = f + t; if (!largeurs.has(c)) { mesure.font = f.replace('$', '100'); largeurs.set(c, mesure.measureText(t).width); } return largeurs.get(c); };
const SERIF = '400 $px Newsreader, Georgia, serif', SANS = '400 $px Inter, sans-serif', ITAL = 'italic 400 $px Newsreader, Georgia, serif';
/* Du nom complet au nom abrégé, le premier qui tient */
function variantes(p) {
  if (p.vn) return p.vn;
  const nom = p.nom === '?' ? '' : casse(p.nom), pr = p.prenom === '?' ? '' : p.prenom.replace(/ \(.*/, ''), un = pr.split(/[ ,]/)[0];
  const v = !pr && !nom ? ['?'] : [`${pr} ${nom}`, `${un} ${nom}`, pr ? `${pr[0]}. ${nom}` : nom].map(x => x.trim());
  return p.vn = [...new Set(v)];
}

VUES.arbre = function () {
  const E = etatArbre, total = D.stats.generations; if (!E.nb) E.nb = total;
  let toile, ctx, z, noeuds = [], W = 0, H = 0, X = 0, Y = 0, K = 1, survol = null, choisi = null, prevu = 0;
  const bulle = document.getElementById('bulle');

  function dessiner() {
    prevu = 0; if (!ctx) return;
    const d = Math.min(3, devicePixelRatio || 1); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
    const rMax = noeuds.reduce((m, n) => Math.max(m, n.r1), 0) * K, fonds = COUL.map(c => { const g = ctx.createRadialGradient(X, Y, CENTRE * K, X, Y, Math.max(CENTRE * K + 1, rMax)); g.addColorStop(0, c[0]); g.addColorStop(.62, c[1]); g.addColorStop(1, c[1]); return g; });
    const forme = n => { ctx.beginPath(); ctx.arc(X, Y, n.r0 * K, rad(n.a0), rad(n.a1)); ctx.arc(X, Y, n.r1 * K, rad(n.a1), rad(n.a0), true); ctx.closePath(); };
    const arcDe = (n, r) => (n.a1 - n.a0) * Math.PI / 180 * r * K;
    for (const n of noeuds) { if (n.g === 1) continue; forme(n); ctx.fillStyle = fonds[n.q]; ctx.fill(); }
    ctx.strokeStyle = '#fafaf5';
    for (const n of noeuds) { if (n.g === 1) continue; ctx.lineWidth = Math.max(.2, Math.min(1.1, .05 * Math.min(arcDe(n, n.r0), ANNEAU * K))); forme(n); ctx.stroke(); }
    for (const n of new Set([choisi, survol])) if (n && n.g > 1) { forme(n); ctx.fillStyle = 'rgba(92,84,60,.17)'; ctx.fill(); ctx.strokeStyle = '#5b5746'; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    for (const n of noeuds) n.g === 1 ? centre(n) : ecrire(n, arcDe);
  }
  function ecrire(n, arcDe) {
    const ep = (n.r1 - n.r0) * K, rm = (n.r0 + n.r1) / 2, am = (n.a0 + n.a1) / 2, arc = arcDe(n, n.r0 + (n.r1 - n.r0) * .3);
    const px = X + rm * K * Math.cos(rad(am)), py = Y + rm * K * Math.sin(rad(am));
    if (px < -ep || px > W + ep || py < -ep || py > H + ep) return;
    let fort = 1;
    if (n.g <= 3) {                                          // de loin : le prénom seul, en grand
      fort = doux(ep, 128, 168);
      if (fort < 1) {
        const pr = n.p.prenom === '?' ? '?' : n.p.prenom, mots = pr.split(' '), place = arcDe(n, rm) * .82; let t = n.g === 3 && mots.length === 2 ? pr : mots[0], q = ep * .33;
        if (large100(t, SERIF) * q / 100 > place) t = mots[0]; q = Math.min(q, place / large100(t, SERIF) * 100);
        ctx.save(); ctx.globalAlpha = 1 - fort; ctx.translate(px, py); ctx.rotate(am * Math.PI / 180); ctx.fillStyle = '#23241d'; ctx.font = SERIF.replace('$', q.toFixed(1)); ctx.fillText(t, 0, q * .3); ctx.restore();
      }
      if (fort <= 0) return;
} else { fort = doux(ep, 48, 68); if (fort <= 0) return; }                    // les noms arrivent quand on s'approche
    const v = vie(n.p), dates = v && arc > 25, cap = 12.6 + ep * .026, place = ep - Math.min(26, ep * .15), base = Math.min(cap, arc * (dates ? .4 : .66));
    if (base < 5) return;
    const vs = variantes(n.p); let t = vs[vs.length - 1], q = 0;
    for (const x of vs) { const m = Math.min(base, place / large100(x, SERIF) * 100); if (m >= Math.min(base, 10)) { t = x; q = m; break; } if (m > q) { t = x; q = m; } }
    const visible = doux(q, 4.6, 7) * fort; if (visible <= .02) return;
    ctx.save(); ctx.globalAlpha = visible; ctx.translate(px, py); ctx.rotate((am < 0 ? am + 90 : am - 90) * Math.PI / 180);
    ctx.fillStyle = '#26271f'; ctx.font = SERIF.replace('$', q.toFixed(2)); ctx.fillText(t, 0, dates ? -q * .1 : q * .3);
    if (dates) { let s = q * .74; const l = large100(v, SANS) * s / 100; if (l > place) s *= place / l; ctx.fillStyle = 'rgba(60,60,48,.68)'; ctx.font = SANS.replace('$', s.toFixed(2)); ctx.fillText(v, 0, q * .93); }
    ctx.restore();
  }
  function centre(n) {
    const c = 66 * K; ctx.save(); ctx.translate(X, Y);
    ctx.save(); ctx.translate(0, -26 * K); ctx.rotate(-.025); ctx.shadowColor = 'rgba(60,60,40,.2)'; ctx.shadowBlur = 12 * K; ctx.shadowOffsetY = 2 * K; ctx.fillStyle = '#fff'; ctx.fillRect(-c / 2, -c / 2, c, c); ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#e5e8dc'; const b = 3 * K; ctx.fillRect(-c / 2 + b, -c / 2 + b, c - 2 * b, c - 2 * b); ctx.fillStyle = '#5f6b52'; ctx.font = ITAL.replace('$', c * .44); ctx.fillText(initiales(n.p), -c * .015, c * .14); ctx.restore();
    const vs = variantes(n.p), t = vs[1] || vs[0], q = Math.min(15.5 * K, 250 * K / large100(t, SERIF) * 100);
    ctx.fillStyle = '#26271f'; ctx.font = SERIF.replace('$', q); ctx.fillText(t, 0, 29 * K);
    const s = n.id === MOI ? 'Au centre de l’arbre' : vie(n.p); if (s) { ctx.fillStyle = 'rgba(60,60,48,.6)'; ctx.font = SANS.replace('$', 8.6 * K); ctx.fillText(s, 0, 43 * K); }
    ctx.restore();
  }
  const redessine = () => { if (document.hidden) return dessiner(); if (!prevu) prevu = requestAnimationFrame(dessiner); };
  /* Quelle case est sous ce point ? */
  function sous(px, py) {
    const x = (px - X) / K, y = (py - Y) / K, r = Math.hypot(x, y); if (r < CENTRE) return noeuds[0];
    const a = Math.atan2(x, -y) * 180 / Math.PI; return noeuds.find(n => n.g > 1 && r >= n.r0 && r < n.r1 && a >= n.a0 && a < n.a1) || null;
  }
  /* Position qui montre tout l'éventail */
  function cadrage() {
    let x0 = -CENTRE, x1 = CENTRE, y0 = -CENTRE, y1 = CENTRE * .6;
    for (const n of noeuds) if (n.g > 1) for (const a of [n.a0, Math.max(n.a0, Math.min(n.a1, 0)), n.a1]) { const x = n.r1 * Math.cos(rad(a)), y = n.r1 * Math.sin(rad(a)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const petit = W < 900, m = petit ? 12 : 40, haut = petit ? 74 : 72, bas = petit ? 128 : 92, k = Math.min((W - 2 * m) / (x1 - x0), (H - haut - bas) / (y1 - y0), 1.6);
    return [W / 2 - (x0 + x1) / 2 * k, haut + (H - haut - bas) / 2 - (y0 + y1) / 2 * k, k];
  }
  const tout = lent => { const c = cadrage(); z.limites(c[2] * .7, 9); lent ? z.aller(...c) : z.fixer(...c); };
  function viser(id) {
    const n = noeuds.find(x => x.id === id) || noeuds.find(x => principal(x.id) === principal(id)); if (!n) return;
    choisi = n; if (n.g === 1) return tout(true);
    const am = (n.a0 + n.a1) / 2, rm = (n.r0 + n.r1) / 2, arc = (n.a1 - n.a0) * Math.PI / 180 * rm, k = Math.min(5, Math.max(n.g <= 3 ? 1.2 : 1.45, 32 / arc));
    z.aller(W / 2 - rm * Math.cos(rad(am)) * k, H / 2 - rm * Math.sin(rad(am)) * k, k, 1100);
  }
  const taille = () => { const c = toile.querySelector('canvas'), d = Math.min(3, devicePixelRatio || 1); W = toile.clientWidth; H = toile.clientHeight; c.width = W * d; c.height = H * d; };

  function outils() {
    const f = E.mode === 'eventail', loin = E.racine !== MOI;
    barres({
      droite: (loin ? `<a class="pilule retour-f" href="#/arbre/${MOI}" style="padding:0 17px;gap:8px">${ic('gauche')}<span>Revenir à Victor</span></a>` : '') + (f ? bouton('b-gen', 'couches', E.nb + ' générations', true) : '') + bouton('b-mode', f ? 'eventail' : 'liste', f ? 'Éventail' : 'Liste', true),
      zoom: f ? s => s ? z.zoom(s > 0 ? 1.5 : 1 / 1.5) : tout(true) : null
    });
    const g = document.getElementById('b-gen'), m = document.getElementById('b-mode');
    if (g) g.onclick = () => menuSur(g, optionsMenu([4, 5, 6, 8, 10, 12, total].map(n => [n, n + ' générations', n === total ? 'tout' : null]), E.nb), v => { E.nb = +v; E.pos = null; remplir(); });
    m.onclick = () => menuSur(m, optionsMenu([['eventail', 'Éventail'], ['liste', 'Liste par génération']], E.mode), v => { E.mode = v; remplir(); });
  }
  function remplir() {
    outils(); bulle.classList.remove('vu'); noeuds = disposer(E.racine, E.nb); survol = choisi = null;
    if (E.mode === 'liste') return liste();
    vue.innerHTML = `<div class="arbre"><canvas role="img" aria-label="Arbre en éventail de ${esc(nomComplet(P[E.racine]))}. La même information existe en liste : bouton Éventail, puis Liste."></canvas></div>`;
    toile = vue.firstElementChild; ctx = toile.querySelector('canvas').getContext('2d'); taille();
    z = zoomeur(toile, (x, y, k) => { X = x; Y = y; K = k; E.pos = {x, y, k, W, H}; pourcent(cent(k)); redessine(); }, {min: .1, max: 9});
    const e = E.pos; if (e && e.W === W && e.H === H) { const c = cadrage(); z.limites(c[2] * .7, 9); z.fixer(e.x, e.y, e.k); } else tout();
    toile.addEventListener('pointermove', ev => {
      if (ev.pointerType === 'touch') return;
      const n = toile.classList.contains('tire') ? null : sous(ev.clientX, ev.clientY); if (n !== survol) { survol = n; toile.classList.toggle('sur', !!n); redessine(); }
      if (n) { bulle.textContent = nomComplet(n.p); const w = bulle.offsetWidth; bulle.style.transform = `translate(${Math.max(8, Math.min(W - w - 8, ev.clientX - w / 2))}px,${Math.max(8, ev.clientY - 48)}px)`; }
      bulle.classList.toggle('vu', !!n);
    });
    toile.addEventListener('pointerleave', () => { survol = null; bulle.classList.remove('vu'); redessine(); });
    toile.addEventListener('click', ev => { const n = sous(ev.clientX, ev.clientY); bulle.classList.remove('vu'); if (n) location.hash = '#/personne/' + n.id; });
  }
  function liste() {
    const g = {}; noeuds.forEach(n => { if (estPrincipal(n.id) || !noeuds.some(m => m.id === principal(n.id))) (g[n.g] = g[n.g] || []).push(n.p); });
    const titres = {1: 'Au centre', 2: 'Parents', 3: 'Grands-parents', 4: 'Arrière-grands-parents'};
    vue.innerHTML = `<div class="liste">${Object.keys(g).map(i => `<h2>${titres[i] || i + '<sup>e</sup> génération'}<small>${pluriel(g[i].length, 'personne')}</small></h2><ul>${g[i].map(p => `<li>${lignePers(p, vieOuVide(p))}</li>`).join('')}</ul>`).join('')}</div>`;
    vue.scrollTop = 0;
  }
  let t; const surTaille = () => { clearTimeout(t); t = setTimeout(() => { if (E.mode === 'eventail') { taille(); tout(); } }, 120); };
  addEventListener('resize', surTaille); remplir();
  return {
    titre: 'L’arbre',
    maj(id) {
      if (id && P[id] && id !== E.racine) { E.racine = id; E.pos = null; remplir(); }
      if (E.vise) { const v = E.vise; E.vise = null; if (E.mode === 'liste') { E.mode = 'eventail'; remplir(); } if (!noeuds.some(n => principal(n.id) === principal(v))) { E.racine = MOI; E.nb = total; remplir(); } viser(v); } else if (choisi) { choisi = null; redessine(); }
    },
    marquer(id) { choisi = noeuds.find(n => n.id === id) || null; if (E.mode === 'eventail') redessine(); },
    quitter() { removeEventListener('resize', surTaille); bulle.classList.remove('vu'); ctx = null; }
  };
};
