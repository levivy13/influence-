/* Synchronisation automatique : récupère tes vidéos publiées et leurs statistiques sur chaque plateforme
   (y compris celles postées à la main depuis ton téléphone), puis analyse les fichiers disponibles. */
const fs = require('fs');
const path = require('path');
const { db, save, MEDIA_DIR } = require('./store');
const { analyzeVideo } = require('./analyze');

const log = (...a) => console.log(new Date().toLocaleString('fr-FR'), '—', ...a);
db.videos = db.videos || [];
db.syncState = db.syncState || {};

const STAT_KEYS = ['views', 'likes', 'comments', 'shares', 'saves', 'reach', 'avgWatchSec', 'retention3s'];
const key = (platform, remoteId) => `${platform}:${remoteId}`;

/* Une vidéo publiée par le serveur : on l'enregistre tout de suite et on analyse le fichier exact qui a été posté. */
function registerPublished(job, camp, account) {
  const k = job.remoteId ? key(job.platform, job.remoteId) : key(job.platform, 'job-' + job.id);
  if (db.videos.some((v) => v.key === k)) return;
  db.videos.push({
    key: k, platform: job.platform, remoteId: job.remoteId || null, jobId: job.id, campaignId: camp.id, source: 'publication auto',
    account: account?.name || '', url: job.url || '', title: camp.title, caption: job.caption, publishedAt: job.publishedAt || new Date().toISOString(),
    hookText: job.params?.hook || '', localFile: job.file, history: [], firstSeenAt: new Date().toISOString(),
  });
  save();
  analyzePending();
}

function upsert(platform, account, followers, item) {
  let v = db.videos.find((x) => x.key === key(platform, item.remoteId));
  if (!v) {
    // Rapprochement avec une vidéo publiée par le serveur dont l'identifiant différait (ex. TikTok).
    const t = new Date(item.publishedAt).getTime();
    v = db.videos.find((x) => x.platform === platform && x.source === 'publication auto' && !x.syncedAt && Math.abs(new Date(x.publishedAt).getTime() - t) < 2 * 3600e3);
    if (v) { v.key = key(platform, item.remoteId); v.remoteId = item.remoteId; }
  }
  const isNew = !v;
  if (!v) {
    v = { key: key(platform, item.remoteId), platform, remoteId: item.remoteId, source: 'synchro', history: [], firstSeenAt: new Date().toISOString() };
    db.videos.push(v);
  }
  const { downloadUrl, ...data } = item;
  Object.assign(v, data, { account: account?.name || v.account || '', syncedAt: new Date().toISOString() });
  if (v.followers == null && followers != null) v.followers = followers; // abonnés au moment où la vidéo est repérée
  if (downloadUrl && !v.tech) v.downloadUrl = downloadUrl;
  const snap = { at: v.syncedAt };
  STAT_KEYS.forEach((k) => { if (item[k] != null) snap[k] = item[k]; });
  const last = v.history[v.history.length - 1];
  if (!last || STAT_KEYS.some((k) => snap[k] !== last[k])) v.history.push(snap);
  if (v.history.length > 60) v.history = v.history.slice(-60);
  return isNew;
}

let analyzing = false;
async function analyzePending() {
  if (analyzing) return;
  analyzing = true;
  try {
    for (const v of db.videos.filter((x) => !x.tech && !x.techError && (x.localFile || x.downloadUrl))) {
      let file = v.localFile ? path.join(MEDIA_DIR, v.localFile) : null;
      let tmp = null;
      try {
        if (!file || !fs.existsSync(file)) {
          if (!v.downloadUrl) continue;
          tmp = path.join(MEDIA_DIR, '_incoming', `sync-${Date.now()}.mp4`);
          fs.mkdirSync(path.dirname(tmp), { recursive: true });
          const res = await fetch(v.downloadUrl);
          if (!res.ok) throw new Error(`téléchargement impossible (${res.status})`);
          fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
          file = tmp;
        }
        v.tech = await analyzeVideo(file);
        if (!v.durationSec) v.durationSec = Math.round(v.tech.duration);
        log(`Analyse technique : ${v.platform} « ${(v.title || '').slice(0, 40)} »`);
      } catch (e) {
        v.techError = e.message;
      } finally {
        if (tmp && fs.existsSync(tmp)) fs.unlinkSync(tmp);
        delete v.downloadUrl; // les liens Instagram expirent : on ne les garde pas
        save();
      }
    }
  } finally { analyzing = false; }
}

let syncing = false;
async function syncAll(PLATFORMS) {
  if (syncing) return { busy: true };
  syncing = true;
  let added = 0;
  try {
    for (const P of Object.values(PLATFORMS)) {
      const acc = db.accounts[P.id];
      if (!P.fetchVideos || !acc) continue;
      try {
        const { followers, videos } = await P.fetchVideos(acc);
        videos.forEach((item) => { if (upsert(P.id, acc, followers, item)) added++; });
        db.syncState[P.id] = { at: new Date().toISOString(), count: videos.length, followers, error: null };
        log(`Synchro ${P.label} : ${videos.length} vidéo(s)`);
      } catch (e) {
        db.syncState[P.id] = { ...(db.syncState[P.id] || {}), at: new Date().toISOString(), error: e.message };
        log(`Synchro ${P.label} : erreur`, e.message);
      }
      save();
    }
  } finally { syncing = false; }
  analyzePending();
  return { added };
}

/* Format attendu par l'appli web. */
function toAppVideo(v) {
  return {
    remoteKey: v.key, owner: 'moi', source: v.source, platform: v.platform, account: v.account, url: v.url,
    title: v.title || (v.caption || '').split('\n')[0] || 'Sans titre', hashtags: v.caption || '', hookText: v.hookText || '',
    publishedAt: v.publishedAt, durationSec: v.durationSec ?? v.tech?.duration ?? null,
    views: v.views ?? null, likes: v.likes ?? null, comments: v.comments ?? null, shares: v.shares ?? null, saves: v.saves ?? null,
    followers: v.followers ?? null, avgWatchSec: v.avgWatchSec ?? null, retention3s: v.retention3s ?? null,
    tech: v.tech || null, history: v.history || [], syncedAt: v.syncedAt || null, thumbnail: v.thumbnail || '', campaignId: v.campaignId || null,
  };
}

module.exports = { syncAll, registerPublished, analyzePending, toAppVideo };
