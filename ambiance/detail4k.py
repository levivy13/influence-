"""Décor -> image 3840x2194 très détaillée (briques, écorce, braises) par retouche tuile par tuile.

    python detail4k.py <modele_sdxl> <decor.png> <sortie.png> [force=0.3]

boucle.py s'en sert pour rendre au 4K la matière que l'animation, calculée en 1216x704, ne contient pas.
"""
import sys, time
import numpy as np
import torch
from PIL import Image
from diffusers import DPMSolverMultistepScheduler, StableDiffusionXLImg2ImgPipeline

modele, entree, sortie, *force = sys.argv[1:]
force = float(force[0]) if force else .3
L, H, TL, TH = 3840, 2192, 1344, 1024
TEXTE = ("RAW macro photo inside a dark red brick fireplace, rough old brick and mortar texture, cracked charred black bark, "
         "white ash, glowing red embers, crisp translucent yellow flames, extremely detailed, sharp focus, realistic, 8k")
NEG = "people, text, watermark, cartoon, painting, 3d render, extra logs, smooth plastic, blurry, noise"
p = StableDiffusionXLImg2ImgPipeline.from_single_file(modele, torch_dtype=torch.bfloat16)
p.scheduler = DPMSolverMultistepScheduler.from_config(p.scheduler.config, algorithm_type="sde-dpmsolver++",
                                                      use_karras_sigmas=True, timestep_spacing="trailing")
p.set_progress_bar_config(disable=True)
p.vae.enable_tiling()
grand = Image.open(entree).convert("RGB").resize((L, H), Image.LANCZOS)
somme, poids = np.zeros((H, L, 3)), np.zeros((H, L, 1))
rampe = lambda n: np.minimum(1, np.minimum(np.arange(1, n + 1), np.arange(n, 0, -1)) / 160)
w = np.outer(rampe(TH), rampe(TL))[..., None]
for y in np.linspace(0, H - TH, 3).astype(int):
    for x in np.linspace(0, L - TL, 4).astype(int):
        t = time.time()
        tuile = p(TEXTE, image=grand.crop((x, y, x + TL, y + TH)), strength=force, negative_prompt=NEG, guidance_scale=1.5,
                  num_inference_steps=round(3 / force), generator=torch.Generator().manual_seed(7)).images[0]
        somme[y:y + TH, x:x + TL] += np.asarray(tuile, float) * w
        poids[y:y + TH, x:x + TL] += w
        print(x, y, round(time.time() - t), "s", flush=True)
Image.fromarray((somme / poids).round().astype(np.uint8)).save(sortie)
