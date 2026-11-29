/* TikTok — Content Posting API (publication directe, envoi du fichier). */
const fs = require('fs');
const cfg = require('../config');
const { json, form, sleep } = require('./http');

const API = 'https://open.tiktokapis.com/v2';
const redirect = () => `${cfg.BASE_URL}/auth/tiktok/callback`;
const MB = 1024 * 1024;

async function tokenRequest(params, label) {
  const body = await json(await fetch(`${API}/oauth/token/`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form({ client_key: cfg.tiktok.clientKey, client_secret: cfg.tiktok.clientSecret, ...params }),
  }), label);
  if (body.error) throw new Error(`${label} : ${body.error_description || body.error}`);
  return body;
}

async function api(acc, pathname, payload, label) {
  const body = await json(await fetch(`${API}${pathname}`, {
    method: 'POST', headers: { Authorization: `Bearer ${acc.accessToken}`, 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify(payload || {}),
  }), label);
  if (body.error && body.error.code && body.error.code !== 'ok') throw new Error(`${label} : ${body.error.message || body.error.code}`);
  return body.data;
}

module.exports = {
  id: 'tiktok',
  label: 'TikTok',
  configured: () => Boolean(cfg.tiktok.clientKey && cfg.tiktok.clientSecret),

  authUrl(state) {
    return 'https://www.tiktok.com/v2/auth/authorize/?' + form({
      client_key: cfg.tiktok.clientKey, scope: 'user.info.basic,user.info.stats,video.publish,video.list', response_type: 'code', redirect_uri: redirect(), state,
    });
  },

  async handleCallback(q) {
    const t = await tokenRequest({ code: q.code, grant_type: 'authorization_code', redirect_uri: redirect() }, 'Connexion TikTok');
    const acc = { accessToken: t.access_token, refreshToken: t.refresh_token, openId: t.open_id, expiresAt: Date.now() + (t.expires_in - 60) * 1000 };
    try {
      const me = await json(await fetch(`${API}/user/info/?fields=display_name,username`, { headers: { Authorization: `Bearer ${acc.accessToken}` } }), 'Profil TikTok');
      acc.name = me.data?.user?.display_name || 'Compte TikTok';
    } catch (e) { acc.name = 'Compte TikTok'; }
    return acc;
  },

  async ensureToken(acc) {
    if (acc.expiresAt > Date.now()) return acc;
    const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: acc.refreshToken }, 'Renouvellement TikTok');
    Object.assign(acc, { accessToken: t.access_token, refreshToken: t.refresh_token || acc.refreshToken, expiresAt: Date.now() + (t.expires_in - 60) * 1000 });
    return acc;
  },

  async publish({ file, caption, privacy = 'public' }, acc) {
    await this.ensureToken(acc);
    const creator = await api(acc, '/post/publish/creator_info/query/', {}, 'TikTok (infos créateur)');
    const options = creator.privacy_level_options || [];
    // Tant que l'appli TikTok n'est pas validée (« audit »), seule la visibilité privée est autorisée.
    const wanted = privacy === 'private' ? 'SELF_ONLY' : 'PUBLIC_TO_EVERYONE';
    const privacy_level = options.includes(wanted) ? wanted : options.includes('SELF_ONLY') ? 'SELF_ONLY' : options[0];

    const size = fs.statSync(file).size;
    const chunkSize = size <= 64 * MB ? size : 10 * MB;
    const total = size <= 64 * MB ? 1 : Math.floor(size / chunkSize);
    const init = await api(acc, '/post/publish/video/init/', {
      post_info: { title: caption.slice(0, 2200), privacy_level, disable_duet: false, disable_comment: false, disable_stitch: false, video_cover_timestamp_ms: 1000 },
      source_info: { source: 'FILE_UPLOAD', video_size: size, chunk_size: chunkSize, total_chunk_count: total },
    }, 'TikTok (préparation)');

    const fd = fs.openSync(file, 'r');
    try {
      for (let i = 0; i < total; i++) {
        const start = i * chunkSize;
        const end = i === total - 1 ? size - 1 : start + chunkSize - 1;
        const buf = Buffer.alloc(end - start + 1);
        fs.readSync(fd, buf, 0, buf.length, start);
        const res = await fetch(init.upload_url, {
          method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(buf.length), 'Content-Range': `bytes ${start}-${end}/${size}` }, body: buf,
        });
        if (!res.ok && res.status !== 206) await json(res, `TikTok (envoi ${i + 1}/${total})`);
      }
    } finally { fs.closeSync(fd); }

    // Attendre la fin du traitement côté TikTok
    for (let i = 0; i < 40; i++) {
      await sleep(5000);
      const st = await api(acc, '/post/publish/status/fetch/', { publish_id: init.publish_id }, 'TikTok (statut)');
      if (st.status === 'PUBLISH_COMPLETE') {
        const id = st.publicaly_available_post_id?.[0] || st.publicly_available_post_id?.[0];
        return { remoteId: id || init.publish_id, url: id ? `https://www.tiktok.com/video/${id}` : '', note: privacy_level === 'SELF_ONLY' ? 'Publiée en privé (appli TikTok non validée ou option choisie)' : '' };
      }
      if (st.status === 'FAILED') throw new Error(`TikTok a refusé la vidéo : ${st.fail_reason || 'raison inconnue'}`);
    }
    return { remoteId: init.publish_id, url: '', note: 'Envoyée, toujours en traitement chez TikTok' };
  },

  /* Vidéos récentes + statistiques publiques (TikTok ne fournit ni temps de visionnage ni rétention par API). */
  async fetchVideos(acc, { days = 60 } = {}) {
    await this.ensureToken(acc);
    let followers = null;
    try {
      const me = await json(await fetch(`${API}/user/info/?fields=follower_count`, { headers: { Authorization: `Bearer ${acc.accessToken}` } }), 'TikTok (profil)');
      followers = me.data?.user?.follower_count ?? null;
    } catch (e) { /* autorisation user.info.stats absente */ }
    const fields = 'id,title,video_description,duration,share_url,create_time,like_count,comment_count,share_count,view_count,cover_image_url';
    const since = Date.now() / 1000 - days * 86400;
    const videos = [];
    let cursor;
    for (let page = 0; page < 5; page++) {
      const data = await api(acc, `/video/list/?fields=${fields}`, cursor ? { max_count: 20, cursor } : { max_count: 20 }, 'TikTok (liste des vidéos)');
      for (const v of data.videos || []) {
        if (v.create_time < since) continue;
        videos.push({
          remoteId: v.id, url: v.share_url || '', title: v.title || (v.video_description || '').split('\n')[0], caption: v.video_description || v.title || '',
          publishedAt: new Date(v.create_time * 1000).toISOString(), durationSec: v.duration || null,
          views: v.view_count ?? null, likes: v.like_count ?? null, comments: v.comment_count ?? null, shares: v.share_count ?? null,
          thumbnail: v.cover_image_url || '',
        });
      }
      const oldest = Math.min(...(data.videos || []).map((v) => v.create_time));
      if (!data.has_more || oldest < since) break;
      cursor = data.cursor;
    }
    return { followers, videos };
  },
};
