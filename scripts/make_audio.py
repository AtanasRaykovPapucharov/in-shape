"""Generates every sound in the app from scratch (numpy only), so there is no third-party licence to track.

Each track is periodic over PERIOD seconds. We render PERIOD + 2 s, and the player
loops an inner window of exactly PERIOD seconds, so MP3 padding never clicks.

    python3 scripts/make_audio.py      # needs numpy, scipy and ffmpeg
"""
import subprocess, pathlib, tempfile
import numpy as np
from scipy.io import wavfile

SR = 32000
PERIOD = 64
N = SR * PERIOD
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "audio"
OUT.mkdir(parents=True, exist_ok=True)
t = np.arange(N) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def wrap_add(buf, start, sig):
    idx = (int(start * SR) + np.arange(len(sig))) % N
    np.add.at(buf, idx, sig)

def noise(rng, lo, hi, tilt=1.0):
    """Periodic band-passed noise, built in the frequency domain."""
    f = np.fft.rfftfreq(N, 1 / SR)
    mag = np.where((f > lo) & (f < hi), 1 / np.maximum(f, 20) ** (tilt / 2), 0)
    s = np.fft.irfft(mag * np.exp(2j * np.pi * rng.random(len(f))), N)
    return s / np.max(np.abs(s))

def lfo(cycles, phase=0.0, lo=0.0, hi=1.0):
    return lo + (hi - lo) * (0.5 - 0.5 * np.cos(2 * np.pi * (cycles * t / PERIOD + phase)))

def pad(buf, midi, start, dur, amp, rng, bright=4):
    n = int(dur * SR); x = np.arange(n) / SR
    env = np.sin(np.pi * np.clip(x / dur, 0, 1)) ** 1.3
    for ch in range(2):
        s = np.zeros(n)
        for det in (-0.06, 0.0, 0.07):
            f = hz(midi + det + rng.normal(0, 0.012))
            for h in range(1, bright + 1):
                s += np.sin(2 * np.pi * f * h * x + rng.random() * 6.28) / h ** 2.1
        wrap_add(buf[ch], start, s * env * amp / 3)

def pluck(buf, midi, start, amp, rng, decay=2.6, pan=None):
    n = int(decay * 2.4 * SR); x = np.arange(n) / SR
    f = hz(midi); pan = rng.uniform(0.25, 0.75) if pan is None else pan
    s = (np.sin(2 * np.pi * f * x) * np.exp(-x / decay * 1.9)
         + 0.32 * np.sin(2 * np.pi * f * 2.0 * x) * np.exp(-x / decay * 3.6)
         + 0.10 * np.sin(2 * np.pi * f * 3.01 * x) * np.exp(-x / decay * 6))
    s *= np.minimum(x / 0.012, 1) * amp
    wrap_add(buf[0], start, s * np.sqrt(1 - pan)); wrap_add(buf[1], start, s * np.sqrt(pan))

def bowl(f, dur, amp=1.0):
    x = np.arange(int(dur * SR)) / SR; s = np.zeros_like(x)
    for r, a, d in ((1, 1, 1), (1.004, .6, 1), (2.71, .45, .55), (2.722, .3, .5), (5.1, .16, .28), (8.2, .06, .15)):
        s += a * np.sin(2 * np.pi * f * r * x) * np.exp(-x / (dur * 0.28 * d))
    return s * amp * np.minimum(x / 0.006, 1)

def reverb(buf, rng, secs=3.2, wet=0.35):
    n = int(secs * SR); x = np.arange(n) / SR; out = np.empty_like(buf)
    for ch in range(2):
        ir = rng.normal(size=n) * np.exp(-x / (secs / 5)); ir = np.convolve(ir, np.ones(6) / 6, "same")
        ir /= np.sqrt(np.sum(ir ** 2))
        out[ch] = buf[ch] * (1 - wet) + wet * np.fft.irfft(np.fft.rfft(buf[ch]) * np.fft.rfft(ir, N), N)
    return out

def save(name, buf, peak=0.7, loop=True, kbps="80k"):
    buf = np.atleast_2d(buf); buf = buf / np.max(np.abs(buf)) * peak
    if loop: buf = np.concatenate([buf, buf[:, : 2 * SR]], axis=1)
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        wavfile.write(f.name, SR, (buf.T * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f.name, "-b:a", kbps, str(OUT / f"{name}.mp3")], check=True)
    print(name, round((OUT / f"{name}.mp3").stat().st_size / 1024), "KB")

def chords(buf, prog, rng, amp=0.13, bright=4):
    step = PERIOD / len(prog)
    for i, ch in enumerate(prog):
        for m in ch: pad(buf, m, i * step - step * 0.35, step * 1.7, amp, rng, bright)

def melody(buf, scale, rng, every, amp, decay=2.6, chance=0.7):
    i, k = 0, len(scale) // 2
    while i * every < PERIOD:
        if rng.random() < chance:
            k = int(np.clip(k + rng.integers(-2, 3), 0, len(scale) - 1))
            pluck(buf, scale[k], i * every, amp * rng.uniform(0.6, 1), rng, decay)
        i += 1

def dawn():
    r = np.random.default_rng(7); b = np.zeros((2, N))
    chords(b, [(50, 57, 62, 66), (47, 54, 62, 66), (43, 55, 59, 66), (45, 52, 61, 64)] * 2, r)
    melody(b, [74, 76, 78, 81, 83, 86, 88], r, 1.0, 0.16, 2.8, 0.55)
    return reverb(b, r)

def rain():
    r = np.random.default_rng(11); b = np.zeros((2, N))
    chords(b, [(45, 52, 57, 60, 64), (41, 53, 57, 60, 65), (48, 52, 55, 60, 64), (43, 50, 55, 59, 62)], r, 0.09, 3)
    b = reverb(b, r)
    for ch in range(2):
        b[ch] += noise(r, 700, 9000, 1.1) * 0.55 * lfo(3, .2 * ch, .7, 1)
        for s in r.uniform(0, PERIOD, 420):
            n = int(0.03 * SR); x = np.arange(n) / SR; f = r.uniform(1400, 4200)
            wrap_add(b[ch], s, np.sin(2 * np.pi * f * x * (1 + 6 * x)) * np.exp(-x / 0.006) * r.uniform(.03, .16))
    return b

def forest():
    r = np.random.default_rng(23); b = np.zeros((2, N))
    chords(b, [(48, 55, 60, 64), (45, 52, 60, 67), (41, 53, 60, 65), (43, 55, 62, 67)], r, 0.10, 3)
    melody(b, [72, 74, 76, 79, 81, 84], r, 2.0, 0.13, 3.2, 0.6)
    for c in np.sort(r.uniform(0, PERIOD, 15)):   # birds: short falling whistles
        base, pan = r.uniform(2300, 3900), r.uniform(.1, .9)
        for k in range(r.integers(2, 6)):
            d = r.uniform(.06, .13); x = np.arange(int(d * SR)) / SR
            s = np.sin(2 * np.pi * (base * x + r.uniform(-2600, 2600) * x ** 2)) * np.sin(np.pi * x / d) ** 2 * 0.055
            wrap_add(b[0], c + k * .17, s * (1 - pan)); wrap_add(b[1], c + k * .17, s * pan)
    b = reverb(b, r, 2.6, 0.32)
    for ch in range(2): b[ch] += noise(r, 180, 2600, 1.8) * 0.30 * lfo(5, .3 * ch, .25, 1)
    return b

def lake():
    r = np.random.default_rng(31); b = np.zeros((2, N))
    chords(b, [(43, 50, 57, 62, 66), (40, 52, 59, 62, 67), (45, 52, 57, 61, 64), (38, 50, 57, 61, 66)], r, 0.11, 3)
    melody(b, [69, 71, 74, 76, 78, 81], r, 4.0, 0.12, 4.2, 0.8)
    b = reverb(b, r, 4, 0.45)
    for ch in range(2): b[ch] += noise(r, 90, 2200, 2.0) * 0.55 * lfo(8, .08 * ch, .12, 1) ** 1.6
    return b

def bowls():
    r = np.random.default_rng(43); b = np.zeros((2, N))
    for m in (36, 43, 48): pad(b, m, 0, PERIOD, 0.10, r, 3); pad(b, m, PERIOD / 2, PERIOD, 0.10, r, 3)
    for i, f in enumerate((174, 220, 261.6, 196, 174, 293.7, 220, 196)):
        s = bowl(f, 13, 0.30); p = .3 + .4 * (i % 2)
        wrap_add(b[0], i * 8, s * (1 - p)); wrap_add(b[1], i * 8, s * p)
    return reverb(b, r, 4.5, 0.42)

def summit():
    r = np.random.default_rng(59); b = np.zeros((2, N))
    chords(b, [(38, 50, 57, 62, 66), (43, 50, 59, 62, 67), (47, 54, 59, 62, 66), (45, 52, 57, 61, 64)] * 2, r, 0.12, 5)
    for bar in range(32):
        root = [62, 62, 67, 67, 66, 66, 64, 64][(bar // 2) % 8]
        for k, off in enumerate((0, 7, 12, 7)): pluck(b, root + off, bar * 2 + k * .5, 0.085, r, 1.6)
    melody(b, [74, 76, 78, 81, 83, 86], r, 2.0, 0.13, 3, 0.65)
    return reverb(b, r, 3, 0.33)

for name, fn in dict(dawn=dawn, rain=rain, forest=forest, lake=lake, bowls=bowls, summit=summit).items():
    save(name, fn())

# short cues
fade = lambda s: s * np.minimum(1, np.linspace(6, 0, len(s)))
save("bell", fade(bowl(392, 3.2)), .7, False, "64k")
save("finish", fade(sum(np.pad(bowl(f, 3.6, .6), (int(i * .16 * SR), int((3 - i) * .16 * SR))) for i, f in enumerate((293.7, 370, 440, 587.3)))), .75, False, "64k")
x = np.arange(int(.12 * SR)) / SR
save("tick", np.sin(2 * np.pi * 880 * x) * np.exp(-x / .03) * np.minimum(x / .004, 1), .4, False, "64k")
