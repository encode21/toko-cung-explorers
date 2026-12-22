"""Printed packaging for warung_products.py. Run: python3 art/world/warung_labels.py <workdir>"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

work = Path(sys.argv[1])
work.mkdir(parents=True, exist_ok=True)
S = 2  # supersampling
FONT = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"


def sheet(w, h, color):
    im = Image.new("RGB", (w * S, h * S), color)
    return im, ImageDraw.Draw(im)


def text(d, xy, value, size, fill, stroke=None, width=0):
    d.text((xy[0] * S, xy[1] * S), value, font=ImageFont.truetype(FONT, size * S), fill=fill,
           anchor="mm", stroke_width=width * S, stroke_fill=stroke)


def oval(d, cx, cy, rx, ry, fill, outline=None, width=0):
    d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S], fill=fill, outline=outline, width=width * S)


def poly(d, points, fill):
    d.polygon([(x * S, y * S) for x, y in points], fill=fill)


def line(d, points, fill, width):
    d.line([(x * S, y * S) for x, y in points], fill=fill, width=width * S, joint="curve")
    for x, y in (points[0], points[-1]):
        oval(d, x, y, width / 2, width / 2, fill)


def leaf(d, cx, cy, size, angle, fill):
    c, s = math.cos(angle), math.sin(angle)
    side = [(t / 12 * 2 - 1, .42 * math.sin(math.pi * t / 12)) for t in range(13)]
    shape = side + [(x, -y) for x, y in reversed(side)]
    poly(d, [(cx + size * (x * c - y * s), cy + size * (x * s + y * c)) for x, y in shape], fill)


def save(im, name):
    im.resize((im.width // S, im.height // S), Image.LANCZOS).save(work / f"{name}.png")


# Mi instan
im, d = sheet(1000, 720, "#ffc62b")
poly(d, [(0, 0), (1000, 0), (1000, 235), (0, 300)], "#d9261c")
poly(d, [(0, 300), (1000, 235), (1000, 256), (0, 324)], "#fff3cf")
text(d, (500, 140), "MI INSTAN", 150, "#ffffff", "#8d0f0b", 8)
oval(d, 500, 520, 330, 178, "#b81d15")
oval(d, 500, 498, 330, 165, "#fffaf0")
oval(d, 500, 492, 290, 135, "#e8912a")
for row in range(9):
    y0 = 402 + row * 22
    half = 262 * math.sqrt(max(0, 1 - ((y0 - 492) / 128) ** 2))
    pts = [(500 - half + 2 * half * t / 60, y0 + 11 * math.sin(t * .62 + row * 1.7)) for t in range(61)]
    line(d, pts, "#c9731a", 19)
    line(d, pts, "#ffdc6b", 13)
oval(d, 610, 462, 84, 62, "#ffffff")
oval(d, 614, 462, 44, 36, "#ff9d12")
for x, y in [(330, 470), (390, 545), (450, 430), (500, 560), (300, 520), (440, 500)]:
    oval(d, x, y, 17, 13, "#3f9b35")
    oval(d, x, y, 7, 5, "#c9ec9a")
for x, y in [(380, 440), (545, 575), (690, 540)]:
    poly(d, [(x - 24, y), (x + 8, y - 17), (x + 26, y + 6), (x - 4, y + 16)], "#d92a1c")
save(im, "mi-instan")

# Kopi sachet
im, d = sheet(620, 1000, "#4a2412")
poly(d, [(0, 0), (620, 0), (620, 390), (0, 300)], "#c4161c")
poly(d, [(0, 300), (620, 390), (620, 416), (0, 326)], "#f3c45a")
text(d, (310, 190), "KOPI", 205, "#ffffff", "#6d0a0d", 8)
for x in (225, 310, 395):
    line(d, [(x + 17 * math.sin(t / 5), 440 + t * 4) for t in range(27)], "#d9b48c", 13)
oval(d, 465, 700, 88, 82, None, "#fff7ea", 30)
oval(d, 310, 865, 235, 48, "#f3c45a")
poly(d, [(130, 610), (490, 610), (468, 760), (400, 850), (220, 850), (152, 760)], "#fff7ea")
oval(d, 310, 610, 180, 52, "#fff7ea")
oval(d, 310, 612, 156, 39, "#2a1006")
oval(d, 310, 606, 105, 20, "#8b4a20")
save(im, "kopi-sachet")

# Teh gelas
im, d = sheet(1000, 620, "#2f9e3f")
poly(d, [(0, 0), (1000, 0), (1000, 56), (0, 56)], "#ffd23e")
poly(d, [(0, 564), (1000, 564), (1000, 620), (0, 620)], "#ffd23e")
text(d, (500, 270), "TEH", 300, "#ffffff", "#125c22", 10)
leaf(d, 390, 480, 100, -.45, "#c9f07a")
leaf(d, 590, 480, 100, .45 + math.pi, "#8fd44c")
save(im, "teh-gelas")

# Air mineral
im, d = sheet(1000, 560, "#0b63c5")
for k, tone in enumerate(["#2f8fe6", "#7cc6f7", "#e8f7ff"]):
    top = [(x * 10, 400 + k * 45 + 28 * math.sin(x / 100 * math.tau * 1.5 + k)) for x in range(101)]
    poly(d, top + [(1000, 560), (0, 560)], tone)
text(d, (500, 205), "AIR", 300, "#ffffff", "#063d80", 10)
save(im, "air-mineral")

# Gula
im, d = sheet(800, 1000, "#fbfbf8")
poly(d, [(0, 0), (800, 0), (800, 150), (0, 215)], "#1479c9")
poly(d, [(0, 850), (800, 785), (800, 1000), (0, 1000)], "#1479c9")
poly(d, [(0, 215), (800, 150), (800, 176), (0, 241)], "#f03a3a")
poly(d, [(0, 824), (800, 759), (800, 785), (0, 850)], "#f03a3a")
text(d, (400, 400), "GULA", 235, "#1261a8")
for x, y, r in [(290, 640, 74), (430, 610, 82), (545, 665, 66)]:
    poly(d, [(x - r, y - r * .45), (x, y - r * .85), (x + r, y - r * .45), (x, y)], "#ffffff")
    poly(d, [(x - r, y - r * .45), (x, y), (x, y + r), (x - r, y + r * .5)], "#cfe2f0")
    poly(d, [(x + r, y - r * .45), (x, y), (x, y + r), (x + r, y + r * .5)], "#a4c5dd")
save(im, "gula")

# Minyak
im, d = sheet(1000, 800, "#1f8f3a")
poly(d, [(0, 0), (1000, 0), (1000, 48), (0, 48)], "#ffe14a")
poly(d, [(0, 752), (1000, 752), (1000, 800), (0, 800)], "#ffe14a")
text(d, (500, 235), "MINYAK", 208, "#ffffff", "#0d5420", 9)
oval(d, 500, 560, 118, 118, "#ffc21c")
poly(d, [(500, 370), (402, 500), (598, 500)], "#ffc21c")
oval(d, 460, 575, 28, 46, "#fff0a8")
save(im, "minyak")

# Beras: print only covers the front of the sack, burlap colour elsewhere
im, d = sheet(1000, 700, "#d9bd8a")
d.rounded_rectangle([60 * S, 90 * S, 940 * S, 610 * S], 70 * S, fill="#1d8a3c")
d.rounded_rectangle([90 * S, 120 * S, 910 * S, 580 * S], 50 * S, outline="#ffe48a", width=12 * S)
text(d, (500, 350), "BERAS", 235, "#ffffff", "#0c4f20", 8)
save(im, "beras")

# Sabun
im, d = sheet(1000, 640, "#12a88f")
poly(d, [(0, 430), (1000, 330), (1000, 640), (0, 640)], "#ffffff")
poly(d, [(0, 405), (1000, 305), (1000, 335), (0, 435)], "#ffd84a")
text(d, (500, 205), "SABUN", 225, "#ffffff", "#066453", 8)
for x, y, r in [(150, 540, 46), (245, 500, 28), (760, 500, 60), (870, 440, 36), (880, 560, 30)]:
    oval(d, x, y, r, r, "#bdeee4", "#5fcbb7", 6)
    oval(d, x - r * .3, y - r * .3, r * .22, r * .22, "#ffffff")
save(im, "sabun")
