"""像素风 Q 版芙宁娜（按“Minecraft Style”三视图：方块大头、白发蓝梢、金冠深蓝礼帽、深蓝外套 + 浅蓝斜挎带、
腰间蓝色蝴蝶结、白短裤、黑色腿环、白色毛边袜、深蓝靴、身后蓝色羽毛燕尾、侧马尾）。
所有部件都是逐像素绘制的 RGBA 精灵，手臂用最近邻旋转摆动。"""
import numpy as np
from px_lib import Sprite, rotate

PAL = {
    'W': '#f4f7fd', 'w': '#d3e2f8', 'b': '#a9cff5', 'B': '#6fa6ec', 'c': '#bfdaf8',
    's': '#f7e3d8', 'S': '#e6c3b6', 'e': '#26339c', 'E': '#4f86f0', 'L': '#8cc4f6', 'h': '#ffffff',
    'N': '#1f2a6e', 'n': '#2f3d98', 'D': '#141a48', 'R': '#3d58cf', 'r': '#5b7ae6', 'l': '#d6e8fc',
    'G': '#dcb552', 'g': '#9a7630', 'J': '#45b8ff', 'j': '#1f7fd0', 'K': '#1c1a28', 'V': '#eef2fb', 'v': '#c7d0e6',
    'P': '#f2a2ae', 'm': '#b0404f', 'o': '#14102a',
}
P = PAL

def head_sprite():
    s = Sprite(26, 31)  # 顶部 6 行留给呆毛，头部本体 y=6..29
    oy = 6
    # 头发方块（圆角）
    for y in range(24):
        x0 = 3 if y < 2 else (2 if y < 3 else 1); x1 = 23 - x0
        for x in range(x0, x1 + 1): s.px(x + 1, y + oy, P['W'] if x < 19 else P['w'])
    for x in range(4, 20, 3): s.px(x + 1, 4 + oy, P['w']); s.px(x + 2, 5 + oy, P['w'])
    # 脸
    for y in range(9, 22):
        for x in range(5, 19): s.px(x + 1, y + oy, P['S'] if (x == 18 or y == 21) else P['s'])
    # 刘海（尖尖的发束垂到脸上）+ 眼间一缕
    bang = [3, 1, 2, 4, 2, 1, 6, 5, 2, 1, 3, 4, 1, 3]
    for i, L in enumerate(bang):
        x = 5 + i
        for y in range(9, 9 + L): s.px(x + 1, y + oy, P['W'] if y < 8 + L else P['c'])
    # 两侧鬓发，发梢渐变成浅蓝/蓝
    for side_x in (range(1, 5), range(19, 23)):
        for x in side_x:
            for y in range(8, 24):
                c = P['W'] if y < 17 else (P['b'] if y < 21 else P['B'])
                if x in (4, 19) and y > 20: continue
                s.px(x + 1, y + oy, c)
    for (x, y) in [(0, 21), (0, 22), (24, 21), (24, 22), (0, 23), (24, 23)]: s.px(x, y + oy, P['B'])
    # 呆毛：头顶左侧的圆环
    for (x, y) in [(6, 5), (5, 4), (4, 3), (4, 2), (5, 1), (6, 0), (7, 0), (8, 0), (9, 1), (9, 2), (8, 3), (7, 3), (7, 4)]: s.px(x, y, P['W'] if y < 3 else P['c'])
    return s

def eyes(s, mode, oy=6, turn=0):
    L, R = 8 + turn, 15 + turn
    if mode == 'normal':
        for x0, hl in ((L, 1), (R, 1)):
            s.rows(x0, 14 + oy, ['eee', 'ehE' if x0 == L else 'Ehe', 'EEE', 'LEL'], P)
    elif mode == 'blink':
        for x0 in (L, R): s.rows(x0, 16 + oy, ['eee'], P)
    elif mode == 'happy':
        for x0 in (L, R): s.rows(x0, 15 + oy, ['.e.', 'e.e'], P)
    elif mode == 'shock':
        for x0 in (L, R): s.rows(x0 - 1, 13 + oy, ['.ooo.', 'ohhho', 'oheho', 'ohhho', '.ooo.'], P)

def mouth(s, mode, oy=6):
    if mode == 'smile': s.rows(11, 19 + oy, ['m..m', '.mm.'], P)
    elif mode == 'open': s.rows(12, 19 + oy, ['mm', 'mm'], P)
    elif mode == 'o': s.rows(11, 19 + oy, ['.oo.', 'o..o', '.oo.'], P)
    for (x, y) in [(7, 18), (8, 18), (17, 18), (18, 18)]: s.px(x, y + oy, P['P'])

def hat_sprite():
    s = Sprite(32, 19)
    for x in range(1, 30): s.px(x, 15 if x < 14 else 14, P['D']); s.px(x, 16 if x < 14 else 15, P['N'])
    for y in range(4, 15):
        for x in range(8, 24): s.px(x, y, P['n'] if x == 9 else (P['D'] if x == 23 else P['N']))
    for x in range(8, 24): s.px(x, 10, P['V']); s.px(x, 11, P['R']); s.px(x, 12, P['R'])
    for k, h in enumerate([3, 4, 3, 5, 3]):  # 金冠尖刺
        x = 9 + k * 3
        for y in range(4 - h, 4): s.px(x, y, P['G']); s.px(x + 1, y, P['g'] if y > 4 - h else P['G'])
        s.px(x, 3 - h, P['G'])
    for x in (10, 14, 18, 22): s.px(x, 6, P['J']); s.px(x, 7, P['j'])
    s.rows(22, 9, ['.rR.', 'rRJR', 'RJJr', '.Rr.'], P)  # 侧边蓝花
    for k in range(9): s.px(25 + k // 2, 9 + k, P['V'] if k % 3 else P['l'])  # 白羽毛
    return s

def torso_sprite():
    s = Sprite(20, 21)
    for y in range(0, 19):
        x0 = 1 if 1 < y < 16 else 2
        for x in range(x0, 20 - x0): s.px(x, y, P['N'] if x < 16 else P['D'])
    for x in range(2, 6): s.px(x, 1, P['n'])
    for y in range(5, 17):
        for x in range(8, 12): s.px(x, y, P['v'] if x == 11 else P['V'])
    for y in range(5, 15, 2): s.px(7, y, P['G']); s.px(12, y, P['G'])
    for y in (6, 9, 12): s.px(5, y, P['G'])
    s.rows(7, 0, ['DDDDDD', '.RRRR.', '.RJJR.', '..jj..'], P)
    for k in range(13):  # 浅蓝斜挎带
        x, y = 3 + k, 3 + k
        s.px(x, y, P['L']); s.px(x + 1, y, P['l']); s.px(x, y + 1, P['L'])
    s.rows(3, 12, ['.RR.....RR.', 'RrRR.JJRRrR', 'RRRRJJJRRRR'.replace('JJJ', 'JJ.')[:11], '.RR.....RR.'][:4], P)
    s.rows(3, 12, ['.RR....RR..', 'RrRRJJRRrR.', 'RRRRJJRRRR.', '.RR....RR..'], P)
    for (x, y) in [(2, 4), (3, 5), (16, 4), (15, 5), (2, 9), (17, 9)]: s.px(x, y, P['G'])
    for y in range(16, 21): s.px(5, y, P['G'] if y % 2 else P['g']); s.px(14, y, P['G'] if y % 2 else P['g'])
    s.px(5, 20, P['J']); s.px(14, 20, P['J'])
    return s

def arm_sprite(glove=False):
    s = Sprite(6, 17)
    for y in range(0, 11):
        for x in range(0, 6): s.px(x, y, P['n'] if x == 1 else (P['D'] if x == 5 else P['N']))
    s.rows(0, 11, ['GgGGgG', 'gGGgGG', 'VvVVvV'], P)
    hand = P['K'] if glove else P['s']
    for y in range(14, 17):
        for x in range(1, 5): s.px(x, y, hand if not (x == 4 and not glove) else P['S'])
    return s

def leg_stand(garter=False):
    s = Sprite(7, 20)
    for y in range(4):
        for x in range(7): s.px(x, y, P['v'] if x == 6 else P['V'])
    for y in range(4, 13):
        for x in range(1, 6): s.px(x, y, P['S'] if x == 5 else P['s'])
    if garter:
        for x in range(1, 6): s.px(x, 7, P['K'])
        s.px(3, 8, P['J'])
    s.rows(0, 13, ['VlVVlVV', 'lVVlVVl', '.VlVVl.'], P)
    s.rows(0, 16, ['.NRJRN.', 'NNRRRNN', 'NNNNNND', 'DDD.DDD'], P)
    return s

def legs_sit(both=True):
    """坐姿（正面）：短裤 + 膝盖 + 垂下的小腿。both=False 时只画右侧（屏幕右）那条腿，用于翘腿。"""
    s = Sprite(18, 19)
    for y in range(5):
        for x in range(1, 17): s.px(x, y, P['v'] if y == 4 else P['V'])
    for x0 in ((2, 10) if both else (10,)):
        for y in range(5, 13):
            for x in range(x0, x0 + 6): s.px(x, y, P['S'] if x == x0 + 5 or y == 5 else P['s'])
        s.rows(x0, 12, ['VlVVlV', 'lVVlVV', 'VlVVlV'], P)
        s.rows(x0, 15, ['NRJRN.', 'NNRRNN', 'NNNNND', 'DD.DDD'], P)
    return s

def leg_cross():
    s = Sprite(21, 12)
    s.rows(0, 0, [
        'VVVVVV...............',
        'VVVVVVsss............',
        '.sssKKssssS..........',
        '..ssKKsssssS.........',
        '....SssssssssS.......',
        '......SsssssssssS....',
        '........SssssssVVl...',
        '..........SsssVlVVl..',
        '............SVlNRJRN.',
        '.............NNNRRNND',
        '..............NNNNNDD',
        '...............DDDDD.',
    ], P)
    return s

def tails_sprite():
    s = Sprite(40, 26)
    cols = [P['N'], P['N'], P['R'], P['r'], P['L'], P['l']]
    for side in (-1, 1):
        for y in range(26):
            w = 4 + int(y * 0.55)
            for i in range(w):
                x = 20 + side * (4 + i + y // 3)
                band = min(5, (i * 6) // max(1, w))
                c = cols[band] if side > 0 else cols[min(5, band)]
                if (x + y) % 5 == 0 and band > 1: c = P['B']
                s.px(x, y, c)
    return s

def pony_sprite():
    s = Sprite(9, 36)
    for y in range(36):
        x0 = 2 + int(2 * np.sin(y / 5.0)); w = 5 if y < 26 else max(1, 5 - (y - 26) // 2)
        c = P['W'] if y < 14 else (P['c'] if y < 22 else (P['b'] if y < 29 else P['B']))
        for x in range(x0, x0 + w): s.px(x, y, c if x < x0 + w - 1 else P['w'] if y < 14 else P['B'])
    return s

HEAD_BASE = head_sprite(); HAT = hat_sprite(); TORSO = torso_sprite()
ARM_R = arm_sprite(glove=True); ARM_L = arm_sprite(glove=False)
LEG_STAND_R = leg_stand(garter=True); LEG_STAND_L = leg_stand()
LEGS_SIT = legs_sit(True); LEGS_SIT_ONE = legs_sit(False); LEG_CROSS = leg_cross()
TAILS = tails_sprite(); PONY = pony_sprite()
_head_cache = {}

def head_with(eye, mth, turn):
    k = (eye, mth, turn)
    if k not in _head_cache:
        h = Sprite(26, 31); h.a = HEAD_BASE.a.copy(); eyes(h, eye, turn=turn); mouth(h, mth); _head_cache[k] = h
    return _head_cache[k]

def blit_rot(cv, spr, pivot, angle, at):
    a, pv = rotate(spr.a, pivot, angle)
    cv.blit(a, at[0] - pv[0], at[1] - pv[1])

def draw_furina(cv, st):
    """st: x, y（髋部中心，世界像素）, legs('sit'|'cross'|'lift'|'stand'), bob, lean, armR, armL（度）, eyes, mouth, turn, headDy, hatDy, pony"""
    x, y, ln = int(round(st['x'])), int(round(st['y'])), int(round(st['lean']))
    cv.blit(TAILS.a, x - 20, y - 8 + (2 if st['legs'] == 'stand' else 0))
    cv.blit(PONY.a, x + 9 + ln + int(st['pony']), y - 34)
    if st['legs'] == 'stand':
        cv.blit(LEG_STAND_R.a, x - 8, y); cv.blit(LEG_STAND_L.a, x + 1, y)
    elif st['legs'] == 'sit':
        cv.blit(LEGS_SIT.a, x - 9, y)
    else:
        cv.blit(LEGS_SIT_ONE.a, x - 9, y)
        ang = -24 if st['legs'] == 'lift' else st['bob']
        blit_rot(cv, LEG_CROSS, (2, 1), ang, (x - 7, y + 2))
    tx, ty = x - 10 + ln, y - 19
    cv.blit(TORSO.a, tx, ty)
    blit_rot(cv, ARM_R, (3, 1), st['armR'], (tx + 1, ty + 2))
    blit_rot(cv, ARM_L, (3, 1), st['armL'], (tx + 18, ty + 2))
    hx, hy = x - 13 + ln + int(st.get('headDx', 0)), ty - 28 + int(st['headDy'])
    cv.blit(head_with(st['eyes'], st['mouth'], st['turn']).a, hx, hy)
    cv.blit(HAT.a, hx - 1, hy - 6 + int(st['hatDy']))
    return (hx + 13, hy + 18)  # 头部中心（世界像素）

def hand_pos(st, side):
    x, y, ln = st['x'], st['y'], st['lean']
    tx, ty = x - 10 + ln, y - 19
    sx, sy = (tx + 1, ty + 2) if side < 0 else (tx + 18, ty + 2)
    a = np.radians(st['armR'] if side < 0 else st['armL'])
    return (sx + np.sin(a) * 15, sy + np.cos(a) * 15)
