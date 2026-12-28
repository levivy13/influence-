"""Cheminée réaliste : un croquis impose bûches fines et grandes flammes, puis SDXL en fait une photo.

    python croquis.py <sdxl.safetensors> <decor.png> [graine]     (~1 min 30)

Sans croquis, le modèle dessine toujours un gros tas de bois. À passer ensuite dans detail4k.py."""
import sys
import cv2
import numpy as np

W,H=1344,768
def bruit(r,s,w=W,h=H):
    n=r.standard_normal((h,w)).astype(np.float32); n=cv2.GaussianBlur(n,(0,0),s[0],sigmaY=s[1]); return n/n.std()
def faire(g):
    r=np.random.default_rng(g); im=np.zeros((H,W,3),np.float32)
    # mur de briques du fond et des côtés, rouge sombre
    im[:]=(26,5,3); mur=np.zeros((H,W),np.float32)
    for y in range(0,H,58):
        cv2.line(mur,(150,y),(W-150,y),1,3)
        for x in range(150+(y//58%2)*75,W-150,150): cv2.line(mur,(x,y),(x,y+58),1,3)
    im*= (1-.6*cv2.GaussianBlur(mur,(0,0),1.5))[...,None]
    for c in(0,1):
        q=np.array([[0,0],[150,40],[150,610],[0,700]],np.int32)
        if c:q[:,0]=W-q[:,0]
        k=np.zeros((H,W),np.uint8); cv2.fillPoly(k,[q],1)
        grad=np.linspace(.35,1.2,H)[:,None]; im=np.where(k[...,None]>0,np.array([120,26,12])*grad[...,None],im)
        for i in range(0,12):
            a=(0,i*62);b=(150,40+i*50); 
            if c:a=(W-a[0],a[1]);b=(W-b[0],b[1])
            cv2.line(im,a,b,(30,6,4),4)
    y,x=np.mgrid[0:H,0:W].astype(np.float32); lum=np.exp(-((x-W/2)/420)**2-((y-430)/260)**2); im+=lum[...,None]*np.array([70,12,4])
    # braises
    b=np.clip((y-600)/50,0,1)*np.exp(-((x-W/2)/470)**6); t=bruit(r,(5,4))+.6*bruit(r,(14,9))
    br=np.clip(t*.6+.35,0,1.3)[...,None]*np.array([235,62,14])+8; im=im*(1-b[...,None])+br*b[...,None]
    # flammes : colonnes déformées par du bruit
    dx=55*bruit(r,(45,30))+22*bruit(r,(16,14)); F=np.zeros((H,W),np.float32)
    for cx,ht,l in ((W*.5+r.integers(-60,60),620,85),(W*.61,520,65),(W*.40,480,60),(W*.27,230,60),(W*.75,260,55),(W*.33,300,40),(W*.68,360,40)):
        u=np.clip((650-y)/ht,0,1.2); F+=np.clip(1-np.abs(x+dx*(.3+u)-cx)/(l*(1.15-u).clip(.05)),0,1)*(u<1)*(y<665)
    F*=np.clip(.75+.55*bruit(r,(13,34)),0,1.6); F=cv2.GaussianBlur(np.clip(F*1.5,0,1),(0,0),2)
    def flam(im,F): return im*(1-F[...,None]**.8)+np.stack([255*F**.35,235*F**.75,150*F**2],-1)*F[...,None]**.8
    im=flam(im,F)
    # bûches fines, basses, en travers
    def buche(a,b,e):
        nonlocal im
        k=np.zeros((H,W),np.uint8); a,b=np.array(a,float),np.array(b,float); n=np.array([-(b-a)[1],(b-a)[0]]);n/=np.linalg.norm(n)
        P=[a+(b-a)*s+n*e*(1+.18*r.standard_normal()) for s in np.linspace(0,1,14)]+[a+(b-a)*s-n*e*(1+.18*r.standard_normal()) for s in np.linspace(1,0,14)]
        cv2.fillPoly(k,[np.int32(P)],1); tx=np.clip(.5+.45*bruit(r,(7,3)),0,1)
        im=np.where(k[...,None]>0,tx[...,None]*np.array([62,30,20])+np.array([10,4,3]),im)
    buche((190,640),(690,560),24);buche((560,520),(1110,590),24);buche((880,650),(1180,690),24);buche((330,700),(620,650),20);buche((520,430),(930,690),20)
    # flammes basses devant
    F2=np.zeros((H,W),np.float32)
    for cx in r.integers(260,1100,9): 
        u=np.clip((700-y)/r.integers(80,150),0,1.2); F2+=np.clip(1-np.abs(x+dx*.5-cx)/(22*(1.1-u).clip(.05)),0,1)*(u<1)*(y<700)
    im=flam(im,cv2.GaussianBlur(np.clip(F2,0,1),(0,0),2))
    return np.clip(im+r.normal(0,5,im.shape),0,255).astype(np.uint8)


if __name__ == "__main__":
    import torch
    from PIL import Image
    from diffusers import DPMSolverMultistepScheduler, StableDiffusionXLImg2ImgPipeline
    from scenes import NEGATIF_CROQUIS, SCENES
    modele, sortie, graine = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2
    p = StableDiffusionXLImg2ImgPipeline.from_single_file(modele, torch_dtype=torch.bfloat16)
    p.scheduler = DPMSolverMultistepScheduler.from_config(p.scheduler.config, algorithm_type="sde-dpmsolver++",
                                                          use_karras_sigmas=True, timestep_spacing="trailing")
    p.vae.enable_tiling()
    p(SCENES["cheminee"], image=Image.fromarray(faire(graine)), strength=.6, negative_prompt=NEGATIF_CROQUIS,
      num_inference_steps=10, guidance_scale=1.7, generator=torch.Generator().manual_seed(graine)).images[0].save(sortie)
