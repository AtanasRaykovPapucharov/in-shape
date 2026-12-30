"""A close-up left hand: the hand of the body made four times finer, with its own picture and relief (creases, pores, knuckles)."""
import sys, pickle, numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
from people import *
from pack import write
OUT = sys.argv[1]; S = 1024
parts, bn, tw, _ = pickle.load(open('raw/him.pkl', 'rb')) if len(sys.argv) > 2 else pickle.load(open('raw/her.pkl', 'rb'))
who = 'her'
P = shape(**LOOKS[who]); b = body(P); b['weld'] = b['mh']; b['nor'] = normals(b['pos'], b['idx'], b['mh'])
W = np.zeros((len(b['pos']), len(M['bones']))); np.add.at(W, (np.arange(len(W))[:, None], b['j']), b['w']); W /= W.sum(1, keepdims=True)
W = weld_mean(W, b['mh']); W, twist = twist_split(P, b, W); b['W'] = W
bb = bones(P); b['cor'] = centres(b, W, np.array([x['head'] for x in bb] + [next(y['head'] for y in bb if y['name'][10:] == t['like']) for t in twist]))
B = {x['name'][10:]: x for x in bones(P)}; H = {k: v['head'] for k, v in B.items()}
ids = [i for n, i in BI.items() if n.startswith('LeftHand')]
f = H['LeftHand'] - H['LeftForeArm']; t = ((b['pos'] - H['LeftForeArm']) @ f) / (f @ f)
fore = W[:, BI['LeftForeArm']] + W[:, len(M['bones']) + [x['name'] for x in twist].index('LeftForeArmT')]
keep = (W[:, ids].sum(1) > .3) | ((fore > .5) & (t > .38) & (b['pos'][:, 0] > 0))
idx = b['idx'][keep[b['idx']].all(1)]; use, inv = np.unique(idx, return_inverse=True)
h = {k: b[k][use] for k in ('pos', 'uv', 'W', 'nor', 'weld', 'cor')}; h['idx'] = inv.reshape(-1, 3)
def phong(h, a=.72):
    n0 = len(h['pos']); idx = h['idx']; e = np.sort(np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]), 1); u = np.unique(e, axis=0)
    p, n = h['pos'][u], h['nor'][u]; m = p.mean(1); q = m[:, None] - ((m[:, None] - p) * n).sum(2, keepdims=True) * n
    r = finer(h); r['pos'][n0:] = m * (1 - a) + q.mean(1) * a; r['nor'] = normals(r['pos'], r['idx'], r['weld']); return r
print('hand', len(h['pos']), h['uv'].min(0), h['uv'].max(0))
h = phong(h); print('fine', len(h['pos']), len(h['idx']))
# the hand gets most of the picture, the piece of forearm a strip on top
ouv = h['uv']; part = ouv[:, 1] > .8; uv = np.zeros_like(ouv)
for sel, y0, y1 in ((part, .27, .995), (~part, .005, .25)):
    lo, hi = ouv[sel].min(0), ouv[sel].max(0); uv[sel] = [.006, y0] + (ouv[sel] - lo) / (hi - lo) * [.988, y1 - y0]
# where on the hand is each texel: position and normal
pmap = np.zeros((S, S, 3)); nmap = np.zeros((S, S, 3)); hit = np.zeros((S, S), bool); omap = np.zeros((S, S, 2))
for tri in h['idx']:
    a = uv[tri] * S; x0, y0 = np.floor(a.min(0)).astype(int); x1, y1 = np.ceil(a.max(0)).astype(int) + 1
    X, Y = np.meshgrid(np.arange(max(x0, 0), min(x1, S)), np.arange(max(y0, 0), min(y1, S)))
    d = (a[1, 1] - a[2, 1]) * (a[0, 0] - a[2, 0]) + (a[2, 0] - a[1, 0]) * (a[0, 1] - a[2, 1])
    if abs(d) < 1e-9: continue
    w0 = ((a[1, 1] - a[2, 1]) * (X + .5 - a[2, 0]) + (a[2, 0] - a[1, 0]) * (Y + .5 - a[2, 1])) / d
    w1 = ((a[2, 1] - a[0, 1]) * (X + .5 - a[2, 0]) + (a[0, 0] - a[2, 0]) * (Y + .5 - a[2, 1])) / d
    w2 = 1 - w0 - w1; ok = (w0 > -.02) & (w1 > -.02) & (w2 > -.02); w = np.stack([w0, w1, w2], -1)[ok]
    pmap[Y[ok], X[ok]] = w @ h['pos'][tri]; nmap[Y[ok], X[ok]] = w @ h['nor'][tri]; omap[Y[ok], X[ok]] = w @ ouv[tri]; hit[Y[ok], X[ok]] = True
near = distance_transform_edt(~hit, return_indices=True)[1]; pmap = pmap[near[0], near[1]]; nmap = nmap[near[0], near[1]]; omap = omap[near[0], near[1]]
nmap /= np.linalg.norm(nmap, axis=2, keepdims=True)
# frame of the hand: along the fingers, across (to the thumb), out of the palm
F = H['LeftHandMiddle1'] - H['LeftHand']; F /= np.linalg.norm(F); X_ = H['LeftHandIndex1'] - H['LeftHandPinky1']; X_ -= X_ @ F * F; X_ /= np.linalg.norm(X_); N = np.cross(F, X_)
if (H['LeftHandIndex3'] - H['LeftHandIndex1']) @ N < 0: N = -N   # relaxed fingers bend towards the palm
palmar = ss(-.15, .45, nmap @ N); rel = pmap - H['LeftHand']; U, V = rel @ X_, rel @ F
rng = np.random.default_rng(3); noise = lambda s: (lambda g: g / g.std())(gaussian_filter(rng.normal(size=(S, S)), s))
wob = noise(9) * .0004 + noise(26) * .0006
height = np.zeros((S, S)); red = np.zeros((S, S))
def line(d, w, depth, where=1):
    global height, red
    g = np.exp(-(d / w) ** 2) * where; height -= depth * g; red += depth * np.exp(-(d / (w * 2.6)) ** 2) * where
def fingerweight(n):  # texels belonging to one finger
    c = np.array([H[f'LeftHand{n}{i}'] for i in (1, 2, 3)] + [B[f'LeftHand{n}3']['tail']]); best = np.full((S, S), 9.)
    for p, q in zip(c[:-1], c[1:]):
        s = np.clip(((pmap - p) @ (q - p)) / ((q - p) @ (q - p)), 0, 1); best = np.minimum(best, np.linalg.norm(pmap - (p + s[..., None] * (q - p)), axis=2))
    return best
D = {n: fingerweight(n) for n in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')}; nearest = np.argmin(np.stack(list(D.values())), 0); reach = np.min(np.stack(list(D.values())), 0)
for fi, n in enumerate(D):
    own = (nearest == fi) & (reach < .016); c = [H[f'LeftHand{n}{i}'] for i in (1, 2, 3)] + [B[f'LeftHand{n}3']['tail']]
    soft = gaussian_filter(own.astype(float), 2)
    for j in (1, 2):
        ax = c[j + 1] - c[j - 1]; ax /= np.linalg.norm(ax); d = (pmap - c[j]) @ ax + wob
        line(d - .0012, .00055, 1., soft * palmar); line(d + .0014, .0005, .7, soft * palmar)
        for q in np.linspace(-.0052, .0052, 6): line(d - q + noise(5) * .00025, .00042, .42, soft * (1 - palmar) * (.5 + .5 * np.exp(-(q / .004) ** 2)))
    if n != 'Thumb':
        ax = c[1] - c[0]; L = np.linalg.norm(ax); ax /= L; d = (pmap - c[0]) @ ax - L * .55 + wob
        line(d, .0006, .8, soft * palmar)
def curve(pts, w, depth):
    q = np.array(pts); s = np.linspace(0, 1, 90); from scipy.interpolate import CubicSpline as CS
    c = CS(np.linspace(0, 1, len(q)), q)(s); d = np.full((S, S), 9.); at = np.zeros((S, S))
    for i, (u_, v_) in enumerate(c):
        e = np.hypot(U - u_ + wob, V - v_ + wob); at = np.where(e < d, s[i], at); d = np.minimum(d, e)
    line(d, w, depth, palmar * ss(0, .12, at) * ss(1, .8, at) * (reach < .05))
I1, P1 = (H['LeftHandIndex1'] - H['LeftHand']), (H['LeftHandPinky1'] - H['LeftHand']); iu, iv, pu, pv = I1 @ X_, I1 @ F, P1 @ X_, P1 @ F
curve([(iu + .006, iv * .84), (iu - .012, iv * .62), (.004, iv * .36), (.006, iv * .06)], .0008, 1.25)      # life
curve([(iu + .005, iv * .82), (.006, iv * .62), (pu * .55, pv * .52), (pu - .002, pv * .36)], .0007, 1.)      # head
curve([(pu - .006, pv * .8), (pu * .45, iv * .76), (iu * .2, iv * .86), (iu * .62, iv * 1.06)], .0007, 1.)     # heart
for v_ in (-.004, .0005): line(V - v_ + wob, .0005, .5, palmar * ss(.5, .8, nmap @ N) * (abs(U) < .03) * (abs(V) < .02))
for _ in range(46):
    a_, l_ = rng.uniform(0, 6.28), rng.uniform(.006, .018); cu, cv = rng.uniform(pu * .9, iu), rng.uniform(.006, iv * .92)
    du, dv = np.cos(a_), np.sin(a_); s_ = (U - cu) * du + (V - cv) * dv; line((U - cu) * dv - (V - cv) * du + wob, .0004, .3, palmar * np.exp(-(s_ / l_) ** 4) * (V < iv * 1.02))
# skin grain: fine ridges on the palm side, a net of lines on the back
g = noise(1.1) * .16 + noise(2.4) * .12; ridge = np.sin(V / .00052 * 6.283 + noise(12) * 2.2 + U / .0012 * 2) * .13
height += g + ridge * palmar
veins = np.zeros((S, S))
Image.fromarray(np.clip(128 + gaussian_filter(height, .6) * 58, 0, 255).astype(np.uint8)).save(f'{OUT}/hand-relief.webp', quality=78, method=6)
src = Image.open(ROOT + 'skins/young_caucasian_female2_2k.webp').convert('RGB'); w = src.width
im = np.asarray(src).astype(float) / 255; c = np.stack([map_coordinates(im[..., i], [omap[..., 1] * w, omap[..., 0] * w], order=1) for i in range(3)], -1); flatc = np.stack([gaussian_filter(c[..., i], 40) for i in range(3)], -1); c = np.array([.86, .66, .55]) * .6 + c * .4 + (c - flatc) * .25
tips = np.zeros((S, S))
for n in D: tips = np.maximum(tips, np.exp(-(np.linalg.norm(pmap - B[f'LeftHand{n}3']['tail'], axis=2) / .013) ** 2))
r = np.clip(gaussian_filter(red, 1.2), 0, 2)[..., None]
c = c * (1 - r * np.array([.06, .15, .14])) * (1 - tips[..., None] * np.array([.0, .16, .13]) * palmar[..., None]) * (1 + (palmar[..., None] - .5) * np.array([.05, .02, .02]))
c *= 1 + (noise(7) * .012 + noise(30) * .02)[..., None] * np.array([.4, 1, 1])
Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/hand-skin.webp', quality=84, method=6)
fade = ss(.60, .86, ((h['pos'] - H['LeftForeArm']) @ f) / (f @ f))
nb = [dict(name=x['name'][10:], parent=x['parent'], head=[round(float(v), 5) for v in x['head']], tail=[round(float(v), 5) for v in x['tail']]) for x in bones(P)]
write('hand', {'hand': dict(pos=h['pos'], nor=h['nor'], uv=uv, W=h['W'], cor=h['cor'], idx=h['idx'], d=fade * .06)}, dict(bones=nb, twist=twist))
