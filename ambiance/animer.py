"""Animation des décors en clips de vrai feu : LTX-Video 2B distillé (image -> vidéo).

    python animer.py textes  <modeles> <travail>
    python animer.py clips   <modeles> <travail> <dossier_decors> <nb_clips> <scene>...   (tour par tour, reprend où il s'est arrêté)
"""
import pathlib, sys, time
import numpy as np
import torch

from scenes import MOUVEMENT, MOUVEMENTS

mode, modeles, travail, *reste = sys.argv[1:]
M, W = pathlib.Path(modeles), pathlib.Path(travail)
W.mkdir(parents=True, exist_ok=True)
L, H, N = 1216, 704, 161  # 6,7 s à 24 i/s
SIGMAS = [1.0, 0.98125, 0.909375, 0.725, 0.421875]  # calendrier distillé, allégé pour le calcul sur processeur


def textes():
    from transformers import T5EncoderModel, T5Tokenizer
    tok = T5Tokenizer.from_pretrained(M / "ltx/tokenizer")
    enc = T5EncoderModel.from_pretrained(M / "t5", dtype=torch.bfloat16)
    for ident, detail in MOUVEMENTS.items():
        j = tok(MOUVEMENT + detail, padding="max_length", max_length=128, truncation=True, return_tensors="pt")
        with torch.no_grad():
            e = enc(j.input_ids, attention_mask=j.attention_mask)[0]
        torch.save((e, j.attention_mask), W / f"{ident}.pt")
        print("texte", ident, flush=True)


def clips(decors, nb, *idents):
    from PIL import Image
    from diffusers import (AutoencoderKLLTXVideo, FlowMatchEulerDiscreteScheduler, LTXConditionPipeline,
                           LTXVideoTransformer3DModel)
    from diffusers.pipelines.ltx.pipeline_ltx_condition import LTXVideoCondition
    f = str(M / "ltx.safetensors")
    tr = LTXVideoTransformer3DModel.from_single_file(f, config=str(M / "ltx"), subfolder="transformer", torch_dtype=torch.bfloat16)
    vae = AutoencoderKLLTXVideo.from_single_file(f, torch_dtype=torch.bfloat16)
    vae.enable_tiling()
    p = LTXConditionPipeline(scheduler=FlowMatchEulerDiscreteScheduler(), vae=vae, text_encoder=None, tokenizer=None, transformer=tr)
    for k in range(int(nb)):
        for ident in idents:
            cible = W / f"{ident}_{k}.npy"
            if cible.exists():
                continue
            e, m = torch.load(W / f"{ident}.pt")
            im = Image.open(pathlib.Path(decors) / f"{ident}.png").convert("RGB").resize((L, H), Image.LANCZOS)
            t = time.time()
            v = p(conditions=[LTXVideoCondition(image=im, frame_index=0)], prompt_embeds=e, prompt_attention_mask=m,
                  width=L, height=H, num_frames=N, frame_rate=24, guidance_scale=1.0,
                  timesteps=[1000 * s for s in SIGMAS], decode_timestep=0.05, decode_noise_scale=0.025,
                  image_cond_noise_scale=0.0, generator=torch.Generator().manual_seed(1000 + k), output_type="np").frames[0]
            with open(W / "tmp", "wb") as f:
                np.save(f, (np.asarray(v) * 255).round().astype(np.uint8))
            (W / "tmp").rename(cible)
            print("clip", ident, k, round(time.time() - t), "s", flush=True)


textes() if mode == "textes" else clips(*reste)
