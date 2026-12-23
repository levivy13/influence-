"""Turns an episode script (JSON) into a finished MP4, thumbnail and subtitles."""
import json
import math
import multiprocessing as mp
import os
import subprocess
import tempfile
import wave

import numpy as np
import skia

from . import audio
from .cast import CAST, NARRATOR, draw_char
from .draw import back, clamp, col, draw_icon, ease, fill, font, lin, mix, oval, path, rad, rnd, stroke, text
from .stage import draw_place

FPS = 24
MIN_LONG = 485  # 8 minutes plus a little margin
CHANNEL = "Juicy Town Tales"
SR = audio.SR


def geometry(short):
    # world units: W, H, ground line, output size
    return (1000, 1778, 1220, 1080, 1920) if short else (1778, 1000, 820, 1920, 1080)


def as_list(v):
    return v if isinstance(v, list) else [] if v is None else [v]


def build(ep):
    """Lay every beat out in time. Rendering is then a pure function of t."""
    short = ep["format"] == "short"
    t, scenes, clips, fx = 0.0, [], [], []
    for si, sc in enumerate(ep["scenes"]):
        s = dict(place=sc.get("place", "meadow"), dark=bool(sc.get("dark")), nomoon=bool(sc.get("nomoon")), chars=[k for k in sc.get("chars", []) if k in CAST], t0=t, beats=[], music=sc.get("music", "happy"))
        song = sc.get("song")
        bar = 4 * 60 / 120
        if song:
            s["music"] = "party"
        t += .35 if si else .05
        for b in sc["beats"]:
            b = dict(b)
            b["t0"] = t
            who = b.get("who", "narrator")
            for n in as_list(b.get("sfx")):
                fx.append((t, n, .5))
            if b.get("show"):
                fx.append((t + .05, "pop", .45))
            if b.get("enter"):
                fx.append((t, "whoosh", .35))
            d = 0
            if b.get("say"):
                a = audio.speak(who, b["say"], 1 if short else .91)
                d = len(a) / SR
                b["talk"] = d
                clips.append((t, a, who))
            if b.get("count"):
                b["count_t"] = t + d + .3
                n = int(b["count"]["n"])
                words = "One Two Three Four Five Six Seven Eight Nine Ten".split()
                b["count_ts"] = []
                q = b["count_t"]
                for i in range(min(n, 10)):
                    a = audio.speak(who, words[i] + "!")
                    b["count_ts"].append(q)
                    clips.append((q, a, who))
                    fx.append((q, "ding", .25))
                    q += max(.95, len(a) / SR + .25)
                d = q - t
            d += b.get("pause", 0)
            if song:
                d = max(bar * math.ceil((d + .15) / bar), bar)
            else:
                d += .2 if short else .46
            b["dur"] = max(d, .5)
            t += b["dur"]
            s["beats"].append(b)
        busy = set()
        for b in s["beats"]:  # keep the camera wide while loose props are on stage
            h = as_list(b.get("hide"))
            busy = set() if "all" in h else busy - set(h)
            busy |= {p["icon"] for p in as_list(b.get("show")) if not p.get("by")}
            b["busy"] = bool(busy)
        s["t1"] = t
        if not short and sc.get("title_after"):
            s["card"] = (t, t + 4.2)
            fx.append((t + .1, "tada", .5))
            t += 4.2
            s["t1"] = t
        scenes.append(s)
    total = t + (.4 if short else 1.0)
    if not short and total < MIN_LONG:
        raise ValueError(f"{ep['id']} lasts {total:.0f}s, a long episode needs {MIN_LONG}s")
    scenes[-1]["t1"] = total
    return dict(ep=ep, short=short, scenes=scenes, total=total, clips=clips, fx=fx)


def mixdown(tl, fn):
    n = int(tl["total"] * SR) + SR
    voice, bed = np.zeros(n), np.zeros(n)
    for t, a, _ in tl["clips"]:
        i = int(t * SR)
        voice[i:i + len(a)] += a[:n - i]
    i = 0
    sc = tl["scenes"]
    while i < len(sc):  # keep one music cue running across neighbouring scenes with the same mood
        j = i
        while j + 1 < len(sc) and sc[j + 1]["music"] == sc[i]["music"] and sc[i]["music"] != "party":
            j += 1
        a = audio.music(sc[i]["music"], round(sc[j]["t1"] - sc[i]["t0"], 3), i)
        k = int(sc[i]["t0"] * SR)
        a = a[:n - k]
        bed[k:k + len(a)] += a * (.42 if sc[i]["music"] == "party" else .30)
        i = j + 1
    env = np.convolve(np.abs(voice), np.ones(4800) / 4800, "same")
    bed *= 1 - .5 * np.clip(env * 14, 0, 1)
    for t, name, g in tl["fx"]:
        a = audio.sfx(name) * g * .6
        i = int(t * SR)
        a = a[:n - i]
        bed[i:i + len(a)] += a
    out = np.tanh(voice * 1.25 + bed * .75) * .95
    with wave.open(fn, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((out * 32000).astype(np.int16).tobytes())
    # mouth openness track, one value per frame per speaker
    tl["mouth"] = {}
    for t, a, who in tl["clips"]:
        m = tl["mouth"].setdefault(who, np.zeros(int(tl["total"] * FPS) + 60))
        step = SR // FPS
        for f in range(len(a) // step + 1):
            seg = a[f * step:(f + 1) * step]
            if len(seg):
                m[min(len(m) - 1, int(t * FPS) + f)] = clamp(float(np.sqrt(np.mean(seg ** 2))) * 4.2)


def slots(n, W):
    if n <= 1:
        return [W / 2]
    span = min(W * (.62 if W > 1200 else .66), 390 * (n - 1))
    return [W / 2 - span / 2 + span * i / (n - 1) for i in range(n)]


def scene_state(s, t, W):
    """Fold all beats up to time t into the current look of the stage."""
    ch = {k: dict(x=x, mood="normal", act=None, at=0, on=True, walk=0) for k, x in zip(s["chars"], slots(len(s["chars"]), W))}
    seen = set()
    for b in s["beats"]:  # hidden at first only if the character's first cue is an entrance
        for k in as_list(b.get("enter")):
            if k in ch and k not in seen:
                ch[k]["on"] = False
        seen |= set(as_list(b.get("exit"))) | set(as_list(b.get("enter")))
    props, cur, idx = {}, None, -1
    for i, b in enumerate(s["beats"]):
        if b["t0"] > t:
            break
        cur, idx = b, i
        dt = t - b["t0"]
        who = b.get("who")
        moods = dict(b.get("moods") or {})
        acts = dict(b.get("acts") or {})
        if who in ch:
            if b.get("mood"):
                moods[who] = b["mood"]
            if b.get("act"):
                acts[who] = b["act"]
        for k, m in moods.items():
            for q in (ch if k == "all" else [k]):
                if q in ch:
                    ch[q]["mood"] = m
        for k in ch:  # one-off actions end with their beat, poses persist until the next one
            if ch[k]["act"] not in ("faint", "grow", "shrink", "fly"):
                ch[k]["act"] = None
        for k, m in acts.items():
            for q in (ch if k == "all" else [k]):
                if q in ch:
                    ch[q]["act"], ch[q]["at0"] = (None if m == "stand" else m), b["t0"]
        for k in as_list(b.get("enter")):
            if k in ch:
                ch[k]["on"] = True
                side = -1 if ch[k]["x"] < W / 2 else 1
                q = ease(dt / .9)
                ch[k]["dx"] = side * (1 - q) * (W * .5 + 200)
                ch[k]["walk"] = 1 if q < .98 else 0
        for k in as_list(b.get("exit")):
            if k in ch:
                side = -1 if ch[k]["x"] < W / 2 else 1
                q = ease((dt - max(0, b["dur"] - 1.1)) / 1.1)  # leave once the line is spoken
                ch[k]["dx"] = side * q * (W * .5 + 260)
                ch[k]["walk"] = 1 if q < .98 else 0
        for p in as_list(b.get("hide")):
            if p == "all":
                props = {}
            else:
                props.pop(p, None)
        for p in as_list(b.get("show")):
            p = {"icon": p} if isinstance(p, str) else p
            props[p["icon"]] = dict(p, t0=b["t0"])
    for k in ch:
        ch[k]["at"] = t - ch[k].get("at0", t)
    return ch, props, cur, idx


def camera(s, idx, t, ch, W, H, G, short):
    def want(i):
        if i < 0:
            return W / 2, H / 2, 1.0
        b = s["beats"][i]
        k = b.get("who")
        if b.get("wide") or b.get("count") or b.get("big") or k not in ch or b.get("enter") or b.get("exit") or b.get("show"):
            return W / 2, H / 2, 1.03
        if b.get("busy"):
            return W / 2 + (ch[k]["x"] - W / 2) * .35, H / 2, 1.12
        z = 1.16 if i % 3 == 0 else (1.42 if not short else 1.45)
        return ch[k]["x"], G - (300 if short else 250), z
    a, b = want(idx - 1), want(idx)
    q = ease((t - s["beats"][idx]["t0"]) / .45) if idx >= 0 else 1
    x, y, z = (a[i] + (b[i] - a[i]) * q for i in range(3))
    z *= 1 + .012 * math.sin(t * .6)
    hw, hh = W / 2 / z, H / 2 / z
    return clamp(x, hw, W - hw), clamp(y, hh, H - hh), z


def caption(c, b, t, W, H, short):
    if not b or not b.get("say"):
        return
    words = b["say"].split()
    tot = sum(len(w) + 1.6 for w in words)
    q = (t - b["t0"]) / max(.1, b["talk"]) * tot
    if t - b["t0"] > b["talk"] + .25:
        return
    acc, cur = 0, len(words) - 1
    for i, w in enumerate(words):
        acc += len(w) + 1.6
        if q < acc:
            cur = i
            break
    size, lim = (82, W * .84) if short else (50, W * .72)
    per = 4 if short else 11
    # break into chunks at punctuation or max length
    chunks, st = [], 0
    for i, w in enumerate(words):
        if i - st + 1 >= per or w[-1] in ".!?" or i == len(words) - 1:
            chunks.append((st, i + 1))
            st = i + 1
    a, z = next(x for x in chunks if x[0] <= cur < x[1])
    f = font(size)
    ws = [w.upper() if short else w for w in words[a:z]]
    sp = size * .3
    lines, line, wd = [], [], 0
    for i, w in enumerate(ws):
        l = f.measureText(w)
        if line and wd + l > lim:
            lines.append((line, wd))
            line, wd = [], 0
        line.append((i + a, w, l))
        wd += l + sp
    lines.append((line, wd))
    y = 1375 if short else H - 62 - (len(lines) - 1) * size
    hue = mix(CAST.get(b.get("who"), {}).get("c", "#ffe14d"), "#ffffff", .15)
    if b.get("who") in ("granny", "blu"):
        hue = "#ffe14d"
    for ln, wd in lines:
        x = W / 2 - (wd - sp) / 2
        for i, w, l in ln:
            on = i == cur
            text(c, w, x + l / 2, y, size * (1.1 if on else 1), hue if on else "#ffffff", "#2b1150", .26)
            x += l + sp
        y += size * 1.05


def rays(c, x, y, r, t, c1, c2):
    c.drawPaint(rad(x, y, r, c1, c2))
    for i in range(14):
        a = i * math.pi / 7 + t * .25
        c.drawPath(path(("M", x, y), ("L", x + r * math.cos(a), y + r * math.sin(a)), ("L", x + r * math.cos(a + .22), y + r * math.sin(a + .22)), ("Z",)), fill("#ffffff", .16))


def confetti(c, W, H, t):
    pal = ["#ff4d6d", "#ffd93b", "#4dd4ff", "#7be07a", "#c58bff"]
    for i in range(70):
        y = (rnd(i) * H * 1.2 + t * (170 + 160 * rnd(i, 1))) % (H * 1.2) - 60
        c.save()
        c.translate(rnd(i, 2) * W + 34 * math.sin(t * 3 + i), y)
        c.rotate(t * 200 + i * 40)
        c.drawRoundRect(skia.Rect.MakeXYWH(-9, -5, 18, 10), 3, 3, fill(pal[i % 5]))
        c.restore()


def title_card(c, tl, t, W, H, G):
    rays(c, W / 2, H * .45, W * .8, t, "#ffe27a", "#ff7eb6")
    for i, k in enumerate(["ollie", "berry", "blu", "nano", "wally"]):
        q = back((t - .1 * i) / .5)
        draw_char(c, k, W * (.14 + .18 * i), H * .97 + (1 - q) * 500, .92, t, "joy", act="dance", seed=i)
    q = back(t / .5)
    c.save()
    c.translate(W / 2, H * .22)
    c.scale(q, q)
    text(c, CHANNEL.upper(), 0, 0, 122, "#ffffff", "#d6226f", .26)
    text(c, tl["ep"].get("card", tl["ep"]["title"]), 0, 96, 62, "#ffe14d", "#5b1a78", .28)
    c.restore()


def frame(c, tl, t):
    short = tl["short"]
    W, H, G, OW, OH = geometry(short)
    c.save()
    c.scale(OW / W, OH / H)
    s = next((x for x in reversed(tl["scenes"]) if t >= x["t0"]), tl["scenes"][0])
    lt = t - s["t0"]
    if s.get("card") and t >= s["card"][0]:
        title_card(c, tl, t - s["card"][0], W, H, G)
        c.restore()
        return
    ch, props, b, idx = scene_state(s, t, W)
    cx, cy, z = camera(s, idx, t, ch, W, H, G, short)
    c.save()
    c.translate(W / 2, H / 2)
    c.scale(z, z)
    c.translate(-cx, -cy)
    draw_place(c, s["place"], W, H, G, t, s["dark"], s["nomoon"])
    n = len(ch)
    base = {1: 1.12, 2: 1.06, 3: 1.0, 4: .9}.get(n, .8) * (.95 if not short else (1.12 if n < 3 else .96))
    fr = int(t * FPS)
    who = b.get("who") if b else None
    talk = b and b.get("say") and t - b["t0"] < b["talk"]

    def put(p):
        q = back((t - p["t0"]) / .35)
        size = 190 * float(p.get("size", 1)) * q
        x = p.get("x", .5) * W
        y = G - float(p.get("y", 0)) * 1000 - size * .42
        if p.get("by") in ch:
            o = ch[p["by"]]
            x = o["x"] + o.get("dx", 0) + 112 * base
            y = G - 150 * base
            size *= .62
        fl = math.sin(t * 2.4 + x) * (9 if p.get("y") else 0)
        if size > 1:
            draw_icon(c, p["icon"], x, y + fl, size, 3 * math.sin(t * 2 + x))
    for p in props.values():
        if not p.get("front") and not p.get("by"):
            put(p)
    for i, (k, o) in enumerate(ch.items()):
        if not o["on"]:
            continue
        x = o["x"] + o.get("dx", 0)
        m = tl["mouth"].get(k)
        look = (0, 0)
        if who in ch and who != k:
            look = (clamp((ch[who]["x"] - o["x"]) / 300, -1, 1), 0)
        elif who == k and n > 1:
            look = (.55 * math.sin(t * .9 + i), 0)
        draw_char(c, k, x, G + (18 if i % 2 else 0), base, t, o["mood"], float(m[fr]) if m is not None and fr < len(m) else 0,
                  o["act"], o["at"], bool(talk and who == k), look, i, o["walk"])
    for p in props.values():
        if p.get("front") or p.get("by"):
            put(p)
    c.restore()
    if b and b.get("confetti"):
        confetti(c, W, H, t)
    if b and b.get("count"):
        ts = b["count_ts"]
        k = sum(t >= q for q in ts)
        n = len(ts)
        cols = min(n, 5)
        sz = min(150, W * .9 / cols)
        for i in range(k):
            r, q = divmod(i, 5)
            rowc = min(n - r * 5, 5)
            draw_icon(c, b["count"].get("icon", "glowing-star"), W / 2 + (q - (rowc - 1) / 2) * sz * 1.1, H * .2 + r * sz * 1.08, sz * back((t - ts[i]) / .3), 5 * math.sin(t * 3 + i))
        if k:
            c.save()
            c.translate(W * (.5 if short else .9), H * (.42 if short else .3))
            g = back((t - ts[k - 1]) / .3)
            c.scale(g, g)
            text(c, str(k), 0, 0, 230, "#ffe14d", "#d6226f", .2)
            c.restore()
    if b and b.get("big"):
        q = back((t - b["t0"]) / .35)
        size = 130 if short else 124
        size = min(size, size * W * .86 / font(size).measureText(b["big"]))
        c.save()
        c.translate(W / 2, H * (.2 if short else .2))
        c.scale(q, q)
        c.rotate(-3)
        text(c, b["big"], 0, 0, size, "#ffe14d", "#d6226f", .24)
        c.restore()
    caption(c, b, t, W, H, short)
    hook = tl["ep"].get("hook")
    if short and hook and t < 2.6:
        q = back(t / .25) if t > .08 else 1
        f = font(84)
        lines, cur = [], ""
        for w in hook.upper().split():
            if cur and f.measureText(cur + " " + w) > W * .86:
                lines.append(cur)
                cur = w
            else:
                cur = (cur + " " + w).strip()
        lines.append(cur)
        for i, l in enumerate(lines):
            text(c, l, W / 2, 260 + i * 92, 84 * q, "#ffe14d", "#d6226f", .28)
    # iris wipe between scenes
    e = min(lt / .35 if s is not tl["scenes"][0] else 1, 1 if s is tl["scenes"][-1] or s.get("card") else (s["t1"] - t) / .25)
    if e < 1:
        r = ease(e) * math.hypot(W, H) * .52
        p = skia.Path()
        p.addRect(skia.Rect.MakeLTRB(-5, -5, W + 5, H + 5))
        p.addCircle(W / 2, H * .55, max(1, r))
        p.setFillType(skia.PathFillType.kEvenOdd)
        c.drawPath(p, fill("#ff5f9e"))
    c.restore()


def _chunk(a):
    tl, f0, f1, fn = a
    _, _, _, OW, OH = geometry(tl["short"])
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{OW}x{OH}", "-r", str(FPS), "-i", "-",
                           "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-threads", "1", "-pix_fmt", "yuv420p", fn], stdin=subprocess.PIPE)
    info = skia.ImageInfo.Make(OW, OH, skia.kBGRA_8888_ColorType, skia.kPremul_AlphaType)
    buf = np.zeros((OH, OW, 4), np.uint8)
    s = skia.Surface.MakeRasterDirect(info, buf)
    for f in range(f0, f1):
        frame(s.getCanvas(), tl, f / FPS)
        s.flushAndSubmit()
        ff.stdin.write(buf.tobytes())
    ff.stdin.close()
    if ff.wait():
        raise RuntimeError("ffmpeg failed")
    return fn


def still(tl, t, fn):
    _, _, _, OW, OH = geometry(tl["short"])
    s = skia.Surface(OW, OH)
    frame(s.getCanvas(), tl, t)
    s.makeImageSnapshot().save(fn)


def thumbnail(ep, fn):
    th = ep.get("thumb", {})
    W, H = 1280, 720
    s = skia.Surface(W, H)
    c = s.getCanvas()
    rays(c, W * .5, H * .55, 900, .3, *th.get("colors", ["#7be0ff", "#2a62e0"]))
    ks = [k for k in th.get("chars", ["berry", "nano"]) if k in CAST][:2]
    moods = th.get("moods", ["surprised", "scared"])
    if th.get("icon"):
        c.drawCircle(W / 2, H * .62, 215, rad(W / 2, H * .62, 215, col("#ffffff", .85), col("#ffffff", 0)))
        draw_icon(c, th["icon"], W / 2, H * .64, 340, -6)
    for i, k in enumerate(ks):
        draw_char(c, k, W * (.18 if i == 0 else .82), H + 95, {"wally": 1.25, "nano": 1.42}.get(k, 1.62), 1.0 + i, moods[i % len(moods)], .55 if i == 0 else 0,
                  look=(.8 if i == 0 else -.8, .2), seed=i)
    tx = th.get("text", ep["title"]).upper()
    size = min(158, 158 * W * .92 / font(158).measureText(tx))
    text(c, tx, W / 2, 40 + size * .8, size, "#ffe14d", "#2b1150", .26)
    s.makeImageSnapshot().save(fn, skia.kJPEG, 92)


def srt(tl, fn):
    def f(x):
        return "%02d:%02d:%02d,%03d" % (x // 3600, x // 60 % 60, x % 60, x * 1000 % 1000)
    out, n = [], 0
    for s in tl["scenes"]:
        for b in s["beats"]:
            if b.get("say"):
                n += 1
                nm = CAST.get(b.get("who"), {}).get("name")
                out.append(f"{n}\n{f(b['t0'])} --> {f(b['t0'] + b['talk'])}\n{nm + ': ' if nm else ''}{b['say']}\n")
    open(fn, "w").write("\n".join(out))


def render(ep, outdir, jobs=None):
    os.makedirs(outdir, exist_ok=True)
    base = os.path.join(outdir, ep["id"])
    tl = build(ep)
    jobs = jobs or os.cpu_count()
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "a.wav")
        mixdown(tl, wav)
        total = int(tl["total"] * FPS)
        n = max(1, min(jobs * 4, total // 48))
        cuts = [total * i // n for i in range(n + 1)]
        with mp.get_context("spawn").Pool(jobs) as pool:
            parts = pool.map(_chunk, [(tl, cuts[i], cuts[i + 1], os.path.join(tmp, f"{i:04d}.mp4")) for i in range(n)], chunksize=1)
        lst = os.path.join(tmp, "l.txt")
        open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-i", wav, "-c:v", "copy", "-af",
                        "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", base + ".mp4"], check=True)
    srt(tl, base + ".srt")
    thumbnail(ep, base + ".jpg")
    return base + ".mp4", tl["total"]
