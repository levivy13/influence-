/* Influence Lab — publication automatique (nécessite le serveur : dossier server/) */
(function () {
  const A = window.App;
  let timer = null;

  const STATUS_CLS = {
    'à générer': '', 'génération': 'accent', 'prêt': 'accent', 'publication': 'accent', 'publié': 'good',
    'à poster à la main': 'warn', 'compte non connecté': 'warn', 'à vérifier': 'warn', 'échec': 'bad', 'annulé': '',
  };

  async function api(path, opts = {}) {
    const res = await fetch(path, opts);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || res.statusText);
    return body;
  }

  function offlineHTML() {
    return `
      <div class="page-head"><div><h1>Publication auto</h1><p>Poste une vidéo une fois : le serveur crée les variantes et publie sur tes réseaux.</p></div></div>
      <section class="card stack">
        <h2>Lance le serveur pour utiliser cette page</h2>
        <p>La publication automatique a besoin d’un petit programme qui tourne sur ton ordinateur (il fait le montage avec ffmpeg et parle aux API de TikTok, Instagram et YouTube).</p>
        <ol>
          <li>Installe <a href="https://nodejs.org" target="_blank" rel="noopener">Node.js</a> et ffmpeg (Mac : <code>brew install ffmpeg</code> · Windows : <code>winget install ffmpeg</code>).</li>
          <li>Dans un terminal : <code>cd server</code>, puis <code>npm install</code>, puis <code>npm start</code>.</li>
          <li>Ouvre <a href="http://localhost:3000/#/auto">http://localhost:3000/#/auto</a>.</li>
        </ol>
        <p class="muted">Le guide complet (création des clés développeur pour chaque plateforme) est dans <code>server/README.md</code>.</p>
      </section>`;
  }

  function accountsHTML(st) {
    return `<div class="list">${st.platforms.map((p) => `
      <div class="item">
        <div class="grow"><div class="title">${A.esc(p.label)}</div>
          <div class="meta">${p.manual ? '<span class="badge warn">pas d’API : publication manuelle assistée</span>'
            : p.account ? `<span class="badge good">connecté</span><span>${A.esc(p.account.name || '')}</span>`
            : p.configured ? '<span class="badge">non connecté</span>' : '<span class="badge bad">clés manquantes dans server/.env</span>'}</div>
          ${!p.manual && !p.configured ? `<div class="meta"><span>Adresse de retour à déclarer : <code>${A.esc(p.redirectUri)}</code></span></div>` : ''}
        </div>
        ${p.manual ? '' : p.account ? `<button class="btn small" data-disc="${p.id}">Déconnecter</button>` : p.configured ? `<a class="btn small primary" href="/auth/${p.id}">Connecter</a>` : ''}
      </div>`).join('')}</div>`;
  }

  function formHTML(st) {
    const start = new Date(Date.now() + 10 * 60e3);
    return `<form id="camp" class="stack">
      <label class="field"><span>Vidéo</span><input type="file" name="video" accept="video/*" required></label>
      <label class="field"><span>Titre <small>(utilisé pour YouTube)</small></span><input name="title" placeholder="Ex : Ma routine du matin"></label>
      <label class="field"><span>Légende + hashtags</span><textarea name="caption" rows="4" placeholder="Ta légende…&#10;#hashtag #niche"></textarea></label>
      <label class="field"><span>Accroches à écrire sur la vidéo <small>(une par ligne, utilisées à tour de rôle pour chaque variante)</small></span>
        <textarea name="hooks" rows="4" placeholder="Personne ne m’a cru…&#10;Je n’aurais jamais dû tester ça&#10;Attends la fin 👀"></textarea></label>
      <div class="field"><span>Plateformes</span><div class="row">${st.platforms.map((p) => `<label class="row" style="gap:6px"><input type="checkbox" name="platforms" value="${p.id}" ${p.account || p.manual || st.dryRun ? 'checked' : ''}> ${A.esc(p.label)}</label>`).join('')}</div></div>
      <div class="form-grid">
        <label class="field"><span>Nombre de publications par plateforme</span><input name="rounds" type="number" min="1" max="10" value="3"></label>
        <label class="field"><span>Jours entre deux reposts</span><input name="spacingDays" type="number" min="1" max="90" value="7"></label>
        <label class="field"><span>Première publication</span><input name="startAt" type="datetime-local" value="${A.localDT(start)}"></label>
        <label class="field"><span>Visibilité</span><select name="privacy"><option value="public">Publique</option><option value="private">Privée (pour tester)</option></select></label>
      </div>
      <label class="row" style="gap:8px;flex-wrap:nowrap"><input type="checkbox" name="originalFirst" checked> Première publication sans modification (juste mise au format 9:16)</label>
      <label class="row" style="gap:8px;flex-wrap:nowrap"><input type="checkbox" name="allowMirror"> Autoriser l’effet miroir (évite-le s’il y a du texte ou un logo dans la vidéo)</label>
      <div class="callout neutral"><small>Chaque publication reçoit sa propre variante : début et fin coupés, recadrage, vitesse, couleurs, nouvelle accroche à l’écran et nouvelle légende. Les modifications sont plus fortes à chaque repost. Les plateformes font évoluer leurs détections : ces changements réduisent le risque mais ne le suppriment pas. Les reposts les plus sûrs ont une vraie nouvelle accroche et sont bien espacés.</small></div>
      <div class="row"><button class="btn primary" type="submit">Créer les variantes et planifier</button><span id="campmsg" class="muted"></span></div>
      <div class="progress" id="upbar" style="display:none"><div></div></div>
    </form>`;
  }

  function jobRow(j) {
    const label = A.platformLabel(j.platform);
    const actions = [];
    if (j.file) actions.push(`<a class="btn small" href="/media/${A.esc(j.file)}" target="_blank" rel="noopener">Voir</a>`);
    if (j.file && j.status === 'à poster à la main') actions.push(`<a class="btn small" href="/media/${A.esc(j.file)}" download>Télécharger</a>`, `<button class="btn small" data-copy="${j.id}">Copier la légende</button>`, `<button class="btn small primary" data-job="${j.id}" data-a="done">C’est posté</button>`);
    if (['prêt', 'compte non connecté'].includes(j.status)) actions.push(`<button class="btn small" data-job="${j.id}" data-a="now">Publier maintenant</button>`);
    if (['échec', 'à vérifier'].includes(j.status)) actions.push(`<button class="btn small" data-job="${j.id}" data-a="retry">Relancer</button>`);
    if (j.status === 'à vérifier') actions.push(`<button class="btn small" data-job="${j.id}" data-a="done">C’est publié</button>`);
    if (!['publié', 'annulé', 'publication'].includes(j.status)) actions.push(`<button class="btn small danger" data-job="${j.id}" data-a="cancel">Annuler</button>`);
    const p = j.params || {};
    const changes = j.variantKey === 'original' ? 'original (format 9:16)' : [p.hook ? `accroche « ${p.hook} »` : null, `coupe ${p.trimStart}s`, `zoom ×${p.zoom}`, `vitesse ×${p.speed}`, p.mirror ? 'miroir' : null].filter(Boolean).join(' · ');
    return `<div class="item" style="align-items:flex-start">
      <div class="grow">
        <div class="title">${label} — publication ${j.round + 1}</div>
        <div class="meta"><span class="badge ${STATUS_CLS[j.status] || ''}">${A.esc(j.status)}</span><span>${A.dateFR(j.scheduledAt, true)}</span>${j.url ? `<a href="${A.esc(j.url)}" target="_blank" rel="noopener">voir le post ↗</a>` : ''}</div>
        <div class="meta"><span>${A.esc(changes)}</span></div>
        ${j.note ? `<div class="meta"><span>${A.esc(j.note)}</span></div>` : ''}
        ${j.error ? `<div class="meta"><span style="color:var(--bad)">${A.esc(j.error)}</span></div>` : ''}
        <div class="row" style="margin-top:6px">${actions.join('')}</div>
      </div></div>`;
  }

  function campaignsHTML(camps) {
    if (!camps.length) return '<div class="empty">Aucune campagne. Envoie ta première vidéo ci-dessus.</div>';
    return camps.map((c) => {
      const done = c.jobs.filter((j) => j.status === 'publié').length;
      return `<section class="card" style="margin-bottom:16px">
        <div class="row" style="margin-bottom:10px"><h3 style="margin:0">${A.esc(c.title)}</h3><span class="badge">${done}/${c.jobs.length} publiées</span>
          <span class="spacer"></span><button class="btn small danger" data-del="${c.id}">Supprimer</button></div>
        <div class="list">${c.jobs.map(jobRow).join('')}</div>
      </section>`;
    }).join('');
  }

  A.views.auto = {
    async render(el) {
      clearInterval(timer);
      el.innerHTML = '<p class="muted">Connexion au serveur…</p>';
      let st;
      try {
        if (location.protocol === 'file:') throw new Error('file');
        st = await api('/api/status');
      } catch (e) { el.innerHTML = offlineHTML(); return; }
      if (A.currentView !== 'auto') return;
      const params = new URLSearchParams(location.hash.split('?')[1] || '');
      if (params.get('connected')) A.toast('Compte connecté ✔');
      if (params.get('error')) A.toast('Erreur : ' + params.get('error'));
      if (params.toString()) history.replaceState(null, '', '#/auto');

      el.innerHTML = `
        <div class="page-head"><div><h1>Publication auto</h1><p>Envoie une vidéo une fois : le serveur crée une variante différente pour chaque publication et la poste à l’heure prévue.</p></div></div>
        ${st.dryRun ? '<div class="callout" style="margin-bottom:16px"><b>Mode test :</b> tout fonctionne (variantes, planning) mais rien n’est réellement publié. Arrête le serveur et relance-le avec <code>npm start</code> pour publier pour de vrai.</div>' : ''}
        ${!st.tools.ffmpeg ? `<div class="callout" style="margin-bottom:16px;background:var(--bad-bg)"><b>ffmpeg introuvable :</b> installe-le pour créer les variantes. ${A.esc(st.tools.error || '')}</div>` : ''}
        ${!st.tools.font ? '<div class="callout" style="margin-bottom:16px">Aucune police trouvée : les accroches ne seront pas écrites sur la vidéo. Indique un fichier .ttf dans <code>FONT_FILE</code> (server/.env).</div>' : ''}
        <div class="grid cols-2">
          <section class="card"><h2>Nouvelle vidéo à publier</h2>${formHTML(st)}</section>
          <section class="stack"><div class="card"><h2>Mes comptes</h2>${accountsHTML(st)}
            <p class="muted" style="margin-top:12px"><small>Le serveur doit rester allumé pour publier à l’heure prévue. Les publications manquées partent dès qu’il redémarre.</small></p></div>
            <div class="card"><h2>Analyse automatique</h2>
              <p class="muted">Toutes les ${st.syncEveryMin} min, le serveur récupère les vidéos que tu as publiées (même depuis ton téléphone) et leurs statistiques. Elles apparaissent analysées dans « Analyse vidéos », sans rien remplir.</p>
              <div class="list" style="margin-bottom:10px">${st.platforms.map((p) => `<div class="item"><div class="grow"><div class="title">${A.esc(p.label)}</div><div class="meta">${
                !p.canSync ? '<span>pas d’API : ajoute ces vidéos à la main</span>'
                : !p.account ? '<span>connecte le compte pour activer</span>'
                : p.sync ? `<span>dernière synchro ${A.dateFR(p.sync.at, true)}</span>${p.sync.count != null ? `<span>${p.sync.count} vidéo${p.sync.count > 1 ? 's' : ''}</span>` : ''}${p.sync.error ? `<span style="color:var(--bad)">${A.esc(p.sync.error)}</span>` : ''}`
                : '<span>en attente de la première synchro</span>'}</div></div></div>`).join('')}</div>
              <div class="row"><button class="btn" id="syncnow">Synchroniser maintenant</button><span class="muted" id="syncmsg">${st.videoCount} vidéo${st.videoCount > 1 ? 's' : ''} suivie${st.videoCount > 1 ? 's' : ''}</span></div>
            </div></section>
        </div>
        <h2 style="margin-top:24px">Campagnes</h2>
        <div id="camps"><p class="muted">Chargement…</p></div>`;

      const campsEl = el.querySelector('#camps');
      let camps = [];
      let last = '';
      const refresh = async () => {
        try { camps = await api('/api/campaigns'); } catch (e) { return; }
        if (A.currentView !== 'auto') { clearInterval(timer); return; }
        const html = campaignsHTML(camps);
        if (html !== last) { campsEl.innerHTML = html; last = html; } // ne redessine que si quelque chose a changé
      };
      // Un seul gestionnaire de clics (délégation) : les clics marchent même si la liste vient d'être redessinée.
      campsEl.onclick = async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        try {
          if (b.dataset.job) { b.disabled = true; await api(`/api/jobs/${b.dataset.job}/${b.dataset.a}`, { method: 'POST' }); if (b.dataset.a === 'now') A.toast('Publication lancée (moins de 15 s)'); }
          else if (b.dataset.copy) {
            const j = camps.flatMap((c) => c.jobs).find((x) => x.id === b.dataset.copy);
            await navigator.clipboard.writeText(j.caption || '');
            A.toast('Légende copiée');
            return;
          } else if (b.dataset.del) {
            if (!A.confirm('Supprimer cette campagne et ses variantes ? Les posts déjà publiés restent en ligne.')) return;
            await api('/api/campaigns/' + b.dataset.del, { method: 'DELETE' });
          }
          refresh();
        } catch (err) { A.toast(err.message || 'Action impossible'); b.disabled = false; }
      };
      refresh();
      timer = setInterval(refresh, 5000);

      el.querySelector('#syncnow').onclick = async (e) => {
        e.target.disabled = true;
        el.querySelector('#syncmsg').textContent = 'Synchronisation…';
        try {
          const r = await api('/api/sync', { method: 'POST' });
          await A.pullServerVideos();
          el.querySelector('#syncmsg').textContent = r.busy ? 'Une synchro est déjà en cours' : `${r.videoCount} vidéos suivies, ${r.added} nouvelle${r.added > 1 ? 's' : ''}`;
        } catch (err) { el.querySelector('#syncmsg').textContent = err.message; }
        e.target.disabled = false;
      };
      el.querySelectorAll('[data-disc]').forEach((b) => (b.onclick = async () => { await api(`/api/accounts/${b.dataset.disc}/disconnect`, { method: 'POST' }); A.rerender(); }));

      const form = el.querySelector('#camp');
      form.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        fd.set('originalFirst', form.originalFirst.checked ? 'true' : 'false');
        fd.set('allowMirror', form.allowMirror.checked ? 'true' : 'false');
        if (fd.get('startAt')) fd.set('startAt', new Date(fd.get('startAt')).toISOString());
        if (!fd.getAll('platforms').length) { A.toast('Choisis au moins une plateforme'); return; }
        const msg = el.querySelector('#campmsg'), bar = el.querySelector('#upbar');
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true; bar.style.display = 'block'; msg.textContent = 'Envoi de la vidéo…';
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/campaigns');
        xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) bar.firstElementChild.style.width = Math.round((ev.loaded / ev.total) * 100) + '%'; };
        xhr.onload = () => {
          btn.disabled = false; bar.style.display = 'none';
          let body = {};
          try { body = JSON.parse(xhr.responseText); } catch (err) { /* ignore */ }
          if (xhr.status >= 400) { msg.textContent = body.error || 'Erreur'; return; }
          msg.textContent = 'Campagne créée : les variantes sont en cours de création.';
          form.reset();
          refresh();
        };
        xhr.onerror = () => { btn.disabled = false; msg.textContent = 'Le serveur ne répond pas.'; };
        xhr.send(fd);
      };
    },
  };
})();
