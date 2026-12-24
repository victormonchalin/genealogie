/* Les lieux : les cartes de l'IGN et d'OpenStreetMap, les communes et les hameaux. Sans internet, il reste les communes. */
const filtreK = {periode: '', fond: 'plan', branche: '', force: 85};
/* Les branches : une personne et tous ses ascendants (elle-même n'est pas comptée) */
const BRANCHES = [['', 'Toutes les branches'], ['I1', 'Fabrice Monchalin', 'père'], ['I2', 'Isabelle Janisset', 'mère'], ['I19', 'Louis Monchalin', 'grand-père paternel'], ['I20', 'Christiane Aulagne', 'grand-mère paternelle'], ['I4', 'Louis Janisset', 'grand-père maternel'], ['I5', 'Marie Chatard', 'grand-mère maternelle']];
/* Le périmètre de chaque branche garde la couleur de sa famille dans l'arbre, en plus soutenu */
const TRAITS = {I1: '#a8791c', I2: '#1f74ad', I19: '#c08a12', I20: '#2f9440', I4: '#1f74ad', I5: '#c93f6d'}, GRANDS_PARENTS = ['I19', 'I20', 'I4', 'I5'];
const ascendants = {};
function ascendantsDe(id) {
  if (ascendants[id]) return ascendants[id];
  const vus = new Set(), file = [P[id].pere, P[id].mere];
  while (file.length) { const i = file.pop(); if (!i || !P[i] || vus.has(i)) continue; vus.add(i); file.push(P[i].pere, P[i].mere); }
  for (const i of [...vus]) vus.add(principal(i));   // un ancêtre présent à deux places compte pour les deux
  return ascendants[id] = vus;
}
const deBranche = (i, b) => ascendantsDe(b).has(i) || ascendantsDe(b).has(principal(i));
const dansBranche = i => !filtreK.branche || deBranche(i, filtreK.branche);
const wmts = (couche, style, format) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${couche}&STYLE=${style}&FORMAT=image/${format}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
/* n = nom, d = date, z = dernier niveau de zoom fourni par l'IGN (au-delà, l'image est agrandie) */
const FONDS = {
  plan: {n: 'Plan IGN', d: 'aujourd’hui', z: 19, u: wmts('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'normal', 'png')},
  // serveur d'OpenStreetMap France : celui d'openstreetmap.org refuse les pages ouvertes par double-clic
  osm: {n: 'OpenStreetMap', d: 'aujourd’hui', z: 19, u: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png', credit: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a>, OSM France'},
  photo: {n: 'Photo aérienne', d: 'aujourd’hui', z: 19, u: wmts('ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'jpeg')},
  an1950: {n: 'Carte de 1950', d: 'vers 1950', z: 15, u: wmts('GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN50.1950', 'SCAN50_1950', 'jpeg')},
  etat: {n: 'Carte d’état-major', d: '1820–1866', z: 15, u: wmts('GEOGRAPHICALGRIDSYSTEMS.ETATMAJOR40', 'normal', 'jpeg')},
  cassini: {n: 'Carte de Cassini', d: 'XVIIIᵉ siècle', z: 14, u: wmts('BNF-IGNF_GEOGRAPHICALGRIDSYSTEMS.CASSINI', 'normal', 'png'), src: 'BnF · '}
};

/* Entre deux niveaux de zoom, on préfère les carreaux plus détaillés : le plan reste net au lieu d'être agrandi et flou.
   (même méthode que Leaflet, seul l'arrondi du niveau change) */
const FondNet = L.TileLayer.extend({
  _setView(centre, zoom, sansTri, sansMaj) {
    const n = this._clampZoom(Math.round(zoom + .28));
    if (!sansMaj || n !== this._tileZoom) { this._tileZoom = n; this._abortLoading(); this._updateLevels(); this._resetGrid(); this._update(centre); if (!sansTri) this._pruneTiles(); this._noPrune = !!sansTri; }
    this._setZoomTransforms(centre, zoom);
  }
});

/* Les traits surlignés autour des communes de chaque branche.
   Pour chaque branche, on trace un trait épais autour de toutes ses communes puis on efface l'intérieur : il ne reste que le tour du groupe.
   Quand plusieurs branches partagent une commune, leurs traits se suivent côte à côte. */
const Perimetres = L.Renderer.extend({
  options: {padding: .4, pane: 'perimetres'},
  _initContainer() { this._container = document.createElement('canvas'); this._ctx = this._container.getContext('2d'); this._brouillon = document.createElement('canvas'); this.groupes = []; this.chemins = {}; },
  _destroyContainer() { this._container.remove(); },
  montre(groupes) { this.groupes = groupes; this._update(); },
  /* Contour d'une commune, en coordonnées de carte au zoom 0, compté depuis un point proche pour rester précis */
  _chemin(n) {
    if (this.chemins[n]) return this.chemins[n];
    const c = this.chemins[n] = new Path2D(), o = this._origine = this._origine || this._map.project([45.05, 4.2], 0);
    D.communes[n].contour.forEach((a, i) => { const p = this._map.project(a, 0).subtract(o); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath();
    return c;
  },
  _update() {
    if (this._map._animatingZoom && this._bounds) return;
    L.Renderer.prototype._update.call(this);
    const b = this._bounds, t = b.getSize(), r = Math.min(2, devicePixelRatio || 1), e = this._container, f = this._brouillon, g = f.getContext('2d'), k = this._map.getZoomScale(this._zoom, 0);
    L.DomUtil.setPosition(e, b.min);
    for (const x of [e, f]) { x.width = t.x * r; x.height = t.y * r; } e.style.width = t.x + 'px'; e.style.height = t.y + 'px';
    if (!this.groupes.length) return;
    this._chemin(Object.keys(D.communes)[0]);
    const o = this._origine.multiplyBy(k).subtract(this._map.getPixelOrigin()).subtract(b.min), seul = this.groupes.length === 1, large = seul ? 4 : 3;
    const anneau = (noms, de, a, couleur) => {   // un anneau entre « de » et « a » points du bord
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, f.width, f.height);
      g.setTransform(r * k, 0, 0, r * k, r * o.x, r * o.y); g.lineJoin = 'round'; g.strokeStyle = couleur; g.lineWidth = 2 * a / k; for (const n of noms) g.stroke(this._chemin(n));
      g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2 * de / k; for (const n of noms) { g.fill(this._chemin(n)); g.stroke(this._chemin(n)); }
      this._ctx.drawImage(f, 0, 0);
    };
    this.groupes.forEach(({noms, couleur}, i) => {
      const de = 1 + i * (large + 1);
      this._ctx.globalAlpha = .28; anneau(noms, de, de + (seul ? 13 : 7), couleur);   // le halo du surligneur
      this._ctx.globalAlpha = 1; anneau(noms, de, de + large, couleur);
    });
  }
});

/* Zoom continu : la molette, le pavé tactile et les boutons fixent un but, et la carte y glisse image par image. */
function zoomFluide(map) {
  const el = map.getContainer(); let but = 0, boite = null, ancre = null, anim = 0, avant = 0;
  function pas(t) {
    const dt = Math.min(50, t - avant || 16); avant = t;
    let z = map.getZoom(); z += (but - z) * (1 - Math.exp(-dt / 85));
    const fini = Math.abs(but - z) < .004; if (fini) z = but;
    map._move(map.unproject(map.project(ancre, z).subtract(boite).add(map.getSize().divideBy(2)), z), z, {flyTo: true});
    if (fini) { anim = 0; map._moveEnd(true); } else anim = requestAnimationFrame(pas);
  }
  const borne = z => Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), z));
  const arret = () => { if (anim) { cancelAnimationFrame(anim); anim = 0; map._moveEnd(true); } };
  function vers(dz, point) {
    if (!anim) { map.stop(); but = map.getZoom(); }
    but = borne(but + dz); boite = point || map.getSize().divideBy(2); ancre = map.containerPointToLatLng(boite);
    if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { arret(); map.setZoomAround(boite, but, {animate: false}); return; }
    if (!anim && Math.abs(but - map.getZoom()) > .001) { map._moveStart(true, false); avant = performance.now(); anim = requestAnimationFrame(pas); }
  }
  el.addEventListener('wheel', e => {
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);   // certaines souris comptent en lignes
    vers(Math.max(-1, Math.min(1, -px / (e.ctrlKey ? 60 : 220))), map.mouseEventToContainerPoint(e));   // ctrlKey = pincement sur le pavé tactile
  }, {passive: false});
  map.on('dblclick', e => vers(e.originalEvent.shiftKey ? -1 : 1, e.containerPoint));
  el.addEventListener('pointerdown', arret);
  return {vers, arret};
}

VUES.carte = function () {
  vue.innerHTML = '<div class="lieux"><div id="carte"></div></div>';
  const noms = Object.keys(D.communes), PRES = 12; let choisi = '', vise = '', evts = {}, z0 = 10, points = [], fond = null;
  const map = L.map('carte', {minZoom: 7, maxZoom: 17, zoomControl: false, zoomSnap: 0, scrollWheelZoom: false, doubleClickZoom: false, renderer: L.canvas({padding: .4})});
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  const zoom = zoomFluide(map), contours = L.layerGroup().addTo(map), communes = L.layerGroup().addTo(map), hameaux = L.layerGroup();
  map.createPane('perimetres').style.cssText = 'z-index:450;pointer-events:none'; const perimetres = new Perimetres().addTo(map);

  function metFond() {
    const f = FONDS[filtreK.fond], vieux = fond; let recu = false;
    fond = new FondNet(f.u, {maxZoom: 19, maxNativeZoom: f.z, keepBuffer: 3, className: 'fond', subdomains: 'abc', opacity: filtreK.force / 100, attribution: `${f.credit || (f.src || '') + '© IGN'} · geo.api.gouv.fr`}).addTo(map);
    const retire = () => { if (vieux && map.hasLayer(vieux)) map.removeLayer(vieux); };
    fond.on('tileload', () => { if (!recu) { recu = true; const m = vue.querySelector('.hors-ligne'); if (m) m.remove(); } }).once('load', retire);
    fond.on('tileerror', () => { if (!recu && !vue.querySelector('.hors-ligne')) vue.firstElementChild.insertAdjacentHTML('beforeend', '<p class="hors-ligne" role="status">Le fond de carte a besoin d’internet.</p>'); });
    setTimeout(retire, 4000);
    map.getContainer().dataset.fond = filtreK.fond;
  }
  const cadre = lent => {
    zoom.arret(); const bas = innerWidth < 900 ? 150 : 100;
    const b = L.latLngBounds(noms.filter(n => evts[n] && D.communes[n].lat > 44.6 && D.communes[n].lat < 45.5).map(n => [D.communes[n].lat, D.communes[n].lng])); if (!b.isValid()) return;
    z0 = Math.min(13, map.getBoundsZoom(b, false, L.point(100, 126 + bas)));
    map[lent ? 'flyToBounds' : 'fitBounds'](b, {paddingTopLeft: [50, 126], paddingBottomRight: [50, bas], maxZoom: 13, animate: !!lent, duration: .7});
  };
  const calcule = () => { evts = {}; for (const f of EVTS) if (f.com && f.qui.some(dansBranche) && (!filtreK.periode || f.an && dansPeriode(f.an, filtreK.periode))) (evts[f.com] = evts[f.com] || []).push(f); };
  const ouvrir = n => { const h = '#/carte/' + encodeURIComponent(n); location.hash === h ? afficher() : location.hash = h; };

  /* Largeur des noms, mesurée une seule fois */
  const regle = document.createElement('canvas').getContext('2d'), largeurs = {};
  const largeur = (t, police) => largeurs[police + t] = largeurs[police + t] || (regle.font = police, regle.measureText(t).width + 12);
  /* On cache le nom d'un lieu quand il toucherait un voisin plus important. Tout est calculé, rien n'est mesuré dans la page : c'est ce qui garde le zoom fluide. */
  function placerNoms() {
    const pres = map.getZoom() >= PRES, taille = map.getSize(), pris = [], vus = [];
    for (const p of points) {
      if (p.hameau && !pres) continue;
      const c = map.latLngToContainerPoint(p.ll); if (c.x < -200 || c.y < -60 || c.x > taille.x + 200 || c.y > taille.y + 60) continue;
      const r = p.t / 2 + 3; vus.push([p, c]); pris.push([c.x - r, c.y - r, c.x + r, c.y + r, p]);
    }
    vus.sort((a, b) => (b[0].nom === choisi) - (a[0].nom === choisi) || !!a[0].hameau - !!b[0].hameau || b[0].n - a[0].n);
    for (const [p, c] of vus) {
      const l = p.l, h = 19, r = p.t / 2 + 4; let ou = 'muet';
      for (const [k, x, y] of [['', c.x - l / 2, c.y + r], ['dessus', c.x - l / 2, c.y - r - h], ['cote', c.x + r, c.y - h / 2], ['gauche', c.x - r - l, c.y - h / 2]]) {
        if (pris.some(q => q[4] !== p && x < q[2] && x + l > q[0] && y < q[3] && y + h > q[1])) continue;
        pris.push([x - 2, y - 1, x + l + 2, y + h + 1, null]); ou = k; break;
      }
      if (p.ou !== ou) { if (p.ou) p.e.classList.remove(p.ou); if (ou) p.e.classList.add(ou); p.ou = ou; }
    }
  }
  let dernier = 0; const placerBientot = () => { const t = performance.now(); if (t - dernier > 140) { dernier = t; placerNoms(); } };

  function dessine() {
    calcule(); contours.clearLayers(); communes.clearLayers(); hameaux.clearLayers(); points = [];
    const police = getComputedStyle(map.getContainer()).fontFamily;
    for (const n of noms) {
      const c = D.communes[n], l = evts[n]; if (!l) continue;
      const oui = choisi === n, normal = oui ? {color: '#8a5a2b', weight: 2.5, opacity: .9, fillColor: '#c99a5b', fillOpacity: .14} : {color: '#2f4a42', weight: 1, opacity: .4, fillColor: '#fff', fillOpacity: .06};
      const g = L.polygon(c.contour, normal).on('click', () => ouvrir(n)).on('mouseover', () => g.setStyle({fillOpacity: .3})).on('mouseout', () => g.setStyle(normal)).addTo(contours);
      const t = l.length === 1 ? 13 : Math.round(25 + Math.min(15, Math.sqrt(l.length) * 1.1)), m = L.marker([c.lat, c.lng], {title: `${n} : ${pluriel(l.length, 'événement')}`, alt: n, zIndexOffset: oui ? 3000 : 500 + l.length, icon: L.divIcon({className: 'point' + (oui ? ' choisi' : ''), iconSize: [t, t], html: `${l.length > 1 ? `<b>${l.length}</b>` : ''}<i>${esc(n)}</i>`})}).on('click', () => ouvrir(n)).addTo(communes);
      points.push({nom: n, ll: L.latLng(c.lat, c.lng), n: l.length, t, l: largeur(n, '500 12.5px ' + police), e: m.getElement(), ou: ''});
    }
    map.addLayer(hameaux);
    for (const [cle, v] of Object.entries(D.lieuxdits)) {
      const d = cle.split('|')[0], k = (evts[v.com] || []).filter(f => f.dit === d).length; if (!k) continue;
      const m = L.marker([v.lat, v.lng], {title: `${d} (${v.com}) : ${pluriel(k, 'événement')}${v.approx ? ', position probable' : ''}`, alt: d, icon: L.divIcon({className: 'hameau' + (v.approx ? ' probable' : ''), iconSize: [11, 11], html: `<i>${esc(d)}</i>`})}).on('click', () => { vise = d; ouvrir(v.com); }).addTo(hameaux);
      points.push({nom: d, hameau: v, ll: L.latLng(v.lat, v.lng), n: k, t: 11, l: largeur(d, 'italic 400 14px ' + police), e: m.getElement(), ou: ''});
    }
    seuil(); placerNoms(); traits();
  }
  /* Une seule branche choisie : son périmètre. Toutes : ceux des quatre grands-parents, avec une légende. */
  function traits() {
    const ids = filtreK.branche ? [filtreK.branche] : GRANDS_PARENTS;
    const g = ids.map(id => ({id, couleur: TRAITS[id], noms: noms.filter(n => (evts[n] || []).some(f => f.qui.some(i => deBranche(i, id))))})).filter(x => x.noms.length);
    perimetres.montre(g);
    let l = vue.querySelector('.legende'); if (!l) { vue.firstElementChild.insertAdjacentHTML('beforeend', '<div class="legende" role="group" aria-label="Périmètre des branches"></div>'); l = vue.querySelector('.legende'); l.onclick = ev => { const b = ev.target.closest('[data-id]'); if (b) choisirBranche(filtreK.branche ? '' : b.dataset.id); }; }
    l.innerHTML = g.map(x => `<button type="button" data-id="${x.id}" title="${filtreK.branche ? 'Revenir à toutes les branches' : 'N’afficher que cette branche'}"><span style="background:${x.couleur}"></span>${BRANCHES.find(b => b[0] === x.id)[1]}${filtreK.branche ? ic('croix') : ''}</button>`).join('');
  }
  const choisirBranche = v => { filtreK.branche = v; outils(); dessine(); cadre(true); pct(); };
  const seuil = () => { map.getContainer().classList.toggle('pres', map.getZoom() >= PRES); };
  function outils() {
    barres({droite: bouton('b-fonds', 'couches', FONDS[filtreK.fond].n, true) + bouton('b-branche', 'arbre', filtreK.branche ? 'Branche ' + BRANCHES.find(b => b[0] === filtreK.branche)[1] : 'Toutes les branches', true) + bouton('b-annees', 'dates', nomPeriode(filtreK.periode), true), zoom: s => s ? zoom.vers(s * .8) : cadre(true)});
    const b = document.getElementById('b-annees'), g = document.getElementById('b-fonds'), a = document.getElementById('b-branche');
    a.classList.toggle('actif', !!filtreK.branche); b.classList.toggle('actif', !!filtreK.periode);
    a.onclick = () => menuSur(a, optionsMenu(BRANCHES, filtreK.branche), choisirBranche);
    b.onclick = () => menuSur(b, optionsMenu(PERIODES, filtreK.periode), v => { filtreK.periode = v; outils(); dessine(); pct(); });
    g.onclick = () => {
      menuSur(g, optionsMenu(Object.entries(FONDS).map(([k, f]) => [k, f.n, f.d]), filtreK.fond) + `<label class="intensite">Intensité du fond<output>${filtreK.force} %</output><input type="range" min="0" max="100" step="5" value="${filtreK.force}"></label>`, v => { if (v === filtreK.fond) return; filtreK.fond = v; metFond(); outils(); pct(); });
      const c = surg.querySelector('.intensite input'); if (c) c.oninput = () => { filtreK.force = +c.value; c.previousElementSibling.textContent = c.value + ' %'; fond.setOpacity(filtreK.force / 100); };
    };
  }
  const pct = () => pourcent(Math.pow(2, map.getZoom() - z0) * 100);
  function fiche(n) {
    const l = evts[n] || [], gens = new Map(); l.forEach(f => f.qui.filter(dansBranche).forEach(i => { const k = principal(i); if (!gens.has(k)) gens.set(k, []); gens.get(k).push(f); }));
    const docs = Object.values(DOCS).filter(d => (d.com || d.commune) === n && (!filtreK.branche || (d.pers || []).some(i => P[i] && dansBranche(i)))).sort((a, b) => a.cle - b.cle), ans = l.map(f => f.an).filter(Boolean);
    const lignes = [...gens].sort((a, b) => P[a[0]].sosa[0] - P[b[0]].sosa[0]).map(([i, fs]) => {
      const p = P[i], li = fs.map(f => { const autre = f.avec && f.qui.find(x => principal(x) !== i); return `<li>${esc([f.d ? maj(f.d) : 'Date inconnue', TITRE_FAIT[f.t] + (autre ? ' avec ' + nomComplet(P[autre]) : '')].join(' · '))}<small>${esc(f.lieu || n)}${f.f === 3 ? ' · à confirmer' : ''}</small></li>`; }).join('');
      return `<div class="l-pers" data-m="${esc(simple(nomComplet(p) + ' ' + fs.map(f => f.t + ' ' + (f.d || '') + ' ' + (f.lieu || '')).join(' ')))}">${lignePers(p, relation(p))}<ul>${li}</ul></div>`;
    }).join('');
    const approx = l.some(f => f.dit && (!situe(f) || situe(f).approx));
    return {
      titre: n,
      html: `${pHaut('', `<button type="button" class="p-menu">Autres lieux ${ic('bas', 'chevron')}</button>`)}<div class="lieu"><h1>${esc(n)}</h1><p>${esc(D.communes[n].dep)}${ans.length ? ` · ${Math.min(...ans)} – ${Math.max(...ans)}` : ''}</p>
        <p class="note" style="margin-top:4px">${[pluriel(gens.size, 'personne'), pluriel(l.length, 'événement'), docs.length ? pluriel(docs.length, 'image') : '', approx ? 'certains hameaux placés sur la commune' : ''].filter(Boolean).join(' · ')}</p>
        ${docs.length ? `<div class="bande">${docs.map(d => `<a href="#/document/${d.id}">${imgVignette(d.id)}</a>`).join('')}</div>` : ''}
        <div class="p-titre"><h2>Personnes et événements</h2></div><div class="p-champ">${ic('loupe')}<input type="search" placeholder="Filtrer par nom, année ou événement" aria-label="Filtrer"></div>${lignes || '<p class="note">Rien ici avec les filtres choisis.</p>'}</div>`,
      pret(el) {
        el.querySelector('.p-champ input').oninput = ev => { const m = simple(ev.target.value).split(' ').filter(Boolean); el.querySelectorAll('.l-pers').forEach(x => { x.hidden = !m.every(w => x.dataset.m.includes(w)); }); };
        if (vise) { const c = el.querySelector('.p-champ input'); c.value = vise; c.oninput({target: c}); vise = ''; }
        const b = el.querySelector('.p-menu'); b.onclick = () => menuSur(b, optionsMenu(Object.keys(evts).sort((x, y) => evts[y].length - evts[x].length).map(x => [x, x, evts[x].length]), n), ouvrir);
      }
    };
  }
  calcule(); cadre(); metFond(); outils(); dessine(); pct();
  map.on('zoom', () => { pct(); seuil(); placerBientot(); }).on('moveend', placerNoms);
  return {
    titre: 'Les lieux',
    maj(n) {
      n = D.communes[n] ? n : ''; if (choisi !== n) { choisi = n; dessine(); }
      if (!n) return;
      zoom.arret();
      const h = vise && D.lieuxdits[vise + '|' + n], c = h || D.communes[n], zz = h ? Math.max(map.getZoom(), PRES + .5) : Math.max(map.getZoom(), z0 + .9), pt = map.project([c.lat, c.lng], zz); if (innerWidth > 900) pt.x += 250;
      map.flyTo(map.unproject(pt, zz), zz, {animate: !document.hidden, duration: .7}); ouvrirPanneau(fiche(n), '#/carte');
    },
    quitter() { zoom.arret(); map.remove(); }
  };
};
