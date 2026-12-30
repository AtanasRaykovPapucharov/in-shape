"""Paints the moon and the night sky procedurally. The other worlds are photos, see import_selfpi.py.

    python3 scripts/make_worlds.py      # needs numpy, scipy and Pillow
"""
import pathlib
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "worlds"
OUT.mkdir(parents=True, exist_ok=True)
W, H = 1500, 1500
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
hexc = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
clamp = lambda a: np.clip(a, 0, 1)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(clamp((x - a) / (b - a)))

def fbm(rng, size, base=4, octaves=7, gain=0.55):
    out = np.zeros((size, size), np.float32); amp = 1; total = 0
    for o in range(octaves):
        n = min(size, base * 2 ** o)
        g = rng.random((n, n)).astype(np.float32); g = np.pad(g, 2, mode="wrap")
        z = zoom(g, size / n, order=3)
        off = int(round(2 * size / n)); out += amp * z[off:off + size, off:off + size]
        total += amp; amp *= gain
    out /= total
    return (out - out.min()) / (out.max() - out.min())

def ramp(v, stops):
    xs = [s for s, _ in stops]; cs = np.array([hexc(c) for _, c in stops])
    return np.stack([np.interp(v, xs, cs[:, i]) for i in range(3)], -1).astype(np.float32)

def mix(a, b, k): return a + (b - a) * (k[..., None] if np.ndim(k) == 2 else k)

def stars(img, rng, n, bright=1.0, tint=((1, 1, 1),)):
    layer = np.zeros_like(img)
    ys, xs = rng.integers(2, H - 2, n), rng.integers(2, W - 2, n)
    mag = rng.random(n) ** 7
    for y, x, m in zip(ys, xs, mag):
        c = np.array(tint[rng.integers(len(tint))]); layer[y, x] += c * (0.35 + m * 2.2)
        if m > 0.35: layer[y - 1:y + 2, x - 1:x + 2] += c * m * 0.9
    glow = np.stack([gaussian_filter(layer[..., i], 3.2) for i in range(3)], -1)
    return img + (layer + glow * 7) * bright

def save(name, img, q=76):
    img = clamp(img); img += (np.random.default_rng(1).random(img.shape) - .5) / 200
    Image.fromarray((clamp(img) * 255).astype(np.uint8)).save(OUT / f"{name}.webp", quality=q, method=6)
    print(name, round((OUT / f"{name}.webp").stat().st_size / 1024), "KB")

def moon_disc(size, seed=9):
    r = np.random.default_rng(seed); n, m = fbm(r, size, 4, 8, .6), fbm(r, size, 10, 7, .62)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    h = n * .6 + m * .25; tone = clamp(.62 + (n - .5) * .9 + (m - .5) * .25)
    for _ in range(170):
        cx, cy, rad = r.random(), r.random(), .006 + .055 * r.random() ** 4
        dx = np.abs(x - cx); dy = np.abs(y - cy); d = np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy)) / rad
        h += (np.exp(-((d - 1) * 4.5) ** 2) * .16 - smooth(1.05, .35, d) * .34) * (rad / .03) ** .5
        tone += smooth(1.9, .9, d) * .05
    gy, gx = np.gradient(gaussian_filter(h, .8))
    return ramp(clamp(tone), [(0, "#6E7088"), (.45, "#A9A9B8"), (.75, "#DEDCDD"), (1, "#FFF9EA")]) * (1 + np.clip((gx + gy) * 9, -.5, .5))[..., None]

def moon(): save("moon", moon_disc(W)[:1000, :1000], 72)

def night():
    r = np.random.default_rng(61); img = ramp(clamp(Y / H * 1.5), [(0, "#070B26"), (.45, "#18235A"), (.8, "#3C4C8E"), (1, "#7C86BE")])
    img = stars(img, r, 1500, .8 , ((1, 1, 1), (.8, .88, 1)))
    cx, cy, R = .5 * W, .24 * H, .115 * W; d = np.hypot(X - cx, Y - cy)
    img = img + (np.exp(-d / (W * .10)) * .55 + np.exp(-d / (W * .35)) * .22)[..., None] * hexc("#C9D2FF")
    disc = moon_disc(int(R * 2)); full = np.zeros_like(img); y0, x0 = int(cy - R), int(cx - R); full[y0:y0 + disc.shape[0], x0:x0 + disc.shape[1]] = disc
    img = mix(img, full * 1.05, smooth(R, R - 2.5, d))
    n = [fbm(np.random.default_rng(70 + i), W, 3, 8, .56) for i in range(7)]
    for i in range(7):
        t = i / 6; line = gaussian_filter(n[i][int(W * .3)], 3) * .7 + .5 * (1 - np.abs(gaussian_filter(n[i][int(W * .7)], 2) * 2 - 1))
        edge = (.50 + .50 * t ** 1.1 - line * (.07 + .10 * t)) * H
        k = Y - edge[None, :]; shade = np.exp(-k / (H * (.03 + .05 * t))) * .8 + (np.roll(n[i], i * 200, 1) - .45) * .8
        glow = np.exp(-np.abs(X - cx) / (W * .30))
        c = mix(np.broadcast_to(hexc("#2A3370") * (1 - .45 * t), img.shape), hexc("#CDD5FA"), clamp(shade * (.35 + .6 * glow)))
        img = mix(img, c, smooth(0, 14 + 20 * t, k))
    save("night", img, 80)

if __name__ == "__main__":
    moon(); night()
