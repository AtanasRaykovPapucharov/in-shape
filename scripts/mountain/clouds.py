"""Soft clouds for the sky above the summit, rendered as real volumes. python3 clouds.py <px per unit> <samples>"""
import bpy, os, sys, math
PX, SPP = float(sys.argv[1]), int(sys.argv[2]); W, H = 1600, 500
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
m = bpy.data.materials.new('cloud'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
out = N('ShaderNodeOutputMaterial'); vol = N('ShaderNodeVolumePrincipled'); L(vol.outputs[0], out.inputs['Volume'])
vol.inputs['Color'].default_value = (.97, .97, .98, 1); vol.inputs['Anisotropy'].default_value = .35
co = N('ShaderNodeTexCoord'); g = N('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; L(co.outputs['Object'], g.inputs[0])
info = N('ShaderNodeObjectInfo'); geo = N('ShaderNodeNewGeometry'); add = N('ShaderNodeVectorMath'); L(geo.outputs['Position'], add.inputs[0])
n1 = N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = .16; n1.inputs['Detail'].default_value = 9; n1.inputs['Roughness'].default_value = .58; n1.inputs['Distortion'].default_value = .3; L(add.outputs[0], n1.inputs['Vector'])
a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; L(n1.outputs[0], a.inputs[0]); a.inputs[1].default_value = 2.1; a.inputs[2].default_value = -1.42
b = N('ShaderNodeMath'); b.operation = 'MULTIPLY_ADD'; L(g.outputs[1], b.inputs[0]); b.inputs[1].default_value = 1.0; L(a.outputs[0], b.inputs[2])
c = N('ShaderNodeMath'); c.operation = 'MULTIPLY'; c.use_clamp = True; L(b.outputs[0], c.inputs[0]); c.inputs[1].default_value = 3.2
d = N('ShaderNodeMath'); d.operation = 'MULTIPLY'; L(c.outputs[0], d.inputs[0]); d.inputs[1].default_value = .75; L(d.outputs[0], vol.inputs['Density'])
U = 10
for x, y, sx, sy, sz in [(-330, 210, 30, 7, 11), (-110, 330, 20, 3.6, 8), (70, 175, 12, 3.4, 6), (560, 245, 26, 6, 10), (830, 330, 26, 6, 10), (700, 120, 22, 3, 8), (330, 330, 13, 3, 6), (-480, 90, 24, 3.4, 8)]:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=24, ring_count=12, location=((x - 200) / U, 0, (H / 2 - y) / U)); o = bpy.context.object; o.scale = (sx, sz, sy); o.data.materials.append(m)
su = bpy.data.lights.new('sun', 'SUN'); su.energy = 6.5; su.angle = .02; su.color = (1, .93, .82); s = bpy.data.objects.new('sun', su); s.rotation_euler = (math.radians(38), math.radians(34), 0); sc.collection.objects.link(s)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.62, .74, .95, 1); bg.inputs[1].default_value = .9
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W / U; c_ = bpy.data.objects.new('c', cam); c_.location = (0, -100, 0); c_.rotation_euler = (math.pi / 2, 0, 0); cam.clip_end = 400; sc.collection.objects.link(c_); sc.camera = c_
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.volume_bounces = 5; sc.cycles.max_bounces = 8
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = round(W * PX); sc.render.resolution_y = round(H * PX); sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = os.path.join(os.environ.get('OUT', '.'), 'clouds.png'); bpy.ops.render.render(write_still=True)
