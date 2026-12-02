import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

// 低多边形人物：按三视图（白发蓝梢、侧马尾、带金冠的深蓝礼帽、深蓝燕尾外套、白短裤、腿环、白袜、深蓝高跟鞋）程序化搭建
// 关节层级：root(骨盆) → spine → neck → head；spine → 肩 → 肘 → 手；root → 髋 → 膝 → 踝

const C = {
  skin: '#f9e6dc', hair: '#f3f6fb', hairTip: '#9fcdf3', hairDeep: '#6fa6e6',
  navy: '#1e2a6e', navyDark: '#151d4f', royal: '#3550c8', blue: '#3c6ee0', light: '#8cc6f2',
  white: '#eef2f8', gold: '#c9a454', gem: '#45b8ff', black: '#1a1c22', ruffle: '#2a2f7a', mouth: '#b4505c',
};
const hsh = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };

// 非索引 + 顶点色；可按 y 做两色渐变（发梢变蓝）
function prep(g, color, { grad = null, jit = 0.03, j = 0 } = {}) {
  if (g.index) g = g.toNonIndexed();
  for (const k of ['uv', 'uv1']) if (g.attributes[k]) g.deleteAttribute(k);
  g.clearGroups();
  if (j) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      p.setXYZ(i, x + (hsh(x, y, z) - 0.5) * j, y + (hsh(z, x, y) - 0.5) * j, z + (hsh(y, z, x) - 0.5) * j);
    }
  }
  g.computeVertexNormals();
  const p = g.attributes.position, n = p.count, arr = new Float32Array(n * 3);
  const a = new THREE.Color(color), b = grad ? new THREE.Color(grad[0]) : null;
  let ymin = Infinity, ymax = -Infinity;
  if (grad) for (let i = 0; i < n; i++) { ymin = Math.min(ymin, p.getY(i)); ymax = Math.max(ymax, p.getY(i)); }
  for (let i = 0; i < n; i += 3) {
    const c = a.clone();
    if (grad) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; const u = 1 - (y - ymin) / Math.max(1e-6, ymax - ymin); c.lerp(b, Math.pow(Math.max(0, (u - grad[1]) / (1 - grad[1])), 0.9)); }
    c.offsetHSL(0, 0, (hsh(i, n, 1) - 0.5) * jit);
    for (let k = 0; k < 3; k++) arr.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const matLit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const matBasic = new THREE.MeshBasicMaterial({ vertexColors: true });
// 皮肤与头发加自发光，避免顶光下脸部出现过重的阴影（保持动漫式的干净面部）
const matSkin = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#6e4c44' });
const matHair = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#4a4c5e' });

class Part {
  constructor(kind = 'lit') { this.kind = kind; this.lit = []; this.basic = []; }
  add(g, color, o = {}) { (o.basic ? this.basic : this.lit).push(prep(g, color, o)); return this; }
  tf(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    g.scale(sx, sy, sz); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g;
  }
  box(w, h, d, color, t = {}, o = {}) { return this.add(this.tf(new THREE.BoxGeometry(w, h, d), t), color, o); }
  cyl(rt, rb, h, seg, color, t = {}, o = {}) { return this.add(this.tf(new THREE.CylinderGeometry(rt, rb, h, seg), t), color, o); }
  cone(r, h, seg, color, t = {}, o = {}) { return this.add(this.tf(new THREE.ConeGeometry(r, h, seg), t), color, o); }
  ico(r, d, color, t = {}, o = {}) { return this.add(this.tf(new THREE.IcosahedronGeometry(r, d), t), color, o); }
  oct(r, color, t = {}, o = {}) { return this.add(this.tf(new THREE.OctahedronGeometry(r, 0), t), color, o); }
  torus(r, tube, rs, ts, arc, color, t = {}, o = {}) { return this.add(this.tf(new THREE.TorusGeometry(r, tube, rs, ts, arc), t), color, o); }
  mesh() {
    const g = new THREE.Group();
    if (this.lit.length) { const m = new THREE.Mesh(mergeGeometries(this.lit, false), { lit: matLit, skin: matSkin, hair: matHair }[this.kind]); m.castShadow = true; g.add(m); }
    if (this.basic.length) g.add(new THREE.Mesh(mergeGeometries(this.basic, false), matBasic));
    return g;
  }
}
const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };

export function buildFurina() {
  const J = {};
  const root = new THREE.Group(); J.root = root;

  // 骨盆：白短裤
  {
    const p = new Part();
    p.box(0.27, 0.13, 0.17, C.white, { y: -0.01 });
    p.box(0.28, 0.03, 0.18, C.navyDark, { y: 0.055 });
    root.add(p.mesh());
  }
  // 外套后摆（坐下时从两侧垂到椅边）
  for (const s of [-1, 1]) {
    const tail = joint(root, s * 0.06, 0.02, -0.07); J['tail' + (s < 0 ? 'R' : 'L')] = tail;
    const p = new Part();
    p.cone(0.11, 0.62, 4, C.navy, { y: -0.31, rx: Math.PI, sx: 1.1, sz: 0.25 });
    p.cone(0.085, 0.5, 4, C.light, { y: -0.33, z: -0.02, rx: Math.PI, sx: 1, sz: 0.2 }, { grad: [C.royal, 0.3] });
    p.cone(0.06, 0.42, 3, C.royal, { y: -0.36, z: -0.035, rx: Math.PI, sx: 1, sz: 0.2 });
    tail.add(p.mesh());
  }

  // 上身
  const spine = joint(root, 0, 0.06, 0); J.spine = spine;
  {
    const p = new Part();
    p.cyl(0.135, 0.118, 0.34, 7, C.navy, { y: 0.17, sz: 0.74 });
    p.box(0.11, 0.26, 0.02, C.white, { y: 0.16, z: 0.088 });
    for (const s of [-1, 1]) p.box(0.012, 0.3, 0.012, C.gold, { x: s * 0.062, y: 0.17, z: 0.092, rz: s * 0.12 });
    for (let k = 0; k < 4; k++) p.oct(0.035, C.ruffle, { y: 0.31 - k * 0.025, z: 0.09, sx: 1.4, sz: 0.5, ry: k });
    p.oct(0.024, C.gem, { y: 0.255, z: 0.108, sy: 1.5 }, { basic: true });
    p.cyl(0.07, 0.075, 0.06, 7, C.navyDark, { y: 0.35 });
    // 腰间大蝴蝶结
    for (const s of [-1, 1]) p.oct(0.07, C.blue, { x: s * 0.068, y: 0.035, z: 0.1, sx: 1.2, sy: 0.75, sz: 0.35, rz: s * 0.2 });
    p.oct(0.026, C.gem, { y: 0.035, z: 0.13 }, { basic: true });
    p.box(0.016, 0.07, 0.016, C.gold, { x: 0.03, y: -0.01, z: 0.12, rz: 0.2 });
    // 金色肩章与胸针
    p.oct(0.022, C.gold, { x: 0.075, y: 0.27, z: 0.09, sz: 0.4 });
    spine.add(p.mesh());
  }

  // 头部
  const neck = joint(spine, 0, 0.36, 0); J.neck = neck;
  const head = joint(neck, 0, 0.05, 0); J.head = head;
  {
    const sk = new Part('skin');
    sk.cyl(0.032, 0.036, 0.07, 6, C.skin, { y: -0.02 });
    sk.ico(0.108, 1, '#f3dccf', { y: 0.1, sy: 1.06, sz: 0.98 }, { basic: true, jit: 0.025 });
    head.add(sk.mesh());
    const p = new Part();
    // 眼睛（不受光，保持清晰）
    for (const s of [-1, 1]) {
      p.oct(0.026, C.blue, { x: s * 0.041, y: 0.088, z: 0.094, sx: 0.85, sy: 1.25, sz: 0.25 }, { basic: true });
      p.oct(0.013, '#1d3a8c', { x: s * 0.041, y: 0.083, z: 0.1, sx: 0.8, sy: 1.2, sz: 0.25 }, { basic: true });
      p.box(0.009, 0.009, 0.004, '#ffffff', { x: s * 0.041 - 0.007, y: 0.1, z: 0.103 }, { basic: true });
      p.box(0.05, 0.007, 0.006, '#3a3f5a', { x: s * 0.042, y: 0.118, z: 0.098, rz: -s * 0.12 }, { basic: true });
      p.cyl(0.016, 0.016, 0.002, 6, '#f6b6b8', { x: s * 0.062, y: 0.058, z: 0.088, rx: Math.PI / 2 + 0.2, ry: s * 0.6 }, { basic: true });
    }
    p.box(0.024, 0.005, 0.004, C.mouth, { y: 0.043, z: 0.104 }, { basic: true });
    head.add(p.mesh());

    // 头发
    const h = new Part('hair');
    h.ico(0.124, 1, C.hair, { y: 0.122, z: -0.014, sy: 0.95 }, { j: 0.02 });
    for (let k = 0; k < 9; k++) { // 刘海
      const u = (k - 4) / 4, x = u * 0.095;
      h.cone(0.032 + (k % 2) * 0.01, 0.11 + Math.abs(u) * 0.05, 3, C.hair, { x, y: 0.15 - Math.abs(u) * 0.03, z: 0.088 - Math.abs(u) * 0.03, rx: Math.PI + 0.35, rz: u * 0.35 }, { grad: [C.hairTip, 0.55] });
    }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { // 鬓发：波浪，蓝色发梢
      h.cone(0.04, 0.17 + k * 0.03, 4, C.hair, { x: s * (0.1 + k * 0.012), y: 0.06 - k * 0.02, z: 0.04 - k * 0.05, rx: Math.PI - 0.1, rz: s * (0.25 - k * 0.1) }, { grad: [C.hairTip, 0.4], j: 0.01 });
    }
    for (let k = 0; k < 7; k++) { // 后发
      const a = (k / 6 - 0.5) * 2.4;
      h.cone(0.05, 0.19, 4, C.hair, { x: Math.sin(a) * 0.1, y: 0.05, z: -Math.cos(a) * 0.09 - 0.01, rx: Math.PI - 0.3 * Math.cos(a), rz: -Math.sin(a) * 0.3 }, { grad: [C.hairTip, 0.5], j: 0.012 });
    }
    // 呆毛
    h.torus(0.055, 0.007, 3, 9, 4.0, C.hair, { x: -0.06, y: 0.27, z: 0.0, ry: 0.4, rz: 0.6 });
    head.add(h.mesh());

    // 侧马尾：多段渐变，从脑后垂到腰
    const pony = joint(head, 0.05, 0.06, -0.1); J.pony = pony;
    let parent = pony;
    const segs = 5, cols = ['#f3f6fb', '#e6f0fb', '#c8e2f8', '#a6cff3', '#7fb5ec'];
    J.ponySegs = [];
    for (let k = 0; k < segs; k++) {
      const p2 = new Part('hair'); const r = 0.05 - k * 0.006, len = 0.13;
      p2.cyl(r * 0.9, r, len, 5, cols[k], { y: -len / 2 }, { grad: [cols[Math.min(k + 1, segs - 1)], 0.2], j: 0.008 });
      const m = p2.mesh(); parent.add(m);
      const nj = joint(parent, 0, -len, 0); J.ponySegs.push(nj); parent = nj;
    }
    { const p3 = new Part('hair'); p3.cone(0.03, 0.1, 4, C.hairDeep, { y: -0.05, rx: Math.PI }); parent.add(p3.mesh()); }

    // 礼帽：深蓝高顶、白色帽带、金冠尖、蓝宝石、蝴蝶结与白羽毛
    const hat = joint(head, 0.035, 0.215, -0.005); hat.rotation.set(-0.12, 0.2, -0.32); J.hat = hat;
    const t = new Part();
    t.cyl(0.13, 0.13, 0.012, 10, C.navyDark, { y: 0 });
    t.cyl(0.082, 0.074, 0.13, 9, C.navy, { y: 0.07 });
    t.cyl(0.0765, 0.0765, 0.014, 9, C.white, { y: 0.02 });
    t.cyl(0.0775, 0.0775, 0.02, 9, C.royal, { y: 0.04 });
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + 0.3;
      t.cone(0.01, 0.07, 4, C.gold, { x: Math.cos(a) * 0.07, y: 0.17, z: Math.sin(a) * 0.07, rz: -Math.cos(a) * 0.2, rx: Math.sin(a) * 0.2 });
      t.ico(0.011, 0, C.gold, { x: Math.cos(a) * 0.077, y: 0.21, z: Math.sin(a) * 0.077 });
      t.oct(0.012, C.gem, { x: Math.cos(a) * 0.082, y: 0.1, z: Math.sin(a) * 0.082, sy: 1.6 }, { basic: true });
    }
    for (const s of [-1, 1]) t.oct(0.045, C.blue, { x: 0.075, y: 0.04, z: s * 0.045, sx: 0.4, sy: 0.7, sz: 1.3 });
    t.cone(0.022, 0.2, 3, C.white, { x: 0.09, y: 0.03, z: 0.03, rz: -2.2, rx: 0.3 });
    t.cone(0.016, 0.16, 3, '#dfe8f3', { x: 0.095, y: 0.02, z: -0.02, rz: -2.5, rx: -0.2 });
    hat.add(t.mesh());
  }

  // 手臂
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'R' : 'L'; // 人物右手在 -x
    const sh = joint(spine, s * 0.145, 0.305, 0); J['sh' + k] = sh;
    const a = new Part();
    a.ico(0.05, 0, C.navy, { y: -0.005 });
    a.cyl(0.042, 0.038, 0.24, 6, C.navy, { y: -0.12 });
    sh.add(a.mesh());
    const el = joint(sh, 0, -0.24, 0); J['el' + k] = el;
    const f = new Part();
    f.cyl(0.038, 0.034, 0.2, 6, C.navy, { y: -0.1 });
    f.cyl(0.05, 0.046, 0.04, 7, C.gold, { y: -0.165 });
    f.cyl(0.052, 0.05, 0.03, 7, C.white, { y: -0.2 }, { j: 0.008 });
    el.add(f.mesh());
    const hd = joint(el, 0, -0.22, 0); J['hd' + k] = hd;
    const hp = new Part();
    hp.box(0.05, 0.075, 0.026, s < 0 ? C.black : C.white, { y: -0.035 });
    hp.box(0.016, 0.04, 0.018, s < 0 ? C.black : C.white, { x: -s * 0.03, y: -0.02, z: 0.01, rz: s * 0.5 });
    hp.box(0.052, 0.015, 0.028, C.white, { y: 0.003 });
    hd.add(hp.mesh());
  }

  // 腿
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'R' : 'L';
    const hip = joint(root, s * 0.075, -0.05, 0); J['hip' + k] = hip;
    const th = new Part('skin');
    th.cyl(0.06, 0.048, 0.38, 6, C.skin, { y: -0.19 });
    hip.add(th.mesh());
    if (s < 0) { const ga = new Part(); ga.cyl(0.054, 0.054, 0.025, 7, C.black, { y: -0.1 }); ga.oct(0.016, C.gem, { y: -0.13, z: 0.05, sy: 1.6 }, { basic: true }); ga.box(0.006, 0.05, 0.006, C.gold, { y: -0.11, z: 0.05 }); hip.add(ga.mesh()); }
    const kn = joint(hip, 0, -0.38, 0); J['kn' + k] = kn;
    const sn = new Part('skin');
    sn.cyl(0.046, 0.032, 0.34, 6, C.skin, { y: -0.17 });
    kn.add(sn.mesh());
    const sock = new Part();
    sock.cyl(0.047, 0.04, 0.07, 8, C.white, { y: -0.3 }, { j: 0.012 });
    kn.add(sock.mesh());
    const an = joint(kn, 0, -0.36, 0); J['an' + k] = an;
    const ft = new Part();
    ft.box(0.06, 0.05, 0.13, C.navyDark, { y: -0.01, z: 0.035 });
    ft.box(0.03, 0.05, 0.03, C.navyDark, { y: -0.05, z: -0.015 });
    ft.oct(0.022, C.blue, { y: 0.02, z: 0.075, sx: 1.6, sz: 0.5 });
    ft.oct(0.01, C.gem, { y: 0.02, z: 0.09 }, { basic: true });
    an.add(ft.mesh());
  }
  return J;
}

// 姿势：关节欧拉角（弧度）+ root 位置/朝向
const JOINTS = ['spine', 'neck', 'head', 'shR', 'elR', 'hdR', 'shL', 'elL', 'hdL', 'hipR', 'knR', 'anR', 'hipL', 'knL', 'anL', 'tailR', 'tailL'];
export function applyPose(J, pose) {
  J.root.position.set(...pose.pos);
  J.root.rotation.set(...(pose.rot || [0, 0, 0]));
  for (const k of JOINTS) J[k].rotation.set(...(pose[k] || [0, 0, 0]));
}
export function mixPose(a, b, u) {
  const out = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const va = a[k] || [0, 0, 0], vb = b[k] || [0, 0, 0];
    out[k] = va.map((v, i) => v + (vb[i] - v) * u);
  }
  return out;
}
