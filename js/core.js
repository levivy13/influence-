/* Influence Lab — noyau : constantes, stockage, utilitaires, routeur. */
(function () {
  const A = (window.App = window.App || {});

  /* Repères par plateforme. Ce sont des ordres de grandeur indicatifs, à ajuster
     avec tes propres données (l'appli apprend de tes vidéos dès que tu en as assez). */
  A.PLATFORMS = {
    tiktok: {
      label: 'TikTok', short: 'TikTok', idealDur: [15, 45], maxDur: 600, hashtags: [3, 5], captionMax: 4000,
      bestHours: [12, 13, 18, 19, 20, 21], bench: { eng: [0.04, 0.08], share: [0.003, 0.008], save: [0.002, 0.006], completion: [0.35, 0.6], hook: [0.55, 0.7] },
    },
    instagram: {
      label: 'Instagram Reels', short: 'Instagram', idealDur: [7, 30], maxDur: 180, hashtags: [3, 8], captionMax: 2200,
      bestHours: [11, 12, 13, 18, 19, 20], bench: { eng: [0.03, 0.06], share: [0.003, 0.01], save: [0.003, 0.01], completion: [0.3, 0.55], hook: [0.5, 0.7] },
    },
    snapchat: {
      label: 'Snapchat Spotlight', short: 'Snapchat', idealDur: [5, 30], maxDur: 60, hashtags: [1, 3], captionMax: 160,
      bestHours: [7, 8, 12, 17, 18, 21, 22], bench: { eng: [0.01, 0.03], share: [0.002, 0.006], save: [0.001, 0.004], completion: [0.4, 0.65], hook: [0.5, 0.7] },
    },
    youtube: {
      label: 'YouTube Shorts', short: 'YouTube', idealDur: [15, 50], maxDur: 180, hashtags: [2, 4], captionMax: 100,
      bestHours: [12, 15, 16, 17, 18, 19, 20], bench: { eng: [0.03, 0.06], share: [0.001, 0.004], save: [0.001, 0.003], completion: [0.5, 0.8], hook: [0.6, 0.75] },
    },
  };

  A.COUNTRIES = ['Mondial', 'France', 'Belgique', 'Suisse', 'Canada (Québec)', 'Maroc', 'Algérie', 'Tunisie', 'Sénégal', 'Côte d’Ivoire', 'Cameroun', 'États-Unis', 'Royaume-Uni', 'Espagne', 'Allemagne', 'Italie', 'Brésil', 'Autre'];
  A.FORMATS = ['Face caméra', 'Storytime', 'Tutoriel / astuce', 'Humour / sketch', 'Trend / danse', 'Avant / après', 'POV', 'Vlog', 'Réaction', 'Liste / top', 'Coulisses', 'Autre'];
  A.TREND_TYPES = ['son', 'hashtag', 'format', 'défi', 'sujet'];
  A.DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

  /* ---------- utilitaires ---------- */
  A.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  A.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  A.fmt = (n) => {
    if (n == null || !isFinite(n)) return '—';
    const a = Math.abs(n);
    if (a >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '').replace('.', ',') + ' M';
    if (a >= 1e4) return Math.round(n / 1e3) + ' k';
    if (a >= 1e3) return (n / 1e3).toFixed(1).replace('.0', '').replace('.', ',') + ' k';
    return String(Math.round(n * 10) / 10).replace('.', ',');
  };
  A.pct = (x, d = 1) => (x == null || !isFinite(x) ? '—' : (x * 100).toFixed(d).replace('.', ',') + ' %');
  A.num = (v) => {
    if (v === '' || v == null) return null;
    let s = String(v).trim().toLowerCase().replace(/\s/g, '').replace(',', '.').replace('%', '');
    let m = 1;
    if (s.endsWith('k')) { m = 1e3; s = s.slice(0, -1); } else if (s.endsWith('m')) { m = 1e6; s = s.slice(0, -1); }
    const n = parseFloat(s);
    return isFinite(n) ? n * m : null;
  };
  A.tags = (s) => (String(s || '').match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.toLowerCase());
  A.countTags = (s) => (s ? A.tags(s).length : null);
  A.today = () => new Date().toISOString().slice(0, 10);
  A.daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  A.localDT = (d) => { const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  A.dateFR = (s, withTime) => {
    if (!s) return '—';
    const d = new Date(s);
    if (isNaN(d)) return s;
    return d.toLocaleDateString('fr-FR', withTime ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' });
  };
  A.median = (xs) => { const a = xs.filter((x) => x != null && isFinite(x)).sort((p, q) => p - q); if (!a.length) return null; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  A.avg = (xs) => { const a = xs.filter((x) => x != null && isFinite(x)); return a.length ? a.reduce((p, q) => p + q, 0) / a.length : null; };
  A.freq = (xs) => { const m = new Map(); xs.filter(Boolean).forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  A.shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  A.rand = (min, max) => min + Math.random() * (max - min);
  A.platformLabel = (k) => A.PLATFORMS[k]?.label || k;
  A.platformOptions = () => Object.entries(A.PLATFORMS).map(([k, p]) => [k, p.label]);

  A.download = (name, content, type = 'application/octet-stream') => {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  let toastTimer;
  A.toast = (msg) => {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  };

  A.spark = (vals, w = 120, h = 32) => {
    if (!vals || vals.length < 2) return '';
    const max = Math.max(...vals), min = Math.min(...vals), r = max - min || 1;
    const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - ((v - min) / r) * (h - 6)).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  };

  A.scoreClass = (s) => (s == null ? '' : s >= 70 ? 'good' : s >= 45 ? 'warn' : 'bad');

  /* ---------- formulaires & fenêtres ---------- */
  A.formHTML = (fields, values = {}) => `<div class="form-grid">${fields.map((f) => {
    const v = values[f.name] ?? f.default ?? '';
    const id = 'f_' + f.name;
    let input;
    if (f.type === 'select') {
      input = `<select id="${id}" name="${f.name}">${f.options.map((o) => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${A.esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${A.esc(lab)}</option>`; }).join('')}</select>`;
    } else if (f.type === 'textarea') {
      input = `<textarea id="${id}" name="${f.name}" rows="${f.rows || 3}" placeholder="${A.esc(f.placeholder || '')}">${A.esc(v)}</textarea>`;
    } else if (f.type === 'file') {
      input = `<input id="${id}" name="${f.name}" type="file" accept="${f.accept || ''}">`;
    } else {
      input = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${A.esc(v)}" placeholder="${A.esc(f.placeholder || '')}" ${f.num ? 'inputmode="decimal"' : ''}>`;
    }
    return `<label class="field ${f.wide ? 'wide' : ''}"><span>${A.esc(f.label)}${f.hint ? ` <small>${A.esc(f.hint)}</small>` : ''}</span>${input}</label>`;
  }).join('')}</div>`;

  A.readForm = (root, fields) => {
    const o = {};
    fields.forEach((f) => {
      if (f.type === 'file') return;
      const el = root.querySelector(`[name="${f.name}"]`);
      if (!el) return;
      o[f.name] = f.num ? A.num(el.value) : el.value.trim();
    });
    return o;
  };

  A.dialog = ({ title, body, actions = [], wide = false, onOpen }) => {
    const d = document.createElement('dialog');
    if (wide) d.className = 'wide';
    d.innerHTML = `<form class="dlg" novalidate>
      <header><h2>${A.esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Fermer">✕</button></header>
      <div class="dlg-body">${body}</div>
      ${actions.length ? `<footer>${actions.map((a, i) => `<button type="${a.primary ? 'submit' : 'button'}" data-i="${i}" class="btn ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}">${A.esc(a.label)}</button>`).join('')}</footer>` : ''}
    </form>`;
    document.body.appendChild(d);
    const run = async (i, btn) => {
      if (btn) btn.disabled = true;
      try {
        const r = await actions[i].onClick(d);
        if (r !== false) d.close();
      } finally { if (btn) btn.disabled = false; }
    };
    d.querySelector('[data-close]').onclick = () => d.close();
    d.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const i = actions.findIndex((a) => a.primary);
      if (i >= 0) run(i, d.querySelector(`footer [data-i="${i}"]`));
    };
    d.querySelectorAll('footer [data-i]').forEach((b) => {
      if (b.type === 'button') b.onclick = () => run(+b.dataset.i, b);
    });
    d.addEventListener('close', () => d.remove());
    d.showModal();
    if (onOpen) onOpen(d);
    return d;
  };

  A.confirm = (msg) => window.confirm(msg);

  /* ---------- stockage ---------- */
  A.KEY = 'influence-lab-v1';

  A.seed = () => ({
    version: 1,
    videos: [],
    trends: [
      { id: A.uid(), example: true, name: 'Son « remix ralenti »', type: 'son', platform: 'tiktok', country: 'France', link: '', notes: 'Exemple pour te montrer le fonctionnement. Supprime-le dans « Mes données » quand tu as tes propres tendances.', observations: [{ date: A.daysAgo(14), value: 120 }, { date: A.daysAgo(7), value: 410 }, { date: A.today(), value: 1500 }] },
      { id: A.uid(), example: true, name: 'Son « remix ralenti »', type: 'son', platform: 'tiktok', country: 'États-Unis', link: '', notes: 'Exemple : la même tendance, plus avancée aux États-Unis.', observations: [{ date: A.daysAgo(21), value: 800 }, { date: A.daysAgo(14), value: 3000 }, { date: A.daysAgo(7), value: 9000 }, { date: A.today(), value: 21000 }] },
      { id: A.uid(), example: true, name: 'Format « POV : … »', type: 'format', platform: 'instagram', country: 'France', link: '', notes: 'Exemple de tendance installée.', observations: [{ date: A.daysAgo(21), value: 2000 }, { date: A.daysAgo(14), value: 2600 }, { date: A.daysAgo(7), value: 2900 }, { date: A.today(), value: 3000 }] },
      { id: A.uid(), example: true, name: '#défi danse du moment', type: 'défi', platform: 'tiktok', country: 'Maroc', link: '', notes: 'Exemple de tendance qui retombe.', observations: [{ date: A.daysAgo(14), value: 5000 }, { date: A.daysAgo(7), value: 9000 }, { date: A.today(), value: 5600 }] },
    ],
    schedule: [],
    countryNotes: {},
  });

  A.load = () => {
    try {
      const raw = localStorage.getItem(A.KEY);
      if (raw) {
        const d = JSON.parse(raw);
        return Object.assign({ videos: [], trends: [], schedule: [], countryNotes: {} }, d);
      }
    } catch (e) { /* stockage indisponible */ }
    return null;
  };
  A.data = A.load() || A.seed();
  A.save = () => {
    try { localStorage.setItem(A.KEY, JSON.stringify(A.data)); }
    catch (e) { A.toast('Sauvegarde impossible dans ce navigateur : exporte tes données.'); }
  };

  /* ---------- routeur ---------- */
  A.views = {};
  A.currentView = null;
  A.route = () => {
    const name = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('?')[0];
    const view = A.views[name] ? name : 'dashboard';
    A.currentView = view;
    document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
    const el = document.getElementById('view');
    el.innerHTML = '';
    A.views[view].render(el);
    window.scrollTo(0, 0);
  };
  A.rerender = () => A.route();
  window.addEventListener('hashchange', A.route);
  document.addEventListener('DOMContentLoaded', A.route);
})();
