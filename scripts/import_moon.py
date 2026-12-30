"""Prepares the photo of the moon for its sphere (Unsplash, taken from github.com/pop-os/wallpapers, listed there as public domain).

    pip install numpy scipy pillow
    python3 scripts/import_moon.py path/to/pop-os-wallpapers/original

Tim McCartney: the moon, https://unsplash.com/photos/9T-ECH-1Tj0
"""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).resolve().parent / "pictures"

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
Image.fromarray((d * 255).astype(np.uint8)).save(OUT / "moon.webp", quality=74, method=6)
print((OUT / "moon.webp").stat().st_size // 1024, "KB")
