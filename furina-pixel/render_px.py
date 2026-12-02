"""像素风开场：纯 Python + NumPy 逐帧绘制 480×270 像素画面，经 FFmpeg 最近邻放大 4 倍到 1920×1080（不使用浏览器）。
用法：python3 render_px.py video out.mp4 [起始秒 结束秒]   |   python3 render_px.py stills 目录 3 22 40"""
import sys, os, subprocess, numpy as np
from PIL import Image
from px_lib import Canvas, hexc, BAYER, draw_text, text_mask
import px_scene as SC
from px_furina import draw_furina, hand_pos, Sprite, PAL

W, H, FPS, DUR = 480, 270, 24, 60.0
clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))
smooth = lambda u: (lambda v: v * v * (3 - 2 * v))(clamp(u))
rng_ = lambda t, a, b: clamp((t - a) / (b - a))
lerp = lambda a, b, u: a + (b - a) * u

# ---------- 姿势（手臂角度单位：度，0 = 下垂，正 = 向画面右侧摆） ----------
SIT = dict(x=236, y=196, legs='cross', lean=0, armR=-12, armL=14, turn=0)
P = {'SIT': SIT}
P['TALK1'] = {**SIT, 'armR': -150}
P['TALK2'] = {**SIT, 'armR': -95, 'turn': 1}
P['CHEST'] = {**SIT, 'armR': 35}
P['FROZEN'] = {**SIT, 'legs': 'lift', 'armR': -160, 'armL': 160, 'turn': 1}
P['TAP'] = {**SIT, 'lean': 4, 'armL': 112, 'turn': 1}
P['HAT'] = {**SIT, 'armL': 168, 'turn': -1}
P['STAND'] = dict(x=262, y=214, legs='stand', lean=0, armR=-10, armL=10, turn=0)
P['POINT'] = {**P['STAND'], 'armL': 118, 'turn': 1}
P['SNAP'] = {**P['STAND'], 'armL': 176, 'armR': -30}
P['BOW'] = {**P['STAND'], 'x': 258, 'armL': 140, 'armR': -140}
KEYS = [(0, 'SIT'), (20.2, 'SIT'), (20.8, 'TALK1'), (23.3, 'TALK1'), (24.0, 'TALK2'), (26.6, 'TALK2'), (27.3, 'TALK1'),
        (29.2, 'TALK1'), (29.9, 'CHEST'), (31.6, 'CHEST'), (32.3, 'SIT'), (38.2, 'SIT'), (38.5, 'FROZEN'), (44.2, 'FROZEN'),
        (44.5, 'TAP'), (44.9, 'TAP'), (45.4, 'SIT'), (45.9, 'HAT'), (47.3, 'HAT'), (48.1, 'TALK1'), (50.6, 'TALK2'), (51.8, 'SIT'),
        (52.3, 'SIT'), (53.3, 'STAND'), (53.6, 'STAND'), (54.0, 'POINT'), (54.25, 'POINT'), (54.45, 'SNAP'), (55.3, 'BOW'), (60, 'BOW')]
SUBS = [
    (20.4, 24.6, 'host', '欢迎收听《拾枝后室》，我是本期的主讲人——芙宁娜。'),
    (24.8, 28.4, 'host', '今晚，我们要去一座一直在下雨的城市。'),
    (28.6, 31.8, 'host', '不，准确地说，是两座城市碰撞后留下的……残骸。'),
    (32.6, 35.4, 'radio', '（杂音）……这里是中原……下面为大家带来——《苦行冬南山》！'),
    (35.6, 39.6, 'radio', '正在播放：《苦行冬南山》'),
    (39.8, 43.8, 'radio', '（伙伴们）“音量开大点！”“别碰那个旋钮——”'),
    (44.8, 48.2, 'host', '咳……刚才那是来自中原一群伙伴的《苦行冬南山》。看来信号又串台了。'),
    (48.4, 51.9, 'host', '总之，本期我们要介绍的是——Level C-1305.2，江介市。'),
    (53.2, 55.2, 'host', '请看。'),
]
EV = dict(curtain=(6.2, 11.2), spot=(7.5, 11.5), radio=(32.3, 44.45), notes=(35.5, 44.4), name=(21.2, 24.4),
          shock=(38.45, 44.3), hop=(52.3, 53.3), snap=54.45, cloth=(54.5, 56.4), static=(54.9, 55.7), city=55.7)
SCR = SC.SCREEN; SCX, SCY = SCR['x'] + SCR['w'] / 2, SCR['y'] + SCR['h'] / 2
# 镜头：(开始, 结束, 函数 u -> (中心x, 中心y, 缩放))，像素风使用整数倍缩放（最后推进电视时连续放大）
SHOTS = [
    (0, 12, lambda u: (240, 135, 1)),
    (12, 20, lambda u: (lerp(270, 262, u), lerp(182, 176, u), 2)),
    (20, 32, lambda u: (lerp(240, 238, u), 170, 3)),
    (32, 38, lambda u: (lerp(274, 276, u), 174, 4)),
    (38, 44, lambda u: (246, 166, 3)),
    (44, 52, lambda u: (lerp(262, 258, u), 176, 2)),
    (52, 55.4, lambda u: (lerp(270, 282, smooth(u)), 184, 2)),
    (55.4, 58.0, lambda u: (lerp(284, SCX, smooth(u * 1.4)), lerp(184, SCY, smooth(u * 1.4)), 2 * (9.5 / 2) ** (clamp(u) ** 1.6))),
    (58.0, 60.0, lambda u: (240, 135, 1)),
]

def pose_at(t):
    i = 0
    while i < len(KEYS) - 1 and KEYS[i + 1][0] <= t: i += 1
    ta, pa = KEYS[i]; tb, pb = KEYS[min(i + 1, len(KEYS) - 1)]
    u = smooth((t - ta) / (tb - ta)) if tb > ta else 0
    a, b = P[pa], P[pb]
    st = {k: (lerp(a[k], b[k], u) if isinstance(a[k], (int, float)) else (a[k] if u < 0.5 else b[k])) for k in a}
    return st

def furina_state(t):
    st = pose_at(t)
    frozen = EV['shock'][0] <= t < EV['shock'][1]
    sitting = t < EV['hop'][0]
    st['bob'] = (8 * np.sin(t * 2.4)) if sitting and not frozen else 0
    st['headDy'] = round(np.sin(t * 1.8) * 0.6)
    st['hatDy'] = -1 if (t > EV['snap'] and (t - EV['snap']) < 0.6 and int((t - EV['snap']) * 10) % 2) else 0
    st['pony'] = round(np.sin(t * 1.3))
    if frozen: st['x'] += 1 if int(t * 30) % 2 else 0
    hu = rng_(t, *EV['hop'])
    if 0 < hu < 1: st['y'] -= np.sin(hu * np.pi) * 26; st['legs'] = 'stand' if hu > 0.4 else 'sit'
    talking = any(s[2] == 'host' and s[0] + 0.1 <= t < s[1] - 0.3 for s in SUBS)
    happy = (22.6 < t < 24.4) or t > EV['snap']
    st['eyes'] = 'shock' if frozen else ('happy' if happy else ('blink' if (t % 3.4) < 0.13 else 'normal'))
    st['mouth'] = 'o' if frozen else ('open' if (talking and np.sin(t * 18) > 0) or t > 55.2 else 'smile')
    st['turn'] = int(round(st['turn']))
    return st

# ---------- 小精灵：星星、音符、感叹号、汗滴 ----------
def spr_from(rows, pal):
    s = Sprite(max(len(r) for r in rows), len(rows)); s.rows(0, 0, rows, pal); return s
X = {'y': '#ffe070', 'Y': '#fff8c8', 'o': '#14102a', 'b': '#9fdcff', 'w': '#ffffff', 'p': '#ff9fb0', 'B': '#5aa0f0'}
STAR = spr_from(['..Y..', '..y..', 'YyYyY', '..y..', '..Y..'], X)
STAR_S = spr_from(['.Y.', 'YyY', '.Y.'], X)
NOTES = [spr_from(['..oo', '..oy', '..o.', 'ooo.', 'oyo.', 'ooo.'], X), spr_from(['.oooo', '.oyyo', '.o..o', 'oo.oo', 'yo.yo', 'oo.oo'], X)]
NOTE_COLORS = ['#ffe070', '#9fdcff', '#ff9fb0']
BANG = spr_from(['ooooo', 'oyyyo', 'oyyyo', 'oyyyo', 'oyyyo', '.oyo.', '.ooo.', '.oyo.', '.ooo.'], X)
SWEAT = spr_from(['..o..', '.obo.', 'obbbo', 'obwbo', 'obbbo', '.ooo.'], X)

def tint(spr, color):
    s = Sprite(spr.w, spr.h); s.a = spr.a.copy(); m = (s.a[..., 3] > 0) & (s.a[..., 0] > 200) & (s.a[..., 2] < 160)
    s.a[m, :3] = hexc(color); return s

def effects(cv, t, st, head):
    hx, hy = head
    a0, a1 = EV['name']
    if a0 <= t < a1:
        for i in range(10):
            if t - a0 < i * 0.12: continue
            ang = i / 10 * 2 * np.pi + t * 0.6; r = 24 + (i % 3) * 5
            spr = STAR if np.sin((t - a0) * 6 + i) > 0 else STAR_S
            cv.blit(spr.a, hx + np.cos(ang) * r - spr.w // 2, hy - 4 + np.sin(ang) * r * 0.7 - spr.h // 2)
    s0, s1 = EV['shock']; sk = t - s0
    if 0 < sk < 1.6:
        dy = int(-3 * max(0, 1 - sk * 4))
        cv.blit(BANG.a, hx + 15, hy - 34 + dy)
        if sk < 0.8:
            for i in range(8):
                ang = i / 8 * 2 * np.pi; r = 30 + sk * 10
                for k in range(3): cv.px(hx + np.cos(ang) * (r + k), hy + np.sin(ang) * (r + k) * 0.9, '#14102a')
    if s0 + 0.3 < t < s1:
        k = ((t - s0 - 0.3) % 2.2) / 2.2
        cv.blit(SWEAT.a, hx - 19, hy - 14 + int(k * 6))
    on = EV['radio'][0] <= t < EV['radio'][1]; play = EV['notes'][0] <= t < EV['notes'][1]
    rx, ry = SC.RADIO['x'], SC.RADIO['y'] + 8
    if on:
        for i in range(3):
            k = (t * 1.3 + i / 3) % 1; r = 14 + k * 16
            if (int(t * 24) + i) % 3 == 0: continue
            for ang in np.linspace(-0.5, 0.5, 9):
                for side in (-1, 1): cv.px(rx + side * np.cos(ang) * r, ry + np.sin(ang) * r, '#ffe3a0')
    if play:
        for i in range(8):
            if t - EV['notes'][0] < i * 0.25: continue
            life = ((t - EV['notes'][0]) * 0.5 + i / 8) % 1
            nx = rx + (((i * 37) % 11) / 11 - 0.4) * 30 * life + np.sin(life * 7 + i) * 3; ny = ry - 14 - life * 46
            if life < 0.92: cv.blit(tint(NOTES[i % 2], NOTE_COLORS[i % 3]).a, nx, ny)
    sp = t - EV['snap']
    if 0 < sp < 0.8:
        fx, fy = hand_pos(st, 1)
        for i in range(6):
            ang = i / 6 * 2 * np.pi; r = sp * 22
            cv.blit(STAR_S.a, fx + np.cos(ang) * r - 1, fy + np.sin(ang) * r - 1)
        cv.blit(STAR.a, fx - 2, fy - 2)
    for i in range(14):  # 水泡泡
        k = sp - ((i * 29) % 10) / 25
        if k <= 0 or k > 1.8: continue
        bx = SC.TV['x'] + 19 + ((i * 53) % 21 - 10) * 3.2 * k; by = SC.TV['y'] - 6 - (18 + (i * 31) % 50) * k
        r = 2 + i % 3
        for ang in np.linspace(0, 2 * np.pi, 12, endpoint=False): cv.px(bx + np.cos(ang) * r, by + np.sin(ang) * r, '#cfefff')
        cv.px(bx - 1, by - 1, '#ffffff')

# ---------- 世界画面 ----------
def world(t):
    cv = Canvas(W, H, '#000000')
    SC.background(cv, t); SC.floor(cv)
    spot = smooth(rng_(t, *EV['spot']))
    SC.spotlight(cv, spot, t)
    SC.chair(cv); SC.table(cv)
    on = EV['radio'][0] <= t < EV['radio'][1]
    SC.radio(cv, on, t, EV['notes'][0] <= t < EV['notes'][1])
    mode = 'off' if t < EV['static'][0] else ('static' if t < EV['city'] else 'city')
    SC.tv(cv, t, mode, clamp((t - EV['city']) / 0.6))
    if t < EV['cloth'][0]: SC.cloth_draped(cv)
    st = furina_state(t)
    head = draw_furina(cv, st)
    effects(cv, t, st, head)
    f = rng_(t, *EV['cloth'])
    if 0 < f < 1: SC.cloth_fly(cv, t, f)
    SC.dust(cv, t, 0.3 + 0.7 * spot)
    SC.curtains(cv, smooth(rng_(t, *EV['curtain'])))
    SC.valance(cv); SC.proscenium(cv)
    return cv

def camera(cv, cx, cy, z):
    ys = np.clip(np.floor(cy - H / 2 / z + (np.arange(H) + 0.5) / z).astype(int), 0, H - 1)
    xs = np.clip(np.floor(cx - W / 2 / z + (np.arange(W) + 0.5) / z).astype(int), 0, W - 1)
    out = Canvas(W, H); out.a = cv.a[ys][:, xs].copy(); return out

def city_full(t, k):
    cv = Canvas(W, H); cv.a = SC.CITY_FULL.copy()
    for i in range(140):
        x = int((SC.hsh(i) * W + t * 20) % W); y = int((SC.hsh(i, 2) * H + t * 180) % H)
        cv.rect(x, y, 1, 4, '#cfe4fb')
    return cv

# ---------- 屏幕 UI ----------
def radio_icon(cv, x, y):
    cv.rect(x, y + 2, 9, 6, '#d8962a'); cv.rect(x + 1, y + 3, 4, 4, '#fff0c0'); cv.rect(x + 6, y + 3, 2, 2, '#14102a'); cv.px(x + 7, y, '#ffffff'); cv.px(x + 6, y + 1, '#ffffff')

def ui(out, t):
    ti = smooth((t - 0.9) / 1.0) * (1 - smooth((t - 5.3) / 0.7))
    if ti > 0.02:
        dy = int((1 - smooth((t - 0.9) / 1.2)) * 8)
        for i, ch in enumerate('拾枝后室'):
            u = t - 1.4 - i * 0.18
            if u <= 0: continue
            bounce = int(-6 * np.exp(-u * 6) * abs(np.cos(u * 12)))
            draw_text(out, ch, 159 + i * 42, 60 + bounce + dy, '#fff3c4', '#7a1030', size=12, scale=3)
        for x in range(150, 330, 6): out.rect(x, 48 + dy, 3, 1, '#ffe08a')
        draw_text(out, 'THE BACKROOMS ARCHIVE', 240, 112 + dy, '#ffe08a', '#7a1030', center=True)
        draw_text(out, '本期 · Level C-1305.2「江介市」', 240, 130 + dy, '#ffffff', '#7a1030', center=True)
    uiA = smooth((t - 12.5) / 0.8) * (1 - smooth((t - 55.2) / 0.6))
    if uiA > 0.5:
        out.rect(8, 8, 62, 16, '#14102a'); out.rect(8, 8, 62, 1, '#6a7ad8'); out.rect(8, 23, 62, 1, '#6a7ad8')
        for (x, y) in [(13, 13), (14, 12), (15, 14), (14, 16), (13, 17)]: out.px(x, y, '#7ad070')
        draw_text(out, '拾枝后室', 19, 10, '#ffe08a', None)
        out.rect(414, 8, 58, 16, '#14102a'); out.rect(414, 8, 58, 1, '#6a7ad8'); out.rect(414, 23, 58, 1, '#6a7ad8')
        if int(t * 1.6) % 2 == 0: out.rect(419, 13, 6, 6, '#ff4646')
        draw_text(out, 'ON AIR', 428, 10, '#ffffff', None)
    for (a, b, kind, txt) in SUBS:
        if a <= t < b:
            tw = text_mask(txt).shape[1]; tag = '芙宁娜' if kind == 'host' else '收音机'
            gw = text_mask(tag).shape[1] + (14 if kind == 'radio' else 6)
            total = gw + 6 + tw; x0 = 240 - total // 2; y = 244
            out.rect(x0 - 6, y - 5, total + 12, 22, '#14102a'); out.rect(x0 - 6, y - 5, total + 12, 1, '#6a7ad8'); out.rect(x0 - 6, y + 16, total + 12, 1, '#6a7ad8')
            out.rect(x0, y - 2, gw, 16, '#3d58cf' if kind == 'host' else '#b07020')
            if kind == 'radio': radio_icon(out, x0 + 3, y + 2)
            draw_text(out, tag, x0 + (13 if kind == 'radio' else 3), y, '#ffffff', None)
            draw_text(out, txt, x0 + gw + 6, y, '#ffffff' if kind == 'host' else '#ffd77a', '#14102a')

def dither_fade(out, k):
    """像素风淡入淡出：Bayer 矩阵阈值逐像素变黑。"""
    if k <= 0: return
    yy, xx = np.mgrid[0:H, 0:W]; m = BAYER[yy % 4, xx % 4] < k
    out.a[m] = 0

def frame(t):
    t = min(t, DUR - 1e-4)
    shot = next((s for s in SHOTS if s[0] <= t < s[1]), SHOTS[-1])
    u = (t - shot[0]) / (shot[1] - shot[0])
    if t >= 58.0:
        out = city_full(t, 1)
    else:
        cx, cy, z = shot[2](u)
        out = camera(world(t), cx, cy, z)
        if 57.4 <= t < 58.0:  # 菱形像素转场：从屏幕中心展开雨中城市
            k = (t - 57.4) / 0.6; full = city_full(t, 1)
            yy, xx = np.mgrid[0:H, 0:W]; m = (np.abs(xx - W / 2) / W + np.abs(yy - H / 2) / H) < k * 1.05
            out.a[m] = full.a[m]
    ui(out, t)
    dither_fade(out, max(1 - t / 1.0, rng_(t, 58.6, 60.0)))
    return out

def main():
    mode, outp = sys.argv[1], sys.argv[2]
    if mode == 'stills':
        os.makedirs(outp, exist_ok=True)
        for tt in map(float, sys.argv[3:]):
            Image.fromarray(frame(tt).a).resize((1920, 1080), Image.NEAREST).save(f'{outp}/t{tt:06.2f}.jpg', quality=92)
        return
    a = float(sys.argv[3]) if len(sys.argv) > 3 else 0; b = float(sys.argv[4]) if len(sys.argv) > 4 else DUR
    ff = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                           '-vf', 'scale=1920:1080:flags=neighbor', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', outp], stdin=subprocess.PIPE)
    for f in range(int(round(a * FPS)), int(round(b * FPS))):
        ff.stdin.write(frame(f / FPS).a.tobytes())
    ff.stdin.close(); ff.wait()
    print('done', outp)

if __name__ == '__main__':
    main()
