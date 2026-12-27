"""Paper-theatre sets: flat layers in a tight palette (ink blue, parchment, one blood red)."""
import functools
import math

import skia

from studio.draw import SAMP, draw_icon, fill, lin, mix, oval, path, rad, rnd, stroke, col

INK = "#1c1a24"
W, H, G = 1920, 1080, 900
PAL = {"jour": ("#9fb4b8", "#ead9b5"), "nuit": ("#151a33", "#3d4568"), "feu": ("#3a1420", "#d9622e"), "aube": ("#5a5f86", "#f0b98a"), "gris": ("#6d7480", "#c5c0b4")}


def _houses(c, y, h, n, c1, seed, lit):
    x = -40
    i = 0
    while x < W + 60:
        w = 150 + 90 * rnd(i, seed); t = h * (.7 + .6 * rnd(i, seed + 1))
        k = mix(c1, "#000000", .16 * rnd(i, seed + 2))
        c.drawRect(skia.Rect.MakeLTRB(x, y - t, x + w, y + 10), fill(k))
        c.drawPath(path(("M", x - 12, y - t), ("L", x + w / 2, y - t - 70 - 60 * rnd(i, seed + 4)), ("L", x + w + 12, y - t), ("Z",)), fill(mix(k, INK, .45)))
        for a in range(int(w // 60)):
            for b in range(int(t // 95)):
                on = lit and rnd(i * 7 + a, b + seed) > .55
                c.drawRect(skia.Rect.MakeXYWH(x + 20 + a * 60, y - t + 26 + b * 92, 28, 44), fill("#f2b84b" if on else mix(k, INK, .55)))
        x += w; i += 1


def _bars(c, n=9):
    for i in range(n):
        c.drawRect(skia.Rect.MakeXYWH(W * .36 + i * 60, 110, 13, 300), fill(INK))


def _stone(c, a, b):
    c.drawPaint(lin(0, 0, 0, H, a, b))
    for r in range(12):
        for k in range(14):
            x = k * 160 + (80 if r % 2 else 0) - 80
            c.drawRoundRect(skia.Rect.MakeXYWH(x + 4, r * 84 + 4, 152, 76), 8, 8, fill("#ffffff" if rnd(k, r) > .5 else "#000000", .05))


def _floor(c, a, b):
    c.drawRect(skia.Rect.MakeLTRB(-10, G - 60, W + 10, H), lin(0, G - 60, 0, H, a, b))


@functools.lru_cache(40)
def scene(name, light):
    s = skia.Surface(W, H); c = s.getCanvas()
    a, b = PAL[light]
    n = light == "nuit"
    c.drawPaint(lin(0, 0, 0, G, a, b))
    if n:
        for i in range(90):
            c.drawCircle(rnd(i) * W, rnd(i, 1) * 560, 1 + 2 * rnd(i, 2), fill("#fff3d0", .7))
        c.drawCircle(W * .8, 190, 74, fill("#efe6d2")); c.drawCircle(W * .8 + 26, 176, 66, fill(mix(a, b, .2)))
    elif light != "gris":
        c.drawCircle(W * .74, 330, 120, fill("#f6e3b4" if light != "feu" else "#f2b84b", .8))
    if name == "rue":
        _houses(c, G - 90, 330, 9, mix(a, "#4b4b5e", .6), 3, n); _houses(c, G - 50, 470, 9, "#4d4556" if n else "#8c6d5a", 8, n)
        _floor(c, "#5b5560", "#322e3a")
        for i in range(70):
            c.drawOval(oval(rnd(i) * W, G - 40 + 190 * rnd(i, 1), 34, 9), fill("#000000", .14))
    elif name == "boulangerie":
        c.drawPaint(lin(0, 0, 0, H, "#7a4a30", "#c98a52")); _floor(c, "#6b4028", "#3f2418")
        for r in range(3):
            c.drawRect(skia.Rect.MakeXYWH(120, 200 + r * 150, 760, 16), fill(INK, .7))
            for i in range(8):
                draw_icon(c, "baguette-bread" if (i + r) % 2 else "bread", 170 + i * 94, 160 + r * 150, 84)
        c.drawPath(path(("M", 1280, G - 60), ("L", 1280, 470), ("Q", 1490, 260, 1700, 470), ("L", 1700, G - 60), ("Z",)), fill("#5a3526"))
        c.drawPath(path(("M", 1360, G - 120), ("L", 1360, 560), ("Q", 1490, 440, 1620, 560), ("L", 1620, G - 120), ("Z",)), rad(1490, 760, 260, "#ffd36b", "#d9502a", "#4a1420"))
    elif name == "cellule":
        _stone(c, "#3b4055", "#23222e"); _floor(c, "#2c2a35", "#15141b")
        c.drawRect(skia.Rect.MakeXYWH(W * .36 - 20, 90, 540, 330), fill("#6d86a8" if not n else "#26315e")); _bars(c)
        c.drawPath(path(("M", W * .36, 420), ("L", W * .36 + 500, 420), ("L", W * .36 + 260, H), ("L", W * .36 - 420, H), ("Z",)), fill("#cfe0ee", .1))
        for i in range(40):
            c.drawLine(1500 + (i % 10) * 26, 260 + (i // 10) * 70, 1500 + (i % 10) * 26, 306 + (i // 10) * 70, stroke("#d8d2c4", 5, .55))
    elif name == "port":
        c.drawRect(skia.Rect.MakeLTRB(0, G - 260, W, H), lin(0, G - 260, 0, H, mix(b, "#1f4d63", .65), "#12303f"))
        for i, x in enumerate((330, 1010, 1600)):
            k = .8 + .3 * rnd(i); c.save(); c.translate(x, G - 190); c.scale(k, k)
            c.drawPath(path(("M", -230, -40), ("L", 230, -40), ("L", 180, 50), ("L", -180, 50), ("Z",)), fill("#3b2a26"))
            for m in (-120, 10, 130):
                c.drawLine(m, -40, m, -420, stroke("#241a1a", 11))
                for q in (0, 1):
                    c.drawPath(path(("M", m - 74, -390 + q * 150), ("L", m + 74, -390 + q * 150), ("Q", m + 96, -320 + q * 150, m + 80, -262 + q * 150), ("L", m - 80, -262 + q * 150), ("Q", m - 60, -320 + q * 150, m - 74, -390 + q * 150), ("Z",)), fill("#e8dcc0", .92))
            c.restore()
        _floor(c, "#6d5038", "#3a291e")
        for i in range(16):
            c.drawLine(i * 130, G - 60, i * 130 - 60, H, stroke(INK, 5, .5))
    elif name == "bagne":
        c.drawRect(skia.Rect.MakeLTRB(0, G - 230, W, G), fill("#2f5468"))
        c.drawRect(skia.Rect.MakeLTRB(-10, 330, 760, G - 40), fill("#8a7f74")); c.drawRect(skia.Rect.MakeLTRB(1180, 260, W + 10, G - 40), fill("#7a6f68"))
        for x0, k in ((30, 5), (1220, 5)):
            for i in range(k):
                for r in range(3):
                    c.drawRect(skia.Rect.MakeXYWH(x0 + i * 140, 390 + r * 130, 52, 70), fill(INK)); c.drawLine(x0 + 26 + i * 140, 390 + r * 130, x0 + 26 + i * 140, 460 + r * 130, stroke("#8a7f74", 6))
        _floor(c, "#7b6a58", "#43382f")
    elif name == "champ":
        for i, (y, k) in enumerate(((G - 230, "#6b6a58"), (G - 130, "#55563f"), (G - 60, "#3d3f30"))):
            q = skia.Path(); q.moveTo(-10, H)
            for x in range(-10, W + 40, 30):
                q.lineTo(x, y + 34 * math.sin(x * .004 + i * 2))
            q.lineTo(W + 20, H); q.close(); c.drawPath(q, fill(k))
        for i in range(30):
            x = rnd(i) * W; y = G - 200 + 60 * rnd(i, 1)
            c.drawRect(skia.Rect.MakeXYWH(x, y - 60, 14, 60), fill("#27305a" if i % 2 else "#7a1f2c")); c.drawLine(x + 14, y - 100, x + 14, y - 20, stroke(INK, 4))
        for i in range(9):
            c.drawCircle(rnd(i, 5) * W, G - 270 - 120 * rnd(i, 6), 60 + 70 * rnd(i, 7), fill("#d8d2c4", .28))
    elif name == "cirque":
        for i in range(-10, 11):
            c.drawPath(path(("M", W / 2, -160), ("L", W / 2 + i * 210, G), ("L", W / 2 + (i + 1) * 210, G), ("Z",)), fill("#a3283a" if i % 2 else "#e8dcc0"))
        _floor(c, "#b98d54", "#6e4c2a"); c.drawPaint(rad(W / 2, 640, 1200, col("#ffdf9a", .25), col("#1c1a24", .7)))
    elif name == "bureau":
        c.drawPaint(lin(0, 0, 0, H, "#2f4a48", "#4d6a5e") if not n else lin(0, 0, 0, H, "#1b2a33", "#33474b")); _floor(c, "#5a3a28", "#2f1d16")
        for r in range(4):
            c.drawRect(skia.Rect.MakeXYWH(1180, 190 + r * 130, 640, 14), fill("#3a251a"))
            for i in range(20):
                h = 70 + 40 * rnd(i, r)
                c.drawRect(skia.Rect.MakeXYWH(1192 + i * 31, 190 + r * 130 - h, 26, h), fill(("#8a2f3a", "#c9a35c", "#3d5a78", "#6b4a34")[int(rnd(i, r + 9) * 4)]))
        c.drawRect(skia.Rect.MakeXYWH(260, 180, 260, 340), fill("#c9a35c")); c.drawRect(skia.Rect.MakeXYWH(282, 202, 216, 296), fill("#a9c0cc" if not n else "#1b2450")); c.drawLine(390, 202, 390, 498, stroke("#c9a35c", 12))
    elif name == "tribunal":
        c.drawPaint(lin(0, 0, 0, H, "#4a2a24", "#7b4a36"))
        for i in range(7):
            c.drawRect(skia.Rect.MakeXYWH(i * 300 + 20, 90, 70, G), lin(i * 300 + 20, 0, i * 300 + 90, 0, "#cbb894", "#8f7b5c"))
        c.drawRect(skia.Rect.MakeXYWH(420, 560, 1080, G - 560), fill("#3a1f1a")); c.drawRect(skia.Rect.MakeXYWH(390, 536, 1140, 32), fill("#c9a35c"))
        draw_icon(c, "balance-scale", W / 2, 320, 230); _floor(c, "#5a3a28", "#2f1d16")
    elif name == "atelier":
        c.drawPaint(lin(0, 0, 0, H, "#a08a68", "#d8c49a")); _floor(c, "#7a5a3a", "#46321f")
        for x in (330, 1560):
            c.drawCircle(x, 520, 190, stroke("#4a3626", 32))
            for i in range(8):
                an = i * math.pi / 4; c.drawLine(x, 520, x + 180 * math.cos(an), 520 + 180 * math.sin(an), stroke("#4a3626", 16))
        for i in range(6):
            c.drawRect(skia.Rect.MakeXYWH(700 + i * 90, 260 + 30 * (i % 2), 74, 120), fill("#f4ecda"))
        c.drawLine(640, 250, 1300, 270, stroke(INK, 5))
    elif name == "chambre":
        c.drawPaint(lin(0, 0, 0, H, "#2b2438", "#5a4450")); _floor(c, "#4a3028", "#261914")
        c.drawRect(skia.Rect.MakeXYWH(1180, 170, 260, 330), fill("#c9a35c")); c.drawRect(skia.Rect.MakeXYWH(1202, 192, 216, 286), fill("#26315e")); c.drawLine(1310, 192, 1310, 478, stroke("#c9a35c", 12))
        c.drawPaint(rad(520, 560, 820, col("#f2b84b", .34), col("#f2b84b", 0))); draw_icon(c, "candle", 330, 690, 180)
        c.drawRect(skia.Rect.MakeXYWH(250, 780, 170, 90), fill("#3a251a"))
    if light == "nuit" and name in ("port", "champ", "bagne", "rue"):
        c.drawPaint(skia.Paint(Color=col("#10153a", .28)))
    if light == "feu":
        c.drawPaint(skia.Paint(Color=col("#8a1f1a", .2)))
    # vignette and paper grain give the "printed" look
    c.drawPaint(rad(W / 2, H * .5, 1250, col("#000000", 0), col("#000000", 0), col("#0a0714", .55), pos=[0, .55, 1]))
    for i in range(2600):
        c.drawCircle(rnd(i, 21) * W, rnd(i, 22) * H, 1.1, fill("#000000" if i % 2 else "#ffffff", .1))
    return s.makeImageSnapshot()


PLACES = ("rue", "boulangerie", "cellule", "port", "bagne", "champ", "cirque", "bureau", "tribunal", "atelier", "chambre")
