"""Décor -> image 3840x2194 très détaillée (briques, écorce, braises) par retouche tuile par tuile.

    python detail4k.py <modele_sdxl> <decor.png> <sortie.png> [force=0.5]

boucle.py s'en sert pour rendre au 4K la matière que l'animation, calculée en 1216x704, ne contient pas.
"""
import sys, time
import cv2
import numpy as np
import torch
from PIL import Image
from diffusers import DPMSolverMultistepScheduler, StableDiffusionXLImg2ImgPipeline

modele, entree, sortie, *force = sys.argv[1:]
force = float(force[0]) if force else .5
L, H, TL, TH = 3840, 2192, 1344, 1024
TEXTE = ("RAW macro photo, sharp close-up of rough weathered old red bricks and crumbly mortar, cracked charred black bark with "
         "alligator pattern, white ash, glowing embers, gritty texture, extremely detailed, sharp focus, 8k")
NEG = "people, text, watermark, cartoon, painting, 3d render, smooth, plastic, blurry, soft"


def flou(im, s):
    r = max(1, int(s / 4))  # grand flou calculé en petit
    p = cv2.GaussianBlur(cv2.resize(im, (L // r, H // r), interpolation=cv2.INTER_AREA), (0, 0), s / r)
    return cv2.resize(p, (L, H))


base = cv2.cvtColor(cv2.resize(cv2.imread(entree), (L, H), interpolation=cv2.INTER_LANCZOS4), cv2.COLOR_BGR2RGB).astype(np.float32)
base = base.clip(0, 255)
# les flammes (jaunes ou blanches) restent telles quelles
flamme = flou(np.clip((base[..., 1] - 75) / 60, 0, 1), 6)[..., None]
# une image agrandie est trop lisse pour que le modèle y invente de la matière : on lui donne un grain à interpréter
r = np.random.default_rng(3)
g = np.zeros((H, L), np.float32)
for poids, taille in ((.5, .8), (.6, 2), (.6, 5), (.4, 12)):
    b = cv2.GaussianBlur(r.standard_normal((H, L)).astype(np.float32), (0, 0), taille)
    g += poids * b / b.std()
g = g[..., None] * (1 - flamme)
grand = Image.fromarray((base * np.exp(.28 * g) + 3 * g).clip(0, 255).astype(np.uint8))

p = StableDiffusionXLImg2ImgPipeline.from_single_file(modele, torch_dtype=torch.bfloat16)
p.scheduler = DPMSolverMultistepScheduler.from_config(p.scheduler.config, algorithm_type="sde-dpmsolver++",
                                                      use_karras_sigmas=True, timestep_spacing="trailing")
p.set_progress_bar_config(disable=True)
p.vae.enable_tiling()
somme, poids = np.zeros((H, L, 3), np.float32), np.zeros((H, L, 1), np.float32)
rampe = lambda n: np.minimum(1, np.minimum(np.arange(1, n + 1), np.arange(n, 0, -1)) / 160)
w = np.outer(rampe(TH), rampe(TL))[..., None]
for y in np.linspace(0, H - TH, 3).astype(int):
    for x in np.linspace(0, L - TL, 4).astype(int):
        t = time.time()
        tuile = p(TEXTE, image=grand.crop((x, y, x + TL, y + TH)), strength=force, negative_prompt=NEG, guidance_scale=2.0,
                  num_inference_steps=round(4 / force), generator=torch.Generator().manual_seed(7)).images[0]
        somme[y:y + TH, x:x + TL] += np.asarray(tuile, np.float32) * w
        poids[y:y + TH, x:x + TL] += w
        print(x, y, round(time.time() - t), "s", flush=True)
neuf = somme / poids
neuf *= np.clip((flou(base, 60) + 4) / (flou(neuf, 60) + 4), .5, 2)  # lumière et teintes d'origine
neuf = base * flamme + neuf * (1 - flamme)
Image.fromarray(neuf.clip(0, 255).round().astype(np.uint8)).save(sortie)
