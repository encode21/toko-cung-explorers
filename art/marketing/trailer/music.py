"""Original chiptune score for the trailer, plus game SFX whose licence is on file (CC0 or Mixkit).
python3 music.py out.wav   Beat = 14 frames at 30 fps, so every cut lands on the grid."""
import sys, wave
import numpy as np
import subprocess, os

SR = 44100
BEAT = 14 / 30
BAR = 4 * BEAT
BARS = 40
N = int(SR * BARS * BAR)
rng = np.random.default_rng(7)
mix = np.zeros((N, 2))
duck = np.ones(N)

def put(sig, t, vol=1.0, pan=0.0, ducked=False):
    i = int(t * SR)
    if i >= N: return
    sig = sig[: N - i] * vol
    if ducked: sig = sig * duck[i : i + len(sig)]
    mix[i : i + len(sig), 0] += sig * min(1, 1 - pan)
    mix[i : i + len(sig), 1] += sig * min(1, 1 + pan)

ts = lambda d: np.arange(int(d * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def pulse(m, d, duty=0.5, decay=6.0, vib=0.0):
    t = ts(d); ph = hz(m) * t + vib * np.sin(2 * np.pi * 6 * t) / 6
    # Band-limited pulse: summing harmonics avoids harsh aliasing.
    f, s = hz(m), np.zeros_like(t)
    for k in range(1, min(24, int(9000 / f)) + 1):
        s += np.sin(np.pi * k * duty) / k * np.cos(2 * np.pi * k * ph)
    return s * np.exp(-decay * t) * np.minimum(1, t * 400) * np.minimum(1, (d - t) * 200)
def lowpass(x, a):  # moving average, cheap and good enough for noise colour
    k = np.ones(a) / a
    return np.convolve(x, k, "same")
def kick():
    t = ts(0.32); return np.sin(2 * np.pi * (46 * t + 11 * (1 - np.exp(-t * 32)))) * np.exp(-t * 11) + 0.25 * np.exp(-t * 300)
def snare():
    t = ts(0.22); n = rng.normal(size=len(t)); return 0.55 * n * np.exp(-t * 20) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28)
def hat(d=0.05):
    t = ts(d); n = rng.normal(size=len(t)); return (n - lowpass(n, 6)) * np.exp(-t * 4 / d)
def sweep(d, up=True):
    t = ts(d); n = rng.normal(size=len(t)); k = t / d if up else 1 - t / d
    return (n - lowpass(n, 5)) * k**2 * 0.5 + np.sin(2 * np.pi * np.cumsum(200 + 1400 * k**2) / SR) * k**2 * 0.18
def crash():
    t = ts(1.6); n = rng.normal(size=len(t)); return (n - lowpass(n, 4)) * np.exp(-t * 3.2)
def boom():
    t = ts(1.2); return np.sin(2 * np.pi * (34 * t + 7 * (1 - np.exp(-t * 9)))) * np.exp(-t * 3.2)
def notes(ms, step, **k):
    out = np.zeros(int((len(ms) * step + 0.35) * SR))
    for i, m in enumerate(ms):
        s = pulse(m, 0.3, 0.25, 9); a = int(i * step * SR); out[a : a + len(s)] += s
    return out
coin = lambda: notes([83, 88], 0.07)
levelup = lambda: notes([72, 76, 79, 84, 88], 0.055)
select = lambda: notes([76, 83], 0.04)

CHORDS = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]  # Am F C G
LEAD = [  # two-bar hook in eighths, None = rest
    [76, None, 76, 79, 81, None, 79, 76], [77, None, 77, 81, 84, None, 81, 77],
    [79, None, 76, 79, 84, None, 83, 79], [79, None, 83, 86, 88, 86, 83, 79]]
full = lambda b: 4 <= b < 12 or 14 <= b < 25 or 28 <= b < 39
# Chords restart at each drop.
phrase = lambda b: (b - (1 if b < 14 else 14 if b < 28 else 28)) % 4
for b in range(BARS):
    for q in range(4):
        t = b * BAR + q * BEAT
        on = full(b) or (b in (2, 3) and q in (0, 2)) or (b == 25 and q == 0)
        if on:
            put(kick(), t, 0.95)
            i = int(t * SR); d = ts(0.2)
            duck[i : i + len(d)] = np.minimum(duck[i : i + len(d)], 0.35 + 0.65 * d / 0.2)[: max(0, N - i)]
for b in range(1, BARS - 1):
    t0 = b * BAR; c = CHORDS[phrase(b)]; drop = 14 <= b < 25 or 28 <= b < 39
    for q in range(16):  # arp
        t = t0 + q * BEAT / 4; m = c[q % 3] + 12 * (1 + (q // 3) % 2)
        put(pulse(m, 0.16, 0.25, 12), t, 0.16 if b < 4 or b in (12, 13, 25, 26, 27) else 0.12, 0.45 * (-1) ** q, True)
    for m in c: put(pulse(m, BAR, 0.5, 0.5), t0, 0.075, 0.2, True)
    if full(b):
        for e in range(8):
            put(pulse(c[0] - 24 + (12 if e % 2 else 0), BEAT / 2, 0.5, 5), t0 + e * BEAT / 2, 0.42, 0, True)
            put(hat(0.09 if e % 2 else 0.04), t0 + e * BEAT / 2, 0.2 if e % 2 else 0.11, 0.2)
        for q in (1, 3): put(snare(), t0 + q * BEAT, 0.55)
    else: put(pulse(c[0] - 24, BAR, 0.5, 1.0), t0, 0.32)
    if full(b) or b in (2, 3):
        for e, m in enumerate(LEAD[phrase(b)]):
            if m: put(pulse(m, 0.26, 0.125 if not drop else 0.3, 5, 0.02), t0 + e * BEAT / 2, 0.3 if drop else 0.2, -0.1, True)
for q in range(16):  # snare roll into the drop
    put(snare(), 13 * BAR + q * BEAT / 4, 0.12 + 0.03 * q)
put(sweep(2 * BAR - 0.05), 12 * BAR, 0.5)
put(sweep(BAR), 3 * BAR, 0.3); put(sweep(BAR), 27 * BAR, 0.4); put(sweep(BAR * 0.95), 0.05, 0.25)
for b in (1, 4, 14, 17, 21, 25, 28, 31, 34, 36): put(crash(), b * BAR, 0.32); put(boom(), b * BAR, 0.7)
# SFX on the picture cues listed in edit.html
put(coin(), 0.0, 0.5); put(coin(), 2 * BEAT, 0.4)
for b in (4, 6, 8, 9, 10, 17, 21, 25, 28, 31, 34): put(select(), b * BAR, 0.4)
for t in (6 * BAR + 14 / 30, 6 * BAR + 28 / 30): put(select(), t, 0.5)
put(coin(), 7 * BAR + 20 / 30, 0.7); put(coin(), 22 * BAR + 29 / 30, 0.6)
for t in (8 * BAR + 16 / 30, 10 * BAR + 18 / 30, 21 * BAR + 29 / 30, 25 * BAR + 84 / 30, 27 * BAR + 14 / 30): put(levelup(), t, 0.5)
for i in range(6): put(coin(), 14 * BAR + i * 2 * BEAT, 0.3)
put(levelup(), 36 * BAR, 0.6)
for m in (57, 64, 69, 72, 76, 81): put(pulse(m, BAR, 0.5, 2.2), 39 * BAR, 0.16)
put(kick(), 39 * BAR, 1); put(crash(), 39 * BAR, 0.3)

# The game's own vehicle sounds, under the matching shots.
audio = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../public/assets/audio")
def game(path, t, dur, vol):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{audio}/{path}", "-t", str(dur), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    s = np.frombuffer(raw, np.float32).astype(float)
    s = s / max(0.01, np.abs(s).max()); f = min(len(s) // 2, SR // 8)
    s[-f:] *= np.linspace(1, 0, f); put(s, t, vol)
game("transport/horn.mp3", 8 * BAR + BEAT, 0.6, 0.3)
game("transport/engine-rev.mp3", 14 * BAR, 2.5, 0.3)
game("transport/engine-rev-bike.mp3", 17 * BAR, 4 * BAR, 0.35)
game("ambience/crowd.mp3", 21 * BAR, 2 * BAR, 0.25)
game("ambience/surf.mp3", 12 * BAR, 2 * BAR, 0.3)
game("ambience/surf.mp3", 25 * BAR, 2 * BAR, 0.3)
game("transport/helicopter.mp3", 32 * BAR, BAR, 0.3)
game("ambience/crowd.mp3", 34 * BAR, 2 * BAR, 0.18)

out = np.tanh(mix * 1.05)
out *= 0.89 / np.abs(out).max()
f = SR // 3; out[-f:] *= np.linspace(1, 0, f)[:, None]
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
print("seconds", N / SR)
