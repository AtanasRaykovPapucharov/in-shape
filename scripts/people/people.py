"""Builds the two people of the app from CC0 MakeHuman data: skin, sportswear cut from the body itself, eyes, brows, lashes, hair."""
import re
import json, numpy as np, scipy.sparse as sp
from human import *
from smooth import soft_joints, centres, rounder, even
A = lambda *x: np.array(x, float)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def names(P): return {b['name'][10:]: i for i, b in enumerate(M['bones'])}
BI = names(None)
ARM = [i for n, i in BI.items() if any(k in n for k in ('ForeArm', 'Hand')) or n in ('LeftArm', 'RightArm')]

def normals(pos, idx, weld=None):
    f = np.cross(pos[idx[:, 1]] - pos[idx[:, 0]], pos[idx[:, 2]] - pos[idx[:, 0]])
    key = np.arange(len(pos)) if weld is None else weld
    n = np.zeros((key.max() + 1, 3))
    for k in range(3): np.add.at(n, key[idx[:, k]], f)
    n = n[key]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def weld_of(pos):
    _, inv = np.unique(np.round(pos, 5), axis=0, return_inverse=True); return inv.ravel()

def weld_mean(a, w):
    s = np.zeros((w.max() + 1, a.shape[1])); np.add.at(s, w, a); return (s / np.maximum(np.bincount(w, minlength=len(s)), 1)[:, None])[w]

def boneweight(b, ids):
    return (np.isin(b['j'], ids) * b['w']).sum(1)

def cut(mesh, d):
    """keeps the part of the mesh where d > 0, cutting triangles exactly along the border"""
    idx = mesh['idx']; pos = [mesh['pos'], mesh['uv'], mesh['W'], d[:, None], mesh['nor'], mesh['cor'], mesh['tone'], mesh['toneN']]
    s = d[idx] > 0; n = s.sum(1)
    out = [idx[n == 3]]; new = {}; extra = []; base = len(d)
    def edge(i, j):
        k = (min(i, j), max(i, j))
        if k not in new:
            t = d[k[0]] / (d[k[0]] - d[k[1]]); new[k] = base + len(extra); extra.append((k[0], k[1], t))
        return new[k]
    tri = []
    for f, sf, c in zip(idx[(n > 0) & (n < 3)], s[(n > 0) & (n < 3)], n[(n > 0) & (n < 3)]):
        r = np.argmax(sf) if c == 1 else np.argmin(sf); a, b, e = f[r], f[(r + 1) % 3], f[(r + 2) % 3]
        if c == 1: tri.append((a, edge(a, b), edge(a, e)))
        else: x, y = edge(a, b), edge(a, e); tri += [(x, b, e), (x, e, y)]
    out.append(np.array(tri, int).reshape(-1, 3)); idx = np.concatenate(out)
    e = np.array(extra); i, j, t = e[:, 0].astype(int), e[:, 1].astype(int), e[:, 2:]
    pos = [np.concatenate([p, p[i] * (1 - t) + p[j] * t]) for p in pos]
    use, inv = np.unique(idx, return_inverse=True)
    pos = [p[use] for p in pos]
    return dict(pos=pos[0], uv=pos[1], W=pos[2], d=np.maximum(pos[3][:, 0], 0), nor=pos[4], cor=pos[5], tone=pos[6], toneN=pos[7], idx=inv.reshape(-1, 3))

def blur(v, w, idx, it):
    """the same field without its fine detail"""
    e = np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]); e = w[e]; m = w.max() + 1
    G = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m)).tocsr(); G.data[:] = 1; deg = np.maximum(np.asarray(G.sum(1)).ravel(), 1)[:, None]
    a = np.zeros((m, 3)); a[w] = v
    for _ in range(it): a = a / 2 + G @ a / deg / 2
    return a[w]

def away(b, f):
    """how far every point lies from the line where `f` is zero, negative where `f` is"""
    from scipy.spatial import cKDTree
    e = np.concatenate([b['idx'][:, [0, 1]], b['idx'][:, [1, 2]], b['idx'][:, [2, 0]]]); e = e[(f[e[:, 0]] > 0) != (f[e[:, 1]] > 0)]
    t = (f[e[:, 0]] / (f[e[:, 0]] - f[e[:, 1]]))[:, None]; line = b['pos'][e[:, 0]] * (1 - t) + b['pos'][e[:, 1]] * t
    return cKDTree(line).query(b['pos'])[0] * np.sign(f)

def drape(b, d, off, loose, it, reach=.03, soft=26):
    """a cloth layer: the skin moved outwards and pulled tight over hollows"""
    near = d > -reach
    w = b['weld']; _, w = np.unique(w, return_inverse=True); w = w.ravel(); m = w.max() + 1
    e = b['idx']; e = np.concatenate([e[:, [0, 1]], e[:, [1, 2]], e[:, [2, 0]]]); e = w[e]
    G = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m)).tocsr(); G.data[:] = 1
    deg = np.asarray(G.sum(1)).ravel(); first = np.zeros(m, int); first[w[::-1]] = np.arange(len(w))[::-1]
    p0 = b['pos'][first]; n0 = b['nor'][first]; nn = near[first]; dd = d[first]
    lap = lambda v: (G @ v) / deg[:, None]
    # the skin below is not kept, so the cloth may rest on a smoother body, flat over the nipples
    s = p0.copy(); H_ = p0[:, 1].max()
    bust = np.zeros(len(s))
    for side in (-1, 1):
        c = (p0[:, 0] * side > .03) & (p0[:, 0] * side < .15) & (p0[:, 1] > .68 * H_) & (p0[:, 1] < .78 * H_) & (dd > 0)
        if not c.any(): continue
        tip = p0[np.where(c)[0][np.argmax(p0[c, 2])]]; r = np.linalg.norm(p0 - tip, axis=1); f = (r < .017)[:, None]
        # flat over the nipple, then rounded again
        for _ in range(60): s = np.where(f, lap(s), s)
        g = (r < .055)[:, None]
        for _ in range(60): s = np.where(g, s * .4 + lap(s) * .6, s); s = np.where(g, s * 1.62 - lap(s) * .62, s)
        bust = np.maximum(bust, ss(.075, .05, r) * ss(.0, .02, dd))
    for _ in range(soft // 2): s = s * .5 + lap(s) * .5; s = s * 1.52 - lap(s) * .52
    b['bust'] = np.maximum(b.get('bust', 0), bust[w])
    k = np.maximum(ss(.05, .10, dd), bust)[:, None]; s = p0 * (1 - k) + s * k
    nr = normals(s, w[b['idx']]); n0 = n0 * (1 - k) + nr * k; n0 /= np.linalg.norm(n0, axis=1, keepdims=True)
    h = ((s - p0) * n0).sum(1); o = off + loose[first]; low = h + o; h = low.copy()
    # pulled tight: heights above the body even out but never go below it
    for _ in range(it):
        t = p0 + n0 * h[:, None]; t = ((lap(t) - p0) * n0).sum(1); h = np.where(nn, np.maximum(h * .4 + t * .6, low - o * .25), h)
    return (p0 + n0 * h[:, None])[w]

def hug(b, q, d, off=.003):
    """an edge lies on the skin, however far the cloth hangs from it elsewhere"""
    k = ss(.012, .05, d)[:, None]; return (b['pos'] + b['nor'] * off) * (1 - k) + q * k

def soften(n, w, idx, it):
    e = np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]); e = w[e]; m = w.max() + 1
    G = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m)).tocsr(); G.data[:] = 1
    a = np.zeros((m, 3)); a[w] = n
    for _ in range(it): a = a + G @ a / 2; a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
    return a[w]


def finer(b):
    """every triangle in four, so that borders and folds are smooth"""
    idx = b['idx']; e = np.sort(np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]), 1)
    u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); n = len(b['pos']); m = len(idx)
    r = {k: np.concatenate([b[k], b[k][u].mean(1)]) for k in ('pos', 'uv', 'W', 'nor', 'cor') if k in b}
    ab, bc, ca = (n + inv[:m], n + inv[m:2 * m], n + inv[2 * m:]); a, c, d = idx.T
    r['idx'] = np.concatenate([np.stack(t, 1) for t in ((a, ab, ca), (ab, c, bc), (ca, bc, d), (ab, bc, ca))])
    w = np.sort(b['weld'][u], 1); k = w[:, 0] * 100000 + w[:, 1]; _, kk = np.unique(k, return_inverse=True)
    r['weld'] = np.concatenate([b['weld'], b['weld'].max() + 1 + kk.ravel()]); r['nor'] = normals(r['pos'], r['idx'], r['weld']); return r

def twist_split(P, b, W):
    """extra bones: ArmS / UpLegS (swing only, near the joint) and ForeArmT (turns with the wrist)"""
    B = {x['name'][10:]: x for x in bones(P)}; cols = [W]
    pos = b['pos']; out = []
    for side in ('Left', 'Right'):
        for bone, kid, kind in (('Arm', 'ForeArm', 's'), ('ForeArm', 'Hand', 't'), ('UpLeg', 'Leg', 's')):
            a, c = B[side + bone]['head'], B[side + kid]['head']; ax = c - a; t = ((pos - a) @ ax) / (ax @ ax)
            i = BI[side + bone]; k = ss(.0, .85, t) if kind == 's' else ss(.1, .95, t)
            part = W[:, i] * ((1 - k) if kind == 's' else k)
            W[:, i] -= part; cols.append(part[:, None]); out.append(dict(name=side + bone + ('S' if kind == 's' else 'T'), like=side + bone))
    return np.concatenate(cols, 1), out

KEYS = ('pos', 'uv', 'W', 'nor', 'cor', 'tone')
# what a face does, each as a way from the face at rest; the app mixes them (src/human/face.js)
both = lambda n, w: {f'eye{n[0]}-left-{n[1]}': w, f'eye{n[0]}-right-{n[1]}': w}
FACE = {
    'smile': {'mouth-corner-puller': .42, 'mouth-elevation': .12, 'mouth-retraction': .12, **both(('', 'slit'), .3)},
    'laugh': {'mouth-open': .4, 'mouth-corner-puller': .5, 'mouth-retraction': .25, 'mouth-upward-retraction': .9, 'mouth-part-later': .3, **both(('', 'slit'), .55), **both(('brows', 'up'), .25)},
    'blow': {'mouth-pursing': .4, 'mouth-parling': .55, 'mouth-corner-puller': -.35},
    'effort': {'mouth-compression': .5, 'mouth-corner-puller': -.3, **both(('brows', 'down'), .75), **both(('', 'slit'), .4)},
    'brows': {**both(('brows', 'up'), .7), **both(('brows', 'inner-up'), .35), **both(('', 'opened-up'), .25)},
    'flare': {'nose-left-dilatation': 1, 'nose-right-dilatation': 1, 'nose-left-elevation': .1, 'nose-right-elevation': .1},
}
FACES = ('lid', *FACE)
JOINTS = (('UpLeg', .17, 22, (0, -.02, 0)), ('Leg', .11, 12, (0, 0, 0)), ('Arm', .11, 14, (0, 0, 0)), ('ForeArm', .075, 10, (0, 0, 0)), ('Foot', .06, 6, (0, 0, 0)))
SMILE = {'mouth-corner-puller': .62, 'mouth-elevation': .12, 'mouth-retraction': .1, 'eyebrows-left-up': .45, 'eyebrows-right-up': .45, 'eyebrows-left-inner-up': .3, 'eyebrows-right-inner-up': .3, 'eye-left-opened-up': .12, 'eye-right-opened-up': .12}
HOLE = .2
def build(who):
    P = shape(**LOOKS[who])
    for n, w in SMILE.items(): add(P, 'expr/' + n, w)
    # the same head with closed eyes, kept as a difference
    P_ = P.copy()
    for n, w in {'eye-left-closure': 1, 'eye-right-closure': 1, 'eye-left-opened-up': -SMILE['eye-left-opened-up'], 'eye-right-opened-up': -SMILE['eye-right-opened-up']}.items(): add(P_, 'expr/' + n, w)
    b = body(P); b['lid'] = body(P_)['pos'] - b['pos']
    P_f = {}
    for k_, mix in FACE.items():
        P_f[k_] = P.copy()
        for n, w in mix.items(): add(P_f[k_], 'expr/' + n, w)
        b[k_] = body(P_f[k_])['pos'] - b['pos']
    # the same body with every muscle hard
    P_t = P.copy(); add(P_t, 'macro/muscleUp' + LOOKS[who]['sex'], 2 - 2 * LOOKS[who]['muscle']); b['tone'] = body(P_t)['pos'] - b['pos']
    b['weld'] = b['mh']; b['nor'] = normals(b['pos'], b['idx'], b['mh'])
    W = np.zeros((len(b['pos']), len(M['bones']))); np.add.at(W, (np.arange(len(W))[:, None], b['j']), b['w']); W /= W.sum(1, keepdims=True); W = weld_mean(W, b['mh'])
    arm = W[:, ARM].sum(1)
    J = {x['name'][10:]: x['head'] for x in bones(P)}; T = b['pos'][:, 1].max() / 1.6
    # the middle of the seat belongs to the pelvis, not half to each leg
    q_ = b['pos']; cr = J['LeftUpLeg'][1] - .075 * T; mid = .9 * np.exp(-(q_[:, 0] / (.026 * T)) ** 2) * ss(cr - .06 * T, cr - .02 * T, q_[:, 1])
    for n_ in ('LeftUpLeg', 'RightUpLeg'): m_ = W[:, BI[n_]] * mid; W[:, BI[n_]] -= m_; W[:, BI['Hips']] += m_
    W = soft_joints(b, W, T, [(J[s_ + n] + A(*off) * T, r_ * T, it) for s_ in ('Left', 'Right') for n, r_, it, off in JOINTS])
    # not the head, the hands and the feet
    soft_ = W[:, [i for n, i in BI.items() if re.search('Head|Neck|Hand|Foot|Toe', n)]].sum(1); b['tone'] = weld_mean(b['tone'] * (1 - soft_)[:, None], b['mh'])
    W, twist = twist_split(P, b, W); b['W'] = W
    heads = np.array([x['head'] for x in bones(P)] + [J[t['like']] for t in twist]); b['cor'] = centres(b, W, heads)
    # around the shoulders skin and cloth follow the arm in one soft sweep, or the edge of a strap gets ragged
    far_ = np.minimum(*[np.linalg.norm(b['pos'] - (J[s_ + 'Arm'] - A(0, .03, 0) * T), axis=1) for s_ in ('Left', 'Right')]) / T; m_ = ss(.175, .11, far_)[:, None]
    many = lambda a, it: np.concatenate([blur(np.pad(a[:, k:k + 3], ((0, 0), (0, 3 - a[:, k:k + 3].shape[1]))), b['weld'], b['idx'], it) for k in range(0, a.shape[1], 3)], 1)[:, :a.shape[1]]
    W = W * (1 - m_) + many(W, 30) * m_; W /= W.sum(1, keepdims=True); b['W'] = W; b['cor'] = centres(b, W, heads); b['cor'] = b['cor'] * (1 - m_) + blur(b['cor'], b['weld'], b['idx'], 40) * m_
    # the turning points change softly up to the neck, so that no edge there gets teeth
    m_ = ss(.25, .18, far_)[:, None]; W = W * (1 - m_) + many(W, 14) * m_; W /= W.sum(1, keepdims=True); b['W'] = W; b['cor'] = b['cor'] * (1 - m_) + blur(b['cor'], b['weld'], b['idx'], 70) * m_
    if who == 'her':  # a raised arm lifts the skin above the breast, it does not press it flat
        q_ = b['pos']; bu_ = np.zeros(len(q_))
        for s_ in (-1, 1):
            c_ = (q_[:, 0] * s_ > .03 * T) & (q_[:, 0] * s_ < .15 * T) & (q_[:, 1] > .68 * 1.6 * T) & (q_[:, 1] < .78 * 1.6 * T); tip_ = q_[np.where(c_)[0][np.argmax(q_[c_, 2])]]
            bu_ = np.maximum(bu_, ss(.095 * T, .05 * T, np.linalg.norm(q_ - tip_, axis=1)))
        off_ = [i for i in ARM] + [BI['LeftShoulder'], BI['RightShoulder']] + [len(M['bones']) + i for i, t in enumerate(twist) if 'Arm' in t['name']]
        off_ = sorted(set(off_)); m_ = W[:, off_] * bu_[:, None]; W[:, off_] -= m_; W[:, BI['Spine2']] += m_.sum(1); b['W'] = W; b['cor'] = centres(b, W, heads) * bu_[:, None] + b['cor'] * (1 - bu_[:, None])
    skinb = b; b0 = b; b = rounder(b0, .0, KEYS); flat_ = rounder(b0, .0, KEYS, 0)['pos']; q_ = b['pos']; H = q_[:, 1].max(); k_ = (ss(.62, .67, q_[:, 1] / H) * ss(.82, .78, q_[:, 1] / H) * ss(.0, .03, q_[:, 2]))[:, None]; b['pos'] = q_ * (1 - k_) + flat_ * k_
    b['nor'] = normals(b['pos'], b['idx'], b['weld']); print(who, 'fine', len(b['pos']), len(b['idx'])); b['who'] = who; arm = b['W'][:, [i for i in ARM if i < len(M['bones'])]].sum(1) + b['W'][:, [len(M['bones']) + i for i, t in enumerate(twist) if 'Arm' in t['name']]].sum(1)
    B = {x['name'][10:]: x['head'] for x in bones(P)}; x, y, z = b['pos'].T; ax = abs(x); H = y.max()
    hipY, kneeY, ankY = B['LeftUpLeg'][1], B['LeftLeg'][1], B['LeftFoot'][1]; shY = B['LeftArm'][1]; shX = B['LeftArm'][0]
    waist = hipY + .125 * H
    legs = np.where(arm > .3, -.2, 1)
    u = H / 1.6
    # distance along the upper arm, for sleeves
    a = B['LeftArm']; f = B['LeftForeArm'] - a; f /= np.linalg.norm(f); along = (np.stack([ax, y, z], 1) - a) @ f
    zf, zb = B['Neck'][2] + .07 * u, B['Neck'][2] - .06 * u; back = np.clip((zf - z) / (zf - zb), 0, 1)
    torso = (.42 - arm) * .3
    # tops end above the fold of the hip, trousers have a high waist: nothing is pinched when a leg is lifted
    hem = hipY + (.112 if who == 'her' else .1) * u
    if who == 'her':
        plus = lambda t, k: k * np.logaddexp(0, t / k)   # a bend instead of a corner
        yc = B['Neck'][1] + .02 * u; deep = yc - (shY + (-.04 + .055 * ss(.25, .75, back)) * u); rx = .056 * u
        neck = (((ax / rx) ** 2.4 + (np.maximum(yc - y, 0) / deep) ** 2.4) ** (1 / 2.4) - 1) * rx
        neck = np.minimum(neck, B['Neck'][1] - y + np.maximum(ax - .06 * u, 0))
        # the armhole follows the skin that the arm takes along: whatever the arm does, its edge stays on the trunk
        pull = blur(np.stack([arm] * 3, 1), b['weld'], b['idx'], 110)[:, 0]
        hole = (HOLE - pull) * .13 * u
        hole = -smin(-hole, ax - .1 * u, .02 * u)   # and the strap, close to the neck
        top = away(b, np.minimum(y - hem, smin(neck, hole, .012 * u)))
        
        T = drape(b, top, .0045, (.007 * ss(shY - .1, hipY, y)), 90, .1, 200); T = hug(b, T, top)
        bottom = np.minimum.reduce([waist - y, y - ankY - .05 * H, legs * .2, .045 - top]); L = hug(b, drape(b, bottom, .0036, 0 * y, 30, .1), bottom, .0025)
    else:
        yc = B['Neck'][1] + .03 * u; deep = yc - (B['Neck'][1] + (-.085 + .068 * ss(.25, .75, back)) * u); rx = .078 * u   # a round collar
        neck = (((ax / rx) ** 2.4 + (np.maximum(yc - y, 0) / deep) ** 2.4) ** (1 / 2.4) - 1) * rx
        neck = np.minimum(neck, B['Neck'][1] - y + np.maximum(ax - .06 * u, 0))
        top = np.minimum.reduce([y - hem, neck, np.where(arm > .02, .125 * H - along, .3)])
        top = away(b, np.where((arm > .5) & (along > .2 * H), -.1, top))
        
        T = drape(b, top, .006, (.012 * ss(shY - .12, hipY, y)) * (arm < .3) + .010 * ss(0, .1 * H, along) * (arm > .3), 110, .1); T = hug(b, T, np.where(arm > .3, 1, np.where(y > shY, top, 1)), .0065)
        bottom = np.minimum.reduce([waist - y, y - kneeY - .045 * H, legs * .2, .045 - top]); L = drape(b, bottom, .0045, .014 * ss(hipY, kneeY, y), 80, .1)
    parts = {}
    # cloth lies over the grooves between the muscles
    tone_ = blur(b['tone'], b['weld'], b['idx'], 14); harden = lambda q, it: soften(normals(q + tone_ * .8, b['idx'], b['weld']), b['weld'], b['idx'], it)
    for n, q, d in (('top', T, top), ('bottom', L, bottom)):
        m = dict(b, pos=q); m['nor'] = soften(normals(q, b['idx'], b['weld']), b['weld'], b['idx'], 8); m['tone'] = tone_ * .8; m['toneN'] = harden(q, 8) - m['nor']
        if n == 'top':  # it stays with the trunk when a leg is lifted
            m['W'] = m['W'].copy()
            for c in [BI[s_ + 'UpLeg'] for s_ in ('Left', 'Right')] + [len(M['bones']) + i for i, t in enumerate(twist) if 'UpLeg' in t['name']]: m['W'][:, BI['Hips']] += m['W'][:, c]; m['W'][:, c] = 0
        parts[n] = cut(m, d)
    chest = b['bust']; b = skinb; b['who'] = who; W = b['W']; arm = W[:, ARM].sum(1); nb = len(b['pos']); hid = ((top > (.03 if who == 'her' else .06)) | (chest > .02) & (top > .012) | (bottom > (.05 if who == 'her' else .13)) | (bottom > -.005) & (y > hipY - .1 * u) | ((top > 0) & (bottom > -.04) & (y < waist)))[:nb]
    keep = ~hid[b['idx']].all(1)
    # no skin may come through the cloth: how far each kept point lies below it
    seen_ = np.unique(b['idx'][keep])
    for n_, q_, d_ in (('top', T, top), ('bottom', L, bottom)):
        i_ = seen_[d_[:nb][seen_] > .008]; gap = ((q_[:nb][i_] - b['pos'][i_]) * b['nor'][i_]).sum(1); print(who, n_, 'cloth above skin, mm:', (gap.min() * 1000).round(1), 'points under 1 mm:', int((gap < .001).sum()), 'of', len(i_))
    # what goes on under the cloth lies deeper, so that no fold of it comes out at an edge
    in_ = np.maximum(top, bottom)[:nb]; b['pos'] = b['pos'] - b['nor'] * (.4 * np.clip(in_, 0, .012))[:, None]
    # nothing of the mouth cavity is ever seen
    # under the cloth the skin swells no more than the cloth does
    cov_ = ss(-.02, .012, np.maximum(top, bottom)[:nb])[:, None]; b['tone'] = b['tone'] * (1 - cov_) + tone_[:nb] * .7 * cov_
    b['toneN'] = normals(b['pos'] + b['tone'], b['idx'], b['weld']) - b['nor']
    skin = {k: b[k] for k in KEYS + FACES + ('toneN',)} | dict(idx=b['idx'][keep])
    use, inv = np.unique(skin['idx'], return_inverse=True); skin = {k: v[use] for k, v in skin.items() if k != 'idx'} | {'idx': inv.reshape(-1, 3)}
    parts['skin'] = skin
    # the optional ninja: one suit from wrist to ankle, a hood with a slit for the eyes, a sash
    x, y, z = b['pos'].T; ax = abs(x); eye = fit(P, 'eyes-high-poly')['pos']; ey, ez = eye[:, 1].mean(), eye[:, 2].max()
    HAND = [i for n, i in BI.items() if 'Hand' in n]; hand = W[:, HAND].sum(1)
    slit = np.maximum(np.abs(y - ey - .002) - .0215 * u, (ez - .045 * u) - z)
    suit = np.minimum.reduce([y - ankY - .02 * u, (.35 - hand) * .08, np.where(y > B['Neck'][1], slit, .3)])
    b_tone = blur(b['tone'], b['weld'], b['idx'], 8); b['toneN'] = normals(b['pos'] + b['tone'], b['idx'], b['weld']) - b['nor']
    Q = drape(b, suit, .0045, .004 * ss(B['Neck'][1], ey, y) + .003 * (arm > .3) + .004 * ss(hipY, kneeY, y) * (arm < .3), 26, .1, 16)
    m = dict(b, pos=Q); m['nor'] = soften(normals(Q, b['idx'], b['weld']), b['weld'], b['idx'], 3); m['tone'] = b_tone * .8; m['toneN'] = soften(normals(Q + m['tone'], b['idx'], b['weld']), b['weld'], b['idx'], 3) - m['nor']; parts['suit'] = cut(m, suit)
    band = np.minimum.reduce([.028 * u - np.abs(y - waist + .02 * u), .3 - ax]); Q = drape(b, band, .0125, 0 * y, 30, .1, 20)
    m = dict(b, pos=Q); m['nor'] = soften(normals(Q, b['idx'], b['weld']), b['weld'], b['idx'], 2); m['tone'] = b['tone'] * 0; m['toneN'] = m['tone']; parts['sash'] = cut(m, band)
    k = ~(suit > .012)[b['idx']].all(1); s = {k_: b[k_] for k_ in KEYS + FACES + ('toneN',)} | dict(idx=b['idx'][k]); use, inv = np.unique(s['idx'], return_inverse=True)
    parts['bare'] = {k_: v[use] for k_, v in s.items() if k_ != 'idx'} | {'idx': inv.reshape(-1, 3)}
    def prox(name, key):
        p = fit(P, name); w = np.zeros((len(p['pos']), W.shape[1])); np.add.at(w, (np.arange(len(w))[:, None], p['j']), p['w']); w /= w.sum(1, keepdims=True)
        parts[key] = dict(pos=p['pos'], uv=p['uv'], W=w, cor=w @ heads, nor=normals(p['pos'], p['idx'], weld_of(p['pos'])), idx=p['idx']); return p['meta']
    prox('eyes-high-poly', 'eyes'); E = parts['eyes']; c = E['uv'][E['idx']].mean(1); E['idx'] = E['idx'][~((c[:, 0] > .86) & (c[:, 1] > .86))]; use, inv = np.unique(E['idx'], return_inverse=True); parts['eyes'] = {k: v[use] for k, v in E.items() if k != 'idx'} | {'idx': inv.reshape(-1, 3)}; prox('eyebrows-eyebrow001' if who == 'her' else 'eyebrows-eyebrow007', 'brows'); prox('eyelashes-eyelashes01', 'lashes'); parts['lashes']['lid'] = fit(P_, 'eyelashes-eyelashes01')['pos'] - parts['lashes']['pos']
    prox('teeth-teeth_base', 'teeth')
    # only what an open mouth shows: the front of the teeth
    t_ = parts['teeth']; f_ = t_['idx']; n_ = np.cross(t_['pos'][f_[:, 1]] - t_['pos'][f_[:, 0]], t_['pos'][f_[:, 2]] - t_['pos'][f_[:, 0]]); n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-12)
    show_ = (n_[:, 2] > .12) & (t_['pos'][f_][:, :, 2].min(1) > t_['pos'][:, 2].max() - .021 * u); f_ = f_[show_]
    for k_, P2 in P_f.items():
        for part, name in (('lashes', 'eyelashes-eyelashes01'), ('brows', 'eyebrows-eyebrow001' if who == 'her' else 'eyebrows-eyebrow007'), ('teeth', 'teeth-teeth_base')): parts[part][k_] = fit(P2, name)['pos'] - parts[part]['pos']
    use, inv = np.unique(f_, return_inverse=True); parts['teeth'] = {k: v[use] for k, v in parts['teeth'].items() if k != 'idx'} | {'idx': inv.reshape(-1, 3)}
    hair = {'short': 'hair-short02', 'bun': 'hair-rehmanpolanski_hair_bun_brown', 'long': 'hair-ponytail01'}
    for k, n in hair.items(): prox(n, 'hair-' + k)
    m = parts['hair-bun']; w_ = weld_of(m['pos']); e_ = w_[np.concatenate([m['idx'][:, [0, 1]], m['idx'][:, [1, 2]]])]
    from scipy.sparse.csgraph import connected_components
    lab = connected_components(sp.coo_matrix((np.ones(len(e_)), (e_[:, 0], e_[:, 1])), (w_.max() + 1,) * 2), False)[1][w_]
    hd = B['Head'] + np.array([0, .112, -.002]) * u
    bun_ = np.zeros(len(lab), bool)
    for i in range(lab.max() + 1):
        q = lab == i
        mid = m['pos'][q].mean(0) - B['Head']
        if mid[2] > -.055 * u or abs(mid[0]) > .012 * u: continue
        bun_[q] = True
        v = m['pos'][q] - hd; c_, s_ = np.cos(np.radians(56)), np.sin(np.radians(56))
        m['pos'][q] = hd + np.stack([v[:, 0], v[:, 1] * c_ - v[:, 2] * s_, v[:, 1] * s_ + v[:, 2] * c_], 1)
    # where the bun was the hair has a hole with a lip: draw the strands together to a point
    ed = np.sort(e_, 1); ed = np.concatenate([ed, np.sort(w_[m['idx'][:, [2, 0]]], 1)]); ue, ce = np.unique(ed, axis=0, return_counts=True)
    open_ = np.isin(w_, ue[ce == 1]) & ~bun_ & (abs(m['pos'][:, 0] - B['Head'][0]) < .035 * u) & (m['pos'][:, 2] < B['Head'][2] - .055 * u) & (m['pos'][:, 1] > B['Head'][1] + .07 * u)
    far_ = m['pos'][open_]; c0 = far_[far_[:, 2] < far_[:, 2].min() + .008 * u].mean(0)
    for _ in range(20): c0 = c0 * .5 + .5 * far_[np.linalg.norm(far_ - c0, axis=1) < .028 * u].mean(0)
    d0 = (c0 - hd) / np.linalg.norm(c0 - hd)
    def polar(p): v = p - c0; h = v @ d0; r_ = v - h[:, None] * d0; return h, r_, np.linalg.norm(r_, axis=1)
    _, ro, no = polar(far_); side_ = np.cross(d0, [0, 1, 0]); turn = np.floor(np.arctan2(ro @ side_, ro @ np.cross(side_, d0)) / (np.pi / 5)).astype(int)
    rh = max(no[turn == t].min() for t in np.unique(turn)) + .001 * u; R_ = rh + .042 * u; h_, rv, rr = polar(m['pos']); near = (rr < R_) & (h_ > -.05 * u) & ~bun_
    print(who, 'hole', open_.sum(), c0 - B['Head'], rh, near.sum())
    level = np.median(h_[(rr > R_ - .008 * u) & (rr < R_ + .008 * u) & (h_ > -.05 * u) & ~bun_])
    to = R_ * np.clip((rr - rh) / (R_ - rh), 0, 1); dome = level + (.007 if who == 'her' else .011) * u + (R_ ** 2 - to ** 2) / (2 * .1 * u); keep_ = ss(rh + .008 * u, R_, rr)
    m['pos'][near] = (c0 + (rv * (to / np.maximum(rr, 1e-6))[:, None]) + (h_ * keep_ + dome * (1 - keep_))[:, None] * d0)[near]
    m['nor'] = normals(m['pos'], m['idx'], weld_of(m['pos']))
    bn = [dict(name=x['name'][10:], parent=x['parent'], head=x['head'].tolist(), tail=x['tail'].tolist()) for x in bones(P)]
    return P, b, parts, bn, twist

if __name__ == '__main__':
    import os, pickle; os.makedirs('raw', exist_ok=True)
    for who in LOOKS:
        P, b, parts, bn, tw = build(who)
        print(who, {k: (len(v['pos']), len(v['idx'])) for k, v in parts.items()})
        pickle.dump((parts, bn, tw, b), open(f'raw/{who}.pkl', 'wb'))
