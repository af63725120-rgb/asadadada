"""像素画基础库：低分辨率 RGB 画布、RGBA 精灵、最近邻旋转、Bayer 抖动、像素字体。"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT_PATH = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'  # index 2 = 文泉驿正黑 Sharp（点阵）

def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.uint8)

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0

class Canvas:
    def __init__(self, w, h, color='#000000'):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 3), np.uint8); self.a[:] = hexc(color)
    def rect(self, x, y, w, h, c):
        x0, y0, x1, y1 = max(0, int(x)), max(0, int(y)), min(self.w, int(x + w)), min(self.h, int(y + h))
        if x1 > x0 and y1 > y0: self.a[y0:y1, x0:x1] = hexc(c) if isinstance(c, str) else c
    def px(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h: self.a[y, x] = hexc(c) if isinstance(c, str) else c
    def dither_rect(self, x, y, w, h, c1, c2, ratio):
        """按比例 ratio（可为二维数组）在 c1/c2 之间做 Bayer 抖动。"""
        x0, y0, x1, y1 = max(0, int(x)), max(0, int(y)), min(self.w, int(x + w)), min(self.h, int(y + h))
        if x1 <= x0 or y1 <= y0: return
        yy, xx = np.mgrid[y0:y1, x0:x1]
        th = BAYER[yy % 4, xx % 4]
        r = ratio if np.isscalar(ratio) else ratio[: y1 - y0, : x1 - x0]
        m = th < r
        reg = self.a[y0:y1, x0:x1]
        reg[:] = np.where(m[..., None], hexc(c2) if isinstance(c2, str) else c2, hexc(c1) if isinstance(c1, str) else c1)
    def lighten(self, mask_fn, color, strength):
        """抖动提亮：mask_fn(xx, yy) -> 0..1 强度。"""
        yy, xx = np.mgrid[0:self.h, 0:self.w]
        k = mask_fn(xx, yy) * strength
        m = BAYER[yy % 4, xx % 4] < k
        mix = (self.a.astype(np.int16) * 0.55 + hexc(color).astype(np.int16) * 0.45).astype(np.uint8)
        self.a[m] = mix[m]
    def glow(self, cx, cy, r, color, strength, sy=1.0):
        """像素风光晕：三圈硬边色阶混合（不抖动）。"""
        yy, xx = np.mgrid[0:self.h, 0:self.w]
        d = np.hypot(xx - cx, (yy - cy) / sy) / r
        lvl = ((d < 1) * 0.35 + (d < 0.66) * 0.35 + (d < 0.33) * 0.3) * strength
        c = hexc(color).astype(np.float32)
        self.a[:] = (self.a.astype(np.float32) * (1 - lvl[..., None]) + c * lvl[..., None]).astype(np.uint8)
    def blit(self, spr, x, y):
        """spr: HxWx4 uint8（alpha 0/255）；x, y 为左上角。"""
        h, w = spr.shape[:2]; x, y = int(round(x)), int(round(y))
        sx0, sy0 = max(0, -x), max(0, -y); dx0, dy0 = max(0, x), max(0, y)
        dx1, dy1 = min(self.w, x + w), min(self.h, y + h)
        if dx1 <= dx0 or dy1 <= dy0: return
        s = spr[sy0:sy0 + dy1 - dy0, sx0:sx0 + dx1 - dx0]
        m = s[..., 3] > 127
        reg = self.a[dy0:dy1, dx0:dx1]; reg[m] = s[..., :3][m]

class Sprite:
    """RGBA 像素精灵，带绘制辅助。"""
    def __init__(self, w, h):
        self.w, self.h = w, h; self.a = np.zeros((h, w, 4), np.uint8)
    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h: self.a[y, x, :3] = hexc(c); self.a[y, x, 3] = 255
    def rect(self, x, y, w, h, c):
        for yy in range(max(0, y), min(self.h, y + h)):
            for xx in range(max(0, x), min(self.w, x + w)): self.px(xx, yy, c)
    def rows(self, x, y, lines, pal):
        """用字符画写像素：'.' 透明，其他字符按调色板取色。"""
        for j, line in enumerate(lines):
            for i, ch in enumerate(line):
                if ch != '.' and ch != ' ': self.px(x + i, y + j, pal[ch])
    def flip(self):
        s = Sprite(self.w, self.h); s.a = self.a[:, ::-1].copy(); return s

def rotate(spr_a, pivot, angle_deg):
    """最近邻旋转（像素风）；返回 (新数组, 新坐标系中的枢轴位置)。正角度：向下的肢体向 +x 摆。"""
    if abs(angle_deg) < 0.5: return spr_a, pivot
    th = np.radians(angle_deg); c, s = np.cos(th), np.sin(th)
    h, w = spr_a.shape[:2]; R = int(np.ceil(np.hypot(max(pivot[0], w - pivot[0]), max(pivot[1], h - pivot[1])))) + 1
    size = 2 * R + 1
    yy, xx = np.mgrid[0:size, 0:size]
    dx, dy = xx - R, yy - R
    sx = np.round(pivot[0] + c * dx - s * dy).astype(int)
    sy = np.round(pivot[1] + s * dx + c * dy).astype(int)
    ok = (sx >= 0) & (sx < w) & (sy >= 0) & (sy < h)
    out = np.zeros((size, size, 4), np.uint8)
    out[ok] = spr_a[sy[ok], sx[ok]]
    return out, (R, R)

_font_cache = {}
def text_mask(txt, size=12, scale=1):
    key = (txt, size, scale)
    if key not in _font_cache:
        f = ImageFont.truetype(FONT_PATH, size, index=2)
        l, t, r, b = f.getbbox(txt)
        im = Image.new('1', (max(1, r + 2), size + 4), 0); d = ImageDraw.Draw(im); d.fontmode = '1'; d.text((1, 1), txt, font=f, fill=1)
        m = np.array(im, bool)
        if scale > 1: m = m.repeat(scale, 0).repeat(scale, 1)
        _font_cache[key] = m
    return _font_cache[key]

def draw_text(cv, txt, x, y, color, outline='#14102a', size=12, scale=1, center=False):
    m = text_mask(txt, size, scale); h, w = m.shape
    if center: x = x - w // 2
    x, y = int(x), int(y)
    if outline:
        o = np.zeros((h + 2 * scale, w + 2 * scale), bool)
        for dy in range(-scale, scale + 1):
            for dx in range(-scale, scale + 1): o[scale + dy:scale + dy + h, scale + dx:scale + dx + w] |= m
        _stamp(cv, o, x - scale, y - scale, outline)
    _stamp(cv, m, x, y, color)
    return w

def _stamp(cv, m, x, y, color):
    h, w = m.shape
    x0, y0, x1, y1 = max(0, x), max(0, y), min(cv.w, x + w), min(cv.h, y + h)
    if x1 <= x0 or y1 <= y0: return
    mm = m[y0 - y:y1 - y, x0 - x:x1 - x]
    reg = cv.a[y0:y1, x0:x1]; reg[mm] = hexc(color)

def load_rgb(path):
    return np.array(Image.open(path).convert('RGB'))
