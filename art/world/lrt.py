"""Blender -b --factory-startup -P art/world/lrt.py -- ~/Downloads/lrt_palembang.glb /tmp/lrt
Builds the LRT train (livery and doors adapted from the source model), its cabin and the station kit.
Dimensions mirror src/game/world/lrt.ts. Source credit in public/assets/world/lrt-train.txt.
Compress with gltf-transform meshopt --level high.
"""

import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from venue_landmarks import Mesh

yellow, amber, white, pale, grey = "f2b705", "d98a06", "eceff0", "c9cfd1", "6d7478"
dark, navy, red, glass, tactile = "2f363b", "16294f", "b3202c", "86a9c9", "f0bf33"
RAIL, PLATFORM, CONCOURSE = 12.2, 13.2, 8.2
DOORS = [c * 18.5 + d for c in (-1, 0, 1) for d in (-5.02, 5.02)]
FLOOR = 1.02


def span(m, x0, x1, y0, y1, z0, z1, color, bevel=0):
    m.block((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color, bevel)


def rail(m, a, b, color=pale, low_bar=True):
    """Handrail between two floor points, with posts."""
    for h in (1.0, 0.55) if low_bar else (1.0,):
        m.pipe([(a[0], a[1] + h, a[2]), (b[0], b[1] + h, b[2])], 0.03, color, 6)
    n = max(1, round(((a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2) ** 0.5 / (2.4 if m.low else 1.2)))
    for i in range(n + 1):
        p = [a[k] + (b[k] - a[k]) * i / n for k in range(3)]
        m.block(p[0], p[1] + 0.5, p[2], 0.05, 1.0, 0.05, color)


def stairs(m, x, half, z0, y0, z1, y1, steps, tread=pale):
    if m.low:
        steps //= 3
    dz, dy = (z1 - z0) / steps, (y1 - y0) / steps
    for i in range(steps):
        z, y = z0 + dz * (i + 0.5), y0 + dy * (i + 1)
        m.block(x, y - 0.12, z, 2 * half, 0.24, abs(dz) + 0.04, tread)
        if not m.low:
            m.block(x, y + 0.006, z - dz * 0.38, 2 * half - 0.1, 0.012, 0.05, tactile)
    for s in (-1, 1):
        e = x + s * (half + 0.04)
        m.add(
            [(e, y0 - 0.45, z0), (e, y1 - 0.45, z1), (e, y1 + 0.16, z1), (e, y0 + 0.16, z0),
             (e + s * 0.08, y0 - 0.45, z0), (e + s * 0.08, y1 - 0.45, z1),
             (e + s * 0.08, y1 + 0.16, z1), (e + s * 0.08, y0 + 0.16, z0)],
            [(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 4, 5, 1)], grey)
        rail(m, (e, y0, z0), (e, y1, z1))


def arch(y, rx, ry, n):
    return [(rx * cos(pi * i / n), y + ry * sin(pi * i / n)) for i in range(n + 1)]


def vault(m, outer, inner, z0, z1, outside, inside):
    for pts, color, flip in ((outer, outside, False), (inner, inside, True)):
        n = len(pts)
        m.add([(x, y, z) for z in (z0, z1) for x, y in pts],
              [((i, i + 1, i + 1 + n, i + n) if flip else (i, i + n, i + 1 + n, i + 1)) for i in range(n - 1)],
              color)
    for z, flip in ((z0, False), (z1, True)):
        n = len(outer)
        m.add([(x, y, z) for x, y in outer + inner],
              [((i, i + n, i + 1 + n, i + 1) if flip else (i, i + 1, i + 1 + n, i + n)) for i in range(n - 1)],
              yellow)


def station(m):
    # Island platform with two flights rising from the concourse toward the centre.
    for s in (-1, 1):
        span(m, s * 2.175 - 1.025, s * 2.175 + 1.025, 12.8, PLATFORM, -30, 30, pale)
        span(m, s * 3.2 - 0.06, s * 3.2 + 0.06, 12.6, PLATFORM + 0.012, -30, 30, dark)
        span(m, s * 2.72 - 0.15, s * 2.72 + 0.15, PLATFORM, PLATFORM + 0.015, -29.6, 29.6, tactile)
        if not m.low:
            for z in DOORS:
                span(m, s * 2.3 - 0.35, s * 2.3 + 0.35, PLATFORM, PLATFORM + 0.013, z - 0.8, z + 0.8, "2b8fd0")
    for a, b in ((-30, -13.5), (-5.5, 5.5), (13.5, 30)):
        span(m, -1.15, 1.15, 12.8, PLATFORM, a, b, pale)
    if not m.low:
        for z in range(-29, 30, 2):
            for s in (-1, 1):
                span(m, s * 2.2 - 1, s * 2.2 + 1, PLATFORM, PLATFORM + 0.004, z - 0.012, z + 0.012, "aeb6b9")
    for s in (-1, 1):
        stairs(m, 0, 1.05, s * 13.5, CONCOURSE, s * 5.5, PLATFORM, 30)
        for x in (-1.22, 1.22):
            rail(m, (x, PLATFORM, s * 5.5), (x, PLATFORM, s * 13.6), dark)
        rail(m, (-1.22, PLATFORM, s * 13.6), (1.22, PLATFORM, s * 13.6), dark)
        # Half-height platform doors. The sliding leaves are drawn by the game.
        x = s * 3.12
        edges = [-29.6] + [e for z in DOORS for e in (z - 1, z + 1)] + [29.6]
        for a, b in zip(edges[::2], edges[1::2]):
            span(m, x - 0.09, x + 0.09, PLATFORM, PLATFORM + 0.5, a, b, dark)
            span(m, x - 0.05, x + 0.05, PLATFORM + 0.5, PLATFORM + 1.35, a + 0.05, b - 0.05, "c3ccd0")
            span(m, x - 0.11, x + 0.11, PLATFORM + 1.35, PLATFORM + 1.5, a, b, navy)
            if not m.low and b - a > 4:
                span(m, x - 0.1, x + 0.1, PLATFORM + 0.55, PLATFORM + 1.3, (a + b) / 2 - 1, (a + b) / 2 + 1, white)
        for z in DOORS:
            for e in (-1, 1):
                span(m, x - 0.13, x + 0.13, PLATFORM, PLATFORM + 1.55, z + e * 1.12 - 0.16, z + e * 1.12 + 0.16, dark)
        span(m, s * 4.75 - 1.6, s * 4.75 + 1.6, 11.35, 11.75, -32, 32, grey)
        # Edge walkway, windscreen and louvres outside the tracks.
        span(m, s * 7.05 - 0.75, s * 7.05 + 0.75, 11.35, 12.3, -32, 32, white)
        span(m, s * 7.82 - 0.06, s * 7.82 + 0.06, 11.0, 12.6, -32, 32, yellow)
        for k in range(3 if m.low else 8):
            y = 12.75 + k * (0.75 if m.low else 0.25)
            span(m, s * 7.5 - 0.05, s * 7.5 + 0.05, y, y + 0.09, -31.8, 31.8, white)
    # White columns on plinths, with benches around them.
    for z in (-26, -18, 18, 26):
        m.pipe([(0, PLATFORM, z), (0, 17.1, z)], 0.36, white, 16)
        m.block(0, PLATFORM + 0.42, z, 1.15, 0.84, 1.15, white, 0.04)
        m.block(0, PLATFORM + 0.87, z, 1.22, 0.06, 1.22, dark)
        for e in (-1, 1):
            m.block(0, PLATFORM + 0.44, z + e * 1.45, 0.9, 0.09, 1.5, grey, 0.03)
            m.block(0, PLATFORM + 0.2, z + e * 1.45, 0.6, 0.4, 0.1, dark)
    for s in (-1, 1):
        span(m, s * 1.9 - 0.22, s * 1.9 + 0.22, 17.0, 17.35, -30, 30, grey)
        if not m.low:
            for z in range(-28, 29, 4):
                span(m, s * 1.9 - 0.07, s * 1.9 + 0.07, 16.97, 17.0, z - 0.9, z + 0.9, "fffdf0")
    for z in (-26, -18, 18, 26):
        span(m, -2.1, 2.1, 17.1, 17.3, z - 0.15, z + 0.15, white)
    # Barrel roof: plain metal outside, warm yellow with white pipe ribs inside.
    n = 12 if m.low else 24
    y = 14.5
    vault(m, arch(y, 8.0, 5.4, n), arch(y, 7.82, 5.22, n), -32.6, 32.6, "a5acb0", yellow)
    for s in (-1, 1):
        for k in range(17):
            z = -32 + 4 * k
            m.pipe([(s * 7.6, 12.2, z), (s * 7.66, y, z)], 0.12, white, 8)
    for k in range(0, 17, 2 if m.low else 1):
        z = -32 + 4 * k
        m.pipe([(x, yy, z) for x, yy in arch(y, 7.6, 5.0, 10 if m.low else 16)], 0.11, white, 8)
        if not m.low and k < 16:
            p = arch(y, 7.55, 4.95, 8)
            for i in range(1, 7):
                a, b = (z, z + 4) if (i + k) % 2 else (z + 4, z)
                m.pipe([(*p[i], a), (*p[i + 1], b)], 0.035, white, 4)
    if not m.low:
        for x, yy in arch(y, 7.6, 5.0, 8)[1:-1]:
            m.pipe([(x, yy, -32), (x, yy, 32)], 0.065, white, 6)
        for i in (8, 9, 15, 16):
            x, yy = arch(y, 8.03, 5.43, 24)[i]
            for z in range(-28, 29, 8):
                m.block(x, yy, z, 0.5, 0.1, 5.2, "d7e6ef")
    # Concourse: floor, louvred walls, gate lines and machines.
    span(m, -6.4, 6.4, 7.8, CONCOURSE, -16, 16, pale)
    span(m, -6.6, 6.6, 7.3, 7.8, -16.1, 16.1, grey)
    for s in (-1, 1):
        span(m, s * 6.45 - 0.12, s * 6.45 + 0.12, 7.2, 8.55, -16.2, 16.2, yellow)
        span(m, s * 6.45 - 0.12, s * 6.45 + 0.12, 10.9, 11.45, -16.2, 16.2, yellow)
        for a, b in ((-16, -1.6), (1.6, 16)):
            x = s * 6.4
            span(m, x - 0.03, x + 0.03, 8.5, 9.35, a, b, glass)
            for k in range(2 if m.low else 7):
                yy = 9.45 + k * (0.7 if m.low else 0.21)
                span(m, x - 0.06, x + 0.06, yy, yy + 0.07, a, b, white)
            for z in np.arange(a, b + 0.1, 3.6):
                span(m, x - 0.1, x + 0.1, CONCOURSE, 11.2, z - 0.09, z + 0.09, dark)
        # Ends. +Z keeps an opening for the interchange walkway.
        openings = ((-6.4, 3.0), (5.4, 6.4)) if s > 0 else ((-6.4, 6.4),)
        for a, b in openings:
            span(m, a, b, CONCOURSE, 9.3, s * 16 - 0.08, s * 16 + 0.08, white)
            span(m, a, b, 9.3, 11.0, s * 16 - 0.03, s * 16 + 0.03, glass)
        span(m, -6.5, 6.5, 10.9, 11.45, s * 16.1 - 0.12, s * 16.1 + 0.12, yellow)
        # Ticket gates.
        for x in np.arange(-5.95, 6.0, 1.19):
            if abs(x) < 1.1:
                continue
            m.block(x, CONCOURSE + 0.5, s * 4.6, 0.24, 1.0, 1.5, "d9dee0", 0.03)
            m.block(x, CONCOURSE + 1.02, s * 4.6, 0.27, 0.05, 1.54, dark)
            if not m.low:
                m.block(x, CONCOURSE + 1.06, s * 3.98, 0.17, 0.03, 0.2, "35b36c")
        span(m, -6.2, 6.2, 10.55, 10.85, s * 4.6 - 0.1, s * 4.6 + 0.1, navy)
        span(m, -1.2, 1.2, CONCOURSE, 9.2, s * 4.6 - 0.04, s * 4.6 + 0.04, white)
        # Ticket machines against the unpaid lobby's walls.
        for z in (-3.1, -2.3, 2.3, 3.1):
            m.block(s * 6.0, CONCOURSE + 0.85, z, 0.5, 1.7, 0.66, navy, 0.03)
            m.block(s * 5.74, CONCOURSE + 1.15, z, 0.03, 0.5, 0.46, "a9dcee")
    # Glazed lift linking concourse and platform.
    for x in (-0.95, 0.95):
        for z in (-0.95, 0.95):
            span(m, x - 0.06, x + 0.06, CONCOURSE, 15.8, z - 0.06, z + 0.06, dark)
    for x in (-0.95, 0.95):
        span(m, x - 0.02, x + 0.02, CONCOURSE, 15.7, -0.9, 0.9, glass)
    span(m, -0.9, 0.9, CONCOURSE, 15.7, -0.97, -0.93, glass)
    for base in (CONCOURSE, PLATFORM):
        span(m, -0.9, 0.9, base + 2.15, base + 2.5, 0.92, 0.98, dark)
        for s in (-1, 1):
            span(m, s * 0.45 - 0.43, s * 0.45 + 0.43, base, base + 2.15, 0.93, 0.97, "b9c4c9")
    span(m, -1.05, 1.05, 15.7, 15.95, -1.05, 1.05, dark)


def access(m):
    """Street tower. Origin: stair centre on the pavement; -X points back to the concourse."""
    stairs(m, 0, 0.95, 14.5, 0.085, 1.5, CONCOURSE, 46)
    span(m, -1.05, 1.15, 7.85, CONCOURSE, -1.5, 1.5, pale)
    rail(m, (1.05, CONCOURSE, -1.5), (1.05, CONCOURSE, 1.5))
    for x in (-0.98, 0.98):
        for z in (-3.55, -1.6):
            span(m, x - 0.07, x + 0.07, 0.08, 12.0, z - 0.07, z + 0.07, white)
        span(m, x - 0.02, x + 0.02, 0.1, 11.9, -3.5, -1.65, "8fb0ea")
    span(m, -0.95, 0.95, 0.1, 11.9, -3.57, -3.53, "8fb0ea")
    for k in range(5):
        y = 2.4 + k * 2.36
        for z in (-3.55, -1.6):
            span(m, -1.0, 1.0, y - 0.04, y + 0.04, z - 0.05, z + 0.05, white)
        for x in (-0.98, 0.98):
            span(m, x - 0.05, x + 0.05, y - 0.04, y + 0.04, -3.55, -1.6, white)
    for base in (0.1, CONCOURSE):
        for s in (-1, 1):
            span(m, s * 0.45 - 0.43, s * 0.45 + 0.43, base, base + 2.15, -1.62, -1.57, "aebac0")
    span(m, -1.1, 1.1, 11.9, 12.15, -3.7, -1.45, yellow)
    # Yellow portal around the top landing.
    for x in (-1.0, 1.12):
        span(m, x - 0.1, x + 0.1, 7.5, 11.2, 1.4, 1.7, yellow)
    span(m, -1.1, 1.22, 11.0, 11.35, -1.5, 1.7, yellow)
    span(m, -0.16, 0.16, 0.08, 7.85, -0.3, 0.3, grey)
    for z, y in ((6.2, 4.9),):
        span(m, -0.14, 0.14, 0.08, y, z - 0.2, z + 0.2, grey)


def bridge(m):
    """One metre of footbridge along X, stretched by the game to each road's width."""
    span(m, 0, 1, 7.85, CONCOURSE, -1.5, 1.5, pale)
    for s in (-1, 1):
        span(m, 0, 1, 7.35, 8.5, s * 1.56 - 0.07, s * 1.56 + 0.07, yellow)
        span(m, 0, 1, 10.75, 11.35, s * 1.56 - 0.07, s * 1.56 + 0.07, yellow)
        span(m, 0, 1, 9.16, 9.22, s * 1.5 - 0.03, s * 1.5 + 0.03, white)
        for k in range(2 if m.low else 6):
            y = 9.75 + k * (0.5 if m.low else 0.17)
            span(m, 0, 1, y, y + 0.06, s * 1.5 - 0.03, s * 1.5 + 0.03, white)
        for k in range(4):
            span(m, k / 4, k / 4 + 0.008, 8.3, 10.8, s * 1.5 - 0.05, s * 1.5 + 0.05, white)
    span(m, 0, 1, 11.3, 11.42, -1.64, 1.64, "a5acb0")


def cabin(m):
    """Interior of one car, rail top at y 0. Windows are real openings."""
    # The hull tapers to 1.229 m above the windows; the 5 cm walls must stay inside it.
    half, top, end = 1.17, 3.14, 7.2
    span(m, -1.24, 1.24, 0.96, FLOOR, -end, end, "8b9296")
    span(m, -half, half, top, top + 0.05, -end, end, white)
    for s in (-1, 1):
        x0, x1 = sorted((s * half, s * (half + 0.05)))
        for a, b in ((-end, -5.95), (-4.1, 4.1), (5.95, end)):
            span(m, x0, x1, FLOOR, 1.88, a, b, "e4e7e8")
            span(m, x0, x1, 2.88, top, a, b, "e4e7e8")
        for k in range(6):
            z = -4.1 + k * 1.64
            span(m, x0, x1, 1.88, 2.88, z - 0.07, z + 0.07, dark)
        for a, b in ((-end, -5.95), (5.95, end)):
            span(m, x0, x1, 1.88, 2.88, a, b, "e4e7e8")
        for d in (-5.02, 5.02):
            span(m, x0, x1, 2.88, top, d - 0.95, d + 0.95, navy)
            for e in (-1, 1):
                m.pipe([(s * 1.12, FLOOR, d + e * 1.02), (s * 1.12, top, d + e * 1.02)], 0.022, tactile, 8)
            # Line diagram above each door.
            ix = s * (half - 0.012)
            span(m, min(ix, ix - s * 0.012), max(ix, ix - s * 0.012), 2.99, 3.01, d - 0.8, d + 0.8, red)
            for k in range(12):
                z = d - 0.77 + k * 0.14
                m.block(ix - s * 0.015, 3.0, z, 0.014, 0.05, 0.05, white)
        # Longitudinal seats.
        for a, b in ((-3.95, 3.95), (6.15, end - 0.05), (-end + 0.05, -6.15)):
            n = max(1, round((b - a) / 0.49))
            for i in range(n):
                z = a + (b - a) * (i + 0.5) / n
                w = (b - a) / n - 0.03
                m.block(s * 0.98, FLOOR + 0.43, z, 0.46, 0.09, w, red, 0.03)
                m.block(s * 1.14, FLOOR + 0.69, z, 0.07, 0.42, w, red, 0.025)
            span(m, min(s * 0.85, s * 1.2), max(s * 0.85, s * 1.2), FLOOR, FLOOR + 0.36, a, b, grey)
        for z in (-3.98, 3.98):
            span(m, min(s * 0.76, s * 1.24), max(s * 0.76, s * 1.24), FLOOR + 0.35, 2.3, z - 0.015, z + 0.015, glass)
        m.pipe([(s * 0.62, 2.86, -end + 0.3), (s * 0.62, 2.86, end - 0.3)], 0.02, pale, 8)
        for k in range(21):
            z = -6.0 + k * 0.6
            m.pipe([(s * 0.62, 2.85, z), (s * 0.62, 2.62, z)], 0.012, dark, 4)
            m.pipe([(s * 0.62 + 0.085 * cos(t * pi / 4), 2.54 + 0.085 * sin(t * pi / 4), z) for t in range(9)], 0.013, white, 5)
        span(m, s * 0.55 - 0.1, s * 0.55 + 0.1, top - 0.02, top - 0.005, -6.9, 6.9, "fffdf2")
        span(m, s * 0.3 - 0.012, s * 0.3 + 0.012, FLOOR, FLOOR + 0.004, -7, 7, tactile)
    for z in (-2, 0, 2):
        m.pipe([(0, FLOOR, z), (0, top, z)], 0.022, pale, 10)
    for s in (-1, 1):
        z0, z1 = sorted((s * end, s * (end + 0.05)))
        span(m, -half, -0.45, FLOOR, top, z0, z1, "e4e7e8")
        span(m, 0.45, half, FLOOR, top, z0, z1, "e4e7e8")
        span(m, -0.45, 0.45, 2.95, top, z0, z1, navy)
        span(m, -0.45, 0.45, FLOOR, 1.9, z0, z1, "b9c2c6")
        span(m, -0.45, 0.45, 1.9, 2.95, z0, z1, dark)


def train(source, out):
    """Keep the supplied body shape. Split the sliding doors and swap the Palembang stripe colours."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    meshes = {o.name.split("_")[0]: o for o in bpy.context.scene.objects if o.type == "MESH"}
    image = next(i for i in bpy.data.images if i.size[0] == 1024 and
                 np.ptp(np.array(i.pixels[:]).reshape(-1, 4)[:, :3].mean(0)) < 0.2)
    px = np.array(image.pixels[:], dtype=np.float32).reshape(-1, 4)
    r, g, b = px[:, 0], px[:, 1], px[:, 2]
    blue = (b > r * 1.35) & (b > 0.2)
    orange = (r > b * 1.5) & (np.abs(r - 0.48) < 0.09) & (g > 0.25)
    plain = (np.abs(r - b) < 0.02) & (r > 0.5)
    rows = np.arange(len(px)) // 1024
    body = rows > 1024 * 0.48  # the yellow underfloor boxes sit in the lower half
    px[blue, :3] = (0.69, 0.07, 0.11)
    px[orange & body, :3] = (0.13, 0.14, 0.16)
    px[plain, :3] = np.minimum(1, px[plain, :3] * 1.5)
    livery = bpy.data.images.new("LRT livery", 1024, 1024)
    livery.pixels[:] = px.ravel()
    livery.pack()
    mat = bpy.data.materials.new("LRT")
    mat.use_nodes = True
    mat.use_backface_culling = False
    nodes = mat.node_tree.nodes
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 0.42
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = livery
    mat.node_tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    made = []
    for name, key, centre in (("Mid", "Cube.002", 18.5), ("Head", "Cube.006", 37.0)):
        src = meshes[key]
        data = src.data.copy()
        # Source axes: metres = cm / 100, length along Blender Y. Game forward is +Z = Blender -Y.
        data.transform(Matrix.Translation((0, 0, 0)) @ Matrix.Rotation(pi, 4, "Z")
                       @ Matrix.Translation((0, -centre, 0)) @ Matrix.Scale(0.01, 4) @ src.matrix_world)
        data.materials.clear()
        data.materials.append(mat)
        bm = bmesh.new()
        bm.from_mesh(data)
        groups = {}
        for near in (-5.02, 5.02):
            # Faces of the door only: the hull around it stays in place.
            door = [f for f in bm.faces if abs(f.calc_center_median().x) > 1.15 and all(
                abs(-v.co.y - near) < 0.93 and 1.0 < v.co.z < 2.95 for v in f.verts)]
            # The source door is one panel; cut it down the middle into two straight leaves.
            geom = {*door, *(e for f in door for e in f.edges), *(v for f in door for v in f.verts)}
            cut = bmesh.ops.bisect_plane(bm, geom=list(geom), plane_co=(0, -near, 0), plane_no=(0, 1, 0))
            for f in (g for g in cut["geom"] if isinstance(g, bmesh.types.BMFace)):
                c = f.calc_center_median()
                groups.setdefault((c.x > 0, -c.y > near), []).append(f)
        bm.faces.index_update()
        print(name, {k: len(v) for k, v in groups.items()})
        for (right, fore), faces in groups.items():
            part = bm.copy()
            keep = {f.index for f in faces}
            bmesh.ops.delete(part, geom=[f for f in part.faces if f.index not in keep], context="FACES")
            md = bpy.data.meshes.new("door")
            part.to_mesh(md)
            part.free()
            md.materials.append(mat)
            o = bpy.data.objects.new(f"{name}_door_{'R' if right else 'L'}{'F' if fore else 'B'}", md)
            bpy.context.scene.collection.objects.link(o)
            made.append(o)
        bmesh.ops.delete(bm, geom=[f for g_ in groups.values() for f in g_], context="FACES")
        bm.to_mesh(data)
        bm.free()
        o = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(o)
        made.append(o)
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        o.select_set(o in made)
    bpy.ops.export_scene.gltf(filepath=str(out / "lrt-train.glb"), use_selection=True, export_image_format="AUTO")


source, out = Path(sys.argv[-2]).expanduser(), Path(sys.argv[-1])
out.mkdir(parents=True, exist_ok=True)
train(source, out)
bpy.ops.wm.read_factory_settings(use_empty=True)
for asset, build, lite in (("lrt-station", station, True), ("lrt-access", access, True),
                           ("lrt-bridge", bridge, False), ("lrt-cabin", cabin, False)):
    for low in (True, False) if lite else (False,):
        mesh = Mesh(low)
        build(mesh)
        mesh.export(asset + ("-lite" if low else ""), out)
