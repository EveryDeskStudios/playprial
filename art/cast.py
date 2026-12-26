# The twelve animals of Prial, one function each. Render with:  OUT=renders RES=672 SPP=48 python cast.py fox fox:shut
from wear import *
import os
OUT = os.environ.get('OUT', 'renders'); os.makedirs(OUT, exist_ok=True); RES, SPP = int(os.environ.get('RES', 340)), int(os.environ.get('SPP', 28)); SHOW = {}
def show(f): SHOW[f.__name__] = f; return f
def start(yaw=16, pitch=4, roll=-5, z=0., s=1., x=0., **k): reset(); stage(res=RES, samples=SPP, cam=CAM, look=(0, 0, -.07), zoom=1.17, **k); H = empty('head', (x, 0, z), (pitch, roll, yaw)); H.scale = (s,) * 3; return H
def tile(c, p): return np.tile(c, (len(p), 1)).astype(F)

@show
def fox(closed):                                        # Marisol: you will not read her
    H = start(18, 3, -7, z=-.03, s=.94); O, W, B = hexc('#c24a12'), hexc('#f3e6d4'), hexc('#1a100e'); E = [(-.325, -.565, .10), (.325, -.565, .10)]; r = .158
    def base(p):
        q = mirror(p); d = U(.25, ell(q, (0, .12, .14), (.78, .76, .66)), ell(q, (.42, -.10, -.20), (.38, .46, .34))); d = U(.28, d, cone(q, (0, -.40, -.16), (0, -1.16, -.32), .35, .135)); d = U(.10, d, cone(q, (0, -.35, -.44), (0, -.94, -.475), .25, .085)); d = U(.16, d, ell(q, (.28, -.50, .26), (.22, .16, .09)))
        ear = cone(q, (.45, .10, .52), (.80, .16, 1.42), .36, .03, (1, .52, 1)); ear = cut(.05, ear, cone(q, (.45, -.12, .52), (.79, .02, 1.36), .27, .01, (1, .40, 1))); return U(.10, d, ear)
    head = lambda p: cut(.05, base(p), ball(mirror(p), E[1], r * 1.04)); S = form('head', head, (-1.5, -1.5, -1.2), (1.5, 1.2, 1.7), skin('skin'), H, .03, O * .4)[1:]
    def col(p, n):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; line = -.03 - .20 * smooth(-.4, -1., y) + .20 * smooth(.62, .30, x) * smooth(-.75, -.45, y) * -1 + .10 * smooth(.35, .75, x); white = smooth(.05, -.06, z - line) * smooth(.02, .16, x + .6 * smooth(-.30, -.42, z)); ear = smooth(.62, .82, z) * smooth(.28, .42, x); back = smooth(-.05, .15, n[:, 1])
        c = mix(tile(O, p), W, white); c = mix(c, O * .55, .8 * smooth(.17, .03, np.abs(x - .20 - .25 * (y + 1))) * smooth(-.42, -.6, y) * smooth(-.30, -.12, z)); c = mix(c, W * .92, ear * (1 - back) * smooth(1.25, 1.0, z)); return mix(c, B, np.maximum(ear * back * smooth(.7, .95, z), smooth(1.12, 1.26, z)))
    nr = near(E); L = lambda p, n: (.045 + .14 * smooth(-.8, -.1, p[:, 1]) + .22 * smooth(.35, .72, np.abs(p[:, 0])) * smooth(.12, -.18, p[:, 2]) * smooth(-.6, -.1, p[:, 1])) * np.where(p[:, 2] > .75, .6, 1) * smooth(r * 1.02, r * 2.1, nr(p)) + .013
    fm = hairmat('fur'); fur('fur', S, fm, H, 130000, L, col, from_point((0, -1.3, -.12)), lift=.36, width=.0060, clump=.5)
    eyes(H, E, r, eyemat('eye', '#b8690f', '#331503', .34, .86, '#e6d8c6', slit=2.6, glow='#f7c351'), 34, 40, 15, closed, fm, col, spread=.34, line=.024)
    form('nose', lambda p: U(.05, ell(p, (0, -1.275, -.265), (.118, .080, .076)), ell(p, (0, -1.245, -.325), (.04, .06, .06))), (-.3, -1.5, -.6), (.3, -1.0, 0), skin('nose', hexc('#0c090a'), .25, coat=.9, bump=.25, bscale=60), H, .012)
    smile(H, base, [(0, -.375), (.03, -.415), (.10, -.425), (.20, -.395), (.31, -.325), (.38, -.25)], .017, off=.028); whiskers(H, (.13, -1.08, -.30), 5, .62)
    B_ = torso(.54, 1.22, -2.14, 1.0); S = form('body', B_, LO, HI, skin('bskin'), None, .045, O * .4)[1:]; fur('bfur', S, fm, None, 60000, lambda p, n: .21, lambda p, n: mix(tile(O, p), W, smooth(.60, .36, np.abs(p[:, 0])) * smooth(.2, -.1, p[:, 1])), lambda p, n: tile(V(0, -.1, -1), p), lift=.42, width=.007, clump=.55)
    scarf(cloth('silk', hexc('#0b5a5e'), rough=.34, sheen=.2, dots=7, line=hexc('#f3dda2')), R=.66, r=.17); g = metal('gold')
    for s in (-1, 1): tube('hoop', [V(s * .70 + math.cos(a) * .13, -.12, .50 + math.sin(a) * .15 - .12) for a in np.linspace(0, 2 * math.pi, 26)[:-1]], .020, g, H, 6, None, True)

@show
def badger(closed):                                     # the player's own: tweed and a claret bow tie
    H = start(15, 4, 5); W, B, G = hexc('#f4eee3'), hexc('#141113'), hexc('#77706a'); E = [(-.34, -.60, .08), (.34, -.60, .08)]; r = .128
    def base(p):
        q = mirror(p); d = U(.28, ell(q, (0, .14, .08), (.80, .80, .66)), ell(q, (.40, -.08, -.22), (.42, .50, .38))); d = U(.30, d, cone(q, (0, -.40, -.14), (0, -1.20, -.33), .41, .185)); d = U(.12, d, cone(q, (0, -.35, -.44), (0, -.98, -.50), .28, .12)); ear = ell(q, (.63, .08, .56), (.215, .12, .215)); ear = cut(.05, ear, ell(q, (.63, -.06, .56), (.14, .10, .14))); return U(.09, d, ear)
    head = lambda p: cut(.05, base(p), ball(mirror(p), E[1], r * 1.04)); S = form('head', head, (-1.4, -1.6, -1.2), (1.4, 1.2, 1.1), skin('skin'), H, .03, B * .6)[1:]
    def col(p, n):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; f = smooth(.1, -1.1, y); inner = .185 - .075 * f; outer = .60 - .27 * f; stripe = smooth(inner - .02, inner + .03, x) * smooth(outer + .04, outer - .03, x) * smooth(-.22 - .04 * f, -.12 - .04 * f, z); ear = smooth(.42, .50, z) * smooth(.44, .50, x); c = mix(tile(W, p), B, stripe); c = mix(c, B, ear * smooth(.70, .62, z)); c = mix(c, W, ear * smooth(.64, .72, z)); return mix(c, G, smooth(.25, .55, y) * (1 - ear))
    nr = near(E); L = lambda p, n: (.045 + .12 * smooth(-.9, -.1, p[:, 1]) + .17 * smooth(.40, .75, np.abs(p[:, 0])) * smooth(.12, -.15, p[:, 2]) * smooth(-.6, .1, p[:, 1])) * smooth(r * 1.02, r * 2.2, nr(p)) + .013
    fm = hairmat('fur'); fur('fur', S, fm, H, 125000, L, col, from_point((0, -1.35, -.12)), lift=.36, width=.0062, clump=.45)
    eyes(H, E, r, eyemat('eye', '#6b3510', '#1c0c04', .44, .90, '#d9ccbb', glow='#b56a24'), 48, 46, 6, closed, fm, lambda p, n: tile(B * 1.5, p), spread=.36, line=.018, liner='#3b332f')
    form('nose', lambda p: U(.05, ell(p, (0, -1.355, -.285), (.175, .115, .112)), ell(p, (0, -1.31, -.38), (.06, .08, .08))), (-.4, -1.6, -.6), (.4, -1.0, 0), skin('nose', hexc('#0b090a'), .24, coat=.9, bump=.3, bscale=55), H, .013)
    smile(H, base, [(0, -.42), (.03, -.47), (.11, -.485), (.23, -.455), (.34, -.385), (.41, -.31)], .018, off=.03)
    B_ = torso(.62, 1.36); S = form('body', B_, LO, HI, skin('bskin'), None, .045, G * .4)[1:]; fur('bfur', S, fm, None, 26000, .16, W * .9, lambda p, n: tile(V(0, -.1, -1), p), lift=.4, width=.0065, density=lambda p, n: smooth(-.98, -.86, p[:, 2]))
    wh = cloth('linen', hexc('#f2ece0'), rough=.7, sheen=.2); shirt(B_, wh); collar(B_, wh); coat(B_, cloth('tweed', hexc('#4a3a22'), hexc('#7d6538'), 90, 11, hexc('#b3542a')), w=.52, buttons=metal('brass')); bow(B_, cloth('claret', hexc('#8f1026'), rough=.45, sheen=.3), size=1.1)

@show
def bear(closed):                                       # Bernie: pays to see everything
    H = start(-14, 5, 4, s=.95); O, T, D = hexc('#5a3218'), hexc('#b98652'), hexc('#2a1509'); E = [(-.30, -.655, .13), (.30, -.655, .13)]; r = .128
    def base(p):
        q = mirror(p); d = U(.30, ell(q, (0, .10, .10), (.88, .80, .78)), ell(q, (.42, -.12, -.22), (.44, .48, .40))); d = U(.18, d, ell(q, (0, -.76, -.25), (.40, .42, .31))); d = U(.12, d, ell(q, (0, -.70, -.46), (.28, .32, .17))); d = U(.16, d, ell(q, (.28, -.60, .32), (.22, .16, .09))); ear = ell(q, (.68, .10, .68), (.28, .16, .28)); ear = cut(.06, ear, ell(q, (.67, -.08, .68), (.18, .12, .18))); return U(.12, d, ear)
    head = lambda p: cut(.05, base(p), ball(mirror(p), E[1], r * 1.04)); S = form('head', head, (-1.4, -1.5, -1.1), (1.4, 1.2, 1.3), skin('skin'), H, .03, O * .4)[1:]
    def col(p, n):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; m = smooth(.06, -.05, ell(mirror(p), (0, -.80, -.30), (.38, .40, .31)) - .02); ear = smooth(.52, .62, z) * smooth(.45, .55, x) * smooth(0., -.4, n[:, 1]); c = mix(tile(O, p), T, m); return mix(mix(c, T * .8, .7 * ear), D, .35 * smooth(.2, .6, y))
    nr = near(E); L = lambda p, n: (.055 + .17 * smooth(-.85, -.2, p[:, 1]) + .13 * smooth(.45, .8, np.abs(p[:, 0])) * smooth(.2, -.1, p[:, 2])) * smooth(r * 1.02, r * 2.2, nr(p)) + .014
    fm = hairmat('fur', root=.45); fur('fur', S, fm, H, 125000, L, col, from_point((0, -1.2, -.10)), lift=.50, width=.0068, clump=.62, frizz=.17)
    eyes(H, E, r, eyemat('eye', '#5b2c0d', '#170a03', .46, .92, '#d8c9b6', glow='#a85e1f'), 50, 50, -7, closed, fm, col, spread=.28, line=.018)
    form('nose', lambda p: U(.06, ell(p, (0, -1.165, -.125), (.205, .115, .135)), ell(p, (0, -1.13, -.24), (.06, .08, .10))), (-.4, -1.5, -.5), (.4, -.8, .2), skin('nose', hexc('#0c090a'), .24, coat=.9, bump=.35, bscale=45), H, .013)
    smile(H, base, [(0, -.31), (.02, -.395), (.09, -.435), (.19, -.42), (.28, -.36), (.34, -.29)], .019, off=.03)
    B_ = torso(.66, 1.46); S = form('body', B_, LO, HI, skin('bskin'), None, .045, O * .4)[1:]; fur('bfur', S, fm, None, 26000, .17, O, lambda p, n: tile(V(0, -.1, -1), p), lift=.45, width=.007, density=lambda p, n: smooth(-.98, -.86, p[:, 2]))
    wh = cloth('linen', hexc('#efe4cc'), rough=.7, sheen=.2); shirt(B_, wh); collar(B_, wh); coat(B_, cloth('knit', hexc('#1f4d33'), hexc('#2f6b49'), 70), w=.55, lapel=.12, buttons=skin('horn', hexc('#5a3517'), .3)); bow(B_, cloth('mustard', hexc('#d49a1c'), rough=.6, dots=9, line=hexc('#7a1626')), size=1.1)

@show
def cat(closed):                                        # Dot: folds, folds, then pounces
    H = start(-15, 3, -6); G, W, P = hexc('#5d6674'), hexc('#f5efe6'), hexc('#d99a94'); E = [(-.36, -.655, .08), (.36, -.655, .08)]; r = .205
    def base(p):
        q = mirror(p); d = U(.28, ell(q, (0, .10, .08), (.88, .80, .74)), ell(q, (.45, -.12, -.20), (.42, .46, .38))); d = U(.16, d, cone(q, (0, -.60, .05), (0, -.90, -.13), .17, .085)); d = U(.09, d, ell(q, (.145, -.80, -.275), (.195, .17, .135))); d = U(.10, d, ell(q, (0, -.70, -.43), (.17, .19, .12)))
        ear = cone(q, (.50, .08, .48), (.74, .10, 1.16), .36, .05, (1, .42, 1)); return U(.10, d, cut(.05, ear, cone(q, (.50, -.10, .48), (.73, -.02, 1.08), .26, .02, (1, .36, 1))))
    head = lambda p: cut(.05, base(p), ball(mirror(p), E[1], r * 1.03)); S = form('head', head, (-1.4, -1.4, -1.1), (1.4, 1.2, 1.5), skin('skin'), H, .03, G * .5)[1:]
    def col(p, n):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; blaze = smooth(.10 + .10 * smooth(.3, -.2, z), .02 + .10 * smooth(.3, -.2, z), x) * smooth(.62, .40, z) * smooth(-.35, -.5, y); mz = smooth(.0, -.10, z + .06 + .10 * smooth(.2, .7, x)) * smooth(.72, .55, x); c = mix(tile(G, p), W, np.clip(blaze + mz * smooth(-.1, -.35, y), 0, 1)); ear = smooth(.55, .66, z) * smooth(.34, .42, x) * smooth(.0, -.4, n[:, 1]); st = .5 + .5 * np.sin(x * 21 + 2.2 * np.sin(z * 5)); c = mix(c, G * .42, .75 * smooth(.62, .85, st) * smooth(.30, .42, z) * smooth(-.2, -.45, y) * (1 - blaze) * smooth(.80, .70, z)); return mix(c, P * .9, ear * .75)
    nr = near(E); L = lambda p, n: (.045 + .12 * smooth(-.75, -.1, p[:, 1]) + .12 * smooth(.45, .8, np.abs(p[:, 0])) * smooth(.15, -.15, p[:, 2])) * np.where(p[:, 2] > .72, .6, 1) * smooth(r * 1.02, r * 1.75, nr(p)) + .012
    fm = hairmat('fur'); fur('fur', S, fm, H, 135000, L, col, from_point((0, -1.1, -.12)), lift=.45, width=.0058, clump=.45)
    eyes(H, E, r, eyemat('eye', '#b96a12', '#3a1704', .46, .90, '#e6d8c6', slit=2.2, glow='#ffce55'), 47, 52, 12, closed, fm, col, spread=.30, line=.021)
    form('nose', lambda p: U(.035, ell(p, (0, -.975, -.155), (.082, .05, .042)), ell(p, (0, -.965, -.195), (.04, .045, .04))), (-.2, -1.2, -.4), (.2, -.8, .05), skin('nose', hexc('#c9736f'), .3, coat=.6, sss=.2, bump=.2, bscale=60), H, .01)
    smile(H, base, [(0, -.245), (.012, -.315), (.07, -.362), (.15, -.360), (.22, -.318), (.27, -.26)], .014, '#4a2622', .026); whiskers(H, (.22, -.90, -.27), 5, .66)
    B_ = torso(.62, 1.24); S = form('body', B_, LO, HI, skin('bskin'), None, .045, G * .4)[1:]; fur('bfur', S, fm, None, 64000, .17, lambda p, n: mix(tile(G, p), W, smooth(.62, .40, np.abs(p[:, 0])) * smooth(.2, -.1, p[:, 1])), lambda p, n: tile(V(0, -.1, -1), p), lift=.42, width=.0065, clump=.5); pearls(B_, 23, .080, .13, -.80, .24, rows=2)

@show
def hare(closed):                                       # Desmond: raises on a whim
    H = start(17, 2, 6, z=-.40, s=.90); O, W, B, P = hexc('#a9773a'), hexc('#f3e9d8'), hexc('#17110e'), hexc('#d8a394'); E = [(-.40, -.50, .16), (.40, -.50, .16)]; r = .172
    def base(p):
        q = mirror(p); d = U(.26, ell(q, (0, .10, .10), (.66, .78, .68)), ell(q, (.30, -.22, -.24), (.38, .42, .34))); d = U(.24, d, ell(q, (0, -.70, -.20), (.30, .38, .27))); d = U(.09, d, ell(q, (.115, -.93, -.27), (.155, .14, .125))); d = U(.10, d, ell(q, (0, -.78, -.43), (.16, .20, .11)))
        def seg(a, b, ra, rb, k=.05): e = cone(p, a, b, ra, rb, (1, .45, 1)); return e
        up = U(.10, seg((.26, .12, .55), (.42, .20, 1.25), .17, .235), seg((.42, .20, 1.25), (.50, .24, 1.98), .235, .05)); up = cut(.04, up, U(.1, cone(p, (.28, -.06, .65), (.42, .02, 1.25), .10, .165, (1, .40, 1)), cone(p, (.42, .02, 1.25), (.49, .06, 1.86), .165, .01, (1, .40, 1))))
        dn = U(.12, seg((-.26, .12, .55), (-.50, .16, 1.22), .17, .22), cone(p, (-.50, .14, 1.22), (-.98, -.16, .86), .21, .055, (1, .60, 1))); dn = cut(.04, dn, cone(p, (-.27, -.06, .62), (-.49, -.02, 1.12), .10, .15, (1, .40, 1))); return U(.10, d, np.minimum(up, dn))
    head = lambda p: cut(.05, base(p), ball(mirror(p), E[1], r * 1.03)); S = form('head', head, (-1.4, -1.5, -1.1), (1.2, 1.2, 2.2), skin('skin'), H, .03, O * .45)[1:]; nr = near(E)
    def col(p, n):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; ring = smooth(r * 1.9, r * 1.35, nr(p)); wh = smooth(-.20, -.34, z - .10 * smooth(.2, .5, x)) * smooth(.3, -.1, y); g = Gz(p)[1] % 5 / 4.; c = mix(tile(O, p), O * .45, .55 * (g > .7)); c = mix(c, hexc('#cfa66a'), .5 * (g < .3)); c = mix(c, W, np.clip(ring * .9 + wh, 0, 1)); ear = smooth(.62, .75, z); inn = ear * smooth(-.05, -.45, n[:, 1]) * (p[:, 0] > 0) + ear * smooth(-.2, -.6, n[:, 1]) * (p[:, 0] < 0) * (z < 1.12); c = mix(c, P, inn * .8); return mix(c, B, np.maximum(smooth(1.72, 1.84, z), smooth(-.80, -.88, p[:, 0]) * (z > .6)))
    Gz = Cells(2600, (-1.4, -1.5, -1.1), (1.2, 1.2, 2.2), 4); L = lambda p, n: (.045 + .11 * smooth(-.8, -.1, p[:, 1]) + .10 * smooth(.35, .62, np.abs(p[:, 0])) * smooth(.1, -.2, p[:, 2])) * np.where(p[:, 2] > .8, .55, 1) * smooth(r * 1.02, r * 1.9, nr(p)) + .013
    fm = hairmat('fur'); fur('fur', S, fm, H, 140000, L, col, lambda p, n: np.where((p[:, 2] > .75)[:, None], tile(V(0, 0, 1), p), unit(p - V(0, -1.2, -.12))), lift=.42, width=.0058, clump=.5)
    eyes(H, E, r, eyemat('eye', '#a35f14', '#2c1203', .44, .92, '#e6d8c6', glow='#efae45'), 62, 56, 6, closed, fm, col, spread=.55, line=.020)
    form('nose', lambda p: U(.03, ell(p, (0, -1.065, -.165), (.090, .05, .045)), ell(p, (0, -1.055, -.215), (.03, .04, .05))), (-.2, -1.3, -.4), (.2, -.9, .05), skin('nose', hexc('#b06a63'), .35, coat=.5, sss=.2), H, .01); smile(H, base, [(0, -.26), (.012, -.325), (.06, -.375), (.14, -.375), (.21, -.33), (.26, -.27)], .015, off=.03)
    form('teeth', lambda p: cut(.008, box(p, (0, -.985, -.435), (.082, .022, .085), .018), box(p, (0, -1.0, -.44), (.006, .05, .12), .003)), (-.15, -1.1, -.6), (.15, -.85, -.3), skin('tooth', hexc('#fbf4e2'), .25, coat=.6), H, .008); whiskers(H, (.17, -1.0, -.26), 5, .60)
    B_ = torso(.50, 1.22, -2.20); S = form('body', B_, LO, HI, skin('bskin'), None, .045, O * .4)[1:]; fur('bfur', S, fm, None, 22000, .13, W * .95, lambda p, n: tile(V(0, -.1, -1), p), lift=.4, width=.006, density=lambda p, n: smooth(-1.05, -.92, p[:, 2]))
    wh = cloth('linen', hexc('#f2ece0'), rough=.7, sheen=.2); shirt(B_, wh); collar(B_, wh); coat(B_, cloth('velvet', hexc('#4a1a52'), hexc('#5d2768'), 50, sheen=.9), w=.55, buttons=metal('brass')); bow(B_, cloth('sky', hexc('#1f6f9c'), rough=.5, dots=9, line=hexc('#f6ecd2')), size=1.12, tilt=-8)

@show
def owl(closed):                                        # Priya: counts every card
    H = start(-10, 2, 7, z=-.10, s=1.04); D, M, T, C = hexc('#2f1c10'), hexc('#7a4e28'), hexc('#c79a5e'), hexc('#ecdcb8'); E = [(-.345, -.615, .06), (.345, -.615, .06)]; r = .242
    def base(p):
        q = mirror(p); d = ell(q, (0, .06, .06), (.92, .78, .80)); d = cut(.14, d, ell(q, (.36, -.98, .04), (.42, .34, .44))); d = U(.12, d, cone(q, (0, -.62, .22), (0, -.80, -.12), .11, .10)); return U(.10, d, cone(q, (.44, -.18, .60), (.74, -.10, 1.02), .19, .015, (1, .7, 1)))
    head = lambda p: cut(.03, base(p), ball(mirror(p), E[1], r * 1.02)); S = form('head', head, (-1.3, -1.2, -1.0), (1.3, 1.1, 1.4), skin('skin'), H, .03, D)[1:]; nr = near(E); spots = Cells(420, (-1.6, -1.4, -2.7), (1.6, 1.5, 1.4), 9)
    def mott(p): e, i, d = spots(p); k = (i * 7919) % 10; c = mix(tile(M, p), T, (k < 4) * .85); c = mix(c, D, ((k == 9) | (k == 8)) * .8); return mix(c, D, .55 * smooth(.05, .0, e))
    def col(p, n): d = nr(p) / r; disc = smooth(2.02, 1.86, d) * smooth(-.2, -.35, p[:, 1]); c = mix(mott(p), mix(tile(C, p), M, smooth(1.35, 1.08, d) * .75), disc); c = mix(c, D, .9 * smooth(1.82, 1.94, d) * smooth(2.16, 2.04, d) * smooth(-.2, -.35, p[:, 1])); return mix(c, D, smooth(.80, 1.0, p[:, 2]) * .8)
    def comb(p, n): a = np.linalg.norm(p - V(*E[0]), axis=1) < np.linalg.norm(p - V(*E[1]), axis=1); c = np.where(a[:, None], V(*E[0]), V(*E[1])); near_ = smooth(2.3, 1.7, nr(p) / r)[:, None]; up = smooth(.62, .8, p[:, 2])[:, None]; return unit((unit(p - c) * near_ + unit(p - V(0, -1., .2)) * (1 - near_)) * (1 - up) + V(0, .1, 1) * up)
    fm = hairmat('feather', rough=.5, root=.7, tip=1.05); fur('feathers', S, fm, H, 46000, lambda p, n: (.055 + .115 * smooth(-.7, -.1, p[:, 1]) + .12 * smooth(.7, 1., p[:, 2])) * smooth(r * 1.0, r * 1.5, nr(p)) + .02, col, comb, lift=.20, width=.0135, clump=.70, clumps=12, frizz=.05, k=5, tipw=.30, bend=.2)
    eyes(H, E, r, eyemat('eye', '#dc7f0a', '#5a2200', .46, .97, '#20120a', glow='#ffd23e'), 52, 60, 10, closed, fm, lambda p, n: tile(T, p), spread=.18, line=.024, fw=.009)
    form('beak', lambda p: U(.03, cone(p, (0, -.86, -.08), (0, -1.07, -.23), .105, .055, (.85, 1, 1)), cone(p, (0, -1.07, -.23), (0, -1.06, -.38), .055, .012)), (-.2, -1.25, -.5), (.2, -.7, .1), skin('beak', hexc('#d9a32c'), .28, coat=.7, sss=.1), H, .011); spectacles(H, E, .325, metal('gold', '#e8b551'), wire=.024, fwd=.20)
    B_ = torso(.80, 1.36, -1.96); S = form('body', B_, LO, HI, skin('bskin'), None, .045, D)[1:]; fur('bf', S, fm, None, 26000, .19, lambda p, n: mix(mott(p), C, .5 * smooth(.5, .2, np.abs(p[:, 0])) * smooth(.2, -.2, p[:, 1])), lambda p, n: tile(V(0, -.1, -1), p), lift=.2, width=.015, clump=.7, clumps=12, frizz=.05, k=5, tipw=.3)
    coat(B_, cloth('knit', hexc('#7c1d3f'), hexc('#9b2c52'), 60), w=.62, foot=-1.90, lapel=.15, buttons=metal('brass'), off=.14, neckr=.80)

@show
def mole(closed):                                       # Tam: hates looking at his cards
    H = start(14, 1, -5, z=-.06); K, P = hexc('#352e33'), hexc('#ee9a94'); E = [(-.305, -.640, .13), (.305, -.640, .13)]; r = .122
    def base(p):
        q = mirror(p); d = U(.30, ell(q, (0, .14, .02), (.84, .86, .70)), ell(q, (.36, -.14, -.24), (.42, .48, .34))); d = U(.30, d, cone(q, (0, -.42, -.12), (0, -1.22, -.13), .37, .135)); return U(.10, d, cone(q, (0, -.40, -.38), (0, -.92, -.34), .24, .08))
    head = lambda p: cut(.04, base(p), ball(mirror(p), E[1], r * 1.04)); S = form('head', head, (-1.3, -1.6, -1.1), (1.3, 1.2, .95), skin('skin', rough=.45, sss=.25), H, .03, lambda v, n: mix(tile(K * .8, v), P, smooth(-1.02, -1.18, v[:, 1])))[1:]; nr = near(E)
    fm = hairmat('velvet', rough=.30, radial=.4, root=.55, tip=1.5); L = lambda p, n: (.045 + .055 * smooth(-.9, -.1, p[:, 1])) * smooth(r * 1.05, r * 2.2, nr(p)) * smooth(-1.24, -1.08, p[:, 1]) + .008; kc = lambda p, n: mix(tile(K, p), hexc('#5d5259'), .6 * smooth(.2, .8, p[:, 2]))
    fur('fur', S, fm, H, 190000, L, kc, from_point((0, -1.5, -.05)), lift=.62, width=.0050, clump=.30, clumps=30, frizz=.10); eyes(H, E, r, eyemat('eye', '#5a3012', '#150802', .50, .93, '#d9cbbb', glow='#a8642a'), 54, 54, 4, closed, fm, kc, spread=.35, line=.013, liner='#4a3d3e', lidfur=.02)
    form('nose', lambda p: cut(.02, U(.06, ell(p, (0, -1.345, -.125), (.165, .115, .13)), ell(p, (0, -1.25, -.13), (.13, .12, .12))), np.minimum(ball(mirror(p), (.07, -1.455, -.13), .036), 9)), (-.4, -1.6, -.4), (.4, -1.05, .15), skin('nose', hexc('#e27f7c'), .30, coat=.6, sss=.35, bump=.25, bscale=40), H, .012)
    smile(H, base, [(0, -.30), (.05, -.345), (.13, -.35), (.22, -.31), (.29, -.25)], .015, '#0b0708', .03); whiskers(H, (.11, -1.18, -.17), 4, .40, .0045, '#cfc3c0')
    Hh = empty('hat', (0, .10, .42), (-9, 4, 0)); Hh.parent = H; y = skin('helmet', hexc('#e3a512'), .33, coat=.6, bump=.12, bscale=9)
    form('dome', lambda p: U(.03, I(.04, ell(p, (0, 0, .02), (.80, .90, .60)), -p[:, 2]), np.maximum(np.maximum(np.abs(p[:, 0]) - .055, ell(p, (0, 0, .02), (.84, .94, .645))), -p[:, 2])), (-1, -1.1, -.1), (1, 1.1, .8), y, Hh, .024); form('brim', lambda p: I(.02, np.abs(p[:, 2] + .06 * (p[:, 1] < 0) * p[:, 1] * -0) - .032, (np.hypot(p[:, 0] / .94, (p[:, 1] + .06) / 1.12) - 1) * .95), (-1.1, -1.35, -.15), (1.1, 1.2, .15), y, Hh, .022)
    form('lamp', lambda p: I(.02, np.hypot(p[:, 0], p[:, 2] - .33) - .165, np.abs(p[:, 1] + .84) - .12), (-.3, -1.1, 0), (.3, -.6, .6), metal('steel', '#b9b2a6', .3), Hh, .014); sphere('bulb', (0, -.955, .33), .135, glow('bulb', '#ffd184', 2.4), Hh, 32, (1, .30, 1))
    B_ = torso(.66, 1.30); S = form('body', B_, LO, HI, skin('bskin'), None, .045, K)[1:]; fur('bfur', S, fm, None, 70000, .10, kc, lambda p, n: tile(V(0, -.1, -1), p), lift=.6, width=.0055, clump=.3); scarf(cloth('spots', hexc('#b3151f'), rough=.7, dots=8, line=hexc('#fff3df')), R=.74, r=.17, tilt=16)

@show
def walrus(closed):                                     # Colonel: plays by the book
    H = start(-13, 3, 3, z=.02); S1, S2, S3 = hexc('#7d4f3e'), hexc('#b9836a'), hexc('#4a2a20'); E = [(-.335, -.600, .18), (.335, -.600, .18)]; r = .140; w1 = Cells(900, (-1.6, -1.5, -2.7), (1.6, 1.5, 1.2), 3)
    def base(p):
        q = mirror(p); d = U(.30, ell(q, (0, .14, .12), (.80, .82, .74)), ell(q, (0, .15, -.45), (.92, .80, .50))); d = U(.16, d, ell(q, (0, -.72, .0), (.25, .28, .20))); d = U(.10, d, ell(q, (.275, -.76, -.30), (.36, .33, .31))); d = U(.10, d, ell(q, (0, -.58, -.62), (.30, .32, .18))); d = U(.13, d, ell(q, (.32, -.55, .40), (.24, .17, .085)))
        return cut(.02, d, ell(q, (.085, -1.0, .03), (.045, .08, .026))) + .007 * np.sin(q[:, 2] * 38 + 3 * np.sin(q[:, 0] * 6)) * smooth(-.4, .0, q[:, 1]) + .006 * np.sin(q[:, 0] * 30 + q[:, 2] * 44) * smooth(.30, .5, q[:, 2])
    head = lambda p: cut(.04, base(p), ball(mirror(p), E[1], r * 1.04))
    def tone(v, n): e, i, d = w1(v); c = mix(tile(S1, v), S2, .55 * smooth(.12, .02, ell(mirror(v), (.275, -.80, -.30), (.36, .34, .31)))); return mix(mix(c, S3, .45 * smooth(.05, .0, e)), S2, .25 * ((i * 31) % 7 == 0))
    form('head', head, (-1.3, -1.4, -1.2), (1.3, 1.2, 1.1), skin('hide', rough=.46, coat=.18, bump=.75, bscale=26, sss=.12), H, .024, tone); br = hairmat('bristle', rough=.3, root=.8, tip=1.05)
    Sp = solid(lambda p: I(.02, base(p), ell(mirror(p), (.29, -.90, -.36), (.36, .32, .30))), (-.8, -1.4, -.8), (.8, -.5, .1), .03); fur('bristles', Sp, br, H, 1150, .27, hexc('#efe2c4'), lambda p, n: unit(np.stack([np.sign(p[:, 0]) * .75, np.full(len(p), -.25, F), np.full(len(p), -.8, F)], 1)), lift=.50, width=.0115, clump=.2, clumps=6, frizz=.14, tipw=.30, droop=.22, density=lambda p, n: smooth(-.55, -.75, p[:, 1]))
    Sb = solid(lambda p: ell(mirror(p), (.35, -.640, .465), (.22, .075, .055)), (-.7, -.9, .2), (.7, -.4, .7), .02); fur('brows', Sb, br, H, 2600, .17, hexc('#e6d7b6'), lambda p, n: unit(np.stack([np.sign(p[:, 0]) * 1., np.full(len(p), -.3, F), np.full(len(p), .25, F)], 1)), lift=.4, width=.0085, clump=.5, frizz=.2)
    eyes(H, E, r, eyemat('eye', '#4d2a12', '#160903', .46, .92, '#d8cab6', glow='#a8642c'), 42, 50, -8, closed, None, S1 * .8, skin('lids', rough=.45, bump=.4, bscale=40), spread=.32, line=.015)
    iv = skin('ivory', hexc('#f4ead0'), .22, coat=.8, sss=.15)
    for s in (-1, 1): tube('tusk', [(s * .25, -.86, -.46), (s * .30, -1.06, -.80), (s * .34, -1.12, -1.16), (s * .33, -1.04, -1.58)], .098, iv, H, 8, (1.1, 1, .8, .22))
    g = metal('gold'); spectacles(H, E, .205, g, wire=.024, fwd=.10, only=1); tube('chain', [(.54, -.70, .15), (.70, -.72, -.20), (.86, -.60, -.70), (.95, -.55, -1.15)], .012, g, H, 4)
    B_ = torso(.80, 1.50, -2.10); form('neck', B_, LO, HI, skin('hide2', rough=.5, bump=.6, bscale=24), None, .045, S1); red = cloth('scarlet', hexc('#9d0f1c'), hexc('#b81c28'), 70); coat(B_, red, w=.30, foot=-2.25, lapel=.10, lap=cloth('facing', hexc('#141a33')), buttons=g, off=.11, neckr=.80)
    form('stand', lambda p: I(.02, np.abs(cone(p, (0, .18, -1.35), (0, .12, -.6), .92, .84)) - .035, np.abs(p[:, 2] + 1.10 + .14 * p[:, 1]) - .13), (-1.2, -1.2, -1.6), (1.2, 1.4, -.7), red, None, .025)
    for z in (-.98, -1.22): tube('braid', [V(math.sin(a) * .93, .16 - math.cos(a) * .93, z + .14 * (math.cos(a) * .93 - .16)) for a in np.linspace(-2.2, 2.2, 30)], .024, g, None, 5)
    for s in (-1, 1):
        form('epaulette', lambda p: ell(p, (s * 1.20, .02, -1.50), (.36, .34, .085), rot(0, s * 30, 0)), (s * 1.2 - .5, -.5, -2.0), (s * 1.2 + .5, .5, -1.1), g, None, .02); Se = solid(lambda p: ell(p, (s * 1.30, .0, -1.57), (.32, .36, .05), rot(0, s * 34, 0)), (s * 1.3 - .5, -.5, -2.1), (s * 1.3 + .5, .5, -1.1), .025); fur('fringe', Se, hairmat('goldthread', .2, .3, .9, 1.1), None, 2600, .30, hexc('#d99a22'), lambda p, n: tile(V(0, 0, -1), p), lift=.1, width=.013, clump=.1, frizz=.03, tipw=.9, density=lambda p, n: smooth(.1, -.4, n[:, 2]))

@show
def frog(closed):
    H = start(12, 6, -8, z=-.05); G, Y, D, C = hexc('#3d8f22'), hexc('#a8bf2e'), hexc('#174a17'), hexc('#ebe6b0'); E = [(-.47, -.36, .43), (.47, -.36, .43)]; r = .255; sp = Cells(190, (-1.3, -1.2, -1.), (1.3, 1.2, 1.), 12)
    def base(p):
        q = mirror(p); d = U(.20, ell(q, (0, .02, -.10), (1.0, .80, .56)), ell(q, (0, -.12, -.40), (.93, .74, .34))); d = U(.18, d, ell(q, (0, -.50, -.05), (.62, .42, .32))); d = U(.13, d, ell(q, (.47, -.20, .38), (.315, .33, .31))); x = q[:, 0]; mz = -.30 + .34 * smooth(.30, 1.0, x) ** 1.4; groove = np.maximum(np.abs(q[:, 2] - mz) - .014, q[:, 1] - .10); return cut(.05, cut(.03, d, I(.0, groove, -d - .06)), ell(q, (.12, -.93, .06), (.030, .05, .022)))
    head = lambda p: cut(.03, base(p), ball(mirror(p), E[1], r * 1.01))
    def tone(v, n):
        x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; mz = -.30 + .34 * smooth(.30, 1.0, x) ** 1.4; e, i, d = sp(v); c = mix(tile(G, v), Y, smooth(.18, -.25, z) * .75); c = mix(c, D, .85 * ((i * 13) % 5 == 0) * smooth(.02, .07, e) * smooth(-.12, .05, z)); return mix(c, C, smooth(.02, -.04, z - mz) * smooth(.45, .1, y))
    form('head', head, (-1.3, -1.3, -1.0), (1.3, 1.1, 1.0), skin('wet', rough=.30, coat=.75, bump=.35, bscale=22, sss=.18), H, .022, tone); smile(H, lambda p: base(p), [(0, -.30), (.25, -.30), (.45, -.268), (.66, -.17), (.84, -.03), (.92, .07)], .020, '#12240e', .004)
    eyes(H, E, r, eyemat('eye', '#c98708', '#4a2a00', .30, .93, '#2a3a10', slit=.28, glow='#ffe25a'), 46, 62, 4, closed, None, lambda v, n: mix(tile(G, v), Y, .25), skin('lids', rough=.3, coat=.7, bump=.3, bscale=26), spread=.30, line=.018, liner='#1c3a12', thick=1.09)
    bowler(H, cloth('felt', hexc('#16161c'), rough=.7, sheen=.5), cloth('band', hexc('#6d1030'), rough=.4), c=(.04, .16, .47), s=.80, R=(-10, 10, 0))
    B_ = torso(.66, 1.32); form('body', B_, LO, HI, skin('wet2', rough=.3, coat=.7, bump=.3, bscale=22), None, .045, C); wh = cloth('linen', hexc('#f4eee2'), rough=.7, sheen=.2); shirt(B_, wh); collar(B_, wh); coat(B_, cloth('pinstripe', hexc('#1d2230'), hexc('#262c3c'), 90, stripe=5.2, line=hexc('#8f97ab')), w=.50, buttons=skin('horn', hexc('#15161c'), .25)); tie(B_, cloth('pink', hexc('#d43f6a'), rough=.4, dots=11, line=hexc('#ffe9c9')))

@show
def cow(closed):
    H = start(-12, 5, -4, z=.0, s=.80, x=-.05); O, K, S_ = hexc('#b3530f'), hexc('#e39a4a'), hexc('#d99a86'); E = [(-.400, -.50, .15), (.400, -.50, .15)]; r = .184
    def base(p):
        q = mirror(p); d = U(.26, ell(q, (0, .12, .16), (.68, .74, .62)), cone(q, (0, -.25, .02), (0, -.90, -.40), .50, .37)); d = U(.14, d, ell(q, (0, -1.02, -.42), (.50, .33, .33))); d = U(.12, d, ell(q, (0, -.72, -.62), (.32, .40, .18))); Q = rot(0, 14, 0); ear = ell(q, (.98, .14, .20), (.40, .11, .19), Q); ear = cut(.04, ear, ell(q, (1.0, .02, .20), (.30, .09, .12), Q)); d = U(.12, d, ear); return cut(.05, d, ell(q, (.235, -1.31, -.34), (.105, .10, .070)))
    head = lambda p: cut(.05, base(p), ball(mirror(p), E[1], r * 1.04)); mz = lambda p: smooth(-.84, -.98, p[:, 1]) * smooth(.12, -.06, p[:, 2]); S = form('head', head, (-1.6, -1.5, -1.1), (1.6, 1.2, 1.1), skin('skin', rough=.42, coat=.25, sss=.18, bump=.35, bscale=38), H, .028, lambda v, n: mix(tile(O * .4, v), S_, mz(v)))[1:]; nr = near(E)
    fm = hairmat('hair', root=.55, tip=1.2); hc = lambda p, n: mix(tile(O, p), K, .55 * (np.random.default_rng(3).random(len(p)) > .55)); fur('fur', S, fm, H, 90000, lambda p, n: (.07 + .20 * smooth(-.8, -.1, p[:, 1]) + .16 * smooth(.7, .95, np.abs(p[:, 0]))) * smooth(r * 1.05, r * 2.2, nr(p)) * (1 - .86 * mz(p)) + .012, lambda p, n: mix(hc(p, n), S_, mz(p)), from_point((0, -1.3, .25)), lift=.40, width=.0070, clump=.62, frizz=.18, droop=.25, density=lambda p, n: 1 - .8 * mz(p))
    eyes(H, E, r, eyemat('eye', '#8a4a18', '#1c0b03', .48, .90, '#eadccb', glow='#d58a3a'), 56, 54, 2, closed, fm, O, spread=.5, line=.017)
    top = solid(lambda p: ell(p, (0, .02, .60), (.50, .42, .24)), (-.8, -.6, .2), (.8, .7, 1.0), .03); side = lambda p: smooth(.04, .16, p[:, 0])
    fur('fringe', top, fm, H, 13500, lambda p, n: mix(.92, .47, side(p)) + .22 * smooth(.40, .52, p[:, 0]) - .16 * smooth(.25, .5, -p[:, 0]), hc, lambda p, n: unit(np.stack([p[:, 0] * 1.7 - .10 + .65 * side(p), -.9 + .15 * side(p), np.full(len(p), -.35, F)], 1)), lift=lambda p, n: .42 - .06 * side(p), width=.0085, clump=.80, clumps=110, frizz=.10, droop=.52, k=12, bend=.20, density=lambda p, n: smooth(-.3, .3, n[:, 2] - .5 * n[:, 1]))
    def horn(p):
        q = mirror(p); pts = [(.36, .12, .58, .135), (.72, .06, .68, .125), (1.06, .0, .84, .100), (1.28, -.05, 1.12, .068), (1.36, -.08, 1.46, .018)]; d = np.full(len(p), 9., F)
        for a, b in zip(pts, pts[1:]): d = U(.05, d, cone(q, a[:3], b[:3], a[3], b[3]))
        return d
    form('horns', horn, (-1.6, -.4, .3), (1.6, .5, 1.7), skin('horn', rough=.30, coat=.5, bump=.15, bscale=14), H, .02, lambda v, n: mix(tile(hexc('#efe2c2'), v), hexc('#2a1c14'), smooth(1.0, 1.32, v[:, 2])))
    smile(H, base, [(0, -.62), (.12, -.63), (.27, -.60), (.40, -.52), (.48, -.43)], .018, '#3a1d14', .010); B_ = torso(.66, 1.36); S = form('body', B_, LO, HI, skin('bskin'), None, .045, O * .4)[1:]; fur('bfur', S, fm, None, 42000, .32, hc, lambda p, n: tile(V(0, -.1, -1), p), lift=.35, width=.0085, clump=.65, frizz=.15); scarf(cloth('tartan', hexc('#a3121f'), hexc('#8a0f1b'), 90, 6.5, hexc('#0d3b2a')), R=.76, r=.20, tilt=15)

@show
def hedgehog(closed):
    H = start(16, 3, 6, z=-.04); C, M, D = hexc('#e0bd86'), hexc('#7d5328'), hexc('#2a1a10'); E = [(-.30, -.60, .10), (.30, -.60, .10)]; r = .118
    def base(p):
        q = mirror(p); d = U(.28, ell(q, (0, .14, .04), (.80, .82, .70)), ell(q, (.38, -.14, -.24), (.40, .46, .34))); d = U(.30, d, cone(q, (0, -.42, -.14), (0, -1.14, -.10), .35, .115)); d = U(.10, d, cone(q, (0, -.40, -.40), (0, -.90, -.33), .24, .08)); ear = ell(q, (.60, -.14, .44), (.20, .085, .21)); return U(.07, d, cut(.04, ear, ell(q, (.60, -.24, .44), (.13, .08, .14))))
    head = lambda p: cut(.05, base(p), ball(mirror(p), E[1], r * 1.04)); S = form('head', head, (-1.3, -1.5, -1.1), (1.3, 1.2, 1.0), skin('skin'), H, .03, D)[1:]; nr = near(E); line = lambda p: p[:, 1] * .80 + p[:, 2] * .60 - .06 * np.cos(p[:, 0] * 5)
    col = lambda p, n: mix(mix(tile(C, p), M, .75 * smooth(.30, .05, np.abs(p[:, 0])) * smooth(-.35, .1, p[:, 2] + .1) * smooth(-.2, -.7, p[:, 1])), M * .8, .6 * smooth(r * 2.4, r * 1.4, nr(p)))
    fm = hairmat('fur'); fur('fur', S, fm, H, 90000, lambda p, n: (.045 + .07 * smooth(-.8, -.2, p[:, 1]) + .05 * smooth(.4, .7, np.abs(p[:, 0]))) * smooth(r * 1.04, r * 2.1, nr(p)) + .013, col, from_point((0, -1.25, -.05)), lift=.42, width=.006, clump=.5, density=lambda p, n: smooth(.12, -.02, line(p)) + .02)
    qm = bandmat('quill', [(0, '#170d07'), (.50, '#3b2213'), (.62, '#5a3820'), (.72, '#d2ac74'), (.86, '#ecd3a0'), (.93, '#50321c'), (1, '#24140b')]); far = lambda p: np.linalg.norm(mirror(p) - V(.60, -.14, .44), axis=1) > .24
    fur('under', S, hairmat('dark', root=.5, tip=.9), H, 30000, .16, hexc('#2c1a0e'), lambda p, n: unit(p - V(0, -.9, -.5)), lift=.6, width=.006, clump=.3, density=lambda p, n: smooth(-.02, .06, line(p)) * far(p))
    fur('quills', S, qm, H, 5200, lambda p, n: .26 + .24 * smooth(-.02, .30, line(p)), V(1, 1, 1) * .9, lambda p, n: unit(p - V(0, -1.0, -.55)), lift=.66, width=.0215, clump=0, clumps=0, frizz=.09, tipw=.10, bend=.05, k=8, jitter=.10, density=lambda p, n: smooth(-.04, .04, line(p)) * far(p))
    eyes(H, E, r, eyemat('eye', '#2a150a', '#0d0502', .55, .97, '#1a0f0a', glow='#5e3417'), 58, 56, 4, closed, fm, lambda p, n: tile(M, p), spread=.33, line=.015)
    form('nose', lambda p: ell(p, (0, -1.265, -.075), (.135, .115, .115)), (-.3, -1.5, -.3), (.3, -1.05, .15), skin('nose', hexc('#0c090a'), .22, coat=1., bump=.2, bscale=50), H, .011); smile(H, base, [(0, -.255), (.05, -.300), (.13, -.305), (.22, -.265), (.29, -.20)], .015, off=.03); whiskers(H, (.10, -1.08, -.15), 4, .38, .0045)
    B_ = torso(.62, 1.28); S = form('body', B_, LO, HI, skin('bskin'), None, .045, D)[1:]; fur('bfur', S, fm, None, 40000, .15, C, lambda p, n: tile(V(0, -.1, -1), p), lift=.42, width=.0065, clump=.5); fur('bq', S, qm, None, 3400, .44, V(1, 1, 1) * .9, lambda p, n: tile(V(0, .6, .1), p), lift=.75, width=.020, clump=0, clumps=0, frizz=.12, tipw=.10, k=5, density=lambda p, n: smooth(.62, .85, np.abs(p[:, 0]) + .6 * p[:, 1])); scarf(cloth('wool', hexc('#d9921a'), hexc('#c27a10'), 40, 5.0, hexc('#17405c')), R=.70, r=.20, tilt=15)

@show
def tortoise(closed):                                   # Reg: never been seen to hurry
    H = start(16, 5, -4, z=-.02, s=1.14); A, L_, D = hexc('#7c8a3c'), hexc('#bcc06e'), hexc('#343a1a'); E = [(-.375, -.545, .15), (.375, -.545, .15)]; r = .180; sc = Cells(1500, (-1.1, -1.2, -.9), (1.1, 1.1, 1.0), 5)
    def base(p):
        q = mirror(p); d = U(.26, ell(q, (0, .06, .06), (.72, .84, .60)), ell(q, (0, -.56, -.05), (.47, .42, .37))); d = U(.14, d, ell(q, (.33, -.50, .33), (.23, .17, .085))); j = U(.2, ell(q, (0, -.36, -.40), (.47, .50, .17)), ell(q, (0, .1, -.34), (.62, .66, .30))); d = U(.035, d, j); d = U(.05, d, cone(q, (0, -.90, -.10), (0, -.965, -.28), .10, .03)); return cut(.02, d, ell(q, (.075, -.99, .02), (.022, .05, .018)))
    def head_(p): e, i, _ = sc(p); return cut(.04, base(p) - .010 * smooth(.0, .045, e) * smooth(-.15, .35, p[:, 2] + .5 * p[:, 1]), ball(mirror(p), E[1], r * 1.03))
    def tone(v, n): e, i, _ = sc(v); c = mix(tile(A, v), L_, .25 + .5 * ((i * 37) % 11 / 10.)); c = mix(c, D, (.20 + .55 * smooth(-.1, .4, v[:, 2] + .5 * v[:, 1])) * smooth(.032, .0, e)); c = mix(c, hexc('#ddd190'), .75 * smooth(-.10, -.30, v[:, 2])); return mix(c, D, .5 * smooth(-.88, -.98, v[:, 1]) * smooth(-.1, -.2, v[:, 2]))
    form('head', head_, (-1.1, -1.3, -.9), (1.1, 1.1, 1.0), skin('hide', rough=.42, coat=.25, bump=.35, bscale=40, sss=.10), H, .020, tone); smile(H, base, [(0, -.265), (.10, -.250), (.24, -.215), (.37, -.165), (.47, -.095), (.53, -.03)], .016, '#1f1c0d', .012)
    eyes(H, E, r, eyemat('eye', '#7a4a14', '#241304', .46, .90, '#e6dcb8', glow='#d9a23f'), 40, 52, -7, closed, None, lambda v, n: mix(tile(A, v), L_, .45), skin('lids', rough=.45, coat=.2, bump=.5, bscale=60), spread=.55, line=.014, liner='#26230f', thick=1.12); tw = cloth('herring', hexc('#5b4a37'), hexc('#8b765a'), 100, 13, hexc('#3b2f22')); flatcap(H, tw, c=(0, .12, .50), s=.86, R=(-15, 7, 0))
    B0 = torso(.56, 1.26); B_ = lambda p: B0(p) + .020 * np.sin(p[:, 2] * 34) * smooth(-1.2, -.9, p[:, 2]); form('neck', B_, LO, HI, skin('hide2', rough=.5, bump=.4, bscale=34), None, .035, lambda v, n: mix(tile(A, v), L_, .3 + .4 * np.sin(v[:, 2] * 34)))
    th, rows = [], ((0, 1), (.62, 6), (1.18, 10)); P = []
    for t, k in rows:
        for a in np.linspace(0, 2 * math.pi, k + 1)[:-1]: P.append((math.sin(t) * math.sin(a + t) * 1.62, 1.15 - .1, -1.05 + math.sin(t) * math.cos(a + t) * 1.36))
    K = cKDTree(np.array(P)[:, [0, 2]])
    def cell(p): d, i = K.query(p[:, [0, 2]], k=2, workers=-1); return (d[:, 1] - d[:, 0]).astype(F), i[:, 0], d[:, 0].astype(F)
    def shell(p): e, _, d = cell(p); return ell(p, (0, 1.10, -1.05), (1.60, .95, 1.34)) - .055 * smooth(0, .10, e) - .035 * smooth(.45, .0, d)
    def stone(v, n): e, _, d = cell(v); c = mix(tile(hexc('#c98f35'), v), hexc('#5a3212'), smooth(.36, .06, d)); return mix(c, hexc('#23140a'), smooth(.055, .0, e))
    form('shell', shell, (-1.9, -.2, -2.7), (1.9, 2.3, .6), skin('shell', rough=.28, coat=.8, bump=.2, bscale=16), None, .035, stone)
    wh = cloth('linen', hexc('#f1e8d2'), rough=.7, sheen=.2); shirt(B0, wh); collar(B0, wh); coat(B0, cloth('moss', hexc('#28402c'), hexc('#3a5a3e'), 90, 10, hexc('#6f6a35')), w=.52, buttons=skin('horn', hexc('#5a3517'), .3)); tie(B0, cloth('knit', hexc('#8c2b1c'), hexc('#a63b27'), 80, rough=.8))

def eyebox(pad=2.3):                                     # the part of the picture that a blink changes
    from bpy_extras.object_utils import world_to_camera_view as see
    sc = bpy.context.scene; bpy.context.view_layer.update(); P = []
    for H, c, r in EYES:
        for dx in (-1, 1):
            for dz in (-1, 1): v = see(sc, sc.camera, H.matrix_world @ Vector((float(c[0] + dx * r * pad), float(c[1] - r), float(c[2] + dz * r * pad)))); P.append((v.x, v.y))
    P = np.clip(np.array(P), 0, 1); return P[:, 0].min(), P[:, 1].min(), P[:, 0].max(), P[:, 1].max()
if __name__ == '__main__':
    import json
    for a in sys.argv[1:]:
        n, _, k = a.partition(':'); SHOW[n](k == 'shut'); b = eyebox(); json.dump([float(x) for x in b], open(f'{OUT}/{n}.json', 'w'))
        if k: R = bpy.context.scene.render; R.use_border = True; R.border_min_x, R.border_min_y, R.border_max_x, R.border_max_y = b
        shoot(f'{OUT}/{n}{"_shut" if k else ""}.png')
