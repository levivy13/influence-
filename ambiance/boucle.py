"""Clips -> boucle 1080p stable et sans raccord.  python boucle.py <travail> <scene> <sortie.mp4>

L'IA fait légèrement glisser la caméra : chaque image est recalée sur une pose commune, ce qui permet
aussi d'enchaîner les clips par un fondu où seules les flammes changent.
"""
import pathlib, random, subprocess, sys
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d

DEBUT, FIN, FONDU, IPS = 16, 9, 14, 24  # images figées du départ, images floues de la fin, fondu
L, H, ZOOM = 1920, 1080, 1.05
# ciel qui dérive d'un clip à l'autre : on le fige (fractions de l'image : horizon, puis colonne du feu à épargner)
CIEL_FIXE = {"etoiles": (.36, .40, .66)}


def masque_fixe(im):
    """Zones sans flamme : ni très lumineuses, ni proches d'une flamme."""
    m = (im.max(-1) > 200).astype(np.uint8)
    return 255 * (1 - cv2.dilate(m, np.ones((15, 15), np.uint8)))


def poses(clip, ref, ciel=0.0):
    """Similitude image -> référence pour chaque image, suivie de proche en proche puis lissée."""
    g_ref = cv2.cvtColor(ref, cv2.COLOR_RGB2GRAY)
    m = masque_fixe(ref)
    m[:int(ciel * len(m))] = 0  # un ciel qui dérive ne doit pas servir de repère
    p0 = cv2.goodFeaturesToTrack(g_ref, 1200, .01, 7, mask=m)
    out, prec = [], np.eye(3)
    for im in clip:
        g = cv2.cvtColor(im, cv2.COLOR_RGB2GRAY)
        guess = cv2.perspectiveTransform(p0, np.linalg.inv(prec)).astype(np.float32)
        p1, ok, _ = cv2.calcOpticalFlowPyrLK(g_ref, g, p0, guess.copy(), winSize=(31, 31), maxLevel=3,
                                             flags=cv2.OPTFLOW_USE_INITIAL_FLOW)
        ok = ok.ravel() == 1
        A, dedans = cv2.estimateAffinePartial2D(p1[ok], p0[ok], method=cv2.RANSAC, ransacReprojThreshold=2.0)
        if A is not None and dedans.sum() > 40:
            prec = np.vstack([A, [0, 0, 1]])
        out.append(prec[:2].copy())
    return gaussian_filter1d(np.array(out), 2.0, axis=0, mode="nearest")


def charger(travail, ident):
    fs = sorted(pathlib.Path(travail).glob(f"{ident}_*.npy"), key=lambda f: int(f.stem.rsplit("_", 1)[1]))
    clips = [np.load(f)[DEBUT:-FIN] for f in fs]
    ref = clips[0][len(clips[0]) // 2]
    ech = L / ref.shape[1] * ZOOM
    cadre = np.array([[ech, 0, L / 2 - ech * ref.shape[1] / 2], [0, ech, H / 2 - ech * ref.shape[0] / 2], [0, 0, 1]])
    ps = []
    for c in clips:
        p = poses(c, ref, CIEL_FIXE.get(ident, (0,))[0])
        print(ident, "dérive max corrigée (px) :", np.abs(p[:, :, 2]).max().round(1), flush=True)
        ps.append([(cadre @ np.vstack([a, [0, 0, 1]]))[:2] for a in p])
    return clips, ps


def main(travail, ident, sortie, secondes=60):
    clips, ps = charger(travail, ident)

    def image(k, i):
        return cv2.warpAffine(clips[k][i], ps[k][i], (L, H), flags=cv2.INTER_LANCZOS4,
                              borderMode=cv2.BORDER_REPLICATE).astype(np.float32)

    fige = None
    if ident in CIEL_FIXE:
        bas, g, d = CIEL_FIXE[ident]
        fige = np.zeros((H, L), np.float32)
        fige[:int(bas * H)] = 1
        fige[int(.17 * H):, int(g * L):int(d * L)] = 0
        fige = cv2.GaussianBlur(fige, (0, 0), 28)[..., None]
        ciel = image(0, 0)

    # ordre tiré au sort, jamais deux fois le même clip de suite : la répétition ne se remarque pas
    rng, ordre = random.Random(ident), [0]
    total = sum(len(c) - FONDU for c in clips)
    while sum(len(clips[k]) - FONDU for k in ordre) < max(total, secondes * IPS) or (len(clips) > 1 and ordre[-1] == 0):
        ordre.append(rng.choice([k for k in range(len(clips)) if k != ordre[-1]] or [0]))
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{L}x{H}", "-r", str(IPS),
                           "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "5M", "-bufsize", "10M",
                           "-g", "48", "-vf", "scale=out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709",
                           "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", sortie],
                          stdin=subprocess.PIPE)
    for n, k in enumerate(ordre):
        s, fin = ordre[(n + 1) % len(ordre)], len(clips[k]) - FONDU
        for i in range(FONDU, len(clips[k])):
            im = image(k, i)
            if i >= fin:  # fondu en lumière linéaire
                a = (i - fin + 1) / (FONDU + 1)
                im = ((1 - a) * np.maximum(im, 0) ** 2.2 + a * np.maximum(image(s, i - fin), 0) ** 2.2) ** (1 / 2.2)
            if fige is not None:
                im = im * (1 - fige) + ciel * fige
            im += .4 * (im - cv2.GaussianBlur(im, (0, 0), 1.6))
            ff.stdin.write(np.clip(im, 0, 255).astype(np.uint8).tobytes())
    ff.stdin.close()
    if ff.wait():
        sys.exit("échec de l'encodage")


if __name__ == "__main__":
    main(*sys.argv[1:4], *map(int, sys.argv[4:]))
