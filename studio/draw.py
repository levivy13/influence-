"""Small drawing helpers on top of Skia, plus the emoji icon library."""
import functools
import json
import math
import os

import skia

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.environ.get("STUDIO_CACHE", os.path.join(ROOT, ".cache"))
FONT = skia.Typeface.MakeFromFile(os.path.join(ROOT, "assets", "Baloo2-ExtraBold.ttf"))


def col(h, a=1.0):
    h = h.lstrip("#")
    return skia.Color(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(255 * max(0, min(1, a))))


def mix(a, b, t):
    a, b = a.lstrip("#"), b.lstrip("#")
    return "#" + "".join("%02x" % round(int(a[i:i+2], 16) * (1 - t) + int(b[i:i+2], 16) * t) for i in (0, 2, 4))


def fill(c, a=1.0):
    return skia.Paint(AntiAlias=True, Color=col(c, a))


def stroke(c, w, a=1.0):
    return skia.Paint(AntiAlias=True, Color=col(c, a), Style=skia.Paint.kStroke_Style, StrokeWidth=w,
                      StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)


def lin(x0, y0, x1, y1, *cs):
    cs = [c if isinstance(c, int) else col(c) for c in cs]
    return skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([(x0, y0), (x1, y1)], cs))


def rad(x, y, r, *cs, pos=None):
    cs = [c if isinstance(c, int) else col(c) for c in cs]
    return skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeRadial((x, y), r, cs, pos))


def path(*ops):
    p = skia.Path()
    for o in ops:
        {"M": p.moveTo, "L": p.lineTo, "Q": p.quadTo, "C": p.cubicTo}[o[0]](*o[1:]) if o[0] != "Z" else p.close()
    return p


def oval(cx, cy, rx, ry):
    return skia.Rect.MakeLTRB(cx - rx, cy - ry, cx + rx, cy + ry)


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def ease(t):
    t = clamp(t)
    return t * t * (3 - 2 * t)


def back(t):
    """Pop-in easing with a little overshoot."""
    t = clamp(t) - 1
    return 1 + 2.7 * t ** 3 + 1.7 * t ** 2


def rnd(i, s=0):
    v = math.sin(i * 127.1 + s * 311.7) * 43758.5453
    return v - math.floor(v)


@functools.lru_cache(None)
def _icons():
    d = json.load(open(os.path.join(CACHE, "noto.json"), encoding="utf-8"))
    return d["icons"], d.get("aliases", {})


def icon_name(name):
    """Return a valid icon name (or a safe fallback) for whatever a script asks for."""
    icons, aliases = _icons()
    n = name.strip().lower().replace(" ", "-").replace("_", "-")
    if n in icons:
        return n
    if n in aliases:
        return aliases[n]["parent"]
    near = sorted((k for k in icons if n and n in k), key=len)
    return near[0] if near else "sparkles"


@functools.lru_cache(200)
def icon(name, px=420):
    ic = _icons()[0][icon_name(name)]
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
           f'width="{px}" height="{px}" viewBox="0 0 {ic.get("width", 128)} {ic.get("height", 128)}">{ic["body"]}</svg>')
    s = skia.Surface(px, px)
    dom = skia.SVGDOM.MakeFromStream(skia.MemoryStream(svg.encode(), True))
    dom.setContainerSize(skia.Size(px, px))
    dom.render(s.getCanvas())
    return s.makeImageSnapshot()


SAMP = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)


def draw_icon(c, name, cx, cy, size, rot=0, alpha=1.0):
    c.save()
    c.translate(cx, cy)
    c.rotate(rot)
    c.drawImageRect(icon(name), skia.Rect.MakeXYWH(-size / 2, -size / 2, size, size), SAMP,
                    skia.Paint(AntiAlias=True, Alphaf=clamp(alpha)))
    c.restore()


@functools.lru_cache(64)
def font(size):
    f = skia.Font(FONT, size)
    f.setEdging(skia.Font.Edging.kAntiAlias)
    f.setSubpixel(True)
    return f


def text(c, s, cx, y, size, color="#ffffff", outline="#3a1d5c", ow=0.2, align="c"):
    f = font(size)
    w = f.measureText(s)
    x = cx - w / 2 if align == "c" else cx
    b = skia.TextBlob.MakeFromString(s, f)
    if outline:
        c.drawTextBlob(b, x, y + size * 0.05, stroke(outline, size * ow))
    c.drawTextBlob(b, x, y, fill(color))
    return w
