"""Clips -> boucle 1080p sans raccord.  python boucle.py <travail> <scene> <sortie.mp4>"""
import pathlib, subprocess, sys
import cv2
import numpy as np

travail, ident, sortie = sys.argv[1:]
DEBUT, FONDU, IPS = 16, 28, 24  # images figées du départ à jeter ; durée du fondu entre clips
clips = [np.load(f, mmap_mode="r") for f in sorted(pathlib.Path(travail).glob(f"{ident}_*.npy"),
                                                   key=lambda f: int(f.stem.rsplit("_", 1)[1]))]
ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1920x1080", "-r", str(IPS),
                       "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-maxrate", "6M", "-bufsize", "12M",
                       "-g", "48", "-vf", "scale=out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709",
                       "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", sortie],
                      stdin=subprocess.PIPE)
for k, c in enumerate(clips):
    s = clips[(k + 1) % len(clips)]
    n = len(c)
    for i in range(DEBUT + FONDU, n):
        im = c[i].astype(np.float32)
        j = i - (n - FONDU)
        if j >= 0:  # fondu en lumière linéaire : les flammes se croisent sans s'éteindre
            a = (j + 1) / (FONDU + 1)
            im = ((1 - a) * im ** 2.2 + a * s[DEBUT + j].astype(np.float32) ** 2.2) ** (1 / 2.2)
        im = cv2.resize(im[10:694], (1920, 1080), interpolation=cv2.INTER_LANCZOS4)
        im += .45 * (im - cv2.GaussianBlur(im, (0, 0), 1.6))
        ff.stdin.write(np.clip(im, 0, 255).astype(np.uint8).tobytes())
ff.stdin.close()
sys.exit(ff.wait())
