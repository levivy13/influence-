"""The original Juicy Town cast: body art, face rig and voices."""
import functools
import math

import skia

from .draw import (SAMP, back, clamp, col, ease, fill, lin, mix, oval, path, rad, rnd, stroke)

# h = half height of body, w = half width, face = face centre y, eye = eye spacing, s = overall scale
CAST = {
    "berry": dict(name="Berry", desc="a brave little strawberry girl with a pink bow", voice="af_bella", pitch=1.2, speed=1.0,
                  c="#ff4560", d="#c4163f", limb="#8a1030", shoe="#ff8fc7", w=105, h=125, face=-18, eye=36, s=1.0),
    "nano": dict(name="Nano", desc="a silly joking banana boy with a blue cap", voice="am_puck", pitch=1.14, speed=1.05,
                 c="#ffd93b", d="#eca413", limb="#a3650a", shoe="#3d8bff", w=80, h=165, face=-40, eye=29, s=1.0),
    "ollie": dict(name="Ollie", desc="a kind, worried little orange", voice="am_echo", pitch=1.2, speed=0.97,
                  c="#ff9d2e", d="#e8650c", limb="#a3440a", shoe="#35c28b", w=118, h=112, face=-8, eye=38, s=0.95),
    "wally": dict(name="Wally", desc="a huge gentle watermelon", voice="am_onyx", pitch=0.98, speed=0.95,
                  c="#5ccf5a", d="#1f8f45", limb="#136b35", shoe="#ff5a6b", w=165, h=150, face=-15, eye=46, s=1.08),
    "blu": dict(name="Blu", desc="a tiny curious blueberry", voice="af_sky", pitch=1.36, speed=1.0,
                c="#6f8dff", d="#3a49c9", limb="#29308f", shoe="#ffd23f", w=82, h=78, face=-2, eye=30, s=0.82),
    "granny": dict(name="Granny Plum", desc="a wise old plum with round glasses and a grey bun", voice="bf_emma", pitch=0.98, speed=0.92,
                   c="#b06be0", d="#6d2fa3", limb="#4d1f78", shoe="#ff9ec6", w=108, h=115, face=-8, eye=37, s=0.95),
    "broc": dict(name="Broc", desc="a grumpy broccoli with a secret soft heart", voice="bm_george", pitch=1.02, speed=0.98,
                 c="#a6e06b", d="#63ad3a", limb="#3f7a26", shoe="#7a5cff", w=72, h=120, face=20, eye=30, s=1.05),
    "mayor": dict(name="Mayor Pine", desc="a cheerful pineapple mayor with a moustache", voice="bm_fable", pitch=1.04, speed=1.0,
                  c="#ffc94a", d="#dd8a17", limb="#8f560c", shoe="#42341f", w=100, h=135, face=-22, eye=34, s=1.02),
}
NARRATOR = dict(voice="af_heart", pitch=1.03, speed=0.96)
LEG = 62


def body_path(k):
    a = CAST[k]
    w, h = a["w"], a["h"]
    if k == "berry":
        return path(("M", 0, h), ("C", -w * .55, h, -w * 1.12, h * .1, -w, -h * .45), ("C", -w * .9, -h * 1.05, -w * .3, -h * .98, 0, -h * .9),
                    ("C", w * .3, -h * .98, w * .9, -h * 1.05, w, -h * .45), ("C", w * 1.12, h * .1, w * .55, h, 0, h), ("Z",))
    if k == "nano":
        return path(("M", -28, -h), ("C", -12, -h - 14, 18, -h - 8, 22, -h + 12), ("C", 60, -h * .55, 92, -20, 84, 50),
                    ("C", 78, 118, 40, h, -10, h), ("C", -44, h, -72, h * .85, -66, h * .55), ("C", -60, h * .2, -72, -h * .5, -28, -h), ("Z",))
    if k == "broc":
        return path(("M", -w * .78, -h * .3), ("C", -w * .7, h * .2, -w * 1.05, h * .8, -w * .8, h * .95), ("C", -w * .4, h * 1.08, w * .4, h * 1.08, w * .8, h * .95),
                    ("C", w * 1.05, h * .8, w * .7, h * .2, w * .78, -h * .3), ("Z",))
    if k == "mayor":
        p = skia.Path()
        p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-w, -h, w, h), w * .95, h * .72))
        return p
    p = skia.Path()
    p.addOval(oval(0, 0, w, h))
    return p


def _leaf(c, x, y, rot, l, w, c1, c2):
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    p = path(("M", 0, 0), ("Q", w, -l * .5, 0, -l), ("Q", -w, -l * .5, 0, 0), ("Z",))
    c.drawPath(p, lin(0, -l, 0, 0, c1, c2))
    c.drawPath(p, stroke(mix(c2, "#000000", .25), 3, .6))
    c.restore()


@functools.lru_cache(None)
def body_image(k):
    """Static body art rendered once at 2x, so frames stay cheap."""
    a = CAST[k]
    R = 340
    s = skia.Surface(R * 4, R * 4)
    c = s.getCanvas()
    c.scale(2, 2)
    c.translate(R, R)
    w, h = a["w"], a["h"]
    p = body_path(k)
    if k == "mayor":
        for i, r in enumerate((-58, 58, -34, 34, -12, 12)):
            _leaf(c, r * .45, -h + 14, r, 118 + 8 * i, 34, "#7be07a", "#1f8f45")
    if k == "broc":
        pass
    c.drawPath(p, lin(0, -h, 0, h, mix(a["c"], "#ffffff", .1), a["d"]))
    c.save()
    c.clipPath(p, skia.ClipOp.kIntersect, True)
    if k == "berry":
        for r in range(6):
            for i in range(-3, 4):
                x, y = i * 44 + (22 if r % 2 else 0), -h + 38 + r * 40
                if abs(x) < 62 and -62 < y < 40:
                    continue
                c.drawOval(oval(x, y + 2, 5.5, 8), fill("#8f0f2f", .6))
                c.drawOval(oval(x, y, 5, 7.5), fill("#ffe08a"))
    if k == "wally":
        for i in range(-3, 4):
            q = skia.Path()
            x = i * 55
            q.moveTo(x * .5, -h - 5)
            for j in range(9):
                yy = -h + (j + 1) * h * 2 / 9
                bulge = math.sqrt(max(0, 1 - (yy / h) ** 2))
                q.lineTo(x * (.45 + .6 * bulge) + (9 if j % 2 else -9), yy)
            c.drawPath(q, stroke("#17793a", 17, .75))
    if k == "ollie":
        for i in range(70):
            c.drawCircle((rnd(i) - .5) * 2 * w, (rnd(i, 3) - .5) * 2 * h, 2.6, fill("#c9560a", .35))
    if k == "mayor":
        for i in range(-9, 10):
            c.drawLine(i * 38 - 200, -200, i * 38 + 200, 200, stroke("#c97a10", 5, .55))
            c.drawLine(i * 38 + 200, -200, i * 38 - 200, 200, stroke("#c97a10", 5, .55))
        c.drawOval(oval(0, a["face"] + 14, 84, 72), rad(0, a["face"] + 14, 84, col(a["c"]), col(a["c"]), col(a["c"], 0), pos=[0, .75, 1]))
    if k == "nano":
        c.drawPath(path(("M", 6, -h), ("C", 40, -60, 62, 20, 34, h)), stroke("#e09a10", 6, .45))
    if k == "broc":
        for x in (-26, 4, 32):
            c.drawLine(x, h * .62, x * .8, h * .92, stroke("#4f9230", 5, .5))
    # rim shade then soft top-left light, for a glossy 3D toy look
    c.drawPaint(rad(-w * .35, -h * .45, max(w, h) * 1.85, col("#ffffff", .30), col("#ffffff", 0), col("#200030", .34), pos=[0, .42, 1]))
    c.restore()
    c.save()
    c.rotate(-24)
    if k not in ("nano", "broc"):
        c.drawOval(oval(-w * .42, -h * .82, w * .27, h * .1), fill("#ffffff", .55))
    c.restore()
    c.drawPath(p, stroke(mix(a["d"], "#200020", .35), 5, .85))
    if k == "berry":
        for r in (-78, -46, -15, 16, 47, 79):
            _leaf(c, r * .55, -h + 16, r * 1.25, 62, 24, "#8cec6d", "#2f9e44")
        for sx in (-1, 1):
            c.save()
            c.translate(52, -h - 8)
            c.scale(sx, 1)
            b = path(("M", 0, 0), ("C", 18, -42, 62, -40, 56, 0), ("C", 62, 38, 18, 36, 0, 0), ("Z",))
            c.drawPath(b, lin(0, -40, 0, 36, "#ffb3dd", "#ff5fae"))
            c.drawPath(b, stroke("#c22c7c", 4, .8))
            c.restore()
        c.drawCircle(52, -h - 8, 13, fill("#ff4da0"))
    if k == "nano":
        c.save()
        c.translate(-6, -h + 16)
        c.rotate(-10)
        cap = path(("M", -52, 8), ("C", -52, -62, 56, -62, 56, 8), ("Z",))
        c.drawPath(cap, lin(0, -50, 0, 8, "#6fb2ff", "#2467dd"))
        c.drawPath(cap, stroke("#153f94", 4, .8))
        c.drawRoundRect(skia.Rect.MakeLTRB(28, -4, 104, 13), 9, 9, fill("#2467dd"))
        c.drawCircle(2, -46, 8, fill("#ffd93b"))
        c.restore()
    if k == "ollie":
        c.drawLine(0, -h + 4, 4, -h - 22, stroke("#7a4a1d", 10))
        _leaf(c, 6, -h - 8, 62, 78, 30, "#8cec6d", "#2f9e44")
    if k == "wally":
        c.drawPath(path(("M", 0, -h + 4), ("C", 0, -h - 40, 40, -h - 34, 30, -h - 12), ("C", 24, -h, 60, -h - 6, 62, -h - 26)), stroke("#2f7d32", 9))
    if k == "blu":
        for i in range(-2, 3):
            _leaf(c, i * 13, -h + 12, i * 26, 36, 16, "#92a8ff", "#3a49c9")
    if k == "granny":
        c.drawCircle(0, -h - 18, 36, lin(0, -h - 54, 0, -h + 10, "#f4f1fa", "#b9b2cc"))
        c.drawPath(path(("M", -82, -h * .62), ("C", -60, -h * 1.22, 60, -h * 1.22, 82, -h * .62), ("C", 40, -h * .92, -40, -h * .92, -82, -h * .62), ("Z",)),
                   lin(0, -h * 1.1, 0, -h * .6, "#f4f1fa", "#c3bcd6"))
    if k == "broc":
        for i, (x, y, r) in enumerate([(-88, -58, 50), (88, -58, 50), (-52, -112, 58), (52, -112, 58), (0, -140, 62), (-34, -62, 46), (34, -62, 46), (0, -88, 60)]):
            c.drawCircle(x, y, r + 2.5, fill("#14572b"))
            c.drawCircle(x, y, r, rad(x - r * .35, y - r * .4, r * 1.5, "#6fdc66", "#2f9e44", "#1c7336"))
            for j in range(9):
                c.drawCircle(x + (rnd(i * 9 + j) - .5) * r * 1.3, y + (rnd(i * 9 + j, 2) - .5) * r * 1.3, 5, fill("#a4f58d", .45))
    if k == "mayor":
        c.drawRoundRect(skia.Rect.MakeLTRB(-46, h - 62, 46, h - 40), 8, 8, fill("#e63950"))
        c.drawCircle(0, h - 51, 15, fill("#ffe27a"))
        c.drawCircle(0, h - 51, 15, stroke("#b57408", 3))
    return s.makeImageSnapshot(), R


def draw_face(c, k, mood, mouth, t, look, blink):
    a = CAST[k]
    e, y = a["eye"], a["face"]
    big = {"surprised": 1.22, "scared": 1.18, "sleepy": .95}.get(mood, 1.0)
    rx, ry = e * .72 * big, e * .88 * big
    closed = mood == "sleepy" and mouth < .1 or blink > .5
    ln = mix(a["d"], "#1a0020", .72)
    for s in (-1, 1):
        x = s * e
        c.drawOval(oval(s * e * 1.62, y + e * 1.0, e * .42, e * .26), fill("#ff5f8f", .42))
        if closed or mood == "joy":
            up = -1 if mood == "joy" and blink <= .5 else 1
            c.drawPath(path(("M", x - rx * .8, y), ("Q", x, y + up * ry * .75, x + rx * .8, y)), stroke(ln, 7))
        else:
            c.drawOval(oval(x, y, rx + 3.5, ry + 3.5), fill(ln))
            c.drawOval(oval(x, y, rx, ry), fill("#ffffff"))
            c.save()
            q = skia.Path()
            q.addOval(oval(x, y, rx, ry))
            c.clipPath(q, skia.ClipOp.kIntersect, True)
            px, py = x + look[0] * rx * .34 - s * 2, y + look[1] * ry * .3 + 2
            pr = rx * (.52 if mood == "scared" else .7)
            iris = {"broc": "#6b4bd8", "nano": "#3a7fe0", "berry": "#7a3b1d"}.get(k, "#5b3a22")
            c.drawCircle(px, py, pr, fill(iris))
            c.drawCircle(px, py, pr * .66, fill("#140a1c"))
            c.drawCircle(px - pr * .32, py - pr * .38, pr * .34, fill("#ffffff"))
            c.drawCircle(px + pr * .36, py + pr * .36, pr * .16, fill("#ffffff", .85))
            lid = {"angry": .36, "sleepy": .5, "sad": .2}.get(mood, 0)
            if k == "broc" and mood in ("normal", "angry"):
                lid = max(lid, .3)
            if lid:
                c.save()
                c.translate(x, y - ry)
                c.rotate({"angry": -16, "sad": 14}.get(mood, 0) * s)
                c.drawRect(skia.Rect.MakeLTRB(-rx * 2, -ry, rx * 2, ry * 2 * lid), fill(mix(a["c"], a["d"], .45)))
                c.restore()
            c.restore()
            if k in ("berry", "granny", "blu"):
                for j in (0, 1):
                    c.drawLine(x + s * rx * (.72 + .2 * j), y - ry * (.72 - .3 * j), x + s * rx * (1.12 + .2 * j), y - ry * (1.05 - .32 * j), stroke(ln, 5))
        bt, bdy = {"angry": (18, 7), "sad": (-20, 0), "scared": (-18, -7), "surprised": (-6, -15), "joy": (-6, -8)}.get(mood, (-4, -2))
        if k == "broc" and mood == "normal":
            bt, bdy = 14, 5
        c.save()
        c.translate(x, y - ry - 13 + bdy)
        c.rotate(-bt * s)
        c.drawPath(path(("M", -e * .5, 3), ("Q", 0, -7, e * .5, 3)), stroke(ln if k != "granny" else "#d8d2e6", 9))
        c.restore()
    if k == "granny":
        for s in (-1, 1):
            c.drawCircle(s * e, y, e * .98, stroke("#ffcf4a", 5))
        c.drawLine(-4, y, 4, y, stroke("#ffcf4a", 5))
    # mouth
    my = y + e * 1.42
    mw = e * (.62 if mood not in ("surprised", "scared") else .42)
    dark = "#5a0f24"
    if mouth > .08:
        mh = 6 + mouth * e * .8
        mw *= 1 - .25 * abs(math.sin(t * 17))
        m = path(("M", -mw, my - 4), ("Q", 0, my - (2 if mood in ("sad", "angry") else -5), mw, my - 4),
                 ("C", mw * 1.05, my + mh, -mw * 1.05, my + mh, -mw, my - 4), ("Z",))
        c.drawPath(m, fill(dark))
        c.save()
        c.clipPath(m, skia.ClipOp.kIntersect, True)
        c.drawOval(oval(0, my + mh * .86, mw * .72, mh * .42), fill("#ff6f86"))
        if mouth > .35:
            c.drawRoundRect(skia.Rect.MakeLTRB(-mw * .62, my - 8, mw * .62, my + 5), 4, 4, fill("#ffffff"))
        c.restore()
        c.drawPath(m, stroke(ln, 4.5))
    elif mood in ("joy", "happy", "love"):
        m = path(("M", -mw, my - 5), ("Q", 0, my + 3, mw, my - 5), ("C", mw * .8, my + e * .62, -mw * .8, my + e * .62, -mw, my - 5), ("Z",))
        c.drawPath(m, fill(dark))
        c.save()
        c.clipPath(m, skia.ClipOp.kIntersect, True)
        c.drawOval(oval(0, my + e * .48, mw * .7, e * .24), fill("#ff6f86"))
        c.restore()
        c.drawPath(m, stroke(ln, 4.5))
    elif mood in ("sad", "angry"):
        c.drawPath(path(("M", -mw * .7, my + 9), ("Q", 0, my - 9, mw * .7, my + 9)), stroke(ln, 6))
    elif mood == "scared":
        c.drawPath(path(("M", -mw, my + 2), ("Q", -mw * .5, my - 9, 0, my + 2), ("Q", mw * .5, my + 12, mw, my + 2)), stroke(ln, 6))
    elif mood == "surprised":
        c.drawOval(oval(0, my + 6, mw * .55, mw * .75), fill(dark))
        c.drawOval(oval(0, my + 6, mw * .55, mw * .75), stroke(ln, 4))
    else:
        c.drawPath(path(("M", -mw * .7, my - 2), ("Q", 0, my + 12, mw * .7, my - 2)), stroke(ln, 6))
    if k == "mayor":
        for s in (-1, 1):
            c.drawPath(path(("M", 0, my - 15), ("C", s * 18, my - 32, s * 44, my - 20, s * 56, my - 32), ("C", s * 52, my + 2, s * 18, my + 2, 0, my - 12), ("Z",)), fill("#5a3510"))
    if mood == "sad":
        for s in (-1, 1):
            q = (t * .8 + (.5 if s > 0 else 0)) % 1
            yy = y + ry + q * 70
            c.drawPath(path(("M", s * e * 1.2, yy - 12), ("Q", s * e * 1.2 + 11, yy + 6, s * e * 1.2, yy + 8), ("Q", s * e * 1.2 - 11, yy + 6, s * e * 1.2, yy - 12), ("Z",)), fill("#6fd0ff", 1 - q))


def draw_char(c, k, x, gy, scale, t, mood="normal", mouth=0.0, act=None, at=0.0, talking=False, look=(0, 0), seed=0, walk=0.0):
    """Draw one character standing at ground point (x, gy). at = seconds since the action began."""
    a = CAST[k]
    sc = scale * a["s"]
    ph = seed * 1.7
    bob = math.sin(t * 2.6 + ph)
    dy, rot, sx, sy, dx = 0, bob * 1.2, 1 + .012 * bob, 1 - .012 * bob, 0
    arm = [18 + 6 * bob, 18 - 6 * bob]
    step = 0
    if talking:
        rot += math.sin(t * 7 + ph) * 2.2
        dy += abs(math.sin(t * 6.5 + ph)) * 8
        arm = [50 + 42 * math.sin(t * 4.3 + ph), 50 + 42 * math.sin(t * 3.7 + 2 + ph)]
    if mood in ("joy", "love") and not talking:
        dy += abs(math.sin(t * 6 + ph)) * 10
    if mood == "surprised":
        arm = [112, 112]
    if mood == "scared":
        dx += math.sin(t * 46) * 2.6
        arm = [128, 128]
    if mood == "angry":
        arm = [-34, -34]
    if act == "jump":
        q = (at / .62) % 1 if at < 1.86 else 0
        dy += math.sin(q * math.pi) * 130
        sq = math.sin(q * math.pi * 2) * .07
        sx, sy = sx - sq, sy + sq
        if at < 1.86:
            arm = [140, 140]
    elif act == "dance":
        rot += math.sin(t * math.pi * 2) * 11
        dy += abs(math.sin(t * math.pi * 2)) * 34
        dx += math.sin(t * math.pi) * 24
        arm = [100 + 48 * math.sin(t * math.pi * 2), 100 - 48 * math.sin(t * math.pi * 2)]
        step = math.sin(t * math.pi * 2) * 14
    elif act == "spin" and at < 1.2:
        sx *= math.cos(ease(at / 1.2) * math.pi * 4)
        dy += math.sin(clamp(at / 1.2) * math.pi) * 60
    elif act == "shake" and at < 1.4:
        dx += math.sin(at * 42) * 11
    elif act == "nod" and at < 1.2:
        rot += math.sin(at * 15) * 6
    elif act == "faint":
        q = ease(at / .7)
        rot += -84 * q
        dy += -20 * q
    elif act == "grow":
        sc *= 1 + .45 * back(at / .8)
    elif act == "shrink":
        sc *= 1 - .45 * ease(at / .8)
    elif act == "wave":
        arm[1] = 138 + 24 * math.sin(t * 13)
    elif act == "fly":
        dy += 170 * ease(at / 1) + 22 * math.sin(t * 3)
        arm = [94 + 26 * math.sin(t * 15), 94 + 26 * math.sin(t * 15)]
    if walk:
        step = math.sin(t * 15) * 26
        dy += abs(math.sin(t * 15)) * 14
        rot += math.sin(t * 15) * 4
    sh = clamp(1 - dy / 420, .35, 1)
    c.drawOval(oval(x + dx, gy + 6, a["w"] * 1.05 * sc * sh, 19 * sc * sh), fill("#20103a", .26 * sh))
    c.save()
    c.translate(x + dx, gy - dy)
    c.rotate(rot)
    c.scale(sc * sx, sc * sy)
    h = a["h"]
    cy = -LEG - h + 12
    for s in (-1, 1):
        lx, off = s * min(a["w"] * .36, 48), step * s
        lift = max(0, off) * .6
        c.drawPath(path(("M", lx, -LEG), ("Q", lx + off * .4, -LEG * .5, lx + off, -14 - lift)), stroke(a["limb"], 15))
        c.drawOval(oval(lx + off + s * 8, -10 - lift, 27, 16), fill(mix(a["shoe"], "#000000", .35)))
        c.drawOval(oval(lx + off + s * 8, -13 - lift, 25, 14), fill(a["shoe"]))
    for s, an in ((-1, arm[0]), (1, arm[1])):
        ax, ay = s * a["w"] * (.86 if k != "nano" else .72), cy + 34
        r = math.radians(an)
        ex, ey = ax + s * math.sin(r) * 44 + s * 20, ay + math.cos(r) * 44
        r2 = r + .45
        hx, hy = ex + s * math.sin(r2) * 40, ey + math.cos(r2) * 40
        c.drawPath(path(("M", ax, ay), ("Q", ex, ey, hx, hy)), stroke(a["limb"], 14))
        c.drawCircle(hx, hy, 18, fill(a["limb"]))
        c.drawCircle(hx, hy, 15, fill("#ffffff"))
    img, R = body_image(k)
    c.drawImageRect(img, skia.Rect.MakeLTRB(-R, cy - R, R, cy + R), SAMP, skia.Paint(AntiAlias=True))
    c.save()
    c.translate(0, cy)
    bl = 1 if (t + seed * 1.3) % 3.4 < .13 else 0
    draw_face(c, k, mood, mouth, t, look, bl)
    c.restore()
    c.restore()
    top = gy - dy - (LEG + 2 * h + 60) * sc
    if mood == "love":
        from .draw import draw_icon
        for i in range(3):
            q = (t * .5 + i / 3) % 1
            draw_icon(c, "red-heart", x + (i - 1) * 80 * sc + 14 * math.sin(t * 3 + i), top + 60 - q * 110, 52 * sc, 0, 1 - q)
    if mood == "sleepy":
        from .draw import text
        for i in range(3):
            q = (t * .4 + i / 3) % 1
            c.save()
            text(c, "Z", x + 80 * sc + q * 50, top + 70 - q * 100, (26 + 26 * q) * sc, "#ffffff", "#5b5bd6")
            c.restore()
