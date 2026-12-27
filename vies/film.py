#!/usr/bin/env python3
"""python -m vies.film vies/episodes/x.txt [--check] [--still 5 60]   "Destin Volé": a whole real life told in the second person."""
import argparse
import hashlib
import json
import math
import multiprocessing as mp
import os
import re
import subprocess
import tempfile
import wave

import numpy as np
import skia

from studio import audio, draw
from studio.draw import SAMP, back, clamp, col, draw_icon, ease, fill, lin, path, rad, rnd, stroke
from .people import person
from .sets import G, H, INK, PLACES, PAL, W, scene

FPS, SR = 24, audio.SR
RED, GOLD, PAPER = "#c8283c", "#f2b84b", "#f4ecda"
FACE = skia.Typeface.MakeFromFile(os.path.join(draw.ROOT, "assets", "Anton.ttf"))
VOICE = os.environ.get("VIES_VOICE", "ff_siwis")
MOOD = {"neutre", "joie", "colere", "ruse", "triste", "peur", "choc", "mort", "dort"}
POSE = {"debout", "bras", "pointe", "mains", "poing", "prie", "porte", "marche", "court", "tremble", "tombe", "frappe", "assis"}
audio.MOODS.update({
    "tension": (88, [(57, 1), (57, 1), (53, 0), (52, 0)], "marimba", "pad", .7),
    "drame": (66, [(57, 1), (53, 0), (50, 1), (52, 0)], "bell", "pad", 0),
    "cavale": (138, [(57, 1), (55, 0), (53, 0), (52, 0)], "marimba", "pad", 1.2),
    "gloire": (104, [(57, 0), (62, 0), (54, 1), (64, 0)], "bell", "uke", .9)})


def T(c, s, x, y, size, color=PAPER, outline=INK, ow=.16, align="c"):
    f = skia.Font(FACE, size)
    w = f.measureText(s)
    x = x - w / 2 if align == "c" else x
    b = skia.TextBlob.MakeFromString(s, f)
    if outline:
        c.drawTextBlob(b, x, y + size * .04, stroke(outline, size * ow))
    c.drawTextBlob(b, x, y, fill(color))
    return w


def parse(fn):
    ep = dict(id=os.path.basename(fn)[:-4], cast={}, chapters=[])
    for n, ln in enumerate(open(fn, encoding="utf-8"), 1):
        ln = ln.strip()
        if not ln or ln.startswith("//"):
            continue
        if ln.startswith("@p "):
            k, _, v = ln[3:].partition(":")
            ep["cast"][k.strip()] = dict(x.split("=") for x in v.split())
        elif ln.startswith("@"):
            k, _, v = ln[1:].partition(":")
            ep[k.strip()] = v.strip()
        elif ln.startswith("#"):
            q = [x.strip() for x in ln[1:].split("|")]
            assert len(q) == 7 and q[4] in PLACES and q[5] in PAL and q[6] in audio.MOODS, f"line {n}: {ln}"
            ep["chapters"].append(dict(zip(("age", "year", "town", "title", "place", "light", "music"), q), lines=[]))
        else:
            m = re.match(r"^([^{]*?)\s*(?:\{(.*)\})?$", ln)
            b = dict(say=m[1])
            for d in filter(None, (x.strip() for x in (m[2] or "").split(";"))):
                w = d.split()
                if w[0] in ep["cast"]:
                    o = dict(who=w[0], x=.5, mood="neutre", pose="debout")
                    for v in w[1:]:
                        if re.match(r"^[\d.]+$", v): o["x"] = float(v)
                        elif v in MOOD: o["mood"] = v
                        elif v in POSE: o["pose"] = v
                        elif v in ("flip", "parle", "loin"): o[v] = True
                        else: raise SystemExit(f"line {n}: unknown {v}")
                    b.setdefault("who", []).append(o)
                elif w[0] == "icon":
                    b.setdefault("icons", []).append((draw.icon_name(w[1]), *(list(map(float, w[2:])) + [.5, .4, 1][len(w) - 2:])))
                elif w[0] == "big": b["big"] = d[4:]
                elif w[0] == "sfx": b["sfx"] = w[1:]
                elif w[0] in ("seul", "shake", "flash", "vide"): b[w[0]] = True
                elif w[0] == "lieu": b["place"], b["light"] = w[1], w[2]; assert w[1] in PLACES and w[2] in PAL
                else: raise SystemExit(f"line {n}: unknown {d}")
            ep["chapters"][-1]["lines"].append(b)
    return ep


def tighten(a, keep=.13):
    """Shorten every silence inside a line to `keep` seconds, so the voice flows."""
    n = SR // 100
    quiet = [np.max(np.abs(a[i:i + n])) < .015 for i in range(0, len(a), n)]
    out, run = [], 0
    for i, q in enumerate(quiet):
        run = run + 1 if q else 0
        if run <= keep * 100:
            out.append(a[i * n:(i + 1) * n])
    return np.concatenate(out)


def speak(line):
    fn = os.path.join(draw.CACHE, "tts", hashlib.sha1(f"fr|{VOICE}|0.95t|{line}".encode()).hexdigest()[:20] + ".npy")
    if os.path.exists(fn):
        return np.load(fn)
    a, _ = audio._tts().create(re.sub(r"\bXVIII\b", "dix-huit", re.sub(r"\bXVI\b", "seize", re.sub(r"\bXIV\b", "quatorze", line))), voice=VOICE, speed=.95, lang="fr-fr")
    loud = np.where(np.abs(a) > .012)[0]
    a = a[max(0, loud[0] - 300):loud[-1] + 900]
    a = tighten(a)
    a = np.tanh(a * (.18 / np.sqrt(np.mean(a[np.abs(a) > .02] ** 2)))).astype(np.float32)
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    np.save(fn, a)
    return a


def build(ep):
    t, shots, clips, fx, mus = 0.0, [], [], [], []
    n = 0
    for ci, ch in enumerate(ep["chapters"]):
        c0 = t
        if ch["title"]:
            shots.append(dict(card=True, ch=ch, prev=ep["chapters"][ci - 1]["age"] if ci else "0", t0=t, t1=t + 1.5)); fx.append((t, "thud", .8)); t += 1.5
        who, icons = [], []
        for b in ch["lines"]:
            a = speak(b["say"])
            who, icons = ([] if b.get("vide") else b.get("who", who)), b.get("icons", [])
            for x in b.get("sfx", []): fx.append((t, x, .5))
            if icons and not b.get("sfx"): fx.append((t, "pop", .22))
            d = len(a) / SR + .07
            shots.append(dict(b, who=who, icons=icons, ch=ch, t0=t, t1=t + d, talk=len(a) / SR, n=n, place=b.get("place", ch["place"]), light=b.get("light", ch["light"])))
            clips.append((t + .02, a)); t += d; n += 1
        mus.append((c0, t, ch["music"]))
    return dict(ep=ep, shots=shots, total=t + .8, clips=clips, fx=fx, mus=mus)


def mixdown(tl, fn):
    n = int((tl["total"] + 1) * SR)
    v, m = np.zeros(n), np.zeros(n)
    for t, a in tl["clips"]:
        i = int(t * SR); v[i:i + len(a)] += a
    for i, (a, b, k) in enumerate(tl["mus"]):
        x = audio.music(k, round(b - a + .4, 3), i); j = int(a * SR); x = x[:n - j]; m[j:j + len(x)] += x * .34
    env = np.convolve(np.abs(v), np.ones(4800) / 4800, "same")
    m *= 1 - .5 * np.clip(env * 14, 0, 1)
    for t, k, g in tl["fx"]:
        x = audio.sfx(k) * g * .55; i = int(t * SR); x = x[:n - i]; m[i:i + len(x)] += x
    out = np.tanh(v * 1.25 + m * .75) * .95
    with wave.open(fn, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32000).astype(np.int16).tobytes())


def caption(c, s, lt):
    ws = s["say"].split()
    tot = sum(len(w) + 1.6 for w in ws); q = lt / max(.1, s["talk"]) * tot
    chunks, cur = [], []
    for w in ws:
        cur.append(w)
        if len(cur) >= 6 or (w[-1] in ".,!?:;…" and len(cur) >= 2):
            chunks.append(cur); cur = []
    if cur:
        if chunks and len(cur) == 1: chunks[-1] += cur
        else: chunks.append(cur)
    acc = 0
    for ck in chunks:
        ln = sum(len(w) + 1.6 for w in ck)
        if q < acc + ln or ck is chunks[-1]:
            break
        acc += ln
    f = skia.Font(FACE, 62)
    txt = [w.upper() for w in ck]; sp = 17
    wd = [f.measureText(w) for w in txt]
    x = W / 2 - (sum(wd) + sp * (len(wd) - 1)) / 2
    for w, l, raw in zip(txt, wd, ck):
        on = acc <= q < acc + len(raw) + 1.6
        T(c, w, x, H - 58, 62, GOLD if on else PAPER, INK, .2, "l"); x += l + sp; acc += len(raw) + 1.6


def hud(c, ch):
    if not ch["age"]: return
    c.drawRect(skia.Rect.MakeXYWH(46, 44, 190, 92), fill(RED)); T(c, ch["age"] + " AN" + ("S" if int(ch["age"]) > 1 else ""), 141, 114, 62, PAPER, None)
    s = f"{ch['town']}, {ch['year']}".upper(); w = skia.Font(FACE, 38).measureText(s)
    c.drawRect(skia.Rect.MakeXYWH(236, 60, w + 48, 60), fill(INK, .85)); T(c, s, 260, 104, 38, PAPER, None, align="l")


def frame(c, tl, t):
    s = next((x for x in reversed(tl["shots"]) if t >= x["t0"]), tl["shots"][0]); lt = t - s["t0"]; ch = s["ch"]
    if s.get("card"):
        c.drawPaint(fill(INK))
        bg = scene(ch["place"], ch["light"]); z = 1.12 + lt * .03
        c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.drawImageRect(bg, skia.Rect.MakeLTRB(-W / 2, -H / 2, W / 2, H / 2), SAMP, skia.Paint(Alphaf=.32)); c.restore()
        a0, a1 = int(s["prev"] or 0), int(ch["age"] or 0); v = round(a0 + (a1 - a0) * ease(lt / .8))
        c.drawRect(skia.Rect.MakeXYWH(0, 372, W * ease(lt / .35), 300), fill(RED))
        T(c, f"{v} AN{'S' if v > 1 else ''}", 150, 604, 230, PAPER, None, align="l")
        T(c, ch["title"].upper(), 760, 520, 104 if len(ch["title"]) < 24 else 78, PAPER, None, align="l"); T(c, f"{ch['town']}, {ch['year']}".upper(), 764, 612, 54, GOLD, None, align="l")
        return
    k = s["n"] % 4; d = s["t1"] - s["t0"]; q = lt / d
    who = s["who"]; fx0 = (who[0]["x"] if who else .5) * W
    if s.get("seul") and who: who = who[:1]
    if s.get("big") or s.get("icons") or len(who) > 2 or not who: cx, cy, z = W / 2, H / 2, 1.02 + .05 * q
    elif k == 0: cx, cy, z = W / 2 + (fx0 - W / 2) * .4, H * .54, 1.12 + .08 * q
    elif k == 1: cx, cy, z = fx0, 600, 1.72 + .1 * q
    elif k == 2: cx, cy, z = W / 2 + (q - .5) * 170, H * .54, 1.18
    else: cx, cy, z = W / 2 + (fx0 - W / 2) * .7, 610, 1.46 - .08 * q
    if s.get("shake") and lt < .7: cx += math.sin(lt * 70) * 16 * (1 - lt / .7); cy += math.cos(lt * 57) * 12 * (1 - lt / .7)
    cx, cy = clamp(cx, W / 2 / z, W - W / 2 / z), clamp(cy, H / 2 / z, H - H / 2 / z)
    c.save(); c.translate(W / 2, H / 2); c.save()
    zb = 1 + (z - 1) * .72  # slower background = paper-theatre parallax
    c.scale(zb, zb); bx, by = clamp(cx, W / 2 / zb, W - W / 2 / zb), clamp(cy, H / 2 / zb, H - H / 2 / zb); c.translate(-bx, -by)
    c.drawImage(scene(s["place"], s["light"]), 0, 0, SAMP); c.restore()
    c.scale(z, z); c.translate(-cx, -cy)
    cast = tl["ep"]["cast"]
    prev = next((x for x in reversed(tl["shots"]) if x["t1"] <= s["t0"] + .001), {})
    stay = {o["who"] for o in prev.get("who", [])} if prev.get("place") == s["place"] else set()
    for i, o in sorted(enumerate(who), key=lambda x: -bool(x[1].get("loin"))):
        e = 1 if o["who"] in stay else back(lt / .32); far = o.get("loin")
        person(c, cast[o["who"]], o["x"] * W, G + (24 if not far else -46) + (1 - e) * 460, (1.42 if len(who) < 4 else 1.25) * (.72 if far else 1), t, o["mood"], o["pose"], bool(o.get("parle")) and lt < s["talk"], bool(o.get("flip")), lt, i)
    for i, (nm, x, y, sz) in enumerate(s["icons"]):
        e = back((lt - .12 * i) / .3)
        if e > 0:
            c.drawCircle(x * W, y * H, 118 * sz * e, fill(PAPER)); c.drawCircle(x * W, y * H, 118 * sz * e, stroke(INK, 8)); draw_icon(c, nm, x * W, y * H, 150 * sz * e, 4 * math.sin(t * 2 + i))
    c.restore()
    if s["light"] == "feu":
        for i in range(26):
            y = H - (rnd(i, 1) * H + t * (110 + 90 * rnd(i, 2))) % H; c.drawCircle(rnd(i) * W + 24 * math.sin(t * 2 + i), y, 2 + 4 * rnd(i, 3), fill(GOLD, .8))
    if s.get("flash") and lt < .22: c.drawPaint(fill(PAPER, 1 - lt / .22))
    if s.get("big"):
        sz = min(170, 170 * W * .84 / skia.Font(FACE, 170).measureText(s["big"])); e = back(lt / .28)
        c.save(); c.translate(W / 2, 905); c.rotate(-2); c.scale(e, e); w = skia.Font(FACE, sz).measureText(s["big"])
        c.drawRect(skia.Rect.MakeLTRB(-w / 2 - 34, -sz * .98, w / 2 + 34, sz * .2), fill(RED)); T(c, s["big"], 0, 0, sz, PAPER, None); c.restore()
    hud(c, ch); caption(c, s, lt)


def _chunk(a):
    tl, f0, f1, fn = a
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-threads", "1", "-pix_fmt", "yuv420p", fn], stdin=subprocess.PIPE)
    buf = np.zeros((H, W, 4), np.uint8)
    s = skia.Surface.MakeRasterDirect(skia.ImageInfo.Make(W, H, skia.kBGRA_8888_ColorType, skia.kPremul_AlphaType), buf)
    for f in range(f0, f1):
        frame(s.getCanvas(), tl, f / FPS); s.flushAndSubmit(); ff.stdin.write(buf.tobytes())
    ff.stdin.close()
    if ff.wait(): raise RuntimeError("ffmpeg failed")
    return fn


def thumbnail(ep, fn):
    """Signature: one torn sheet, start of life on the left, the turning point on the right."""
    s = skia.Surface(W, H); c = s.getCanvas(); a, b, w1, w2 = [x.strip() for x in ep["thumb"].split("|")]
    pa, la, pb, lb = ep["thumbsets"].split()
    c.drawImage(scene(pa, la), -380, 0)
    c.save(); c.translate(470, 1330); person(c, ep["cast"][a], 0, 0, 5.2 if ep["cast"][a].get("age") == "bebe" else 2.5, 1, "colere"); c.restore()
    tear = [(1000 + (26 if i % 2 else -22) + 34 * rnd(i) - i * 12, i * 72) for i in range(17)]
    p = skia.Path(); p.moveTo(*tear[0]); [p.lineTo(*q) for q in tear[1:]]; p.lineTo(W + 9, H + 80); p.lineTo(W + 9, 0); p.close()
    c.drawPath(p, stroke(PAPER, 44)); c.save(); c.clipPath(p, skia.ClipOp.kIntersect, True); c.drawImage(scene(pb, lb), 300, 0)
    c.drawPaint(rad(1430, 560, 700, col(RED, .5), col(RED, 0))); person(c, ep["cast"][b], 1450, 1390, 2.5, 1, "ruse", "debout"); c.restore()
    for tx, x, k in ((w1, 480, INK), (w2, 1440, RED)):
        sz = min(170, 170 * 800 / skia.Font(FACE, 170).measureText(tx)); w = skia.Font(FACE, sz).measureText(tx)
        c.save(); c.translate(x, 990); c.rotate(-3); c.drawRect(skia.Rect.MakeLTRB(-w / 2 - 28, -sz * .98, w / 2 + 28, sz * .2), fill(k)); T(c, tx, 0, 0, sz, PAPER, None); c.restore()
    im = s.makeImageSnapshot(); o = skia.Surface(1280, 720); o.getCanvas().drawImageRect(im, skia.Rect.MakeWH(1280, 720), SAMP); o.makeImageSnapshot().save(fn, skia.kJPEG, 92)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("file"); ap.add_argument("--check", action="store_true"); ap.add_argument("--still", type=float, nargs="*"); ap.add_argument("--out", default="out")
    a = ap.parse_args(); ep = parse(a.file); tl = build(ep); os.makedirs(a.out, exist_ok=True); base = os.path.join(a.out, ep["id"])
    print(f"{ep['id']}: {tl['total'] / 60:.1f} min, {len(tl['shots'])} plans, {sum(len(x.get('say', '').split()) for x in tl['shots'])} mots", flush=True)
    thumbnail(ep, base + ".jpg")
    for t in a.still or []:
        s = skia.Surface(W, H); frame(s.getCanvas(), tl, t); s.makeImageSnapshot().save(f"{base}_{int(t):04d}.png")
    if a.check or a.still: return
    ts = lambda x: f"{int(x // 60)}:{int(x % 60):02d}"
    chap = "\n".join(f"{ts(m[0])} {ch['title'] or ('La naissance' if ch['age'] else 'Prologue')}" for m, ch in zip(tl["mus"], ep["chapters"]))
    json.dump(dict(id=ep["id"], title=ep["title"], description=ep["description"].replace("\\n", "\n") + "\n\n" + chap, tags=[x.strip() for x in ep["tags"].split(",")], format="long", lang="fr", kids=False), open(base + ".json", "w"), indent=1, ensure_ascii=False)
    with tempfile.TemporaryDirectory() as tmp:
        wav = tmp + "/a.wav"; mixdown(tl, wav); tot = int(tl["total"] * FPS); n = (os.cpu_count() or 2) * 4
        cut = [tot * i // n for i in range(n + 1)]
        with mp.get_context("spawn").Pool() as pool:
            parts = pool.map(_chunk, [(tl, cut[i], cut[i + 1], f"{tmp}/{i:03d}.mp4") for i in range(n)], chunksize=1)
        open(tmp + "/l.txt", "w").write("".join(f"file '{p}'\n" for p in parts))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", tmp + "/l.txt", "-i", wav, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", base + ".mp4"], check=True)
    print("ok", base + ".mp4")


if __name__ == "__main__":
    main()
