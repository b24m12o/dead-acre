# The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE.
# Makes what the ground is made of (src/render/ground.js draws it): five surfaces that repeat without a seam (dead
# grass, asphalt, concrete, gravel, dirt), each a colour against its own average and a height; and a sheet of things
# that lie on it, modelled and seen at the game's own tilt (heaps of broken concrete, clumps of dead grass), each a
# colour and a height, with its normals worked out from the model. Everything here is made from nothing: no pictures
# from anywhere else. Writes assets/ground_*.<hash>.avif and assets/pack.json.
#   python3 tools/ground/build.py [--look DIR]     then npm run build. Needs numpy, scipy, opencv, Pillow with AVIF
import hashlib, io, json, math, os, sys
import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
AS = os.path.join(ROOT, 'assets')
N = 1024  # a surface's side in pixels: 256 units of street (12.8 m), 4 px to the unit
rng = np.random.default_rng(9147300)

# ---- noise that wraps round -------------------------------------------------------------------------------------
_fx = np.fft.fftfreq(N)[:, None] * N
_fy = np.fft.fftfreq(N)[None, :] * N
_FR = np.sqrt(_fx**2 + _fy**2)
def spec(beta, lo=1, hi=N, seed=None):
    r = np.random.default_rng(seed) if seed is not None else rng
    f = np.maximum(_FR, 1e-3) ** (-beta / 2) * (_FR >= lo) * (_FR <= hi)
    z = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * f).real
    return z / z.std()
def blur(a, s): return gaussian_filter(a, s, mode='wrap')
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def cells(cell, jitter=0.9, warp=0.0):
    # Voronoi, wrapped: nearest cell's index, distance to it, and how far to the border with the next
    g = int(round(N / cell)); c = N / g
    p = (np.stack(np.meshgrid(np.arange(g), np.arange(g), indexing='ij'), -1).reshape(-1, 2) + 0.5 + (rng.random((g * g, 2)) - 0.5) * jitter) * c
    k = len(p)
    P = np.concatenate([p + [i * N, j * N] for i in (0, -1, 1) for j in (0, -1, 1)])
    y, x = np.meshgrid(np.arange(N) + 0.5, np.arange(N) + 0.5, indexing='ij')
    if warp: x, y = x + spec(2.4, 4, 60) * warp, y + spec(2.4, 4, 60) * warp
    d, i = cKDTree(P).query(np.stack([y, x], -1).reshape(-1, 2), k=2, workers=-1)
    a, b = P[i[:, 0]], P[i[:, 1]]
    q = np.stack([y, x], -1).reshape(-1, 2)
    edge = ((q - (a + b) / 2) * (a - b)).sum(1) / np.maximum(np.linalg.norm(a - b, axis=1), 1e-6)
    return (i[:, 0] % k).reshape(N, N), d[:, 0].reshape(N, N), edge.reshape(N, N), k
def mix(a, b, t): return a * (1 - t[..., None]) + b * t[..., None]
def rgb(*c): return np.array(c, float)

# ---- the five surfaces: albedo (sRGB, 0..1) and height ---------------------------------------------------------
def asphalt():
    i, d, e, k = cells(4.4, 1.0, 1.0)
    tone = rng.random(k)[i]
    stone = blur(sstep(-0.2, 1.3, e) * (rng.random(k) * 0.7 + 0.3)[i], 0.55)  # the chippings, just proud of the binder
    worn = sstep(-0.9, 1.6, spec(2.6, 1, 14))               # where wheels took the binder off and the stone shows
    v = 0.31 + 0.022 * spec(2.4, 1, 20) + 0.022 * spec(0.9, 40, 400) + 0.030 * spec(0.2, 180, 512)
    v = v + stone * (tone - 0.42) * (0.10 + 0.13 * worn)
    v = v + blur(np.where(tone > 0.988, 0.10, 0.0) * sstep(0, 1.0, e), 0.5)  # a pale mineral here and there
    fi, fd, fe, fk = cells(44, 1.0, 2.2)                    # where it has given way: crazed into plates
    bad = sstep(1.95, 2.5, spec(3.0, 1, 7)) * 0.8  # (a little of it: the same patch of it is easy to know again)
    cr = (1 - sstep(0.3, 1.8, fe)) * bad
    li, ld, le, lk = cells(330, 1.0, 7.0)                   # and a few long hairlines
    cr = np.maximum(cr, (1 - sstep(0.2, 1.3, le)) * sstep(0.0, 0.6, spec(2.2, 2, 9)) * 0.75)
    v = v * (1 - 0.6 * cr)
    a = v[..., None] * rgb(0.99, 1.0, 1.02) + (0.006 * spec(2.0, 2, 30))[..., None] * rgb(1, 0.6, 0.1)
    h = 0.42 * stone + 0.10 * spec(2.4, 2, 40) + 0.06 * spec(0.2, 180, 512) - 1.3 * cr
    return a, h
def concrete():
    v = 0.52 + 0.035 * spec(2.4, 1, 20) + 0.022 * spec(1.2, 20, 200) + 0.03 * spec(0.3, 160, 512)
    i, d, e, k = cells(9, 1.0)
    pit = (rng.random(k)[i] > 0.8) * (1 - sstep(0.8, 2.3, d))
    ag = (rng.random(k)[i] > 0.62) * (1 - sstep(1.2, 2.6, d)) * sstep(0.2, 1.4, spec(2.4, 1, 12))  # worn down to its stone
    li, ld, le, lk = cells(300, 1.0, 6.0)
    cr = (1 - sstep(0.25, 1.35, le)) * sstep(0.1, 0.7, spec(2.2, 1, 10))
    grime = sstep(0.2, 2.2, spec(2.8, 2, 40))
    v = v * (1 - 0.3 * pit) + ag * 0.05
    v = v * (1 - 0.55 * cr) * (1 - 0.2 * grime)
    a = v[..., None] * rgb(1.02, 1.0, 0.955) - grime[..., None] * rgb(0.0, 0.008, 0.02)
    h = 0.10 * spec(1.6, 8, 200) + 0.06 * spec(0.4, 160, 512) - 0.7 * pit + 0.25 * ag - 1.2 * cr
    return a, h
def soil(dry=0.5):
    i, d, e, k = cells(12, 1.0, 1.5)
    r = rng.random(k)
    peb = (r[i] > 0.72) * (1 - sstep(1.2 + 3 * (r[i] - 0.72) / 0.28, 2.2 + 3.4 * (r[i] - 0.72) / 0.28, d))
    j, d2, e2, k2 = cells(5, 1.0)
    grit = (rng.random(k2)[j] > 0.6) * (1 - sstep(0.6, 1.6, d2))
    lump = spec(1.9, 10, 200)
    v = 0.33 + 0.05 * spec(2.6, 1, 20) + 0.035 * lump + 0.02 * spec(0.4, 160, 512)
    fi, fd, fe, fk = cells(34, 1.0, 4.0)                    # dried mud, cracked where it lay wet
    cr = (1 - sstep(0.3, 2.2, fe)) * sstep(0.75, 1.5, spec(2.8, 1, 8))
    v = v * (1 - 0.5 * cr)
    a = v[..., None] * rgb(1.16, 1.0, 0.78)
    pc = (0.31 + 0.15 * rng.random(k))[i]
    a = mix(a, pc[..., None] * rgb(1.04, 1.0, 0.93), peb)
    a = mix(a, a * 0 + (0.29 + 0.15 * rng.random(k2))[j][..., None] * rgb(1.05, 1.0, 0.9), grit * 0.7)
    h = 0.28 * lump + 0.9 * peb * sstep(4.5, 0, d) + 0.35 * grit - 0.9 * cr + 0.2 * spec(2.4, 2, 20)
    return a, h
def gravel():
    a, h = soil()
    a = a * 0.8; h = h * 0.3
    for cell, keep, lift in ((4.2, 0.2, 0.3), (6.5, 0.4, 0.6), (9.5, 0.62, 1.0), (15, 0.9, 1.5)):  # small stones, then bigger on them
        i, d, e, k = cells(cell, 1.0, cell * 0.16)
        r = rng.random(k); on = r[i] > keep
        s = blur(sstep(0.2, 1.2, np.minimum(e, cell * 0.62 - d)) * on, 0.5)  # (rounded off: no nearer a corner than its own radius)
        dome = sstep(0, cell * 0.42, e) * on
        tone = (0.27 + 0.27 * rng.random(k))[i]; warm = (rng.random(k) - 0.4)[i]
        c = tone[..., None] * (rgb(1.0, 0.985, 0.95) + warm[..., None] * rgb(0.10, 0.02, -0.08))
        c = c * (0.8 + 0.2 * dome[..., None]) * (1 + 0.05 * spec(0.8, 60, 512)[..., None])
        a = mix(a * (1 - 0.35 * np.clip(blur(s, 1.4) - s, 0, 1))[..., None], c, s)
        h = h * (1 - s) + s * (lift + 0.8 * dome)
    return a, h
def grass():
    a, h = soil()
    # (the soil between the blades in their own hue: against the grass's average its brown came out violet)
    a = a.mean(-1, keepdims=True) * rgb(1.02, 0.98, 0.66) * 0.70; h = h * 0.25
    dens = sstep(-1.1, 0.7, spec(2.4, 1, 14)); lean = spec(2.8, 1, 5) * 0.9 - 1.2
    img = (np.clip(a, 0, 1) * 255).astype(np.uint8).copy(); hi = h.astype(np.float32).copy()
    pal = [rgb(150, 136, 88), rgb(128, 118, 74), rgb(108, 104, 62), rgb(92, 94, 54), rgb(166, 150, 104), rgb(84, 74, 50)]
    n = 0
    M = 1  # blades as short curved strokes, dark at the root, pale at the tip, laid over each other from the ground up
    for layer in range(5):
        for _ in range(9000):
            x, y = rng.random(2) * N
            if rng.random() > dens[int(y), int(x)] * 0.92 + 0.05: continue
            L = rng.uniform(9, 25) * (0.75 + layer * 0.09); g = lean[int(y), int(x)] + rng.normal(0, 0.95); b = rng.normal(0, 0.55)
            c = pal[rng.integers(len(pal))] * rng.uniform(0.72, 1.05) * (0.62 + 0.085 * layer)
            pts = [(x, y)]
            for q in range(4): pts.append((pts[-1][0] + math.cos(g) * L / 4, pts[-1][1] + math.sin(g) * L / 4)); g += b / 4
            for ox in ((0,) if 30 < x < N - 30 else (0, N, -N)):
                for oy in ((0,) if 30 < y < N - 30 else (0, N, -N)):
                    for q in range(4):
                        p, r = pts[q], pts[q + 1]
                        P = (int((p[0] + ox) * 16), int((p[1] + oy) * 16)); R = (int((r[0] + ox) * 16), int((r[1] + oy) * 16))
                        k = 0.64 + 0.11 * q; w = 2 if q < 2 else 1
                        cv2.line(img, P, R, tuple(float(v * k) for v in c), w, cv2.LINE_AA, 4)
                        cv2.line(hi, P, R, float(0.35 + layer * 0.26 + q * 0.12), w, cv2.LINE_AA, 4)
    return img / 255.0, hi.astype(float)

# ---- things that lie on it: triangles seen from the game's tilt, deepest first by a height buffer ---------------
TILT, PX = 0.45, 6  # px to the unit
class Sheet:
    def __init__(s, w, h, ox, oy, ss=2, px=PX, tilt=TILT):
        s.px = px; s.tilt = tilt; s.k = px * ss; s.ss = ss; s.W, s.H = w * s.k, h * s.k; s.ox, s.oy = ox * s.k, oy * s.k
        s.z = np.full((s.H, s.W), -1e9); s.n = np.zeros((s.H, s.W, 3)); s.c = np.zeros((s.H, s.W, 3))
    def tri(s, p, col, nrm=None):
        p = np.asarray(p, float)
        n = np.cross(p[1] - p[0], p[2] - p[0])
        if nrm is None:
            l = np.linalg.norm(n)
            if l < 1e-9: return
            n = n / l
            if n[2] + s.tilt * n[1] < 0: n = -n if s.two else None
            if n is None: return
        else: n = nrm
        X = p[:, 0] * s.k + s.ox; Y = (p[:, 1] - s.tilt * p[:, 2]) * s.k + s.oy; Z = p[:, 2]
        x0, x1 = max(0, int(X.min())), min(s.W - 1, int(X.max()) + 1); y0, y1 = max(0, int(Y.min())), min(s.H - 1, int(Y.max()) + 1)
        if x1 < x0 or y1 < y0: return
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        den = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2])
        if abs(den) < 1e-9: return
        a = ((Y[1] - Y[2]) * (gx - X[2]) + (X[2] - X[1]) * (gy - Y[2])) / den
        b = ((Y[2] - Y[0]) * (gx - X[2]) + (X[0] - X[2]) * (gy - Y[2])) / den
        c = 1 - a - b
        z = a * Z[0] + b * Z[1] + c * Z[2]
        m = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6) & (z > s.z[y0:y1 + 1, x0:x1 + 1])
        s.z[y0:y1 + 1, x0:x1 + 1][m] = z[m]; s.n[y0:y1 + 1, x0:x1 + 1][m] = n; s.c[y0:y1 + 1, x0:x1 + 1][m] = col
    two = False
    def out(s, noise=0.10, ao=1.0):
        a = (s.z > -1e8).astype(float); z = np.where(a > 0, s.z, 0)
        near = gaussian_filter(z, 1.1 * s.k) / 1.0; near2 = gaussian_filter(z, 0.35 * s.k)
        occ = np.clip((near - z) * 0.16 + (near2 - z) * 0.22, 0, 0.62) * ao
        g = np.random.default_rng(5).standard_normal((s.H, s.W))
        g = gaussian_filter(g, 0.9) * 1.6 + gaussian_filter(g, 4) * 5 + gaussian_filter(g, 14) * 12
        c = s.c * (1 - occ)[..., None] * (1 + noise * np.clip(g, -2, 2))[..., None]
        k = s.ss
        def dn(q): return q.reshape(s.H // k, k, s.W // k, k, -1).mean((1, 3))
        A = dn(a[..., None])[..., 0]
        w = np.maximum(A, 1e-6)[..., None]
        C = dn(c * a[..., None]) / w; Nn = dn(s.n * a[..., None]) / w
        return np.clip(C, 0, 1), Nn, A
def block(sh, cx, cy, cz, L, W, T, yaw, pitch, roll, col, side):
    # a slab of broken concrete: a ragged polygon with a thickness
    m = rng.integers(5, 8); t = np.sort((np.arange(m) + rng.uniform(-0.28, 0.28, m)) / m * 2 * np.pi)
    q = np.maximum(np.abs(np.cos(t)), np.abs(np.sin(t))); r = 1 / q * rng.uniform(0.78, 1.0, m)
    top = np.stack([np.cos(t) * r * L / 2, np.sin(t) * r * W / 2, np.full(m, T / 2)], 1)
    bot = top * [rng.uniform(0.9, 1.06), rng.uniform(0.9, 1.06), -1]; top[:, 2] += rng.uniform(-0.09, 0.09, m) * T
    cyw, syw, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    Rm = np.array([[cyw, -syw, 0], [syw, cyw, 0], [0, 0, 1]]) @ np.array([[cp, 0, sp], [0, 1, 0], [-sp, 0, cp]]) @ np.array([[1, 0, 0], [0, cr, -sr], [0, sr, cr]])
    f = lambda v: v @ Rm.T + [cx, cy, cz]
    top, bot = f(top), f(bot); mt, mb = top.mean(0), bot.mean(0)
    for i in range(m):
        j = (i + 1) % m
        sh.tri([mt, top[i], top[j]], col); sh.tri([mb, bot[j], bot[i]], side)
        e = side * rng.uniform(0.85, 1.12); sh.tri([top[i], bot[i], bot[j]], e); sh.tri([top[i], bot[j], top[j]], e)
def rod(sh, p0, a, el, L, bend, col, r=0.19):
    p = np.array(p0, float)
    for _ in range(7):
        d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); q = p + d * L / 7
        s = np.array([-d[1], d[0], 0]); s = s / max(1e-6, np.linalg.norm(s)) * r; u = np.cross(d, s)
        for w0, w1 in ((s, u), (u, -s), (-s, -u), (-u, s)):
            sh.tri([p + w0, q + w0, q + w1], col); sh.tri([p + w0, q + w1, p + w1], col)
        p = q; el -= bend / 7; a += rng.uniform(-0.12, 0.12)
def ztop(sh, x, y, r):
    # how high the heap already is about here
    i, j = int((y) * sh.k + sh.oy), int(x * sh.k + sh.ox); q = int(r * sh.k)
    s = sh.z[max(0, i - q):i + q, max(0, j - q):j + q]; s = s[s > -1e8]
    return float(np.percentile(s, 60)) if s.size else 0.0
def rubble(R, tall):
    sh = Sheet(72, 72, 36, 42)
    # the dust and grit it all sits in: a low mound with a ragged foot, worked out a pixel at a time
    gx, gy = np.meshgrid((np.arange(sh.W) + 0.5 - sh.ox) / sh.k, (np.arange(sh.H) + 0.5 - sh.oy) / sh.k)
    ph = rng.uniform(0, 6.28, 3); t = np.arctan2(gy, gx); nz = lambda q: gaussian_filter(rng.standard_normal((sh.H, sh.W)), q * sh.k) * q * sh.k * 3.5
    f1, f2, f3 = nz(2.6), nz(0.6), nz(0.12)
    e = R * (1 + 0.09 * np.sin(3 * t + ph[0]) + 0.06 * np.sin(5 * t + ph[1]) + 0.10 * np.clip(f1, -2, 2) + 0.07 * np.clip(f2, -2, 2) + 0.05 * np.clip(f3, -2, 2))
    u = np.clip(np.hypot(gx, gy * 1.1) / e, 0, 2); z = np.where(u < 1, tall * 0.5 * (1 - u**1.7), 0) + 0.22 * f2 + 0.10 * f3
    m = u < 1; sh.z[m] = z[m]
    dy, dx = np.gradient(gaussian_filter(z, 1.0), 1 / sh.k); n = np.stack([-dx, -dy, np.ones_like(z)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); sh.n[m] = n[m]
    sh.c[m] = (rgb(0.355, 0.33, 0.29) * (1 + 0.10 * np.clip(f1, -2, 2) + 0.09 * np.clip(f2, -2, 2) + 0.10 * np.clip(f3, -2, 2))[..., None])[m]
    for lay, cnt, lo, hi in ((0, 110, 0.7, 2.6), (1, 9, 8, 13), (2, 26, 2.2, 5.5), (3, 4, 7, 11), (4, 40, 0.8, 2.4)):
        for _ in range(cnt):
            r = R * (rng.random() ** 0.6) * (1.12 if lay in (0, 4) else 0.66); t = rng.uniform(0, 6.283)
            x, y = math.cos(t) * r, math.sin(t) * r * 0.92; L = rng.uniform(lo, hi)
            T = max(0.8, min(3.4, L * rng.uniform(0.26, 0.5))) if L > 4 else L * rng.uniform(0.5, 0.9)
            z = max(0.0, ztop(sh, x, y, L * 0.3)) + T * 0.35
            brick = rng.random() < 0.20 and L < 6
            v = rng.uniform(0.44, 0.60)
            col = rgb(0.44, 0.255, 0.20) * rng.uniform(0.8, 1.15) if brick else v * rgb(1.02, 1.0, 0.95)
            if brick: L, W, T = 3.8, 1.9, 1.5
            else: W = L * rng.uniform(0.62, 0.95)
            tl = 0.48 if lay in (1, 3) else 0.7
            block(sh, x, y, z, L, W, T, rng.uniform(0, 6.28), rng.uniform(-tl, tl), rng.uniform(-tl, tl), col, col * 0.86)
    for _ in range(rng.integers(3, 6)):
        t = rng.uniform(0, 6.28); r = R * rng.uniform(0.1, 0.5); x, y = math.cos(t) * r, math.sin(t) * r
        rod(sh, (x, y, max(0, ztop(sh, x, y, 1) - 0.5)), rng.uniform(0, 6.28), rng.uniform(0.2, 1.0), rng.uniform(9, 17), rng.uniform(-0.2, 1.4), rgb(0.30, 0.19, 0.13) * rng.uniform(0.8, 1.2))
    return sh.out(0.09)
def clump(n, L0, L1, sp, pal, w=0.34):
    sh = Sheet(30, 30, 15, 22, 3); sh.two = True
    for _ in range(n):
        t = rng.uniform(0, 6.283); r = sp * math.sqrt(rng.random()); x, y = math.cos(t) * r, math.sin(t) * r * 0.8
        a = t + rng.normal(0, 0.8); el = rng.uniform(0.75, 1.5); L = rng.uniform(L0, L1); bend = rng.uniform(0.5, 1.9); S = 6
        c = pal[rng.integers(len(pal))] / 255 * rng.uniform(0.75, 1.15)
        p = np.array([x, y, 0.0]); ww = w * rng.uniform(0.7, 1.25); s = np.array([-math.sin(a), math.cos(a), 0])
        for q in range(S):
            d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); nx = p + d * L / S
            nx[2] = max(nx[2], 0.15); w0, w1 = ww * (1 - q / S) ** 0.7, ww * (1 - (q + 1) / S) ** 0.7
            nn = np.cross(d, s); nn = nn if nn[2] > 0 else -nn; nn = nn * 0.7 + np.array([0, 0, 0.5]); nn /= np.linalg.norm(nn)
            k = c * (0.42 + 0.62 * (q + 0.5) / S)
            sh.tri([p - s * w0, p + s * w0, nx + s * w1], k, nn); sh.tri([p - s * w0, nx + s * w1, nx - s * w1], k, nn)
            p = nx; el -= bend / S * (1 + q * 0.18)
    return sh.out(0.05, 0.5)

def tree(seed):
    # a dead tree: a bole, limbs, branches and twigs, each a tapering tube that wanders a little. The same tree three
    # ways: all of it, the foot of its bole (it stands among the people; the rest is over their heads), and from straight
    # above, for its shadow
    g = np.random.default_rng(seed); segs = []
    def limb(p, a, el, L, r0, r1, lv):
        n = max(3, int(L / (4.5 if lv < 2 else 3.2))); d0 = 0
        for q in range(n):
            d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); e = p + d * L / n
            segs.append((p, e, r0 + (r1 - r0) * q / n, r0 + (r1 - r0) * (q + 1) / n)); p = e; u = (q + 1) / n
            a += g.normal(0, 0.10 + 0.07 * lv); el = min(1.35, el + g.normal(0.02, 0.09 + 0.03 * lv))
            if lv < 4 and u > (0.42 if lv == 0 else 0.22) and g.random() < (0.95, 0.72, 0.62, 0.42)[lv]:
                side = 1 if (q + lv) % 2 else -1; f = 1 - 0.5 * u
                rr = (r0 + (r1 - r0) * u) * g.uniform(0.5, 0.72)
                limb(p, a + side * g.uniform(0.5, 1.15) + (g.uniform(-2, 2) if lv == 0 else 0), max(-0.1, el - g.uniform(0.1, 0.6) - (0.45 if lv == 0 else 0)), L * g.uniform(0.42, 0.7) * f * (1.05 if lv == 0 else 1), max(0.16, rr), 0.12, lv + 1)
    limb(np.array([0.0, 0.0, -1.0]), g.uniform(0, 6.28), 1.45, 78, 3.0, 0.7, 0)
    for _ in range(6):  # the roots, where they go into the ground
        a = g.uniform(0, 6.28); segs.append((np.array([0, 0, 3.4]), np.array([math.cos(a) * 6.5, math.sin(a) * 5.5, -0.4]), 1.7, 0.4))
    def draw(sh, zmax=1e9):
        for p, e, r0, r1 in segs:
            if p[2] > zmax: continue
            d = e - p; d = d / np.linalg.norm(d); x = np.cross(d, [0, 0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0, 0]); x /= np.linalg.norm(x); y = np.cross(d, x)
            m = 8 if r0 > 1.2 else 5 if r0 > 0.4 else 3; w = [(math.cos(t) * x + math.sin(t) * y) for t in np.arange(m) / m * 2 * np.pi]
            c = rgb(0.335, 0.30, 0.265) * (0.8 + 0.25 * min(1, p[2] / 70))
            for i in range(m):
                A, B = w[i], w[(i + 1) % m]; nn = A + B; nn = nn / np.linalg.norm(nn)
                if nn[2] + sh.tilt * nn[1] < -0.1: continue
                k = c * g.uniform(0.86, 1.1)
                sh.tri([p + A * r0, e + A * r1, e + B * r1], k, nn); sh.tri([p + A * r0, e + B * r1, p + B * r0], k, nn)
        return sh.out(0.12, 0.6)
    return draw(Sheet(150, 140, 75, 112, 2, 4)), draw(Sheet(30, 30, 15, 24, 2, 6), 26), draw(Sheet(150, 150, 75, 75, 2, 2, 0.0))
def main():
    look = sys.argv[sys.argv.index('--look') + 1] if '--look' in sys.argv else None
    A, H = [], []
    for nm, f in (('grass', grass), ('asphalt', asphalt), ('concrete', concrete), ('gravel', gravel), ('dirt', soil)):
        a, h = f(); a = np.clip(a, 0.01, 1)
        A.append(np.clip(a / a.mean((0, 1)) * 0.45, 0, 1))  # against its own average: 0.45 is "as the map has it"
        h = h - blur(h, 60); lo, hi = np.percentile(h, [0.3, 99.7]); H.append(np.clip((h - lo) / (hi - lo), 0, 1))
        print(nm, 'done', flush=True)
    A, H = np.concatenate(A), np.concatenate(H)
    straw = [rgb(158, 142, 92), rgb(134, 122, 76), rgb(112, 106, 64), rgb(96, 96, 56), rgb(174, 156, 108)]
    dead = [rgb(140, 120, 82), rgb(116, 100, 70), rgb(96, 84, 58), rgb(160, 140, 100)]
    items = [('rub%d' % i, rubble(22 + i % 2 * 2, 9 + i * 1.3)) for i in range(4)]
    specs = [(70, 6, 11, 4.0, straw), (95, 5, 9, 5.5, straw), (50, 8, 13, 3.0, dead), (110, 4, 7, 6.5, straw), (60, 5, 10, 4.0, dead), (34, 9, 14, 2.2, straw), (120, 3, 6, 7.0, dead), (80, 6, 12, 5.0, straw)]
    items += [('tuft%d' % i, clump(*s)) for i, s in enumerate(specs)]
    pxs = {}
    for i in range(3):
        for nm, k, q in zip(('tree', 'bole', 'tsh'), (4, 6, 2), tree(410 + i * 7)): items.append((nm + str(i), q)); pxs[nm + str(i)] = k
        print('tree', i, flush=True)
    items.sort(key=lambda q: -q[1][2].shape[0])
    SW, pos, x, y, rh = 1816, {}, 2, 2, 0
    for nm, (c, n, al) in items:
        h, w = al.shape
        if x + w + 2 > SW: x, y, rh = 2, y + rh + 4, 0
        pos[nm] = [x, y, w, h] + ([pxs[nm]] if nm in pxs else []); x += w + 4; rh = max(rh, h)
    SH = y + rh + 2
    C = np.zeros((SH, SW, 4)); Q = np.zeros((SH, SW, 3)); Q[..., :2] = 0.5
    for nm, (c, n, al) in items:
        px, py, w, h = pos[nm][:4]
        # colour carried out past the edge, so the edge doesn't go dark when it's drawn smaller
        m = al > 0.02; cc = c.copy(); mm = m.astype(float)
        for _ in range(6):
            b = np.stack([gaussian_filter(cc[..., k] * mm, 1) for k in range(3)], -1); bw = gaussian_filter(mm, 1); g = (mm < 0.5) & (bw > 1e-3)
            cc[g] = b[g] / bw[g][:, None]; mm[g] = 1
        C[py:py + h, px:px + w, :3] = cc; C[py:py + h, px:px + w, 3] = al
        l = np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
        Q[py:py + h, px:px + w, :2] = np.where(al[..., None] > 0.02, n[..., :2] / l * 0.5 + 0.5, 0.5)
    u8 = lambda q: (np.clip(q, 0, 1) * 255 + 0.5).astype(np.uint8)
    if look:
        os.makedirs(look, exist_ok=True)
        Image.fromarray(u8(A)).save(os.path.join(look, 'mat.png')); Image.fromarray(u8(H)).save(os.path.join(look, 'math.png'))
        bg = np.full((SH, SW, 3), 0.3); Image.fromarray(u8(bg * (1 - C[..., 3:]) + C[..., :3] * C[..., 3:])).save(os.path.join(look, 'things.png')); Image.fromarray(u8(Q)).save(os.path.join(look, 'thingsn.png'))
    def enc(im, q):
        b = io.BytesIO(); im.save(b, format='AVIF', speed=6, quality=q); return b.getvalue()
    out = {'m': enc(Image.fromarray(u8(A)), 62), 'h': enc(Image.fromarray(u8(H)), 60), 't': enc(Image.fromarray(u8(C), 'RGBA'), 72), 'n': enc(Image.fromarray(u8(Q)), 72)}
    pk = json.load(open(os.path.join(AS, 'pack.json')))
    for v in (pk.get('ground') or {}).values():
        if isinstance(v, str) and os.path.exists(os.path.join(AS, v)): os.remove(os.path.join(AS, v))
    G = {'pos': pos, 'px': PX}
    for k, b in out.items():
        f = 'ground_%s.%s.avif' % (k, hashlib.sha256(b).hexdigest()[:8]); open(os.path.join(AS, f), 'wb').write(b); G[k] = f; print(f, len(b))
    pk['ground'] = G
    pk['v'] = hashlib.sha256((json.dumps(G) + pk['bake']['a'] + pk['vox']['file'] + pk['vox2']['file'] + pk['gun']['file'] + pk['mus']['file']).encode()).hexdigest()[:8]
    open(os.path.join(AS, 'pack.json'), 'w').write(json.dumps(pk, separators=(',', ':')))
if __name__ == '__main__': main()
