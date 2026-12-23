"""python -m studio.brand  -> channel avatar and banner in assets/"""
import skia

from .cast import draw_char
from .draw import text
from .engine import CHANNEL, confetti, rays
from .stage import draw_place

s = skia.Surface(800, 800)
c = s.getCanvas()
rays(c, 400, 420, 700, 0, "#ffe27a", "#ff7eb6")
draw_char(c, "berry", 400, 850, 2.15, 1, "joy", act="wave")
s.makeImageSnapshot().save("assets/avatar.png")
W, H = 2560, 1440
s = skia.Surface(W, H)
c = s.getCanvas()
draw_place(c, "meadow", W, H, 900, 2)
confetti(c, W, H, 3)
for i, k in enumerate(["mayor", "broc", "ollie", "berry", "nano", "wally", "blu", "granny"]):
    draw_char(c, k, 520 + 217 * i, 945, .72, 1 + i * .3, "joy", seed=i)
text(c, CHANNEL.upper(), W / 2, 600, 118, "#ffffff", "#d6226f", .26)
s.makeImageSnapshot().save("assets/banner.jpg", skia.kJPEG, 90)
