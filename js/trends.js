/* Influence Lab — repérage des tendances (sons, hashtags, formats, défis, sujets) */
(function () {
  const A = window.App;
  let filter = { platform: '', country: '', type: '', status: '' };

  const FIELDS = () => [
    { name: 'name', label: 'Nom de la tendance', wide: true, placeholder: 'Nom du son, #hashtag, format…' },
    { name: 'type', label: 'Type', type: 'select', options: A.TREND_TYPES },
    { name: 'platform', label: 'Plateforme', type: 'select', options: A.platformOptions() },
    { name: 'country', label: 'Pays', type: 'select', options: A.COUNTRIES, default: 'France' },
    { name: 'link', label: 'Lien (son, hashtag, exemple)', type: 'url', placeholder: 'https://…' },
    { name: 'notes', label: 'Comment l’utiliser / idées', type: 'textarea', rows: 3, wide: true },
  ];

  A.editTrend = (existing) => {
    const fields = FIELDS();
    const extra = existing ? '' : `<div class="form-grid" style="margin-top:12px">
      <label class="field"><span>Première mesure <small>nb de vidéos ou de vues affiché</small></span><input name="firstValue" inputmode="decimal" placeholder="ex : 1,2k"></label>
      <label class="field"><span>Date de la mesure</span><input name="firstDate" type="date" value="${A.today()}"></label></div>
      <p class="muted" style="margin-top:8px"><small>Astuce : sur TikTok, la page d’un son affiche le nombre de vidéos qui l’utilisent ; sur un hashtag, le nombre de publications. Note ce chiffre tous les 2–3 jours : l’appli calcule la vitesse et te dit si la tendance émerge, plafonne ou retombe.</small></p>`;
    A.dialog({
      title: existing ? 'Modifier la tendance' : 'Nouvelle tendance',
      body: A.formHTML(fields, existing || {}) + extra,
      actions: [
        { label: 'Annuler', onClick: () => true },
        {
          label: 'Enregistrer', primary: true,
          onClick: (d) => {
            const vals = A.readForm(d, fields);
            if (!vals.name) { A.toast('Donne un nom à la tendance'); return false; }
            if (existing) Object.assign(existing, vals);
            else {
              const t = { id: A.uid(), ...vals, observations: [] };
              const v = A.num(d.querySelector('[name=firstValue]').value);
              if (v != null) t.observations.push({ date: d.querySelector('[name=firstDate]').value || A.today(), value: v });
              A.data.trends.push(t);
            }
            A.save(); A.rerender();
          },
        },
      ],
    });
  };

  A.addMeasure = (t) => {
    A.dialog({
      title: 'Nouvelle mesure — ' + t.name,
      body: `<div class="form-grid">
        <label class="field"><span>Valeur <small>nb de vidéos / vues</small></span><input name="value" inputmode="decimal" autofocus></label>
        <label class="field"><span>Date</span><input name="date" type="date" value="${A.today()}"></label></div>
        ${t.observations.length ? `<h3 style="margin-top:14px">Historique</h3><div class="table-wrap"><table><tbody>${[...t.observations].sort((a, b) => b.date.localeCompare(a.date)).map((o) => `<tr><td>${A.dateFR(o.date)}</td><td>${A.fmt(o.value)}</td></tr>`).join('')}</tbody></table></div>` : ''}`,
      actions: [
        { label: 'Annuler', onClick: () => true },
        {
          label: 'Ajouter', primary: true,
          onClick: (d) => {
            const value = A.num(d.querySelector('[name=value]').value);
            if (value == null) { A.toast('Entre une valeur'); return false; }
            const date = d.querySelector('[name=date]').value || A.today();
            t.observations = t.observations.filter((o) => o.date !== date);
            t.observations.push({ date, value });
            A.save(); A.rerender();
          },
        },
      ],
    });
  };

  A.trendCard = (t) => {
    const s = A.trendStatus(t);
    return `<div class="card" data-trend="${t.id}">
      <div class="row" style="align-items:flex-start">
        <div class="grow" style="min-width:0;flex:1">
          <h3 style="margin-bottom:4px">${A.esc(t.name)}</h3>
          <div class="meta row" style="font-size:.85rem;color:var(--muted)">
            <span class="badge ${s.cls}">${s.status}</span><span class="badge">${A.esc(t.type)}</span>
            <span>${A.platformLabel(t.platform)}</span><span>${A.esc(t.country)}</span>${t.example ? '<span class="badge">exemple</span>' : ''}
          </div>
        </div>
        ${A.spark(s.obs.map((o) => o.value))}
      </div>
      <div class="kv" style="margin:12px 0">
        <div><b>${A.fmt(s.last)}</b><span>dernière mesure</span></div>
        <div><b>${s.growth != null ? (s.growth >= 0 ? '+' : '') + A.pct(Math.min(s.growth, 9.99), 0) : '—'}</b><span>vitesse / semaine</span></div>
      </div>
      <p style="font-size:.92rem">${A.esc(s.advice)}</p>
      ${t.notes ? `<p class="muted" style="font-size:.9rem">${A.esc(t.notes)}</p>` : ''}
      <div class="row">
        <button class="btn small primary" data-act="measure">+ Mesure</button>
        <button class="btn small" data-act="edit">Modifier</button>
        ${t.link ? `<a class="btn small" href="${A.esc(t.link)}" target="_blank" rel="noopener">Ouvrir ↗</a>` : ''}
        <span class="spacer"></span>
        <button class="btn small danger" data-act="del">Supprimer</button>
      </div>
    </div>`;
  };

  A.bindTrendCards = (root) => {
    root.querySelectorAll('[data-trend]').forEach((card) => {
      const t = A.data.trends.find((x) => x.id === card.dataset.trend);
      card.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => {
        if (b.dataset.act === 'measure') A.addMeasure(t);
        if (b.dataset.act === 'edit') A.editTrend(t);
        if (b.dataset.act === 'del' && A.confirm('Supprimer cette tendance ?')) { A.data.trends = A.data.trends.filter((x) => x !== t); A.save(); A.rerender(); }
      }));
    });
  };

  A.views.trends = {
    render(el) {
      const order = { 'émergente': 0, 'en croissance': 1, 'à suivre': 2, 'au pic': 3, 'en déclin': 4 };
      const list = A.data.trends
        .map((t) => ({ t, s: A.trendStatus(t) }))
        .filter(({ t, s }) => (!filter.platform || t.platform === filter.platform) && (!filter.country || t.country === filter.country) && (!filter.type || t.type === filter.type) && (!filter.status || s.status === filter.status))
        .sort((a, b) => order[a.s.status] - order[b.s.status] || (b.s.growth || 0) - (a.s.growth || 0));

      el.innerHTML = `
        <div class="page-head"><div><h1>Tendances</h1><p>Repère les tendances qui se créent avant qu’elles saturent.</p></div>
          <button class="btn primary" id="add">+ Nouvelle tendance</button></div>
        <div class="callout neutral" style="margin-bottom:16px">
          <b>Méthode :</b> chaque jour, 10 minutes sur ton fil « Pour toi » et l’onglet Explorer/Découvrir. Dès qu’un son, un format ou un hashtag revient 2–3 fois, ajoute-le ici avec son nombre de vidéos. Repasse tous les 2–3 jours pour ajouter une mesure : <b>une tendance « émergente » (+50 %/semaine ou plus) est le meilleur moment pour publier.</b>
          Change le pays de ton compte ou utilise un VPN pour voir le fil d’autres pays.
        </div>
        <div class="filters">
          <select id="fp"><option value="">Toutes les plateformes</option>${A.platformOptions().map(([k, l]) => `<option value="${k}" ${filter.platform === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <select id="fc"><option value="">Tous les pays</option>${A.COUNTRIES.map((c) => `<option ${filter.country === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
          <select id="ft"><option value="">Tous les types</option>${A.TREND_TYPES.map((c) => `<option ${filter.type === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
          <select id="fs"><option value="">Tous les statuts</option>${Object.keys(order).map((c) => `<option ${filter.status === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        </div>
        ${list.length ? `<div class="grid cols-2">${list.map(({ t }) => A.trendCard(t)).join('')}</div>` : '<div class="empty">Aucune tendance pour ces filtres.</div>'}`;

      el.querySelector('#add').onclick = () => A.editTrend(null);
      [['#fp', 'platform'], ['#fc', 'country'], ['#ft', 'type'], ['#fs', 'status']].forEach(([s, k]) => (el.querySelector(s).onchange = (e) => { filter[k] = e.target.value; A.rerender(); }));
      A.bindTrendCards(el);
    },
  };
})();
