"""Shapes the CC0 MakeHuman body, clothes and hair. Reads data files only, runs nothing from the source package."""
import gzip, json, struct, numpy as np
import os
ROOT = os.path.join(os.environ['HUMAN_ASSETS'], '')  # the folder assets/human of the CC0 data
M = json.load(open(ROOT + 'manifest.json'))
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def glb(path):
    b = gzip.open(ROOT + path).read()
    n = struct.unpack('<I', b[12:16])[0]
    js = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
    def acc(i, norm=True):
        a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]
        t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; st = v.get('byteStride', t.itemsize * c)
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        r = np.ndarray((a['count'], c), t, bin_, o, (st, t.itemsize)).copy()
        if a.get('normalized'): r = np.maximum(r / np.iinfo(t).max, -1).astype(np.float32)
        return r
    p = js['meshes'][0]['primitives'][0]
    return {k: acc(i) for k, i in p['attributes'].items()}, acc(p['indices']).reshape(-1, 3).astype(np.int64)

raw = np.frombuffer(gzip.open(ROOT + M['shapes']['file']).read(), np.uint8)
N, sh = M['vertexCount'], M['shapes']
def un16(at, n, signed):
    v = raw[at:at + n].astype(np.int64) | (raw[at + n:at + 2 * n].astype(np.int64) << 8)
    v = np.cumsum(v) & 0xffff
    return np.where(v > 32767, v - 65536, v) if signed else v
def un8(at, n):
    v = np.cumsum(raw[at:at + n].astype(np.int64)) & 0xff
    return np.where(v > 127, v - 256, v)
BASE = np.stack([sh['baseMin'][k] + un16(sh['baseOffset'] + k * N * 2, N, False) * sh['baseScale'][k] for k in range(3)], 1)
MORPH = {m['name']: m for m in sh['morphs']}
def add(P, name, w):
    m = MORPH.get(name)
    if m is None or abs(w) < 1e-4: return
    n = m['count']; idx = un16(m['offset'], n, False); at = m['offset'] + 2 * n; s = 1 if m['bits'] == 8 else 2
    for k in range(3):
        P[idx, k] += (un8(at, n) if s == 1 else un16(at, n, True)) * m['scale'] * w; at += n * s

def shape(sex, muscle, weight, height, proportions, cup, firm, race, years=25):
    P = BASE.copy(); add(P, 'macro/sex' + sex, 1)
    for v, up, dn in ((muscle, 'muscleUp', 'muscleDown'), (weight, 'weightUp', 'weightDown'), (.5 + (height - .5) * .36, 'heightUp', 'heightDown'),
                      (proportions, 'proportionsUp', 'proportionsDown'), (cup, 'cupUp', 'cupDown'), (firm, 'firmUp', 'firmDown')):
        add(P, f'macro/{up if v >= .5 else dn}{sex}', abs(2 * v - 1))
    for r, w in race.items(): add(P, f'macro/{r}{sex}', w)
    P[:, 1] -= P[M['groundVerts'], 1].mean()
    return P

BODY, BODY_IDX = glb(M['body']['file'])
def proxy(name):
    return next(p for p in M['proxies'] if f"{p['kind']}-{p['id']}" == name)
def fit(P, name):
    p = proxy(name); a, idx = glb(p['file'])
    r = a['_REFS'].astype(int); w = a['_REFW']; o = a['_OFFS']
    s = np.array([abs(P[x, k] - P[y, k]) / d for k, (x, y, d) in enumerate(p['scale'])])
    pos = (P[r] * w[:, :, None]).sum(1) + o * s
    return dict(meta=p, pos=pos, uv=a['TEXCOORD_0'], j=a['_JOINTS'].astype(int), w=a['_WEIGHTS'], idx=idx)
def body(P):
    mh = BODY['_MH'].astype(int).ravel()
    return dict(pos=P[mh], uv=BODY['TEXCOORD_0'], j=BODY['JOINTS_0'].astype(int), w=BODY['WEIGHTS_0'], idx=BODY_IDX, mh=mh)
def bones(P):
    return [dict(name=b['name'], parent=b['parent'], head=P[b['head']].mean(0), tail=P[b['tail']].mean(0)) for b in M['bones']]
RACE = dict(african=.12, asian=.18, caucasian=.7)
LOOKS = {'her': dict(sex='F', muscle=.62, weight=.42, height=.52, proportions=.72, cup=.42, firm=.7, race=RACE),
         'him': dict(sex='M', muscle=.7, weight=.45, height=.52, proportions=.72, cup=.5, firm=.5, race=RACE)}
if __name__ == '__main__':
    for k, l in LOOKS.items():
        P = shape(**l); b = body(P); print(k, 'height', b['pos'][:, 1].max().round(3), 'min', b['pos'][:, 1].min().round(3), len(b['pos']), len(b['idx']))
        for x in bones(P)[:66]: print(x['name'], x['parent'], x['head'].round(3), end='; ')
        print()
    for p in M['proxies']: print(p['kind'], p['id'], p['triangles'], end=' | ')
