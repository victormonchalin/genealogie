/* La frise : les actes racontés un par un, ou tous les événements de la famille. */
const EVTS = [];
{ const vus = new Set();
  for (const p of Object.values(P)) if (estPrincipal(p.id)) for (const f of p.faits) {
    const q = f.avec ? [p.id, f.avec].map(principal).sort().join() : p.id, k = q + f.t + (f.fam && !f.d ? f.fam : f.d || '');
    if (vus.has(k)) continue; vus.add(k);
    EVTS.push({...f, qui: f.avec ? (p.sexe === 'F' ? [f.avec, p.id] : [p.id, f.avec]) : [p.id], cote: p.cote});
  }
  EVTS.sort((a, b) => (a.cle || 0) - (b.cle || 0)); }
/* Quelques grands repères, peu nombreux et sûrs */
const REPERES = [[1598, 'Henri IV signe l’édit de Nantes'], [1610, 'Louis XIII devient roi'], [1643, 'Louis XIV devient roi'], [1709, 'Le grand hiver touche toute la France'], [1715, 'Mort de Louis XIV'], [1789, 'Début de la Révolution française'], [1792, 'L’état civil est confié aux communes, qui tiennent désormais les registres'], [1804, 'Napoléon Ier devient empereur'], [1848, 'Début de la Deuxième République'], [1870, 'Guerre franco-allemande et début de la Troisième République'], [1882, 'L’école devient obligatoire'], [1914, 'Début de la Première Guerre mondiale'], [1918, 'Armistice du 11 novembre'], [1939, 'Début de la Seconde Guerre mondiale'], [1945, 'Fin de la Seconde Guerre mondiale']];
const phraseEvt = f => `${TITRE_FAIT[f.t]} ${f.avec ? 'de ' + f.qui.map(i => lienP(i)).join(' et ') : (/^[aeiouhéèâô]/i.test(P[f.qui[0]].prenom) ? 'd’' : 'de ') + lienP(f.qui[0])}`;
const etatFrise = {mode: 'recits', zoom: 100, periode: '', cote: '', tous: false};
VUES.chronologie = function () {
  const E = etatFrise, poser = () => { const f = vue.querySelector('.frise'); if (f) f.style.zoom = E.zoom / 100; pourcent(E.zoom); };
  function recits() {
    const vus = new Set(), l = Object.values(DOCS).filter(d => dansPeriode(d.an, E.periode) && (!E.cote || d.branche.some(b => E.cote.includes(b)))).sort((a, b) => a.cle - b.cle || a.id.localeCompare(b.id))
      .filter(d => { const t = texteDe(d.id), c = TR.pieces[d.id]; if (!t || !t.bref || vus.has(c)) return false; vus.add(c); return true; });
    let an = 0;
    return l.map(d => {
      const qui = d.pers.map(i => P[i] || FR[i]), n = qui.slice(0, 3), a = d.an === an ? '' : d.an; an = d.an;
      return `<article class="recit-l"><p class="an">${a}</p><span class="pt" aria-hidden="true"></span><a class="im" href="#/document/${d.id}" tabindex="-1">${imgVignette(d.id)}</a>
        <div class="tx"><h2><a href="#/document/${d.id}">${esc(titreDoc(d))}</a></h2>${blocTexte(texteDe(d.id).bref)}
        <p class="qui"><span class="avs">${n.map(avatar).join('')}</span><span>${n.map(p => `<a href="#/personne/${p.de || p.id}">${esc(nomComplet(p))}</a>`).join(', ')}${qui.length > 3 ? ` et ${qui.length - 3} autre${qui.length > 4 ? 's' : ''}` : ''}</span></p></div></article>`;
    }).join('');
  }
  function evenements() {
    const l = EVTS.filter(f => f.an && (E.tous || f.f < 3) && dansPeriode(f.an, E.periode) && (!E.cote || E.cote.includes(f.cote)));
    const an = new Map(), mettre = (a, k, v) => { if (!an.has(a)) an.set(a, {r: [], e: []}); an.get(a)[k].push(v); };
    REPERES.filter(r => dansPeriode(r[0], E.periode) && l.length && r[0] >= l[0].an - 12).forEach(r => mettre(r[0], 'r', r[1])); l.forEach(f => mettre(f.an, 'e', f));
    return [...an.keys()].sort((a, b) => a - b).map(a => { const x = an.get(a); return `<div class="annee"><p class="an">${a}</p><span class="pt" aria-hidden="true"></span><div>${x.r.map(r => `<p class="repere">${esc(r)}</p>`).join('')}${x.e.map(f => `<div class="evt">${phraseEvt(f)}<small><span>${esc([maj(f.d), f.lieu].filter(Boolean).join(' · '))}</span>${fiab(f.f)}${sansSuites(f.docs).map((q, k, t) => lienDoc(q, t.length > 1 ? 'acte ' + (k + 1) : 'voir l’acte')).join('')}</small></div>`).join('')}</div></div>`; }).join('');
  }
  function remplir() {
    const n = [E.periode, E.cote, E.mode === 'tous' && E.tous].filter(Boolean).length;
    barres({centre: bascule([['recits', 'Récits'], ['tous', 'Tous les événements']], E.mode), droite: bouton('b-dates', 'dates', E.periode ? nomPeriode(E.periode) : n ? 'Filtré' : 'Toutes les années', true), zoom: s => { E.zoom = s ? Math.max(70, Math.min(160, E.zoom + s * 15)) : 100; poser(); }});
    vue.innerHTML = `<div class="frise">${(E.mode === 'recits' ? recits() : evenements()) || '<p class="rien">Rien ne correspond à ces choix.</p>'}</div>`; vue.scrollTop = 0; poser();
    const b = document.getElementById('b-dates');
    b.onclick = () => { menuSur(b, `<div class="reglages">${choix('c-periode', 'Époque', PERIODES, E.periode)}${choix('c-cote', 'Famille', COTES, E.cote)}${E.mode === 'tous' ? `<label class="coche"><input type="checkbox" id="c-tous"${E.tous ? ' checked' : ''}> Aussi les dates à confirmer</label>` : ''}</div>`, () => {}); surg.onchange = ev => { const k = ev.target.id.slice(2); E[k] = k === 'tous' ? ev.target.checked : ev.target.value; fermerMenu(); remplir(); }; };
  }
  zCentre.onclick = ev => { const b = ev.target.closest('[data-b]'); if (b && b.dataset.b !== E.mode) { E.mode = b.dataset.b; remplir(); } };
  remplir();
  return {titre: 'La frise', maj() {}, quitter() { surg.onchange = null; zCentre.onclick = null; }};
};
