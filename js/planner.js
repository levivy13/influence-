/* Influence Lab — planning des publications, recyclage automatique et rappels */
(function () {
  const A = window.App;

  /* Prochain créneau à partir d'une date, sur une des meilleures heures de la plateforme. */
  function slot(platform, daysFromNow) {
    const d = new Date();
    d.setDate(d.getDate() + daysFromNow);
    const h = A.bestHours(platform).hours[0] ?? 19;
    d.setHours(h, 0, 0, 0);
    return A.localDT(d);
  }

  /* Plan de recyclage : publier sur les autres plateformes, puis reposter en variante. */
  A.planReposts = (v) => {
    const others = Object.keys(A.PLATFORMS).filter((p) => p !== v.platform);
    const plan = [
      ...others.map((p, i) => ({ platform: p, datetime: slot(p, i + 1), title: `${v.title || 'Vidéo'} → ${A.PLATFORMS[p].short}`, note: 'Republier sur une autre plateforme (sans filigrane). Adapte la légende.' })),
      { platform: v.platform, datetime: slot(v.platform, 14), title: `Repost variante : ${v.title || 'vidéo'}`, note: 'Variante : nouvelle accroche + nouveau début (onglet Variantes).' },
      { platform: v.platform, datetime: slot(v.platform, 45), title: `Repost variante 2 : ${v.title || 'vidéo'}`, note: 'Autre angle ou autre accroche ; vérifie les tendances du moment.' },
    ];
    A.dialog({
      title: 'Plan de recyclage',
      body: `<p class="muted">Proposition pour « ${A.esc(v.title || 'cette vidéo')} ». Décoche ce que tu ne veux pas.</p>
        <div class="list">${plan.map((p, i) => `<label class="item" style="cursor:pointer"><input type="checkbox" data-i="${i}" checked>
          <div class="grow"><div class="title">${A.esc(p.title)}</div><div class="meta"><span>${A.dateFR(p.datetime, true)}</span><span>${A.esc(p.note)}</span></div></div></label>`).join('')}</div>`,
      actions: [
        { label: 'Annuler', onClick: () => true },
        {
          label: 'Ajouter au planning', primary: true,
          onClick: (d) => {
            let n = 0;
            d.querySelectorAll('[data-i]').forEach((c) => {
              if (!c.checked) return;
              const p = plan[+c.dataset.i];
              A.data.schedule.push({ id: A.uid(), ...p, status: 'à faire', repost: true, videoId: v.id });
              n++;
            });
            A.save();
            A.toast(`${n} publication${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''} au planning`);
            if (A.currentView === 'planner') A.rerender();
          },
        },
      ],
    });
  };

  const FIELDS = () => [
    { name: 'title', label: 'Titre', wide: true },
    { name: 'platform', label: 'Plateforme', type: 'select', options: A.platformOptions() },
    { name: 'datetime', label: 'Date et heure', type: 'datetime-local' },
    { name: 'status', label: 'Statut', type: 'select', options: ['idée', 'à faire', 'prêt', 'publié'] },
    { name: 'note', label: 'Notes / légende prévue', type: 'textarea', rows: 3, wide: true },
  ];

  function editPost(existing) {
    const fields = FIELDS();
    A.dialog({
      title: existing ? 'Modifier la publication' : 'Planifier une publication',
      body: A.formHTML(fields, existing || { datetime: slot('tiktok', 1), status: 'à faire', platform: 'tiktok' }),
      actions: [
        ...(existing ? [{ label: 'Supprimer', danger: true, onClick: () => { A.data.schedule = A.data.schedule.filter((s) => s !== existing); A.save(); A.rerender(); } }] : []),
        { label: 'Annuler', onClick: () => true },
        {
          label: 'Enregistrer', primary: true,
          onClick: (d) => {
            const vals = A.readForm(d, fields);
            if (!vals.title || !vals.datetime) { A.toast('Titre et date obligatoires'); return false; }
            if (existing) { Object.assign(existing, vals); delete existing.notified; } else A.data.schedule.push({ id: A.uid(), ...vals });
            A.save(); A.rerender();
          },
        },
      ],
    });
  }

  /* Export calendrier (.ics) avec rappel 15 min avant : fonctionne avec Google Agenda, Apple Calendrier, Outlook. */
  function exportICS() {
    const items = A.data.schedule.filter((s) => s.status !== 'publié' && s.datetime);
    if (!items.length) { A.toast('Rien à exporter'); return; }
    const dt = (s) => s.replace(/[-:]/g, '').slice(0, 13) + '00';
    const escI = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Influence Lab//FR', 'CALSCALE:GREGORIAN'];
    items.forEach((s) => {
      lines.push('BEGIN:VEVENT', `UID:${s.id}@influence-lab`, `DTSTAMP:${stamp}`, `DTSTART:${dt(s.datetime)}`, 'DURATION:PT15M',
        `SUMMARY:${escI(`[${A.PLATFORMS[s.platform]?.short || s.platform}] ${s.title}`)}`, `DESCRIPTION:${escI(s.note)}`,
        'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', `DESCRIPTION:${escI('Publier : ' + s.title)}`, 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    A.download('planning-influence.ics', lines.join('\r\n'), 'text/calendar');
  }

  /* Rappels navigateur tant que l'appli est ouverte. */
  function checkReminders() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const now = Date.now();
    let changed = false;
    A.data.schedule.forEach((s) => {
      if (s.status === 'publié' || s.notified || !s.datetime) return;
      const t = new Date(s.datetime).getTime();
      if (t - now <= 10 * 60e3 && now - t < 6 * 3600e3) {
        try { new Notification('C’est l’heure de publier', { body: `[${A.PLATFORMS[s.platform]?.short || ''}] ${s.title}` }); } catch (e) {}
        s.notified = true; changed = true;
      }
    });
    if (changed) A.save();
  }
  setInterval(checkReminders, 30e3);
  document.addEventListener('DOMContentLoaded', () => setTimeout(checkReminders, 2000));

  A.views.planner = {
    render(el) {
      const items = [...A.data.schedule].sort((a, b) => (a.datetime || '').localeCompare(b.datetime || ''));
      const upcoming = items.filter((s) => s.status !== 'publié');
      const done = items.filter((s) => s.status === 'publié').reverse().slice(0, 20);
      const groups = new Map();
      upcoming.forEach((s) => { const k = (s.datetime || '').slice(0, 10); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); });
      const mine = A.data.videos.filter((v) => v.owner === 'moi');
      const notifState = !('Notification' in window) ? 'indisponible' : Notification.permission;

      const row = (s) => `<div class="item clickable" data-id="${s.id}">
        <input type="checkbox" data-done="${s.id}" ${s.status === 'publié' ? 'checked' : ''} aria-label="Marquer comme publié" onclick="event.stopPropagation()">
        <div class="grow"><div class="title">${A.esc(s.title)}</div>
        <div class="meta"><span>${s.datetime ? new Date(s.datetime).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''}</span><span>${A.platformLabel(s.platform)}</span><span class="badge">${A.esc(s.status || '')}</span>${s.repost ? '<span class="badge accent">repost</span>' : ''}${s.datetime && new Date(s.datetime) < new Date() && s.status !== 'publié' ? '<span class="badge bad">en retard</span>' : ''}</div>
        ${s.note ? `<div class="meta"><span>${A.esc(s.note)}</span></div>` : ''}</div></div>`;

      el.innerHTML = `
        <div class="page-head"><div><h1>Planning</h1><p>Organise tes publications et le recyclage de tes vidéos.</p></div>
          <div class="row"><button class="btn" id="ics">Exporter vers mon agenda</button><button class="btn primary" id="add">+ Planifier</button></div></div>

        <div class="grid cols-2" style="margin-bottom:16px">
          <section class="card">
            <h2>Recycler une vidéo</h2>
            <p class="muted">Crée automatiquement un plan : republication sur les autres plateformes, puis reposts en variante à J+14 et J+45, aux meilleurs horaires.</p>
            ${mine.length ? `<div class="row"><select id="recycle" style="flex:1;min-width:0">${mine.map((v) => `<option value="${v.id}">${A.esc(v.title || 'Sans titre')} — ${A.platformLabel(v.platform)}</option>`).join('')}</select><button class="btn primary" id="go">Créer le plan</button></div>`
              : '<p class="muted">Ajoute d’abord tes vidéos dans <a href="#/videos">Analyse vidéos</a>.</p>'}
          </section>
          <section class="card">
            <h2>Rappels</h2>
            <p class="muted">Notification 10 min avant chaque publication, tant que l’appli est ouverte. Pour des rappels même appli fermée, exporte le planning vers ton agenda (rappel 15 min avant).</p>
            <button class="btn" id="notif" ${notifState !== 'default' ? 'disabled' : ''}>${notifState === 'granted' ? 'Notifications activées ✔' : notifState === 'denied' ? 'Notifications bloquées par le navigateur' : notifState === 'indisponible' ? 'Notifications indisponibles' : 'Activer les notifications'}</button>
          </section>
        </div>

        <h2>À venir</h2>
        ${groups.size ? [...groups.entries()].map(([day, list]) => `<h3 style="margin-top:14px;text-transform:capitalize">${day ? new Date(day + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Sans date'}</h3><div class="list">${list.map(row).join('')}</div>`).join('')
          : '<div class="empty">Aucune publication prévue.</div>'}
        ${done.length ? `<h2 style="margin-top:24px">Publié récemment</h2><div class="list">${done.map(row).join('')}</div>` : ''}

        <section class="card" style="margin-top:24px">
          <h2>Publication automatique : ce qui est possible</h2>
          <p>Ce planning sert d’aide-mémoire. Pour publier automatiquement, avec une variante différente à chaque fois, utilise la page <a href="#/auto">Publication auto</a> (avec le serveur du dossier <code>server/</code>). Ce que permet chaque plateforme :</p>
          <div class="table-wrap"><table><thead><tr><th>Plateforme</th><th>Publication auto</th><th>Conditions</th></tr></thead><tbody>
            <tr><td>YouTube Shorts</td><td><span class="badge good">possible</span></td><td>YouTube Data API (envoi de vidéos), compte Google, projet Google Cloud.</td></tr>
            <tr><td>Instagram Reels</td><td><span class="badge good">possible</span></td><td>API Instagram (Graph API), compte professionnel ou créateur relié à une page Facebook, appli Meta validée.</td></tr>
            <tr><td>TikTok</td><td><span class="badge warn">sous conditions</span></td><td>Content Posting API : appli développeur TikTok à faire valider par TikTok.</td></tr>
            <tr><td>Snapchat</td><td><span class="badge bad">très limité</span></td><td>Pas d’API publique ouverte pour publier sur Spotlight : publication manuelle.</td></tr>
          </tbody></table></div>
          <p class="muted" style="margin-top:8px">En attendant, les outils officiels permettent déjà de programmer : Meta Business Suite (Instagram), YouTube Studio (programmation), et la programmation de TikTok sur ordinateur.</p>
        </section>`;

      el.querySelector('#add').onclick = () => editPost(null);
      el.querySelector('#ics').onclick = exportICS;
      const go = el.querySelector('#go');
      if (go) go.onclick = () => A.planReposts(A.data.videos.find((v) => v.id === el.querySelector('#recycle').value));
      el.querySelector('#notif').onclick = async () => { try { await Notification.requestPermission(); } catch (e) {} A.rerender(); };
      el.querySelectorAll('.item[data-id]').forEach((it) => (it.onclick = () => editPost(A.data.schedule.find((s) => s.id === it.dataset.id))));
      el.querySelectorAll('[data-done]').forEach((c) => (c.onchange = () => {
        const s = A.data.schedule.find((x) => x.id === c.dataset.done);
        s.status = c.checked ? 'publié' : 'à faire';
        A.save(); A.rerender();
      }));
    },
  };
})();
