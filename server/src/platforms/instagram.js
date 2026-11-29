/* Instagram Reels — API Instagram avec connexion Instagram (compte professionnel ou créateur).
   La vidéo est envoyée directement depuis ton ordinateur (envoi « resumable »), pas besoin d'adresse publique. */
const fs = require('fs');
const cfg = require('../config');
const { json, form, sleep } = require('./http');

const redirect = () => `${cfg.BASE_URL}/auth/instagram/callback`;
const G = () => `https://graph.instagram.com/${cfg.instagram.apiVersion}`;

module.exports = {
  id: 'instagram',
  label: 'Instagram Reels',
  configured: () => Boolean(cfg.instagram.appId && cfg.instagram.appSecret),

  authUrl(state) {
    return 'https://www.instagram.com/oauth/authorize?' + form({
      client_id: cfg.instagram.appId, redirect_uri: redirect(), response_type: 'code',
      scope: 'instagram_business_basic,instagram_business_content_publish', state,
    });
  },

  async handleCallback(q) {
    const short = await json(await fetch('https://api.instagram.com/oauth/access_token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ client_id: cfg.instagram.appId, client_secret: cfg.instagram.appSecret, grant_type: 'authorization_code', redirect_uri: redirect(), code: q.code }),
    }), 'Connexion Instagram');
    const long = await json(await fetch('https://graph.instagram.com/access_token?' + form({ grant_type: 'ig_exchange_token', client_secret: cfg.instagram.appSecret, access_token: short.access_token })), 'Jeton Instagram');
    const acc = { accessToken: long.access_token, expiresAt: Date.now() + (long.expires_in || 5184000) * 1000, userId: String(short.user_id) };
    try {
      const me = await json(await fetch(`${G()}/me?` + form({ fields: 'user_id,username', access_token: acc.accessToken })), 'Profil Instagram');
      acc.name = '@' + me.username;
      if (me.user_id) acc.userId = String(me.user_id);
    } catch (e) { acc.name = 'Compte Instagram'; }
    return acc;
  },

  // Les jetons Instagram durent 60 jours : on les renouvelle quand il reste moins de 10 jours.
  async ensureToken(acc) {
    if (acc.expiresAt - Date.now() > 10 * 864e5) return acc;
    if (acc.expiresAt < Date.now()) throw new Error('Session Instagram expirée : reconnecte le compte.');
    const t = await json(await fetch('https://graph.instagram.com/refresh_access_token?' + form({ grant_type: 'ig_refresh_token', access_token: acc.accessToken })), 'Renouvellement Instagram');
    acc.accessToken = t.access_token;
    acc.expiresAt = Date.now() + t.expires_in * 1000;
    return acc;
  },

  async publish({ file, caption }, acc) {
    await this.ensureToken(acc);
    const container = await json(await fetch(`${G()}/${acc.userId}/media`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ media_type: 'REELS', upload_type: 'resumable', caption, share_to_feed: 'true', access_token: acc.accessToken }),
    }), 'Instagram (création du Reel)');

    const size = fs.statSync(file).size;
    const up = await fetch(`https://rupload.facebook.com/ig-api-upload/${cfg.instagram.apiVersion}/${container.id}`, {
      method: 'POST',
      headers: { Authorization: `OAuth ${acc.accessToken}`, offset: '0', file_size: String(size), 'Content-Type': 'application/octet-stream' },
      body: fs.createReadStream(file), duplex: 'half',
    });
    await json(up, 'Instagram (envoi de la vidéo)');

    for (let i = 0; i < 60; i++) {
      await sleep(5000);
      const st = await json(await fetch(`${G()}/${container.id}?` + form({ fields: 'status_code,status', access_token: acc.accessToken })), 'Instagram (statut)');
      if (st.status_code === 'FINISHED') break;
      if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') throw new Error(`Instagram a refusé la vidéo : ${st.status || st.status_code}`);
      if (i === 59) throw new Error('Instagram met trop de temps à traiter la vidéo, nouvel essai plus tard.');
    }
    const pub = await json(await fetch(`${G()}/${acc.userId}/media_publish`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ creation_id: container.id, access_token: acc.accessToken }),
    }), 'Instagram (publication)');
    let url = '';
    try { url = (await json(await fetch(`${G()}/${pub.id}?` + form({ fields: 'permalink', access_token: acc.accessToken })), 'Lien')).permalink || ''; } catch (e) { /* facultatif */ }
    return { remoteId: pub.id, url };
  },
};
