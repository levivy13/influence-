"""Décors fixes : RealVisXL Lightning (licence openrail++). python decors.py <modele> <dossier> [graine] [scene...]"""
import pathlib, sys, time
import torch
from diffusers import DPMSolverMultistepScheduler, StableDiffusionXLPipeline
from scenes import NEGATIF, SCENES, STYLE

modele, sortie, graine, *ids = sys.argv[1:]
sortie = pathlib.Path(sortie); sortie.mkdir(parents=True, exist_ok=True)
p = StableDiffusionXLPipeline.from_single_file(modele, torch_dtype=torch.bfloat16)
p.scheduler = DPMSolverMultistepScheduler.from_config(p.scheduler.config, algorithm_type="sde-dpmsolver++",
                                                      use_karras_sigmas=True, timestep_spacing="trailing")
p.set_progress_bar_config(disable=True)
p.vae.enable_tiling()
for i in ids or SCENES:
    t = time.time()
    im = p(SCENES[i] + STYLE, negative_prompt=NEGATIF, width=1344, height=768, num_inference_steps=6,
           guidance_scale=1.5, generator=torch.Generator().manual_seed(int(graine))).images[0]
    im.save(sortie / f"{i}_{graine}.png")
    print(i, round(time.time() - t), "s", flush=True)
