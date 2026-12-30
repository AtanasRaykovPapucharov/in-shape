"""Keeps bending joints round: softer weights around the joints, a centre of turning for every point, finer and rounder meshes."""
import numpy as np, scipy.sparse as sp
from numba import njit, prange
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def graph(idx, w):
    e = np.concatenate([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]); e = w[e]; e = e[e[:, 0] != e[:, 1]]; m = w.max() + 1
    G = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (m, m)).tocsr(); G.data[:] = 1
    return G, np.maximum(np.asarray(G.sum(1)).ravel(), 1)

def welded(b):
    _, w = np.unique(b['weld'], return_inverse=True); w = w.ravel(); first = np.zeros(w.max() + 1, int); first[w[::-1]] = np.arange(len(w))[::-1]
    return w, first

def even(b, d, it, keep=0):
    """a border drawn on the body without its small waves"""
    w, first = welded(b); G, deg = graph(b['idx'], w); v = np.clip(d[first], -.06, .06)
    for _ in range(it): v = v * .35 + (G @ v) / deg * .65
    near = np.abs(d) < .05; return np.where(near, v[w], d)

def soft_joints(b, W, H, joints):
    """spreads the weights over a longer stretch around each joint: `joints` = [(place, radius, steps)]"""
    w, first = welded(b); G, deg = graph(b['idx'], w); p = b['pos'][first]; V = W[first].copy()
    for at, r, it in joints:
        k = ss(1, .45, np.linalg.norm(p - at, axis=1) / r)[:, None]; near = np.where(k[:, 0] > 0)[0]; Gn = G[near]
        for _ in range(it):
            V[near] += k[near] * .6 * ((Gn @ V) / deg[near][:, None] - V[near])
    return V[w] / V[w].sum(1, keepdims=True)

@njit(parallel=True, fastmath=True)
def _centres(jv, wv, jt, wt, ct, at, out, ok):
    s2 = .1 ** 2
    for v in prange(len(jv)):
        tot = 0.; c0 = 0.; c1 = 0.; c2 = 0.
        for t in range(len(jt)):
            s = 0.
            for a in range(4):
                wa = wv[v, a]
                if wa <= .004: continue
                pa = 0.
                for k in range(4):
                    if jt[t, k] == jv[v, a]: pa = wt[t, k]
                if pa <= .004: continue
                for c in range(4):
                    if c == a: continue
                    wb = wv[v, c]
                    if wb <= .004: continue
                    pb = 0.
                    for k in range(4):
                        if jt[t, k] == jv[v, c]: pb = wt[t, k]
                    if pb <= .004: continue
                    e = wa * pb - wb * pa; s += wa * wb * pa * pb * np.exp(-e * e / s2)
            if s > 0:
                s *= at[t]; tot += s; c0 += s * ct[t, 0]; c1 += s * ct[t, 1]; c2 += s * ct[t, 2]
        if tot > 1e-12: out[v, 0] = c0 / tot; out[v, 1] = c1 / tot; out[v, 2] = c2 / tot; ok[v] = 1

def centres(b, W, heads, joint=.55):
    """Le and Hodgins 2016: the point around which each piece of skin turns when its bones do"""
    w, first = welded(b); V = W[first]; p = b['pos'][first]
    top = np.argsort(-V, 1)[:, :4]; tw = np.take_along_axis(V, top, 1); tw /= tw.sum(1, keepdims=True)
    f = w[b['idx']]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    T = V[f].mean(1); jt = np.argsort(-T, 1)[:, :4]; wt = np.take_along_axis(T, jt, 1); wt /= wt.sum(1, keepdims=True)
    area = np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1) / 2
    out = np.zeros((len(p), 3)); ok = np.zeros(len(p), np.int64)
    _centres(top.astype(np.int64), tw, jt.astype(np.int64), wt, p[f].mean(1), area, out, ok)
    # stiff places have no centre of their own and need none: any point of the bone will do
    out = np.where(ok[:, None] > 0, out, V @ heads)
    G, deg = graph(b['idx'], w)
    for _ in range(3): out = out * .5 + (G @ out) / deg[:, None] * .5
    return out[w]

def rounder(b, longest, keys, amount=.7, where=None):
    """splits every edge longer than `longest`; new points lie on the curve the normals describe, not on the straight edge"""
    idx = b['idx']; E = np.sort(np.stack([idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]], 1).reshape(-1, 2), 1)
    u, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.ravel().reshape(-1, 3); n = len(b['pos']); p, nr = b['pos'][u], b['nor'][u]
    wk = np.sort(b['weld'][u], 1); wk = wk[:, 0] * 10 ** 6 + wk[:, 1]; _, kk = np.unique(wk, return_inverse=True); kk = kk.ravel()
    long = np.linalg.norm(p[:, 0] - p[:, 1], axis=1) > longest
    if where is not None: long &= where[u].all(1)
    # the two sides of a seam are split together
    lk = np.zeros(kk.max() + 1, bool); lk[kk[long]] = True; long = lk[kk]
    new = np.full(len(u), -1); new[long] = n + np.arange(long.sum()); r = {k: np.concatenate([b[k], b[k][u[long]].mean(1)]) for k in keys if k in b}
    m = p.mean(1); q = (m[:, None] - ((m[:, None] - p) * nr).sum(2, keepdims=True) * nr).mean(1)
    flat = np.clip(((nr[:, 0] * nr[:, 1]).sum(1) - .2) / .5, 0, 1)[:, None] * amount   # not across sharp folds
    r['pos'][n:] = (m * (1 - flat) + q * flat)[long]
    nn = nr.mean(1)[long]; r['nor'][n:] = nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
    r['weld'] = np.concatenate([b['weld'], b['weld'].max() + 1 + kk[long]])
    out = []; a, c, d = idx.T; x, y, z = new[inv].T; code = (x >= 0) * 1 + (y >= 0) * 2 + (z >= 0) * 4
    tri = lambda k, *t: [out.append(np.stack([v[code == k] for v in s], 1)) for s in t]
    tri(0, (a, c, d)); tri(7, (a, x, z), (x, c, y), (z, y, d), (x, y, z))
    tri(1, (a, x, d), (x, c, d)); tri(2, (a, c, y), (a, y, d)); tri(4, (a, c, z), (z, c, d))
    tri(3, (a, x, d), (x, y, d), (x, c, y)); tri(6, (a, c, y), (a, y, z), (z, y, d)); tri(5, (a, x, z), (z, x, c), (z, c, d))
    r['idx'] = np.concatenate(out); return r
