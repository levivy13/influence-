/* YouTube Shorts — YouTube Data API v3 (envoi « resumable »). */
const fs = require('fs');
const cfg = require('../config');
const { json, form } = require('./http');

const SCOPES = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly';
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
};
