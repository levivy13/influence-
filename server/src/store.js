/* Petite base de données dans un fichier JSON (server/data/db.json). */
const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('./config');

const MEDIA_DIR = path.join(DATA_DIR, 'media');
fs.mkdirSync(MEDIA_DIR, { recursive: true });
const FILE = path.join(DATA_DIR, 'db.json');

const db = { accounts: {}, campaigns: [], jobs: [] };
try {
  Object.assign(db, JSON.parse(fs.readFileSync(FILE, 'utf8')));
} catch (e) { /* première utilisation */ }

function save() {
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(db, null, 2));
  fs.renameSync(FILE + '.tmp', FILE);
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

module.exports = { db, save, uid, DATA_DIR, MEDIA_DIR };
