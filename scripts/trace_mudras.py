"""Turns the 24 small mudra drawings of the selfpi project into crisp SVG files.

    pip install numpy scipy pillow potracer
    python3 scripts/trace_mudras.py path/to/selfpi/public/images/mus
"""
import pathlib, sys
import numpy as np
import potrace
from PIL import Image
from scipy import ndimage as nd

IDS = """pataka mudrakhya kataka mushti kartarimukha shukatunda kapitthaka hamsapaksha shikhara hamsasya anjali
ardhachandra mukura bhramara suchimukha pallava tripataka mrigashirsha sarpashiras vardhamana arala urnanabha mukula
katakamukha""".split()
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "mudras"
SCALE = 8

def svg_path(mask, k):
    bm = potrace.Bitmap(~mask); plist = bm.trace(turdsize=60, alphamax=1.15, opttolerance=0.9); d = []
    p = lambda q: f"{q.x * k:.1f} {q.y * k:.1f}"
    for c in plist:
        d.append(f"M{p(c.start_point)}")
        for s in c.segments:
            d.append(f"L{p(s.c)}L{p(s.end_point)}" if s.is_corner else f"C{p(s.c1)} {p(s.c2)} {p(s.end_point)}")
        d.append("Z")
    return "".join(d)

def main(src):
    OUT.mkdir(parents=True, exist_ok=True)
    for i, name in enumerate(IDS, 1):
        im = Image.open(pathlib.Path(src) / f"{i}.png").convert("RGBA")
        g = np.asarray(Image.alpha_composite(Image.new("RGBA", im.size, "white"), im).convert("L"), np.float32)
        # the caption is the lowest block of ink, separated by empty rows
        ink = (g < 200).sum(1) > 0; rows = np.where(ink)[0]; end = rows[-1]
        while end > 0 and ink[end]: end -= 1
        g = g[:end - 1]
        big = np.asarray(Image.fromarray(g.astype(np.uint8)).resize((g.shape[1] * SCALE, g.shape[0] * SCALE), Image.LANCZOS), np.float32)
        big = nd.gaussian_filter(big, SCALE * 0.42); big = np.pad(big, 40, constant_values=255)
        line = big < 196
        lab, n = nd.label(line, np.ones((3, 3))); sizes = nd.sum(line, lab, range(1, n + 1)); line = np.isin(lab, 1 + np.where(sizes > 150)[0])
        ys, xs = np.where(line)
        # close the open wrist, then everything the outside cannot reach is the hand
        closed = nd.binary_dilation(line, iterations=9)
        low = ys > ys.max() - 95 if name != "ardhachandra" else ys < ys.min() + 330
        if name == "ardhachandra":
            sel = (xs < xs.min() + 420) & (ys < ys.min() + 330); a = (xs[sel][np.argmin(ys[sel])], ys[sel].min()); s2 = xs < xs.min() + 6; b = (xs.min(), int(ys[s2].mean()))
        else:
            wx, wy = xs[low], ys[low]; mid = (wx.min() + wx.max()) / 2; L, R = wx < mid, wx >= mid
            a = (wx[L][np.argmax(wy[L])], wy[L].max()); b = (wx[R][np.argmax(wy[R])], wy[R].max())
        if name in ("kataka", "vardhamana"):  # the forearm leaves to the right, higher than the lowest point
            sel = ys > ys.max() - 330; a = (xs[np.argmax(ys)], ys.max()); j = np.argmax(np.where(sel, xs, -1)); b = (xs[j], ys[j])
        for t in np.linspace(0, 1, 900):
            x, y = int(a[0] + (b[0] - a[0]) * t), int(a[1] + (b[1] - a[1]) * t); closed[max(0, y - 9):y + 9, max(0, x - 9):x + 9] = True
        hand = nd.binary_fill_holes(closed); hand = nd.binary_erosion(hand, iterations=9)
        lab, n = nd.label(hand); hand = lab == 1 + np.argmax(nd.sum(hand, lab, range(1, n + 1)))
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); k = 200 / max(x1 - x0, y1 - y0)
        cut = lambda m: m[y0 - 20:y1 + 20, x0 - 20:x1 + 20]
        w, h = (x1 - x0 + 40) * k, (y1 - y0 + 40) * k; S = 220
        body = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{(w - S) / 2:.1f} {(h - S) / 2:.1f} {S} {S}">'
                f'<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity=".04"/></linearGradient></defs>'
                f'<path fill="url(#g)" d="{svg_path(cut(hand), k)}"/><path fill="#fff" fill-rule="evenodd" d="{svg_path(cut(line), k)}"/></svg>')
        (OUT / f"{name}.svg").write_text(body)
        print(i, name, len(body), f"{hand.mean():.2f}")

main(sys.argv[1])
