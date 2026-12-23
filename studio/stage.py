"""Backgrounds. Every place is painted once per episode into a wide image, then animated bits go on top."""
import functools
import math

import skia

from .draw import SAMP, draw_icon, fill, lin, mix, oval, path, rad, rnd, stroke, col

SKY = {
    "meadow": ("#58c4ff", "#d8f6ff"), "town": ("#6fd0ff", "#fff0d6"), "forest": ("#7fe0d0", "#e9ffd8"), "beach": ("#46bdf7", "#e4fbff"),
    "night": ("#1b1f5e", "#6b56b8"), "snow": ("#8fd0ff", "#f2fbff"), "space": ("#140c3c", "#4a1f7a"), "underwater": ("#1fa8e0", "#0a4f9e"),
    "sunset": ("#ff8a5c", "#ffe29a"), "farm": ("#62c8ff", "#fff6d8"), "cave": ("#2a1f4d", "#4d3a7d"), "storm": ("#4a5a86", "#a3b4d6"),
    "candyland": ("#ff9fd6", "#fff0fb"),
}
INDOOR = {"kitchen": ("#ffe3b0", "#ffcf87", "#e59a5b"), "bedroom": ("#b9c6ff", "#9fb0fa", "#c98f6a"), "classroom": ("#c9f2d6", "#a7e3bb", "#d9a066"),
          "stage": ("#7a1f4f", "#a8296a", "#c97a3d")}
PLACES = sorted(list(SKY) + list(INDOOR))


def _hill(c, W, y, amp, freq, ph, c1, c2, H):
    p = skia.Path()
    p.moveTo(-10, H + 10)
    x = -10
    while x <= W + 20:
        p.lineTo(x, y + amp * math.sin(x * freq + ph) + amp * .4 * math.sin(x * freq * 2.3 + ph))
        x += 16
    p.lineTo(W + 20, H + 10)
    p.close()
    c.drawPath(p, lin(0, y - amp, 0, y + 330, c1, c2))


def _house(c, x, y, s, wall, roof):
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    c.drawRoundRect(skia.Rect.MakeLTRB(-90, -170, 90, 0), 14, 14, lin(0, -170, 0, 0, mix(wall, "#ffffff", .35), wall))
    c.drawPath(path(("M", -122, -158), ("Q", 0, -330, 122, -158), ("Q", 0, -190, -122, -158), ("Z",)), lin(0, -300, 0, -150, mix(roof, "#ffffff", .25), roof))
    c.drawRoundRect(skia.Rect.MakeLTRB(-26, -84, 26, 0), 26, 26, fill(mix(roof, "#30103a", .35)))
    for sx in (-56, 56):
        c.drawCircle(sx, -110, 23, fill("#ffffff"))
        c.drawCircle(sx, -110, 18, fill("#8fe0ff"))
    c.restore()


@functools.lru_cache(32)
def _paint(place, W, H, G, dark=False, nomoon=False):
    s = skia.Surface(int(W), int(H))
    c = s.getCanvas()
    if place in INDOOR:
        w1, w2, fl = INDOOR[place]
        c.drawPaint(lin(0, 0, 0, G, w1, w2))
        for i in range(0, int(W), 110):
            if place == "stage":
                c.drawRect(skia.Rect.MakeXYWH(i, 0, 110, G), lin(i, 0, i + 110, 0, "#7a1240", "#d23a7a", "#7a1240"))
            else:
                c.drawRect(skia.Rect.MakeXYWH(i, 0, 55, G), fill("#ffffff", .13))
        hz = G - 70
        c.drawRect(skia.Rect.MakeLTRB(0, hz, W, H), lin(0, hz, 0, H, mix(fl, "#ffffff", .18), mix(fl, "#401808", .25)))
        c.drawRect(skia.Rect.MakeLTRB(0, hz - 16, W, hz), fill("#ffffff", .75))
        for i in range(-12, 24):
            c.drawLine(W / 2 + (i - 6) * 130, hz, W / 2 + (i - 6) * 330, H, stroke("#5a2a10", 3, .18))
        if place != "stage":
            cx, cy = W * .5, G - 520
            c.drawRoundRect(skia.Rect.MakeLTRB(cx - 150, cy - 120, cx + 150, cy + 120), 22, 22, fill("#ffffff"))
            c.drawRoundRect(skia.Rect.MakeLTRB(cx - 132, cy - 102, cx + 132, cy + 102), 14, 14,
                            lin(0, cy - 100, 0, cy + 100, *(("#1b1f5e", "#6b56b8") if place == "bedroom" else ("#7fd4ff", "#e4fbff"))))
            if not nomoon:
                draw_icon(c, "crescent-moon" if place == "bedroom" else "sun", cx + 50, cy - 40, 80)
            c.drawLine(cx, cy - 102, cx, cy + 102, stroke("#ffffff", 10))
            c.drawLine(cx - 132, cy, cx + 132, cy, stroke("#ffffff", 10))
        deco = {"kitchen": [("cooking", .1, 330, 190), ("teapot", .9, 330, 170), ("potted-plant", .97, 60, 200), ("basket", .03, 40, 200)],
                "bedroom": [("teddy-bear", .06, 60, 210), ("bed", .93, 90, 330), ("framed-picture", .15, 430, 170)],
                "classroom": [("world-map", .1, 430, 230), ("books", .04, 60, 210), ("backpack", .96, 60, 210), ("abacus", .9, 420, 190)],
                "stage": []}[place]
        for n, fx, up, sz in deco:
            draw_icon(c, n, W * fx, G - up - 40, sz)
        if place == "stage":
            for fx, cl in ((.2, "#fff3a0"), (.5, "#a0f0ff"), (.8, "#ffb0f0")):
                c.drawPath(path(("M", W * fx - 20, 0), ("L", W * fx + 20, 0), ("L", W * fx + 230, G + 60), ("L", W * fx - 230, G + 60), ("Z",)),
                           skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([(0, 0), (0, G)], [col(cl, .5), col(cl, .04)])))
        return s.makeImageSnapshot()
    a, b = SKY["night"] if dark and place != "underwater" else SKY[place]
    c.drawPaint(lin(0, 0, 0, G, a, b))
    if place in ("meadow", "town", "forest", "beach", "farm", "sunset", "candyland") and not dark:
        sx, sy = W * .8, H * .13
        c.drawCircle(sx, sy, 330, rad(sx, sy, 330, col("#fff6b0", .8), col("#fff6b0", 0)))
        c.drawCircle(sx, sy, 78, fill("#fff3a0"))
    if place in ("night", "space", "cave") or dark and place != "underwater":
        for i in range(120):
            if place != "cave":
                c.drawCircle(rnd(i) * W, rnd(i, 1) * G, 1.5 + 3 * rnd(i, 2), fill("#ffffff", .35 + .6 * rnd(i, 4)))
        if place == "night" and not nomoon:
            c.drawCircle(W * .8, H * .15, 260, rad(W * .8, H * .15, 260, col("#fff6d0", .5), col("#fff6d0", 0)))
            c.drawCircle(W * .8, H * .15, 80, fill("#fff6d0"))
        if place == "space":
            draw_icon(c, "ringed-planet", W * .15, H * .2, 260)
            draw_icon(c, "globe-showing-americas", W * .85, H * .14, 190)
    cols = {"meadow": ("#a5e86f", "#6fcf52", "#3da544"), "town": ("#b7ea8a", "#86d668", "#58b255"), "forest": ("#7ad08a", "#4fb56a", "#2f8a4d"),
            "farm": ("#e6e07a", "#a8d65a", "#6fb545"), "night": ("#3f4fa0", "#2f4a8a", "#24507a"), "snow": ("#dff3ff", "#f4fbff", "#c4e4fa"),
            "sunset": ("#e8a05c", "#c8834f", "#8f9a4a"), "storm": ("#6f8f8a", "#5a7f6f", "#47705a"), "candyland": ("#ffc4e8", "#ffa3da", "#ff86c8"),
            "space": ("#8f7fd0", "#a99be6", "#6d5bb5"), "cave": ("#4b3a78", "#5f4b91", "#3a2c63")}
    if place == "beach":
        c.drawRect(skia.Rect.MakeLTRB(0, G - 250, W, H), lin(0, G - 250, 0, G, "#1c9be0", "#7fe6ee"))
        _hill(c, W, G - 70, 14, .006, 0, "#ffeab0", "#f0c070", H)
    elif place == "underwater":
        for i in range(6):
            x = W * i / 5
            c.drawPath(path(("M", x, 0), ("L", x + 90, 0), ("L", x - 120, H), ("L", x - 330, H), ("Z",)), fill("#ffffff", .06))
        _hill(c, W, G - 60, 22, .005, 1, "#f2dc9a", "#c49a5a", H)
    else:
        c1, c2, c3 = cols[place]
        _hill(c, W, G - 230, 60, .0035, 1, mix(c1, b, .45), c1, H)
        if place == "forest":
            for i in range(14):
                draw_icon(c, "evergreen-tree" if i % 2 else "deciduous-tree", W * (i + .5) / 14, G - 250 + 40 * rnd(i), 300 + 90 * rnd(i, 1))
        _hill(c, W, G - 130, 40, .005, 2.6, c1, c2, H)
        if place == "town":
            pal = [("#ffd1dc", "#e8517f"), ("#ffe9a8", "#ee8f2f"), ("#cdeaff", "#4b86e0"), ("#d9ffd1", "#45a862"), ("#ead9ff", "#8a5bd0")]
            n = max(4, int(W / 330))
            for i in range(n):
                _house(c, W * (i + .5) / n, G - 90, 1.25 + .25 * rnd(i, 7), *pal[i % 5])
        _hill(c, W, G - 62, 10, .006, 0, c2, c3, H)
    deco = {"meadow": [("deciduous-tree", .06, 420), ("sunflower", .22, 130), ("tulip", .76, 120), ("deciduous-tree", .95, 380), ("blossom", .4, 80)],
            "forest": [("mushroom", .07, 170), ("evergreen-tree", .97, 440), ("herb", .3, 100), ("mushroom", .72, 100)],
            "beach": [("palm-tree", .05, 470), ("umbrella-on-ground", .95, 330), ("spiral-shell", .33, 90)],
            "farm": [("sheaf-of-rice", .05, 220), ("tractor", .95, 280), ("ear-of-corn", .24, 140), ("sunflower", .76, 150)],
            "night": [("deciduous-tree", .05, 400), ("evergreen-tree", .96, 420)],
            "snow": [("evergreen-tree", .05, 420), ("snowman", .95, 260), ("evergreen-tree", .8, 280)],
            "sunset": [("deciduous-tree", .05, 420), ("sheaf-of-rice", .95, 200)],
            "storm": [("deciduous-tree", .05, 420), ("deciduous-tree", .95, 380)],
            "candyland": [("lollipop", .05, 420), ("candy", .24, 130), ("cupcake", .95, 330), ("doughnut", .74, 140)],
            "underwater": [("coral", .06, 300), ("seedling", .25, 160), ("coral", .95, 340), ("spiral-shell", .72, 100)],
            "cave": [("gem-stone", .07, 190), ("gem-stone", .93, 240), ("rock", .27, 150)],
            "space": [("rocket", .95, 330), ("rock", .06, 170)], "town": [("potted-plant", .04, 210), ("mailbox", .96, 210)]}[place]
    for n, fx, sz in deco:
        draw_icon(c, n, W * fx, G - 60 - sz * .4, sz)
    if place in ("night", "cave") or dark:
        c.drawPaint(skia.Paint(Color=col("#141a5a", .46 if dark else .22)))
    return s.makeImageSnapshot()


def draw_place(c, place, W, H, G, t, dark=False, nomoon=False):
    if place not in PLACES:
        place = "meadow"
    pad = 60
    c.drawImageRect(_paint(place, W + 2 * pad, H + 2 * pad, G + pad, dark, nomoon), skia.Rect.MakeLTRB(-pad, -pad, W + pad, H + pad), SAMP, skia.Paint())
    if place in ("meadow", "town", "beach", "farm", "snow", "sunset", "candyland", "forest", "storm"):
        for i in range(4):
            x = (rnd(i, 5) * W + t * (12 + 7 * i)) % (W + 500) - 250
            y = H * (.07 + .07 * i)
            tint = "#8f9cbc" if place == "storm" else "#6f78c4" if dark else "#ffffff"
            for dx, dy, r in ((-60, 8, 40), (0, -12, 58), (62, 8, 42), (20, 14, 44)):
                c.drawCircle(x + dx, y + dy, r, fill(tint, .45 if dark else .8))
    if place in ("meadow", "forest", "farm") and not dark:
        for i in range(2):
            draw_icon(c, "butterfly", (W * (.2 + .5 * i) + 170 * math.sin(t * .5 + i * 2)), G - 420 + 70 * math.sin(t * 1.3 + i), 62, 12 * math.sin(t * 6))
    if place == "snow":
        for i in range(60):
            c.drawCircle((rnd(i) * W + 30 * math.sin(t + i)) % W, (rnd(i, 1) * H + t * (60 + 50 * rnd(i, 2))) % H, 3 + 5 * rnd(i, 3), fill("#ffffff", .9))
    if place == "storm":
        for i in range(70):
            x, y = (rnd(i) * W - t * 200) % W, (rnd(i, 1) * H + t * 1200) % H
            c.drawLine(x, y, x - 9, y + 40, stroke("#d6e8ff", 3, .5))
    if place == "underwater":
        for i in range(26):
            c.drawCircle(rnd(i) * W + 16 * math.sin(t * 2 + i), H - (rnd(i, 1) * H + t * (50 + 60 * rnd(i, 2))) % H, 5 + 13 * rnd(i, 3), stroke("#ffffff", 3, .6))
        for i in range(3):
            draw_icon(c, "tropical-fish", W + 100 - (rnd(i, 8) * W + t * (50 + 20 * i)) % (W + 200), H * (.2 + .12 * i), 90)
    if place in ("night", "space") or dark and place != "underwater":
        for i in range(14):
            draw_icon(c, "glowing-star", rnd(i, 11) * W, rnd(i, 12) * G * .55, 24 + 14 * math.sin(t * 2 + i))
