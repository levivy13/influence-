"""Paper-cut human figures, fully drawn in code. Every person is a dict of clothes, hair and age."""
import math

import skia

from studio.draw import clamp, ease, fill, lin, mix, oval, path, rnd, stroke

INK = "#1c1a24"
HAIR = {"brun": "#3b2417", "noir": "#1f1a1c", "blond": "#c99a4b", "roux": "#a34a1f", "gris": "#9a9590", "blanc": "#e4dfd6"}
DEFAULT = dict(age="adulte", hair="brun", cut="court", coat="#3b4a63", under="#e8dcc0", pants="#4a4038", skin="#e9b98f", hat="", beard="", extra="", hatc="#22202a")
SCALE = {"bebe": .5, "enfant": .66, "ado": .85, "adulte": 1.0, "vieux": .96}


def _hat(c, p):
    h, k = p["hat"], p["hatc"]
    st = stroke(INK, 5)
    if h == "bicorne":
        q = path(("M", -92, -58), ("Q", 0, -150, 92, -58), ("Q", 0, -86, -92, -58), ("Z",))
        c.drawPath(q, fill(k)); c.drawPath(q, st)
        c.drawCircle(34, -92, 11, fill("#c8283c")); c.drawCircle(34, -92, 5, fill("#efe6d2"))
    elif h == "haut":
        c.drawRect(skia.Rect.MakeLTRB(-52, -152, 52, -58), fill(k)); c.drawRect(skia.Rect.MakeLTRB(-52, -152, 52, -58), st)
        c.drawRect(skia.Rect.MakeLTRB(-52, -80, 52, -64), fill("#c8283c"))
        c.drawRoundRect(skia.Rect.MakeLTRB(-84, -66, 84, -50), 8, 8, fill(k)); c.drawRoundRect(skia.Rect.MakeLTRB(-84, -66, 84, -50), 8, 8, st)
    elif h == "bonnet":
        q = path(("M", -70, -44), ("C", -76, -118, 10, -138, 62, -104), ("C", 84, -92, 80, -70, 62, -76), ("L", 70, -44), ("Z",))
        c.drawPath(q, fill(k)); c.drawPath(q, st)
    elif h == "casquette":
        q = path(("M", -70, -46), ("C", -70, -112, 70, -112, 70, -46), ("Z",))
        c.drawPath(q, fill(k)); c.drawPath(q, st); c.drawRoundRect(skia.Rect.MakeLTRB(-10, -56, 92, -42), 7, 7, fill(INK))
    elif h == "voile":
        q = path(("M", -80, 80), ("C", -100, -60, -60, -112, 0, -112), ("C", 60, -112, 100, -60, 80, 80), ("L", 58, 80), ("C", 66, -20, 50, -50, 0, -52), ("C", -50, -50, -66, -20, -58, 80), ("Z",))
        c.drawPath(q, fill(INK)); c.drawPath(path(("M", -58, 30), ("C", -62, -40, -40, -58, 0, -58), ("C", 40, -58, 62, -40, 58, 30)), stroke("#f2ecdf", 13))
    elif h == "chef":
        c.drawPath(path(("M", -48, -48), ("C", -110, -120, -40, -160, 0, -132), ("C", 40, -160, 110, -120, 48, -48), ("Z",)), fill("#f2ecdf"))
        c.drawPath(path(("M", -48, -48), ("C", -110, -120, -40, -160, 0, -132), ("C", 40, -160, 110, -120, 48, -48), ("Z",)), st)


def _head(c, p, mood, t, talk, look, seed):
    sk, hc = p["skin"], HAIR.get(p["hair"], p["hair"])
    st = stroke(INK, 5)
    if p["cut"] in ("long", "femme"):
        q = path(("M", -74, -10), ("C", -84, -90, 84, -90, 74, -10), ("C", 92, 70, 66, 96, 44, 88), ("L", -44, 88), ("C", -66, 96, -92, 70, -74, -10), ("Z",))
        c.drawPath(q, fill(hc)); c.drawPath(q, st)
    for s in (-1, 1):
        c.drawCircle(s * 66, 8, 14, fill(mix(sk, "#8a3a20", .15))); c.drawCircle(s * 66, 8, 14, st)
    f = path(("M", -66, -14), ("C", -68, -82, 68, -82, 66, -14), ("C", 66, 40, 42, 72, 0, 74), ("C", -42, 72, -66, 40, -66, -14), ("Z",))
    c.drawPath(f, fill(sk))
    c.save(); c.clipPath(f, skia.ClipOp.kIntersect, True)
    c.drawPath(path(("M", 22, -90), ("C", 52, -30, 44, 40, 4, 90), ("L", 90, 90), ("L", 90, -90), ("Z",)), fill("#5a2430", .2))
    if p["beard"] in ("barbe", "favoris"):
        if p["beard"] == "barbe":
            c.drawPath(path(("M", -80, 8), ("C", -40, 34, -30, 20, 0, 20), ("C", 30, 20, 40, 34, 80, 8), ("L", 80, 90), ("L", -80, 90), ("Z",)), fill(hc))
        for s in (-1, 1):
            c.drawPath(path(("M", s * 72, -30), ("L", s * 50, -20), ("Q", s * 40, 28, s * 58, 44), ("L", s * 80, 30), ("Z",)), fill(hc))
    if p["beard"] == "sale":
        for i in range(60):
            c.drawCircle((rnd(i) - .5) * 100, 28 + 44 * rnd(i, 1), 2, fill(INK, .45))
    if p["age"] == "vieux":
        for s in (-1, 1):
            c.drawPath(path(("M", s * 24, 22), ("Q", s * 38, 32, s * 36, 48)), stroke("#8a4a30", 3, .6))
        c.drawLine(-24, -44, 24, -44, stroke("#8a4a30", 3, .5))
    c.restore(); c.drawPath(f, st)
    if p["cut"] != "chauve":
        top = {"court": path(("M", -72, -6), ("C", -88, -104, 86, -108, 72, -6), ("C", 62, -34, 40, -48, 12, -42), ("C", -20, -36, -44, -52, -60, -30), ("Z",)),
               "fou": path(("M", -72, 0), ("L", -92, -40), ("L", -70, -52), ("L", -74, -92), ("L", -36, -84), ("L", -10, -114), ("L", 18, -86), ("L", 54, -100), ("L", 58, -64), ("L", 90, -44), ("L", 72, 0), ("C", 58, -40, 20, -30, 0, -44), ("C", -20, -30, -56, -44, -72, 0), ("Z",)),
               "rase": path(("M", -67, -20), ("C", -70, -88, 70, -88, 67, -20), ("C", 40, -50, -40, -50, -67, -20), ("Z",))}
        q = top.get(p["cut"], path(("M", -72, 4), ("C", -88, -102, 88, -102, 72, 4), ("C", 60, -30, 26, -50, 0, -56), ("C", -26, -50, -60, -30, -72, 4), ("Z",)))
        c.drawPath(q, fill(hc)); c.drawPath(q, st)
    # face: small eyes and strong brows
    blink = (t + seed * .7) % 3.1 < .12
    ex, ey = 26, 2
    for s in (-1, 1):
        x = s * ex + look * 5
        if blink or mood in ("mort", "dort"):
            c.drawLine(x - 10, ey + 2, x + 10, ey + 2, stroke(INK, 5))
        elif mood == "joie":
            c.drawPath(path(("M", x - 11, ey + 4), ("Q", x, ey - 11, x + 11, ey + 4)), stroke(INK, 5))
        else:
            r = 13 if mood in ("peur", "choc") else 10
            c.drawOval(oval(x, ey, r, r * 1.15), fill("#fbf6ea")); c.drawOval(oval(x, ey, r, r * 1.15), stroke(INK, 3.5))
            c.drawCircle(x + look * 4, ey + 1, 4.5 if mood in ("peur", "choc") else 6, fill(INK))
        b = {"colere": -9, "ruse": -7 if s > 0 else 5, "triste": 8, "peur": 8, "choc": 3}.get(mood, -2)
        up = {"choc": -8, "peur": -5}.get(mood, 0)
        c.drawLine(x - s * 14, ey - 19 + up - b, x + s * 14, ey - 19 + up + b, stroke(hc if p["hair"] != "blanc" else "#8d877e", 8))
    c.drawPath(path(("M", look * 5, 8), ("L", 7 + look * 6, 24), ("L", -3 + look * 5, 26)), stroke("#8a4a30", 4))
    my = 46
    o = abs(math.sin(t * 13)) * 9 if talk else 0
    if o > 2 or mood in ("choc", "peur"):
        o = max(o, 8)
        c.drawOval(oval(look * 4, my, 13, o), fill("#5a1622")); c.drawOval(oval(look * 4, my, 13, o), stroke(INK, 3.5))
    elif mood == "joie":
        q = path(("M", -20, my - 6), ("Q", 0, my + 22, 20, my - 6), ("Z",)); c.drawPath(q, fill("#fbf6ea")); c.drawPath(q, stroke(INK, 4))
    else:
        b = {"colere": -7, "triste": -9, "ruse": 8}.get(mood, 1)
        c.drawPath(path(("M", -17, my), ("Q", 6 if mood == "ruse" else 0, my + b * 1.3, 17, my - (6 if mood == "ruse" else 0))), stroke(INK, 4.5))
    if p["beard"] == "moustache":
        c.drawPath(path(("M", 0, 30), ("Q", -22, 26, -34, 44), ("Q", -14, 44, 0, 38), ("Q", 14, 44, 34, 44), ("Q", 22, 26, 0, 30), ("Z",)), fill(hc))
    if mood == "triste":
        q = (t * .7) % 1
        c.drawCircle(-ex - 4, 16 + 40 * q, 5, fill("#7fb2c8", 1 - q))
    if mood in ("peur", "choc"):
        c.drawPath(path(("M", 58, -40), ("q" if 0 else "Q", 72, -20, 58, -16), ("Q", 46, -20, 58, -40), ("Z",)), fill("#7fb2c8"))
    _hat(c, p)


def person(c, p, x, gy, sc, t, mood="neutre", pose="debout", talk=False, flip=False, at=9.0, seed=0):
    p = {**DEFAULT, **p}
    s = sc * SCALE[p["age"]]
    c.save(); c.translate(x, gy)
    c.scale(-s if flip else s, s)
    c.drawOval(oval(0, 4, 104, 15), fill("#000000", .32))
    if p["age"] == "bebe":
        w = math.sin(t * 2.4) * 4
        c.rotate(w)
        c.save(); c.translate(0, -150); c.scale(1.25, 1.25); _head(c, {**p, "cut": "rase", "beard": ""}, mood, t, talk, 0, seed); c.restore()
        q = path(("M", -150, -110), ("L", 150, -110), ("L", 118, -14), ("L", -118, -14), ("Z",))
        c.drawPath(q, lin(0, -110, 0, 0, "#8a5a34", "#5f3a20")); c.drawPath(q, stroke(INK, 6))
        for i in (-70, 0, 70):
            c.drawLine(i, -106, i * .8, -18, stroke(INK, 3, .5))
        c.drawPath(path(("M", -140, -4), ("Q", 0, 26, 140, -4)), stroke("#5f3a20", 14))
        c.restore(); return
    br = math.sin(t * 2.2 + seed) * 2
    step, rot, dy = 0, 0, 0
    A = {"debout": (14, 14), "bras": (150, 150), "pointe": (14, 88), "mains": (52, 52), "poing": (20, 140), "prie": (-38, -38), "porte": (62, 62)}.get(pose, (14, 14))
    A = [A[0] + br * 2, A[1] - br * 2]
    if pose in ("marche", "court"):
        k = 7 if pose == "marche" else 13
        step = math.sin(t * k) * (26 if pose == "marche" else 44); dy = abs(math.sin(t * k)) * 9
        A = [14 + step, 14 - step] if pose == "marche" else [60 + step, 60 - step]; rot = 3 if pose == "marche" else 9
    elif pose == "tremble":
        c.translate(math.sin(t * 40) * 3, 0); A = [-30, -30]
    elif pose == "tombe":
        rot = -84 * ease(at / .5); dy = -16 * ease(at / .5)
    elif pose == "frappe":
        q = clamp(math.sin(t * 7)); A = [30, 60 + 60 * q]; rot = 8 * q
    elif pose == "assis":
        dy = -58
    if talk:
        A[1] += 24 + 16 * math.sin(t * 5)
    c.translate(0, -dy); c.rotate(rot)
    st = stroke(INK, 6)
    robe = p["extra"] == "robe"
    for sd in (-1, 1):
        lx, off = sd * 28, step * sd
        if pose == "assis":
            pts = path(("M", lx, -130), ("L", lx + 62, -118), ("L", lx + 66, -62))
        else:
            pts = path(("M", lx, -140), ("L", lx + off * .5, -70), ("L", lx + off, -12 - max(0, off) * .4))
        if not robe:
            c.drawPath(pts, stroke(INK, 40)); c.drawPath(pts, stroke(p["pants"], 29))
        bx, by = (lx + 74, -56) if pose == "assis" else (lx + off + 9, -8 - max(0, off) * .4)
        c.drawOval(oval(bx, by, 30, 14), fill(INK))
    co = p["coat"]
    def arm(sd, an):
        r = math.radians(an); ax, ay = sd * 54, -262
        ex, ey = ax + sd * math.sin(r) * 58, ay + math.cos(r) * 58
        r2 = r + (.5 if an > 0 else -.9)
        hx, hy = ex + sd * math.sin(r2) * 54, ey + math.cos(r2) * 54
        q = path(("M", ax, ay), ("Q", ex, ey, hx, hy))
        c.drawPath(q, stroke(INK, 40)); c.drawPath(q, stroke(mix(co, "#000000", .12), 29))
        c.drawCircle(hx, hy, 17, fill(p["skin"])); c.drawCircle(hx, hy, 17, stroke(INK, 5))
        return hx, hy
    if pose not in ("prie", "tremble"):
        h1 = arm(-1, A[0])
    hem = -30 if robe else -112
    body = path(("M", -46, -292), ("Q", 0, -306, 46, -292), ("C", 72, -280, 66, -200, 74 if not robe else 100, hem), ("Q", 0, hem + 18, -74 if not robe else -100, hem), ("C", -66, -200, -72, -280, -46, -292), ("Z",))
    c.drawPath(body, fill(co))
    c.save(); c.clipPath(body, skia.ClipOp.kIntersect, True)
    if p["extra"] != "robe":
        c.drawPath(path(("M", -22, -310), ("L", 22, -310), ("L", 8, -100), ("L", -8, -100), ("Z",)), fill(p["under"]))
    if p["extra"] == "raye":
        for i in range(12):
            c.drawRect(skia.Rect.MakeLTRB(-120, -300 + i * 24, 120, -290 + i * 24), fill(INK, .5))
    if p["extra"] == "boutons":
        for i in range(4):
            for sd in (-1, 1):
                c.drawCircle(sd * 26, -262 + i * 34, 6, fill("#d9a441"))
        c.drawLine(-50, -290, 50, -140, stroke("#efe6d2", 13))
    if p["extra"] == "tablier":
        c.drawRect(skia.Rect.MakeLTRB(-44, -236, 44, -96), fill("#efe6d2"))
    if p["extra"] == "medaille":
        c.drawLine(-36, -300, -36, -262, stroke("#c8283c", 12)); c.drawCircle(-36, -252, 12, fill("#d9a441"))
    c.drawRect(skia.Rect.MakeLTRB(24, -320, 130, 0), fill("#140a20", .2))
    c.restore(); c.drawPath(body, st)
    c.drawPath(path(("M", -30, -296), ("L", 0, -262), ("L", 30, -296)), stroke(p["under"], 13))
    if p["extra"] in ("foulard",) or p.get("foulard"):
        c.drawPath(path(("M", -34, -298), ("Q", 0, -276, 34, -298)), stroke("#c8283c", 18))
    if pose in ("prie", "tremble"):
        h1 = arm(-1, A[0])
    h2 = arm(1, A[1])
    if p.get("chaines"):
        for i in range(1, 8):
            q = i / 8
            c.drawOval(oval(h1[0] + (h2[0] - h1[0]) * q, h1[1] + (h2[1] - h1[1]) * q + math.sin(q * math.pi) * 34, 9, 6), stroke("#b8bcc4", 5))
        for h in (h1, h2):
            c.drawCircle(h[0], h[1] - 4, 21, stroke("#8d929c", 8))
    c.save(); c.translate(0, -362 + br); c.rotate(math.sin(t * 9) * 2 if talk else br * .5)
    _head(c, p, mood, t, talk, .5, seed); c.restore()
    c.restore()
