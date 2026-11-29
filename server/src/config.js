/* Configuration lue depuis server/.env (voir .env.example). */
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const env = process.env;
const PORT = Number(env.PORT || 3000);

function findFont() {
  if (env.FONT_FILE && fs.existsSync(env.FONT_FILE)) return env.FONT_FILE;
  const candidates = [
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/Library/Fonts/Arial Bold.ttf',
    'C:/Windows/Fonts/arialbd.ttf',
    'C:/Windows/Fonts/segoeuib.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
  ];
  return candidates.find((f) => fs.existsSync(f)) || null;
}

module.exports = {
  PORT,
  HOST: env.HOST || '127.0.0.1',
  // Adresse publique du serveur, utilisée pour les retours de connexion (OAuth).
  // Si une plateforme refuse « localhost », mets ici l'adresse https d'un tunnel.
  BASE_URL: (env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, ''),
  DRY_RUN: env.DRY_RUN === '1' || env.DRY_RUN === 'true' || process.argv.includes('--dry-run'),
  FFMPEG: env.FFMPEG_PATH || 'ffmpeg',
  FFPROBE: env.FFPROBE_PATH || 'ffprobe',
  FONT_FILE: findFont(),
  DATA_DIR: env.DATA_DIR || path.join(__dirname, '..', 'data'),

  youtube: { clientId: env.YOUTUBE_CLIENT_ID, clientSecret: env.YOUTUBE_CLIENT_SECRET },
  tiktok: { clientKey: env.TIKTOK_CLIENT_KEY, clientSecret: env.TIKTOK_CLIENT_SECRET },
  instagram: { appId: env.INSTAGRAM_APP_ID, appSecret: env.INSTAGRAM_APP_SECRET, apiVersion: env.INSTAGRAM_API_VERSION || 'v21.0' },
};
