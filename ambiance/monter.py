"""Boucle + bande-son unique -> vidéo longue.  python monter.py <scene> <sortie.mp4> [secondes]"""
import json, pathlib, subprocess, sys
import son

ICI = pathlib.Path(__file__).parent


def monter(v, sortie, duree=7200):
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-stream_loop", "-1", "-i", str(ICI / "boucles" / f"{v['scene']}.mp4"),
                           "-f", "s16le", "-ar", str(son.SR), "-ac", "2", "-i", "-", "-map", "0:v", "-map", "1:a",
                           "-c:v", "copy", "-af", "lowpass=f=15000,volume=-4dB,alimiter=limit=0.5:attack=5:release=60:level=false", "-c:a", "aac", "-b:a", "320k", "-t", str(duree),
                           "-movflags", "+faststart", str(sortie)], stdin=subprocess.PIPE)
    son.ecrire(ff.stdin, duree, v["son"], v["graine"])
    ff.stdin.close()
    if ff.wait():
        raise RuntimeError("échec du montage")


if __name__ == "__main__":
    v = next(v for v in json.loads((ICI / "videos.json").read_text()) if v["scene"] == sys.argv[1])
    monter(v, sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 7200)
