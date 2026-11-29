/* Influence Lab — sauvegarde, import et export des données */
(function () {
  const A = window.App;

  const CSV_COLS = ['owner', 'account', 'platform', 'country', 'title', 'url', 'publishedAt', 'format', 'durationSec', 'views', 'likes', 'comments', 'shares', 'saves', 'followers', 'avgWatchSec', 'retention3s', 'hookText', 'hashtags', 'sound', 'notes'];
  const NUM = new Set(['durationSec', 'views', 'likes', 'comments', 'shares', 'saves', 'followers', 'avgWatchSec', 'retention3s']);

  function parseCSV(text) {
    const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const rows = [];
    let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
      } else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim()));
  }

  function importCSV(text) {
    const rows = parseCSV(text.replace(/^﻿/, ''));
    if (rows.length < 2) throw new Error('Fichier vide');
    const head = rows[0].map((h) => h.trim());
    let n = 0;
    rows.slice(1).forEach((r) => {
      const v = { id: A.uid(), createdAt: new Date().toISOString() };
      head.forEach((h, i) => { if (CSV_COLS.includes(h)) v[h] = NUM.has(h) ? A.num(r[i]) : (r[i] || '').trim(); });
      v.owner = v.owner === 'autre' ? 'autre' : 'moi';
      v.platform = A.PLATFORMS[(v.platform || '').toLowerCase()] ? v.platform.toLowerCase() : 'tiktok';
      if (v.views != null || v.title) { A.data.videos.push(v); n++; }
    });
    return n;
  }

  A.views.data = {
    render(el) {
      const d = A.data;
      const examples = d.trends.filter((t) => t.example).length;
      el.innerHTML = `
        <div class="page-head"><div><h1>Mes données</h1><p>Tes données sont enregistrées uniquement dans ce navigateur, sur cet appareil.</p></div></div>
        <div class="grid cols-2">
          <section class="card stack">
            <h2>Sauvegarde</h2>
            <p class="muted">${d.videos.length} vidéos · ${d.trends.length} tendances · ${d.schedule.length} publications planifiées.</p>
            <p>Exporte régulièrement une sauvegarde : si tu vides les données du navigateur ou changes d’appareil, c’est elle qui te permettra de tout récupérer.</p>
            <div class="row">
              <button class="btn primary" id="export">Exporter (JSON)</button>
              <label class="btn">Importer une sauvegarde<input type="file" id="import" accept=".json,application/json" hidden></label>
            </div>
          </section>
          <section class="card stack">
            <h2>Importer des vidéos (CSV)</h2>
            <p class="muted">Pour ajouter beaucoup de vidéos d’un coup (depuis un tableur ou un export de statistiques). La première ligne doit contenir ces noms de colonnes (toutes facultatives) :</p>
            <pre class="caption" style="font-size:.8rem">${CSV_COLS.join(',')}</pre>
            <p class="muted"><small>owner = moi ou autre · platform = tiktok, instagram, snapchat ou youtube · retention3s en % · publishedAt au format 2025-01-31T19:00</small></p>
            <div class="row">
              <button class="btn" id="template">Télécharger le modèle</button>
              <label class="btn primary">Importer un CSV<input type="file" id="csv" accept=".csv,text/csv" hidden></label>
            </div>
          </section>
          <section class="card stack">
            <h2>Nettoyage</h2>
            <div class="row">
              <button class="btn" id="examples" ${examples ? '' : 'disabled'}>Supprimer les exemples (${examples})</button>
              <button class="btn danger" id="reset">Tout effacer</button>
            </div>
          </section>
        </div>`;

      el.querySelector('#export').onclick = () => A.download(`influence-lab-${A.today()}.json`, JSON.stringify(A.data, null, 2), 'application/json');
      el.querySelector('#import').onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const obj = JSON.parse(await f.text());
          if (!obj || !Array.isArray(obj.videos) || !Array.isArray(obj.trends)) throw new Error();
          if (!A.confirm('Remplacer les données actuelles par cette sauvegarde ?')) return;
          A.data = Object.assign({ videos: [], trends: [], schedule: [], countryNotes: {} }, obj);
          A.save(); A.toast('Sauvegarde importée'); A.rerender();
        } catch (err) { A.toast('Fichier de sauvegarde invalide'); }
      };
      el.querySelector('#template').onclick = () => A.download('modele-videos.csv', '﻿' + CSV_COLS.join(',') + '\nmoi,@moncompte,tiktok,France,Ma vidéo,https://…,2025-01-31T19:00,Storytime,32,15000,1200,85,40,60,5000,14,62,"Personne ne m’a cru…","#storytime #vrai",son original,\n', 'text/csv');
      el.querySelector('#csv').onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try { const n = importCSV(await f.text()); A.save(); A.toast(`${n} vidéo${n > 1 ? 's' : ''} importée${n > 1 ? 's' : ''}`); A.rerender(); }
        catch (err) { A.toast('Import impossible : ' + err.message); }
      };
      el.querySelector('#examples').onclick = () => { A.data.trends = A.data.trends.filter((t) => !t.example); A.save(); A.toast('Exemples supprimés'); A.rerender(); };
      el.querySelector('#reset').onclick = () => {
        if (!A.confirm('Effacer définitivement toutes tes données de ce navigateur ? Exporte une sauvegarde avant si besoin.')) return;
        A.data = { version: 1, videos: [], trends: [], schedule: [], countryNotes: {} };
        A.save(); A.toast('Données effacées'); A.rerender();
      };
    },
  };
})();
