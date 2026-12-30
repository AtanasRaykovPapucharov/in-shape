"""Prepares the night photos (Unsplash, taken from github.com/pop-os/wallpapers, listed there as public domain).

    pip install numpy scipy pillow
    python3 scripts/import_night.py path/to/pop-os-wallpapers/original

Jared Evans: dunes under the stars, https://unsplash.com/photos/Wwg1TzCuV9E
Tim McCartney: the moon, https://unsplash.com/photos/9T-ECH-1Tj0
"""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "worlds"

dune = Image.open(SRC / "jared-evans-119758.jpg").convert("RGB")
dune = dune.crop((500, 0, 500 + round(3530 * 1.5), 3530)).resize((1800, 1200), Image.LANCZOS)
a = np.asarray(dune, np.float32) / 255
# later in the night: darker, cooler, with the stars left bright
lum = a.mean(-1, keepdims=True)
stars = np.clip(a - np.stack([nd.gaussian_filter(a[..., i], 6) for i in range(3)], -1), 0, 1)
y = np.linspace(0, 1, a.shape[0])[:, None, None]
warm = np.clip((a[..., :1] - a[..., 2:]) * 3, 0, 1)
near = nd.maximum_filter(nd.gaussian_filter((warm[..., 0] > .25).astype(np.float32), 3), 25)  # no star may light the ridge
stars *= (near < .05)[..., None]
sand = lum ** 1.25 * np.array([.62, .50, .66])
sky = a ** 1.5 * np.array([.60, .62, .74]) + np.array([.02, .02, .06])
out = sky * (1 - warm) + sand * warm + stars * 1.9
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(OUT / "night.webp", quality=78, method=6)

moon = Image.open(SRC / "tim-mccartney-39907.jpg").convert("RGB").crop((2150, 1280, 3300, 2380))
m = np.asarray(moon, np.float32) / 255
mask = nd.binary_fill_holes(nd.binary_opening((m[..., 0] - m[..., 2]) > .02, iterations=4))
lab, n = nd.label(mask); mask = lab == 1 + np.argmax(nd.sum(mask, lab, range(1, n + 1)))
ys, xs = np.where(mask); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
r = max(x1 - x0, y1 - y0) / 2; cx, cy = (x0 + x1) / 2, y0 + (x1 - x0) / 2  # its lower edge sinks into the haze
box = tuple(int(v) for v in (cx - r, cy - r, cx + r, cy + r))
m = np.clip((m - .10) * 1.75, 0, 1); disc = Image.fromarray((m * 255).astype(np.uint8)).crop(box).resize((760, 760), Image.LANCZOS)
# a full disc in one warm light
d = np.asarray(disc, np.float32) / 255; k = d.shape[0]; yy, xx = np.mgrid[0:k, 0:k]; rad = np.hypot(xx - k / 2, yy - k / 2) / (k / 2)
lum = d @ np.array([.5, .4, .1]); d = np.clip(lum[..., None] * np.array([1.16, .93, .62]), 0, 1)  # one light, no blue haze
alpha = np.clip((.965 - rad) * 70, 0, 1)
Image.fromarray((np.dstack([d, alpha]) * 255).astype(np.uint8)).resize((520, 520), Image.LANCZOS).save(OUT / "moon-cut.webp", quality=82, method=6)
Image.fromarray((d * 255).astype(np.uint8)).save(OUT / "moon.webp", quality=74, method=6)
for f in ("night", "moon", "moon-cut"): print(f, (OUT / f"{f}.webp").stat().st_size // 1024, "KB")
