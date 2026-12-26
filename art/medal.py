# Sets each rendered animal in a brass medallion: coloured lamplit backdrop, ears and hats breaking out over the rim.
import sys, os, json, numpy as np, cv2
SRC, DST, S = os.environ.get('OUT', 'renders'), os.environ.get('DST', '../www/img'), int(os.environ.get('SIZE', 448)); os.makedirs(DST, exist_ok=True); K = 2; N = S * K; F = np.float32
CX, CY, RO, RI = .5, .555, .415, .372
#        backdrop light, dark      line below which the body stays inside the rim
CAST = dict(badger=('#5d9a55', '#0f2f1a', .42), tortoise=('#9a5fb4', '#2a1238', .40), cat=('#cf4f7c', '#450f28', .42), hare=('#2aa275', '#07302a', .42), owl=('#3f68c4', '#0d1a45', .42), mole=('#35b0ad', '#083a42', .40),
            walrus=('#d6a340', '#4d2c08', .42), bear=('#c8473f', '#3d0a12', .42), fox=('#6455c0', '#191240', .42), frog=('#ef8748', '#6a1f12', .44), cow=('#5aa9d8', '#123a5a', .515), hedgehog=('#94ad45', '#28360d', .42))
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], F) / 255
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
Y, X = np.mgrid[0:N, 0:N].astype(F); X = (X + .5) / N; Y = (Y + .5) / N; DX, DY = X - CX, Y - CY; RHO = np.hypot(DX, DY); px = 1. / N
def disc(r, soft=1.): return np.clip((r - RHO) / (px * soft) + .5, 0, 1)
def blur(a, s): k = 4; b = cv2.resize(a, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(b, (0, 0), s * N / k), (N, N), interpolation=cv2.INTER_LINEAR)
def ring():                                             # a turned brass bead, lit from the upper left like the animals
    w = (RO - RI) / 2; u = np.clip((RHO - (RO + RI) / 2) / w, -1, 1); c, s = DX / np.maximum(RHO, 1e-6), DY / np.maximum(RHO, 1e-6); groove = np.exp(-((u + .42) / .10) ** 2); un = np.clip(u * .96 - .9 * groove * np.sign(u + .42) * -.35, -1, 1); nz = np.sqrt(np.maximum(1 - un * un, 0)); nx, ny = un * c, un * s
    l = np.array([-.52, -.66, .54]); d = nx * l[0] + ny * l[1] + nz * l[2]; ry = 2 * nz * ny; v = .20 + .52 * np.clip(d, 0, 1) + .22 * smooth(.1, -.9, ry) + .10 * np.cos(np.arctan2(DY, DX) * 2 + 1.2) - .16 * smooth(.2, 1, ry) - .20 * groove; sp = np.clip(d, 0, 1) ** 26 * .95 + np.clip(nx * .6 + ny * .5 + nz * .62, 0, 1) ** 30 * .28
    stops = np.array([0, .25, .5, .75, 1.]); pal = np.stack([hexc(h) for h in ('#1e0f04', '#6b431a', '#b8832f', '#efc766', '#fff0c0')]); col = np.stack([np.interp(v, stops, pal[:, i]) for i in range(3)], 2) + sp[..., None] * np.array([1, .93, .74]); return np.clip(col, 0, 1).astype(F), (disc(RO) * (1 - disc(RI))).astype(F)
RING, RA = ring()
def backdrop(light, dark, seed):
    r = np.random.default_rng(seed); a, b = hexc(light), hexc(dark); t = smooth(.10, .60, np.hypot(DX + .10, DY + .13)); c = a * (1 - t[..., None]) + b * t[..., None]; lamp = np.clip(a * 1.25 + .22, 0, 1); warm = np.array([1, .78, .45], F)
    for i in range(9):                                  # lamps, out of focus
        an = r.uniform(-2.9, -.2); q = r.uniform(.12, .34); rad = r.uniform(.022, .062); x, y = CX + math_cos(an) * q, CY + math_sin(an) * q * .95; m = np.hypot(X - x, Y - y); disk = smooth(rad, rad * .90, m); edge = np.exp(-((m - rad * .92) / (rad * .10)) ** 2); k = r.uniform(.14, .32); c = c + (disk * k + edge * k * .35)[..., None] * (warm if i % 3 else lamp)
    c = c * (1 - .42 * smooth(RI * .80, RI * 1.02, RHO))[..., None]; return np.clip(c, 0, 1).astype(F)
from math import cos as math_cos, sin as math_sin
def load(p):
    i = cv2.imread(p, cv2.IMREAD_UNCHANGED); i = i.astype(F) / 255; i[..., :3] = i[..., 2::-1] * i[..., 3:]; return i          # RGB, premultiplied
def fit(i): return np.clip(cv2.resize(i, (N, N), interpolation=cv2.INTER_CUBIC if i.shape[0] < N else cv2.INTER_AREA), 0, 1)
def over(d, da, c, a): return d * (1 - a[..., None]) + c, da * (1 - a) + a          # c premultiplied
def medal(img, name, seed):
    light, dark, cutoff = CAST[name]; inside = disc((RI + RO) / 2, 2.); free = smooth(cutoff + .012, cutoff - .012, Y); img = img * np.maximum(inside, free)[..., None]; A = img[..., 3]
    out, oa = np.zeros((N, N, 3), F), np.zeros((N, N), F); sh = blur(np.roll(disc(RO), int(.014 * N), 0), .012) * .55; out, oa = over(out, oa, np.zeros_like(out), sh)
    c = backdrop(light, dark, seed); d = disc((RI + RO) / 2); out, oa = over(out, oa, c * d[..., None], d); back = RA * smooth(cutoff + .06, cutoff - .02, Y)
    out, oa = over(out, oa, RING * RA[..., None], RA); s2 = blur(np.roll(np.roll(A, int(.018 * N), 0), int(.012 * N), 1), .020); out, oa = over(out, oa, np.zeros_like(out), s2 * .52 * np.maximum(disc(RO), .45)); out, oa = over(out, oa, img[..., :3], A)
    lo = 1 - smooth(cutoff + .02, cutoff - .02, Y); fr = blur(RA * lo, .006) * disc((RI + RO) / 2) * .55; out, oa = over(out, oa, np.zeros_like(out), fr * A); f = RA * lo; out, oa = over(out, oa, RING * f[..., None], f); return np.dstack([out, oa])
def save(i, path, q=84):
    i = cv2.resize(i, (S, S), interpolation=cv2.INTER_AREA); a = i[..., 3:]; rgb = np.where(a > .002, i[..., :3] / np.maximum(a, .002), 0); o = np.dstack([np.clip(rgb, 0, 1), a]); from PIL import Image
    Image.fromarray((o * 255 + .5).astype(np.uint8), 'RGBA').save(path, quality=q, method=6, alpha_quality=88); return os.path.getsize(path)
if __name__ == '__main__':
    tot = 0
    for n in sys.argv[1:] or CAST:
        seed = list(CAST).index(n) + 3; a = load(f'{SRC}/{n}.png'); m = medal(fit(a), n, seed); z = [save(m, f'{DST}/{n}.webp')]
        if os.path.exists(f'{SRC}/{n}_shut.png'):
            b = load(f'{SRC}/{n}_shut.png'); x0, y0, x1, y1 = json.load(open(f'{SRC}/{n}.json')); h = b.shape[0]; box = np.zeros(b.shape[:2], F); q = max(2, round(h * .006)); box[int((1 - y1) * h) + q:int((1 - y0) * h) - q, int(x0 * h) + q:int(x1 * h) - q] = 1
            a = a if a.shape == b.shape else cv2.resize(a, (h, h), interpolation=cv2.INTER_AREA); j = np.where(box[..., None] > 0, b, a); g = cv2.erode(box, np.ones((3, 3)), iterations=max(2, round(h * .010))); g = np.clip(cv2.GaussianBlur(g, (0, 0), h * .006), 0, 1); d = medal(fit(j), n, seed); g = np.clip(cv2.resize(g, (N, N)), 0, 1); d = d * g[..., None]; z.append(save(d, f'{DST}/{n}-shut.webp', 80))
        tot += sum(z); print(n, z)
    print('total KB', tot // 1024)
