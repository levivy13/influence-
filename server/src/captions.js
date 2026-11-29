/* Variantes de légende : nouvelle première ligne, autre appel à l'action, hashtags mélangés. */
const shuffle = (arr, rnd = Math.random) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

const OPENERS = [
  (s) => s,
  (s) => `POV : ${lc(s)}`,
  (s) => `${s} (attends la fin 👀)`,
  (s) => `Personne ne parle de ça 👇 ${lc(s)}`,
  (s) => `Tu savais ça ? ${s}`,
  (s) => `${s}… tu en penses quoi ?`,
  (s) => `J’ai testé : ${lc(s)}`,
  (s) => `Ce que j’aurais aimé savoir avant : ${lc(s)}`,
  (s) => `On en parle ? ${s}`,
  (s) => `Arrête de scroller : ${lc(s)}`,
];
const CTAS = ['', 'Dis-moi en commentaire 👇', 'Envoie ça à quelqu’un qui doit voir ça', 'Enregistre pour plus tard 📌', 'Abonne-toi pour la suite', 'Tu es team 1 ou team 2 ?'];

function lc(s) { return s ? s.charAt(0).toLowerCase() + s.slice(1) : s; }

/* index 0 = légende d'origine ; les suivants sont réécrits. */
function captionVariant(caption, index, rnd = Math.random) {
  if (!caption || index === 0) return caption || '';
  const tags = caption.match(/#[\p{L}\p{N}_]+/gu) || [];
  const body = caption.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]+\n/g, '\n').trim();
  const lines = body.split('\n');
  const first = (lines[0] || '').trim().replace(/[.!]+$/, '');
  const rest = lines.slice(1).join('\n').trim();
  const opener = OPENERS[1 + ((index - 1) % (OPENERS.length - 1))];
  const cta = CTAS[index % CTAS.length];
  const t = shuffle(tags, rnd);
  if (t.length > 3 && index % 2) t.pop();
  return [first ? opener(first) : '', rest, cta, t.join(' ')].filter(Boolean).join('\n\n');
}

/* Adapte la légende aux limites de chaque plateforme. */
function fitCaption(platform, caption, title) {
  if (platform === 'youtube') {
    const t = (title || caption.split('\n')[0] || 'Vidéo').replace(/#[\p{L}\p{N}_]+/gu, '').trim();
    const withTag = /#shorts/i.test(t) ? t : `${t} #Shorts`;
    return { title: withTag.slice(0, 100), description: caption.slice(0, 4900) };
  }
  if (platform === 'snapchat') return { caption: caption.slice(0, 160) };
  if (platform === 'instagram') return { caption: caption.slice(0, 2200) };
  return { caption: caption.slice(0, 2200) };
}

module.exports = { captionVariant, fitCaption, shuffle };
