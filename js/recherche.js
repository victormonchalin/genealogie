/* La recherche par nom : bouton en haut à droite, ou touches ⌘ K (Ctrl K). */
{ const boite = document.getElementById('recherche'), champ = document.getElementById('champ'), res = document.getElementById('resultats');
  const index = Object.values(P).filter(p => estPrincipal(p.id)).map(p => ({p, m: simple(p.prenom + ' ' + p.nom).split(' ')})).sort((a, b) => a.p.sosa[0] - b.p.sosa[0]);
  const chercher = () => {
    const mots = simple(champ.value).split(' ').filter(Boolean), l = index.filter(x => mots.every(m => x.m.some(w => w.startsWith(m)))), max = mots.length ? 60 : 8;
    res.innerHTML = !l.length ? '<p>Aucun ancêtre ne porte ce nom dans l’arbre. Essayez seulement les premières lettres.</p>'
      : `<p>${mots.length ? pluriel(l.length, 'personne') + (l.length > max ? `, voici les ${max} plus proches de Victor` : '') : 'Écrivez un nom ou un prénom. Les accents ne comptent pas.'}</p>${l.slice(0, max).map(({p}) => lignePers(p, [vieOuVide(p), relation(p)].filter(Boolean).join(' · '))).join('')}`;
  };
  const ouvrir = () => { if (boite.open) return; boite.showModal(); champ.select(); chercher(); };
  document.getElementById('ouvrir-recherche').onclick = ouvrir;
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) document.getElementById('raccourci').textContent = 'Ctrl K';
  document.addEventListener('keydown', ev => { if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); ouvrir(); } });
  champ.addEventListener('input', chercher);
  champ.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); const a = res.querySelector('a'); if (a) a.click(); } });
  res.addEventListener('click', ev => { if (ev.target.closest('a')) boite.close(); });
  boite.querySelector('.r-fermer').onclick = () => boite.close();
  boite.addEventListener('click', ev => { if (ev.target === boite) boite.close(); });
}
