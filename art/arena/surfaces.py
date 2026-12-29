"""Tiling surfaces of the gun maps: concrete, asphalt, painted metal, wood, rock and brick.

One strip, top to bottom. Red and green hold the normal, blue the height or wear.
Needs numpy and Pillow: python3 art/arena/surfaces.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

N = 512
OUT = Path(__file__).resolve().parents[2] / 'public/assets/arena/surfaces.webp'
rng = np.random.default_rng(7)
Y, X = np.mgrid[0:N, 0:N] / N

def cloud(cells, rows=None):
    """Smooth noise that wraps."""
    rows = rows or cells
    g = rng.random((rows, cells))
    x, y = X * cells, Y * rows
    i, j = x.astype(int), y.astype(int)
    u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    a, b = (i + 1) % cells, (j + 1) % rows
    return (g[j, i] * (1 - u) + g[j, a] * u) * (1 - v) + (g[b, i] * (1 - u) + g[b, a] * u) * v
def fractal(cells, octaves, rows=None):
    total = sum(cloud(cells * 2**k, (rows or cells) * 2**k) / 2**k for k in range(octaves))
    return (total - total.min()) / np.ptp(total)
def cells(n):
    """Distance to the nearest and second nearest of n wrapped points, plus the owner."""
    p = rng.random((n, 2)); near = np.full((N, N), 9.); second = near.copy(); own = np.zeros((N, N), int)
    for k, (px, py) in enumerate(p):
        d = np.hypot((X - px + .5) % 1 - .5, (Y - py + .5) % 1 - .5)
        closer = d < near
        second = np.where(closer, near, np.minimum(second, d)); own[closer] = k; near = np.minimum(near, d)
    return near, second, own
def strokes(count, length, width, slope=6.3):
    """Scratches, drawn nine times so they wrap."""
    im = Image.new('L', (N * 2, N * 2)); d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y, a, l = rng.random() * N, rng.random() * N, rng.random() * slope, rng.random() * length
        for ox in (0, N):
            for oy in (0, N):
                d.line([(x + ox, y + oy), (x + ox + np.cos(a) * l, y + oy + np.sin(a) * l)], int(90 + rng.random() * 165), width)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), float) / 255
    return np.maximum.reduce([a[:N, :N], a[N:, N:], a[:N, N:], a[N:, :N]])
def pits(count, low, high):
    """Chips and bullet pocks."""
    out = np.zeros((N, N))
    for _ in range(count):
        r = low + rng.random() ** 2 * (high - low)
        d = np.hypot((X - rng.random() + .5) % 1 - .5, (Y - rng.random() + .5) % 1 - .5) / r
        out = np.maximum(out, np.clip(1.25 - d, 0, 1) * (1 if r > low * 2 else .6))
    return np.clip(out, 0, 1)
def cracks(n, width, broken):
    near, second, _ = cells(n)
    line = np.clip(1 - (second - near + (fractal(9, 4) - .5) * .035) / width, 0, 1)
    return line * np.clip((fractal(3, 3) - broken) * 6, 0, 1)

def concrete():
    joint = np.maximum(np.clip(1 - np.abs((X + .25) % .5 - .25) * N / 2.2, 0, 1), np.clip(1 - np.abs((Y + .5) % 1 - .5) * N / 2.2, 0, 1))
    return .62 + fractal(4, 6) * .3 - .55 * cracks(9, .008, .55) - .6 * pits(26, .004, .017) - .4 * joint
def asphalt():
    near, second, own = cells(1500)
    stone = np.clip((second - near) * 60, 0, 1) * (rng.random(1500)[own] * .55 + .45)
    return .3 + stone * .42 + fractal(3, 4) * .22 - .75 * cracks(7, .011, .42)
def metal():
    wear = np.clip((fractal(5, 6) - .74) * 5, 0, 1)
    return .84 + fractal(6, 4) * .1 - .55 * strokes(75, 120, 1) - .5 * wear - .7 * pits(9, .004, .01)
def wood():
    plank = (X * 4).astype(int); gap = np.clip(1 - np.abs((X * 4 + .5) % 1 - .5) * N / 4 / 2.4, 0, 1)
    grain = fractal(26, 4, 2); ring = .5 + .5 * np.sin((X * 4 + fractal(4, 3, 2) * 1.6 + plank) * 26)
    return .42 + grain * .3 + ring * .13 + np.array([.1, 0, .14, .05])[plank] - .75 * gap - .3 * strokes(30, 60, 1)
def rock():
    near, second, own = cells(34)
    return .2 + fractal(3, 7) * .5 + rng.random(34)[own] * .14 + np.clip((second - near) * 9, 0, 1) * .2 - .3 * cracks(12, .012, .4)
def brick():
    row = (Y * 12).astype(int); u = X * 4 + (row % 2) * .5; col = u.astype(int) % 4
    gap = np.minimum(np.minimum(u % 1, 1 - u % 1) * N / 4, np.minimum(Y * 12 % 1, 1 - Y * 12 % 1) * N / 12)
    face = np.clip((gap - 1.6 + fractal(20, 2)) / 2.2, 0, 1)
    return .22 + face * (.42 + rng.random((12, 4))[row, col] * .2) + fractal(16, 4) * .14 - .5 * pits(16, .005, .018)

strip = []
for make, bump in ((concrete, 5), (asphalt, 6), (metal, 4), (wood, 6), (rock, 11), (brick, 7)):
    h = np.clip(make(), 0, 1)
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * bump; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * bump
    k = 1 / np.sqrt(dx * dx + dy * dy + 1)
    strip.append(np.stack([.5 - dx * k / 2, .5 + dy * k / 2, h], -1))
Image.fromarray((np.concatenate(strip) * 255).round().astype('uint8')).save(OUT, quality=84, method=6)
print(OUT.stat().st_size)
