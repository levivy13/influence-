/* YouTube Shorts — YouTube Data API v3 (envoi « resumable »). */
const fs = require('fs');
const cfg = require('../config');
const { json, form } = require('./http');

const SCOPES = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly';

const isoDur = (d) => { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || '') || []; return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
const redirect = () => `${cfg.BASE_URL}/auth/youtube/callback`;

module.exports = {
  id: 'youtube',
  label: 'YouTube Shorts',
  configured: () => Boolean(cfg.youtube.clientId && cfg.youtube.clientSecret),

  authUrl(state) {
    return 'https://accounts.google.com/o/oauth2/v2/auth?' + form({
      client_id: cfg.youtube.clientId, redirect_uri: redirect(), response_type: 'code',
      scope: SCOPES, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state,
    });
  },

  async handleCallback(q) {
    const tok = await json(await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ code: q.code, client_id: cfg.youtube.clientId, client_secret: cfg.youtube.clientSecret, redirect_uri: redirect(), grant_type: 'authorization_code' }),
    }), 'Connexion YouTube');
    const acc = { accessToken: tok.access_token, refreshToken: tok.refresh_token, expiresAt: Date.now() + (tok.expires_in - 60) * 1000 };
    try {
      const me = await json(await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: `Bearer ${acc.accessToken}` } }), 'Chaîne YouTube');
      acc.name = me.items?.[0]?.snippet?.title || 'Chaîne YouTube';
      acc.channelId = me.items?.[0]?.id;
    } catch (e) { acc.name = 'Chaîne YouTube'; }
    return acc;
  },

  async ensureToken(acc) {
    if (acc.expiresAt > Date.now()) return acc;
    if (!acc.refreshToken) throw new Error('Session YouTube expirée : reconnecte le compte.');
    const tok = await json(await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ client_id: cfg.youtube.clientId, client_secret: cfg.youtube.clientSecret, refresh_token: acc.refreshToken, grant_type: 'refresh_token' }),
    }), 'Renouvellement YouTube');
    acc.accessToken = tok.access_token;
    acc.expiresAt = Date.now() + (tok.expires_in - 60) * 1000;
    return acc;
  },

  async publish({ file, title, description, privacy = 'public' }, acc) {
    await this.ensureToken(acc);
    const size = fs.statSync(file).size;
    const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${acc.accessToken}`, 'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(size),
      },
      body: JSON.stringify({
        snippet: { title, description, categoryId: '22' },
        status: { privacyStatus: privacy === 'private' ? 'private' : privacy === 'unlisted' ? 'unlisted' : 'public', selfDeclaredMadeForKids: false },
      }),
    });
    if (!init.ok) await json(init, 'YouTube (préparation)');
    const uploadUrl = init.headers.get('location');
    const res = await fetch(uploadUrl, {
      method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(size) },
      body: fs.createReadStream(file), duplex: 'half',
    });
    const video = await json(res, 'YouTube (envoi)');
    return { remoteId: video.id, url: `https://youtube.com/shorts/${video.id}`, note: video.status?.privacyStatus !== 'public' ? `Visibilité : ${video.status?.privacyStatus}` : '' };
  },

  /* Vidéos récentes de la chaîne + statistiques (YouTube Data API + YouTube Analytics). */
  async fetchVideos(acc, { days = 60 } = {}) {
    await this.ensureToken(acc);
    const H = { Authorization: `Bearer ${acc.accessToken}` };
    const get = async (url, label) => json(await fetch(url, { headers: H }), label);
    const ch = (await get('https://www.googleapis.com/youtube/v3/channels?part=contentDetails,statistics&mine=true', 'YouTube (chaîne)')).items?.[0];
    if (!ch) return { followers: null, videos: [] };
    const followers = Number(ch.statistics?.subscriberCount) || null;
    const since = Date.now() - days * 864e5;
    const pl = await get('https://www.googleapis.com/youtube/v3/playlistItems?' + form({ part: 'contentDetails', playlistId: ch.contentDetails.relatedPlaylists.uploads, maxResults: 50 }), 'YouTube (liste des vidéos)');
    const ids = (pl.items || []).filter((i) => new Date(i.contentDetails.videoPublishedAt).getTime() >= since).map((i) => i.contentDetails.videoId);
    if (!ids.length) return { followers, videos: [] };
    const vids = (await get('https://www.googleapis.com/youtube/v3/videos?' + form({ part: 'snippet,statistics,contentDetails', id: ids.join(',') }), 'YouTube (statistiques)')).items || [];
    const today = new Date().toISOString().slice(0, 10);
    const report = async (params) => {
      const r = await get('https://youtubeanalytics.googleapis.com/v2/reports?' + form({ ids: 'channel==MINE', endDate: today, ...params }), 'YouTube Analytics');
      const cols = (r.columnHeaders || []).map((c) => c.name);
      return (r.rows || []).map((row) => Object.fromEntries(cols.map((c, i) => [c, row[i]])));
    };
    const out = [];
    for (const v of vids) {
      const duration = isoDur(v.contentDetails?.duration);
      const item = {
        remoteId: v.id, url: duration <= 180 ? `https://youtube.com/shorts/${v.id}` : `https://youtu.be/${v.id}`,
        title: v.snippet.title, caption: `${v.snippet.title}\n${v.snippet.description || ''}`.trim(), publishedAt: v.snippet.publishedAt,
        durationSec: duration || null, views: +v.statistics.viewCount || 0, likes: v.statistics.likeCount != null ? +v.statistics.likeCount : null,
        comments: v.statistics.commentCount != null ? +v.statistics.commentCount : null,
        thumbnail: v.snippet.thumbnails?.medium?.url || '',
      };
      // Les données Analytics arrivent avec 1 à 2 jours de décalage : elles complètent quand elles sont prêtes.
      try {
        const [a] = await report({ startDate: v.snippet.publishedAt.slice(0, 10), metrics: 'views,averageViewDuration,shares,likes,comments', filters: `video==${v.id}` });
        if (a) { item.avgWatchSec = a.averageViewDuration ?? null; item.shares = a.shares ?? null; }
        if (duration) {
          const curve = await report({ startDate: v.snippet.publishedAt.slice(0, 10), metrics: 'audienceWatchRatio', dimensions: 'elapsedVideoTimeRatio', filters: `video==${v.id}` });
          if (curve.length) {
            const target = Math.min(1, 3 / duration);
            const near = curve.reduce((b, r) => (Math.abs(r.elapsedVideoTimeRatio - target) < Math.abs(b.elapsedVideoTimeRatio - target) ? r : b));
            item.retention3s = Math.round(Math.min(1, near.audienceWatchRatio) * 1000) / 10;
          }
        }
      } catch (e) { item.statsNote = 'Statistiques détaillées pas encore disponibles'; }
      out.push(item);
    }
    return { followers, videos: out };
  },
};
