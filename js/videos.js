/* Influence Lab — analyse de mes vidéos et de celles des autres */
(function () {
  const A = window.App;
  let tab = 'moi';
  let filter = { platform: '', country: '', q: '' };

  const FIELDS = () => [
    { name: 'owner', label: 'À qui est la vidéo ?', type: 'select', options: [['moi', 'Moi'], ['autre', 'Un autre créateur']] },
    { name: 'account', label: 'Compte', placeholder: '@pseudo' },
    { name: 'platform', label: 'Plateforme', type: 'select', options: A.platformOptions() },
    { name: 'country', label: 'Pays / audience principale', type: 'select', options: A.COUNTRIES, default: 'France' },
    { name: 'title', label: 'Titre / sujet', wide: true, placeholder: 'De quoi parle la vidéo ?' },
    { name: 'url', label: 'Lien', type: 'url', placeholder: 'https://…' },
    { name: 'publishedAt', label: 'Publiée le', type: 'datetime-local' },
    { name: 'format', label: 'Format', type: 'select', options: A.FORMATS },
    { name: 'durationSec', label: 'Durée (secondes)', num: true },
    { name: 'views', label: 'Vues', num: true, hint: '12k, 1,2M…' },
    { name: 'likes', label: 'J’aime', num: true },
    { name: 'comments', label: 'Commentaires', num: true },
    { name: 'shares', label: 'Partages', num: true },
    { name: 'saves', label: 'Enregistrements', num: true },
    { name: 'followers', label: 'Abonnés du compte', num: true },
    { name: 'avgWatchSec', label: 'Temps de visionnage moyen (s)', num: true, hint: 'tes stats' },
    { name: 'retention3s', label: 'Rétention à 3 s (%)', num: true, hint: 'courbe de rétention' },
    { name: 'hookText', label: 'Accroche : texte ou phrase des 2 premières secondes', type: 'textarea', rows: 2, wide: true },
    { name: 'hashtags', label: 'Légende / hashtags', type: 'textarea', rows: 2, wide: true, placeholder: '#exemple #niche' },
    { name: 'sound', label: 'Son utilisé' },
    { name: 'notes', label: 'Notes', placeholder: 'Ce que tu remarques' },
  ];

  /* ---------- formulaire d'ajout / modification ---------- */
  A.editVideo = (existing, defaults = {}) => {
    const fields = FIELDS();
    const v = existing || { owner: tab === 'autre' ? 'autre' : 'moi', platform: filter.platform || 'tiktok', ...defaults };
    A.dialog({
      title: existing ? 'Modifier la vidéo' : 'Ajouter une vidéo',
      wide: true,
      body: `${A.formHTML(fields, { ...v, publishedAt: v.publishedAt && !isNaN(new Date(v.publishedAt)) ? A.localDT(new Date(v.publishedAt)) : "" })}
        <div class="card" style="margin-top:14px;background:var(--surface-2);box-shadow:none">
          <label class="field"><span>Fichier vidéo (facultatif) <small>pour l’analyse technique : format, rythme du montage, luminosité, son. La vidéo reste sur ton appareil.</small></span>
          <input type="file" name="file" accept="video/*"></label>
          ${v.tech ? `<small>Déjà analysé : ${A.esc(v.tech.fileName || '')} (${v.tech.width}×${v.tech.height}, ${v.tech.duration} s)</small>` : ''}
          <div class="progress" style="margin-top:8px;display:none"><div></div></div>
        </div>
        <p class="muted" style="margin-top:10px">Seules les vues sont nécessaires ; plus tu remplis de champs, plus le diagnostic est précis. Pour les vidéos des autres, remplis ce qui est visible publiquement (vues, j’aime, commentaires, partages, enregistrements).</p>`,
      actions: [
        { label: 'Annuler', onClick: () => true },
        {
          label: existing ? 'Enregistrer' : 'Ajouter et analyser', primary: true,
          onClick: async (d) => {
            const vals = A.readForm(d, fields);
            const file = d.querySelector('[name=file]').files[0];
            const target = existing || { id: A.uid(), createdAt: new Date().toISOString() };
            Object.assign(target, vals);
            if (file) {
              const bar = d.querySelector('.progress');
              bar.style.display = 'block';
              try {
                target.tech = await A.analyzeFile(file, (p) => { bar.firstElementChild.style.width = Math.round(p * 100) + '%'; });
                if (!target.durationSec) target.durationSec = Math.round(target.tech.duration);
              } catch (e) {
                A.toast(e.message || 'Analyse du fichier impossible');
              }
            }
            if (!existing) A.data.videos.push(target);
            A.save();
            A.rerender();
            setTimeout(() => A.openVideo(target.id), 50);
            return true;
          },
        },
      ],
    });
  };

  /* ---------- fiche diagnostic ---------- */
  A.openVideo = (id) => {
    const v = A.data.videos.find((x) => x.id === id);
    if (!v) return;
    const r = A.diagnose(v);
    const m = r.metrics;
    const t = v.tech;
    A.dialog({
      title: v.title || 'Vidéo sans titre',
      wide: true,
      body: `
        <div class="row" style="margin-bottom:14px">
          <span class="score ${A.scoreClass(r.score)}" title="Score sur 100">${r.score ?? '—'}</span>
          <div class="grow">
            <div class="meta row"><span class="badge ${v.owner === 'moi' ? 'accent' : ''}">${v.owner === 'moi' ? 'Ma vidéo' : 'Autre créateur'}</span>
              <span>${A.platformLabel(v.platform)}</span><span>${A.esc(v.country || '')}</span><span>${A.esc(v.account || '')}</span><span>${A.esc(v.format || '')}</span>
              ${v.url ? `<a href="${A.esc(v.url)}" target="_blank" rel="noopener">Voir la vidéo ↗</a>` : ''}</div>
            <small>${v.publishedAt ? 'Publiée le ' + A.dateFR(v.publishedAt, true) : ''}${v.syncedAt ? ` · statistiques mises à jour automatiquement le ${A.dateFR(v.syncedAt, true)}` : ''}</small>
          </div>
        </div>
        <div class="kv" style="margin-bottom:16px">
          <div><b>${A.fmt(v.views)}</b><span>vues</span></div>
          <div><b>${A.pct(m.engagement)}</b><span>engagement</span></div>
          <div><b>${A.pct(m.hook, 0)}</b><span>restent après 3 s</span></div>
          <div><b>${A.pct(m.completion, 0)}</b><span>de la vidéo regardée</span></div>
          <div><b>${A.pct(m.shareRate, 2)}</b><span>partages / vue</span></div>
          <div><b>${A.pct(m.saveRate, 2)}</b><span>enregistrements / vue</span></div>
          <div><b>${m.reach != null ? '×' + m.reach.toFixed(2).replace('.', ',') : '—'}</b><span>vues / abonnés</span></div>
          <div><b>${v.durationSec ? Math.round(v.durationSec) + ' s' : '—'}</b><span>durée</span></div>
          ${t ? `<div><b>${t.width}×${t.height}</b><span>format</span></div>
          <div><b>${t.cutsPerMin != null ? Math.round(t.cutsPerMin) : '—'}</b><span>changements de plan / min</span></div>` : ''}
        </div>
        ${v.history && v.history.filter((h) => h.views != null).length > 1 ? `<div class="row" style="margin-bottom:14px"><span class="muted">Évolution des vues</span>${A.spark(v.history.filter((h) => h.views != null).map((h) => h.views), 200, 36)}<small class="muted">${A.fmt(v.history.find((h) => h.views != null).views)} → ${A.fmt(v.views)}</small></div>` : ''}
        ${v.auto && v.views == null ? '<p class="muted"><small>Vidéo tout juste publiée : ses statistiques arriveront à la prochaine synchronisation automatique.</small></p>' : ''}
        ${v.auto && v.views != null && v.retention3s == null && v.avgWatchSec == null ? `<p class="muted"><small>${v.platform === 'tiktok' ? 'TikTok ne donne pas la rétention ni le temps de visionnage par API : ajoute-les à la main (bouton Modifier) pour un diagnostic complet.' : 'Rétention et temps de visionnage pas encore disponibles : ils arrivent avec les synchros suivantes.'}</small></p>` : ''}
        ${v.auto && !v.hookText ? '<p class="muted"><small>Astuce : ajoute l’accroche (bouton Modifier) pour pouvoir comparer tes accroches entre elles.</small></p>' : ''}
        <h3>${v.owner === 'moi' ? 'Pourquoi elle marche ou pas — et quoi changer' : 'Ce qui fait marcher (ou pas) cette vidéo'}</h3>
        ${r.items.length ? `<div class="diag">${r.items.map((i) => `<div class="diag-item ${i.level}"><div class="t">${A.esc(i.title)}</div>${i.detail ? `<div>${A.esc(i.detail)}</div>` : ''}${i.fix ? `<div class="fix">${A.esc(i.fix)}</div>` : ''}</div>`).join('')}</div>`
          : '<p class="muted">Ajoute au moins les vues et les interactions pour obtenir un diagnostic.</p>'}
        ${v.hookText ? `<h3 style="margin-top:16px">Accroche</h3><pre class="caption">${A.esc(v.hookText)}</pre>` : ''}
        ${v.notes ? `<h3 style="margin-top:16px">Notes</h3><p>${A.esc(v.notes)}</p>` : ''}
        <p class="muted" style="margin-top:14px"><small>Les repères sont des ordres de grandeur pour des vidéos courtes. Ils deviennent plus fiables en comparant avec tes propres vidéos et celles de ta niche (onglet « Comparer »).</small></p>`,
      actions: [
        { label: 'Supprimer', danger: true, onClick: () => { if (!A.confirm('Supprimer cette vidéo ?')) return false; A.data.videos = A.data.videos.filter((x) => x.id !== id); A.save(); A.rerender(); } },
        ...(v.owner === 'moi' ? [{ label: 'Planifier des reposts', onClick: () => { A.planReposts(v); } }] : []),
        { label: 'Modifier', onClick: () => { setTimeout(() => A.editVideo(v), 0); } },
        { label: 'Fermer', primary: true, onClick: () => true },
      ],
    });
  };

  /* ---------- liste ---------- */
  function listHTML(vids) {
    if (!vids.length) {
      return `<div class="empty">${tab === 'moi'
        ? 'Aucune vidéo pour l’instant. Ajoute une de tes vidéos avec ses statistiques pour savoir pourquoi elle marche ou pas.'
        : 'Ajoute des vidéos d’autres créateurs (ta niche, ton pays, ou d’autres pays) pour voir ce qu’ils font de différent.'}</div>`;
    }
    return `<div class="list">${vids.map((v) => {
      const r = A.diagnose(v);
      const top = r.items.find((i) => i.level === 'bad') || r.items.find((i) => i.level === 'warn');
      return `<div class="item clickable" data-id="${v.id}" tabindex="0" role="button">
        <span class="score ${A.scoreClass(r.score)}">${r.score ?? '—'}</span>
        <div class="grow">
          <div class="title">${A.esc(v.title || 'Sans titre')}</div>
          <div class="meta"><span>${A.platformLabel(v.platform)}</span><span>${A.esc(v.country || '')}</span>${v.account ? `<span>${A.esc(v.account)}</span>` : ''}<span>${A.fmt(v.views)} vues</span><span>${A.pct(r.metrics.engagement)} eng.</span>${v.auto ? '<span class="badge accent">auto</span>' : ''}${v.tech ? '<span class="badge">fichier analysé</span>' : ''}</div>
          ${top ? `<div class="meta"><span style="color:var(--${top.level === 'bad' ? 'bad' : 'warn'})">${A.esc(top.title)}</span></div>` : ''}
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  function compareHTML() {
    const p = filter.platform || 'tiktok';
    const inScope = (v) => v.platform === p && (!filter.country || v.country === filter.country);
    const mine = A.data.videos.filter((v) => v.owner === 'moi' && inScope(v));
    const others = A.data.videos.filter((v) => v.owner !== 'moi' && inScope(v));
    if (!mine.length || !others.length) {
      return `<div class="empty">Pour comparer sur ${A.platformLabel(p)}, il faut au moins une de tes vidéos et une vidéo d’un autre créateur sur cette plateforme${filter.country ? ' et ce pays' : ''}. (Actuellement : ${mine.length} à toi, ${others.length} d’autres.)</div>`;
    }
    const c = A.compare(mine, others);
    const fmtVal = (r, x) => (x == null ? '—' : r.unit === '%' ? A.pct(x, r.k === 'share' ? 2 : 1) : r.unit === 's' ? Math.round(x) + ' s' : (Math.round(x * 10) / 10).toString().replace('.', ','));
    const topOthers = [...others].sort((a, b) => (A.metrics(b).engagement || 0) * Math.log10((b.views || 1) + 1) - (A.metrics(a).engagement || 0) * Math.log10((a.views || 1) + 1));
    const formats = A.freq(topOthers.slice(0, Math.max(3, Math.ceil(topOthers.length / 2))).map((v) => v.format)).slice(0, 4);
    return `
      <div class="grid cols-2">
        <section class="card"><h2>Moi vs les autres — ${A.platformLabel(p)}</h2>
          <div class="table-wrap"><table><thead><tr><th>Indicateur</th><th>Moi (${mine.length})</th><th>Eux (${others.length})</th></tr></thead><tbody>
          ${c.rows.map((r) => {
            let cls = '';
            if (r.higherBetter && r.me != null && r.them != null) cls = r.me >= r.them ? 'good' : r.them > r.me * 1.15 ? 'bad' : 'warn';
            return `<tr><td>${r.label}</td><td>${cls ? `<span class="badge ${cls}">${fmtVal(r, r.me)}</span>` : fmtVal(r, r.me)}</td><td>${fmtVal(r, r.them)}</td></tr>`;
          }).join('')}</tbody></table></div>
        </section>
        <section class="card"><h2>Ce qu’ils font de différent</h2>
          ${c.tips.length ? `<div class="diag">${c.tips.map((t) => `<div class="diag-item warn"><div>${A.esc(t)}</div></div>`).join('')}</div>` : '<p class="muted">Pas d’écart marquant sur les indicateurs renseignés. Ajoute plus de données (rétention, durée, fichier vidéo) pour affiner.</p>'}
          ${formats.length ? `<h3 style="margin-top:14px">Formats de leurs meilleures vidéos</h3><div class="chips">${formats.map(([f, n]) => `<span class="badge accent">${A.esc(f)} · ${n}</span>`).join('')}</div>` : ''}
        </section>
      </div>
      <section class="card" style="margin-top:16px"><h2>Accroches de leurs vidéos les plus performantes</h2>
        ${topOthers.filter((v) => v.hookText).slice(0, 6).map((v) => `<div class="item" style="margin-bottom:8px"><div class="grow"><div>« ${A.esc(v.hookText)} »</div><div class="meta"><span>${A.esc(v.account || '')}</span><span>${A.fmt(v.views)} vues</span><span>${A.pct(A.metrics(v).engagement)} eng.</span></div></div></div>`).join('') || '<p class="muted">Renseigne le champ « Accroche » sur les vidéos des autres pour constituer ta bibliothèque d’accroches.</p>'}
      </section>`;
  }

  A.views.videos = {
    render(el) {
      const vids = A.data.videos
        .filter((v) => (tab === 'moi' ? v.owner === 'moi' : v.owner !== 'moi'))
        .filter((v) => !filter.platform || v.platform === filter.platform)
        .filter((v) => !filter.country || v.country === filter.country)
        .filter((v) => !filter.q || [v.title, v.account, v.hashtags, v.hookText, v.sound].join(' ').toLowerCase().includes(filter.q.toLowerCase()))
        .sort((a, b) => (b.publishedAt || b.createdAt || '').localeCompare(a.publishedAt || a.createdAt || ''));

      el.innerHTML = `
        <div class="page-head"><div><h1>Analyse vidéos</h1><p>Comprends pourquoi une vidéo marche ou pas, la tienne comme celle des autres.</p></div>
          <button class="btn primary" id="add">+ Ajouter une vidéo</button></div>
        <div class="tabs" role="tablist">
          <button data-tab="moi" class="${tab === 'moi' ? 'active' : ''}">Mes vidéos</button>
          <button data-tab="autre" class="${tab === 'autre' ? 'active' : ''}">Vidéos des autres</button>
          <button data-tab="compare" class="${tab === 'compare' ? 'active' : ''}">Comparer</button>
        </div>
        <div class="filters">
          <select id="fp">${tab === 'compare' ? '' : '<option value="">Toutes les plateformes</option>'}${A.platformOptions().map(([k, l]) => `<option value="${k}" ${(filter.platform || (tab === 'compare' ? 'tiktok' : '')) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <select id="fc"><option value="">Tous les pays</option>${A.COUNTRIES.map((c) => `<option ${filter.country === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
          ${tab !== 'compare' ? `<input id="fq" type="search" placeholder="Rechercher…" value="${A.esc(filter.q)}">` : ''}
        </div>
        <div id="content">${tab === 'compare' ? compareHTML() : listHTML(vids)}</div>`;

      el.querySelector('#add').onclick = () => A.editVideo(null);
      el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; A.rerender(); }));
      el.querySelector('#fp').onchange = (e) => { filter.platform = e.target.value; A.rerender(); };
      el.querySelector('#fc').onchange = (e) => { filter.country = e.target.value; A.rerender(); };
      const q = el.querySelector('#fq');
      if (q) q.oninput = (e) => { filter.q = e.target.value; const c = el.querySelector('#content'); c.innerHTML = ''; A.views.videos.render(el); const nq = el.querySelector('#fq'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); };
      el.querySelectorAll('.item[data-id]').forEach((it) => {
        it.onclick = () => A.openVideo(it.dataset.id);
        it.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); A.openVideo(it.dataset.id); } };
      });
      if (A.pendingOpen) { const id = A.pendingOpen; A.pendingOpen = null; tab = 'moi'; setTimeout(() => A.openVideo(id), 0); }
    },
  };
})();
