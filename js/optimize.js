/* Influence Lab — optimiser une publication avant de la poster */
(function () {
  const A = window.App;
  let state = { platform: 'tiktok', caption: '', duration: '', hook: '' };

  const GENERIC = ['#fyp', '#foryou', '#pourtoi', '#viral', '#foryoupage', '#fy', '#explore', '#trending', '#tiktok', '#reels', '#shorts'];
  const CTA = /(commente|commentaire|dis[- ]moi|abonne|follow|enregistre|sauvegarde|partage|envoie|identifie|tag|lien|clique|team|\?)/i;

  function checkPost(s) {
    const P = A.PLATFORMS[s.platform];
    const out = [];
    const tags = A.tags(s.caption);
    const text = s.caption.replace(/#[\p{L}\p{N}_]+/gu, '').trim();
    const first = text.split('\n')[0] || '';
    const add = (level, title, fix) => out.push({ level, title, fix });

    if (!s.hook) add('bad', 'Aucune accroche définie', 'Écris la phrase ou le texte à l’écran des 2 premières secondes. Formules qui marchent : résultat d’abord (« J’ai perdu 5 kg sans… »), interdit (« Ne fais jamais ça si… »), question directe, POV, chiffre précis.');
    else {
      const words = s.hook.trim().split(/\s+/).length;
      if (words > 14) add('warn', `Accroche longue (${words} mots)`, 'Elle doit se lire en moins de 2 s : vise 5 à 10 mots.');
      else add('good', 'Accroche courte et lisible', '');
      if (/^(salut|coucou|bonjour|hello|hey|yo)\b/i.test(s.hook.trim())) add('bad', 'L’accroche commence par une salutation', 'Supprime le « salut », entre directement dans le vif du sujet.');
      if (/\d/.test(s.hook)) add('good', 'Chiffre dans l’accroche', 'Les chiffres précis rendent la promesse concrète.');
    }
    if (!s.caption.trim()) add('warn', 'Légende vide', 'Les plateformes lisent la légende pour savoir à qui montrer la vidéo (et pour la recherche) : décris le sujet avec les mots que les gens taperaient.');
    else {
      if (s.caption.length > P.captionMax) add('bad', `Légende trop longue pour ${P.short} (${s.caption.length}/${P.captionMax} caractères)`, 'Raccourcis-la.');
      if (first.length > 90) add('warn', 'Première ligne trop longue', 'Seule la première ligne est visible sans cliquer : mets-y l’essentiel en moins de 90 caractères.');
      if (!CTA.test(s.caption)) add('warn', 'Pas d’appel à l’action', 'Termine par une question ou une consigne simple : « Tu es team 1 ou 2 ? », « Envoie ça à… », « Enregistre pour plus tard ».');
      else add('good', 'Appel à l’action présent', '');
      if (text.split(/\s+/).filter(Boolean).length < 4) add('warn', 'Peu de mots-clés dans la légende', 'Ajoute une phrase avec les mots-clés de ton sujet : TikTok, Instagram et YouTube sont aussi des moteurs de recherche.');
    }
    const [lo, hi] = P.hashtags;
    if (tags.length < lo) add('warn', `Peu de hashtags (${tags.length})`, `Sur ${P.short}, ${lo} à ${hi} hashtags précis aident à cibler : 1 large, 2 de niche, 1 de tendance.`);
    else if (tags.length > hi + 2) add('warn', `Trop de hashtags (${tags.length})`, `Garde-en ${lo} à ${hi}, les plus précis.`);
    else if (tags.length) add('good', `${tags.length} hashtags : bon dosage`, '');
    const gen = tags.filter((t) => GENERIC.includes(t));
    if (gen.length) add('warn', `Hashtags sans effet : ${gen.join(' ')}`, 'Ils ne disent rien du sujet de ta vidéo. Remplace-les par des hashtags de ta niche ou d’une tendance active.');
    const trendTags = A.data.trends.filter((t) => t.platform === s.platform && t.type === 'hashtag' && ['émergente', 'en croissance'].includes(A.trendStatus(t).status)).map((t) => t.name.toLowerCase());
    if (trendTags.length && !tags.some((t) => trendTags.includes(t))) add('warn', 'Aucun hashtag tendance', `Tendances en hausse que tu suis : ${trendTags.slice(0, 4).join(' ')}`);
    const dur = A.num(s.duration);
    if (dur) {
      if (dur > P.maxDur) add('bad', `Trop long pour ${P.label} (max ${P.maxDur} s)`, 'Coupe ou découpe en plusieurs parties.');
      else if (dur < P.idealDur[0] || dur > P.idealDur[1]) add('warn', `Durée ${dur} s, hors de la zone la plus efficace (${P.idealDur[0]}–${P.idealDur[1]} s)`, 'Ce n’est pas interdit, mais chaque seconde doit être justifiée.');
      else add('good', 'Durée dans la zone efficace', '');
    }
    const pts = { bad: 15, warn: 55, good: 95 };
    const score = out.length ? Math.round(A.avg(out.map((o) => pts[o.level]))) : null;
    return { items: out.sort((a, b) => ({ bad: 0, warn: 1, good: 2 }[a.level] - { bad: 0, warn: 1, good: 2 }[b.level])), score };
  }

  const CHECKLIST = [
    'Format vertical 9:16 en 1080×1920, sans bandes noires ni filigrane d’une autre appli',
    'Quelque chose bouge ou s’affiche dès la 1re image (pas d’écran fixe, pas de logo)',
    'Texte de l’accroche à l’écran pendant les 2–3 premières secondes, dans la zone sûre (pas tout en bas ni tout à droite)',
    'Sous-titres : beaucoup regardent sans le son',
    'Son tendance ou voix claire, sans silence au début',
    'Une fin qui boucle vers le début ou qui pose une question',
    'Légende avec mots-clés + appel à l’action + hashtags précis',
    'Couverture (miniature) lisible pour ton profil',
    'Être disponible 30–60 min après la publication pour répondre aux commentaires',
  ];

  A.views.optimize = {
    render(el) {
      const r = checkPost(state);
      const bh = A.bestHours(state.platform);
      el.innerHTML = `
        <div class="page-head"><div><h1>Optimiser un post</h1><p>Vérifie ta vidéo et ta légende avant de publier.</p></div></div>
        <div class="grid cols-2">
          <section class="card stack">
            <label class="field"><span>Plateforme</span><select id="p">${A.platformOptions().map(([k, l]) => `<option value="${k}" ${state.platform === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
            <label class="field"><span>Accroche (texte ou phrase des 2 premières secondes)</span><input id="hook" value="${A.esc(state.hook)}" placeholder="Ex : 3 erreurs qui ruinent tes vidéos"></label>
            <label class="field"><span>Durée de la vidéo (s)</span><input id="dur" inputmode="decimal" value="${A.esc(state.duration)}"></label>
            <label class="field"><span>Légende + hashtags</span><textarea id="cap" rows="7" placeholder="Ta légende…&#10;&#10;#hashtag1 #hashtag2">${A.esc(state.caption)}</textarea></label>
            <div class="row"><button class="btn" id="variants">Proposer d’autres légendes</button></div>
            <div id="capvars"></div>
          </section>
          <section class="card">
            <div class="row" style="margin-bottom:12px"><span class="score ${A.scoreClass(r.score)}">${r.score ?? '—'}</span><h2 style="margin:0">Vérification</h2></div>
            <div class="diag" id="diag">${r.items.map((i) => `<div class="diag-item ${i.level}"><div class="t">${A.esc(i.title)}</div>${i.fix ? `<div class="fix">${A.esc(i.fix)}</div>` : ''}</div>`).join('')}</div>
            <h3 style="margin-top:18px">Quand publier sur ${A.platformLabel(state.platform)} ?</h3>
            <p>${bh.hours.slice(0, 4).map((h) => `<span class="badge accent">${h} h</span>`).join(' ')}
              <small class="muted">${bh.fromData ? `d’après la moyenne de vues de tes vidéos (${bh.ranked.slice(0, 3).map((x) => `${x.h} h : ${A.fmt(x.avg)} vues, ${x.n} vidéo${x.n > 1 ? 's' : ''}`).join(' ; ')})` : 'repères généraux, heure locale de ton audience (ajoute au moins 5 vidéos avec date pour des horaires personnalisés)'}</small></p>
          </section>
        </div>
        <section class="card" style="margin-top:16px">
          <h2>Checklist avant publication</h2>
          <div class="stack" style="gap:8px">${CHECKLIST.map((c, i) => `<label class="row" style="gap:10px;flex-wrap:nowrap"><input type="checkbox" id="ck${i}"> <span>${A.esc(c)}</span></label>`).join('')}</div>
        </section>
        <section class="card" style="margin-top:16px">
          <h2>Repères par plateforme</h2>
          <div class="table-wrap"><table><thead><tr><th>Plateforme</th><th>Durée efficace</th><th>Durée max</th><th>Hashtags</th><th>Légende max</th></tr></thead><tbody>
          ${Object.values(A.PLATFORMS).map((p) => `<tr><td>${p.label}</td><td>${p.idealDur[0]}–${p.idealDur[1]} s</td><td>${p.maxDur} s</td><td>${p.hashtags[0]}–${p.hashtags[1]}</td><td>${p.captionMax}</td></tr>`).join('')}
          </tbody></table></div>
          <p class="muted" style="margin-top:8px"><small>Ordres de grandeur indicatifs : les limites et les algorithmes changent souvent. Pour YouTube Shorts, la « légende » correspond au titre.</small></p>
        </section>`;

      const update = () => {
        state.platform = el.querySelector('#p').value;
        state.hook = el.querySelector('#hook').value;
        state.duration = el.querySelector('#dur').value;
        state.caption = el.querySelector('#cap').value;
      };
      const refreshDiag = () => {
        update();
        const rr = checkPost(state);
        el.querySelector('#diag').innerHTML = rr.items.map((i) => `<div class="diag-item ${i.level}"><div class="t">${A.esc(i.title)}</div>${i.fix ? `<div class="fix">${A.esc(i.fix)}</div>` : ''}</div>`).join('');
        const sc = el.querySelector('.score');
        sc.textContent = rr.score ?? '—';
        sc.className = 'score ' + A.scoreClass(rr.score);
      };
      ['#hook', '#dur', '#cap'].forEach((s) => (el.querySelector(s).oninput = refreshDiag));
      el.querySelector('#p').onchange = () => { update(); A.rerender(); };
      el.querySelector('#variants').onclick = () => {
        update();
        if (!state.caption.trim()) { A.toast('Écris d’abord une légende'); return; }
        const vars = A.captionVariants(state.caption, 5);
        el.querySelector('#capvars').innerHTML = `<h3>Variantes</h3><div class="stack" style="gap:8px">${vars.map((v, i) => `<div><pre class="caption">${A.esc(v)}</pre><button class="btn small" data-copy="${i}" style="margin-top:4px">Copier</button> <button class="btn small" data-use="${i}" style="margin-top:4px">Utiliser</button></div>`).join('')}</div>`;
        el.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = () => navigator.clipboard?.writeText(vars[b.dataset.copy]).then(() => A.toast('Copié'), () => A.toast('Copie impossible'))));
        el.querySelectorAll('[data-use]').forEach((b) => (b.onclick = () => { el.querySelector('#cap').value = vars[b.dataset.use]; refreshDiag(); }));
      };
    },
  };
})();
