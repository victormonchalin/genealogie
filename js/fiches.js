/* Le panneau de droite : la fiche d'une personne et la présentation du site. */
const TITRE_FAIT = {naissance: 'Naissance', baptême: 'Baptême', mariage: 'Mariage', décès: 'Décès', sépulture: 'Sépulture'};
const de = n => (/^[aeiouhéèâôî]/i.test(n) ? 'd’' : /^Le /.test(n) ? 'du ' : /^Les /.test(n) ? 'des ' : 'de ') + n.replace(/^Les? /, '');
const pan = document.getElementById('panneau');
const lienActe = (id, t) => `<a class="lien-acte" href="#/document/${id}">${ic('feuille')}<span>${esc(t || titreDoc(DOCS[id]))}</span></a>`;
/* Haut du panneau : petit rappel du nom quand on descend, bouton fermer */
const pHaut = (petit, gauche) => `<div class="p-haut">${gauche || `<div class="p-petit" aria-hidden="true">${petit}</div>`}<button type="button" class="p-b" data-fermer aria-label="Fermer">${ic('croix')}</button></div>`;
const onglets = (l, actif) => `<div class="onglets" role="tablist">${l.map(([v, t]) => `<button type="button" role="tab" data-o="${v}" aria-selected="${v === actif}">${t}</button>`).join('')}</div>`;

/* Les hameaux dont on ne connaît pas l'emplacement exact sont placés sur leur commune. */
function notesLieux(p) {
  const g = {}; p.faits.forEach(f => { if (f.dit && f.com && !situe(f)) (g[f.com] = g[f.com] || new Set()).add(f.dit.replace(/ \?$/, '')); });
  const l = Object.entries(g).map(([c, d]) => { const x = [...d]; return `${esc(x.length > 1 ? x.slice(0, -1).join(', ') + ' et ' + x[x.length - 1] : x[0])} : sur la carte, ${x.length > 1 ? 'ces lieux sont placés' : 'ce lieu est placé'} sur la commune ${esc(de(c))}.`; });
  const a = [...new Set(p.faits.filter(f => f.dit && situe(f) && situe(f).approx).map(f => f.dit))];
  if (a.length) l.push(`${esc(a.join(', '))} : sur la carte, position probable seulement.`);
  return l;
}
/* Les frères et sœurs, affichés sur la fiche de l'ancêtre. */
function fratrie(id) {
  const l = (D.fratries || {})[id] || (P[id].aussi || []).map(a => (D.fratries || {})[a]).find(Boolean);
  if (!l) return '';
  const un = s => {
    const f = s.sexe === 'F' ? 'e' : '';
    return `<li class="frat"><b>${esc(nomComplet(s))}</b>
      <p>Né${f} ${esc(phraseDate(s.naissance))}, ${esc(s.lieu)}</p>
      ${s.mariage ? `<p>Marié${f} ${/^\d/.test(s.mariage) ? 'le ' : 'en '}${esc(s.mariage)}${s.conjoint ? ' avec ' + esc(s.conjoint.replace(/\b[A-ZÀ-Þ]{3,}\b/g, casse)) : ''}</p>` : ''}
      ${s.deces ? `<p>Mort${f} ${esc(/^\d/.test(s.deces) ? 'le ' + s.deces : 'en ' + s.deces)}${s.source_deces ? ` <span class="d">(${esc(s.source_deces)})</span>` : ''}</p>` : '<p class="d">Décès non retrouvé.</p>'}
      ${s.note ? `<p class="d">${esc(s.note)}</p>` : ''}${s.docs.length ? `<p class="d">${s.docs.map(q => lienDoc(q, /^(fiche|table)/.test(DOCS[q].type) ? DOCS[q].type : 'acte de ' + DOCS[q].type)).join(' · ')}</p>` : ''}</li>`;
  };
  return `<p class="groupe">${l.length > 1 ? 'Frères et sœurs' : l[0].sexe === 'F' ? 'Sœur' : 'Frère'}</p><ul>${l.map(un).join('')}</ul>`;
}

let ongletPers = 'histoire';
PANNEAUX.personne = function (id) {
  const p = P[id]; if (!p) return null;
  const docs = sansSuites(p.docs), voies = [id, ...(p.aussi || [])].map(chemin), pren = p.prenom === '?' ? 'cette personne' : p.prenom.replace(' ?', '').split(' ')[0];
  const manque = !p.vivant && !p.faits.some(f => f.t === 'naissance' || f.t === 'baptême'), sansDeces = !p.vivant && !p.faits.some(f => f.t === 'décès' || f.t === 'sépulture');
  const evt = f => {
    const d = sansSuites(f.docs), rien = !f.d && !f.lieu;
    return `<li><div><p class="q">${esc([f.d ? maj(f.d) : 'Date inconnue', f.lieu || (rien ? '' : 'lieu inconnu')].filter(Boolean).join(' · '))}</p>
      <h3>${TITRE_FAIT[f.t]}${f.avec ? ' avec ' + lienP(f.avec) : ''}</h3>${f.note ? `<p>${esc(f.note)}</p>` : ''}${rien ? '' : fiab(f.f)}${d.map(q => lienActe(q)).join('')}</div>
      ${d.length ? `<a class="mini" href="#/document/${d[0]}" tabindex="-1" aria-hidden="true"><img loading="lazy" src="images/vignettes/${d[0]}.jpg" alt=""></a>` : ''}</li>`;
  };
  const role = (l, t) => l.length ? `<p class="groupe">${t}</p>${l.map(i => lignePers(P[i], P[i].vivant ? relation(P[i]) : vieOuVide(P[i]))).join('')}` : '';
  const vues = {
    histoire: () => `
      ${id === MOI ? '' : `<details class="chemins"><summary>${ic('chemin')}<span>${voies.length > 1 ? voies.length + ' chemins' : 'Le chemin'} jusqu’à Victor</span>${ic('droite', 'fleche')}</summary>${voies.map(v => `<ol>${v.map(i => `<li>${i === id ? `<b>${esc(nomComplet(P[i]))}</b>` : `<a href="#/personne/${i}">${esc(nomComplet(P[i]))}</a>`}<span>${esc(vie(P[i]))}</span></li>`).join('')}</ol>`).join('')}</details>`}
      ${(p.metiers || []).length ? `<p class="p-texte">${esc(maj(p.metiers.map(m => m.m.charAt(0).toLowerCase() + m.m.slice(1)).join(', ')))}.</p>` : ''}
      ${(p.details || []).map(d => `<p class="p-texte">${esc(typo(d.txt))} ${sansSuites(d.docs).map((q, k, t) => lienDoc(q, t.length > 1 ? 'acte ' + (k + 1) : 'voir l’acte')).join(', ')}</p>`).join('')}
      ${p.doute_parents ? `<p class="note">${fiab(3)}<br><b>${p.pere || p.mere ? 'Ses parents' : 'Sa famille'}.</b> ${esc(p.doute_parents)}</p>` : ''}${p.doute_nom ? `<p class="note">${fiab(3)}<br><b>Son nom.</b> ${esc(p.doute_nom)}</p>` : ''}
      ${p.vivant ? '<p class="note">Les dates et les lieux des personnes vivantes ne sont pas affichés.</p>' : ''}
      ${docs.length ? `<div class="p-titre"><h2>${docs.length > 1 ? 'Ses actes' : 'Son acte'}</h2><small>${pluriel(p.docs.length, 'image')}</small></div><div class="bande">${p.docs.map(q => `<a href="#/document/${q}">${imgVignette(q)}</a>`).join('')}</div>` : ''}
      ${p.faits.length ? `<div class="p-titre"><h2>Sa vie</h2></div><ol class="vie">${p.faits.map(evt).join('')}</ol>` : p.vivant ? '' : '<p class="note">Aucune date n’a été retrouvée pour cette personne.</p>'}`,
    famille: () => `${p.pere || p.mere ? role([p.pere, p.mere].filter(Boolean), p.doute_parents ? 'Parents, à confirmer' : 'Parents') : '<p class="groupe">Parents</p><p class="note">Ses parents ne sont pas connus.</p>'}${p.doute_parents ? `<p class="note">${fiab(3)}<br>${esc(p.doute_parents)}</p>` : ''}
      ${role(p.conjoints, p.conjoints.length > 1 ? 'Conjoints' : P[p.conjoints[0]] && P[p.conjoints[0]].sexe === 'F' ? 'Épouse' : 'Époux')}
      ${role(p.enfants, 'Dans la lignée de Victor')}${p.enfants.filter(i => P[i].doute_parents).map(i => `<p class="note">${fiab(3)}<br>Le lien avec ${lienP(i)} n’est montré par aucun acte.</p>`).join('')}${fratrie(id)}`,
    actes: () => docs.length ? docs.map(q => { const d = DOCS[q]; return `<a class="source-l" href="#/document/${q}"><img loading="lazy" src="images/vignettes/${q}.jpg" alt=""><span><b>${esc(titreDoc(d))}</b><small>${esc(d.date)}, ${esc(d.commune)}</small><small>${esc([d.service, d.cote, d.vue && 'vue ' + d.vue].filter(Boolean).join(' · '))}</small></span></a>`; }).join('') : '<p class="note">Aucun acte n’est encore rattaché à cette personne.</p>',
    notes: () => {
      const n = notesLieux(p).map(x => `<p class="note">${x}</p>`);
      if (manque || sansDeces) n.unshift(`<p class="note">${manque && sansDeces ? 'Les dates de sa naissance et de sa mort n’ont pas été retrouvées.' : `La date de sa ${manque ? 'naissance' : 'mort'} n’a pas été retrouvée.`}</p>`);
      if (p.aussi) n.push(`<p class="note">Des cousins se sont mariés : ${esc(pren)} occupe aussi ${p.aussi.length > 1 ? 'd’autres places' : 'une autre place'} dans l’arbre (${p.aussi.map(a => `<a href="#/personne/${a}">voir l’autre place</a>`).join(', ')}).</p>`);
      (p.metiers || []).forEach(m => n.push(`<p class="note">${esc(m.m)} : ${fiab(m.f)} ${sansSuites(m.docs).map(q => lienDoc(q)).join(', ')}</p>`));
      return (n.join('') || '<p class="note">Aucune remarque pour cette personne.</p>') + legende();
    }
  };
  const sous = [relation(p), p.vivant ? '' : vieOuVide(p)].filter(Boolean).join(' · ');
  return {
    titre: nomComplet(p),
    html: `${pHaut(avatar(p) + `<span>${esc(nomComplet(p))}</span>`)}
      <header class="p-tete">${avatar(p)}<div><h1>${esc(nomComplet(p))}</h1><p>${esc(sous)}</p></div></header>
      <div class="p-actions"><button type="button" class="btn noir" data-viser>${ic('arbre')}Voir dans l’arbre</button><a class="btn" href="#/arbre/${id}">${ic('eventail')}Son éventail</a></div>
      ${onglets([['histoire', 'Histoire'], ['famille', 'Famille'], ['actes', 'Actes'], ['notes', 'Notes']], ongletPers)}<div class="p-corps" role="tabpanel">${vues[ongletPers]()}</div>`,
    pret(el) {
      el.querySelector('[data-viser]').onclick = () => { etatArbre.vise = id; location.hash === '#/arbre' ? afficher() : location.hash = '#/arbre'; };
      el.querySelector('.onglets').onclick = ev => { const b = ev.target.closest('[data-o]'); if (!b) return; ongletPers = b.dataset.o; el.querySelectorAll('[data-o]').forEach(x => x.setAttribute('aria-selected', String(x === b))); el.querySelector('.p-corps').innerHTML = vues[ongletPers](); };
    }
  };
};

const legende = () => `<div class="p-titre"><h2>D’où viennent les dates</h2></div><dl class="legende">
  <dt>${rond(1)}Prouvé par un acte</dt><dd>L’acte lui-même a été retrouvé. Vous pouvez le voir.</dd>
  <dt>${rond(2)}Mentionné dans un acte</dt><dd>Un autre acte en parle, par exemple un mariage qui donne la date de naissance.</dd>
  <dt>${rond(3)}À confirmer</dt><dd>Aucun acte ne l’a encore montré. L’information peut être juste ou fausse.</dd></dl>`;
function lignee(id, cle) { const l = []; while (id) { l.push(id); id = P[id][cle]; } return l; }

/* Présentation, lignées et mode d'emploi : un même panneau à trois onglets */
function presentation(actif) {
  const s = D.stats, dbl = Object.values(P).filter(p => !estPrincipal(p.id)).length, L = id => lignee(id, 'pere').map(i => lignePers(P[i], vie(P[i]) || relation(P[i]))).join('');
  const vues = {
    accueil: () => `<p class="p-texte">Voici les familles des quatre grands-parents de Victor, Monchalin, Aulagne, Janisset et Chatard, et toutes celles qui les ont précédées, entre Haute-Loire, Loire et Ardèche. Chaque personne a sa fiche. Les actes retrouvés aux archives sont là aussi : vous pouvez les ouvrir et les lire de près.</p>
      <div class="chiffres"><p><strong>${nombre(s.ancetres)}</strong>ancêtres</p><p><strong>${s.generations}</strong>générations</p><p><strong>${s.documents}</strong>actes et documents retrouvés</p><p><strong>${s.premier_acte.an}</strong>l’année du ${lienDoc(s.premier_acte.id, 'plus ancien acte')}</p></div>
      <p class="note">La date la plus ancienne de l’arbre est une ${esc(s.ancienne.t)}, ${esc(s.ancienne.d)}, celle de ${lienP(s.ancienne.id)}. Elle ${s.ancienne.f === 3 ? 'reste à confirmer' : 'vient d’un acte'}.</p>
      <a class="moment" href="#/document/P033"><img src="images/details/signature-monchalin.jpg" alt="Acte de décès de Jacques Monchalin, signé par son fils Étienne"></a>
      <div class="p-titre" style="margin-top:16px"><h2>Une signature de 1833</h2></div>
      <p class="p-texte">Le 2 avril 1833, ${lienP('I57', 'Étienne Monchalin')} déclare à la mairie d’Araules la mort de son père, ${lienP('I59', 'Jacques')}. Il signe «&nbsp;Monchalin&nbsp;» en bas de l’acte.</p><p class="note" style="margin-top:28px">Noël 2026.</p>`,
    lignees: () => `<p class="p-texte">Les noms des quatre grands-parents de Victor, aussi loin que l’arbre permet de les suivre.</p><div class="p-titre"><h2>Les Monchalin</h2></div>${L(MOI)}<div class="p-titre"><h2>Les Aulagne</h2></div>${L('I20')}<div class="p-titre"><h2>Les Janisset</h2></div>${L('I2')}<div class="p-titre"><h2>Les Chatard</h2></div>${L('I5')}`,
    lire: () => `${legende()}
      <div class="p-titre"><h2>Les dates imprécises</h2></div><p class="p-texte">« Vers 1749 », « avant 1914 » ou « entre 1860 et 1882 » veulent dire que le jour exact n’est pas connu. Quand rien n’a été retrouvé, le site l’écrit.</p>
      <div class="p-titre"><h2>Le nombre d’ancêtres</h2></div><p class="p-texte">L’arbre contient ${nombre(s.ancetres)} ancêtres de Victor. ${dbl} d’entre eux sont comptés deux fois, parce que des cousins se sont mariés et que leurs ancêtres occupent alors deux places.</p>
      <div class="p-titre"><h2>L’éventail</h2></div><p class="p-texte">Chaque couleur correspond à un grand-parent de Victor : ocre pour les Monchalin, vert pour les Aulagne, bleu pour les Janisset, rose pour les Chatard. Les branches les mieux connues reçoivent un peu plus de place que les autres.</p>
      <div class="p-titre"><h2>Les lieux</h2></div><p class="p-texte">Sur la carte, un hameau est placé sur sa commune quand son emplacement exact n’est pas connu. En zoomant, chaque hameau apparaît : un point plein quand sa position est connue, un cercle vide quand elle est probable. Le bouton « Plan IGN » permet de changer de carte et de régler son intensité : OpenStreetMap, photo aérienne, carte de 1950, carte d’état-major (1820–1866) ou carte de Cassini (XVIIIᵉ siècle). Le bouton « Toutes les branches » n’affiche que les ascendants de la personne choisie. Le trait de couleur entoure les communes où cette branche a des événements.</p>
      <div class="p-titre"><h2>Les personnes vivantes</h2></div><p class="p-texte">Seuls leur nom et leur place dans l’arbre sont affichés.</p>
      <div class="p-titre"><h2>Sans internet</h2></div><p class="p-texte">Tout le site fonctionne sans connexion. Seuls les fonds de carte ont besoin d’internet.</p>
      <div class="p-titre"><h2>Les sources</h2></div><p class="p-texte">Les actes viennent des Archives départementales de la Haute-Loire, de l’Ardèche et de la Loire, de Mémoire des hommes et de documents de famille. Les fonds de carte viennent de l’IGN (celui de Cassini, de la BnF et de l’IGN) et d’OpenStreetMap, les contours des communes de geo.api.gouv.fr.</p>`
  };
  const noms = [['accueil', 'Présentation'], ['lignees', 'Lignées'], ['lire', 'Mode d’emploi']];
  return {
    titre: noms.find(n => n[0] === actif)[1],
    html: `${pHaut('<span>${SITE}</span>')}<header class="p-tete"><div><h1>${SITE}</h1><p>Familles Monchalin, Aulagne, Janisset et Chatard</p></div></header>${onglets(noms, actif)}<div class="p-corps">${vues[actif]()}</div>`,
    pret(el) { el.querySelector('.onglets').onclick = ev => { const b = ev.target.closest('[data-o]'); if (b) location.replace('#/' + b.dataset.o); }; }
  };
}
PANNEAUX.accueil = () => presentation('accueil');
PANNEAUX.lignees = () => presentation('lignees');
PANNEAUX.lire = () => presentation('lire');
