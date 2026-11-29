/* Influence Lab — tableau de bord */
(function () {
  const A = window.App;

  A.views.dashboard = {
    render(el) {
      const d = A.data;
      const mine = d.videos.filter((v) => v.owner === 'moi');
      const others = d.videos.filter((v) => v.owner !== 'moi');
      const diag = mine.map((v) => ({ v, r: A.diagnose(v) }));
      const avgScore = A.avg(diag.map((x) => x.r.score));
      const engagement = A.avg(mine.map((v) => A.metrics(v).engagement));
      const trends = d.trends.map((t) => ({ t, s: A.trendStatus(t) }));
      const hot = trends.filter((x) => x.s.status === 'émergente' || x.s.status === 'en croissance').sort((a, b) => (b.s.growth || 0) - (a.s.growth || 0)).slice(0, 5);
      const now = Date.now();
      const upcoming = d.schedule.filter((s) => s.status !== 'publié' && new Date(s.datetime).getTime() >= now - 3600e3).sort((a, b) => a.datetime.localeCompare(b.datetime)).slice(0, 5);
      const recent = diag.filter((x) => x.v.publishedAt).sort((a, b) => b.v.publishedAt.localeCompare(a.v.publishedAt)).slice(0, 4);
      const worst = diag.filter((x) => x.r.score != null).sort((a, b) => a.r.score - b.r.score).slice(0, 3);

      // Ce qui revient le plus dans tes meilleurs problèmes
      const issues = A.freq(diag.flatMap((x) => x.r.items.filter((i) => i.level === 'bad').map((i) => i.title))).slice(0, 3);

      el.innerHTML = `
        <div class="page-head"><div><h1>Tableau de bord</h1><p>Ton point de situation : ce qui bloque, ce qui monte, ce qui est prévu.</p></div>
          <div class="row"><a class="btn primary" href="#/videos">+ Analyser une vidéo</a></div></div>

        ${d.videos.length === 0 ? `<div class="callout" style="margin-bottom:16px">
          <b>Par où commencer ?</b> 1) Ajoute 3 à 5 de tes vidéos avec leurs stats (dans l’appli de la plateforme : Statistiques de la vidéo) dans <a href="#/videos">Analyse vidéos</a>.
          2) Ajoute quelques vidéos d’autres créateurs de ta niche qui cartonnent pour comparer.
          3) Note les sons, hashtags et formats qui montent dans <a href="#/trends">Tendances</a>.</div>` : ''}

        <div class="grid cols-4" style="margin-bottom:16px">
          <div class="card stat"><div class="label">Mes vidéos analysées</div><div class="value">${mine.length}</div></div>
          <div class="card stat"><div class="label">Score moyen</div><div class="value">${avgScore != null ? Math.round(avgScore) + '/100' : '—'}</div></div>
          <div class="card stat"><div class="label">Engagement moyen</div><div class="value">${A.pct(engagement)}</div></div>
          <div class="card stat"><div class="label">Vidéos d’autres créateurs</div><div class="value">${others.length}</div></div>
        </div>

        ${recent.length ? `<section class="card" style="margin-bottom:16px"><h2>Mes dernières vidéos</h2><div class="list">${recent.map(({ v, r }) => {
          const top = r.items.find((i) => i.level === 'bad') || r.items.find((i) => i.level === 'warn');
          return `<a class="item clickable" href="#/videos" data-open="${v.id}" style="text-decoration:none;color:inherit">
            <span class="score ${A.scoreClass(r.score)}">${r.score ?? '—'}</span>
            <div class="grow"><div class="title">${A.esc(v.title || 'Sans titre')}</div>
              <div class="meta"><span>${A.platformLabel(v.platform)}</span><span>${A.dateFR(v.publishedAt, true)}</span><span>${A.fmt(v.views)} vues</span>${v.auto ? '<span class="badge accent">auto</span>' : ''}</div>
              ${top ? `<div class="meta"><span style="color:var(--${top.level === 'bad' ? 'bad' : 'warn'})">${A.esc(top.title)}</span></div>` : ''}</div></a>`;
        }).join('')}</div></section>` : ''}

        <div class="grid cols-2">
          <section class="card">
            <h2>Ce qui bloque le plus chez toi</h2>
            ${issues.length ? `<div class="diag">${issues.map(([t, n]) => `<div class="diag-item bad"><div class="t">${A.esc(t)}</div><small>sur ${n} vidéo${n > 1 ? 's' : ''}</small></div>`).join('')}</div>`
              : '<p class="muted">Ajoute tes vidéos avec leurs statistiques pour voir les problèmes récurrents.</p>'}
            ${worst.length ? `<h3 style="margin-top:16px">Vidéos à retravailler</h3><div class="list">${worst.map(({ v, r }) => `
              <a class="item clickable" href="#/videos" data-open="${v.id}" style="text-decoration:none;color:inherit">
                <span class="score ${A.scoreClass(r.score)}">${r.score}</span>
                <div class="grow"><div class="title">${A.esc(v.title || 'Sans titre')}</div><div class="meta"><span>${A.platformLabel(v.platform)}</span><span>${A.fmt(v.views)} vues</span></div></div>
              </a>`).join('')}</div>` : ''}
          </section>

          <section class="card">
            <h2>Tendances à saisir maintenant</h2>
            ${hot.length ? `<div class="list">${hot.map(({ t, s }) => `
              <div class="item">
                <div class="grow"><div class="title">${A.esc(t.name)}</div>
                  <div class="meta"><span class="badge ${s.cls}">${s.status}</span><span>${A.platformLabel(t.platform)}</span><span>${A.esc(t.country)}</span><span>${s.growth != null ? '+' + A.pct(s.growth, 0) + '/sem.' : ''}</span>${t.example ? '<span class="badge">exemple</span>' : ''}</div></div>
                ${A.spark(s.obs.map((o) => o.value), 90, 28)}
              </div>`).join('')}</div>` : '<p class="muted">Aucune tendance en hausse pour l’instant. Ajoute tes observations dans <a href="#/trends">Tendances</a>.</p>'}
          </section>

          <section class="card">
            <h2>Prochaines publications</h2>
            ${upcoming.length ? `<div class="list">${upcoming.map((s) => `
              <div class="item"><div class="grow"><div class="title">${A.esc(s.title)}</div>
                <div class="meta"><span>${A.dateFR(s.datetime, true)}</span><span>${A.platformLabel(s.platform)}</span>${s.repost ? '<span class="badge accent">repost</span>' : ''}</div></div></div>`).join('')}</div>`
              : '<p class="muted">Rien de prévu. Planifie tes posts et tes reposts dans <a href="#/planner">Planning</a>.</p>'}
          </section>

          <section class="card">
            <h2>Meilleurs horaires</h2>
            <div class="table-wrap"><table><thead><tr><th>Plateforme</th><th>Créneaux</th><th>Source</th></tr></thead><tbody>
            ${Object.keys(A.PLATFORMS).map((k) => { const b = A.bestHours(k); return `<tr><td>${A.platformLabel(k)}</td><td>${b.hours.slice(0, 3).map((h) => h + ' h').join(', ')}</td><td><small>${b.fromData ? 'tes vidéos' : 'repères généraux'}</small></td></tr>`; }).join('')}
            </tbody></table></div>
          </section>
        </div>`;

      el.querySelectorAll('[data-open]').forEach((a) => a.addEventListener('click', () => { A.pendingOpen = a.dataset.open; }));
    },
  };
})();
