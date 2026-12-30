"""Prepares the photos of the selfpi project for this app.

    pip install numpy scipy pillow
    python3 scripts/import_selfpi.py path/to/selfpi/public/images
"""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = pathlib.Path(sys.argv[1])
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "public" / "worlds"
KEEP = HERE / "pictures"  # sources of the spheres, see make_previews.py

def save(im, name, q, out=OUT):
    im.convert("RGB").save(out / f"{name}.webp", quality=q, method=6)
    print(name, im.size, (out / f"{name}.webp").stat().st_size // 1024, "KB")

save(Image.open(SRC / "sunrise.jpg").resize((1800, 1200), Image.LANCZOS), "sunrise", 74)
save(Image.open(SRC / "space.jpg").resize((1600, 1000), Image.LANCZOS), "nebula", 72, KEEP)
tree = Image.open(SRC / "tree.1.png").convert("RGB"); save(tree.crop((60, 0, tree.width - 60, 880)).resize((1500, 734), Image.LANCZOS), "tree", 72)

# spheres: the Vitruvian man in warm light, the star map
man = np.asarray(Image.open(SRC / "sacred" / "body.png").convert("RGB").crop((6, 6, 350, 350)).resize((760, 760), Image.LANCZOS), np.float32)
ink = np.clip(nd.gaussian_filter(man.mean(-1), 9) - man.mean(-1) - 5, 0, 60); man -= (ink * 3.2)[..., None]  # firmer pen lines
man = np.clip((man - 28) * 1.55, 0, 255) / 255 * np.array([1.18, .86, .56]) * 255
save(Image.fromarray(np.clip(man, 0, 255).astype(np.uint8)), "man", 80, KEEP)
stars = Image.open(SRC / "sacred" / "44.jpg").convert("L"); K = 6
g = np.asarray(stars.resize((stars.width * K, stars.height * K), Image.LANCZOS), np.float32)
g = nd.gaussian_filter(g, 1.6); g -= nd.gaussian_filter(g, 60)

# thin bright lines become white ink on a clear sheet, so the page can turn and tint them
alpha = Image.fromarray((np.clip((g - 12) / 42, 0, 1) * 255).astype(np.uint8)).resize((1000, 1000), Image.LANCZOS)
sheet = Image.new("RGBA", alpha.size, (255, 255, 255, 0)); sheet.putalpha(alpha)
sheet.save(OUT / "geometry.webp", quality=60, alpha_quality=60, method=6)
print("geometry", (OUT / "geometry.webp").stat().st_size // 1024, "KB")
