"""像素风舞台：480×270 世界像素，逐像素/矩形绘制 + Bayer 抖动光影。"""
import numpy as np
from px_lib import Canvas, hexc, BAYER, load_rgb

FLOOR_Y = 204
CHAIR = dict(x=236, seat=196)
TABLE = dict(x=300, top=186)
RADIO = dict(x=272, y=168, w=22, h=18)
TV = dict(x=297, y=156, w=38, h=30)
SCREEN = dict(x=302, y=161, w=24, h=18)
CITY_TV = load_rgb('assets/city_tv.png')
CITY_FULL = load_rgb('assets/city480.png')
hsh = lambda i, k=0: (np.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1.0

def background(cv, t):
    cv.rect(0, 0, 480, FLOOR_Y, '#2b2452')
    for y in range(8, 150, 12):
        for x in range((y // 12 % 2) * 12, 480, 24): cv.px(x, y, '#322a62')
    for x in range(10, 480, 70):
        cv.rect(x, 156, 56, 42, '#3c3374'); cv.rect(x + 2, 158, 52, 38, '#463c86'); cv.rect(x, 156, 56, 1, '#5a4f9e')
    cv.rect(0, 150, 480, 3, '#4a3f8c'); cv.rect(0, 199, 480, 5, '#1d1840')
    # 画框：雨中小城
    cv.rect(212, 36, 56, 40, '#dcb552'); cv.rect(213, 37, 54, 38, '#9a7630'); cv.rect(215, 39, 50, 34, '#3a6aa8')
    cv.dither_rect(215, 39, 50, 17, '#2c4f86', '#3a6aa8', 0.5)
    for k, h in enumerate([10, 16, 8, 20, 12, 18, 9, 14]): cv.rect(217 + k * 6, 73 - h, 5, h, '#1c3460')
    for i in range(14):
        x = 215 + int((hsh(i) * 50 + t * 6) % 50); y = 39 + int((hsh(i, 2) * 34 + t * 40) % 34)
        cv.px(x, y, '#cfe4fb'); cv.px(x, y + 1, '#8cc4f6')
    # 壁灯
    for x in (120, 360):
        cv.glow(x, 66, 30, '#ffd88a', 0.35, 0.8)
        cv.rect(x - 4, 64, 9, 5, '#ffe7a8'); cv.rect(x - 3, 69, 7, 1, '#dcb552'); cv.rect(x - 1, 70, 3, 8, '#9a7630')

def floor(cv):
    cv.rect(0, FLOOR_Y, 480, 70, '#a86a3a')
    y, i, hgt = FLOOR_Y, 0, 4
    while y < 262:
        cv.rect(0, y, 480, hgt, '#b2743f' if i % 2 else '#a2663a'); cv.rect(0, y, 480, 1, '#7a4a28')
        seg = 30 + hgt * 6
        for x in range((i * 23) % seg, 480, seg): cv.rect(x, y, 1, hgt, '#7a4a28')
        y += hgt; i += 1; hgt = min(12, hgt + 1)
    cv.rect(0, 262, 480, 8, '#5a2238'); cv.rect(0, 262, 480, 1, '#dcb552')
    for x in range(20, 480, 40):
        cv.rect(x - 3, 263, 7, 2, '#ffe7a8'); cv.px(x - 4, 264, '#dcb552'); cv.px(x + 4, 264, '#dcb552')

def spotlight(cv, a, t):
    if a <= 0: return
    yy, xx = np.mgrid[0:cv.h, 0:cv.w]
    k = np.clip(yy / 230.0, 0, 1); half = 14 + k * 92
    cone = (np.abs(xx - 248) < half) & (yy < 232)
    pool = np.hypot((xx - 250) / 110, (yy - 228) / 22) < 1
    pool2 = np.hypot((xx - 250) / 70, (yy - 228) / 14) < 1
    lvl = (cone * 0.10 + pool * 0.12 + pool2 * 0.10) * a
    c = hexc('#fff0c8').astype(np.float32)
    cv.a[:] = (cv.a.astype(np.float32) * (1 - lvl[..., None]) + c * lvl[..., None]).astype(np.uint8)

def dust(cv, t, a):
    for i in range(36):
        y = 230 - int((hsh(i, 3) * 230 + t * (5 + hsh(i, 4) * 6)) % 230); k = y / 230
        x = int(248 + (hsh(i, 5) - 0.5) * (24 + k * 190) + np.sin(t * 0.6 + i) * 3)
        if np.sin(t * 2 + i) > 0.3 - a: cv.px(x, y, '#fff4d0')

def chair(cv):
    x, s = CHAIR['x'], CHAIR['seat']
    W, Wd, V, Vd, G = '#a0602f', '#6e3d1c', '#d23a58', '#9c2442', '#dcb552'
    cv.rect(x - 22, s - 72, 44, 74, W)
    for k in range(6): cv.rect(x - 22 + k, s - 78 + max(0, 5 - k) * 1, 44 - 2 * k, 1, W)
    cv.rect(x - 16, s - 70, 32, 64, V); cv.rect(x - 16, s - 70, 32, 2, Vd); cv.rect(x + 12, s - 70, 4, 64, Vd)
    for y in range(s - 66, s - 8, 6): cv.px(x - 13, y, G); cv.px(x + 12, y, G)
    cv.rect(x - 2, s - 82, 5, 5, G); cv.rect(x - 1, s - 83, 3, 1, G); cv.rect(x + 2, s - 81, 1, 3, '#9a7630')
    cv.rect(x - 22, s - 72, 2, 74, Wd); cv.rect(x + 20, s - 72, 2, 74, Wd)
    cv.rect(x - 25, s - 2, 50, 7, V); cv.rect(x - 25, s + 4, 50, 1, Vd); cv.rect(x - 26, s + 5, 52, 4, W); cv.rect(x - 26, s + 8, 52, 1, Wd)
    for dx in (-23, 20): cv.rect(x + dx, s + 9, 3, 18, W); cv.rect(x + dx + 2, s + 9, 1, 18, Wd)
    for dx in (-30, 25):
        cv.rect(x + dx, s - 16, 5, 16, W); cv.rect(x + dx - 1, s - 19, 7, 4, G); cv.rect(x + dx - 1, s - 16, 7, 1, '#9a7630')

def table(cv):
    x, t = TABLE['x'], TABLE['top']
    cv.rect(x - 4, t + 4, 8, 32, '#a0602f'); cv.rect(x + 2, t + 4, 2, 32, '#6e3d1c')
    cv.rect(x - 14, t + 35, 28, 3, '#6e3d1c')
    cv.rect(x - 34, t, 68, 4, '#c47c44'); cv.rect(x - 32, t - 1, 64, 1, '#d89058'); cv.rect(x - 34, t + 4, 68, 2, '#dcb552'); cv.rect(x - 34, t + 5, 68, 1, '#9a7630')

def radio(cv, on, t, play):
    x, y, w, h = RADIO['x'], RADIO['y'], RADIO['w'], RADIO['h']
    v = 1 if play and int(t * 16) % 2 else 0
    x0, y0 = x - w // 2, y - v
    cv.rect(x0, y0 + 5, w, h - 5, '#a85a2e')
    for k in range(5): cv.rect(x0 + 5 - k, y0 + k, w - 10 + 2 * k, 1, '#a85a2e')
    cv.rect(x0 + w - 2, y0 + 4, 2, h - 4, '#7a3e1e'); cv.rect(x0, y0 + h - 1, w, 1, '#6a3216')
    cv.rect(x0 + 4, y0 + 3, w - 8, 9, '#f0d8a8')
    for k in range(5, w - 4, 3): cv.rect(x0 + k, y0 + 3, 1, 9, '#7a3e1e')
    dial = ('#ffc040' if int(t * 20) % 3 else '#ffe080') if on else '#4a3418'
    cv.rect(x0 + 5, y0 + 13, w - 10, 3, dial)
    if on: cv.px(x0 + 6 + min(9, int((t % 100) * 3) % 10), y0 + 13, '#c02020')
    cv.rect(x0 + 2, y0 + 13, 2, 3, '#dcb552'); cv.rect(x0 + w - 4, y0 + 13, 2, 3, '#dcb552')
    if on: cv.glow(x, y + 14, 15, '#ffc060', 0.3 + 0.1 * np.sin(t * 25))

def tv(cv, t, mode, k=1.0):
    x, y, w, h = TV['x'], TV['y'], TV['w'], TV['h']
    cx = x + w // 2
    for i in range(16): cv.px(cx - 2 - i * 0.7, y - 1 - i, '#c8c8d0'); cv.px(cx + 2 + i * 0.7, y - 1 - i, '#c8c8d0')
    cv.rect(cx - 13, y - 18, 2, 2, '#ffffff'); cv.rect(cx + 12, y - 18, 2, 2, '#ffffff'); cv.rect(cx - 3, y - 2, 7, 2, '#3a3a44')
    cv.rect(x, y, w, h, '#9a5226'); cv.rect(x, y, w, 1, '#b8683a'); cv.rect(x + w - 2, y, 2, h, '#6a3416'); cv.rect(x, y + h - 1, w, 1, '#5a2a10')
    S = SCREEN
    cv.rect(S['x'] - 2, S['y'] - 2, S['w'] + 4, S['h'] + 4, '#4a240e')
    if mode == 'off':
        cv.rect(S['x'], S['y'], S['w'], S['h'], '#22403e'); cv.dither_rect(S['x'], S['y'], S['w'], S['h'] // 2, '#22403e', '#2e5452', 0.5)
        for i in range(5): cv.px(S['x'] + 3 + i, S['y'] + 2 + i // 2, '#5a8a86')
    elif mode == 'static':
        rng = np.random.default_rng(int(t * 24))
        v = (rng.random((S['h'], S['w'])) * 255).astype(np.uint8)
        cv.a[S['y']:S['y'] + S['h'], S['x']:S['x'] + S['w']] = v[..., None]
    else:
        img = CITY_TV.copy()
        roll = int((1 - k) * 6 * np.sin(t * 40))
        img = np.roll(img, roll, axis=0)
        img = (img.astype(np.float32) * (0.4 + 0.6 * k)).astype(np.uint8)
        cv.a[S['y']:S['y'] + S['h'], S['x']:S['x'] + S['w']] = img
        for i in range(8):
            px_ = S['x'] + int((hsh(i) * S['w'] + t * 3) % S['w']); py_ = S['y'] + int((hsh(i, 2) * S['h'] + t * 30) % S['h'])
            cv.px(px_, py_, '#cfe4fb')
    for yy in (166, 172): cv.rect(x + w - 6, yy, 3, 3, '#dcb552')
    for i in range(3): cv.rect(x + w - 7, 177 + i * 2, 5, 1, '#3a1c0a')

def cloth_draped(cv):
    x, y, w = TV['x'], TV['y'], TV['w']
    R, Rd, Rl = '#d8344c', '#a0223a', '#f0566a'
    cv.rect(x - 3, y - 3, w + 6, 4, R)
    for k in range(4): cv.rect(x - 3 + k, y - 4 - (1 if k < 2 else 0), w + 6 - 2 * k, 1, R)
    cv.rect(x - 4, y, w + 8, 16, R)
    for xx in range(x - 4, x + w + 4):
        hem = 16 + (2 if (xx // 4) % 2 else 0)
        cv.rect(xx, y + 16, 1, hem - 16 + 1, R)
    for fx in (x + 6, x + 18, x + 30): cv.rect(fx, y - 2, 1, 18, Rd)
    cv.rect(x + 2, y - 2, 3, 1, Rl); cv.rect(x - 4, y + 13, w + 8, 1, '#dcb552')

def cloth_fly(cv, t, f):
    x, y, w = TV['x'], TV['y'], TV['w']
    cx = x + w / 2 - 50 * f - 60 * f * f; cy = y - 10 - 140 * f + 30 * f * f
    sw = int(40 * (1 - 0.3 * f)); sh = int(22 * (1 - 0.3 * f))
    for i in range(sw):
        off = int(4 * np.sin(t * 14 + i * 0.4) + (i - sw / 2) * np.sin(f * 4) * 0.5)
        col = '#f0566a' if (i // 3) % 3 == 0 else ('#a0223a' if (i // 3) % 3 == 2 else '#d8344c')
        cv.rect(cx - sw / 2 + i, cy - sh / 2 + off, 1, sh, col)

def curtains(cv, o):
    pat = ['#7e1830', '#b8263c', '#b8263c', '#e0485c', '#b8263c', '#b8263c', '#9c1e36', '#b8263c']
    for side in (-1, 1):
        inner = 240 + side * int(o * 214)
        edge = 0 if side < 0 else 480
        width = abs(edge - inner)
        if width <= 0: continue
        stretch = max(0.45, 1 - o * 0.55)
        for i in range(width):
            x = inner + side * i if side > 0 else inner - i - 1
            c = pat[int(i / stretch) % len(pat)]
            tie = int(o * 18 * max(0, 1 - i / 40))
            cv.rect(x, 0, 1, 262 - tie * 0, c)
            if o > 0.3 and i < 40: cv.rect(x, 180, 1, 82, c)
        cv.rect(inner - (1 if side > 0 else 0), 0, 1, 262, '#4a0c1c')
        if o > 0.5:
            tx = inner + side * 8
            cv.rect(tx - 8, 150, 16, 4, '#dcb552'); cv.rect(tx - 2, 154, 4, 8, '#dcb552'); cv.rect(tx - 3, 162, 6, 3, '#9a7630')

def valance(cv):
    cv.rect(0, 0, 480, 12, '#9c1e36')
    for x in range(0, 480, 32):
        for i in range(32):
            d = int(8 * np.sin(np.pi * i / 32))
            cv.rect(x + i, 12, 1, d, '#c8304a' if i % 6 else '#9c1e36')
            if i % 4 == 0: cv.rect(x + i, 12 + d, 1, 3, '#dcb552')
        cv.rect(x - 1, 11, 3, 3, '#dcb552')
    cv.rect(0, 11, 480, 1, '#dcb552')

def proscenium(cv):
    for x in (0, 474):
        cv.rect(x, 0, 6, 270, '#c49a40'); cv.rect(x + 2, 0, 2, 270, '#f0d070')
        for y in range(8, 270, 24): cv.rect(x, y, 6, 2, '#9a7630')
