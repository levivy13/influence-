/* Influence Lab — ce qui marche dans chaque pays */
(function () {
  const A = window.App;
  let country = 'France';
  let platform = '';

  function insights(vids) {
    const ranked = [...vids].sort((a, b) => (A.metrics(b).engagement || 0) * Math.log10((b.views || 1) + 1) - (A.metrics(a).engagement || 0) * Math.log10((a.views || 1) + 1));
    const top = ranked.slice(0, Math.max(1, Math.ceil(ranked.length / 2)));
    return {
      ranked,
      duration: A.median(top.map((v) => v.durationSec)),
      engagement: A.median(top.map((v) => A.metrics(v).engagement)),
      formats: A.freq(top.map((v) => v.format)).slice(0, 5),
      tags: A.freq(top.flatMap((v) => A.tags(v.hashtags))).slice(0, 10),
      sounds: A.freq(top.map((v) => v.sound)).slice(0, 5),
      hours: A.freq(top.filter((v) => v.publishedAt).map((v) => new Date(v.publishedAt).getHours() + ' h')).slice(0, 4),
    };
  }

  A.views.countries = {
    render(el) {
      const vids = A.data.videos.filter((v) => v.country === country && (!platform || v.platform === platform));
      const ins = insights(vids);
      const trends = A.data.trends.filter((t) => t.country === country && (!platform || t.platform === platform))
        .map((t) => ({ t, s: A.trendStatus(t) }))
        .sort((a, b) => (b.s.growth ?? -1) - (a.s.growth ?? -1));
      const opps = A.importOpportunities(country).filter((o) => !platform || o.trend.platform === platform);
      const countsByCountry = A.COUNTRIES.map((c) => ({ c, n: A.data.videos.filter((v) => v.country === c).length + A.data.trends.filter((t) => t.country === c).length })).filter((x) => x.n);
      const chip = ([label, n]) => `<span class="badge accent">${A.esc(label)}${n > 1 ? ' · ' + n : ''}</span>`;

      el.innerHTML = `
        <div class="page-head"><div><h1>Ce qui marche par pays</h1><p>Ta base de connaissances : formats, sons, hashtags et tendances, pays par pays.</p></div></div>
        <div class="filters">
          <select id="cc">${A.COUNTRIES.map((c) => `<option ${c === country ? 'selected' : ''}>${c}</option>`).join('')}</select>
          <select id="cp"><option value="">Toutes les plateformes</option>${A.platformOptions().map(([k, l]) => `<option value="${k}" ${platform === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          ${countsByCountry.length ? `<div class="chips" style="align-items:center">${countsByCountry.map((x) => `<button class="btn small" data-country="${A.esc(x.c)}">${A.esc(x.c)} (${x.n})</button>`).join('')}</div>` : ''}
        </div>

        <div class="grid cols-2">
          <section class="card">
            <h2>Ce qui fonctionne en ${A.esc(country)}</h2>
            ${vids.length ? `
              <p class="muted">D’après les ${vids.length} vidéo${vids.length > 1 ? 's' : ''} enregistrée${vids.length > 1 ? 's' : ''} pour ce pays (les meilleures pèsent le plus).</p>
              <div class="kv" style="margin-bottom:12px">
                <div><b>${ins.duration != null ? Math.round(ins.duration) + ' s' : '—'}</b><span>durée type des meilleures</span></div>
                <div><b>${A.pct(ins.engagement)}</b><span>engagement des meilleures</span></div>
              </div>
              ${ins.formats.length ? `<h3>Formats</h3><div class="chips" style="margin-bottom:10px">${ins.formats.map(chip).join('')}</div>` : ''}
              ${ins.tags.length ? `<h3>Hashtags</h3><div class="chips" style="margin-bottom:10px">${ins.tags.map(chip).join('')}</div>` : ''}
              ${ins.sounds.length ? `<h3>Sons</h3><div class="chips" style="margin-bottom:10px">${ins.sounds.map(chip).join('')}</div>` : ''}
              ${ins.hours.length ? `<h3>Heures de publication</h3><div class="chips">${ins.hours.map(chip).join('')}</div>` : ''}`
              : `<div class="empty">Aucune vidéo enregistrée pour ce pays. Ajoute des vidéos qui cartonnent en ${A.esc(country)} dans <a href="#/videos">Analyse vidéos</a> (onglet « Vidéos des autres »).</div>`}
          </section>

          <section class="card">
            <h2>Mon carnet pour ${A.esc(country)}</h2>
            <p class="muted">Codes culturels, humour, langue, références, sujets qui marchent ou à éviter…</p>
            <textarea id="notes" rows="10" placeholder="Ex : ici l’humour autodérision marche mieux que les tutos ; les sons en arabe/darija prennent vite ; publier après 20 h…">${A.esc(A.data.countryNotes[country] || '')}</textarea>
            <small class="muted">Enregistré automatiquement.</small>
          </section>
        </div>

        ${opps.length ? `<section class="card" style="margin-top:16px">
          <h2>À importer en ${A.esc(country)}</h2>
          <p class="muted">Ces tendances montent dans d’autres pays mais tu ne les as pas encore repérées ici : c’est souvent une avance de quelques jours à quelques semaines.</p>
          <div class="list">${opps.map((o) => `<div class="item"><div class="grow"><div class="title">${A.esc(o.trend.name)}</div>
            <div class="meta"><span class="badge ${o.st.cls}">${o.st.status}</span><span>${A.platformLabel(o.trend.platform)}</span><span>vue en : ${o.countries.map(A.esc).join(', ')}</span></div></div>
            <button class="btn small" data-import="${o.trend.id}">Suivre en ${A.esc(country)}</button></div>`).join('')}</div>
        </section>` : ''}

        <h2 style="margin-top:24px">Tendances en ${A.esc(country)}</h2>
        ${trends.length ? `<div class="grid cols-2">${trends.map(({ t }) => A.trendCard(t)).join('')}</div>` : '<div class="empty">Aucune tendance suivie dans ce pays. Ajoute-en depuis <a href="#/trends">Tendances</a>.</div>'}

        ${ins.ranked.length ? `<h2 style="margin-top:24px">Meilleures vidéos enregistrées</h2>
          <div class="list">${ins.ranked.slice(0, 8).map((v) => `<div class="item clickable" data-id="${v.id}"><div class="grow"><div class="title">${A.esc(v.title || 'Sans titre')}</div>
          <div class="meta"><span>${A.platformLabel(v.platform)}</span><span>${A.esc(v.account || (v.owner === 'moi' ? 'moi' : ''))}</span><span>${A.fmt(v.views)} vues</span><span>${A.pct(A.metrics(v).engagement)} eng.</span><span>${A.esc(v.format || '')}</span></div></div></div>`).join('')}</div>` : ''}`;

      el.querySelector('#cc').onchange = (e) => { country = e.target.value; A.rerender(); };
      el.querySelector('#cp').onchange = (e) => { platform = e.target.value; A.rerender(); };
      el.querySelectorAll('[data-country]').forEach((b) => (b.onclick = () => { country = b.dataset.country; A.rerender(); }));
      let timer;
      el.querySelector('#notes').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { A.data.countryNotes[country] = e.target.value; A.save(); }, 400); };
      el.querySelectorAll('[data-import]').forEach((b) => (b.onclick = () => {
        const src = A.data.trends.find((t) => t.id === b.dataset.import);
        A.data.trends.push({ id: A.uid(), name: src.name, type: src.type, platform: src.platform, country, link: src.link, notes: `Importée depuis ${src.country}.`, observations: [] });
        A.save(); A.toast('Tendance ajoutée : ajoute une première mesure'); A.rerender();
      }));
      el.querySelectorAll('.item[data-id]').forEach((it) => (it.onclick = () => A.openVideo(it.dataset.id)));
      A.bindTrendCards(el);
    },
  };
})();
