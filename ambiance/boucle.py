"""Clips -> boucle 1080p stable et sans raccord.  python boucle.py <travail> <scene> <sortie.mp4> [secondes] [decor_4k.png]

    python boucle.py plaque <travail> <scene> <plaque.png>   (décor sans flammes, pour detail4k.py)

L'IA fait légèrement tourner la caméra : chaque image est recalée, zone par zone, sur une pose commune, ce qui permet
aussi d'enchaîner les clips par un fondu où seules les flammes changent.
"""
import pathlib, random, subprocess, sys, warnings
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d

DEBUT, FIN, FONDU, IPS = 16, 9, 14, 24  # images figées du départ, images floues de la fin, fondu
L, H = 1920, 1080
TEINTE = np.array([.8, 1.4, 2.6], np.float32)  # extinction par canal : le bleu puis le vert partent d'abord
GRILLE = (49, 29)  # finesse de la correction locale
# bandes horizontales qui bougent vraiment (fractions de la hauteur) : vagues, aurore
VIVANT = {"plage": ((0, .32),), "aurore": ((0, .19),)}
# ciel qui dérive d'un clip à l'autre : on le fige (fractions de l'image : horizon, puis colonne du feu à épargner)
CIEL_FIXE = {"etoiles": (.36, .40, .66)}


def masque_fixe(im):
    """Zones sans flamme : ni très lumineuses, ni proches d'une flamme."""
    m = (im.max(-1) > 200).astype(np.uint8)
    return 255 * (1 - cv2.dilate(m, np.ones((15, 15), np.uint8)))


def poses(clip, ref, vivant=()):
    """Position de chaque point de la référence dans chaque image : similitude + correction locale.

    La caméra tourne un peu autour du feu : le fond et les bûches ne glissent pas de la même façon, une
    correction globale ne suffit pas. Renvoie les similitudes inverses et une grille de corrections."""
    g_ref = cv2.cvtColor(ref, cv2.COLOR_RGB2GRAY)
    h, w = g_ref.shape
    m = masque_fixe(ref)
    for haut, bas in vivant:  # eau, aurore : un vrai mouvement ne doit pas servir de repère
        m[int(haut * h):int(bas * h)] = 0
    # points répartis par case, sinon les bûches contrastées les prennent tous
    p0 = []
    for y in range(0, h, h // 8):
        for x in range(0, w, w // 12):
            z = np.zeros_like(m)
            z[y:y + h // 8, x:x + w // 12] = m[y:y + h // 8, x:x + w // 12]
            p = cv2.goodFeaturesToTrack(g_ref, 25, .02, 6, mask=z)
            if p is not None:
                p0.append(p)
    p0 = np.concatenate(p0)
    pts = p0[:, 0]
    gx, gy = np.meshgrid(np.linspace(0, w - 1, GRILLE[0]), np.linspace(0, h - 1, GRILLE[1]))
    d2 = (gx[..., None] - pts[:, 0]) ** 2 + (gy[..., None] - pts[:, 1]) ** 2
    poids = np.exp(-d2 / (2 * 32 ** 2)) + .003 * np.exp(-d2 / (2 * 130 ** 2))
    proches = np.argsort(((pts[:, None] - pts[None]) ** 2).sum(-1), axis=1)[:, :12]
    inv, champs, guess = [], [], p0.copy()
    B, position, perdu = np.eye(3)[:2], pts.copy(), np.full(len(pts), 40)  # départ : tout écart est admis
    for im in clip:
        g = cv2.cvtColor(im, cv2.COLOR_RGB2GRAY)
        p1, ok, _ = cv2.calcOpticalFlowPyrLK(g_ref, g, p0, guess.astype(np.float32), winSize=(31, 31), maxLevel=3,
                                             flags=cv2.OPTFLOW_USE_INITIAL_FLOW)
        ret, ok2, _ = cv2.calcOpticalFlowPyrLK(g, g_ref, p1, p0.copy(), winSize=(31, 31), maxLevel=3,
                                               flags=cv2.OPTFLOW_USE_INITIAL_FLOW)
        ok = (ok & ok2).ravel() == 1
        ok &= np.linalg.norm((ret - p0)[:, 0], axis=1) < 1.5
        A, dedans = cv2.estimateAffinePartial2D(p0[ok], p1[ok], method=cv2.RANSAC, ransacReprojThreshold=2.0)
        if A is not None and dedans.sum() > 40:
            B = A
        base = cv2.transform(p0, B)[:, 0]
        r = p1[:, 0] - base
        r[~ok] = np.nan
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            med = np.nanmedian(r[proches], axis=1)
        # écarte étincelles et faux suivis : un point doit s'accorder avec ses voisins et avec l'image d'avant
        bon = ok & (np.linalg.norm(r - med, axis=1) < 4) & (np.linalg.norm(base + med - position, axis=1) < 5 + perdu)
        bon &= np.linalg.norm(med, axis=1) < 40
        q = poids * bon
        champs.append(np.stack([(q * np.where(bon, r[:, c], 0)).sum(-1) / (q.sum(-1) + 1e-5) for c in (0, 1)], -1))
        position = np.where(bon[:, None], base + med, position)
        perdu = np.where(bon, 0, perdu + 1)  # plus un point est perdu, plus on tolère d'écart pour le reprendre
        guess = position[:, None]
        inv.append(B)
    # même lissage pour les deux : sinon, quand la similitude change d'appui, leur somme fait une secousse
    lisse = lambda v: gaussian_filter1d(np.array(v), 3.0, axis=0, mode="nearest")
    return lisse(inv), lisse(champs).astype(np.float32)


def lire(pose, i, X, Y, w, h):
    """Pour chaque point (X, Y) de la référence, où lire dans l'image i du clip."""
    B, c = pose[0][i], pose[1][i]
    f = cv2.remap(c, X * ((GRILLE[0] - 1) / (w - 1)), Y * ((GRILLE[1] - 1) / (h - 1)), cv2.INTER_LINEAR,
                  borderMode=cv2.BORDER_REPLICATE)
    return ((B[0, 0] * X + B[0, 1] * Y + B[0, 2] + f[..., 0]).astype(np.float32),
            (B[1, 0] * X + B[1, 1] * Y + B[1, 2] + f[..., 1]).astype(np.float32))


def charger(travail, ident):
    fs = sorted(pathlib.Path(travail).glob(f"{ident}_*.npy"), key=lambda f: int(f.stem.rsplit("_", 1)[1]))
    clips = [np.load(f)[DEBUT:-FIN] for f in fs]
    ref = clips[0][0]  # tous les clips partent du même décor : c'est là qu'ils se ressemblent le plus
    h, w = ref.shape[:2]
    vivant = VIVANT.get(ident, ())
    if ident in CIEL_FIXE:
        vivant = ((0, CIEL_FIXE[ident][0]), *vivant)
    ps = [poses(c, ref, vivant) for c in clips]

    def grille(zoom, l, h_):
        """Position, dans la référence, de l x h_ pixels de sortie, bords compris."""
        ech = L / w * zoom
        x = (np.linspace(.5, L - .5, l) - L / 2) / ech + w / 2
        y = (np.linspace(.5, H - .5, h_) - H / 2) / ech + h / 2
        return np.meshgrid(x.astype(np.float32), y.astype(np.float32))

    # plus petit zoom pour lequel aucun bord vide n'apparaît
    for zoom in np.arange(1.02, 1.2, .01):
        vide = 0
        for k, c in enumerate(clips):
            for i in range(0, len(c), 4):
                X, Y = lire(ps[k], i, *grille(zoom, 48, 27), w, h)
                vide = max(vide, -X.min(), X.max() - w + 1, -Y.min(), Y.max() - h + 1)
        if vide < 1.5:
            break
    print(f"{ident} : zoom {zoom:.2f}, bord vide {vide:.1f} px, correction locale max "
          f"{max(np.abs(p[1]).max() for p in ps):.1f} px", flush=True)
    G = grille(zoom, L, H)
    return clips, ps, G


def plaque(travail, ident, sortie):
    """Décor sans les flammes : centile bas de toutes les images recalées. À passer ensuite dans detail4k.py."""
    clips, ps, _ = charger(travail, ident)
    h, w = clips[0].shape[1:3]
    X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    pile = np.stack([cv2.remap(c[i], *lire(p, i, X, Y, w, h), cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
                     for c, p in zip(clips, ps) for i in range(0, len(c), 3 * len(clips))])
    cv2.imwrite(sortie, np.percentile(pile, 25, axis=0).astype(np.uint8)[..., ::-1])


def matiere(fichier, G, w, h):
    """Détails fins du décor 4K, en rapport autour de 1 : multipliés par l'image, ils gardent la lumière du feu."""
    d = cv2.cvtColor(cv2.imread(fichier), cv2.COLOR_BGR2RGB)
    e = d.shape[1] / w
    d = cv2.remap(d, (G[0] + .5) * e - .5, (G[1] + .5) * d.shape[0] / h - .5, cv2.INTER_LANCZOS4,
                  borderMode=cv2.BORDER_REPLICATE).astype(np.float32).mean(-1)
    return np.clip((d + 10) / (cv2.GaussianBlur(d, (0, 0), 1.3 * L / w) + 10), .45, 2.2)[..., None]


def main(travail, ident, sortie, secondes=60, decor4k=None):
    global L, H
    if decor4k:
        L, H = 3840, 2160
    clips, ps, G = charger(travail, ident)
    h, w = clips[0].shape[1:3]
    grain = matiere(decor4k, G, w, h) if decor4k else None

    def image(k, i):
        im = cv2.remap(clips[k][i], *lire(ps[k], i, *G, w, h), cv2.INTER_LANCZOS4,
                       borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        if grain is None:
            return im
        # pas de matière de brique à travers les flammes (jaunes ou blanches ; les braises, rouges, la gardent)
        petit = cv2.resize(im[..., 1], (L // 4, H // 4), interpolation=cv2.INTER_AREA)
        flamme = cv2.resize(cv2.GaussianBlur(np.clip((petit - 70) / 70, 0, 1), (0, 0), 2), (L, H))[..., None]
        return im * (flamme + (1 - flamme) * grain)

    fige = None
    if ident in CIEL_FIXE:
        bas, g, d = CIEL_FIXE[ident]
        zone = np.zeros((H, L), np.float32)
        zone[:int(bas * H)] = 1
        zone = cv2.GaussianBlur(zone, (0, 0), 28)
        colonne = np.zeros((H, L), np.float32)
        colonne[int(.1 * H):, int(g * L):int(d * L)] = 1
        colonne = cv2.GaussianBlur(colonne, (0, 0), 28)

        def fige(im):
            """1 = ciel figé, 0 = image vivante : dans la colonne du feu, les flammes passent devant le ciel."""
            flamme = np.clip((im[..., 0] - im[..., 2] - 95) / 45, 0, 1) * np.clip((im[..., 0] - 110) / 50, 0, 1)
            flamme = np.clip(1.3 * cv2.GaussianBlur(cv2.dilate(flamme, np.ones((9, 9))), (0, 0), 5), 0, 1)
            return (zone * (1 - colonne * flamme))[..., None]

        # image du ciel la moins cachée par les flammes, prise au début d'un clip
        cache = lambda ki: ((zone[..., None] - fige(image(*ki)))).sum()
        ciel = image(*min(((k, i) for k in range(len(clips)) for i in range(0, 40, 2)), key=cache))

    # ordre tiré au sort, jamais deux fois le même clip de suite : la répétition ne se remarque pas
    rng, ordre = random.Random(ident), [0]
    total = sum(len(c) - FONDU for c in clips)
    while sum(len(clips[k]) - FONDU for k in ordre) < max(total, secondes * IPS) or (len(clips) > 1 and ordre[-1] == 0):
        ordre.append(rng.choice([k for k in range(len(clips)) if k != ordre[-1]] or [0]))
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{L}x{H}", "-r", str(IPS),
                           "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "10M" if decor4k else "5M", "-bufsize", "20M" if decor4k else "10M",
                           "-g", "48", "-vf", "scale=out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709",
                           "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", sortie],
                          stdin=subprocess.PIPE)
    for n, k in enumerate(ordre):
        s, fin = ordre[(n + 1) % len(ordre)], len(clips[k]) - FONDU
        for i in range(FONDU, len(clips[k])):
            im = image(k, i)
            if i >= fin:  # le décor commun reste ; l'ancienne flamme meurt en orange, la nouvelle naît de même
                a = (i - fin + 1) / (FONDU + 1)
                suite = image(s, i - fin)
                commun = np.minimum(im, suite)
                im = commun + (im - commun) * (1 - a) ** TEINTE + (suite - commun) * a ** TEINTE
            if fige is not None:
                f = fige(im)
                im = im * (1 - f) + ciel * f
            im += .4 * (im - cv2.GaussianBlur(im, (0, 0), 1.6 * L / 1920))
            ff.stdin.write(np.clip(im, 0, 255).astype(np.uint8).tobytes())
    ff.stdin.close()
    if ff.wait():
        sys.exit("échec de l'encodage")


if __name__ == "__main__":
    if sys.argv[1] == "plaque":
        plaque(*sys.argv[2:5])
    else:
        main(*sys.argv[1:4], int(sys.argv[4]) if len(sys.argv) > 4 else 60, *sys.argv[5:6])
