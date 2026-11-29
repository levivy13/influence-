/* Influence Lab — moteur d'analyse : diagnostic des statistiques, analyse technique
   du fichier vidéo (dans le navigateur), comparaison, tendances. */
(function () {
  const A = window.App;

  /* ---------- statistiques dérivées ---------- */
  A.metrics = (v) => {
    const views = v.views || 0;
    const inter = (v.likes || 0) + (v.comments || 0) + (v.shares || 0) + (v.saves || 0);
    return {
      engagement: views ? inter / views : null,
      likeRate: views && v.likes != null ? v.likes / views : null,
      commentRate: views && v.comments != null ? v.comments / views : null,
      shareRate: views && v.shares != null ? v.shares / views : null,
      saveRate: views && v.saves != null ? v.saves / views : null,
      completion: v.avgWatchSec && v.durationSec ? Math.min(1.5, v.avgWatchSec / v.durationSec) : null,
      reach: v.followers && views ? views / v.followers : null,
      hook: v.retention3s != null ? v.retention3s / 100 : null,
    };
  };

  /* ---------- diagnostic : pourquoi la vidéo marche (ou pas) ---------- */
  A.diagnose = (v) => {
    const P = A.PLATFORMS[v.platform] || A.PLATFORMS.tiktok;
    const B = P.bench;
    const m = A.metrics(v);
    const items = [];
    const scores = [];
    const grade = (val, [lo, hi]) => (val < lo ? 'bad' : val < hi ? 'warn' : 'good');
    const pts = { bad: 20, warn: 55, good: 90 };
    const add = (level, title, detail, fix, weight = 1) => {
      items.push({ level, title, detail, fix });
      if (weight) for (let i = 0; i < weight; i++) scores.push(pts[level]);
    };

    if (m.hook != null) {
      const g = grade(m.hook, B.hook);
      if (g === 'good') add(g, 'Accroche efficace', `${A.pct(m.hook, 0)} des gens sont encore là après 3 s.`, 'Garde ce type d’ouverture et réutilise-le.', 3);
      else add(g, g === 'bad' ? 'Accroche trop faible : les gens swipent tout de suite' : 'Accroche moyenne', `Seulement ${A.pct(m.hook, 0)} restent après 3 s (repère ${P.short} : ${A.pct(B.hook[1], 0)} et plus).`, 'Commence directement par le moment le plus fort ou le résultat final, mets un texte à l’écran dès la 1re seconde, pas de « salut » ni d’intro, bouge ou parle dès la première image.', 3);
    }
    if (m.completion != null) {
      const g = grade(m.completion, B.completion);
      if (g === 'good') add(g, 'Bonne durée de visionnage', `Les gens regardent en moyenne ${A.pct(m.completion, 0)} de la vidéo.`, 'Le rythme fonctionne : tu peux tester un format un peu plus long.', 3);
      else add(g, g === 'bad' ? 'Les gens décrochent avant la fin' : 'Visionnage moyen', `Visionnage moyen : ${A.pct(m.completion, 0)} de la vidéo (repère : ${A.pct(B.completion[1], 0)}).`, `Coupe tous les temps morts et respirations, change de plan toutes les 1 à 3 s, vise ${P.idealDur[0]}–${P.idealDur[1]} s sur ${P.short}, annonce une promesse au début (« le 3e est fou ») et termine par une boucle vers le début.`, 3);
    }
    if (m.engagement != null) {
      const g = grade(m.engagement, B.eng);
      if (g === 'good') add(g, 'Beaucoup d’interactions', `Taux d’engagement : ${A.pct(m.engagement)}.`, 'Réponds aux commentaires en vidéo pour enchaîner sur une suite.', 2);
      else add(g, 'Peu d’interactions', `Taux d’engagement : ${A.pct(m.engagement)} (repère : ${A.pct(B.eng[0])}–${A.pct(B.eng[1])}).`, 'Prends position, pose une question précise à la fin, donne une raison de commenter (« dis-moi ton choix : 1 ou 2 »), et réponds aux premiers commentaires dans l’heure.', 2);
    }
    if (m.shareRate != null) {
      const g = grade(m.shareRate, B.share);
      if (g === 'good') add(g, 'Contenu très partagé', `${A.pct(m.shareRate, 2)} des spectateurs l’ont partagé : c’est le signal le plus fort pour l’algorithme.`, 'Refais des vidéos sur ce même angle.', 2);
      else add(g, 'Peu de partages', `Taux de partage : ${A.pct(m.shareRate, 2)}.`, 'On partage ce qui fait dire « c’est tellement toi » ou « tu dois voir ça » : rends le sujet plus identifiable, plus utile ou plus drôle, et ajoute « envoie ça à… ».', 2);
    }
    if (m.saveRate != null && m.saveRate < B.save[0]) {
      add('warn', 'Peu d’enregistrements', `Taux d’enregistrement : ${A.pct(m.saveRate, 2)}.`, 'Les astuces, listes et tutos sont enregistrés : ajoute une info utile à garder et dis « enregistre pour plus tard ».', 1);
    }
    if (m.reach != null) {
      if (m.reach < 0.1) add('bad', 'La vidéo n’est presque pas sortie de ta communauté', `Vues = ${A.pct(m.reach, 0)} de tes abonnés.`, 'C’est presque toujours lié aux 3 premières secondes ou à un sujet trop flou. Teste un son tendance, un autre horaire, et des hashtags précis plutôt que #fyp.', 2);
      else if (m.reach > 1) add('good', 'Elle a dépassé ta communauté', `${A.fmt(v.views)} vues pour ${A.fmt(v.followers)} abonnés (×${(m.reach).toFixed(1).replace('.', ',')}).`, 'L’algorithme l’a poussée : analyse ce qui la rend différente et décline-la.', 2);
    }

    if (v.durationSec) {
      const [lo, hi] = P.idealDur;
      if (v.durationSec > P.maxDur) add('bad', 'Trop longue pour ce format', `${v.durationSec} s, alors que ${P.label} est limité à ${P.maxDur} s.`, 'Coupe ou fais une partie 2.', 1);
      else if (v.durationSec > hi * 1.5) add('warn', 'Plutôt longue', `${Math.round(v.durationSec)} s (zone qui marche le mieux sur ${P.short} : ${lo}–${hi} s).`, 'Si le visionnage moyen est bas, coupe pour te rapprocher de cette zone.', 1);
      else if (v.durationSec < lo * 0.6) add('warn', 'Très courte', `${Math.round(v.durationSec)} s.`, 'Très court = peu de temps de visionnage cumulé. OK pour une boucle, sinon ajoute un vrai contenu.', 0);
    }
    const nt = A.countTags(v.hashtags);
    if (nt != null && v.hashtags) {
      const [lo, hi] = P.hashtags;
      if (nt > hi + 2) add('warn', 'Trop de hashtags', `${nt} hashtags (conseillé : ${lo}–${hi}).`, 'Garde les plus précis : 1 large, 2 de ta niche, 1 de la tendance.', 1);
      const generic = A.tags(v.hashtags).filter((t) => ['#fyp', '#foryou', '#pourtoi', '#viral', '#foryoupage', '#fy', '#explore', '#trending'].includes(t));
      if (generic.length >= 2) add('warn', 'Hashtags trop génériques', generic.join(' '), 'Ils n’aident pas l’algorithme à savoir à qui montrer ta vidéo : remplace-les par des mots-clés de ton sujet.', 0);
    } else if (!v.hashtags && v.owner === 'moi') {
      add('warn', 'Pas de hashtags ni de mots-clés renseignés', '', 'Les plateformes fonctionnent aussi comme des moteurs de recherche : mets les mots que les gens taperaient dans la légende.', 0);
    }
    if (v.publishedAt) {
      const h = new Date(v.publishedAt).getHours();
      const best = A.bestHours(v.platform).hours;
      if (!best.includes(h)) add('warn', 'Horaire de publication à tester', `Publiée à ${h} h.`, `Meilleurs créneaux ${A.bestHours(v.platform).fromData ? 'd’après tes vidéos' : 'en général'} : ${best.slice(0, 4).map((x) => x + ' h').join(', ')}.`, 0);
    }
    if (!v.hookText && v.owner === 'moi') add('warn', 'Accroche non renseignée', '', 'Note la phrase ou le texte des 2 premières secondes : c’est l’élément le plus important à comparer d’une vidéo à l’autre.', 0);

    /* analyse technique du fichier */
    const t = v.tech;
    if (t) {
      const ratio = t.width / t.height;
      if (ratio > 0.62) add('bad', 'Vidéo pas en vertical 9:16', `Format ${t.width}×${t.height}.`, 'Sur TikTok, Reels, Spotlight et Shorts, une vidéo verticale plein écran prend toute la place et retient beaucoup mieux.', 2);
      if (Math.min(t.width, t.height) < 720) add('warn', 'Résolution faible', `${t.width}×${t.height}.`, 'Exporte en 1080×1920 : une image floue fait swiper.', 1);
      if (t.cutsFirst3 === 0 && t.duration > 6) add('warn', 'Aucun changement de plan dans les 3 premières secondes', '', 'Ajoute un zoom, un changement d’angle ou un texte qui apparaît pour créer du mouvement dès le début.', 1);
      if (t.cutsPerMin != null && t.cutsPerMin < 8 && t.duration > 10) add('warn', 'Montage lent', `${Math.round(t.cutsPerMin)} changements de plan par minute (environ).`, 'Les vidéos qui retiennent le mieux changent d’image toutes les 2 à 4 s (zooms, coupes, B-roll, textes).', 1);
      else if (t.cutsPerMin >= 15) add('good', 'Montage dynamique', `${Math.round(t.cutsPerMin)} changements de plan par minute.`, '', 1);
      if (t.brightness != null && t.brightness < 70) add('warn', 'Image sombre', `Luminosité moyenne ${Math.round(t.brightness)}/255.`, 'Filme face à une fenêtre ou avec une lampe devant toi ; une image lumineuse attire plus l’œil dans le fil.', 1);
      if (t.audio) {
        if (t.audio.silenceStart > 0.8) add('warn', 'Silence au début', `Le son commence à ${t.audio.silenceStart.toFixed(1).replace('.', ',')} s.`, 'Coupe le début : le son doit démarrer dès la première image.', 1);
        if (t.audio.loudnessDb < -32) add('warn', 'Son trop faible', `Niveau moyen ${Math.round(t.audio.loudnessDb)} dB.`, 'Monte le volume de la voix (vise environ −14 à −20 dB) et baisse la musique derrière.', 1);
      } else if (t.audioError) {
        add('warn', 'Son non analysé', t.audioError, '', 0);
      }
    }

    const score = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    const order = { bad: 0, warn: 1, good: 2 };
    items.sort((a, b) => order[a.level] - order[b.level]);
    return { score, items, metrics: m };
  };

  /* ---------- meilleurs horaires (appris de tes vidéos, sinon valeurs générales) ---------- */
  A.bestHours = (platform) => {
    const mine = A.data.videos.filter((v) => v.owner === 'moi' && v.platform === platform && v.publishedAt && v.views);
    if (mine.length >= 5) {
      const byHour = new Map();
      mine.forEach((v) => {
        const h = new Date(v.publishedAt).getHours();
        if (!byHour.has(h)) byHour.set(h, []);
        byHour.get(h).push(v.views);
      });
      const ranked = [...byHour.entries()].map(([h, vs]) => ({ h, avg: A.avg(vs), n: vs.length })).sort((a, b) => b.avg - a.avg);
      return { fromData: true, hours: ranked.map((r) => r.h), ranked };
    }
    return { fromData: false, hours: (A.PLATFORMS[platform] || A.PLATFORMS.tiktok).bestHours, ranked: [] };
  };

  /* ---------- comparaison moi / les autres ---------- */
  A.compare = (mine, others) => {
    const rows = [
      { k: 'duration', label: 'Durée moyenne', f: (v) => v.durationSec, unit: 's', higherBetter: null },
      { k: 'hook', label: 'Rétention à 3 s', f: (v) => A.metrics(v).hook, unit: '%', higherBetter: true },
      { k: 'completion', label: 'Visionnage moyen', f: (v) => A.metrics(v).completion, unit: '%', higherBetter: true },
      { k: 'engagement', label: 'Engagement', f: (v) => A.metrics(v).engagement, unit: '%', higherBetter: true },
      { k: 'share', label: 'Taux de partage', f: (v) => A.metrics(v).shareRate, unit: '%', higherBetter: true },
      { k: 'cuts', label: 'Changements de plan / min', f: (v) => v.tech?.cutsPerMin, unit: 'n', higherBetter: true },
      { k: 'tags', label: 'Nombre de hashtags', f: (v) => (v.hashtags ? A.countTags(v.hashtags) : null), unit: 'n', higherBetter: null },
    ].map((r) => ({ ...r, me: A.avg(mine.map(r.f)), them: A.avg(others.map(r.f)) }));

    const tips = [];
    const get = (k) => rows.find((r) => r.k === k);
    const gap = (r) => (r.me != null && r.them != null && r.me > 0 ? r.them / r.me : null);
    const g = (k) => gap(get(k));
    if (g('hook') > 1.15) tips.push('Leurs 3 premières secondes retiennent beaucoup mieux : regarde leurs accroches ci-dessous et copie la structure (pas le contenu).');
    if (g('completion') > 1.15) tips.push('Leurs vidéos sont regardées plus longtemps : rythme plus rapide, moins de temps morts.');
    if (g('engagement') > 1.2) tips.push('Ils génèrent plus d’interactions : observe comment ils terminent leurs vidéos (question, prise de position, appel à commenter).');
    if (g('share') > 1.3) tips.push('Leurs vidéos sont plus partagées : sujets plus identifiables ou plus utiles.');
    if (g('cuts') > 1.3) tips.push('Leur montage est nettement plus dynamique (plus de changements de plan).');
    const d = get('duration');
    if (d.me != null && d.them != null) {
      if (d.me > d.them * 1.3) tips.push(`Tes vidéos sont plus longues (${Math.round(d.me)} s contre ${Math.round(d.them)} s) : teste des versions plus courtes.`);
      else if (d.them > d.me * 1.3) tips.push(`Leurs vidéos sont plus longues (${Math.round(d.them)} s contre ${Math.round(d.me)} s) : ton sujet peut sûrement être plus développé.`);
    }
    return { rows, tips };
  };

  /* ---------- tendances : vitesse et statut ---------- */
  A.trendStatus = (t) => {
    const obs = [...(t.observations || [])].filter((o) => o.value != null).sort((a, b) => a.date.localeCompare(b.date));
    if (!obs.length) return { status: 'à suivre', cls: '', growth: null, last: null, obs, advice: 'Ajoute une première mesure (nombre de vidéos ou de vues).' };
    const last = obs[obs.length - 1].value;
    if (obs.length < 2) return { status: 'à suivre', cls: '', growth: null, last, obs, advice: 'Ajoute une 2e mesure dans quelques jours pour connaître sa vitesse.' };
    const a = obs[obs.length - 2], b = obs[obs.length - 1];
    const days = Math.max(1, (new Date(b.date) - new Date(a.date)) / 864e5);
    const growth = a.value > 0 ? Math.pow(b.value / a.value, 7 / days) - 1 : b.value > 0 ? 9.99 : 0;
    const peak = Math.max(...obs.map((o) => o.value));
    let status, cls, advice;
    if (b.value < peak * 0.75 || growth < -0.15) { status = 'en déclin'; cls = 'bad'; advice = 'Trop tard pour la suivre telle quelle : détourne-la ou passe à autre chose.'; }
    else if (growth >= 0.5) { status = 'émergente'; cls = 'good'; advice = 'Fonce maintenant : c’est le meilleur moment pour la reprendre, avant la saturation.'; }
    else if (growth >= 0.1) { status = 'en croissance'; cls = 'accent'; advice = 'Encore une bonne fenêtre : publie dans les prochains jours avec ta touche perso.'; }
    else { status = 'au pic'; cls = 'warn'; advice = 'Très utilisée : jouable seulement avec un angle original.'; }
    return { status, cls, growth, last, obs, advice };
  };

  /* Tendances qui montent ailleurs mais qui ne sont pas (encore) suivies dans ce pays. */
  A.importOpportunities = (country) => {
    const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
    const here = new Set(A.data.trends.filter((t) => t.country === country).map((t) => norm(t.name)));
    const out = new Map();
    A.data.trends.forEach((t) => {
      if (t.country === country || here.has(norm(t.name))) return;
      const s = A.trendStatus(t);
      if (s.status === 'émergente' || s.status === 'en croissance') {
        const key = norm(t.name);
        if (!out.has(key)) out.set(key, { trend: t, st: s, countries: [] });
        out.get(key).countries.push(t.country);
      }
    });
    return [...out.values()];
  };

  /* ---------- analyse technique d'un fichier vidéo (tout se fait en local) ---------- */
  const seek = (video, t) => new Promise((res) => {
    let done = false;
    const finish = () => { if (!done) { done = true; video.removeEventListener('seeked', finish); res(); } };
    video.addEventListener('seeked', finish);
    setTimeout(finish, 2500);
    video.currentTime = t;
  });

  A.analyzeFile = async (file, onProgress = () => {}) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true; video.preload = 'auto'; video.playsInline = true; video.src = url;
    try {
      await new Promise((res, rej) => {
        video.onloadeddata = res;
        video.onerror = () => rej(new Error('Ce format vidéo n’est pas lisible par ton navigateur (essaie un MP4).'));
      });
      const duration = video.duration, width = video.videoWidth, height = video.videoHeight;
      const cw = 64, ch = Math.max(16, Math.round((64 * height) / width));
      const canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = ch;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const times = [];
      for (let t = 0.05; t < Math.min(3, duration); t += 0.2) times.push(t);
      const step = Math.max(0.5, duration / 160);
      for (let t = 3; t < duration - 0.05; t += step) times.push(t);

      let prev = null, cutsFirst3 = 0, cutsAfter = 0, bright = 0, n = 0;
      for (let i = 0; i < times.length; i++) {
        await seek(video, times[i]);
        ctx.drawImage(video, 0, 0, cw, ch);
        const d = ctx.getImageData(0, 0, cw, ch).data;
        const g = new Float32Array(cw * ch);
        let b = 0;
        for (let p = 0, j = 0; p < d.length; p += 4, j++) { g[j] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]; b += g[j]; }
        bright += b / g.length; n++;
        if (prev) {
          let diff = 0;
          for (let j = 0; j < g.length; j++) diff += Math.abs(g[j] - prev[j]);
          diff /= g.length;
          if (diff > 26) { if (times[i] <= 3) cutsFirst3++; else cutsAfter++; }
        }
        prev = g;
        onProgress((i / times.length) * 0.75);
      }
      // Après 3 s on échantillonne moins souvent : on estime le rythme sur l'ensemble.
      const cutsTotal = cutsFirst3 + cutsAfter;
      const cutsPerMin = duration > 0 ? (cutsTotal / duration) * 60 : null;

      let audio = null, audioError = null;
      if (file.size < 250e6) {
        try {
          const buf = await file.arrayBuffer();
          const AC = window.AudioContext || window.webkitAudioContext;
          const ac = new AC();
          const ab = await ac.decodeAudioData(buf);
          ac.close();
          const data = ab.getChannelData(0), sr = ab.sampleRate, win = Math.round(sr * 0.05);
          let first = null, sumSq = 0;
          for (let i = 0; i < data.length; i += win) {
            const e = Math.min(data.length, i + win);
            let s = 0;
            for (let j = i; j < e; j++) s += data[j] * data[j];
            sumSq += s;
            if (first === null && Math.sqrt(s / (e - i)) > 0.02) first = i / sr;
          }
          audio = { silenceStart: first ?? ab.duration, loudnessDb: 20 * Math.log10(Math.sqrt(sumSq / data.length) || 1e-9) };
        } catch (e) { audioError = 'Pas de piste audio, ou format audio non lisible par le navigateur.'; }
      } else audioError = 'Fichier trop lourd pour analyser le son dans le navigateur.';
      onProgress(1);

      return {
        duration: Math.round(duration * 10) / 10, width, height,
        cutsFirst3, cutsPerMin: cutsPerMin != null ? Math.round(cutsPerMin * 10) / 10 : null,
        brightness: n ? bright / n : null, audio, audioError, fileName: file.name, analyzedAt: new Date().toISOString(),
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  /* ---------- variantes de légende ---------- */
  A.captionVariants = (caption, n = 5) => {
    const tags = caption.match(/#[\p{L}\p{N}_]+/gu) || [];
    const body = caption.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]+\n/g, '\n').trim();
    const lines = body.split('\n');
    const first = (lines[0] || '').trim().replace(/[.!]+$/, '');
    const rest = lines.slice(1).join('\n').trim();
    const lc = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
    const openers = [
      (s) => `POV : ${lc(s)}`,
      (s) => `Personne ne parle de ça 👇 ${lc(s)}`,
      (s) => `${s} (attends la fin 👀)`,
      (s) => `J’ai testé : ${lc(s)}`,
      (s) => `Tu savais ça ? ${s}`,
      (s) => `${s}… tu en penses quoi ?`,
      (s) => `Ce que j’aurais aimé savoir avant : ${lc(s)}`,
      (s) => `On en parle ? ${s}`,
      (s) => `${s} 😳`,
      (s) => `Arrête de scroller : ${lc(s)}`,
    ];
    const ctas = ['Dis-moi en commentaire 👇', 'Envoie ça à quelqu’un qui doit voir ça', 'Enregistre pour plus tard 📌', 'Abonne-toi pour la partie 2', 'Tu es team 1 ou team 2 ?', ''];
    return A.shuffle(openers).slice(0, n).map((op, i) => {
      const t = A.shuffle(tags);
      if (t.length > 3 && i % 2) t.pop();
      const cta = ctas[i % ctas.length];
      return [first ? op(first) : '', rest, cta, t.join(' ')].filter(Boolean).join('\n\n');
    });
  };
})();
