import * as THREE from 'three';

// 全片 60 秒：镜头、姿势关键帧、字幕集中在这里
export const DURATION = 60;
export const TABLE = { x: 0.8, z: 0.02, top: 0.72 };
export const RADIO = { x: 0.5, z: 0.1 };
export const TV = { x: 0.92, z: -0.04, w: 0.5, h: 0.42, d: 0.4 };
export const TV_SCREEN = new THREE.Vector3(TV.x - 0.03, TABLE.top + 0.21, TV.z + TV.d / 2 + 0.01);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const easeIn = u => clamp(u) ** 2.2;
const lerpV = (a, b, u) => a.clone().lerp(b, u);

// ---------- 姿势 ----------
const SIT = {
  pos: [0, 0.535, 0.04], rot: [0, 0, 0],
  spine: [-0.08, 0, 0], neck: [0.05, 0, 0], head: [0.04, -0.08, 0.04],
  shR: [-0.25, 0, -0.32], elR: [-1.15, 0, 0], hdR: [0, 0, 0.2],
  shL: [-0.55, 0, 0.22], elL: [-0.95, 0.3, 0], hdL: [0, 0, -0.2],
  hipL: [-1.42, 0.12, -0.08], knL: [1.38, 0, 0], anL: [0.1, 0, 0],
  hipR: [-1.66, 0.1, 0.34], knR: [1.62, 0, 0.12], anR: [0.3, 0, 0],
  tailR: [0.6, 0, -1.05], tailL: [0.6, 0, 1.05],
};
const P = { SIT };
P.TALK1 = { ...SIT, shR: [-0.95, 0.2, -0.55], elR: [-1.7, 0.4, 0], hdR: [0.2, -0.4, 0.35], head: [0, -0.12, 0.08], spine: [-0.04, -0.06, 0] };
P.TALK2 = { ...SIT, shR: [-1.15, 0.4, -0.75], elR: [-1.25, 0.5, 0], hdR: [0.4, -0.6, 0.5], head: [-0.05, 0.08, -0.05], spine: [-0.03, 0.05, 0] };
P.CHEST = { ...SIT, shR: [-0.55, 0.3, 0.12], elR: [-2.25, 0.5, 0], hdR: [0, 0.4, 0], head: [0.1, -0.05, 0.1], spine: [-0.02, -0.04, 0] };
P.FROZEN = {
  ...SIT, spine: [-0.14, 0.22, 0], neck: [0, 0.3, 0], head: [-0.05, 0.62, -0.06],
  shR: [-0.5, 0, -0.65], elR: [-1.5, 0, 0], hdR: [0, 0, 0.5],
  shL: [-0.45, 0, 0.75], elL: [-1.45, 0, 0], hdL: [0, 0, -0.5],
  hipR: [-2.05, 0.05, 0.3], knR: [0.75, 0, 0.1], anR: [-0.4, 0, 0],
};
P.TAP = {
  ...SIT, pos: [0.06, 0.535, 0.04], spine: [0, 0.35, -0.55], neck: [0, 0.1, 0.2], head: [0.1, 0.3, 0.15],
  shL: [-0.5, -0.2, 2.1], elL: [-0.35, 0, 0], hdL: [-0.4, 0, -0.3],
};
P.HAT = { ...SIT, shR: [-0.35, 0, -1.55], elR: [-2.05, 0.2, 0], hdR: [0.3, 0, 0.4], head: [0.05, -0.1, -0.12], spine: [-0.06, -0.05, 0] };
P.STAND = {
  pos: [0.3, 0.355, 0.42], rot: [0, 0.55, 0],
  spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0.1, 0],
  shR: [0, 0, -0.35], elR: [-0.3, 0, 0], hdR: [0, 0, 0.1],
  shL: [0, 0, 0.35], elL: [-0.3, 0, 0], hdL: [0, 0, -0.1],
  hipL: [-0.05, 0, 0.06], knL: [0.05, 0, 0], anL: [0, 0, 0],
  hipR: [0.05, 0, -0.06], knR: [0.08, 0, 0], anR: [0, 0, 0],
  tailR: [0.1, 0, -0.15], tailL: [0.1, 0, 0.15],
};
P.POINT = { ...P.STAND, spine: [0.05, 0.1, 0], head: [-0.1, 0.25, 0], shL: [-1.55, 0, 0.35], elL: [-0.15, 0, 0], hdL: [0, 0, 0], shR: [0.1, 0, -0.6] };
P.SNAP = { ...P.STAND, spine: [-0.12, -0.2, 0], head: [-0.2, 0.15, 0], shL: [-2.7, 0, 0.5], elL: [-0.25, 0, 0], shR: [0, 0, -0.9], elR: [-0.6, 0, 0] };
P.BOW = { ...P.SNAP, pos: [0.22, 0.355, 0.5], rot: [0, 0.3, 0], shL: [-2.2, 0, 1.0], shR: [-0.3, 0, -1.2], spine: [-0.08, -0.1, 0.05], head: [0, 0.35, 0.05] };
export const POSES = P;

// [时间, 姿势]，相邻关键帧之间平滑插值
export const KEYS = [
  [0, 'SIT'], [20.2, 'SIT'], [21.0, 'TALK1'], [23.3, 'TALK1'], [24.1, 'TALK2'], [26.6, 'TALK2'], [27.4, 'TALK1'],
  [29.2, 'TALK1'], [30.0, 'CHEST'], [31.6, 'CHEST'], [32.4, 'SIT'],
  [38.2, 'SIT'], [38.55, 'FROZEN'], [44.2, 'FROZEN'], [44.55, 'TAP'], [44.9, 'TAP'], [45.5, 'SIT'],
  [46.0, 'HAT'], [47.3, 'HAT'], [48.2, 'TALK1'], [50.8, 'TALK2'], [51.8, 'SIT'],
  [52.3, 'SIT'], [53.3, 'STAND'], [53.6, 'STAND'], [54.0, 'POINT'], [54.25, 'POINT'], [54.45, 'SNAP'], [55.4, 'BOW'], [60, 'BOW'],
];

// ---------- 镜头 ----------
const orbit = (r, a, y, c) => V(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r);
const SEAT = V(0, 0.95, 0);
export const SHOTS = [
  { t0: 0, t1: 6, cam: u => ({ pos: lerpV(V(0, 1.7, 13.5), V(0, 1.85, 11.4), ease(u)), look: V(0, 2.5, 3.6) }) },
  { t0: 6, t1: 12, cam: u => ({ pos: lerpV(V(0, 1.85, 11.4), V(0, 1.6, 8.0), ease(u)), look: lerpV(V(0, 2.5, 3.6), V(0.25, 0.95, 0), ease(u)) }) },
  { t0: 12, t1: 20, cam: u => ({ pos: orbit(lerpN(4.2, 3.0, ease(u)), lerpN(-0.75, 0.08, ease(u)), lerpN(1.4, 1.15, ease(u)), V(0.3, 0, 0)), look: V(0.3, 0.8, 0) }) },
  { t0: 20, t1: 32, cam: u => ({ pos: lerpV(V(0.05, 1.0, 2.05), V(0.03, 0.97, 1.65), u), look: V(0.04, 0.84, 0) }) },
  { t0: 32, t1: 38, cam: u => ({ pos: lerpV(V(0.74, 0.98, 0.74), V(0.7, 0.95, 0.64), u), look: V(RADIO.x + 0.03, 0.83, RADIO.z) }) },
  { t0: 38, t1: 44, cam: u => ({ pos: lerpV(V(0.4, 0.98, 1.55), V(0.36, 0.96, 1.38), u), look: V(0.12, 0.84, 0.05) }) },
  { t0: 44, t1: 52, cam: u => ({ pos: lerpV(V(0.45, 1.1, 2.4), V(0.38, 1.05, 2.1), u), look: V(0.3, 0.8, 0) }) },
  { t0: 52, t1: 55.4, cam: u => ({ pos: lerpV(V(0.8, 1.15, 2.6), V(0.95, 1.1, 2.3), u), look: lerpV(V(0.4, 0.75, 0.1), V(0.65, 0.85, 0), ease(u)) }) },
  { t0: 55.4, t1: 60, cam: u => {
    const e = easeIn(u / 0.95);
    return { pos: lerpV(V(1.55, 1.1, 1.9), V(TV_SCREEN.x, TV_SCREEN.y, TV_SCREEN.z + 0.12), e), look: lerpV(V(0.9, 0.9, 0), TV_SCREEN, ease(u * 2)) };
  } },
];
function lerpN(a, b, u) { return a + (b - a) * u; }

// [开始, 结束, 类型, 文本]  type: host 主讲人 / radio 收音机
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

// 各种事件时间
export const EVENTS = {
  curtainOpen: [6.2, 11.2], spotSet: [7.5, 11.5], radioOn: [32.3, 44.45], notes: [35.5, 44.4],
  cloth: [54.45, 56.6], tvStatic: [54.9, 55.7], tvCity: 55.7, fadeOut: [58.6, 60],
  sparkleName: [21.2, 24.4], shock: [38.45, 44.3], snap: 54.45,
};
