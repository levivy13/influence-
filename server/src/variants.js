/* Création automatique de variantes avec ffmpeg :
   nouvelle accroche à l'écran, début/fin coupés, recadrage, vitesse, couleurs, miroir (option),
   format normalisé en 1080×1920 (fond flou si la vidéo n'est pas verticale). */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { FFMPEG, FFPROBE, FONT_FILE } = require('./config');

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { ...opts, windowsHide: true });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => { err += d; if (err.length > 20000) err = err.slice(-20000); });
    p.on('error', (e) => reject(new Error(`Impossible de lancer ${cmd} : ${e.message}. Installe ffmpeg (voir server/README.md).`)));
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${path.basename(cmd)} a échoué (code ${code}) : ${err.split('\n').slice(-6).join(' ')}`))));
  });
}

async function probe(file) {
  const out = await run(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]);
  const j = JSON.parse(out);
  const v = j.streams.find((s) => s.codec_type === 'video');
  if (!v) throw new Error('Aucune piste vidéo dans ce fichier.');
  let w = v.width, h = v.height;
  const rot = Number(v.tags?.rotate || v.side_data_list?.find((s) => s.rotation != null)?.rotation || 0);
  if (Math.abs(rot) === 90 || Math.abs(rot) === 270) [w, h] = [h, w];
  return { duration: Number(j.format.duration || v.duration || 0), width: w, height: h, hasAudio: j.streams.some((s) => s.codec_type === 'audio') };
}

/* Générateur pseudo-aléatoire reproductible : une même variante donne toujours le même résultat. */
function rng(seed) {
  let a = 0;
  for (const c of String(seed)) a = (Math.imul(31, a) + c.charCodeAt(0)) | 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* Réglages d'une variante. level 0 = juste remis au bon format ; plus le niveau monte, plus ça change. */
function planVariant({ seed, level = 1, hook = '', allowMirror = false }) {
  const r = rng(seed);
  const between = (a, b) => a + r() * (b - a);
  if (level === 0) return { trimStart: 0, trimEnd: 0, zoom: 1, dx: 0, dy: 0, speed: 1, brightness: 0, contrast: 1, saturation: 1, mirror: false, hook, hookDuration: 3, volume: 1 };
  const k = Math.min(level, 3) / 3; // intensité 0..1
  return {
    trimStart: +between(0.2, 0.4 + 0.6 * k).toFixed(2),
    trimEnd: +between(0, 0.2 + 0.4 * k).toFixed(2),
    zoom: +between(1.03, 1.06 + 0.06 * k).toFixed(3),
    dx: +between(-0.5, 0.5).toFixed(2), // décalage du recadrage (fraction de la marge disponible)
    dy: +between(-0.5, 0.5).toFixed(2),
    speed: +(r() < 0.5 ? between(0.96, 0.99) : between(1.01, 1.03 + 0.02 * k)).toFixed(3),
    brightness: +between(-0.02, 0.04).toFixed(3),
    contrast: +between(1.0, 1.06 + 0.04 * k).toFixed(3),
    saturation: +between(0.95, 1.12 + 0.08 * k).toFixed(3),
    mirror: allowMirror && r() < 0.5,
    hook,
    hookDuration: +between(2.5, 3.5).toFixed(1),
    volume: +between(0.95, 1.08).toFixed(2),
  };
}

function wrap(text, max = 22) {
  const words = text.trim().split(/\s+/), lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > max && line) { lines.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 4).join('\n');
}

async function makeVariant(input, output, p) {
  const info = await probe(input);
  const W = 1080, H = 1920;
  const start = Math.min(p.trimStart, Math.max(0, info.duration - 1));
  const end = Math.max(start + 1, info.duration - p.trimEnd);
  const vertical = info.width / info.height < 0.62;

  // Dossier temporaire : police et texte copiés à côté pour éviter les soucis de chemins (Windows, espaces…).
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilab-'));
  try {
    const chain = [];
    let graph;
    const zoomW = Math.round((W * p.zoom) / 2) * 2, zoomH = Math.round((H * p.zoom) / 2) * 2;
    const cx = `(${zoomW}-${W})/2*(1+${p.dx})`, cy = `(${zoomH}-${H})/2*(1+${p.dy})`;
    const trim = `trim=start=${start}:end=${end},setpts=PTS-STARTPTS`;
    if (vertical) {
      graph = `[0:v]${trim},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}[base];`;
    } else {
      // vidéo horizontale ou carrée : fond flou + vidéo au centre
      graph = `[0:v]${trim},split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=30:5[bg];[b]scale=${W}:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2[base];`;
    }
    chain.push(`scale=${zoomW}:${zoomH}`, `crop=${W}:${H}:${cx}:${cy}`);
    if (p.mirror) chain.push('hflip');
    chain.push(`eq=brightness=${p.brightness}:contrast=${p.contrast}:saturation=${p.saturation}`);
    if (p.speed !== 1) chain.push(`setpts=PTS/${p.speed}`);
    if (p.hook && FONT_FILE) {
      fs.copyFileSync(FONT_FILE, path.join(tmp, 'font.ttf'));
      fs.writeFileSync(path.join(tmp, 'hook.txt'), wrap(p.hook));
      chain.push(`drawtext=fontfile=font.ttf:textfile=hook.txt:fontsize=76:fontcolor=white:borderw=7:bordercolor=black@0.85:line_spacing=14:x=(w-text_w)/2:y=h*0.15:enable='between(t,0,${p.hookDuration})'`);
    }
    chain.push('fps=30', 'format=yuv420p');
    graph += `[base]${chain.join(',')}[v]`;
    const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', path.resolve(input)];
    if (info.hasAudio) {
      let tempo = `atempo=${p.speed}`;
      graph += `;[0:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS,${tempo},volume=${p.volume}[a]`;
    }
    args.push('-filter_complex', graph, '-map', '[v]');
    if (info.hasAudio) args.push('-map', '[a]', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100');
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-profile:v', 'high', '-map_metadata', '-1', '-movflags', '+faststart', path.resolve(output));
    await run(FFMPEG, args, { cwd: tmp });
    const out = await probe(output);
    return { duration: out.duration, width: out.width, height: out.height, size: fs.statSync(output).size, hookDrawn: Boolean(p.hook && FONT_FILE) };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function checkTools() {
  const res = { ffmpeg: false, font: FONT_FILE };
  try { await run(FFMPEG, ['-version']); await run(FFPROBE, ['-version']); res.ffmpeg = true; } catch (e) { res.error = e.message; }
  return res;
}

module.exports = { probe, planVariant, makeVariant, checkTools };
