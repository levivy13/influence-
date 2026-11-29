/* Influence Lab — serveur de publication automatique.
   Lance : npm start   (ou npm run dry-run pour tester sans rien publier) */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const cfg = require('./config');
const { db, save, uid, MEDIA_DIR } = require('./store');
const { planVariant, makeVariant, probe, checkTools } = require('./variants');
const { captionVariant, fitCaption } = require('./captions');
const { syncAll, registerPublished, analyzePending, toAppVideo } = require('./sync');

const PLATFORMS = {
  tiktok: require('./platforms/tiktok'),
  instagram: require('./platforms/instagram'),
  youtube: require('./platforms/youtube'),
  snapchat: require('./platforms/snapchat'),
};

const log = (...a) => console.log(new Date().toLocaleString('fr-FR'), '—', ...a);

/* ---------- reprise après redémarrage ---------- */
for (const j of db.jobs) {
  if (j.status === 'génération') j.status = 'à générer';
  // Une publication interrompue a peut-être abouti : on ne la relance pas sans vérification.
  if (j.status === 'publication') { j.status = 'à vérifier'; j.error = 'Le serveur s’est arrêté pendant la publication : vérifie sur la plateforme, puis marque comme publiée ou relance.'; }
}
save();

/* ---------- création des variantes (une à la fois) ---------- */
let generating = false;
async function processQueue() {
  if (generating) return;
  generating = true;
  try {
    for (;;) {
      const job = db.jobs.find((j) => j.status === 'à générer');
      if (!job) break;
      const camp = db.campaigns.find((c) => c.id === job.campaignId);
      if (!camp) { job.status = 'annulé'; continue; }
      job.status = 'génération'; save();
      try {
        const out = path.join(MEDIA_DIR, camp.id, `${job.variantKey}.mp4`);
        if (!fs.existsSync(out)) {
          log(`Variante ${job.variantKey} (${camp.title})…`);
          job.variantInfo = await makeVariant(camp.source, out, job.params);
        }
        job.file = path.relative(MEDIA_DIR, out).split(path.sep).join('/');
        job.status = 'prêt';
        if (job.platform !== 'snapchat' && !cfg.DRY_RUN && !db.accounts[job.platform]) job.status = 'compte non connecté';
      } catch (e) {
        job.status = 'échec';
        job.error = e.message;
        log('Erreur variante :', e.message);
      }
      save();
    }
  } finally { generating = false; }
}

/* ---------- planificateur ---------- */
let publishing = false;
async function tick() {
  if (publishing) return;
  const now = Date.now();
  const job = db.jobs
    .filter((j) => j.status === 'prêt' && new Date(j.scheduledAt).getTime() <= now && (!j.nextAttemptAt || j.nextAttemptAt <= now))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  if (!job) return;
  publishing = true;
  const camp = db.campaigns.find((c) => c.id === job.campaignId);
  const P = PLATFORMS[job.platform];
  job.status = 'publication'; job.error = null; save();
  try {
    const file = path.join(MEDIA_DIR, job.file);
    const text = fitCaption(job.platform, job.caption, camp.title);
    let res;
    if (cfg.DRY_RUN) {
      await new Promise((r) => setTimeout(r, 800));
      res = P.manual ? { manual: true, note: 'Snapchat : publication manuelle' } : { remoteId: 'test-' + uid(), url: '', note: 'Mode test : rien n’a été publié' };
    } else {
      const acc = db.accounts[job.platform];
      if (!P.manual && !acc) throw Object.assign(new Error('Compte non connecté'), { noAccount: true });
      res = await P.publish({ file, privacy: camp.privacy, ...text }, acc);
    }
    job.status = res.manual ? 'à poster à la main' : 'publié';
    job.publishedAt = res.manual ? null : new Date().toISOString();
    Object.assign(job, { remoteId: res.remoteId || null, url: res.url || '', note: res.note || '' });
    log(`${P.label} : ${job.status}`, res.url || '');
    if (job.status === 'publié') registerPublished(job, camp, db.accounts[job.platform]);
  } catch (e) {
    if (e.noAccount) job.status = 'compte non connecté';
    else {
      job.attempts = (job.attempts || 0) + 1;
      job.error = e.message;
      if (job.attempts < 3) { job.status = 'prêt'; job.nextAttemptAt = Date.now() + job.attempts * 10 * 60e3; }
      else job.status = 'échec';
    }
    log(`Erreur ${P.label} :`, e.message);
  } finally {
    save();
    publishing = false;
  }
}
setInterval(() => tick().catch((e) => log(e)), 15e3);
setInterval(() => processQueue().catch((e) => log(e)), 10e3);

/* Synchro des vidéos publiées et de leurs statistiques : au démarrage puis régulièrement. */
const SYNC_EVERY_MIN = Math.max(15, Number(process.env.SYNC_EVERY_MIN) || 60);
setTimeout(() => syncAll(PLATFORMS).catch((e) => log(e)), 20e3);
setInterval(() => syncAll(PLATFORMS).catch((e) => log(e)), SYNC_EVERY_MIN * 60e3);

/* ---------- application web ---------- */
const app = express();
app.use(express.json());
const ROOT = path.join(__dirname, '..', '..');
// On ne sert que l'appli (jamais le dossier server/, qui contient tes clés et jetons).
app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'index.html')));
app.use('/css', express.static(path.join(ROOT, 'css')));
app.use('/js', express.static(path.join(ROOT, 'js')));
app.use('/media', express.static(MEDIA_DIR));

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => { const d = path.join(MEDIA_DIR, '_incoming'); fs.mkdirSync(d, { recursive: true }); cb(null, d); },
    filename: (req, file, cb) => cb(null, uid() + path.extname(file.originalname || '.mp4').toLowerCase()),
  }),
  limits: { fileSize: 4 * 1024 ** 3 },
  fileFilter: (req, file, cb) => cb(null, /^video\//.test(file.mimetype) || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.originalname)),
});

app.get('/api/status', async (req, res) => {
  const tools = await checkTools();
  res.json({
    dryRun: cfg.DRY_RUN, baseUrl: cfg.BASE_URL, tools, syncEveryMin: SYNC_EVERY_MIN, videoCount: db.videos.length,
    platforms: Object.values(PLATFORMS).map((p) => ({
      id: p.id, label: p.label, manual: Boolean(p.manual), configured: p.configured(),
      account: db.accounts[p.id] ? { name: db.accounts[p.id].name, connectedAt: db.accounts[p.id].connectedAt } : null,
      sync: db.syncState[p.id] || null, canSync: Boolean(p.fetchVideos),
      redirectUri: p.manual ? null : `${cfg.BASE_URL}/auth/${p.id}/callback`,
    })),
  });
});

/* Connexion des comptes (OAuth) */
const states = new Map();
app.get('/auth/:platform', (req, res) => {
  const P = PLATFORMS[req.params.platform];
  if (!P || P.manual) return res.status(404).send('Plateforme inconnue');
  if (!P.configured()) return res.status(400).send(`Ajoute d’abord les clés ${P.label} dans server/.env puis redémarre le serveur.`);
  const state = crypto.randomBytes(16).toString('hex');
  states.set(state, { platform: P.id, at: Date.now() });
  res.redirect(P.authUrl(state));
});
app.get('/auth/:platform/callback', async (req, res) => {
  const P = PLATFORMS[req.params.platform];
  const st = states.get(req.query.state);
  states.delete(req.query.state);
  if (!P || !st || st.platform !== P.id || Date.now() - st.at > 15 * 60e3) return res.status(400).send('Connexion expirée ou invalide, recommence depuis l’appli.');
  if (req.query.error) return res.redirect('/#/auto?error=' + encodeURIComponent(req.query.error_description || req.query.error));
  try {
    const acc = await P.handleCallback(req.query);
    db.accounts[P.id] = { ...acc, connectedAt: new Date().toISOString() };
    db.jobs.filter((j) => j.platform === P.id && j.status === 'compte non connecté').forEach((j) => (j.status = 'prêt'));
    save();
    syncAll(PLATFORMS).catch((e) => log(e));
    log(`${P.label} connecté : ${acc.name}`);
    res.redirect('/#/auto?connected=' + P.id);
  } catch (e) {
    log('Erreur connexion', P.label, e.message);
    res.redirect('/#/auto?error=' + encodeURIComponent(e.message));
  }
});
/* Vidéos publiées (synchronisées + publiées par le serveur), au format de l'appli */
app.get('/api/videos', (req, res) => res.json(db.videos.map(toAppVideo)));
app.post('/api/sync', async (req, res) => {
  const r = await syncAll(PLATFORMS);
  res.json({ ok: true, ...r, videoCount: db.videos.length });
});
app.post('/api/accounts/:platform/disconnect', (req, res) => { delete db.accounts[req.params.platform]; save(); res.json({ ok: true }); });

/* Campagnes : une vidéo → variantes → publications planifiées */
app.post('/api/campaigns', upload.single('video'), async (req, res) => {
  const b = req.body;
  try {
    if (!req.file) throw new Error('Ajoute une vidéo.');
    const platforms = [].concat(b.platforms || []).flatMap((p) => String(p).split(',')).filter((p) => PLATFORMS[p]);
    if (!platforms.length) throw new Error('Choisis au moins une plateforme.');
    const rounds = Math.min(10, Math.max(1, parseInt(b.rounds, 10) || 1));
    const spacingDays = Math.max(1, Number(b.spacingDays) || 7);
    const hooks = String(b.hooks || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const originalFirst = b.originalFirst === 'true' || b.originalFirst === 'on';
    const info = await probe(req.file.path);

    const id = uid();
    const dir = path.join(MEDIA_DIR, id);
    fs.mkdirSync(dir, { recursive: true });
    const source = path.join(dir, 'source' + path.extname(req.file.path));
    fs.renameSync(req.file.path, source);

    const camp = {
      id, title: (b.title || req.file.originalname || 'Vidéo').trim(), caption: (b.caption || '').trim(), hooks, platforms, rounds, spacingDays,
      originalFirst, allowMirror: b.allowMirror === 'true' || b.allowMirror === 'on', privacy: b.privacy || 'public',
      source, sourceInfo: info, createdAt: new Date().toISOString(),
    };
    const base = b.startAt ? new Date(b.startAt) : new Date(Date.now() + 2 * 60e3);
    if (isNaN(base)) throw new Error('Date de début invalide.');
    let hookIndex = 0;
    for (let r = 0; r < rounds; r++) {
      platforms.forEach((p, i) => {
        const level = r === 0 && originalFirst ? 0 : Math.min(3, r + 1);
        const hook = level === 0 ? '' : hooks.length ? hooks[hookIndex++ % hooks.length] : '';
        db.jobs.push({
          id: uid(), campaignId: id, platform: p, round: r, status: 'à générer',
          scheduledAt: new Date(base.getTime() + r * spacingDays * 864e5 + i * 20 * 60e3).toISOString(),
          variantKey: level === 0 ? 'original' : `r${r + 1}-${p}`,
          params: planVariant({ seed: `${id}-${r}-${p}`, level, hook, allowMirror: camp.allowMirror }),
          caption: captionVariant(camp.caption, r === 0 ? 0 : r * platforms.length + i),
        });
      });
    }
    db.campaigns.push(camp);
    save();
    processQueue();
    res.json({ ok: true, id });
  } catch (e) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(400).json({ error: e.message });
  }
});

app.get('/api/campaigns', (req, res) => {
  res.json([...db.campaigns].reverse().map((c) => ({
    ...c, source: undefined,
    jobs: db.jobs.filter((j) => j.campaignId === c.id).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
  })));
});

app.delete('/api/campaigns/:id', (req, res) => {
  const c = db.campaigns.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: 'Introuvable' });
  db.campaigns = db.campaigns.filter((x) => x !== c);
  db.jobs = db.jobs.filter((j) => j.campaignId !== c.id);
  save();
  fs.rmSync(path.join(MEDIA_DIR, c.id), { recursive: true, force: true });
  res.json({ ok: true });
});

app.post('/api/jobs/:id/:action', (req, res) => {
  const j = db.jobs.find((x) => x.id === req.params.id);
  if (!j) return res.status(404).json({ error: 'Introuvable' });
  const a = req.params.action;
  if (a === 'retry') { j.status = j.file ? 'prêt' : 'à générer'; j.attempts = 0; j.nextAttemptAt = null; j.error = null; }
  else if (a === 'now') { if (j.status === 'prêt' || j.status === 'compte non connecté') { j.scheduledAt = new Date().toISOString(); j.nextAttemptAt = null; if (j.status !== 'prêt') j.status = 'prêt'; } }
  else if (a === 'done') {
    j.status = 'publié'; j.publishedAt = new Date().toISOString(); j.error = null;
    const camp = db.campaigns.find((c) => c.id === j.campaignId);
    if (camp && j.file) registerPublished(j, camp, db.accounts[j.platform]);
  }
  else if (a === 'cancel') { j.status = 'annulé'; }
  else if (a === 'reschedule' && req.body.scheduledAt) { const d = new Date(req.body.scheduledAt); if (!isNaN(d)) j.scheduledAt = d.toISOString(); }
  else return res.status(400).json({ error: 'Action inconnue' });
  save();
  processQueue();
  res.json({ ok: true, job: j });
});

app.listen(cfg.PORT, cfg.HOST, async () => {
  const t = await checkTools();
  log(`Influence Lab : ouvre ${cfg.BASE_URL.startsWith('http://localhost') ? cfg.BASE_URL : `http://localhost:${cfg.PORT}`}/#/auto`);
  if (cfg.DRY_RUN) log('MODE TEST : aucune vidéo ne sera réellement publiée.');
  if (!t.ffmpeg) log('⚠ ffmpeg introuvable :', t.error);
  if (!t.font) log('⚠ Aucune police trouvée : les accroches ne seront pas écrites sur la vidéo (définis FONT_FILE dans .env).');
  Object.values(PLATFORMS).filter((p) => !p.manual && !p.configured()).forEach((p) => log(`${p.label} : clés manquantes dans server/.env`));
  processQueue();
  analyzePending();
});
