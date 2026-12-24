/* La galerie des actes et la visionneuse noire, avec le texte lu sur l'acte. */
const filtreDocs = {type: '', commune: '', periode: '', cote: ''};
const docsFiltres = () => Object.values(DOCS).filter(d => (!filtreDocs.type || d.type === filtreDocs.type) && (!filtreDocs.commune || d.commune === filtreDocs.commune) && dansPeriode(d.an, filtreDocs.periode) && (!filtreDocs.cote || d.branche.some(b => filtreDocs.cote.includes(b)))).sort((a, b) => a.cle - b.cle || a.id.localeCompare(b.id));
const etatDocs = {mode: 'galerie', zoom: 100};

VUES.documents = function () {
  const compte = k => { const n = {}; Object.values(DOCS).forEach(d => n[d[k]] = (n[d[k]] || 0) + 1); return n; };
  const t = compte('type'), c = compte('commune'), opt = (n, tri) => Object.keys(n).sort(tri).map(x => [x, `${maj(x)} (${n[x]})`]);
  const colonnes = () => { const b = innerWidth < 560 ? 2 : innerWidth < 900 ? 3 : innerWidth < 1180 ? 5 : 6; return Math.max(1, Math.min(12, Math.round(b * 100 / etatDocs.zoom))); };
  const poser = () => { const g = vue.querySelector('.galerie'); if (g) g.style.setProperty('--col', colonnes()); pourcent(etatDocs.zoom); };
  function remplir(garder) {
    const l = docsFiltres(), n = Object.values(filtreDocs).filter(Boolean).length, gal = etatDocs.mode === 'galerie';
    barres({
      centre: bascule([['galerie', 'Galerie'], ['index', 'Index']], etatDocs.mode), droite: bouton('b-filtre', 'filtre', n ? pluriel(l.length, 'acte') : 'Filtrer'),
      zoom: gal ? s => { const P = [50, 67, 100, 150, 200, 300], i = P.indexOf(etatDocs.zoom); etatDocs.zoom = s ? P[Math.max(0, Math.min(P.length - 1, i + s))] : 100; poser(); } : null
    });
    vue.innerHTML = !l.length ? '<p class="rien">Aucun acte ne correspond à ces choix.</p>' : gal ? `<div class="galerie">${l.map(d => `<a href="#/document/${d.id}" title="${esc(titreDoc(d) + ', ' + d.date)}">${imgVignette(d.id)}</a>`).join('')}</div>`
      : `<div class="index">${l.map(d => `<a href="#/document/${d.id}"><img loading="lazy" src="images/vignettes/${d.id}.jpg" alt=""><b>${esc(titreDoc(d))}</b><span>${esc(d.commune)}</span><span>${esc(d.date)}</span></a>`).join('')}</div>`;
    if (!garder) vue.scrollTop = 0; poser();
    zCentre.onclick = ev => { const b = ev.target.closest('[data-b]'); if (b && b.dataset.b !== etatDocs.mode) { etatDocs.mode = b.dataset.b; remplir(); } };
    const f = document.getElementById('b-filtre');
    f.onclick = () => {
      menuSur(f, `<div class="reglages">${choix('f-type', 'Type', [['', 'Tous les types'], ...opt(t, (a, b) => t[b] - t[a])], filtreDocs.type)}${choix('f-commune', 'Commune', [['', 'Toutes les communes'], ...opt(c, (a, b) => a.localeCompare(b, 'fr'))], filtreDocs.commune)}${choix('f-periode', 'Époque', PERIODES, filtreDocs.periode)}${choix('f-cote', 'Famille', COTES, filtreDocs.cote)}<button type="button" class="btn" data-v="tout">Tout afficher</button></div>`, () => { for (const k in filtreDocs) filtreDocs[k] = ''; remplir(); });
      surg.onchange = ev => { filtreDocs[ev.target.id.slice(2)] = ev.target.value; const x = ev.target.id; remplir(); const g = document.getElementById('b-filtre'); surgDe = null; g.click(); const s = document.getElementById(x); if (s) s.focus(); };
    };
  }
  remplir(); addEventListener('resize', poser);
  return {titre: 'Les actes', maj() {}, rafraichir: () => remplir(), quitter() { surg.onchange = null; zCentre.onclick = null; removeEventListener('resize', poser); }};
};

/* Le texte lu sur l'acte (donnees/transcriptions.js). Sans transcription, rien ne s'affiche. */
const TR = window.TRANSCRIPTIONS || {textes: {}, pieces: {}};
const texteDe = id => TR.textes[TR.pieces[id]];
const ligneTexte = t => typo(esc(t.replace(/'/g, '’')))
  .replace(/([^\s([]+(?:&[a-z]+;)?)\s\[\?\]/g, '<span class="doute">$1</span> <span class="point-doute">[?]</span>')
  .replace(/\[(?!\?\])[^\[\]]*(?:\[\?\][^\[\]]*)*\]/g, m => m.startsWith('[rayé') || !/^\[[a-zà-ÿ]{1,12}\]$/.test(m) || m === '[illisible]' ? `<span class="note-texte">${m}</span>` : m);
const blocTexte = t => t.split(/\n+/).filter(x => x.trim()).map(x => `<p>${ligneTexte(x.trim())}</p>`).join('');

/* Endroits à regarder de près : [libellé, x, y, largeur, hauteur] sur l'image */
const ZONES = {
  P033: ['La signature d’Étienne Monchalin', 895, 670, 810, 400], P028: ['Les signatures', 190, 1110, 660, 165], P016: ['La naissance d’Étienne', 70, 25, 840, 470], P064: ['Le baptême de Pierre', 185, 190, 700, 205],
  P096: ['Les signatures', 1120, 1030, 660, 175], P124: ['L’acte de mariage', 890, 80, 895, 640], P094: ['Le haut de la fiche', 215, 120, 1580, 560], P001: ['Les signatures', 1130, 990, 560, 220], M031: ['Les signatures', 330, 1190, 560, 160], M011: ['La naissance de Jean Pradier', 120, 835, 750, 365], M006: ['« Mort pour la France »', 55, 425, 800, 385], M091: ['La naissance de Michel Chatard', 20, 690, 860, 510], M083: ['Les signatures', 310, 1075, 1470, 205],
  P022: ['« Ouvrière en dentelles »', 285, 855, 625, 255], P100: ['Les signatures', 1160, 920, 630, 190]
};
const visio = document.getElementById('visionneuse'); let visioInfo = innerWidth > 1100, quitterVisio = null;
function fermerVisio() { if (visio.hidden) return; quitterVisio && quitterVisio(); quitterVisio = null; visio.hidden = true; visio.innerHTML = ''; }
function ouvrirVisio(id) {
  const d = DOCS[id]; if (!d) return false; quitterVisio && quitterVisio();
  let l = docsFiltres(); if (!l.includes(d)) l = Object.values(DOCS).sort((a, b) => a.cle - b.cle || a.id.localeCompare(b.id));
  const i = l.indexOf(d), t = texteDe(id), chiffres = n => String(n).padStart(String(l.length).length, '0'), zone = ZONES[id];
  const src = [d.date, d.service, d.cote, d.vue && 'vue ' + d.vue, d.acte && 'acte n° ' + d.acte].filter(Boolean).join(' · ');
  const inf = (a, v) => v ? `<dt>${a}</dt><dd>${v}</dd>` : '';
  const accueil = `<p class="petit">${esc(maj(d.type))} · ${esc(d.date)}</p><h2>${esc(titreDoc(d))}</h2>${t && t.bref ? blocTexte(t.bref) : ''}
    ${zone ? `<button type="button" class="v-lig" data-zone aria-pressed="false">${ic('viseur')}${esc(zone[0])}</button>` : ''}
    ${(d.suite || []).map(q => `<a class="v-lig" href="#/document/${q}">${ic('pages')}Autre page de cet acte</a>`).join('')}
    ${d.pers.map(q => { const p = P[q] || FR[q]; return `<a class="v-lig" href="#/personne/${p.de || p.id}">${avatar(p)}${esc(nomComplet(p))}</a>`; }).join('')}
    ${t ? `<hr class="v-sep"><p class="petit">Texte de l’acte</p><div class="extrait">${blocTexte(t.texte)}</div><button type="button" class="v-lig" data-texte>${ic('feuille')}Lire le texte complet</button>` : ''}
    <hr class="v-sep"><dl>${inf('Commune', esc(d.commune))}${inf('Conservé par', esc(d.service))}${inf('Cote', esc(d.cote))}${inf('Vue', esc(d.vue))}${inf('Acte n°', esc(d.acte))}${d.lien ? inf('En ligne', `<a href="${esc(d.lien)}" target="_blank" rel="noopener noreferrer">Voir sur le site des archives</a>`) : ''}</dl>`;
  const complet = () => {
    const partie = (a, v) => v ? `<h3>${a}</h3>${blocTexte(v)}` : '', mots = (t.mots || '').split(/\n+/).map(x => x.match(/^[-•]?\s*(.+?)\s:\s(.+)$/)).filter(Boolean);
    return `<button type="button" class="retour" data-retour>${ic('gauche')}Retour à l’acte</button><h2>Texte de l’acte</h2><p class="petit">Texte lu par une intelligence artificielle sur l’image de l’acte. Les mots suivis de [?] sont incertains.</p>
      <div class="complet">${blocTexte(t.texte)}${partie('Dans la marge', t.marge)}${partie('Signatures', t.signatures)}</div>${mots.length ? `<h3>Mots difficiles</h3><dl>${mots.map(m => `<dt>${ligneTexte(m[1])}</dt><dd>${ligneTexte(m[2])}</dd>`).join('')}</dl>` : ''}`;
  };
  visio.className = visioInfo ? 'info' : ''; visio.hidden = false;
  visio.innerHTML = `<p class="n">${chiffres(i + 1)}<i>/</i>${l.length}</p>
    <div class="v-boutons"><button type="button" class="v-b" data-clair aria-pressed="false" aria-label="Éclaircir l’image" title="Éclaircir l’image">${ic('soleil')}</button>${d.lien ? `<a class="v-b" href="${esc(d.lien)}" target="_blank" rel="noopener noreferrer" aria-label="Voir sur le site des archives" title="Voir sur le site des archives">${ic('sortie')}</a>` : ''}<button type="button" class="v-b" data-info aria-pressed="${visioInfo}" aria-label="Informations" title="Informations">${ic('info')}</button><button type="button" class="v-b" data-ferme aria-label="Fermer" title="Fermer">${ic('croix')}</button></div>
    <div class="v-scene"><div class="v-feuille" style="width:${d.l}px;height:${d.h}px;background-image:url(images/vignettes/${id}.jpg)"><img src="images/actes/${id}.jpg" alt="${esc(titreDoc(d) + ', ' + d.date)}" draggable="false"></div></div>
    ${l[i - 1] ? `<a class="v-fl g" href="#/document/${l[i - 1].id}" aria-label="Acte précédent">${ic('gauche')}</a>` : ''}${l[i + 1] ? `<a class="v-fl d" href="#/document/${l[i + 1].id}" aria-label="Acte suivant">${ic('droite')}</a>` : ''}
    <div class="v-pied"><h1>${esc(titreDoc(d))}</h1><p>${esc(src)}</p>${zoomHTML.replace('ZC', '')}</div>
    <aside class="v-info" tabindex="0" aria-label="Informations sur l’acte">${accueil}</aside>`;
  const scene = visio.querySelector('.v-scene'), feuille = visio.querySelector('.v-feuille'), info = visio.querySelector('.v-info'), pct = visio.querySelector('.zoom span'), img = feuille.querySelector('img'); let k0 = 1;
  img.onerror = () => { img.alt = 'L’image n’a pas pu être ouverte.'; };
  const z = zoomeur(scene, (x, y, k) => { feuille.style.transform = `translate(${x}px,${y}px) scale(${k})`; pct.textContent = nombre(Math.round(k / k0 * 100)) + ' %'; }, {min: .02, max: 6});
  const cadrer = lent => { const w = scene.clientWidth, h = scene.clientHeight, m = innerWidth < 900 ? 10 : 70; k0 = Math.min((w - 2 * m) / d.l, h / d.h); z.limites(k0 * .6, Math.max(4, k0 * 8)); const p = [(w - d.l * k0) / 2, (h - d.h * k0) / 2, k0]; lent ? z.aller(...p) : z.fixer(...p); };
  cadrer();
  const marque = oui => { const v = feuille.querySelector('.v-zone'); if (v) v.remove(); const b = info.querySelector('[data-zone]'); if (b) b.setAttribute('aria-pressed', String(oui)); if (!oui) return cadrer(true);
    const [, x, y, w, h] = zone; feuille.insertAdjacentHTML('beforeend', `<div class="v-zone" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`); const k = Math.min(scene.clientWidth * .84 / w, scene.clientHeight * .7 / h); z.aller(scene.clientWidth / 2 - (x + w / 2) * k, scene.clientHeight / 2 - (y + h / 2) * k, k, 900); };
  visio.onclick = ev => {
    const q = s => ev.target.closest(s), zb = q('[data-z]');
    if (zb) z.zoom(+zb.dataset.z > 0 ? 1.5 : 1 / 1.5);
    else if (q('[data-ferme]')) fermerOverlay();
    else if (q('[data-info]')) { visioInfo = visio.classList.toggle('info'); q('[data-info]').setAttribute('aria-pressed', String(visioInfo)); cadrer(); }
    else if (q('[data-clair]')) q('[data-clair]').setAttribute('aria-pressed', String(visio.classList.toggle('clair')));
    else if (q('[data-zone]')) marque(q('[data-zone]').getAttribute('aria-pressed') !== 'true');
    else if (q('[data-texte]')) { info.innerHTML = complet(); info.scrollTop = 0; }
    else if (q('[data-retour]')) { info.innerHTML = accueil; info.scrollTop = 0; }
  };
  scene.addEventListener('dblclick', () => z.zoom(2));
  const r = () => cadrer(); addEventListener('resize', r); quitterVisio = () => removeEventListener('resize', r);
  for (const v of [l[i + 1], l[i - 1]]) if (v) new Image().src = `images/vignettes/${v.id}.jpg`;
  document.title = titreDoc(d) + ' – ' + SITE; visio.focus({preventScroll: true});
  return true;
}
