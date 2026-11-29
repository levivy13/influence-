/* Influence Lab — import automatique des vidéos publiées, quand l'appli est ouverte depuis le serveur
   (http://localhost:3000). Sur GitHub Pages, ce module ne fait rien. */
(function () {
  const A = window.App;
  const KEEP = ['hookText', 'notes', 'format', 'country']; // ce que tu as complété à la main n'est jamais écrasé

  A.serverAvailable = false;

  A.mergeServerVideos = (list) => {
    let added = 0, updated = 0;
    const fresh = [];
    for (const s of list) {
      let v = A.data.videos.find((x) => x.remoteKey === s.remoteKey);
      if (!v) {
        v = { id: A.uid(), createdAt: new Date().toISOString(), country: A.data.defaultCountry || 'France', format: 'Autre' };
        A.data.videos.push(v);
        added++;
        fresh.push(v);
      } else updated++;
      const keep = {};
      KEEP.forEach((k) => { if (v[k]) keep[k] = v[k]; });
      Object.assign(v, s, keep, { owner: 'moi', auto: true });
    }
    if (added || updated) A.save();
    return { added, updated, fresh };
  };

  A.pullServerVideos = async ({ silent = false } = {}) => {
    if (location.protocol === 'file:') return null;
    try {
      const res = await fetch('/api/videos', { cache: 'no-store' });
      if (!res.ok) return null;
      const list = await res.json();
      if (!Array.isArray(list)) return null;
      A.serverAvailable = true;
      const r = A.mergeServerVideos(list);
      if (r.added && !silent) {
        const worst = r.fresh.map((v) => ({ v, d: A.diagnose(v) })).filter((x) => x.d.score != null).sort((a, b) => a.d.score - b.d.score)[0];
        A.toast(`${r.added} nouvelle${r.added > 1 ? 's' : ''} vidéo${r.added > 1 ? 's' : ''} analysée${r.added > 1 ? 's' : ''} automatiquement${worst ? ` — score ${worst.d.score}/100 pour « ${(worst.v.title || '').slice(0, 30)} »` : ''}`);
      }
      if ((r.added || r.updated) && ['dashboard', 'videos', 'countries'].includes(A.currentView) && !document.querySelector('dialog[open]')) A.rerender();
      return r;
    } catch (e) { return null; }
  };

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => A.pullServerVideos(), 300);
    setInterval(() => A.pullServerVideos(), 2 * 60e3);
  });
  // Vérifie aussi à chaque changement de page (au plus toutes les 10 s).
  let lastPull = 0;
  window.addEventListener('hashchange', () => {
    if (!A.serverAvailable || Date.now() - lastPull < 10e3) return;
    lastPull = Date.now();
    setTimeout(() => A.pullServerVideos(), 200);
  });
})();
