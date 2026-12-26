# Eyes with real lids, mouths that follow the face, and the wardrobe.
from kit import *
CAM = (0.0, -9.0, .55)
def grad(f, p, e=.01): return unit(np.stack([f(p + V(*(e * np.eye(3)[i]))) - f(p - V(*(e * np.eye(3)[i]))) for i in range(3)], 1))
def on(f, pts, off=0., it=14):
    p = np.array(pts, F)
    for _ in range(it): p = p - ((f(p) - off)[:, None] * grad(f, p)).astype(F)
    return p
def front(f, xz, off=0.):                               # drop points on to a surface as seen from the front
    p = np.array([(x, -2.4, z) for x, z in xz], F)
    for _ in range(90): p[:, 1] += np.clip(f(p) - off, -.2, .4) * .85
    return p
EYES = []
def eyes(H, E, r, mat, up=45, lo=45, tilt=8, closed=False, fm=None, col=None, lidskin=None, liner='#140b0a', lidfur=.035, spread=.25, thick=1.10, line=.017, look=None, seed=5, fw=.005, shut=-24, brow=0):
    bpy.context.view_layer.update(); inv = H.matrix_world.inverted(); cam = np.array(inv @ Vector(look or CAM), F); lm = skin('liner', hexc(liner), .4); ls = lidskin or skin('lidskin')
    if closed: up, lo = shut, -shut
    EYES[:] = [(H, V(*c), r) for c in E]
    for c in E:
        c = V(*c); s = 1. if c[0] > 0 else -1.; g = unit(cam - c); y = -g; x = unit(np.cross(y, V(0, 0, 1))); z = np.cross(x, y); sphere('eye', c, r, mat, H, R=np.stack([x, y, z], 1))
        f = unit(V(s * spread, -1, 0)); lat = unit(V(1, s * spread, 0)); uz = V(0, 0, 1); t = math.radians(tilt); la = lat * math.cos(t) + uz * math.sin(t) * s; u = uz * math.cos(t) - lat * math.sin(t) * s; R = r * thick
        a, b = math.radians(up), math.radians(lo); mu = u * math.cos(a) - f * math.sin(a); ml = -u * math.cos(b) - f * math.sin(b); eu = f * math.cos(a) + u * math.sin(a); el = f * math.cos(b) - u * math.sin(b)
        def lid(p):
            q = p - c; d = np.linalg.norm(q, axis=1); top = I(.012, d - R * 1.02, -(q @ mu)); bot = I(.012, d - R, -(q @ ml)); return cut(0, np.minimum(top, bot), d - r * .99)
        v, tr, n = solid(lid, c - R * 1.15, c + R * 1.15, r / 13); cc = col(v, n) if callable(col) else np.tile(col if col is not None else hexc('#3a2418'), (len(v), 1)); mesh('lid', v, tr, ls, H, cc * .8)
        if fm and lidfur: fur('lidfur', (v, tr, n), fm, H, 3600, lidfur, col, lambda p, n: unit(p - (c + f * r * 1.6)), lift=.30, density=lambda p, n: smooth(-.15, .15, ((p - c) @ f) / R) * smooth(.99, 1.03, np.linalg.norm(p - c, axis=1) / r) , width=fw, clump=.25, k=4, seed=seed)
        th = np.radians(np.linspace(4, 176, 26)); tp = np.clip(np.sin(th) * 2.4, .25, 1)
        for e, w in ((eu, line), (el, line * .75)):
            if closed and e is el: continue
            tube('liner', [c + (la * math.cos(k) + e * math.sin(k)) * R * 1.015 for k in th], w * (1.25 if closed else 1), lm, H, 4, tp)
def near(E): return lambda p: np.min([np.linalg.norm(p - V(*c), axis=1) for c in E], axis=0)
def smile(H, f, half, r=.014, c='#1c0d0b', off=.012, both=True):
    m = skin('mouth', hexc(c), .5)
    for s in ((-1, 1) if both else (1,)): tube('mouth', front(f, [(s * x, z) for x, z in half], off), r, m, H, 4, np.linspace(1, .35, len(half)))
def whiskers(H, at, n=5, L=.6, r=.0052, c='#f5efe6', droop=.12, up=.05, seed=3):
    g = np.random.default_rng(seed); m = skin('whisker', hexc(c), .3)
    for s in (-1, 1):
        for i in range(n): a = V(s * at[0], at[1] + i * .03, at[2] - i * .025); k = L * g.uniform(.8, 1.1); tube('w', [a, a + V(s * .45 * k, -.06 + i * .04, up - i * .035), a + V(s * k, .10 + i * .06, up - droop * .6 - i * .07)], r, m, H, 2, (1, .7, .12))

# ---- body and clothes (body faces the viewer; heads turn on it)
def torso(neck=.60, w=1.36, z=-2.12, h=1.02, y=.28, deep=.82): return lambda p: U(.36, ell(p, (0, y, z), (w, deep, h)), cone(p, (0, y - .06, -.35), (0, y, -1.5), neck, neck * 1.22))
LO, HI = (-1.75, -1.2, -2.7), (1.75, 1.5, -.3)
def vee(w=.62, foot=-1.98): return lambda p: np.maximum(np.abs(p[:, 0]) * .85 - (p[:, 2] - foot) * w * .85, p[:, 1] - .30)
def shirt(B, mat, off=.03): form('shirt', lambda p: B(p) - off, LO, (HI[0], HI[1], -.86), mat, None, .04)
def coat(B, mat, lap=None, w=.62, foot=-1.98, off=.10, lapel=.17, neckz=-1.02, neckr=.66, buttons=None, step=.03):
    v = vee(w, foot); hole = lambda p: cone(p, (0, .16, -1.22), (0, .10, -.2), neckr, neckr * 1.3)
    form('coat', lambda p: cut(.03, cut(.03, B(p) - off, v(p)), hole(p)), LO, HI, mat, None, step)
    if lapel: form('lapel', lambda p: cut(.02, I(.02, B(p) - off - .055, np.maximum(np.abs(v(p) - lapel * .5) - lapel * .5, p[:, 1] - .15)), hole(p)), LO, HI, lap or mat, None, step)
    if buttons is not None:
        for z in (-1.86, -2.08): sphere('button', front(lambda p: B(p) - off - (.05 if lapel else 0), [(0 if not lapel else .0, z)], .015)[0], .05, buttons, seg=24, scale=(1, .5, 1))
def collar(B, mat, off=.055, tip=(.33, -1.34), wide=.44):
    tri = lambda p: np.max([-(np.abs(p[:, 0]) - .015), (np.abs(p[:, 0]) - wide), p[:, 2] + .93 + .10 * np.abs(p[:, 0]), -(p[:, 2] + 1.08 + (np.abs(p[:, 0]) / tip[0]) * (abs(tip[1]) - 1.08)) * .8, p[:, 1] - .05], axis=0)
    form('collar', lambda p: I(.02, np.maximum(B(p) - off - .07, -(B(p) - off)), tri(p)), (-.7, -1.2, -1.6), (.7, .4, -.8), mat, None, .018)
    form('band', lambda p: I(.02, np.maximum(B(p) - off - .035, -(B(p) - off + .06)), np.abs(p[:, 2] + 1.0 + .05 * p[:, 1]) - .095), (-1, -1.2, -1.3), (1, 1.4, -.8), mat, None, .025)
def bow(B, mat, z=-1.12, size=1., off=.13, tilt=0):
    c = front(B, [(0, z)], off)[0]; R = rot(0, tilt, 0)
    def f(p):
        q = mirror(((p - c) @ R) / size); a = cone(q, (.05, 0, 0), (.36, .015, .0), .05, .185, (1, .55, 1)); a = I(.03, a, q[:, 0] - .43 + .10 * np.abs(q[:, 2])); a = a + .012 * np.sin(q[:, 2] * 34) * smooth(.36, .08, q[:, 0]); return U(.02, a, box(q, (0, -.02, 0), (.075, .075, .085), .04)) * size
    form('bow', f, c - .62 * size, c + .62 * size, mat, None, .014)
def tie(B, mat, z=-1.08, off=.075):
    def f(p):
        d = B(p) - off; x, zz = np.abs(p[:, 0]), p[:, 2]; k = x - (.085 + .05 * smooth(z - .16, z + .02, zz)); knot = np.max([k, np.abs(zz - (z - .07)) - .10, p[:, 1]], axis=0); bl = np.max([x - (.075 + .115 * smooth(z - .15, z - .95, zz)), zz - (z - .13), p[:, 1]], axis=0); return np.minimum(I(.03, np.abs(d - .035) - .05, knot), I(.02, np.abs(d - .005) - .03, bl))
    form('tie', f, (-.4, -1.3, -2.6), (.4, .3, -.85), mat, None, .016)
def scarf(mat, R=.70, r=.205, c=(0, .16, -1.06), tilt=14, knot=True, ends=True, flat=.82):          # wound twice, pleated, tied at the front
    M1, M2 = rot(tilt + 5, 3, 0), rot(tilt - 6, -5, 0)
    def ring(p, M, RR, rr, dz, ph):
        q = (p - V(*c) - V(0, 0, dz)) @ M; an = np.arctan2(q[:, 0], q[:, 1]); t = np.arctan2(q[:, 2] / flat, np.hypot(q[:, 0], q[:, 1] * 1.05) - RR)
        return np.hypot(np.hypot(q[:, 0], q[:, 1] * 1.05) - RR, q[:, 2] / flat) - rr - .013 * np.sin(5 * t + an * 3 + ph) - .008 * np.sin(9 * t - an * 5 + ph * 2) - .010 * np.sin(an * 4 + ph)
    def f(p):
        d = U(.018, ring(p, M1, R, r * .86, .085, 0.), ring(p, M2, R + .055, r * .84, -.095, 2.1))
        if knot: k = V(.24, -.95, -1.24); q = p - k; an = np.arctan2(q[:, 0], q[:, 2]); d = U(.025, d, ell(p, k, (.185, .135, .155), rot(0, 18, 0)) - .010 * np.sin(an * 7))
        if ends:
            for e, wd, s in (((.46, -.84, -1.95), .17, 24), ((.10, -.96, -1.88), .15, 27)): d = U(.02, d, cone(p, (.24, -.95, -1.30), e, .085, wd, (1, .42, 1)) - .013 * np.sin((p[:, 0] - .24 + .25 * (p[:, 2] + 1.3) * (1 if e[0] < .2 else -1)) * s * 1.6))
        return d
    form('scarf', f, (-1.25, -1.4, -2.2), (1.25, 1.3, -.6), mat, None, .021)
def pearls(B, n=27, r=.072, off=.20, z=-1.02, drop=.40, c='#fff3e6', rows=1):
    m = skin('pearl', hexc(c), .16, coat=1, sss=.1)
    for k in range(rows):
        th = np.radians(np.linspace(-108, 108, n + 3 * k)); P = on(B, [(math.sin(a) * .85, .15 - math.cos(a) * .85, z - (drop + .22 * k) * max(0, math.cos(a)) ** 1.5) for a in th], off)
        for p in P: sphere('pearl', p, r, m, seg=24)
def spectacles(H, E, r, mat, lens=True, wire=.018, fwd=.10, side=True, only=None):
    P = [V(*c) + V(0, -fwd, 0) for c in E]; g = glass('lens')
    for i, c in enumerate(P):
        if only is not None and i != only: continue
        s = 1 if c[0] > 0 else -1; R = rot(90, 0, 0) ; tube('rim', [c + V(math.cos(a) * r, .10 * r * abs(math.cos(a)), math.sin(a) * r) for a in np.linspace(0, 2 * math.pi, 40)[:-1]], wire, mat, H, 6, None, True)
        if lens: sphere('lens', c + V(0, .02, 0), r * .98, g, H, 48, (1, .10, 1))
        if side and only is None: tube('arm', [c + V(s * r, .06, .02), c + V(s * (r + .16), .45, .05), c + V(s * (r + .10), .95, .06)], wire * .8, mat, H, 4)
    if only is None: a, b = P; tube('bridge', [a + V(r * .96, .02, .04), (a + b) / 2 + V(0, -.05, .11), b + V(-r * .96, .02, .04)], wire, mat, H, 5)
def flatcap(H, mat, c=(0, .06, .60), s=1., R=(-6, 5, 0)):
    G = empty('cap', c, R); G.parent = H; G.scale = (s,) * 3
    def crown(p):
        q = p.copy(); q[:, 2] = q[:, 2] + .16 * smooth(-.2, -.95, q[:, 1]) - .05 * smooth(.0, .9, q[:, 1]); d = I(.10, ell(q, (0, .02, -.02), (.92, 1.0, .40)), -(q[:, 2] + .06)); return d + .006 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 8) * smooth(.1, .6, np.hypot(p[:, 0], p[:, 1]))
    form('crown', crown, (-1.1, -1.2, -.35), (1.1, 1.2, .6), mat, G, .026)
    def peak(p): q = p.copy(); q[:, 2] = q[:, 2] + .30 * q[:, 0] ** 2 + .30 * (q[:, 1] + .75) * -1 * .35; return I(.02, ell(q, (0, -.70, -.11), (.66, .52, .075)), p[:, 1] + .45)
    form('peak', peak, (-.8, -1.4, -.6), (.8, -.3, .3), mat, G, .02); sphere('btn', (0, .02, .385), .06, mat, G, 24, (1, 1, .55)); return G
def bowler(H, felt, band, c=(0, .05, .62), s=1., R=(-8, 9, 0)):
    G = empty('bowler', c, R); G.parent = H; G.scale = (s,) * 3
    form('dome', lambda p: I(.05, ell(p, (0, 0, .10), (.56, .64, .54)), -(p[:, 2])), (-.8, -.9, -.2), (.8, .9, .8), felt, G, .022)
    def brim(p): q = p.copy(); q[:, 2] = q[:, 2] - .42 * q[:, 0] ** 2 + .10 * q[:, 1] ** 2; e = np.hypot(q[:, 0] / .80, q[:, 1] / .92); d = I(.03, np.abs(q[:, 2]) - .030, (e - 1) * .8); return U(.03, d, np.hypot((e - 1) * .84, q[:, 2]) - .045)
    form('brim', brim, (-1, -1.1, -.3), (1, 1.1, .5), felt, G, .02); form('ribbon', lambda p: I(.01, ell(p, (0, 0, .10), (.585, .665, .565)), np.abs(p[:, 2] - .115) - .075), (-.8, -.9, -.1), (.8, .9, .4), band, G, .018); return G
