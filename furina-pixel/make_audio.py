# 8-bit 版音效床（48kHz 立体声）：八音盒旋律、大提琴低音、开幕风声、收音机电流与调台、拍击声、电视雪花、雨声
# 《苦行冬南山》原音频需另行混入 35.5–44.4 秒（此处只留低电流底噪）
import numpy as np, wave, sys

SR, DUR = 48000, 60.0
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(7)
out = np.zeros(N)

def env(a, b, fade=0.3):
    e = np.clip((t - a) / fade, 0, 1) * np.clip((b - t) / fade, 0, 1)
    return e

def noise(color='white'):
    w = rng.standard_normal(N)
    if color == 'brown':
        b = np.cumsum(w); b -= np.convolve(b, np.ones(4801) / 4801, 'same'); return b / np.max(np.abs(b))
    return w

def lowpass(x, fc):
    from scipy.signal import butter, lfilter
    bb, aa = butter(2, fc / (SR / 2)); return lfilter(bb, aa, x)

def bandpass(x, lo, hi):
    return lowpass(x, hi) - lowpass(x, lo)

def tone(f, start, dur, amp, decay=3.0, harm=(1, 0.5, 0.25)):
    i0, i1 = int(start * SR), min(N, int((start + dur) * SR))
    tt = t[i0:i1] - start
    s = sum(h * np.sign(np.sin(2 * np.pi * f * (k + 1) * tt)) * 0.55 for k, h in enumerate(harm[:2]))  # 方波（8-bit）
    out[i0:i1] += amp * s * np.exp(-decay * tt) * np.clip(tt / 0.005, 0, 1)

# 剧场底噪
room = lowpass(noise(), 400) * 0.02
out += room

# 八音盒旋律（五声音阶，0–32 s 与 46–52 s）
scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.7]
melody = [0, 2, 4, 5, 4, 2, 3, 1, 0, 2, 4, 6, 5, 4, 2, 0]
def music_box(a, b, amp):
    k = 0; s = a
    while s < b:
        f = scale[melody[k % len(melody)]]
        tone(f, s, 1.6, amp, decay=2.6, harm=(1, 0.3, 0.12))
        if k % 4 == 0: tone(f / 2, s, 2.0, amp * 0.6, decay=1.5)
        s += 0.5; k += 1
music_box(0.6, 31.8, 0.05)
music_box(46.2, 52.0, 0.04)

# 大提琴般的低音持续（开场与开幕）
for f, a in [(65.4, 0.06), (98.0, 0.035), (130.8, 0.02)]:
    out += a * np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 4.5 * t)) * env(0.3, 12.5, 1.5)
# 开幕：弦乐上扬 + 幕布风声
sw = np.clip((t - 6.0) / 5.5, 0, 1)
for k, f in enumerate([196, 246.9, 293.7, 392]):
    out += 0.025 * np.sin(2 * np.pi * f * (1 + 0.002 * k) * t) * env(6.0, 13.5, 1.2) * (0.3 + 0.7 * sw)
whoosh = bandpass(noise(), 300, 2500) * env(6.2, 11.4, 1.5) * 0.14
out += whoosh

# 收音机：咔哒声、电流、调台扫频（32.3–35.5），播放段底噪（35.5–44.4）
i = int(32.3 * SR); out[i:i + 300] += np.hanning(300) * 0.5
stat = bandpass(noise(), 800, 4000)
out += stat * (env(32.3, 35.6, 0.05) * 0.18 + env(35.6, 44.42, 0.05) * 0.04)
sweep_f = 700 + 1800 * np.clip((t - 32.5) / 2.8, 0, 1) + 120 * np.sin(2 * np.pi * 7 * t)
phase = 2 * np.pi * np.cumsum(sweep_f) / SR
out += 0.05 * np.sin(phase) * env(32.5, 35.4, 0.1)
# 拍击收音机：低频闷响 + 硬切静音
i = int(44.42 * SR); tt = np.arange(int(0.25 * SR)) / SR
out[i:i + len(tt)] += 0.5 * np.sin(2 * np.pi * 110 * tt) * np.exp(-tt * 25) + 0.2 * rng.standard_normal(len(tt)) * np.exp(-tt * 60)

# 起身前的弦乐、揭布风声、电视雪花、低频过渡与雨声
for k, f in enumerate([220, 277.2, 329.6]):
    out += 0.02 * np.sin(2 * np.pi * f * t) * env(52.0, 55.2, 0.8) * np.clip((t - 52) / 3, 0, 1)
out += bandpass(noise(), 500, 3500) * env(54.35, 55.3, 0.12) * 0.2
out += bandpass(noise(), 1000, 6000) * env(54.9, 55.75, 0.03) * 0.16
rum = lowpass(noise(), 120)
out += rum / np.max(np.abs(rum)) * env(55.6, 60.2, 1.2) * 0.25
rain = bandpass(noise(), 600, 7000)
out += rain * env(55.7, 60.2, 1.5) * 0.12

# 动漫小人音效：自我介绍的星光叮铃、震惊“噔！”、跳下椅子的“啵嘤”、响指与魔法闪光
for k in range(6): tone(1568 * (1 + 0.12 * k), 21.2 + k * 0.12, 0.8, 0.05, decay=5, harm=(1, 0.2))
tone(392, 38.45, 0.25, 0.22, decay=8, harm=(1, 0.6, 0.3)); tone(784, 38.6, 0.5, 0.18, decay=5, harm=(1, 0.5, 0.2))
i0 = int(52.4 * SR); tt = np.arange(int(0.45 * SR)) / SR
out[i0:i0 + len(tt)] += 0.18 * np.sin(2 * np.pi * np.cumsum(260 + 500 * tt * np.exp(-tt * 3) + 60 * np.sin(2 * np.pi * 14 * tt)) / SR) * np.exp(-tt * 5)
i0 = int(53.3 * SR); tt = np.arange(int(0.12 * SR)) / SR; out[i0:i0 + len(tt)] += 0.2 * np.sin(2 * np.pi * 140 * tt) * np.exp(-tt * 40)
i0 = int(54.45 * SR); out[i0:i0 + 240] += np.hanning(240) * 0.55
for k in range(8): tone(1318.5 * 2 ** (k / 6), 54.5 + k * 0.07, 0.9, 0.05, decay=4, harm=(1, 0.25))

# 总淡入淡出、限幅
out *= np.clip(t / 0.8, 0, 1) * np.clip((60 - t) / 1.4, 0, 1)
out = np.tanh(out * 1.6) * 0.8
# 8-bit 质感：采样保持降到 ~12 kHz + 6 bit 量化
out = np.repeat(out[::4], 4)[:N]
out = np.round(out * 32) / 32
st = np.stack([out, np.roll(out, 24)], 1)
pcm = (st * 32767).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', sys.argv[1])
