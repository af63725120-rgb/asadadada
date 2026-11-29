import * as THREE from 'three';

// 全片 180 秒。镜头、字幕、章节、黑场都集中在这里，便于修改节奏和文案。
export const DURATION = 180;
export const RING = { r: 165, tube: 16, y: -92, torrentAngle: -0.5 };
export const HERO = { x: -45, z: -42 };
export const INTERIOR = new THREE.Vector3(3000, 0, 0);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const easeOut = u => 1 - Math.pow(1 - clamp(u), 3);
const lerpV = (a, b, u) => a.clone().lerp(b, u);
const polar = (r, a, y) => V(Math.cos(a) * r, y, Math.sin(a) * r);
const I = (x, y, z) => INTERIOR.clone().add(V(x, y, z));

export const SHOTS = [
  // 01 天上来的水：沿着从高空坠落的水瀑下降
  { t0: 0, t1: 8, cam: u => {
    const a = RING.torrentAngle, T = polar(RING.r, a, 0), out = polar(1, a, 0), tan = polar(1, a + Math.PI / 2, 0);
    const y = 345 - 300 * ease(u);
    const pos = T.clone().add(out.multiplyScalar(170)).add(tan.multiplyScalar(-90)); pos.y = y;
    const look = T.clone().lerp(V(0, 0, 0), 0.35 * ease(u)); look.y = y + 30 - 90 * ease(u);
    return { pos, look, fog: [300, 2200], fgRain: 0.15 };
  } },
  // 02 落到一条安静的雨中街道
  { t0: 8, t1: 16, cam: u => ({ pos: lerpV(V(-34, 16, 3), V(-24, 3.4, 2.2), easeOut(u)), look: lerpV(V(20, 2, -1), V(30, 4.2, 0), easeOut(u)), fog: [12, 120], nearRain: true, fgRain: 0.55 }) },
  // 03 生存难度卡（背景虚化继续缓推）
  { t0: 16, t1: 28, cam: u => ({ pos: lerpV(V(-24, 3.4, 2.2), V(-15, 3.2, 1.6), u), look: V(30, 4.2, 0), fog: [12, 120], nearRain: true, fgRain: 0.3, blur: 7, dim: 0.62 }) },
  // 04 起源：稳定的雨城 C-1305
  { t0: 28, t1: 38, cam: u => { const a = 0.35 + 0.7 * u; return { pos: polar(270, a, 92).add(V(-70, 0, 0)), look: V(-70, 22, 0), fog: [180, 900], fgRain: 0 }; } },
  // 05 夜雨市从蓝色通道靠近
  { t0: 38, t1: 48, cam: u => ({ pos: lerpV(V(30, 70, 420), V(50, 84, 440), u), look: lerpV(V(30, 26, 0), V(20, 30, 0), u), fog: [260, 1150], fgRain: 0 }) },
  // 06 无声碰撞，碎片重组
  { t0: 48, t1: 58, cam: u => ({ pos: lerpV(V(50, 84, 440), V(10, 150, 330), ease(u)), look: lerpV(V(15, 30, 0), V(0, 35, 0), ease(u)), fog: [260, 1250], fgRain: 0 }) },
  // 07 断裂的道路
  { t0: 58, t1: 68, cam: u => {
    const w = ease(u / 0.82);
    const pos = V(22 + 60 * w, 2.2, 1.6);
    const down = ease((u - 0.7) / 0.3);
    return { pos, look: V(pos.x + 30, 0.4 - 30 * down, 1.0), fog: [25, 320], nearRain: true, fgRain: 0.45 };
  } },
  // 08 不连续的地表（升降镜头）
  { t0: 68, t1: 78, cam: u => ({ pos: lerpV(V(-150, 4, 120), V(-105, 95, 175), ease(u)), look: lerpV(V(-10, 0, 5), V(0, -10, 0), ease(u)), fog: [60, 560], fgRain: 0.25 }) },
  // 09 拼接建筑（环绕）
  { t0: 78, t1: 88, cam: u => { const a = 1.9 + 1.2 * ease(u); return { pos: polar(78, a, 24 + 12 * u).add(V(HERO.x, 0, HERO.z)), look: V(HERO.x - 4, 16, HERO.z - 4), fog: [40, 420], fgRain: 0.25 }; } },
  // 10 居民楼内部
  { t0: 88, t1: 98, cam: u => ({ pos: lerpV(I(-8.2, 3.4, 6.6), I(-5.2, 3.1, 4.6), ease(u)), look: lerpV(I(3, 1.6, -3.5), I(10, 4.2, -2), ease(u)), fog: [30, 420], fgRain: 0.2 }) },
  // 11 碎片带（横移）
  { t0: 98, t1: 107, cam: u => { const a = -0.25 + 0.55 * u; return { pos: polar(152, a, 22), look: polar(100, a + 0.45, 12), fog: [30, 520], fgRain: 0.15 }; } },
  // 12 远方尖碑
  { t0: 107, t1: 116, cam: u => ({ pos: lerpV(V(-6, 78, 70), V(6, 82, 62), u), look: V(0, 120, -760), fog: [80, 1600], nearRain: true, fgRain: 0.4 }) },
  // 13 碎裂的天空盒（仰摇）
  { t0: 116, t1: 125, cam: u => ({ pos: lerpV(V(34, 34, 34), V(30, 38, 30), u), look: lerpV(V(-20, 50, -30), V(-12, 135, -24), ease(u)), fog: [60, 700], nearRain: true, fgRain: 0.25 }) },
  // 14 贴图错误
  { t0: 125, t1: 134, cam: u => { const a = 0.2 + 2.6 * u; return { pos: V(0, 66, 0), look: polar(62, a, 126), fog: [60, 760], fgRain: 0.2 }; } },
  // 15 落入虚空的雨
  { t0: 134, t1: 144, cam: u => { const a = 2.55; return { pos: polar(140, a, 12 - 72 * ease(u)).add(polar(1, a + Math.PI / 2, 30)), look: polar(84, a, -2 - 55 * ease(u)), fog: [60, 820], fgRain: 0.2 }; } },
  // 16 环形水柱（沿水流跟拍）
  { t0: 144, t1: 154, cam: u => { const a = 0.9 + 0.55 * u; return { pos: polar(RING.r + 80, a, RING.y + 48), look: polar(RING.r - 10, a + 0.55, RING.y - 4), fog: [80, 950], fgRain: 0.1 }; } },
  // 17 巨眼（俯视拉远）
  { t0: 154, t1: 164, cam: u => { const e = ease(u); return { pos: V(0, 260 + 1050 * e, 240 * (1 - e) + 0.5), look: V(0, -40, 0), up: [0, 0, -1], fog: [900, 6000], fgRain: 0, iris: 0.22 * ease((u - 0.25) / 0.5) }; } },
  // 18 入口：在 C-1305 中顺着水流前行
  { t0: 164, t1: 170, cam: u => { const A = V(-620, -20, -60); const pos = A.clone().add(V(-70 + 230 * u, 4.5 + 30 * ease((u - 0.55) / 0.45), 0)); return { pos, look: pos.clone().add(V(60, -2 - 4 * u, 6 * u)), fog: [40, 950], nearRain: true, fgRain: 0.4 }; } },
  // 19 出口：原路返回
  { t0: 170, t1: 176, cam: u => ({ pos: lerpV(V(-200, 40, 70), V(-540, 130, 230), ease(u)), look: V(0, -30, 0), fog: [120, 1600], fgRain: 0.15 }) },
  // 20 片尾
  { t0: 176, t1: 180, cam: () => ({ pos: V(-540, 130, 230), look: V(0, -30, 0), fog: [120, 1600], fgRain: 0 }) },
];

// [开始, 结束, 字幕]
export const SUBS = [
  [0.9, 4.8, '欢迎来到 Level C-1305.2，江介市，亲爱的流浪者。'],
  [5.0, 9.6, '你可能会想到“黄河之水天上来”，'],
  [9.9, 15.6, '但这里仅仅只是一座雨中的城市而已。不必惊慌。'],
  [19.3, 25.8, 'Level C-1305.2，生存难度：等级 2。不安全，不稳定，实体绝迹。'],
  [28.8, 33.2, 'Level C-1305 常年降雨，但结构一直很稳定，'],
  [33.4, 37.6, '城市边界、地表与天空盒从未改变，排水系统也仍在运作。'],
  [38.6, 42.8, '一次例行观测中，蓝色通道里出现了一片模糊的暗影。'],
  [43.0, 47.6, '它是北方的夜雨市（Level C-1305.1），正逐渐靠近。'],
  [48.6, 52.8, '两座城市相撞，却没有爆炸。'],
  [53.0, 57.6, '剥落的碎片在虚空中拼成了新的子层级：C-1305.2。'],
  [58.8, 62.8, '这里没有连续的道路。标线、井盖、排水沟都还在，'],
  [63.0, 67.6, '但路面可能在任何地方戛然而止。'],
  [68.6, 72.8, '不要靠建筑判断方向和距离，'],
  [73.0, 77.6, '这里的区域不再遵守原来城市的空间关系。'],
  [78.6, 82.8, '一栋楼可能拥有前者的外墙，却连着后者的楼梯间。'],
  [83.0, 87.6, '有的完整却悬在半空，有的只剩几面墙和裸露的钢筋。'],
  [88.6, 92.8, '最常见的是夜雨市的居民楼，错误拼接的楼梯可能让你坠入虚空。'],
  [93.0, 97.6, '屋里的物品相互穿模，基本无法使用。'],
  [98.6, 106.6, '路灯、栏杆、空调外机、排水管悬浮在城区四周，它们不能当作落脚点。'],
  [107.6, 111.6, '远处能看到 C-1305 中心广场的尖碑，常年被浓雾笼罩。'],
  [111.8, 115.6, '它是否在碰撞中受损，目前无法确认。不要把它当作路标。'],
  [116.6, 124.6, '天空盒没有消失，而是碎成若干片，悬浮在城区上空。'],
  [125.6, 129.8, '部分天空盒像贴图出错一样，变成铅灰或灰黑色；'],
  [130.0, 133.6, '碰撞严重的区域失去了颜色，里面嵌着楼体的碎块。'],
  [134.6, 139.0, '雨水不会因为下方没有地面而停下，'],
  [139.2, 143.6, '也不会改变方向，就这样落出城区的边缘。'],
  [144.6, 149.0, '但这些雨水并没有离开。它们被层级束缚，'],
  [149.2, 153.6, '在外围汇成一条巨大的环形水柱。'],
  [154.6, 158.8, '从远处看，整个层级就像一只巨大的眼睛。'],
  [159.0, 163.6, '这，就是你刚才以为的“天上来的水”。'],
  [164.4, 169.8, '入口：在 C-1305 或 C-1305.1 中顺着水流方向前行，一段时间后即可抵达。'],
  [170.4, 174.4, '出口：原路返回。'],
];

// [开始, 结束, 编号, 中文, 英文]
export const CHAPTERS = [
  [28, 58, '01', '起源', 'ORIGIN'],
  [58, 78, '02', '地表与道路', 'GROUND'],
  [78, 98, '03', '建筑', 'BUILDINGS'],
  [98, 116, '04', '碎片带与尖碑', 'DEBRIS · OBELISK'],
  [116, 134, '05', '天空盒', 'SKYBOX'],
  [134, 164, '06', '雨水与环形水柱', 'RAIN · WATER RING'],
  [164, 176, '07', '入口与出口', 'ENTRANCE · EXIT'],
];

// [开始, 结束, 类型]：in 淡入、out 淡出、dip 过黑、hold 全黑
export const FADES = [
  [0, 0.9, 'in'],
  [27.6, 28.4, 'dip'],
  [57.6, 58.4, 'dip'],
  [87.6, 88.4, 'dip'],
  [163.6, 164.4, 'dip'],
  [174.4, 175.8, 'out'],
  [175.8, 176.2, 'hold'],
  [176.2, 176.8, 'in'],
  [179.2, 180, 'out'],
];
