# A small workshop for furry characters: solids from distance fields, combed fur, glossy eyes, pub lighting. Rendered with Cycles.
import bpy, math, sys, time
import numpy as np
from mathutils import Matrix, Vector, Euler
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
F = np.float32
rng = np.random.default_rng(7)
def V(*a): return np.array(a, F)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) and (np.ndim(a) and np.shape(a)[-1:] == (3,) or np.ndim(b) and np.shape(b)[-1:] == (3,)) else t; return a * (1 - t) + b * t
def hexc(h): h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)
def rot(x=0, y=0, z=0): return np.array(Euler((math.radians(x), math.radians(y), math.radians(z))).to_matrix(), F)

# ---- distance fields. p is (N,3)
def ell(p, c, r, R=None):
    q = p - V(*c); q = q @ R if R is not None else q; r = V(*r); a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / (r * r), axis=1); return a * (a - 1) / np.maximum(b, 1e-6)
def ball(p, c, r): return np.linalg.norm(p - V(*c), axis=1) - r
def cone(p, a, b, ra, rb, flat=None):
    a, b = V(*a), V(*b)
    if flat is not None: s = V(*flat); p, a, b = p / s, a / s, b / s
    ba = b - a; pa = p - a; h = np.clip(pa @ ba / (ba @ ba), 0, 1); d = np.linalg.norm(pa - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h); return d * (min(flat) if flat is not None else 1)
def torus(p, c, R, r, M=None): q = p - V(*c); q = q @ M if M is not None else q; return np.hypot(np.hypot(q[:, 0], q[:, 1]) - R, q[:, 2]) - r
def slab(p, n, h): return p @ unit(V(*n)) - h                       # negative on the near side of a plane
def box(p, c, r, e=.03, R=None): q = p - V(*c); q = q @ R if R is not None else q; q = np.abs(q) - (V(*r) - e); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - e
def U(k, *d):
    o = d[0]
    for x in d[1:]:
        if k <= 0: o = np.minimum(o, x); continue
        h = np.maximum(k - np.abs(o - x), 0) / k; o = np.minimum(o, x) - h * h * k * .25
    return o
def I(k, a, b): return -U(k, -a, -b)
def cut(k, a, b): return I(k, a, -b)
def mirror(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q

def solid(f, lo, hi, step=.03):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / step).astype(int) + 1; ax = [lo[i] + step * np.arange(n[i], dtype=F) for i in range(3)]
    d = np.empty(n, F); Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij'); yz = np.stack([Y.ravel(), Z.ravel()], 1)
    for a in range(0, n[0], 12):
        xs = ax[0][a:a + 12]; p = np.empty((len(xs) * len(yz), 3), F); p[:, 0] = np.repeat(xs, len(yz)); p[:, 1:] = np.tile(yz, (len(xs), 1)); d[a:a + 12] = f(p).reshape(len(xs), n[1], n[2])
    v, t, nn, _ = marching_cubes(d, 0, spacing=(step,) * 3); v = (v + lo).astype(F)
    e = step * .5; g = np.stack([f(v + V(*(e * np.eye(3)[i]))) - f(v - V(*(e * np.eye(3)[i]))) for i in range(3)], 1); return v, t[:, ::-1].astype(np.int32), unit(g).astype(F)

# ---- Blender objects
def link(o, parent=None): bpy.context.scene.collection.objects.link(o); o.parent = parent; return o
def mesh(name, v, t, mat, parent=None, col=None, attrs=None):
    m = bpy.data.meshes.new(name); m.vertices.add(len(v)); m.vertices.foreach_set('co', np.asarray(v, F).ravel()); m.loops.add(t.size); m.loops.foreach_set('vertex_index', t.ravel()); m.polygons.add(len(t)); m.polygons.foreach_set('loop_start', np.arange(0, t.size, t.shape[1], dtype=np.int32))
    if col is not None: a = m.attributes.new('col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(v), 4), F); c[:, :3] = col; a.data.foreach_set('color', c.ravel())
    for k, x in (attrs or {}).items(): m.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(x, F))
    m.update(calc_edges=True); m.shade_smooth(); m.materials.append(mat); return link(bpy.data.objects.new(name, m), parent)
def form(name, f, lo, hi, mat, parent=None, step=.03, color=None):
    v, t, n = solid(f, lo, hi, step); col = None if color is None else color(v, n) if callable(color) else np.broadcast_to(color, v.shape); o = mesh(name, v, t, mat, parent, col); return o, v, t, n
def sphere(name, c, r, mat, parent=None, seg=96, scale=(1, 1, 1), R=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1); o = bpy.context.object; o.name = name; o.data.shade_smooth(); o.data.materials.append(mat); o.parent = parent
    M = Matrix.Translation(Vector([float(x) for x in c])); M = M @ Matrix(np.asarray(R).tolist()).to_4x4() if R is not None else M; o.matrix_local = M @ Matrix.Diagonal((*(float(r * s) for s in scale), 1)); return o
def tube(name, pts, r, mat, parent=None, res=6, taper=None, cyclic=False):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = res; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts): s.points[i].co = (*[float(x) for x in p], 1); s.points[i].radius = r * (taper[i] if taper is not None else 1)
    s.order_u = 4; s.use_endpoint_u = not cyclic; s.use_cyclic_u = cyclic; s.resolution_u = 10; c.materials.append(mat); c.use_fill_caps = True; return link(bpy.data.objects.new(name, c), parent)
def empty(name, loc=(0, 0, 0), r=(0, 0, 0)): o = bpy.data.objects.new(name, None); o.location = loc; o.rotation_euler = [math.radians(a) for a in r]; return link(o)

# ---- materials
class N:
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.add('ShaderNodeOutputMaterial')
    def add(s, kind, **k):
        n = s.t.nodes.new(kind)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def wire(s, a, b): s.t.links.new(a, b)
    def set(s, n, **k):
        for a, v in k.items():
            i = n.inputs[a.replace('_', ' ')]
            if isinstance(v, bpy.types.NodeSocket): s.wire(v, i)
            else: i.default_value = (*[float(x) for x in v], 1) if np.ndim(v) and len(v) == 3 and i.type == 'RGBA' else v
def attr(m, name='col'): return m.add('ShaderNodeAttribute', attribute_name=name).outputs['Color']
def skin(name, color=None, rough=.5, coat=0, bump=0, bscale=40, sss=0, metal=0, spec=.5, sheen=0):
    m = N(name); b = m.add('ShaderNodeBsdfPrincipled'); m.set(b, Base_Color=attr(m) if color is None else color, Roughness=rough, Coat_Weight=coat, Coat_Roughness=.08, Metallic=metal, Specular_IOR_Level=spec, Sheen_Weight=sheen)
    if sss: m.set(b, Subsurface_Weight=sss, Subsurface_Scale=.08); b.inputs['Subsurface Radius'].default_value = (1, .35, .2)
    if bump:
        t = m.add('ShaderNodeTexCoord'); n = m.add('ShaderNodeTexNoise'); m.set(n, Vector=t.outputs['Object'], Scale=bscale, Detail=4.0, Roughness=.6); q = m.add('ShaderNodeBump'); m.set(q, Height=n.outputs['Fac'], Strength=bump, Distance=.02); m.wire(q.outputs['Normal'], b.inputs['Normal'])
    m.wire(b.outputs[0], m.out.inputs['Surface']); return m.m
def cloth(name, a, b=None, weave=60, check=0, line=None, rough=.85, sheen=.4, dots=0, stripe=0):       # tweed, wool, silk, with optional check, stripe or spots
    m = N(name); s = m.add('ShaderNodeBsdfPrincipled'); t = m.add('ShaderNodeTexCoord').outputs['Object']; col = a
    def ramp(src, lo, hi): r = m.add('ShaderNodeMapRange'); m.set(r, Value=src, From_Min=lo, From_Max=hi); r.interpolation_type = 'SMOOTHSTEP'; return r.outputs['Result']
    def mixc(f, x, y):
        k = m.add('ShaderNodeMix', data_type='RGBA'); m.wire(f, k.inputs[0])
        for i, c in ((6, x), (7, y)):
            if isinstance(c, bpy.types.NodeSocket): m.wire(c, k.inputs[i])
            else: k.inputs[i].default_value = (*[float(z) for z in c], 1)
        return k.outputs[2]
    n = m.add('ShaderNodeTexNoise'); m.set(n, Vector=t, Scale=float(weave), Detail=3.0)
    if b is not None: col = mixc(ramp(n.outputs['Fac'], .38, .62), a, b)
    if check:
        for d in ('X', 'Z'):
            w = m.add('ShaderNodeTexWave', bands_direction=d); m.set(w, Vector=t, Scale=float(check)); col = mixc(ramp(w.outputs['Fac'], .9, .97), col, line if line is not None else a)
    if stripe:
        w = m.add('ShaderNodeTexWave', bands_direction='X'); m.set(w, Vector=t, Scale=float(stripe)); col = mixc(ramp(w.outputs['Fac'], .955, .985), col, line)
    if dots:
        q = m.add('ShaderNodeTexVoronoi'); m.set(q, Vector=t, Scale=float(dots), Randomness=0.0); col = mixc(ramp(q.outputs['Distance'], .30, .25), col, line)
    m.set(s, Base_Color=col, Roughness=rough, Sheen_Weight=sheen, Specular_IOR_Level=.3); bump = m.add('ShaderNodeBump'); m.set(bump, Height=n.outputs['Fac'], Strength=.35 if rough > .5 else .08, Distance=.015); m.wire(bump.outputs['Normal'], s.inputs['Normal']); m.wire(s.outputs[0], m.out.inputs['Surface']); return m.m
def metal(name, c='#e0a94a', rough=.18): return skin(name, hexc(c), rough, metal=1)
def glow(name, c, k):
    m = N(name); e = m.add('ShaderNodeEmission'); m.set(e, Color=hexc(c), Strength=float(k)); m.wire(e.outputs[0], m.out.inputs['Surface']); return m.m
class Cells:                                            # irregular patches: scales, scutes, mottled plumage, spots
    def __init__(s, n, lo, hi, seed=1): s.p = np.random.default_rng(seed).uniform(lo, hi, (n, 3)).astype(F); s.t = cKDTree(s.p)
    def __call__(s, p): d, i = s.t.query(p, k=2, workers=-1); return (d[:, 1] - d[:, 0]).astype(F), i[:, 0], d[:, 0].astype(F)
def glass(name):
    m = N(name); a = m.add('ShaderNodeBsdfTransparent'); g = m.add('ShaderNodeBsdfGlossy'); m.set(g, Roughness=.02); f = m.add('ShaderNodeFresnel'); m.set(f, IOR=1.35); k = m.add('ShaderNodeMixShader'); m.wire(f.outputs[0], k.inputs[0]); m.wire(a.outputs[0], k.inputs[1]); m.wire(g.outputs[0], k.inputs[2]); m.wire(k.outputs[0], m.out.inputs['Surface']); return m.m
def hairmat(name, rough=.38, radial=.6, root=.55, tip=1.1, coat=0.0):
    m = N(name); h = m.add('ShaderNodeBsdfHairPrincipled'); h.parametrization = 'COLOR'; i = m.add('ShaderNodeHairInfo').outputs['Intercept']; r = m.add('ShaderNodeMapRange'); m.set(r, Value=i, From_Min=0.0, From_Max=.8, To_Min=root, To_Max=tip)
    x = m.add('ShaderNodeVectorMath', operation='SCALE'); m.wire(attr(m), x.inputs[0]); m.wire(r.outputs[0], x.inputs['Scale']); m.set(h, Color=x.outputs[0], Roughness=rough, Radial_Roughness=radial, Coat=coat, Random_Roughness=.15); m.wire(h.outputs[0], m.out.inputs['Surface']); return m.m
def bandmat(name, stops, rough=.3, radial=.4):            # strands with dark and light bands along their length, like real quills
    m = N(name); h = m.add('ShaderNodeBsdfHairPrincipled'); h.parametrization = 'COLOR'; i = m.add('ShaderNodeHairInfo').outputs['Intercept']; r = m.add('ShaderNodeValToRGB'); m.wire(i, r.inputs[0]); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for k, (p, c) in enumerate(stops): e[k].position = p; e[k].color = (*[float(x) for x in hexc(c)], 1)
    x = m.add('ShaderNodeVectorMath', operation='MULTIPLY'); m.wire(r.outputs[0], x.inputs[0]); m.wire(attr(m), x.inputs[1]); m.set(h, Color=x.outputs[0], Roughness=rough, Radial_Roughness=radial, Random_Roughness=.1); m.wire(h.outputs[0], m.out.inputs['Surface']); return m.m
def eyemat(name, iris='#b5701c', rim='#3a1c08', pupil=.34, size=.62, white='#efe6da', slit=0, glow='#f2b64a'):
    m = N(name); t = m.add('ShaderNodeTexCoord').outputs['Object']; s = m.add('ShaderNodeSeparateXYZ'); m.wire(t, s.inputs[0]); X, Y, Z = s.outputs
    def math_(op, a, b=None, c=None):
        k = m.add('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): m.wire(v, k.inputs[i])
            else: k.inputs[i].default_value = v
        return k.outputs[0]
    r = math_('SQRT', math_('ADD', math_('MULTIPLY', X, X), math_('MULTIPLY', Z, Z))); ang = math_('ARCTAN2', X, Z)                       # looking along -Y
    n = m.add('ShaderNodeTexNoise', noise_dimensions='2D'); cx = m.add('ShaderNodeCombineXYZ'); m.wire(math_('MULTIPLY', ang, 5.0), cx.inputs[0]); m.wire(math_('MULTIPLY', r, 1.6), cx.inputs[1]); m.set(n, Vector=cx.outputs[0], Scale=2.4, Detail=4.0)
    def ramp(v, a, b): q = m.add('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); m.set(q, Value=v, From_Min=a, From_Max=b); return q.outputs[0]
    def mixc(f, a, b):
        k = m.add('ShaderNodeMix', data_type='RGBA'); m.wire(f, k.inputs[0])
        for i, c in ((6, a), (7, b)):
            if isinstance(c, bpy.types.NodeSocket): m.wire(c, k.inputs[i])
            else: k.inputs[i].default_value = (*[float(z) for z in c], 1)
        return k.outputs[2]
    c = mixc(ramp(n.outputs['Fac'], .3, .75), hexc(iris), hexc(glow)); c = mixc(ramp(r, size * .62, size * .98), c, hexc(rim)); c = mixc(ramp(r, size * .98, size * 1.06), c, hexc(white))
    pr = r if not slit else math_('SQRT', math_('ADD', math_('MULTIPLY', math_('MULTIPLY', X, X), slit), math_('MULTIPLY', Z, Z))); c = mixc(ramp(pr, pupil * 1.06, pupil * .94), c, (0.004, .004, .005)); front = ramp(Y, .1, -.1); c = mixc(front, hexc(white), c)
    b = m.add('ShaderNodeBsdfPrincipled'); m.set(b, Base_Color=c, Roughness=.32, Coat_Weight=1.0, Coat_Roughness=.015, Coat_IOR=1.45, Specular_IOR_Level=.4); m.wire(b.outputs[0], m.out.inputs['Surface']); return m.m

# ---- fur
def fur(name, base, mat, parent=None, count=60000, length=.16, color=None, comb=None, lift=.45, density=None, width=.0055, clump=.45, frizz=.12, droop=.0, k=6, clumps=22, bend=.35, seed=1, tipw=.12, jitter=.16, part=None):
    """base = (verts, tris, normals). length, density, color: value or f(points, normals). comb: f(points, normals) -> direction the coat lies in."""
    r = np.random.default_rng(seed); v, t, n = base; a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    if density is not None: area = area * np.clip(density((a + b + c) / 3, unit(n[t].mean(1))), 0, None)
    f = r.choice(len(t), count, p=area / area.sum()); w = r.random((count, 2)).astype(F); o = w.sum(1) > 1; w[o] = 1 - w[o]; u = np.stack([1 - w.sum(1), w[:, 0], w[:, 1]], 1)
    p = (v[t[f]] * u[:, :, None]).sum(1); nn = unit((n[t[f]] * u[:, :, None]).sum(1)); L = (length(p, nn) if callable(length) else np.full(count, length, F)) * (1 + jitter * r.standard_normal(count)).clip(.45, 1.6); keep = L > .006
    p, nn, L = p[keep], nn[keep], L[keep]; m = len(p); d = comb(p, nn) if comb is not None else np.tile(V(0, 0, -1), (m, 1)); d = d - (d * nn).sum(1, keepdims=True) * nn; q = np.linalg.norm(d, axis=1, keepdims=True); d = d / np.maximum(q, .15)
    lf = lift(p, nn)[:, None] if callable(lift) else lift; e = unit(nn * lf + d * (1 - lf * .55) + frizz * r.standard_normal((m, 3))); s = np.linspace(0, 1, k, dtype=F)[None, :, None]
    side = unit(np.cross(nn, d) + 1e-4); P = p[:, None] + (e[:, None] * s + (d * bend - nn * bend * .35 + V(0, 0, -1) * droop + side * (frizz * .8 * r.standard_normal((m, 1))))[:, None] * s * s) * L[:, None, None]
    if clump and clumps:
        g = r.choice(m, max(8, m // clumps), replace=False); idx = cKDTree(p[g]).query(p, workers=-1)[1]; G = P[g][idx] - p[g][idx][:, None]; own = P - p[:, None]; tgt = (p[g][idx][:, None] + G * (L / np.maximum(L[g][idx], 1e-3))[:, None, None].clip(.5, 1.5)); amt = clump * (s ** 1.5) * r.uniform(.55, 1.15, (m, 1, 1)); P = P * (1 - amt) + tgt * amt
    if part is not None:                                # sweep strands aside so something behind them can peep out
        c0, r0, r1, sq, vw = part; mid = V(c0[0], c0[2]) + (P[..., 1:2] - c0[1]) * V(vw[0] / vw[1], vw[2] / vw[1]); q = P[..., [0, 2]] - mid; q = q * V(1, sq); e0 = np.linalg.norm(q, axis=-1, keepdims=True); go = (e0 < r1) & (P[..., 1:2] < c0[1] + .12); q = np.where(go, q / np.maximum(e0, 1e-4) * (r0 + e0 * (1 - r0 / r1)), q); P[..., [0, 2]] = q / V(1, sq) + mid
    C = color(p, nn) if callable(color) else np.tile(color, (m, 1)); C = np.clip(C * (1 + .13 * r.standard_normal((m, 1))) * (1 + .03 * r.standard_normal((m, 3))), .002, 1)
    h = bpy.data.hair_curves.new(name); h.add_curves([k] * m); h.attributes['position'].data.foreach_set('vector', P.astype(F).ravel()); W = width * (1 - (1 - tipw) * s[0, :, 0] ** 1.6); W = (np.tile(W, (m, 1)) * r.uniform(.75, 1.25, (m, 1))).astype(F)
    h.attributes.new('radius', 'FLOAT', 'POINT').data.foreach_set('value', W.ravel()); x = np.ones((m, 4), F); x[:, :3] = C; h.attributes.new('col', 'FLOAT_COLOR', 'CURVE').data.foreach_set('color', x.ravel()); h.materials.append(mat); return link(bpy.data.objects.new(name, h), parent)
def from_point(c, w=(1, 1, 1)): c = V(*c); w = V(*w); return lambda p, n: unit((p - c) * w)

# ---- stage
def stage(res=512, samples=64, key=(1, .84, .66), zoom=1.0, look=(0, 0, 0.02), cam=(0.0, -9.0, .55), rim=(.55, .8, 1.0), warm=1.0):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.max_bounces = 7; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
    try: c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e: print('no denoiser', e)
    s.render.resolution_x = s.render.resolution_y = res; s.render.film_transparent = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Punchy'; s.view_settings.exposure = .55; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.cycles_curves.shape = 'RIBBONS' if hasattr(s, 'cycles_curves') else None
    cd = bpy.data.cameras.new('cam'); cd.lens = 85; cd.sensor_width = 36; o = link(bpy.data.objects.new('cam', cd)); o.location = cam; d = Vector(look) - Vector(cam); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cd.lens = 85 * zoom; s.camera = o
    w = bpy.data.worlds.new('w'); w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.30, .22, .24, 1); b.inputs[1].default_value = .55; s.world = w
    def area(n, loc, size, power, col, at=(0, 0, 0)):
        l = bpy.data.lights.new(n, 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = power; l.color = col; o = link(bpy.data.objects.new(n, l)); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
    area('key', (-3.6, -5.2, 4.6), 2.2, 620 * warm, key); area('fill', (4.8, -5.0, .6), 4.5, 150, (1, .80, .72)); area('rim', (3.9, 4.6, 3.4), 2.2, 900, rim); area('rim2', (-4.4, 4.2, 2.2), 2.0, 520, (1, .62, .34)); area('low', (0, -4.0, -4.2), 3.5, 70, (1, .45, .40))
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def shoot(path): bpy.context.scene.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{path} rendered in {time.time() - t:.0f}s', flush=True)
