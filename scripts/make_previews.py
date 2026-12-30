"""Small versions of the pictures: the four spheres, and blurred previews that ship inside the code.

    pip install numpy pillow
    python3 scripts/make_previews.py
"""
import base64, io, pathlib
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
W = ROOT / "public" / "worlds"
P = ROOT / "scripts" / "pictures"  # used only here, not shipped with the app
S = 460

def orb(name, src, base, left=None):
    im = Image.open((P if (P / f"{src}.webp").exists() else W) / f"{src}.webp").convert("RGBA")
    side = min(im.size); x = (im.width - side) // 2 if left is None else round((im.width - side) * left)
    im = im.crop((x, 0, x + side, side)).resize((S, S), Image.LANCZOS)
    out = Image.new("RGBA", (S, S), base); out.alpha_composite(im)
    out.convert("RGB").save(W / f"orb-{name}.webp", quality=66, method=6)
    print(name, (W / f"orb-{name}.webp").stat().st_size // 1024, "KB")

orb("body", "man", "#8a5a34")
orb("spirit", "nebula", "#7a1450", 0.12)  # its bright heart sits left of the middle
orb("mind", "geometry", "#15163f")
orb("sleep", "moon", "#b9b9c6")

def blur(name, size=24):
    im = Image.open(W / f"{name}.webp").convert("RGB")
    im = im.resize((size, round(size * im.height / im.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
    b = io.BytesIO(); im.save(b, "WEBP", quality=42, method=6)
    return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()

names = ("sunrise", "tree")
body = "".join(f"  {n}: '{blur(n)}',\n" for n in names)
(ROOT / "src" / "data" / "previews.js").write_text(
    "/** Tiny blurred pictures shown while the real ones load. Made by scripts/make_previews.py. */\n"
    "export default {\n" + body + "}\n")
print("previews", len(body), "bytes")
