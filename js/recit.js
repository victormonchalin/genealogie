/* Le récit : les textes sont dans donnees/recit.js. [texte|I48] = une personne, [texte|P001] = un acte. */
VUES.recit = function () {
  const R = window.RECIT; let note = 0;
  const liens = t => esc(typo(t)).replace(/\[([^|\]]+)\|(I\d+|[PM]\d+)\]/g, (_, a, b) => b[0] === 'I' ? `<a href="#/personne/${b}">${a}</a>` : `<a class="acte" href="#/document/${b}">${a}<sup>${++note}</sup></a>`);
  const annees = c => { const a = [...c.textes.join(' ').matchAll(/\|([PM]\d+)\]/g)].map(m => DOCS[m[1]] && DOCS[m[1]].an).filter(Boolean); return a.length ? ` · ${Math.min(...a)}–${Math.max(...a)}` : ''; };
  barres({droite: `<button type="button" class="pilule" id="b-imprimer">${ic('imprimer')}<span>Imprimer ou PDF</span></button>`});
  document.getElementById('b-imprimer').onclick = () => print();
  vue.innerHTML = `<article class="livre"><h1>Les familles de Victor</h1>${R.map((c, i) => {
    const corps = c.textes.map(t => `<p>${liens(t)}</p>`), fig = `<figure><a href="#/document/${c.doc}"><img src="images/details/${c.image}.jpg" alt=""></a><figcaption>${liens(c.legende).replace(/<sup>.*?<\/sup>/g, '')}</figcaption></figure>`;
    corps.splice(1, 0, fig);
    return `<hr><section id="ch${i + 1}"><p class="sur">Chapitre ${i + 1}${annees(c)}</p><h2>${esc(c.titre)}</h2>${corps.join('')}</section>`;
  }).join('')}<hr><p class="fin">Chaque numéro mène à l’acte qui le prouve.</p></article>
    <nav class="reperes" aria-label="Chapitres">${R.map((c, i) => `<a href="#/recit/${i + 1}" title="${esc(c.titre)}" aria-label="${esc(c.titre)}"></a>`).join('')}</nav>`;
  const rep = [...vue.querySelectorAll('.reperes a')], sec = [...vue.querySelectorAll('section')];
  const suivre = () => { let n = 0; sec.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .45) n = i; }); rep.forEach((a, i) => i === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };
  vue.addEventListener('scroll', suivre, {passive: true}); vue.scrollTop = 0; suivre();
  return {titre: 'Le récit', async maj(n) {
    const s = +n && sec[n - 1]; if (!s) return;
    // on attend les images : sinon leur arrivée décale la page
    await Promise.all([...vue.querySelectorAll('.livre img')].map(i => i.complete || new Promise(r => { i.onload = i.onerror = r; })));
    if (s.isConnected) s.scrollIntoView({behavior: document.hidden || Math.abs(s.getBoundingClientRect().top) > 2 * innerHeight ? 'auto' : 'smooth'});
  }, quitter() { vue.removeEventListener('scroll', suivre); }};
};
