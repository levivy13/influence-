/* Influence Lab — créer des variantes d'une vidéo pour la reposter.
   Tout le traitement se fait dans le navigateur (canvas + MediaRecorder), rien n'est envoyé. */
(function () {
  const A = window.App;
  let file = null, fileURL = null;
  const results = [];
  const DEFAULTS = { mirror: false, zoom: 1, offsetX: 0, offsetY: 0, speed: 1, brightness: 1, contrast: 1, saturate: 1, hue: 0, trimStart: 0, trimEnd: 0, text: '', textDuration: 3, border: 0, borderColor: '#000000' };
  let opts = { ...DEFAULTS };

  const SLIDERS = [
    ['zoom', 'Zoom', 1, 1.25, 0.01, (v) => '×' + v.toFixed(2)],
    ['offsetX', 'Décalage horizontal', -0.06, 0.06, 0.005, (v) => Math.round(v * 100) + ' %'],
    ['speed', 'Vitesse', 0.85, 1.15, 0.01, (v) => '×' + v.toFixed(2)],
    ['brightness', 'Luminosité', 0.8, 1.25, 0.01, (v) => Math.round(v * 100) + ' %'],
    ['contrast', 'Contraste', 0.8, 1.3, 0.01, (v) => Math.round(v * 100) + ' %'],
    ['saturate', 'Saturation', 0.6, 1.5, 0.01, (v) => Math.round(v * 100) + ' %'],
    ['hue', 'Teinte', -15, 15, 1, (v) => v + '°'],
    ['trimStart', 'Couper au début', 0, 3, 0.1, (v) => v.toFixed(1) + ' s'],
    ['trimEnd', 'Couper à la fin', 0, 3, 0.1, (v) => v.toFixed(1) + ' s'],
    ['border', 'Cadre', 0, 0.08, 0.005, (v) => Math.round(v * 100) + ' %'],
  ];

  A.randomVariant = () => ({
    ...DEFAULTS,
    mirror: Math.random() < 0.5,
    zoom: +A.rand(1.04, 1.12).toFixed(2),
    offsetX: +A.rand(-0.02, 0.02).toFixed(3),
    offsetY: +A.rand(-0.015, 0.015).toFixed(3),
    speed: +A.rand(0.96, 1.05).toFixed(2),
    brightness: +A.rand(0.96, 1.08).toFixed(2),
    contrast: +A.rand(0.97, 1.1).toFixed(2),
    saturate: +A.rand(0.92, 1.2).toFixed(2),
    hue: Math.round(A.rand(-5, 5)),
    trimStart: +A.rand(0, 0.4).toFixed(1),
    trimEnd: +A.rand(0, 0.3).toFixed(1),
    text: opts.text,
    textDuration: opts.textDuration,
  });

  function wrapText(ctx, text, maxW) {
    const words = text.split(/\s+/), lines = [];
    let line = '';
    words.forEach((w) => {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  A.drawFrame = (ctx, video, o, W, H, t) => {
    ctx.save();
    ctx.fillStyle = o.borderColor || '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.filter = `brightness(${o.brightness}) contrast(${o.contrast}) saturate(${o.saturate}) hue-rotate(${o.hue}deg)`;
    const pad = (o.border || 0) * W;
    ctx.beginPath(); ctx.rect(pad, pad, W - 2 * pad, H - 2 * pad); ctx.clip();
    ctx.translate(W / 2 + o.offsetX * W, H / 2 + (o.offsetY || 0) * H);
    if (o.mirror) ctx.scale(-1, 1);
    ctx.scale(o.zoom, o.zoom);
    const dw = W - 2 * pad, dh = H - 2 * pad;
    ctx.drawImage(video, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    if (o.text && t <= (o.textDuration || 3)) {
      ctx.save();
      const size = Math.round(W * 0.065);
      ctx.font = `800 ${size}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.18;
      ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.fillStyle = '#fff';
      wrapText(ctx, o.text, W * 0.84).forEach((l, i) => {
        const y = H * 0.16 + i * size * 1.2;
        ctx.strokeText(l, W / 2, y); ctx.fillText(l, W / 2, y);
      });
      ctx.restore();
    }
  };

  function pickMime() {
    const c = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return c.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }

  /* Réencode la vidéo avec les réglages, en temps réel. */
  A.renderVariant = (srcFile, o, onProgress = () => {}) => new Promise((resolve, reject) => {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { reject(new Error('Ton navigateur ne permet pas l’export vidéo. Utilise Chrome, Edge ou Firefox sur ordinateur.')); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    const url = URL.createObjectURL(srcFile);
    const video = document.createElement('video');
    video.src = url; video.playsInline = true; video.preload = 'auto'; video.crossOrigin = 'anonymous';
    const cleanup = () => { try { ac.close(); } catch (e) {} URL.revokeObjectURL(url); };
    video.onerror = () => { cleanup(); reject(new Error('Vidéo illisible par le navigateur (essaie un MP4).')); };
    video.onloadedmetadata = async () => {
      try {
        const scale = Math.min(1, 1920 / Math.max(video.videoWidth, video.videoHeight));
        const W = Math.round((video.videoWidth * scale) / 2) * 2, H = Math.round((video.videoHeight * scale) / 2) * 2;
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        const stream = canvas.captureStream(30);
        try {
          const srcNode = ac.createMediaElementSource(video);
          const dest = ac.createMediaStreamDestination();
          srcNode.connect(dest);
          dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        } catch (e) { /* pas d'audio */ }
        await ac.resume();
        const mime = pickMime();
        const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 10_000_000, audioBitsPerSecond: 192_000 });
        const chunks = [];
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onstop = () => {
          cleanup();
          const type = (mime || 'video/webm').split(';')[0];
          resolve({ blob: new Blob(chunks, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm', width: W, height: H });
        };
        const start = Math.min(o.trimStart || 0, video.duration - 0.5);
        const end = Math.max(start + 0.5, video.duration - (o.trimEnd || 0));
        video.currentTime = start;
        await new Promise((r) => (video.onseeked = r));
        video.playbackRate = o.speed || 1;
        video.preservesPitch = true;
        let stopped = false;
        const stop = () => { if (stopped) return; stopped = true; video.pause(); setTimeout(() => rec.stop(), 120); };
        const draw = () => {
          if (stopped) return;
          A.drawFrame(ctx, video, o, W, H, video.currentTime - start);
          onProgress(Math.min(1, (video.currentTime - start) / (end - start)));
          if (video.currentTime >= end || video.ended) return stop();
          if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(draw); else requestAnimationFrame(draw);
        };
        video.onended = stop;
        A.drawFrame(ctx, video, o, W, H, 0);
        rec.start(250);
        await video.play();
        draw();
        // filet de sécurité si les rappels d'image s'arrêtent (onglet en arrière-plan)
        const guard = setInterval(() => { if (stopped) return clearInterval(guard); if (video.currentTime >= end) { clearInterval(guard); stop(); } }, 300);
      } catch (e) { cleanup(); reject(e); }
    };
  });

  /* ---------- aperçu ---------- */
  let previewVideo = null;
  function drawPreview(el) {
    const canvas = el.querySelector('#preview');
    if (!canvas || !previewVideo || !previewVideo.videoWidth) return;
    const scale = Math.min(1, 720 / Math.max(previewVideo.videoWidth, previewVideo.videoHeight));
    canvas.width = Math.round(previewVideo.videoWidth * scale);
    canvas.height = Math.round(previewVideo.videoHeight * scale);
    A.drawFrame(canvas.getContext('2d'), previewVideo, opts, canvas.width, canvas.height, 0);
  }

  async function produce(el, list) {
    if (!file) { A.toast('Choisis d’abord une vidéo'); return; }
    const btns = el.querySelectorAll('button');
    btns.forEach((b) => (b.disabled = true));
    const status = el.querySelector('#status');
    const bar = el.querySelector('#bar');
    el.querySelector('#progress').style.display = 'block';
    try {
      for (let i = 0; i < list.length; i++) {
        status.textContent = `Création de la variante ${i + 1}/${list.length}… (garde cet onglet ouvert et visible, l’export se fait en temps réel)`;
        const out = await A.renderVariant(file, list[i], (p) => (bar.style.width = Math.round(p * 100) + '%'));
        const base = file.name.replace(/\.[^.]+$/, '');
        const caption = el.querySelector('#vcap').value.trim();
        results.unshift({ id: A.uid(), name: `${base}-variante-${results.length + 1}.${out.ext}`, url: URL.createObjectURL(out.blob), size: out.blob.size, opts: list[i], caption: caption ? A.captionVariants(caption, 1)[0] : '' });
      }
      status.textContent = 'Terminé ✔';
    } catch (e) {
      status.textContent = e.message || 'Erreur pendant la création';
    } finally {
      btns.forEach((b) => (b.disabled = false));
      renderResults(el);
    }
  }

  function describe(o) {
    const parts = [];
    if (o.mirror) parts.push('miroir');
    if (o.zoom !== 1) parts.push('zoom ×' + o.zoom);
    if (o.speed !== 1) parts.push('vitesse ×' + o.speed);
    if (o.brightness !== 1 || o.contrast !== 1 || o.saturate !== 1 || o.hue) parts.push('couleurs');
    if (o.trimStart || o.trimEnd) parts.push('coupes');
    if (o.text) parts.push('nouvelle accroche');
    if (o.border) parts.push('cadre');
    return parts.join(', ') || 'aucune modification';
  }

  function renderResults(el) {
    const box = el.querySelector('#results');
    if (!results.length) { box.innerHTML = '<p class="muted">Les variantes créées apparaîtront ici.</p>'; return; }
    box.innerHTML = `<div class="list">${results.map((r) => `
      <div class="item" style="align-items:flex-start">
        <video src="${r.url}" controls playsinline style="width:110px;border-radius:8px;background:#000"></video>
        <div class="grow">
          <div class="title">${A.esc(r.name)}</div>
          <div class="meta"><span>${(r.size / 1e6).toFixed(1).replace('.', ',')} Mo</span><span>${A.esc(describe(r.opts))}</span></div>
          ${r.caption ? `<pre class="caption" style="margin-top:6px;font-size:.88rem">${A.esc(r.caption)}</pre>` : ''}
          <div class="row" style="margin-top:6px">
            <a class="btn small primary" href="${r.url}" download="${A.esc(r.name)}">Télécharger</a>
            ${r.caption ? `<button class="btn small" data-copy="${r.id}">Copier la légende</button>` : ''}
          </div>
        </div>
      </div>`).join('')}</div>`;
    box.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = () => {
      const r = results.find((x) => x.id === b.dataset.copy);
      navigator.clipboard?.writeText(r.caption).then(() => A.toast('Légende copiée'), () => A.toast('Copie impossible'));
    }));
  }

  A.views.variants = {
    render(el) {
      el.innerHTML = `
        <div class="page-head"><div><h1>Variantes &amp; repost</h1><p>Transforme une vidéo en plusieurs versions différentes pour la reposter ou la publier sur d’autres plateformes.</p></div></div>
        <div class="callout neutral" style="margin-bottom:16px">
          Les plateformes repèrent les reposts identiques et les montrent moins. Une variante qui marche change vraiment quelque chose : <b>une nouvelle accroche (texte du début), un autre début, un autre cadrage, une autre légende</b>. Les petites retouches (miroir, couleurs, vitesse) complètent mais ne suffisent pas seules.
          N’utilise que tes propres vidéos ou celles dont tu as les droits.
        </div>
        <div class="grid cols-2">
          <section class="card stack">
            <label class="field"><span>Ta vidéo</span><input type="file" id="file" accept="video/*"></label>
            <div class="preview-wrap" id="pwrap" style="${file ? '' : 'display:none'}"><canvas id="preview"></canvas></div>
            <label class="field"><span>Nouvelle accroche à l’écran <small>(facultatif, affichée au début)</small></span><input id="text" value="${A.esc(opts.text)}" placeholder="Ex : Personne ne m’a cru…"></label>
            <div class="slider-row"><span>Durée du texte</span><input type="range" id="textDuration" min="1" max="6" step="0.5" value="${opts.textDuration}"><output>${opts.textDuration} s</output></div>
            <label class="row" style="gap:8px"><input type="checkbox" id="mirror" ${opts.mirror ? 'checked' : ''}> Effet miroir</label>
            ${SLIDERS.map(([k, label, min, max, step, f]) => `<div class="slider-row"><span>${label}</span><input type="range" id="${k}" min="${min}" max="${max}" step="${step}" value="${opts[k]}"><output id="o_${k}">${f(+opts[k])}</output></div>`).join('')}
            <div class="slider-row"><span>Couleur du cadre</span><input type="color" id="borderColor" value="${opts.borderColor}" style="height:32px;padding:2px"><span></span></div>
          </section>
          <section class="stack">
            <div class="card stack">
              <label class="field"><span>Légende d’origine <small>(une variante de légende sera proposée pour chaque vidéo)</small></span><textarea id="vcap" rows="4" placeholder="Ta légende + #hashtags"></textarea></label>
              <div class="row">
                <button class="btn primary" id="one">Créer cette variante</button>
                <button class="btn" id="random">Créer 3 variantes aléatoires</button>
                <button class="btn" id="reset">Réinitialiser</button>
              </div>
              <div id="progress" style="display:none"><div class="progress"><div id="bar"></div></div><small id="status" class="muted"></small></div>
              <small class="muted">Export en MP4 si ton navigateur le permet (Chrome / Edge récents), sinon en WebM (accepté par TikTok et YouTube ; pour Instagram, convertis-le en MP4).</small>
            </div>
            <div class="card"><h2>Variantes créées</h2><div id="results"></div></div>
          </section>
        </div>`;

      const fileInput = el.querySelector('#file');
      fileInput.onchange = () => {
        file = fileInput.files[0] || null;
        if (fileURL) URL.revokeObjectURL(fileURL);
        if (!file) return;
        fileURL = URL.createObjectURL(file);
        previewVideo = document.createElement('video');
        previewVideo.muted = true; previewVideo.playsInline = true; previewVideo.src = fileURL;
        previewVideo.onloadeddata = () => { previewVideo.currentTime = Math.min(1, previewVideo.duration / 3); };
        previewVideo.onseeked = () => { el.querySelector('#pwrap').style.display = ''; drawPreview(el); };
      };
      if (file && previewVideo) setTimeout(() => drawPreview(el), 0);

      SLIDERS.forEach(([k, , , , , f]) => {
        el.querySelector('#' + k).oninput = (e) => { opts[k] = +e.target.value; el.querySelector('#o_' + k).textContent = f(opts[k]); drawPreview(el); };
      });
      el.querySelector('#textDuration').oninput = (e) => { opts.textDuration = +e.target.value; e.target.nextElementSibling.textContent = opts.textDuration + ' s'; };
      el.querySelector('#mirror').onchange = (e) => { opts.mirror = e.target.checked; drawPreview(el); };
      el.querySelector('#text').oninput = (e) => { opts.text = e.target.value; drawPreview(el); };
      el.querySelector('#borderColor').oninput = (e) => { opts.borderColor = e.target.value; drawPreview(el); };
      el.querySelector('#reset').onclick = () => { opts = { ...DEFAULTS }; A.rerender(); };
      el.querySelector('#one').onclick = () => produce(el, [{ ...opts }]);
      el.querySelector('#random').onclick = () => produce(el, [A.randomVariant(), A.randomVariant(), A.randomVariant()]);
      renderResults(el);
    },
  };
})();
