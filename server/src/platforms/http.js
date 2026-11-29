/* Petits utilitaires HTTP communs aux plateformes. */
async function json(res, label) {
  const text = await res.text();
  let body;
  try { body = text ? JSON.parse(text) : {}; } catch (e) { body = { raw: text }; }
  if (!res.ok) {
    const msg = body.error_description || body.error?.message || body.error?.code || body.error || body.message || text || res.statusText;
    throw new Error(`${label} : ${res.status} ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`.slice(0, 600));
  }
  return body;
}

const form = (obj) => new URLSearchParams(Object.entries(obj).filter(([, v]) => v != null)).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { json, form, sleep };
