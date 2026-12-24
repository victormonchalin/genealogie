/* Outils communs à toutes les vues du site. */
const D = window.DONNEES, P = D.personnes, DOCS = D.documents;
const FR = {}; Object.values(D.fratries || {}).forEach(l => l.forEach(s => { FR[s.id] = s; }));
const VUES = {};                       // une fonction par rubrique, remplie par les autres fichiers
const PANNEAUX = {};                   // une fonction par fiche affichée dans le panneau de droite
const vue = document.getElementById('vue');

const MOI = 'I3', SITE = 'Les ancêtres de Victor';   // la personne au centre de l'arbre
const FAMILLE = {M: 'Monchalin', A: 'Aulagne', J: 'Janisset', C: 'Chatard'};   // ses quatre grands-parents

const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
/* Espaces insécables devant : ; ? ! et dans les guillemets */
const typo = t => t.replace(/« /g, '«\u00a0').replace(/ ([»:;?!])/g, '\u00a0$1');
const e = p => p.sexe === 'F' ? 'e' : '';
/* « MONCHALIN » s'affiche « Monchalin » */
const casse = n => n.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const nomComplet = p => (p.prenom === '?' ? 'Prénom inconnu' : p.prenom) + ' ' + (p.nom === '?' ? '(nom inconnu)' : casse(p.nom));
const lienP = (id, texte) => FR[id] ? `<a class="nom ${FR[id].cote}" href="#/personne/${FR[id].de}">${esc(texte || nomComplet(FR[id]))}</a>` : `<a class="nom ${P[id].cote}" href="#/personne/${id}">${esc(texte || nomComplet(P[id]))}</a>`;
const maj = t => t.charAt(0).toUpperCase() + t.slice(1);
const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
const nombre = n => n.toLocaleString('fr-FR');
const simple = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9 ]+/g, ' ').trim();

/* Une même personne peut occuper deux places (mariages entre cousins) : on ne la liste qu'une fois. */
const principal = id => [id, ...(P[id].aussi || [])].sort((a, b) => P[a].sosa[0] - P[b].sosa[0] || a.localeCompare(b))[0];
const estPrincipal = id => principal(id) === id;

/* Fiabilité */
const FIAB = {1: ['prouve', 'Prouvé par un acte'], 2: ['mention', 'Mentionné dans un acte'], 3: ['aconfirmer', 'À confirmer']};
const rond = f => `<svg class="rond ${FIAB[f][0]}" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.6"/>${f === 2 ? '<path d="M7 1.4a5.6 5.6 0 0 0 0 11.2z"/>' : ''}</svg>`;
const fiab = f => `<span class="fiab">${rond(f)}${FIAB[f][1]}</span>`;

/* Dates : « le 3 mai 1812 », « en 1812 », « vers 1812 » */
const phraseDate = d => /^\d{4}$/.test(d) || /^[a-zéû]+ \d{4}$/.test(d) && !/^(vers|avant|après) /.test(d) ? 'en ' + d : /^\d/.test(d) ? 'le ' + d : d;
const fait = (p, t) => p.faits.find(f => f.t === t);
function vie(p) {                      // « 1875 – avant 1914 »
  if (p.vivant) return '';
  const a = fait(p, 'naissance') || fait(p, 'baptême'), b = fait(p, 'décès') || fait(p, 'sépulture');
  const c = f => !f || !f.d || !f.an ? '' : f.exact ? String(f.an) : /^entre/.test(f.d) ? 'vers ' + f.an : f.d.match(/^\S+/)[0] + ' ' + f.an;
  const x = c(a), y = c(b);
  if (x && y) return x + '\u00a0–\u00a0' + y;
  if (x) return (a.t === 'baptême' ? 'baptisé' : 'né') + e(p) + (a.exact ? ' en ' : ' ') + x;
  if (y) return 'mort' + e(p) + (b.exact ? ' en ' : ' ') + y;
  const m = fait(p, 'mariage');
  return m && m.an ? 'marié' + e(p) + (m.exact ? ' en ' : ' ') + c(m) : '';
}
const vieOuVide = p => vie(p) || (p.vivant ? '' : 'dates inconnues');

/* Lien avec Victor */
function relation(p) {
  const f = p.sexe === 'F', g = p.gen;
  if (g === 1) return 'Au centre de l’arbre';
  const cote = 'côté ' + FAMILLE[p.cote];
  if (g === 2) return (f ? 'Mère' : 'Père') + ' de Victor';
  if (g <= 5) return maj('arrière-'.repeat(g - 3) + (f ? 'grand-mère' : 'grand-père')) + ' de Victor, ' + cote;
  return `${f ? 'Aïeule' : 'Aïeul'} de Victor, ${g}e génération, ${cote}`;
}
/* Chemin de Victor jusqu'à une personne */
function chemin(id) {
  const c = [id];
  while (id !== MOI) {
    const s = P[id].sosa[0] >> 1;
    id = P[id].enfants.find(x => P[x].sosa.includes(s)) || P[id].enfants[0];
    c.unshift(id);
  }
  return c;
}
/* Documents */
/* De qui parle l'acte ? La personne dont un fait porte ce type et cette date, sinon la première citée. */
const TYPES = {naissance: ['naissance'], baptême: ['baptême', 'naissance'], décès: ['décès'], sépulture: ['sépulture', 'décès'], mariage: ['mariage']};
function sujets(d) {
  if (d.suj) return d.suj;
  const n = d.type === 'mariage' ? 2 : 1, l = d.pers.slice(0, n), t = TYPES[d.type] || [];
  if (l.some(i => FR[i])) return l;
  const c = d.pers.filter(i => P[i] && P[i].faits.some(f => t.includes(f.t) && f.d === d.date && (f.docs || []).includes(d.id) && (n === 1 || d.pers.includes(f.avec))));
  return c.length >= n ? c.slice(0, n) : l;
}
const titreDoc = d => {
  if (d.titre) return d.titre;           // acte d'un autre enfant, titre écrit à la main
  const n = sujets(d).map(i => nomComplet(P[i] || FR[i]));
  return maj(d.type) + (/^[aeiouhéâ]/i.test(n[0]) ? ' d’' : ' de ') + n.join(' et ');
};
const imgVignette = id => { const d = DOCS[id]; return `<img loading="lazy" src="images/vignettes/${id}.jpg" alt="${esc(titreDoc(d) + ', ' + d.date)}" width="520" height="${Math.round(520 * d.h / d.l)}">`; };
const lienDoc = (id, t) => `<a class="acte" href="#/document/${id}">${esc(t || 'voir l’acte')}</a>`;
/* Une pièce de plusieurs pages ne compte qu'une fois */
function sansSuites(ids) {
  const vus = [], out = [];
  for (const i of ids || []) { if (vus.includes(i)) continue; vus.push(i, ...(DOCS[i].suite || [])); out.push(i); }
  return out;
}

/* Icônes */
const TRACES = {
  plus: '<path d="M12 5.5v13M5.5 12h13"/>', moins: '<path d="M5.5 12h13"/>', cadre: '<path d="M4.5 9V5.5a1 1 0 0 1 1-1H9M15 4.5h3.5a1 1 0 0 1 1 1V9M19.5 15v3.5a1 1 0 0 1-1 1H15M9 19.5H5.5a1 1 0 0 1-1-1V15"/>',
  croix: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>', droite: '<path d="m9.5 6 6 6-6 6"/>', gauche: '<path d="m14.5 6-6 6 6 6"/>', bas: '<path d="m7 10 5 5 5-5"/>',
  couches: '<path d="m12 4 8.5 4.2L12 12.4 3.5 8.2zM3.5 12.2l8.5 4.2 8.5-4.2M3.5 16.2l8.5 4.2 8.5-4.2"/>', eventail: '<path d="M3 15.5a9 9 0 0 1 18 0l-5.4 1.2a3.7 3.7 0 0 0-7.2 0zM8.4 16.7 5 9.6M15.6 16.7 19 9.6M12 14V6.5"/>', liste: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.1M4.5 12h.1M4.5 17.5h.1"/>',
  arbre: '<circle cx="6.5" cy="6" r="2.4"/><circle cx="17.5" cy="6" r="2.4"/><circle cx="12" cy="18" r="2.4"/><path d="M6.5 8.4c0 4 5.5 2.6 5.5 7.2M17.5 8.4c0 4-5.5 2.6-5.5 7.2"/>', chemin: '<circle cx="5.5" cy="6" r="2"/><path d="M7.5 6H16a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8.5"/><circle cx="18.5" cy="18" r="2"/>',
  feuille: '<path d="M14 3.5H7a1.5 1.5 0 0 0-1.5 1.5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8zM14 3.5V8h4.5M9 12.5h6M9 16h6"/>', filtre: '<path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9"/><circle cx="15" cy="7.5" r="2"/><circle cx="9" cy="16.5" r="2"/>', dates: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  sortie: '<path d="M7.5 16.5 16.5 7.5M9 7.5h7.5V15"/>', info: '<path d="M12 11v5.5M12 7.6v.1"/><circle cx="12" cy="12" r="8.5"/>', soleil: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  viseur: '<circle cx="12" cy="12" r="5.5"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/>', pages: '<rect x="4" y="5" width="7" height="14" rx="1.2"/><rect x="13.5" y="5" width="7" height="14" rx="1.2"/>', imprimer: '<path d="M12 4v10.5M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>', loupe: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', cible: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/>'
};
const ic = (n, c = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${c ? ` class="${c}"` : ''}>${TRACES[n]}</svg>`;

/* Pastille d'initiales ; la couleur est celle du grand-parent de Victor dont on descend */
const quartier = p => { const b = p.sosa ? p.sosa[0].toString(2).slice(1, 3) : {M: '00', A: '01', J: '10', C: '11'}[p.cote]; return b.length < 2 ? (b === '1' ? 2 : 0) : parseInt(b, 2); };
const initiales = p => (p.prenom === '?' ? '·' : p.prenom[0]) + (p.nom === '?' ? '' : p.nom[0]);
const avatar = p => `<span class="av q${quartier(p)}" aria-hidden="true">${esc(initiales(p))}</span>`;
const lignePers = (p, sous) => `<a class="pers" href="#/personne/${p.de || p.id}">${avatar(p)}<span><b>${esc(nomComplet(p))}</b><small>${esc(sous)}</small></span>${ic('droite', 'fleche')}</a>`;

/* Déplacer et zoomer (souris, doigts, boutons). `appliquer(x, y, k)` place le contenu. */
function zoomeur(zone, appliquer, {min = .5, max = 12} = {}) {
  let x = 0, y = 0, k = 1, depart = null, bouge = false; const doigts = new Map();
  const poser = () => appliquer(x, y, k);
  const autour = (cx, cy, f) => { const n = Math.min(max, Math.max(min, k * f)); x = cx - (cx - x) * n / k; y = cy - (cy - y) * n / k; k = n; poser(); };
  const pos = ev => { const r = zone.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  zone.addEventListener('wheel', ev => { ev.preventDefault(); const [a, b] = pos(ev); autour(a, b, Math.exp(-ev.deltaY * (ev.ctrlKey ? .01 : ev.deltaMode ? .05 : .0022))); }, {passive: false});
  zone.addEventListener('pointerdown', ev => { if (ev.button) return; doigts.set(ev.pointerId, pos(ev)); if (doigts.size === 1) { depart = pos(ev); bouge = false; } });
  zone.addEventListener('pointermove', ev => {
    if (!doigts.has(ev.pointerId)) return;
    const avant = [...doigts.values()], p = pos(ev), old = doigts.get(ev.pointerId);
    if (!bouge && depart && doigts.size === 1 && Math.hypot(p[0] - depart[0], p[1] - depart[1]) < 7) return;
    if (!bouge) { bouge = true; try { zone.setPointerCapture(ev.pointerId); } catch (_) {} zone.classList.add('tire'); }
    doigts.set(ev.pointerId, p);
    if (doigts.size === 1) { x += p[0] - old[0]; y += p[1] - old[1]; poser(); }
    else if (doigts.size === 2) {
      const ap = [...doigts.values()], d = v => Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]), m = v => [(v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2];
      const [a, b] = m(avant), [c, f] = m(ap); x += c - a; y += f - b; autour(c, f, d(ap) / (d(avant) || 1));
    }
  });
  const fin = ev => { doigts.delete(ev.pointerId); if (!doigts.size) { zone.classList.remove('tire'); setTimeout(() => { bouge = false; }, 0); } };
  zone.addEventListener('pointerup', fin); zone.addEventListener('pointercancel', fin);
  zone.addEventListener('click', ev => { if (bouge) { ev.preventDefault(); ev.stopPropagation(); } }, true);
  zone.addEventListener('dragstart', ev => ev.preventDefault());
  let anime = 0;
  const arreter = () => cancelAnimationFrame(anime);
  zone.addEventListener('wheel', arreter, {passive: true}); zone.addEventListener('pointerdown', arreter);
  return {
    fixer(a, b, c) { arreter(); x = a; y = b; k = c; poser(); }, lire: () => ({x, y, k}),
    /* glisse doucement jusqu'à une position */
    aller(a, b, c, ms = 650) {
      arreter(); if (document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches) { x = a; y = b; k = c; poser(); return; }
      const r = zone.getBoundingClientRect(), mx = r.width / 2, my = r.height / 2, k0 = k, t0 = performance.now();
      const ax = (mx - x) / k, ay = (my - y) / k, bx = (mx - a) / c, by = (my - b) / c, L = Math.log(c / k0);
      const pas = t => { const u = Math.min(1, (t - t0) / ms), v = u < .5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2; k = k0 * Math.exp(L * v);
        const w = Math.abs(L) < .02 ? v : (1 - Math.exp(-L * v)) / (1 - Math.exp(-L)); x = mx - (ax + (bx - ax) * w) * k; y = my - (ay + (by - ay) * w) * k; poser(); if (u < 1) anime = requestAnimationFrame(pas); else { x = a; y = b; k = c; poser(); } };
      anime = requestAnimationFrame(pas);
    },
    zoom(f) { const r = zone.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, n = Math.min(max, Math.max(min, k * f)); this.aller(cx - (cx - x) * n / k, cy - (cy - y) * n / k, n, 260); },
    limites(a, b) { min = a; max = b; }
  };
}
/* ---- Barres flottantes ---- */
const zoomHTML = `<div class="zoom ZC"><button type="button" data-z="-1" aria-label="Réduire">${ic('moins')}</button><span>100 %</span><button type="button" data-z="1" aria-label="Agrandir">${ic('plus')}</button></div>`;
const zCentre = document.getElementById('centre'), zOutils = document.getElementById('outils');
let zoomVue = null;
/* Chaque rubrique dit ce qu'elle veut : bascule au centre, boutons à droite, zoom (fonction recevant −1, 0 ou 1) */
function barres({centre = '', droite = '', zoom = null}) {
  zCentre.innerHTML = centre; zOutils.innerHTML = droite + (zoom ? zoomHTML.replace('ZC', 'pilule') + `<button type="button" class="rondb" data-z="0" aria-label="Tout voir" title="Tout voir">${ic('cadre')}</button>` : '');
  document.body.classList.toggle('avec-centre', !!centre); zoomVue = zoom;
}
zOutils.addEventListener('click', ev => { const b = ev.target.closest('[data-z]'); if (b && zoomVue) zoomVue(+b.dataset.z); });
const pourcent = v => { const s = zOutils.querySelector('.zoom span'); if (s) s.textContent = nombre(Math.round(v)) + ' %'; };
const bascule = (l, actif) => `<div class="pilule bascule">${l.map(([v, t]) => `<button type="button" data-b="${v}" aria-pressed="${v === actif}">${t}</button>`).join('')}</div>`;
const bouton = (id, icone, texte, court) => `<button type="button" class="pilule" id="${id}" aria-haspopup="true" aria-expanded="false" aria-label="${esc(texte)}">${ic(icone)}<span${court ? ' class="txt-long"' : ''}>${esc(texte)}</span>${ic('bas', 'chevron')}</button>`;

/* ---- Menus déroulants ---- */
const surg = document.getElementById('surgissant'); let surgDe = null;
function fermerMenu() { if (surgDe) surgDe.setAttribute('aria-expanded', 'false'); surg.hidden = true; surg.innerHTML = ''; surgDe = null; }
function menuSur(btn, html, clic) {
  if (surgDe === btn) return fermerMenu();
  fermerMenu(); surgDe = btn; btn.setAttribute('aria-expanded', 'true'); surg.innerHTML = html; surg.hidden = false; surg.onclick = ev => { const o = ev.target.closest('[data-v]'); if (o) { fermerMenu(); clic(o.dataset.v); } else if (ev.target.closest('a')) fermerMenu(); };
  const r = btn.getBoundingClientRect(), w = surg.offsetWidth, h = surg.offsetHeight;
  surg.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 > innerWidth / 2 ? r.right - w : r.left)) + 'px';
  surg.style.top = (r.top > innerHeight / 2 ? Math.max(12, r.top - h - 9) : r.bottom + 9) + 'px';
}
const optionsMenu = (l, val) => l.map(([v, t, s]) => `<button type="button" class="opt" role="menuitemradio" aria-checked="${String(v) === String(val)}" data-v="${esc(v)}">${esc(t)}${s != null ? `<small>${esc(s)}</small>` : ''}</button>`).join('');
document.addEventListener('pointerdown', ev => { if (surgDe && !surg.contains(ev.target) && !surgDe.contains(ev.target)) fermerMenu(); }, true);
/* Listes de choix des filtres */
const choix = (id, titre, options, val) => `<label for="${id}">${titre}<select id="${id}">${options.map(([v, t]) => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const PERIODES = [['', 'Toutes les années'], ['1500-1699', 'Avant 1700'], ['1700-1792', '1700 à 1792'], ['1793-1849', '1793 à 1849'], ['1850-1899', '1850 à 1899'], ['1900-2100', 'Depuis 1900']];
const dansPeriode = (an, p) => { if (!p) return true; const [a, b] = p.split('-').map(Number); return an >= a && an <= b; };
const nomPeriode = v => PERIODES.find(p => p[0] === v)[1];
const COTES = [['', 'Toutes les familles'], ['MA', 'Côté paternel'], ['JC', 'Côté maternel'], ...Object.entries(FAMILLE).map(([k, n]) => [k, 'Côté ' + n])];
/* Position d'un hameau (deux communes peuvent avoir un hameau du même nom) */
const situe = f => D.lieuxdits[f.dit + '|' + f.com];
