/* Analyse technique d'un fichier vidéo avec ffmpeg (même format de résultat que l'analyse du navigateur) :
   format, rythme du montage (changements de plan), luminosité, silence au début, volume. */
const { spawn } = require('child_process');
const { FFMPEG } = require('./config');
const { probe } = require('./variants');

function ff(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ['-hide_banner', '-nostats', ...args], { windowsHide: true });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve({ out, err }) : reject(new Error(`ffmpeg (analyse) code ${code} : ${err.slice(-300)}`))));
  });
}

async function analyzeVideo(file) {
  const info = await probe(file);
  const duration = info.duration;

  // Changements de plan : détection de scène de ffmpeg (seuil 0,3).
  const scenes = await ff(['-i', file, '-an', '-vf', "scale=160:-2,select='gt(scene,0.3)',metadata=print:file=-", '-f', 'null', '-']);
  const times = [...scenes.out.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));
  const cutsFirst3 = times.filter((t) => t <= 3).length;

  // Luminosité moyenne (une image par seconde).
  const lum = await ff(['-i', file, '-an', '-vf', 'fps=1,scale=64:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-']);
  const ys = [...lum.out.matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]));

  let audio = null, audioError = null;
  if (info.hasAudio) {
    const a = await ff(['-i', file, '-vn', '-af', 'silencedetect=n=-35dB:d=0.3,volumedetect', '-f', 'null', '-']);
    const firstStart = /silence_start: (-?[\d.]+)/.exec(a.err);
    const firstEnd = /silence_end: ([\d.]+)/.exec(a.err);
    const mean = /mean_volume: (-?[\d.]+) dB/.exec(a.err);
    const silenceStart = firstStart && Number(firstStart[1]) < 0.05 ? (firstEnd ? Number(firstEnd[1]) : duration) : 0;
    audio = { silenceStart, loudnessDb: mean ? Number(mean[1]) : null };
  } else audioError = 'Pas de piste audio.';

  return {
    duration: Math.round(duration * 10) / 10, width: info.width, height: info.height,
    cutsFirst3, cutsPerMin: duration > 0 ? Math.round((times.length / duration) * 600) / 10 : null,
    brightness: ys.length ? ys.reduce((p, q) => p + q, 0) / ys.length : null,
    audio, audioError, analyzedAt: new Date().toISOString(), by: 'serveur',
  };
}

module.exports = { analyzeVideo };
