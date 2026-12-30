"""Writes the people into small binary files the app reads itself (delta coded byte planes, gzip)."""
import gzip, json, pickle, sys, os, numpy as np
from PIL import Image, ImageEnhance
from human import ROOT, proxy
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'; os.makedirs(OUT, exist_ok=True)

def order(m):
    seen = np.full(len(m['pos']), -1); n = 0; seq = []
    for v in m['idx'].ravel():
        if seen[v] < 0: seen[v] = n; n += 1; seq.append(v)
    seq = np.array(seq); r = {k: v[seq] for k, v in m.items() if k not in ('idx',)}; r['idx'] = seen[m['idx']]; return r

class Bin:
    def __init__(s): s.b = []; s.at = 0
    def put(s, a, bits):  # columns one after another, delta coded, low bytes then high bytes
        a = np.asarray(a).astype(np.int64); a = a.reshape(len(a), -1); r = [s.at, len(a), a.shape[1], bits]
        for c in range(a.shape[1]):
            d = np.diff(a[:, c], prepend=0) & ((1 << bits) - 1)
            for k in range(0, bits, 8): s.b.append(((d >> k) & 255).astype(np.uint8).tobytes()); s.at += len(a)
        return r
    def bytes(s): return b''.join(s.b)

def write(name, parts, extra):
    B = Bin(); meta = dict(extra, parts={})
    for k, m in parts.items():
        m = order(m); lo, hi = m['pos'].min(0), m['pos'].max(0); sc = (hi - lo).max() / 16383
        W = m['W']; top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True)
        q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
        top[q == 0] = 0; uv = m['uv']; ulo = uv.min(0); us = max((uv.max(0) - ulo).max(), 1e-6) / 16383
        p = dict(lo=[float(v) for v in lo.round(6)], sc=float(sc), ulo=[round(float(v), 6) for v in ulo], us=float(us),
                 pos=B.put(np.round((m['pos'] - lo) / sc), 16), nor=B.put(np.round(m['nor'] * 127), 8), uv=B.put(np.round((uv - ulo) / us), 16),
                 si=B.put(top, 8), sw=B.put(q, 8), idx=B.put(m['idx'].reshape(-1, 1), 16))
        if 'cor' in m: cl = m['cor'].min(0); cs = max((m['cor'].max(0) - cl).max(), 1e-6) / 4095; p['cor'] = dict(lo=[float(v) for v in cl.round(6)], sc=float(cs), at=B.put(np.round((m['cor'] - cl) / cs), 16))
        if 'd' in m: p['hem'] = B.put(np.round(np.clip(m['d'] / .06, 0, 1) * 255).reshape(-1, 1), 8)
        for f in ('lid', 'smile', 'laugh', 'blow', 'effort', 'brows', 'flare'):  # what a face does: only the points that move
            if f not in m: continue
            on = np.where(np.abs(m[f]).max(1) > 4e-5)[0]
            if len(on): ls = float(np.abs(m[f]).max() / 32000); p.setdefault('face', {})[f] = dict(sc=ls, at=B.put(on, 16), d=B.put(np.round(m[f][on] / ls), 16))
        if 'tone' in m and np.abs(m['tone']).max() > 1e-4:  # hard muscles
            ls = float(np.abs(m['tone']).max() / 127); ln = float(np.abs(m['toneN']).max() / 127)
            p['tone'] = dict(sc=ls, d=B.put(np.round(m['tone'] / ls), 8), nsc=ln, n=B.put(np.round(m['toneN'] / ln), 8))
        meta['parts'][k] = p
    h = json.dumps(meta, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    raw = len(h).to_bytes(4, 'little') + h + B.bytes()
    z = gzip.compress(raw, 9, mtime=0); open(f'{OUT}/{name}.bin', 'wb').write(z); print(name, len(raw) // 1024, '->', len(z) // 1024, 'KB')

if __name__ == '__main__':
    for who in ('her', 'him'):
        parts, bones, tw, b = pickle.load(open(f'raw/{who}.pkl', 'rb'))
        write(who, {k: v for k, v in parts.items() if not k.startswith('hair') and k not in ('suit', 'sash', 'bare')}, dict(bones=[dict(name=x['name'], parent=x['parent'], head=[round(float(t), 5) for t in x['head']], tail=[round(float(t), 5) for t in x['tail']]) for x in bones], twist=tw))
        write(f'{who}-ninja', {k: parts[k] for k in ('suit', 'sash', 'bare')}, {})
        for h in ('short', 'bun', 'long'): write(f'{who}-{h}', {'hair': parts['hair-' + h]}, {})
