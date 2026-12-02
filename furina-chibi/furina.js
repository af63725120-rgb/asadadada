import * as THREE from 'three';
import { Part } from './toon.js';

// Q 版芙宁娜（约 2.5 头身）：按三视图配色——白发蓝梢、侧马尾、金冠深蓝礼帽、深蓝燕尾外套、白短裤、腿环、白袜、深蓝高跟鞋
// 关节名与姿势系统通用：root → spine → neck → head；spine → sh → el → hd；root → hip → kn → an
const C = {
  skin: '#ffe9de', hair: '#f6f8fd', hairTip: '#a9d6f7', hairDeep: '#77b2ee',
  navy: '#24317e', navyDark: '#1a2260', royal: '#3d5bd6', blue: '#4a7ef0', light: '#9fd2f7',
  white: '#f4f6fb', gold: '#f0c24f', gem: '#4cc2ff', black: '#25222c', ruffle: '#33388a', blush: '#ffaab4',
};
const OUT = { outline: '#2a2050', width: 0.0024 };
const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };

export function buildFurina() {
  const J = {};
  const root = new THREE.Group(); J.root = root;

  { const p = new Part(OUT); p.rbox(0.17, 0.085, 0.12, 0.03, C.white, { y: -0.005 }); p.rbox(0.175, 0.025, 0.125, 0.01, C.navyDark, { y: 0.04 }); root.add(p.mesh()); }
  for (const s of [-1, 1]) { // 燕尾后摆 + 羽毛
    const tail = joint(root, s * 0.04, 0.01, -0.05); J['tail' + (s < 0 ? 'R' : 'L')] = tail;
    const p = new Part(OUT);
    p.sph(0.07, C.navy, { y: -0.12, sx: 0.9, sy: 1.9, sz: 0.3 });
    p.sph(0.055, C.light, { y: -0.15, z: -0.018, sx: 0.8, sy: 1.8, sz: 0.25 }, { grad: [C.royal, 0.3] });
    tail.add(p.mesh());
  }

  const spine = joint(root, 0, 0.03, 0); J.spine = spine;
  {
    const p = new Part(OUT);
    p.cap(0.083, 0.07, C.navy, { y: 0.085, sz: 0.82 });
    p.rbox(0.07, 0.13, 0.02, 0.008, C.white, { y: 0.08, z: 0.066 });
    for (const s of [-1, 1]) p.box(0.008, 0.14, 0.008, C.gold, { x: s * 0.04, y: 0.085, z: 0.07, rz: s * 0.15 });
    p.sph(0.03, C.ruffle, { y: 0.15, z: 0.06, sx: 1.3, sy: 0.9, sz: 0.6 });
    p.oct(0.018, C.gem, { y: 0.12, z: 0.08, sy: 1.5 }, { basic: true });
    p.cyl(0.05, 0.058, 0.04, 14, C.navyDark, { y: 0.165 });
    for (const s of [-1, 1]) p.sph(0.045, C.blue, { x: s * 0.048, y: 0.012, z: 0.07, sx: 1.2, sy: 0.75, sz: 0.4, rz: s * 0.25 });
    p.sph(0.018, C.gem, { y: 0.012, z: 0.09 }, { basic: true });
    p.sph(0.012, C.gold, { x: 0.05, y: 0.13, z: 0.065 });
    spine.add(p.mesh());
  }

  const neck = joint(spine, 0, 0.18, 0); J.neck = neck;
  const head = joint(neck, 0, 0.015, 0); J.head = head;
  {
    const sk = new Part({ ...OUT, emissive: '#5c3e38' });
    sk.cyl(0.026, 0.03, 0.04, 10, C.skin, { y: -0.005 });
    sk.sph(0.18, C.skin, { y: 0.16, sx: 1.06, sy: 0.96 }, {}, 28, 20);
    head.add(sk.mesh());

    // 大眼睛（不受光）：深色描边、蓝色渐变虹膜、瞳孔、双高光、睫毛
    const eyesN = new THREE.Group(); head.add(eyesN); J.eyesN = eyesN;
    J.eyeL = new THREE.Group(); J.eyeR = new THREE.Group();
    for (const s of [-1, 1]) {
      const eg = s < 0 ? J.eyeR : J.eyeL; eg.position.set(s * 0.068, 0.135, 0.163); eg.rotation.y = s * 0.38; eyesN.add(eg);
      const e = new Part({ outline: null });
      e.sph(0.036, '#22285a', { sx: 1, sy: 1.35, sz: 0.25 }, { basic: true });
      e.sph(0.031, C.blue, { z: 0.004, sx: 1, sy: 1.32, sz: 0.25 }, { basic: true, grad: ['#bfe6ff', 0.35] });
      e.sph(0.015, '#1e2f7a', { y: 0.004, z: 0.008, sx: 1, sy: 1.4, sz: 0.2 }, { basic: true });
      e.sph(0.009, '#ffffff', { x: -s * 0.011, y: 0.02, z: 0.012, sz: 0.3 }, { basic: true });
      e.sph(0.005, '#ffffff', { x: s * 0.01, y: -0.018, z: 0.012, sz: 0.3 }, { basic: true });
      e.torus(0.038, 0.006, 4, 12, Math.PI * 0.9, '#22285a', { y: 0.006, z: 0.004, rz: Math.PI * 0.05, sy: 1.3 }, { basic: true });
      eg.add(e.mesh());
    }
    // 震惊时的“白眼小瞳孔”
    const eyesS = new THREE.Group(); head.add(eyesS); J.eyesS = eyesS; eyesS.visible = false;
    for (const s of [-1, 1]) {
      const e = new Part({ outline: null });
      e.sph(0.038, '#22285a', { sx: 1, sy: 1.25, sz: 0.25 }, { basic: true });
      e.sph(0.033, '#ffffff', { z: 0.004, sx: 1, sy: 1.22, sz: 0.25 }, { basic: true });
      e.sph(0.008, '#22285a', { z: 0.01, sz: 0.3 }, { basic: true });
      const m = e.mesh(); m.position.set(s * 0.068, 0.135, 0.163); m.rotation.y = s * 0.38; eyesS.add(m);
    }
    const face = new Part({ outline: null });
    for (const s of [-1, 1]) face.sph(0.024, C.blush, { x: s * 0.108, y: 0.088, z: 0.148, sx: 1.3, sy: 0.6, sz: 0.2, ry: s * 0.6 }, { basic: true });
    head.add(face.mesh());
    const ms = new Part({ outline: null }); ms.torus(0.016, 0.0035, 4, 10, Math.PI, '#a8404e', { y: 0.075, z: 0.174, rz: Math.PI, rx: -0.15 }, { basic: true });
    J.mouthSmile = ms.mesh(); head.add(J.mouthSmile);
    const mo = new Part({ outline: null }); mo.sph(0.014, '#8a2c3c', { y: 0.072, z: 0.172, sx: 0.9, sy: 1.15, sz: 0.3 }, { basic: true });
    J.mouthO = mo.mesh(); J.mouthO.visible = false; head.add(J.mouthO);

    // 蓬松短发：顶部与后脑、刘海、鬓发、发尾、呆毛
    const h = new Part(OUT);
    h.add(new THREE.SphereGeometry(0.197, 24, 14, 0, Math.PI * 2, 0, 1.05).translate(0, 0.17, -0.005), C.hair);
    h.add(new THREE.SphereGeometry(0.2, 24, 16, Math.PI, Math.PI, 0, 2.35).translate(0, 0.165, -0.01), C.hair, { grad: [C.hairTip, 0.6] });
    for (let k = 0; k < 7; k++) {
      const u = (k - 3) / 3;
      h.sph(0.05, C.hair, { x: u * 0.13, y: 0.25 - Math.abs(u) * 0.05 - (k % 2) * 0.02, z: 0.15 - Math.abs(u) * 0.05, sx: 0.75, sy: 1.4 + (k % 3) * 0.2, sz: 0.5, rz: u * 0.45 + (k % 2 ? 0.15 : -0.1), rx: -0.35 }, { grad: [C.hairTip, 0.45] });
    }
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      h.sph(0.042, C.hair, { x: s * (0.17 + k * 0.01), y: 0.07 - k * 0.04, z: 0.03 - k * 0.08, sx: 0.55, sy: 1.5, sz: 0.65, rz: s * (0.15 - k * 0.3) }, { grad: [C.hairTip, 0.3] });
    }
    for (let k = 0; k < 5; k++) { const a = (k / 4 - 0.5) * 2.2; h.sph(0.055, C.hair, { x: Math.sin(a) * 0.15, y: 0.03, z: -Math.cos(a) * 0.13, sx: 0.9, sy: 1.3, sz: 0.8 }, { grad: [C.hairTip, 0.3] }); }
    h.torus(0.06, 0.009, 6, 16, 4.2, C.hair, { x: -0.03, y: 0.39, z: 0.02, ry: 0.5, rz: 0.4 });
    head.add(h.mesh());

    // 侧马尾
    const pony = joint(head, 0.06, 0.1, -0.16); J.pony = pony;
    let parent = pony; J.ponySegs = [];
    const cols = ['#f6f8fd', '#e9f2fc', '#cfe6f9', '#acd5f5', '#86bdee'];
    for (let k = 0; k < 5; k++) {
      const p2 = new Part(OUT); const r = 0.045 - k * 0.004, len = 0.07;
      p2.cap(r, len, cols[k], { y: -len / 2 - r * 0.3 }, { grad: [cols[Math.min(k + 1, 4)], 0.3] });
      parent.add(p2.mesh());
      const nj = joint(parent, 0, -len - 0.01, 0); J.ponySegs.push(nj); parent = nj;
    }
    { const p3 = new Part(OUT); p3.cone(0.03, 0.08, 10, C.hairDeep, { y: -0.03, rx: Math.PI }); parent.add(p3.mesh()); }

    // 礼帽
    const hat = joint(head, 0.05, 0.33, -0.01); hat.rotation.set(-0.12, 0.2, -0.3); J.hat = hat;
    const t = new Part(OUT);
    t.cyl(0.155, 0.155, 0.016, 28, C.navyDark);
    t.cyl(0.1, 0.09, 0.15, 24, C.navy, { y: 0.083 });
    t.cyl(0.0925, 0.0925, 0.016, 24, C.white, { y: 0.025 });
    t.cyl(0.094, 0.094, 0.022, 24, C.royal, { y: 0.047 });
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2 + 0.3;
      t.cone(0.013, 0.075, 8, C.gold, { x: Math.cos(a) * 0.085, y: 0.19, z: Math.sin(a) * 0.085 });
      t.sph(0.014, C.gold, { x: Math.cos(a) * 0.085, y: 0.235, z: Math.sin(a) * 0.085 });
      t.oct(0.015, C.gem, { x: Math.cos(a) * 0.098, y: 0.11, z: Math.sin(a) * 0.098, sy: 1.6 }, { basic: true });
    }
    for (const s of [-1, 1]) t.sph(0.05, C.blue, { x: 0.095, y: 0.045, z: s * 0.05, sx: 0.4, sy: 0.75, sz: 1.2 });
    t.sph(0.02, C.gem, { x: 0.11, y: 0.045 }, { basic: true });
    t.sph(0.03, C.white, { x: 0.1, y: 0.09, z: 0.03, sx: 0.5, sy: 2.4, sz: 0.4, rz: -0.6 });
    hat.add(t.mesh());
  }

  for (const s of [-1, 1]) {
    const k = s < 0 ? 'R' : 'L';
    const sh = joint(spine, s * 0.093, 0.145, 0); J['sh' + k] = sh;
    const a = new Part(OUT); a.cap(0.03, 0.06, C.navy, { y: -0.055 }); sh.add(a.mesh());
    const el = joint(sh, 0, -0.105, 0); J['el' + k] = el;
    const f = new Part(OUT);
    f.cap(0.028, 0.05, C.navy, { y: -0.045 });
    f.torus(0.03, 0.009, 6, 14, Math.PI * 2, C.gold, { y: -0.075, rx: Math.PI / 2 });
    f.cyl(0.036, 0.03, 0.02, 12, C.white, { y: -0.09 }, { j: 0.004 });
    el.add(f.mesh());
    const hd = joint(el, 0, -0.1, 0); J['hd' + k] = hd;
    const hp = new Part(OUT); hp.sph(0.03, s < 0 ? C.black : C.white, { y: -0.02, sy: 1.1, sz: 0.8 }); hd.add(hp.mesh());
  }

  for (const s of [-1, 1]) {
    const k = s < 0 ? 'R' : 'L';
    const hip = joint(root, s * 0.045, -0.03, 0); J['hip' + k] = hip;
    const th = new Part({ ...OUT, emissive: '#5c3e38' }); th.cap(0.036, 0.07, C.skin, { y: -0.065 }); hip.add(th.mesh());
    if (s < 0) { const ga = new Part(OUT); ga.torus(0.037, 0.007, 6, 14, Math.PI * 2, C.black, { y: -0.05, rx: Math.PI / 2 }); ga.oct(0.012, C.gem, { y: -0.065, z: 0.038, sy: 1.6 }, { basic: true }); hip.add(ga.mesh()); }
    const kn = joint(hip, 0, -0.135, 0); J['kn' + k] = kn;
    const sn = new Part({ ...OUT, emissive: '#5c3e38' }); sn.cap(0.031, 0.06, C.skin, { y: -0.055 }); kn.add(sn.mesh());
    const so = new Part(OUT); so.cyl(0.038, 0.032, 0.04, 12, C.white, { y: -0.1 }, { j: 0.004 }); kn.add(so.mesh());
    const an = joint(kn, 0, -0.13, 0); J['an' + k] = an;
    const ft = new Part(OUT);
    ft.rbox(0.06, 0.045, 0.085, 0.02, C.navyDark, { y: -0.012, z: 0.018 });
    ft.sph(0.02, C.blue, { y: 0.008, z: 0.05, sx: 1.6, sz: 0.5 });
    ft.sph(0.008, C.gem, { y: 0.008, z: 0.06 }, { basic: true });
    an.add(ft.mesh());
  }
  return J;
}

const JOINTS = ['spine', 'neck', 'head', 'shR', 'elR', 'hdR', 'shL', 'elL', 'hdL', 'hipR', 'knR', 'anR', 'hipL', 'knL', 'anL', 'tailR', 'tailL'];
export function applyPose(J, pose) {
  J.root.position.set(...pose.pos);
  J.root.rotation.set(...(pose.rot || [0, 0, 0]));
  for (const k of JOINTS) J[k].rotation.set(...(pose[k] || [0, 0, 0]));
}
export function mixPose(a, b, u) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const va = a[k] || [0, 0, 0], vb = b[k] || [0, 0, 0]; out[k] = va.map((v, i) => v + (vb[i] - v) * u); }
  return out;
}
