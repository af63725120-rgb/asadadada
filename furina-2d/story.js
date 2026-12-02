// 全片 60 秒：镜头（世界坐标中心 + 缩放）、姿势关键帧、字幕、事件
import { LAYOUT } from './scene2d.js';
export const DURATION = 60;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;

const SIT = { x: 900, y: 752, scale: 1, lean: 0, headTilt: 0.04, turn: -0.1, armR: { a: -0.25, e: 0.95 }, armL: { a: 0.3, e: -1.0 }, cross: 1, stand: 0, lift: 0 };
const P = { SIT };
P.TALK1 = { ...SIT, headTilt: -0.06, turn: -0.2, armR: { a: -2.25, e: 0.55 } };
P.TALK2 = { ...SIT, headTilt: 0.08, turn: 0.15, armR: { a: -1.55, e: -0.5 }, lean: -0.03 };
P.CHEST = { ...SIT, headTilt: 0.1, turn: 0, armR: { a: -0.35, e: 2.45 } };
P.FROZEN = { ...SIT, headTilt: -0.08, turn: 0.95, lean: -0.05, armR: { a: -2.4, e: -0.35 }, armL: { a: 2.35, e: 0.35 }, lift: 1 };
P.TAP = { ...SIT, lean: 0.3, headTilt: 0.2, turn: 0.85, armL: { a: 1.95, e: 0.35 } };
P.HAT = { ...SIT, headTilt: -0.1, turn: -0.15, armL: { a: 2.75, e: -1.2 } };
P.STAND = { x: 1000, y: 840, scale: 1.06, lean: 0, headTilt: 0, turn: 0.2, armR: { a: -0.4, e: 0.2 }, armL: { a: 0.4, e: -0.2 }, cross: 0, stand: 1, lift: 0 };
P.POINT = { ...P.STAND, turn: 0.6, headTilt: -0.05, armL: { a: 1.95, e: -0.1 } };
P.SNAP = { ...P.STAND, turn: 0.35, headTilt: -0.1, lean: -0.05, armL: { a: 2.85, e: -0.25 }, armR: { a: -0.7, e: 0.4 } };
P.BOW = { ...P.STAND, x: 980, turn: 0, headTilt: 0.08, armL: { a: 2.2, e: 0.25 }, armR: { a: -2.2, e: -0.25 } };
export const POSES = P;

export const KEYS = [
  [0, 'SIT'], [20.2, 'SIT'], [20.8, 'TALK1'], [23.3, 'TALK1'], [24.0, 'TALK2'], [26.6, 'TALK2'], [27.3, 'TALK1'],
  [29.2, 'TALK1'], [29.9, 'CHEST'], [31.6, 'CHEST'], [32.3, 'SIT'],
  [38.2, 'SIT'], [38.5, 'FROZEN'], [44.2, 'FROZEN'], [44.5, 'TAP'], [44.9, 'TAP'], [45.4, 'SIT'],
  [45.9, 'HAT'], [47.3, 'HAT'], [48.1, 'TALK1'], [50.6, 'TALK2'], [51.8, 'SIT'],
  [52.3, 'SIT'], [53.3, 'STAND'], [53.6, 'STAND'], [54.0, 'POINT'], [54.25, 'POINT'], [54.45, 'SNAP'], [55.3, 'BOW'], [60, 'BOW'],
];

const S = LAYOUT.tvScreen;
// 镜头：世界坐标中心 (cx, cy) 与缩放 z
export const SHOTS = [
  { t0: 0, t1: 6, cam: u => ({ cx: 960, cy: 540, z: lerp(1.0, 1.04, ease(u)) }) },
  { t0: 6, t1: 12, cam: u => ({ cx: lerp(960, 990, ease(u)), cy: lerp(540, 600, ease(u)), z: lerp(1.04, 1.25, ease(u)) }) },
  { t0: 12, t1: 20, cam: u => ({ cx: lerp(990, 1040, ease(u)), cy: lerp(600, 650, ease(u)), z: lerp(1.25, 1.75, ease(u)) }) },
  { t0: 20, t1: 32, cam: u => ({ cx: lerp(910, 905, u), cy: lerp(610, 600, u), z: lerp(2.2, 2.45, u) }) },
  { t0: 32, t1: 38, cam: u => ({ cx: lerp(1080, 1086, u), cy: lerp(678, 672, u), z: lerp(3.7, 3.95, u) }) },
  { t0: 38, t1: 44, cam: u => ({ cx: lerp(930, 940, u), cy: lerp(590, 585, u), z: lerp(2.8, 3.0, u) }) },
  { t0: 44, t1: 52, cam: u => ({ cx: lerp(990, 980, u), cy: lerp(650, 640, u), z: lerp(2.0, 2.15, u) }) },
  { t0: 52, t1: 55.4, cam: u => ({ cx: lerp(1040, 1100, ease(u)), cy: lerp(680, 690, ease(u)), z: lerp(1.8, 1.9, ease(u)) }) },
  { t0: 55.4, t1: 60, cam: u => { const e = clamp(u / 0.92) ** 2.4; return { cx: lerp(1110, S.x, ease(u * 1.6)), cy: lerp(690, S.y, ease(u * 1.6)), z: lerp(1.9, 1920 / (S.w * 0.92), e) }; } },
];

// [开始, 结束, 类型, 文本]
export const SUBS = [
  [20.4, 24.6, 'host', '欢迎收听《拾枝后室》，我是本期的主讲人——芙宁娜。'],
  [24.8, 28.4, 'host', '今晚，我们要去一座一直在下雨的城市。'],
  [28.6, 31.8, 'host', '不，准确地说，是两座城市碰撞后留下的……残骸。'],
  [32.6, 35.4, 'radio', '（杂音）……这里是中原……下面为大家带来——《苦行冬南山》！'],
  [35.6, 39.6, 'radio', '正在播放：《苦行冬南山》'],
  [39.8, 43.8, 'radio', '（伙伴们）“音量开大点！”“别碰那个旋钮——”'],
  [44.8, 48.2, 'host', '咳……刚才那是来自中原一群伙伴的《苦行冬南山》。看来信号又串台了。'],
  [48.4, 51.9, 'host', '总之，本期我们要介绍的是——Level C-1305.2，江介市。'],
  [53.2, 55.2, 'host', '请看。'],
];
export const EVENTS = {
  curtainOpen: [6.2, 11.2], spot: [7.5, 11.5], radioOn: [32.3, 44.45], notes: [35.5, 44.4],
  sparkleName: [21.2, 24.4], shock: [38.45, 44.3], hop: [52.3, 53.3], snap: 54.45, cloth: [54.5, 56.4],
  tvStatic: [54.9, 55.7], tvCity: 55.7, fadeOut: [58.6, 60],
};
