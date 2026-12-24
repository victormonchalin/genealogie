/* Le chef d'orchestre : l'adresse (#/arbre, #/personne/I48…) dit quelle rubrique, quel panneau et quel acte montrer. */
let rubrique = '', active = null, adresseVue = '#/arbre', adressePan = '', retourPan = '';

function monter(nom) {
  if (rubrique === nom) return;
  if (active) active.quitter();
  fermerMenu(); vue.innerHTML = ''; rubrique = nom; document.body.dataset.page = nom; zCentre.onclick = null; barres({});
  active = VUES[nom]();
  document.querySelectorAll('#menu a').forEach(a => a.dataset.r === nom ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
function ouvrirPanneau(f, retour) {
  retourPan = retour || ''; const deja = document.body.classList.contains('avec-panneau');
  pan.innerHTML = `<div class="p-defile">${f.html}</div>`; pan.setAttribute('aria-label', f.titre); f.pret && f.pret(pan);
  const d = pan.firstElementChild; d.addEventListener('scroll', () => d.classList.toggle('compact', d.scrollTop > 96), {passive: true});
  document.body.classList.add('avec-panneau'); document.body.classList.toggle('avec-voile', !retour); document.title = f.titre + ' – ' + SITE;
  if (!deja || !pan.contains(document.activeElement)) pan.focus({preventScroll: true});
}
function fermerPanneau() { document.body.classList.remove('avec-panneau', 'avec-voile'); adressePan = ''; retourPan = ''; }
/* Fermer ce qui est par-dessus : l'acte d'abord, puis le panneau */
function fermerOverlay() {
  if (!visio.hidden) location.hash = adressePan || adresseVue;
  else if (document.body.classList.contains('avec-panneau')) location.hash = retourPan || adresseVue;
}
function afficher() {
  let [, page = '', arg = ''] = location.hash.split('/'); try { arg = decodeURIComponent(arg); } catch (_) {}
  const h = location.hash; fermerMenu();
  if (page === 'document' && DOCS[arg]) {
    if (!rubrique) { monter('documents'); adresseVue = '#/documents'; }
    return ouvrirVisio(arg);
  }
  const sortie = !visio.hidden; fermerVisio();
  if (PANNEAUX[page]) {
    if (!rubrique) { monter('arbre'); adresseVue = '#/arbre'; active.maj(''); }
    if (sortie && adressePan === h) return pan.focus({preventScroll: true});    // on retrouve la fiche comme on l'avait laissée
    const f = PANNEAUX[page](arg); if (f) { adressePan = h; ouvrirPanneau(f); if (rubrique === 'arbre') active.marquer(page === 'personne' ? arg : ''); return; }
  }
  const nom = VUES[page] ? page : 'arbre', meme = sortie && rubrique === nom && adresseVue === h && !adressePan;
  if (meme && nom !== 'carte') { document.title = active.titre + ' – ' + SITE; return; }
  fermerPanneau(); monter(nom); adresseVue = h || '#/arbre'; document.title = active.titre + ' – ' + SITE; active.maj(arg);
}

pan.addEventListener('click', ev => { if (ev.target.closest('[data-fermer]')) fermerOverlay(); });
/* Un clic à côté ferme le panneau */
vue.addEventListener('click', ev => { if (document.body.classList.contains('avec-voile') && !ev.target.closest('a,.arbre')) fermerOverlay(); });
document.addEventListener('keydown', ev => {
  if (document.querySelector('dialog[open]')) return;
  if (ev.key === 'Escape') { if (surgDe) { const b = surgDe; fermerMenu(); b.focus(); } else fermerOverlay(); }
  else if (!visio.hidden && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) { const a = visio.querySelector(ev.key === 'ArrowLeft' ? '.v-fl.g' : '.v-fl.d'); if (a) a.click(); }
});
{ const m = document.getElementById('menu-titre'); m.onclick = () => menuSur(m, '<a href="#/accueil">Présentation</a><a href="#/lignees">De fils en père</a><a href="#/lire">Mode d’emploi</a>', () => {}); }
document.querySelector('.saut').addEventListener('click', ev => { ev.preventDefault(); vue.focus(); });
addEventListener('hashchange', afficher);
/* On attend les polices (elles servent à dessiner l'arbre), mais pas plus d'une seconde et demie */
Promise.race([document.fonts ? Promise.all(['400 16px Newsreader', 'italic 400 16px Newsreader', '400 16px Inter'].map(f => document.fonts.load(f))) : 0, new Promise(r => setTimeout(r, 1500))]).then(afficher, afficher);
