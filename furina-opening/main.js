import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { buildFurina, applyPose, mixPose } from './furina.js';
import { DURATION, SHOTS, SUBS, KEYS, POSES, EVENTS, TABLE, RADIO, TV, TV_SCREEN } from './story.js';

// ---------- 工具 ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = mulberry32(2026);
const rr = (a, b) => a + (b - a) * R();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const range = (t, [a, b]) => clamp((t - a) / (b - a));
const hash = (x, y = 0, z = 0) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function prep(g, color, jit = 0.04, step = 6) {
  if (g.index) g = g.toNonIndexed();
  for (const k of ['uv', 'uv1']) if (g.attributes[k]) g.deleteAttribute(k);
  g.clearGroups(); g.computeVertexNormals();
  const n = g.attributes.position.count, arr = new Float32Array(n * 3), base = new THREE.Color(color);
  for (let i = 0; i < n; i += step) { const c = base.clone(); if (jit) c.offsetHSL(0, 0, (R() - 0.5) * jit); for (let k = 0; k < step && i + k < n; k++) arr.set([c.r, c.g, c.b], (i + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const matLit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
class B {
  constructor() { this.lit = []; this.glow = []; }
  add(g, c, o = {}) { (o.glow ? this.glow : this.lit).push(prep(g, c, o.jit ?? 0.04, o.step ?? 6)); return this; }
  t(g, o) { if (o.sx || o.sy || o.sz) g.scale(o.sx || 1, o.sy || 1, o.sz || 1); if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz); g.translate(o.x || 0, o.y || 0, o.z || 0); return g; }
  box(w, h, d, c, o = {}) { return this.add(this.t(new THREE.BoxGeometry(w, h, d), o), c, o); }
  cyl(rt, rb, h, s, c, o = {}) { return this.add(this.t(new THREE.CylinderGeometry(rt, rb, h, s), o), c, { step: 3, ...o }); }
  cone(r, h, s, c, o = {}) { return this.add(this.t(new THREE.ConeGeometry(r, h, s), o), c, { step: 3, ...o }); }
  ico(r, d, c, o = {}) { return this.add(this.t(new THREE.IcosahedronGeometry(r, d), o), c, { step: 3, ...o }); }
  build({ shadow = true, receive = true } = {}) {
    const g = new THREE.Group();
    if (this.lit.length) { const m = new THREE.Mesh(mergeGeometries(this.lit, false), matLit); m.castShadow = shadow; m.receiveShadow = receive; g.add(m); }
    if (this.glow.length) g.add(new THREE.Mesh(mergeGeometries(this.glow, false), matGlow));
    return g;
  }
}

// ---------- 渲染器与场景 ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(1920, 1080, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#070304');
scene.fog = new THREE.Fog('#080405', 9, 26);
const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.02, 80);

scene.add(new THREE.HemisphereLight('#6a4a50', '#1a0c0c', 0.9));
const fill = new THREE.DirectionalLight('#ffd2a0', 0.45); fill.position.set(0, 1.2, 6); scene.add(fill);
const spotCurtain = new THREE.SpotLight('#ffe4b8', 9, 0, 0.13, 0.55, 0); spotCurtain.position.set(0, 9, 11); spotCurtain.target.position.set(0, 2.6, 3.6); scene.add(spotCurtain, spotCurtain.target);
const spotMain = new THREE.SpotLight('#ffe2b4', 0, 0, 0.3, 0.55, 0); spotMain.position.set(0.3, 7.2, 3.2); spotMain.target.position.set(0.42, 0.5, 0); scene.add(spotMain, spotMain.target);
spotMain.castShadow = true; spotMain.shadow.mapSize.set(1024, 1024); spotMain.shadow.camera.near = 3; spotMain.shadow.camera.far = 12; spotMain.shadow.bias = -0.0008;
const tvLight = new THREE.PointLight('#9ccfff', 0, 3, 1.5); tvLight.position.copy(TV_SCREEN).add(V(0, 0, 0.3)); scene.add(tvLight);

// ---------- 剧场：观众席、舞台、台口、后墙 ----------
{
  const b = new B();
  b.box(30, 0.2, 30, '#120808', { y: -1.2, z: 10, jit: 0 });
  for (let z = 6.2; z < 13; z += 1.05) for (let x = -7; x <= 7; x += 0.72) {
    const y0 = -1.1 + (z - 6.2) * 0.12;
    b.box(0.6, 0.12, 0.55, '#5a1018', { x, y: y0 + 0.45, z });
    b.box(0.6, 0.7, 0.12, '#6a141e', { x, y: y0 + 0.75, z: z + 0.3, rx: 0.12 });
    b.box(0.08, 0.5, 0.5, '#2a1a12', { x: x + 0.34, y: y0 + 0.35, z });
  }
  // 舞台：木地板
  for (let x = -9; x < 9; x += 0.34) b.box(0.32, 0.12, 8.2, ['#5b3a22', '#664229', '#53341f', '#6d4a2e'][Math.floor(R() * 4)], { x: x + 0.17, y: -0.06, z: 0.6, jit: 0.05 });
  b.box(18.4, 1.1, 0.3, '#2c160e', { y: -0.6, z: 4.75 });
  b.box(18.4, 0.08, 0.36, '#c9a454', { y: -0.04, z: 4.78, jit: 0 });
  for (let x = -7.5; x <= 7.5; x += 1.25) { b.box(0.3, 0.1, 0.16, '#3a2a1a', { x, y: 0.05, z: 4.45 }); b.box(0.22, 0.05, 0.05, '#ffdca0', { x, y: 0.1, z: 4.52, glow: true, jit: 0 }); }
  // 台口金框
  for (const s of [-1, 1]) {
    b.box(1.1, 10.4, 0.7, '#a9853f', { x: s * 9.15, y: 4.2, z: 4.0 });
    for (let y = 0.6; y < 9.6; y += 1.2) b.box(1.2, 0.18, 0.75, '#d4b264', { x: s * 9.15, y, z: 4.0, jit: 0.02 });
    b.box(0.5, 10.4, 0.5, '#6e5528', { x: s * 8.55, y: 4.2, z: 4.05 });
  }
  b.box(19.4, 1.4, 0.7, '#a9853f', { y: 9.9, z: 4.0 });
  b.box(4, 1.6, 0.4, '#d4b264', { y: 10.2, z: 4.3, jit: 0.02 });
  b.ico(0.5, 0, '#e6c97c', { y: 10.2, z: 4.6 });
  // 后墙：暗酒红护墙板 + 壁灯 + 画框
  b.box(18, 10, 0.3, '#2c1013', { y: 4.8, z: -3.2 });
  for (let x = -7.5; x <= 7.5; x += 2.5) { b.box(2.1, 4.5, 0.08, '#3a161a', { x, y: 3.1, z: -3.02 }); b.box(2.1, 0.08, 0.1, '#7a5a2a', { x, y: 5.4, z: -3.0, jit: 0 }); }
  for (const s of [-1, 1]) { b.box(0.15, 0.4, 0.15, '#c9a454', { x: s * 3.2, y: 2.9, z: -2.95 }); b.cone(0.2, 0.3, 6, '#ffe0a8', { x: s * 3.2, y: 3.25, z: -2.85, glow: true, jit: 0 }); }
  b.box(2.6, 1.8, 0.12, '#b08a40', { y: 3.4, z: -2.98 }); b.box(2.3, 1.5, 0.14, '#1d2a3a', { y: 3.4, z: -2.95 });
  // 侧幕
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box(1.4, 9, 0.1, '#1a0a0c', { x: s * (7.4 - k * 0.4), y: 4.5, z: 2.4 - k * 2.2 });
  scene.add(b.build({ shadow: false }));
}
// 顶部垂幔
{
  const b = new B();
  b.box(17.4, 1.0, 0.3, '#7d1220', { y: 9.0, z: 3.85 });
  for (let x = -8.2; x <= 8.2; x += 1.17) { b.cyl(0.62, 0.62, 0.32, 10, '#8e1626', { x, y: 8.5, z: 3.9, rx: Math.PI / 2, sx: 1, sz: 0.55 }); b.box(1.1, 0.06, 0.06, '#d4b264', { x, y: 8.17, z: 4.08, jit: 0 }); }
  scene.add(b.build({ shadow: false }));
}

// 大幕：程序化褶皱，开幕时向两侧收拢
const curtains = [-1, 1].map(side => {
  const g = new THREE.PlaneGeometry(1, 1, 64, 8);
  const mat = new THREE.MeshLambertMaterial({ color: '#8f1426', flatShading: true, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
  return { m, side, uv: Float32Array.from(g.attributes.uv.array) };
});
function updateCurtains(t) {
  const o = smooth(range(t, EVENTS.curtainOpen));
  for (const c of curtains) {
    const pos = c.m.geometry.attributes.position, uv = c.uv;
    for (let i = 0; i < pos.count; i++) {
      const u = uv[i * 2], v = uv[i * 2 + 1];
      const inner = 0.02 + o * 6.9, outer = 8.7;
      const tie = o * (1 - v) * (1 - v) * 1.1 * (1 - u);
      const x = c.side * (inner + u * (outer - inner) + tie);
      const amp = 0.13 * (1 + 1.7 * o);
      const z = 3.62 + amp * Math.sin(u * 22 * (1 + 0.6 * o) + c.side) + Math.sin(t * 1.3 + v * 3 + u * 5) * 0.02 * (o > 0 && o < 1 ? 3 : 1);
      pos.setXYZ(i, x, v * 8.6, z);
    }
    pos.needsUpdate = true; c.m.geometry.computeVertexNormals();
  }
}

// ---------- 道具：古典椅、木桌、老电视、收音机 ----------
const W1 = '#5a3218', W2 = '#6e3e1e', GOLD = '#c9a454', VEL = '#8e1a2c';
{
  const b = new B();
  // 椅子（面向 +z）
  b.box(0.62, 0.08, 0.54, W1, { y: 0.44 }); b.box(0.56, 0.07, 0.48, VEL, { y: 0.51 });
  for (const [x, z] of [[-0.27, 0.23], [0.27, 0.23], [-0.27, -0.23], [0.27, -0.23]]) {
    b.cyl(0.035, 0.025, 0.24, 6, W2, { x, y: 0.3, z, rz: x * 0.3 }); b.cyl(0.025, 0.04, 0.2, 6, W2, { x: x * 1.08, y: 0.1, z: z * 1.06, rz: -x * 0.4 });
  }
  b.box(0.6, 0.9, 0.07, W1, { y: 0.98, z: -0.25, rx: -0.08 });
  b.box(0.48, 0.74, 0.04, VEL, { y: 0.97, z: -0.21, rx: -0.08 });
  b.cyl(0.3, 0.3, 0.07, 10, W1, { y: 1.42, z: -0.29, rx: Math.PI / 2, sy: 1, sx: 1, sz: 0.5 });
  b.ico(0.05, 0, GOLD, { y: 1.58, z: -0.3 });
  for (const s of [-1, 1]) {
    b.box(0.06, 0.06, 0.5, W2, { x: s * 0.31, y: 0.7, z: 0.0 });
    b.cyl(0.04, 0.04, 0.08, 8, W2, { x: s * 0.31, y: 0.7, z: 0.26, rz: Math.PI / 2 });
    b.cyl(0.025, 0.03, 0.2, 6, W2, { x: s * 0.31, y: 0.58, z: 0.2 });
    b.box(0.07, 0.02, 0.35, GOLD, { x: s * 0.31, y: 0.735, z: 0.0, jit: 0 });
  }
  // 圆形古典木桌
  b.cyl(0.42, 0.42, 0.05, 12, W2, { x: TABLE.x, y: TABLE.top - 0.025, z: TABLE.z });
  b.cyl(0.43, 0.43, 0.02, 12, GOLD, { x: TABLE.x, y: TABLE.top - 0.06, z: TABLE.z, jit: 0 });
  b.cyl(0.05, 0.07, 0.55, 8, W1, { x: TABLE.x, y: 0.38, z: TABLE.z });
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; b.box(0.34, 0.05, 0.06, W1, { x: TABLE.x + Math.cos(a) * 0.15, y: 0.05, z: TABLE.z + Math.sin(a) * 0.15, ry: -a }); }
  // 老电视：木壳、旋钮、天线
  const tx = TV.x, ty = TABLE.top, tz = TV.z;
  b.box(TV.w, TV.h, TV.d, '#4a2a14', { x: tx, y: ty + TV.h / 2, z: tz });
  b.box(TV.w * 0.72, TV.h * 0.78, 0.02, '#20201c', { x: tx - 0.03, y: ty + 0.21, z: tz + TV.d / 2 + 0.002 });
  b.box(0.08, 0.3, 0.02, '#3a2210', { x: tx + 0.19, y: ty + 0.21, z: tz + TV.d / 2 + 0.005 });
  for (const yy of [0.29, 0.19]) b.cyl(0.022, 0.022, 0.03, 8, GOLD, { x: tx + 0.19, y: ty + yy, z: tz + TV.d / 2 + 0.02, rx: Math.PI / 2 });
  for (let k = 0; k < 4; k++) b.box(0.05, 0.005, 0.005, '#111', { x: tx + 0.19, y: ty + 0.1 - k * 0.015, z: tz + TV.d / 2 + 0.016, jit: 0 });
  for (const s of [-1, 1]) { b.cyl(0.004, 0.004, 0.4, 4, '#bbb', { x: tx + s * 0.08, y: ty + TV.h + 0.17, z: tz, rz: s * 0.5 }); b.ico(0.012, 0, '#ddd', { x: tx + s * 0.18, y: ty + TV.h + 0.34, z: tz }); }
  b.ico(0.04, 0, '#2a2a2a', { x: tx, y: ty + TV.h + 0.01, z: tz, sy: 0.5 });
  for (const s of [-1, 1]) b.cyl(0.02, 0.03, 0.05, 6, '#2a1608', { x: tx + s * 0.2, y: ty + 0.0, z: tz + 0.15 });
  // 收音机：拱顶木壳、布面喇叭、旋钮
  const rx = RADIO.x, rz = RADIO.z;
  b.box(0.27, 0.15, 0.14, '#6b3b1a', { x: rx, y: ty + 0.075, z: rz, ry: -0.35 });
  b.cyl(0.135, 0.135, 0.14, 10, '#6b3b1a', { x: rx, y: ty + 0.15, z: rz, rx: Math.PI / 2, ry: -0.35, sy: 1, sz: 0.62 });
  b.cyl(0.032, 0.032, 0.03, 8, GOLD, { x: rx - 0.08 * Math.cos(0.35) + 0.068 * Math.sin(0.35) * 0, y: ty + 0.045, z: rz + 0.075, rx: Math.PI / 2, ry: -0.35 });
  b.cyl(0.032, 0.032, 0.03, 8, GOLD, { x: rx + 0.08 * Math.cos(0.35), y: ty + 0.045, z: rz + 0.075 - 0.08 * Math.sin(0.35) * 1.0 + 0.03, rx: Math.PI / 2, ry: -0.35 });
  scene.add(b.build());
}
// 收音机的喇叭布面、调频窗（会发光、会震动）
const radio = new THREE.Group(); radio.position.set(RADIO.x, TABLE.top, RADIO.z); radio.rotation.y = -0.35; scene.add(radio);
const grille = (() => {
  const b = new B();
  b.box(0.19, 0.13, 0.01, '#c9b48a', { y: 0.15, jit: 0.02 });
  for (let k = -3; k <= 3; k++) b.box(0.006, 0.13, 0.012, '#5a3418', { x: k * 0.026, y: 0.15, jit: 0 });
  const m = b.build(); m.position.z = 0.072; radio.add(m); return m;
})();
const dialMat = new THREE.MeshBasicMaterial({ color: '#3a2a10' });
const dial = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.008), dialMat); dial.position.set(0, 0.052, 0.074); radio.add(dial);
const needle = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.024, 0.004), new THREE.MeshBasicMaterial({ color: '#b02020' })); needle.position.set(-0.04, 0.052, 0.08); radio.add(needle);

// 音符与声波
const notes = [];
{
  const mat = new THREE.MeshBasicMaterial({ color: '#ffd77a', transparent: true, depthWrite: false });
  for (let i = 0; i < 14; i++) {
    const b = new B(); b.ico(0.014, 0, '#ffffff', { sx: 1.3 }); b.box(0.004, 0.05, 0.004, '#ffffff', { x: 0.015, y: 0.025, jit: 0 }); if (i % 2) b.box(0.02, 0.006, 0.004, '#ffffff', { x: 0.025, y: 0.047, rz: -0.4, jit: 0 });
    const g = mergeGeometries(b.lit, false); const m = new THREE.Mesh(g, mat.clone()); scene.add(m);
    notes.push({ m, ph: i / 14, dx: rr(-0.25, 0.25), dz: rr(0, 0.2), sp: rr(0.8, 1.2) });
  }
}
const rings = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.004, 3, 16), new THREE.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, depthWrite: false })); radio.add(m); m.position.set(0, 0.15, 0.08); return m; });

// 电视屏幕（画布贴图：关机 / 雪花 / 雨中城市）
const tvCanvas = document.createElement('canvas'); tvCanvas.width = 320; tvCanvas.height = 240;
const tvCtx = tvCanvas.getContext('2d');
const tvTex = new THREE.CanvasTexture(tvCanvas); tvTex.colorSpace = THREE.SRGBColorSpace;
const screenGeo = new THREE.PlaneGeometry(TV.w * 0.66, TV.h * 0.7, 6, 6);
{ const p = screenGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.012 * (1 - (x * x) / 0.03 - (y * y) / 0.02)); } }
const screen = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false }));
screen.position.copy(TV_SCREEN); scene.add(screen);
const cityImg = new Image(); const cityReady = new Promise(r => { cityImg.onload = r; cityImg.onerror = r; }); cityImg.src = './assets/tv-city.jpg';
function drawTV(t) {
  const c = tvCtx, w = 320, h = 240;
  if (t < EVENTS.tvStatic[0]) {
    c.fillStyle = '#18201f'; c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  } else if (t < EVENTS.tvCity) {
    const img = c.createImageData(w / 2, h / 2), f = Math.floor(t * 24);
    for (let i = 0; i < img.data.length; i += 4) { const v = hash(i, f) * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    const tmp = document.createElement('canvas'); tmp.width = w / 2; tmp.height = h / 2; tmp.getContext('2d').putImageData(img, 0, 0);
    c.imageSmoothingEnabled = false; c.drawImage(tmp, 0, 0, w, h);
  } else {
    const k = clamp((t - EVENTS.tvCity) / 0.6), roll = (1 - k) * 60 * Math.sin(t * 40);
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.35 + 0.65 * k; c.drawImage(cityImg, 0, roll, w, h); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(210,230,245,0.35)'; c.lineWidth = 1;
    for (let i = 0; i < 70; i++) { const x = (hash(i, 1) * w + t * 20) % w, y = (hash(i, 2) * h + t * 260) % h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 1, y + 10); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
  }
  const vg = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, w, h);
  tvTex.needsUpdate = true;
}

// 红布：盖在电视上，被扯起后翻飞
const CLOTH_N = 16;
const cloth = (() => {
  const g = new THREE.PlaneGeometry(1, 1, CLOTH_N, CLOTH_N);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#a3182a', flatShading: true, side: THREE.DoubleSide }));
  m.castShadow = true; scene.add(m);
  return { m, uv: Float32Array.from(g.attributes.uv.array) };
})();
const TV_TOP = V(TV.x, TABLE.top + TV.h + 0.01, TV.z);
function clothShape(i, flat, t) {
  const s = cloth.uv[i * 2] * 2 - 1, q = cloth.uv[i * 2 + 1] * 2 - 1;
  const a = TV.w / 2 + 0.015, b = TV.d / 2 + 0.015, H = 0.3 + 0.05 * hash(Math.round(s * 8), Math.round(q * 8));
  const X = s * (a + H), Z = q * (b + H);
  const dx = Math.max(0, Math.abs(X) - a), dz = Math.max(0, Math.abs(Z) - b), d = Math.max(dx, dz);
  const cx = Math.sign(X) * Math.min(Math.abs(X), a), cz = Math.sign(Z) * Math.min(Math.abs(Z), b);
  const out = 0.012 + d * 0.06;
  const draped = V(cx + Math.sign(X) * (dx > 0 ? out : 0), -d, cz + Math.sign(Z) * (dz > 0 ? out : 0));
  // 抖开的布面：以抓取点（一角）为原点悬垂、随风翻动
  const fl = V(s * 0.42, -(q + 1) * 0.42, Math.sin(s * 3 + q * 2.4 - t * 13) * 0.09 + Math.sin(q * 5 - t * 9) * 0.05);
  return draped.lerp(fl, flat);
}
let handAtRelease = null;
function updateCloth(t, J) {
  const [c0, c1] = EVENTS.cloth, rel = 54.85;
  const pos = cloth.m.geometry.attributes.position;
  let flat = 0, origin = TV_TOP.clone(), rot = 0;
  if (t >= c0) {
    const hand = new THREE.Vector3(); J.hdL.getWorldPosition(hand);
    if (t < rel) { const k = smooth((t - c0) / (rel - c0)); flat = k * k * k; origin.lerp(hand.clone().add(V(0, -0.02, 0)), k * k); }
    else {
      if (!handAtRelease) handAtRelease = hand.clone();
      const k = t - rel; flat = 1;
      origin.copy(handAtRelease).add(V(-0.7 * k - 0.3 * k * k, 1.1 * k + 0.3 * k * k, -0.7 * k));
      rot = k * 1.6;
    }
  }
  cloth.m.visible = t < c1;
  for (let i = 0; i < pos.count; i++) { const p = clothShape(i, flat, t); pos.setXYZ(i, p.x, p.y, p.z); }
  pos.needsUpdate = true; cloth.m.geometry.computeVertexNormals();
  cloth.m.position.copy(origin); cloth.m.rotation.set(rot * 0.4, rot, rot * 0.3);
}

// 追光光束 + 灰尘
function beam(from, to, r0, r1, alpha) {
  const dir = to.clone().sub(from), L = dir.length();
  const g = new THREE.CylinderGeometry(r0, r1, L, 20, 1, true); g.translate(0, -L / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: alpha } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uA; varying float vY; void main(){ gl_FragColor = vec4(1.0,0.86,0.62, uA * (0.25 + 0.75*vY)); }',
  });
  const m = new THREE.Mesh(g, mat); m.position.copy(from);
  m.quaternion.setFromUnitVectors(V(0, -1, 0), dir.normalize()); scene.add(m); return m;
}
const beamMain = beam(spotMain.position, V(0.42, 0, 0), 0.08, 1.35, 0.07);
const beamCurtain = beam(spotCurtain.position, V(0, 1.6, 3.55), 0.08, 1.15, 0.05);
const dust = (() => {
  const n = 700, a = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { a.set([rr(-1.6, 2.0), rr(0, 6.5), rr(-0.8, 3.6)], i * 3); s[i] = R(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float uT; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y + uT*0.05*(0.5+seed), 6.5); p.x += sin(uT*0.3+seed*20.0)*0.2; p.z += cos(uT*0.25+seed*13.0)*0.2;
        vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = (2.0 + seed*3.0) * (6.0 / -mv.z);
        float r = length(p.xz - vec2(0.42 - (p.y/7.2)*0.12, p.y/7.2*3.2*0.0 + (1.0 - p.y/7.2)*0.0)); vA = smoothstep(1.5, 0.3, r) * (0.4+0.6*sin(uT*2.0+seed*30.0)*0.5+0.5); }`,
    fragmentShader: 'uniform float uA; varying float vA; void main(){ vec2 c = gl_PointCoord-0.5; if(dot(c,c)>0.25) discard; gl_FragColor = vec4(1.0,0.9,0.7, vA*uA); }',
  });
  const p = new THREE.Points(g, mat); scene.add(p); return mat;
})();

// ---------- 人物 ----------
const J = buildFurina();
scene.add(J.root);
J.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
function poseAt(t) {
  let i = 0; while (i < KEYS.length - 1 && KEYS[i + 1][0] <= t) i++;
  const [ta, pa] = KEYS[i], [tb, pb] = KEYS[Math.min(i + 1, KEYS.length - 1)];
  const u = tb > ta ? smooth((t - ta) / (tb - ta)) : 0;
  return mixPose(POSES[pa], POSES[pb], u);
}
function animateFurina(t) {
  const p = poseAt(t);
  applyPose(J, p);
  const sitting = t < 52.3, frozen = t >= 38.4 && t < 44.3;
  J.spine.rotation.x += Math.sin(t * 1.7) * 0.015;
  J.head.rotation.z += Math.sin(t * 0.9) * 0.03;
  if (sitting && !frozen) J.anR.rotation.x += Math.sin(t * 2.3) * 0.18;
  if (frozen) { J.root.position.x += Math.sin(t * 60) * 0.002; }
  J.pony.rotation.set(0.12 + Math.sin(t * 1.1) * 0.04, 0, Math.sin(t * 0.8) * 0.05);
  J.ponySegs.forEach((s, k) => s.rotation.set(Math.sin(t * 1.3 + k * 0.7) * 0.06 + (sitting ? 0.05 : 0), 0, Math.sin(t * 1.1 + k) * 0.04));
  if (t > 54.4) J.hat.rotation.z = -0.32 + Math.sin((t - 54.4) * 6) * 0.08 * Math.exp(-(t - 54.4) * 1.5);
  J.root.updateMatrixWorld(true);
}

// ---------- 叠加层 ----------
const fx = document.getElementById('fx').getContext('2d');
const $ = id => document.getElementById(id);
function updateOverlay(t) {
  fx.clearRect(0, 0, 1920, 1080);
  const vg = fx.createRadialGradient(960, 560, 380, 960, 560, 1150); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)');
  fx.fillStyle = vg; fx.fillRect(0, 0, 1920, 1080);
  const ti = smooth((t - 0.9) / 1.0) * (1 - smooth((t - 5.2) / 0.8));
  $('title').style.opacity = ti; $('title').style.transform = `translateY(${(1 - smooth((t - 0.9) / 1.2)) * 24}px)`;
  const ui = smooth((t - 12.5) / 0.8) * (1 - smooth((t - 55.2) / 0.6));
  $('show').style.opacity = ui; $('onair').style.opacity = ui;
  $('onair').querySelector('i').style.opacity = (Math.floor(t * 1.6) % 2) ? 0.25 : 1;
  const s = SUBS.find(x => t >= x[0] && t < x[1]), sub = $('sub');
  if (s) {
    sub.className = s[2];
    const who = s[2] === 'host' ? '芙宁娜' : '📻 收音机';
    if (sub.dataset.k !== s[3]) { sub.innerHTML = `<span class="who">${who}</span>${s[3]}`; sub.dataset.k = s[3]; }
    sub.style.opacity = Math.min(clamp((t - s[0]) / 0.25), clamp((s[1] - t) / 0.25));
  } else { sub.style.opacity = 0; }
  let b = 1 - clamp(t / 1.0);
  b = Math.max(b, range(t, EVENTS.fadeOut));
  $('black').style.opacity = b;
}

// ---------- 主渲染 ----------
function renderAt(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  if (t < EVENTS.cloth[0]) handAtRelease = null;
  const shot = SHOTS.find(s => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
  const c = shot.cam((t - shot.t0) / (shot.t1 - shot.t0), t);
  camera.position.copy(c.pos); camera.lookAt(c.look);

  updateCurtains(t);
  const open = range(t, EVENTS.curtainOpen);
  spotCurtain.intensity = 9 * (1 - smooth(open * 1.4));
  beamCurtain.material.uniforms.uA.value = 0.05 * (1 - smooth(open * 1.4));
  const sm = smooth(range(t, EVENTS.spotSet));
  spotMain.intensity = 7.5 * sm; beamMain.material.uniforms.uA.value = 0.07 * sm;
  dust.uniforms.uT.value = t; dust.uniforms.uA.value = 0.25 + 0.55 * sm;

  animateFurina(t);
  updateCloth(t, J);

  const on = t >= EVENTS.radioOn[0] && t < EVENTS.radioOn[1];
  const fl = on ? 0.75 + 0.25 * Math.sin(t * 31) * Math.sin(t * 7) : 0;
  dialMat.color.set(on ? '#ffb43c' : '#3a2a10').multiplyScalar(on ? fl + 0.25 : 1);
  needle.position.x = -0.04 + (on ? Math.min(0.08, (t - EVENTS.radioOn[0]) * 0.05) + Math.sin(t * 9) * 0.004 : 0);
  const playing = t >= EVENTS.notes[0] && t < EVENTS.notes[1];
  grille.scale.setScalar(playing ? 1 + 0.03 * Math.abs(Math.sin(t * 14)) : 1);
  notes.forEach((n, i) => {
    const life = ((t - EVENTS.notes[0]) * 0.55 * n.sp + n.ph) % 1;
    const vis = playing && t - EVENTS.notes[0] > n.ph * 1.6;
    n.m.visible = vis;
    if (vis) {
      n.m.position.set(RADIO.x + n.dx * life + Math.sin(life * 6 + i) * 0.03, TABLE.top + 0.2 + life * 0.55, RADIO.z + 0.1 + n.dz * life);
      n.m.rotation.set(0, -0.35, Math.sin(life * 5 + i) * 0.3); n.m.material.opacity = Math.sin(Math.PI * life); n.m.scale.setScalar(0.6 + life);
    }
  });
  rings.forEach((m, i) => { const k = ((t * 1.4 + i / 3) % 1); m.visible = playing || (on && t < EVENTS.notes[0] && i === 0); m.scale.setScalar(1 + k * 1.6); m.material.opacity = (1 - k) * 0.55; });

  drawTV(t);
  const tvOn = t >= EVENTS.tvStatic[0];
  tvLight.intensity = tvOn ? (t < EVENTS.tvCity ? 1.6 + Math.sin(t * 50) * 0.6 : 1.4) : 0;

  renderer.render(scene, camera);
  updateOverlay(t);
}
window.renderAt = t => renderAt(t);

function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); const st = $('stage'); st.style.transform = `scale(${s})`; st.style.left = (innerWidth - 1920 * s) / 2 + 'px'; st.style.top = (innerHeight - 1080 * s) / 2 + 'px'; }
await cityReady;
const q = new URLSearchParams(location.search);
if (q.has('export')) renderAt(0);
else if (q.has('t')) { fit(); renderAt(Number(q.get('t')) || 0); }
else {
  fit(); addEventListener('resize', fit);
  const start = performance.now();
  const loop = now => { renderAt(((now - start) / 1000) % DURATION); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
window.__ready = true;
