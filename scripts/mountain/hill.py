"""The way up Musala as one tall 3D picture: valley, forest, dwarf pine, rock, lake, snow. Run: hill.py <tile or 'all'> <px per unit> <samples>"""
import os, sys, math, time, numpy as np, bpy
from mathutils import Matrix, Vector
from scipy.ndimage import gaussian_filter, map_coordinates
which, PX, SPP = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); WIDE = 'wide' in sys.argv; OUT = 'wide' if WIDE else 'tile'
# ---- the same numbers as src/components/TrailMap.vue
W, GAP, BASE, DAYS = 400, 92, 150, 40; H = GAP * (DAYS - 1) + BASE + 250
yOf = lambda d: H - BASE - (d - 1) * GAP
xOf = lambda d: 200 if d == DAYS else 200 + 112 * math.sin(d * .82 - .4)
U = 10.; E = math.radians(42); S, C = math.sin(E), math.cos(E)   # 10 map units are one metre here; the camera looks down 42 degrees
v_of = lambda y: (H - y) / U            # height in the picture, from the bottom
rng = np.random.default_rng(5)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# ---- ground
DX = .25 if WIDE else .125; X0, X1, Y0, Y1 = (-70., 110., -14., 560.) if WIDE else (-8., 48., -14., 560.)
nx, ny = int((X1 - X0) / DX) + 1, int((Y1 - Y0) / DX) + 1
xs, ys = np.linspace(X0, X1, nx), np.linspace(Y0, Y1, ny); X, Y = np.meshgrid(xs, ys)
def noise(scale, seed):
    r = np.random.default_rng(seed); m = r.normal(size=(int(580 / scale) + 6, int(200 / scale) + 8))
    return map_coordinates(m, [(Y + 14) / scale + 2, (X + 76) / scale + 2], order=3, mode='nearest')
def fbm(scale, seed, n=5, g=.5): return sum(noise(scale / 2 ** i, seed + i) * g ** i for i in range(n))
def ridged(scale, seed, n=5): return sum((1 - np.abs(noise(scale / 2 ** i, seed + i)) * .9) * .5 ** i for i in range(n))
TOP = v_of(yOf(40))                                   # where the summit is in the picture
base = lambda y: .03 * y + 12 * ss(150, 560, y)      # the slope itself
peakY = 486.
zv = lambda y, v: (v - y * S) / C
Z = base(Y) + fbm(26, 1, 5) * 1.5 * (.5 + ss(60, 300, Y))
high = ss(230, 420, Y); Z += ridged(34, 20, 6) * 4.2 * high - 3 * high
# Musala: one clear summit in the middle with shoulders
d = np.hypot((X - 20) * 1.05, (Y - peakY) * .55); peakH = zv(peakY, TOP) - base(peakY)
cone = np.maximum(peakH * (1 - d / 40), 0)
shoulder = 15 * np.exp(-(((X + 2) / 11) ** 2 + ((Y - peakY - 6) / 26) ** 2)) + 19 * np.exp(-(((X - 43) / 10) ** 2 + ((Y - peakY - 4) / 24) ** 2))
Z = np.where(Y > 380, Z * (1 - ss(400, peakY, Y) * .55), Z) + np.maximum(cone, shoulder) * ss(410, 470, Y) + ridged(12, 40, 6) * 2.6 * ss(420, 480, Y) * np.clip(cone / 20, 0, 1)
Z -= 60 * ss(peakY + 14, peakY + 40, Y)
# the trail: from the picture to the ground
days = np.linspace(1, 40, 1600)
def way(t):
    k = min(int(t), 39); f = t - k; e = f * f * (3 - 2 * f); return xOf(k) + (xOf(min(k + 1, 40)) - xOf(k)) * e, yOf(k) - GAP * f
P = np.array([way(t) for t in days]); px, pv = P[:, 0] / U, v_of(P[:, 1])
def ground(x, y): return map_coordinates(Z, [[(np.atleast_1d(y) - Y0) / DX], [(np.atleast_1d(x) - X0) / DX]], order=1, mode='nearest')[0]
def ytov(x, v, y0=None):   # the visible ground point at a place of the picture
    yy = np.arange(Y0 + 1, peakY + 6, .25); zz = ground(np.full(len(yy), x), yy); vv = yy * S + zz * C
    ok = np.where(vv >= v)[0]; return yy[ok[0]] if len(ok) else peakY
py = np.array([ytov(a, b) for a, b in zip(px, pv)]); py = gaussian_filter(py, 4)
dist = np.full_like(X, 99.)
for a, b in zip(px, py):
    i0, i1 = max(int((b - 6 - Y0) / DX), 0), min(int((b + 6 - Y0) / DX), ny); j0, j1 = max(int((a - 6 - X0) / DX), 0), min(int((a + 6 - X0) / DX), nx)
    q = np.hypot(X[i0:i1, j0:j1] - a, Y[i0:i1, j0:j1] - b); dist[i0:i1, j0:j1] = np.minimum(dist[i0:i1, j0:j1], q)
flat = gaussian_filter(Z, 1.75 / DX); k = ss(3.2, .8, dist) * (Y < 470); Z = Z * (1 - k * .85) + flat * k * .85
# the lake below the last shelter, the river through the forest
lakeY = ytov(30, v_of(yOf(30) + 34)); lk = np.hypot((X - 30) / 8.4, (Y - lakeY) / 5.4) + noise(3, 77) * .05; lakeZ = float(ground(30, lakeY)[0]) - .35
Z = np.where(lk < 1.5, Z * ss(.95, 1.5, lk) + (lakeZ + .5) * (1 - ss(.95, 1.5, lk)), Z); Z -= 1.6 * ss(1.02, .7, lk)
rv = []
for k_ in range(4):
    y = yOf(17) + 30 + k_ * 150; p0 = (400 if k_ == 0 else 372 - (k_ - 1) * 6, y); c1 = (330 - k_ * 20, y + 50); c2 = (430 - k_ * 10, y + 90); p1 = (372 - k_ * 6, y + 150)
    for t in np.linspace(0, 1, 90): rv.append([(1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * c1[i] + 3 * (1 - t) * t * t * c2[i] + t ** 3 * p1[i] for i in (0, 1)])
rv = [(400 + 720 * (1 - t), yOf(17) + 30 - 150 * (1 - t) + 26 * math.sin((1 - t) * 9)) for t in np.linspace(0, .99, 120)] + rv + [(354 + 760 * t ** 1.9, yOf(17) + 630 + 300 * t ** .75 + 24 * t * math.sin(t * 9)) for t in np.linspace(.01, 1, 120)]
rv = np.array(rv); rx = rv[:, 0] / U; ry = gaussian_filter(np.array([ytov(a, b) for a, b in zip(rx, v_of(rv[:, 1]))]), 3); rd = np.full_like(X, 99.)
for a, b in zip(rx, ry):
    i0, i1 = max(int((b - 5 - Y0) / DX), 0), min(int((b + 5 - Y0) / DX), ny); j0, j1 = max(int((a - 5 - X0) / DX), 0), min(int((a + 5 - X0) / DX), nx)
    q = np.hypot(X[i0:i1, j0:j1] - a, Y[i0:i1, j0:j1] - b); rd[i0:i1, j0:j1] = np.minimum(rd[i0:i1, j0:j1], q)
bed = gaussian_filter(Z, 1.25 / DX); k = ss(3, .6, rd); Z = Z * (1 - k) + (bed - .9) * k
gy, gx = np.gradient(Z, DX); steep = np.hypot(gx, gy); V = Y * S + Z * C
tree_line, bush_line, snow_line = v_of(yOf(17)), v_of(yOf(24)), v_of(yOf(33))
# ---- colour of the ground (linear)
c = lambda *a: np.array(a)[None, None]
n1, n2, n3 = fbm(5, 60, 4), fbm(1.1, 70, 3), fbm(16, 80, 3)
grass = c(.045, .085, .02) * (1 + .22 * n2[..., None] * .5) + c(.05, .045, .008) * ss(-.4, 1.4, n1)[..., None]
alp = c(.12, .125, .04) + c(.06, .035, .01) * ss(-.6, 1.2, n1)[..., None]
rock = c(.23, .215, .2) * (1 + .16 * n2[..., None]) + c(.03, .02, .008) * n1[..., None] * .4
col = grass * (1 - ss(tree_line - 30, tree_line + 25, V + n3 * 5)[..., None]) + alp * ss(tree_line - 30, tree_line + 25, V + n3 * 5)[..., None]
r = np.clip(ss(.55, 1.15, steep + n1 * .1) * .9 + ss(bush_line - 25, bush_line + 60, V + n3 * 9 + n1 * 7), 0, 1)[..., None]; col = col * (1 - r) + rock * r
snow = np.clip(ss(snow_line - 28, snow_line + 26, V + n3 * 7 + n1 * 7 - steep * 9) * ss(2.2, 1.1, steep + n2 * .18), 0, 1)[..., None]; snow = np.maximum(snow, (ss(TOP - 34, TOP - 12, V + n1 * 3) * ss(2.6, 1.5, steep))[..., None])
col = col * (1 - snow) + c(.82, .86, .92) * snow
tr = (ss(.95, .5, dist + n2 * .07) * .92)[..., None]; dirt = c(.36, .27, .17) * (1 + .1 * n2[..., None]); col = col * (1 - tr) + (dirt * (1 - snow * .5) + c(.6, .6, .62) * snow * .5) * tr
sh = (ss(1.5, .7, rd) + ss(1.16, 1.02, lk) * .8)[..., None].clip(0, 1); col = col * (1 - sh) + c(.17, .15, .12) * sh
# ---- scene
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mesh(name, verts, faces, mat, colors=None, smooth=True):
    m = bpy.data.meshes.new(name); m.vertices.add(len(verts)); m.vertices.foreach_set('co', np.asarray(verts, np.float32).ravel()); f = np.asarray(faces, np.int32); k = f.shape[1]
    m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32)); m.update(calc_edges=True)
    if smooth: m.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    if colors is not None: a = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[colors, np.ones(len(colors))].astype(np.float32).ravel())
    m.materials.append(mat); o = bpy.data.objects.new(name, m); return o
def material(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); build(m.node_tree, b); return m
def m_ground(t, b):
    a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; b.inputs['Roughness'].default_value = .95; b.inputs['Specular IOR Level'].default_value = .15
    g = t.nodes.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 5; g.inputs['Detail'].default_value = 8; g.inputs['Roughness'].default_value = .65
    r_ = t.nodes.new('ShaderNodeMapRange'); r_.inputs['To Min'].default_value = .62; r_.inputs['To Max'].default_value = 1.38; t.links.new(g.outputs['Fac'], r_.inputs['Value'])
    x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; t.links.new(a.outputs['Color'], x.inputs[0]); t.links.new(r_.outputs['Result'], x.inputs['Scale']); t.links.new(x.outputs[0], b.inputs['Base Color'])
    bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .55; bu.inputs['Distance'].default_value = .16; t.links.new(g.outputs['Fac'], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
def flatmat(col_, rough=.9, var=.0):
    def f(t, b):
        b.inputs['Roughness'].default_value = rough; b.inputs['Base Color'].default_value = (*col_, 1); b.inputs['Specular IOR Level'].default_value = .2
        if var:
            o = t.nodes.new('ShaderNodeObjectInfo'); h = t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Color'].default_value = (*col_, 1); r_ = t.nodes.new('ShaderNodeMapRange'); r_.inputs['To Min'].default_value = 1 - var; r_.inputs['To Max'].default_value = 1 + var
            t.links.new(o.outputs['Random'], r_.inputs['Value']); t.links.new(r_.outputs[0], h.inputs['Value']); m_ = t.nodes.new('ShaderNodeMapRange'); m_.inputs['To Min'].default_value = .485; m_.inputs['To Max'].default_value = .515; t.links.new(o.outputs['Random'], m_.inputs['Value']); t.links.new(m_.outputs[0], h.inputs['Hue']); t.links.new(h.outputs[0], b.inputs['Base Color'])
    return f
idx = np.arange(nx * ny).reshape(ny, nx); q = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
root = sc.collection
root.objects.link(mesh('ground', np.stack([X, Y, Z], -1).reshape(-1, 3), q, material('ground', m_ground), col.reshape(-1, 3)))
def m_water(t, b):
    b.inputs['Base Color'].default_value = (.008, .035, .042, 1); b.inputs['Roughness'].default_value = .06; b.inputs['Specular IOR Level'].default_value = .8
    g = t.nodes.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 2.4; g.inputs['Detail'].default_value = 4; bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .12; bu.inputs['Distance'].default_value = .1; t.links.new(g.outputs['Fac'], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
water = material('water', m_water); an = np.linspace(0, 2 * np.pi, 65)[:-1]
root.objects.link(mesh('lake', [(30, lakeY, lakeZ)] + [(30 + 9.4 * np.cos(t), lakeY + 6.1 * np.sin(t), lakeZ) for t in an], [(0, 1 + i, 1 + (i + 1) % 64) for i in range(64)], water, smooth=False))
rz = gaussian_filter(ground(rx, ry), 4) + .34; tn = np.gradient(np.c_[rx, ry], axis=0); tn /= np.linalg.norm(tn, axis=1, keepdims=True); nn = np.c_[-tn[:, 1], tn[:, 0]]
vv = np.concatenate([np.c_[rx + nn[:, 0] * 1.1, ry + nn[:, 1] * 1.1, rz], np.c_[rx - nn[:, 0] * 1.1, ry - nn[:, 1] * 1.1, rz]]); m_ = len(rx); root.objects.link(mesh('river', vv, [(i, i + 1, m_ + i + 1, m_ + i) for i in range(m_ - 1)], water))
# spruces: rings of drooping boughs
def spruce(seed, h=3., wide=.62):
    r_ = np.random.default_rng(seed); v, f = [], []; tiers = 9
    for t in range(tiers):
        z0 = h * (.12 + .84 * t / tiers); z1 = z0 + h * .2; rad = wide * (1 - t / tiers) ** .85 + .05; n = 15; o = len(v); v.append((0, 0, min(z1, h)))
        for i in range(n * 2):
            a = math.pi * i / n + r_.uniform(-.09, .09) + t; k_ = (1 if i % 2 == 0 else .5) * r_.uniform(.82, 1.12); v.append((math.cos(a) * rad * k_, math.sin(a) * rad * k_, z0 - (.16 * rad if i % 2 == 0 else -.1) + r_.uniform(-.04, .04)))
        f += [(o, o + 1 + i, o + 1 + (i + 1) % (n * 2)) for i in range(n * 2)]
    return v, f
green = [material(f'g{i}', flatmat(cc, .95, .32)) for i, cc in enumerate([(.022, .055, .022), (.03, .068, .024), (.018, .047, .026)])]
dwarf = material('dwarf', flatmat((.045, .085, .025), .95, .3)); stone = material('stone', flatmat((.24, .225, .21), .95, .25)); trunk = material('trunk', flatmat((.09, .055, .03)))
lib = bpy.data.collections.new('lib')
kinds = [mesh(f'spruce{i}', *spruce(i, 3 + .3 * i, .6 + .05 * i), green[i], smooth=False) for i in range(3)]
def blob(seed, sx, sz, amp, mat, name, sub=2):
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); r_ = np.random.default_rng(seed)
    for vtx in bm.verts: vtx.co = Vector((vtx.co.x * sx, vtx.co.y * sx, vtx.co.z * sz)) * r_.uniform(1 - amp, 1 + amp)
    m = bpy.data.meshes.new(name); bm.to_mesh(m); m.materials.append(mat); return bpy.data.objects.new(name, m)
bushes = [blob(i, .5, .3, .24, dwarf, f'bush{i}', 3) for i in range(3)]; stones = [blob(i + 9, .4, .3, .2, stone, f'stone{i}') for i in range(4)]
K = 3 if WIDE else 1
def scatter(kinds_, n, keep, size, sink=.05, tilt=0):
    a = rng.uniform(X0 + 1, X1 - 1, n); b = rng.uniform(Y0 + 1, peakY + 5, n); i = ((b - Y0) / DX).astype(int); j = ((a - X0) / DX).astype(int); ok = rng.uniform(size=n) < keep[i, j]
    out = 0
    for x_, y_, i_, j_ in zip(a[ok], b[ok], i[ok], j[ok]):
        o = bpy.data.objects.new('i', kinds_[rng.integers(len(kinds_))].data); s_ = rng.uniform(*size); o.location = (x_, y_, Z[i_, j_] - sink); o.scale = (s_, s_, s_ * rng.uniform(.88, 1.15)); o.rotation_euler = (rng.uniform(-tilt, tilt), rng.uniform(-tilt, tilt), rng.uniform(0, 6.28)); root.objects.link(o); out += 1
    return out
free = ss(1.5, 2.6, dist) * ss(1.5, 2.2, rd)
HUTS = [(330, H - 60), (66, H - 34), (96 if xOf(24) > 200 else 306, yOf(24) + 62), (96 if xOf(32) > 200 else 306, yOf(32) + 62)]
for hx, hy in HUTS: free = free * ss(3, 4.6, np.hypot(X - hx / U, (Y - ytov(hx / U, v_of(hy)) + .8) * .8))
clump = ss(-1.1, .5, fbm(9, 90, 3))
forest = free * clump * ss(tree_line + 14, tree_line - 34, V + n3 * 6) * (steep < 1.3)
print('spruces', scatter(kinds, 26000 * K, forest * .55, (.55, 1.15)), 'bushes', scatter(bushes, 9000 * K, free * ss(-.2, .8, n3 + n1 * .5) * ss(tree_line - 26, tree_line + 4, V) * ss(bush_line + 28, bush_line - 14, V) * .55, (.6, 1.5)), 'stones', scatter(stones, 15000 * K, ss(.75, 1.3, dist) * (lk > 1.05) * (.05 + .5 * ss(bush_line - 40, bush_line + 30, V)) * (1 - snow[..., 0] * .8) * .7, (.25, 1.5), .1, .5), flush=True)
# the flag on the summit
fx, fy = 21.6, ytov(21.6, v_of(yOf(40)) - .3); fz = float(ground(fx, fy)[0]) - .3; pole = material('pole', flatmat((.05, .04, .035), .5))
def flagpart(z0, z1, colr):
    n = 24; t = np.linspace(0, 1, n + 1); v = [(fx + .08 + 5 * k_, fy + .5 * math.sin(k_ * 7) * k_ ** .5, fz + z + .35 * math.sin(k_ * 6 + .6) * k_) for z in (z0, z1) for k_ in t]
    root.objects.link(mesh('flag', v, [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], material('fl', flatmat(colr, .8))))
flagpart(12.6, 13.8, (.85, .85, .85)); flagpart(11.4, 12.6, (.0, .28, .1)); flagpart(10.2, 11.4, (.62, .02, .02))
import bmesh
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=.13, radius2=.1, depth=14.4); me = bpy.data.meshes.new('pole'); bm.to_mesh(me); me.materials.append(pole); o = bpy.data.objects.new('pole', me); o.location = (fx, fy, fz + 6.9); root.objects.link(o)
# mountain huts
wood = material('wood', flatmat((.19, .1, .045), .8)); roof = material('roof', flatmat((.36, .05, .03), .75)); wall = material('wall', flatmat((.62, .56, .46), .9)); glow = material('glow', lambda t, b: (b.inputs['Emission Color'].__setattr__('default_value', (1, .62, .22, 1)), b.inputs['Emission Strength'].__setattr__('default_value', 5)))
def box(cx, cy, cz, sx, sy, sz, mat, M4):
    v = [(cx + a * sx / 2, cy + b_ * sy / 2, cz + d_ * sz / 2) for a in (-1, 1) for b_ in (-1, 1) for d_ in (-1, 1)]; o = mesh('box', v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, smooth=False); o.matrix_world = M4; root.objects.link(o)
huts = [(330, H - 60), (66, H - 34), (96 if xOf(24) > 200 else 306, yOf(24) + 62), (96 if xOf(32) > 200 else 306, yOf(32) + 62)]
for (hx, hy), a in zip(huts, (-.3, .35, .4, -.25)):
    x_, y_ = hx / U, ytov(hx / U, v_of(hy)); M4 = Matrix.Translation((x_, y_, float(ground(x_, y_)[0]) - .25)) @ Matrix.Rotation(a, 4, 'Z')
    box(0, 0, .55, 3.4, 2.5, 1.1, stone, M4); box(0, 0, 1.5, 3.3, 2.4, 1.0, wood, M4)
    o = mesh('gable', [(-1.65, -1.2, 2), (1.65, -1.2, 2), (1.65, 1.2, 2), (-1.65, 1.2, 2), (-1.65, 0, 3.2), (1.65, 0, 3.2)], [(0, 3, 4, 4), (1, 2, 5, 5)], wood, smooth=False); o.matrix_world = M4; root.objects.link(o)
    for s_ in (-1, 1): o = mesh('roof', [(-1.95, s_ * 1.6, 1.62), (1.95, s_ * 1.6, 1.62), (1.95, 0, 3.32), (-1.95, 0, 3.32), (-1.95, s_ * 1.6, 1.8), (1.95, s_ * 1.6, 1.8), (1.95, 0, 3.5), (-1.95, 0, 3.5)], [(4, 5, 6, 7), (0, 1, 5, 4), (0, 3, 7, 4), (1, 2, 6, 5)], roof, smooth=False); o.matrix_world = M4; root.objects.link(o)
    for wx in (-1, 0, 1): box(wx, -1.22, 1.5, .5, .06, .5, glow, M4); box(wx, -1.24, 1.5, .06, .08, .5, wood, M4)
    box(1, .5, 3.4, .35, .35, .9, stone, M4)
# ---- light: a warm morning from the left
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.6; sun.angle = .02; sun.color = (1, .82, .62); so = bpy.data.objects.new('sun', sun); so.rotation_euler = (math.radians(50), 0, math.radians(-62)); root.objects.link(so)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.36, .5, .78, 1); bg.inputs[1].default_value = .75
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.clip_end = 2000; co = bpy.data.objects.new('cam', cam); root.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 2; sc.cycles.use_adaptive_sampling = True; sc.render.film_transparent = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .25; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.threads_mode = 'AUTO'
T = 6; th = H / T   # tiles from the top
look = Vector((0, C, -S)); up = Vector((0, S, C))
for i in range(T) if which == 'all' else [int(which)]:
    v0 = (H - (i + .5) * th) / U; ctr = up * v0 + Vector((W / U / 2, 0, 0)); FW = 1600 if WIDE else W; co.matrix_world = Matrix(((1, 0, 0), (0, S, C), (0, C, -S))).transposed().to_4x4() if False else (Matrix((Vector((1, 0, 0)), up, -look)).transposed().to_4x4())
    co.location = ctr - look * 600
    sc.render.resolution_x = round(FW * PX); sc.render.resolution_y = round(th * PX); cam.ortho_scale = max(FW, th) / U; cam.sensor_fit = 'AUTO'
    t0 = time.time(); sc.render.filepath = os.path.join(os.environ.get('OUT', '.'), f'{OUT}{i}.png'); bpy.ops.render.render(write_still=True); print('tile', i, round(time.time() - t0), 's', flush=True)
