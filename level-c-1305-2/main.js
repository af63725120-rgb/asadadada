import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { SHOTS, SUBS, CHAPTERS, FADES, DURATION, HERO, INTERIOR, RING } from './story.js';

// ---------- 基础工具 ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = mulberry32(13052);
const rr = (a, b) => a + (b - a) * R();
const pick = arr => arr[Math.floor(R() * arr.length)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const smoother = u => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
const hash3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = hex => new THREE.Color(hex);

const PAL = {
  asphalt: '#2a2f35', asphaltB: '#262b30', curb: '#5d646b', walk: '#565d64', mark: '#c9c8b6', manhole: '#17191c',
  earth: '#3a3a37', earth2: '#2f3133', rock: '#46494b',
  aBody: ['#6c7781', '#77818a', '#5f6a74', '#828b92'], aBand: '#4d565e', aWinDark: '#1d2630', aWinLit: '#d8b878',
  bBody: ['#3e5559', '#455e62', '#36494d', '#4b6266'], bBand: '#2c3b3e', bWinDark: '#182326', bWinLit: '#8fcfd6',
  rebar: '#7a5a46', pipe: '#6b7378', lamp: '#ffd9a0',
};

// 把几何体变成非索引 + 顶点色（每 step 个顶点同色，制造平面着色的面片感）
function prep(g, color, jit = 0.04, step = 6) {
  if (g.index) g = g.toNonIndexed();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  g.clearGroups();
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  const base = color instanceof THREE.Color ? color : col(color);
  for (let i = 0; i < n; i += step) {
    const c = base.clone(); if (jit) c.offsetHSL(0, 0, (R() - 0.5) * jit);
    for (let k = 0; k < step && i + k < n; k++) arr.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
function jitterGeo(g, amt, keepTop = null) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (keepTop !== null && y >= keepTop - 1e-3) continue;
    p.setXYZ(i, x + (hash3(x, y, z) - 0.5) * amt, y + (hash3(z, x, y) - 0.5) * amt, z + (hash3(y, z, x) - 0.5) * amt);
  }
  g.computeVertexNormals();
  return g;
}

const matLit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });

class Builder {
  constructor() { this.lit = []; this.glow = []; }
  add(g, color, { glow = false, jit = 0.04, step = 6 } = {}) { (glow ? this.glow : this.lit).push(prep(g, color, jit, step)); return this; }
  box(w, h, d, x, y, z, color, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
    g.translate(x, y, z); return this.add(g, color, o);
  }
  cyl(rt, rb, h, seg, x, y, z, color, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
    g.translate(x, y, z); return this.add(g, color, { step: 3, ...o });
  }
  quad(w, h, x, y, z, ry, color, o = {}) {
    const g = new THREE.PlaneGeometry(w, h); g.rotateY(ry); g.translate(x, y, z); return this.add(g, color, o);
  }
  build(material = matLit) {
    const grp = new THREE.Group();
    if (this.lit.length) grp.add(new THREE.Mesh(mergeGeometries(this.lit, false), material));
    if (this.glow.length) grp.add(new THREE.Mesh(mergeGeometries(this.glow, false), matGlow));
    return grp;
  }
}

// ---------- 程序化低多边形构件 ----------
function windows(b, x, z, w, d, h, y0, dark, lit, litP, cw = 2.2, ch = 3.2) {
  const faces = [[w, d / 2 + 0.06, 0], [w, -d / 2 - 0.06, Math.PI], [d, w / 2 + 0.06, Math.PI / 2], [d, -w / 2 - 0.06, -Math.PI / 2]];
  for (const [len, off, ry] of faces) {
    const cols = Math.max(1, Math.floor((len - 1) / cw)), rows = Math.max(1, Math.floor((h - 2.5) / ch));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const u = (c - (cols - 1) / 2) * cw, vy = y0 + 2 + r * ch;
      const isLit = R() < litP;
      let px, pz;
      if (ry === 0 || ry === Math.PI) { px = x + u; pz = z + off; } else { px = x + off; pz = z + u; }
      b.quad(cw * 0.55, ch * 0.5, px, vy, pz, ry, isLit ? lit : dark, { glow: isLit, jit: isLit ? 0.12 : 0.03 });
    }
  }
}
function bldA(b, x, z, w, d, h, y0 = 0.35) {
  b.box(w, h, d, x, y0 + h / 2, z, pick(PAL.aBody), { jit: 0.05 });
  for (let fy = 3.2; fy < h - 1; fy += 6.4) b.box(w + 0.3, 0.3, d + 0.3, x, y0 + fy, z, PAL.aBand);
  b.box(w + 0.5, 0.9, d + 0.5, x, y0 + h + 0.45, z, PAL.aBand);
  if (R() < 0.7) b.box(rr(1.5, 3), rr(1.5, 3), rr(1.5, 3), x + rr(-w / 4, w / 4), y0 + h + 1.5, z + rr(-d / 4, d / 4), '#59636b');
  if (R() < 0.5) b.cyl(1, 1, 2.4, 6, x - w / 4, y0 + h + 2.1, z + d / 4, '#4c555c');
  windows(b, x, z, w, d, h, y0, PAL.aWinDark, PAL.aWinLit, 0.12);
}
function bldB(b, x, z, w, d, h, y0 = 0.35) {
  b.box(w, h, d, x, y0 + h / 2, z, pick(PAL.bBody), { jit: 0.05 });
  for (let fy = 3.2; fy < h - 2; fy += 3.2) {
    b.box(w * 0.86, 0.3, 1.3, x, y0 + fy, z + d / 2 + 0.65, PAL.bBand);
    b.box(w * 0.86, 0.9, 0.12, x, y0 + fy + 0.6, z + d / 2 + 1.25, '#5c7175');
  }
  const sw = 3.2, sh = h + 3;
  b.box(sw, sh, sw, x - w / 2 - sw / 2 + 0.2, y0 + sh / 2, z - d / 4, '#3a4c50');
  for (let fy = 2; fy < sh - 2; fy += 3.2) b.quad(1, 1.6, x - w / 2 - sw + 0.12, y0 + fy, z - d / 4, -Math.PI / 2, R() < 0.3 ? PAL.bWinLit : PAL.bWinDark, { glow: R() < 0.3 });
  b.box(w * 0.4, 2.2, d * 0.4, x + w * 0.15, y0 + h + 1.1, z, '#34464a');
  windows(b, x, z, w, d, h, y0, PAL.bWinDark, PAL.bWinLit, 0.2, 2.0, 3.2);
}
function tile(b, x, z, S, road, y = 0, style = 'A') {
  b.box(S, 1.2, S, x, y - 0.6, z, style === 'A' ? PAL.asphalt : PAL.asphaltB, { jit: 0.03 });
  if (road) {
    for (let k = -S / 2 + 1.5; k < S / 2; k += 4) b.box(2, 0.06, 0.25, x + k, y + 0.03, z, PAL.mark, { jit: 0 });
    b.box(S, 0.3, 2.2, x, y + 0.15, z + S / 2 - 1.1, PAL.walk); b.box(S, 0.3, 2.2, x, y + 0.15, z - S / 2 + 1.1, PAL.walk);
    b.box(S, 0.05, 0.35, x, y + 0.02, z + S / 2 - 2.5, '#16191c', { jit: 0 }); b.box(S, 0.05, 0.35, x, y + 0.02, z - S / 2 + 2.5, '#16191c', { jit: 0 });
    if (R() < 0.6) b.cyl(0.8, 0.8, 0.08, 8, x + rr(-5, 5), y + 0.04, z + rr(-3, 3), PAL.manhole);
  } else {
    b.box(S - 4, 0.35, S - 4, x, y + 0.17, z, PAL.walk, { jit: 0.03 });
    const side = R() < 0.5 ? 1 : -1;
    for (let k = -S / 2 + 1; k < S / 2; k += 4) b.box(2, 0.06, 0.22, x + k, y + 0.03, z + side * (S / 2 - 1), PAL.mark, { jit: 0 });
    if (R() < 0.4) b.cyl(0.7, 0.7, 0.08, 8, x + side * (S / 2 - 1), y + 0.04, z + rr(-4, 4), PAL.manhole);
  }
}
function underChunk(r, depth, seg = 5) {
  const g = new THREE.ConeGeometry(r, depth, seg, 2); g.rotateX(Math.PI); g.translate(0, -depth / 2 - 1.2, 0);
  jitterGeo(g, r * 0.35, -1.2);
  return prep(g, PAL.earth, 0.08, 3);
}
const halos = [];
function lamp(b, x, z, y, dir) {
  b.cyl(0.14, 0.2, 6.5, 5, x, y + 3.25, z, '#3c4347');
  b.box(0.15, 0.15, 2, x, y + 6.4, z + dir * 0.9, '#3c4347', { jit: 0 });
  b.box(0.7, 0.25, 0.9, x, y + 6.25, z + dir * 1.8, PAL.lamp, { glow: true, jit: 0 });
  halos.push(V(x, y + 6.0, z + dir * 1.8));
}

// 天空盒碎片：多边形扇形 + 厚度，底面朝下是“天空”
function shardGeo(pts, thick = 1.2) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const pos = [], colr = [];
  const push = (a, c) => { pos.push(...a); for (let i = 0; i < a.length / 3; i++) colr.push(...c); };
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], bb = pts[(i + 1) % n];
    const lb = 0.84 + R() * 0.16, lt = 0.5 + R() * 0.1, ls = 0.66 + R() * 0.1;
    push([cx, 0, cz, bb[0], 0, bb[1], a[0], 0, a[1]], [lb, lb, lb]);
    push([cx, thick, cz, a[0], thick, a[1], bb[0], thick, bb[1]], [lt, lt, lt]);
    push([a[0], 0, a[1], bb[0], 0, bb[1], bb[0], thick, bb[1], a[0], 0, a[1], bb[0], thick, bb[1], a[0], thick, a[1]], [ls, ls, ls]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.translate(-cx, 0, -cz); g.computeVertexNormals();
  return { g, cx, cz };
}
function jaggedPoly(r, n) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rr(-0.15, 0.15), rad = r * rr(0.55, 1.1); pts.push([Math.cos(a) * rad, Math.sin(a) * rad]); }
  return pts;
}

// ---------- 场景 ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(1920, 1080, false);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.3, 12000);
const FOGC = col('#24577c');
scene.fog = new THREE.Fog(FOGC, 50, 900);

scene.add(new THREE.HemisphereLight('#b9d3e6', '#1a2632', 2.2));
const sun = new THREE.DirectionalLight('#dce8f2', 1.5); sun.position.set(-0.5, 1, 0.35); scene.add(sun);

// 低多边形“蓝色通道”天穹
{
  const g = new THREE.IcosahedronGeometry(6000, 4).toNonIndexed();
  const p = g.attributes.position, arr = new Float32Array(p.count * 3);
  const top = col('#0f2c4c'), hor = col('#2f78a8'), bot = col('#081a2e');
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / 6000;
    const c = y > 0 ? hor.clone().lerp(top, Math.pow(y, 0.7)) : hor.clone().lerp(bot, Math.pow(-y, 0.6));
    c.offsetHSL(0, 0, (R() - 0.5) * 0.022);
    for (let k = 0; k < 3; k++) arr.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  var sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10; scene.add(sky);
}

// ---------- 雨（GPU 着色器，完全由时间决定） ----------
const rainUniforms = [];
function rainMaterial(color = '#b6cfe0', alpha = 0.42, len = 3.2, wrap = 0) {
  const u = { uTime: { value: 0 }, uLen: { value: len }, uPx: { value: 0.001 }, uCam: { value: V(0, 0, 0) }, uWrap: { value: wrap },
    uFogNear: { value: 50 }, uFogFar: { value: 900 }, uColor: { value: col(color) }, uAlpha: { value: alpha }, uFade: { value: 1 } };
  rainUniforms.push(u);
  return new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 aBase; attribute vec3 aP;
      uniform float uTime, uLen, uPx, uWrap; uniform vec3 uCam;
      varying float vA; varying float vDepth;
      void main(){
        float fall = mod(aP.y + uTime * aP.z, aP.x);
        vec3 p = vec3(aBase.x + fall * 0.08, aBase.y - fall, aBase.z);
        if (uWrap > 0.5) { vec3 B = vec3(aBase.y + 0.0); p = vec3(aBase.x + fall*0.08, aP.x*0.5 - fall, aBase.z); p = mod(p - uCam + vec3(30.0, 20.0, 30.0), vec3(60.0, 40.0, 60.0)) - vec3(30.0, 20.0, 30.0) + uCam; }
        vec4 c0 = modelViewMatrix * vec4(p, 1.0);
        vec4 c1 = modelViewMatrix * vec4(p + vec3(0.08 * uLen, -uLen, 0.0), 1.0);
        vec4 c = mix(c0, c1, position.y);
        vec2 s0 = c0.xy / max(-c0.z, 0.1), s1 = c1.xy / max(-c1.z, 0.1);
        vec2 d = s1 - s0; d = length(d) > 1e-6 ? normalize(d) : vec2(0.0, 1.0);
        c.xy += vec2(-d.y, d.x) * position.x * uPx * max(-c.z, 0.1);
        gl_Position = projectionMatrix * c;
        vA = smoothstep(0.0, 4.0, fall) * smoothstep(aP.x, aP.x - 6.0, fall);
        vDepth = -c.z;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uAlpha, uFogNear, uFogFar, uFade;
      varying float vA; varying float vDepth;
      void main(){
        float f = 1.0 - smoothstep(uFogNear, uFogFar, vDepth) * 0.85;
        gl_FragColor = vec4(uColor, uAlpha * vA * f * uFade);
      }`,
  });
}
function rainGeo(drops) { // drops: [x, yTop, z, range, phase, speed]
  const base = new THREE.PlaneGeometry(1, 1); base.translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.attributes.position = base.attributes.position;
  const a = new Float32Array(drops.length * 3), p = new Float32Array(drops.length * 3);
  drops.forEach((d, i) => { a.set([d[0], d[1], d[2]], i * 3); p.set([d[3], d[4], d[5]], i * 3); });
  g.setAttribute('aBase', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 3));
  g.instanceCount = drops.length; return g;
}
function rainMesh(drops, ...m) { const mesh = new THREE.Mesh(rainGeo(drops), rainMaterial(...m)); mesh.frustumCulled = false; return mesh; }

// ---------- 两座母城：C-1305（A）与夜雨市 C-1305.1（B） ----------
const S = 16, CITY_R = 100;
const fPieces = [], fPanels = [];
const OVERLAP = { A: V(-70, 0, 0), B: V(70, 0, 0) };
function buildCity(key) {
  const group = new THREE.Group(); scene.add(group);
  const sb = new Builder();
  for (let gx = -7; gx <= 7; gx++) for (let gz = -7; gz <= 7; gz++) {
    const x = gx * S, z = gz * S; if (Math.hypot(x, z) > CITY_R) continue;
    const avenue = gz === 0;
    const world = OVERLAP[key].clone().add(V(x, 0, z));
    const isF = world.length() < 74 && R() < 0.62;
    const b = isF ? new Builder() : sb, ox = isF ? 0 : x, oz = isF ? 0 : z;
    const hasTile = !isF || avenue || R() > 0.28;
    if (hasTile) tile(b, ox, oz, S, avenue, 0, key);
    if (!avenue) {
      const center = 1 - Math.hypot(x, z) / CITY_R;
      const w = rr(8, 11.5), d = rr(7, 10.5);
      if (key === 'A') bldA(b, ox + rr(-1, 1), oz + rr(-1, 1), w, d, rr(9, 20) + center * 26, hasTile ? 0.35 : 0);
      else bldB(b, ox + rr(-0.5, 0.5), oz + rr(-1, 0), w * 0.9, d * 0.85, rr(16, 26) + center * 30, hasTile ? 0.35 : 0);
      if (!hasTile) b.box(w + 0.2, 0.6, d + 0.2, ox, -0.3, oz, '#8b9095', { jit: 0 }); // 截断面
    } else if (gx % 2 === 0) { lamp(b, ox, oz + 5.4, 0.3, -1); }
    if (isF) {
      const grp = b.build();
      const chunk = new THREE.Mesh(underChunk(S * 0.62, rr(7, 16)), matLit); grp.add(chunk);
      group.add(grp);
      fPieces.push({ grp, chunk, city: key, local: V(x, 0, z), tgt: null, rot: null, arc: rr(0.5, 1.2), spin: V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize() });
    }
  }
  const st = sb.build(); group.add(st);
  // 母城底部岩体
  const rock = new THREE.ConeGeometry(CITY_R + 6, 80, 9, 3); rock.rotateX(Math.PI); rock.translate(0, -41.2, 0); jitterGeo(rock, 14, -1.2);
  group.add(new THREE.Mesh(prep(rock, PAL.rock, 0.07, 3), matLit));
  // 天空盒穹盖：中心块 + 12 片楔形
  const lidY = 112, lidCol = key === 'A' ? col('#6d8da6') : col('#4d6274');
  const lidMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: lidCol, side: THREE.DoubleSide });
  const cen = shardGeo(jaggedPoly(46, 10).map(p => [p[0] * 0.9, p[1] * 0.9]));
  const cm = new THREE.Mesh(cen.g, lidMat); cm.position.set(cen.cx, lidY, cen.cz); group.add(cm);
  for (let k = 0; k < 12; k++) {
    const a0 = k / 12 * Math.PI * 2, a1 = (k + 1) / 12 * Math.PI * 2;
    const pts = [];
    for (let s = 0; s <= 2; s++) { const a = lerp(a0, a1, s / 2); pts.push([Math.cos(a) * 42 * rr(0.95, 1.05), Math.sin(a) * 42 * rr(0.95, 1.05)]); }
    for (let s = 2; s >= 0; s--) { const a = lerp(a0, a1, s / 2) + rr(-0.03, 0.03); pts.push([Math.cos(a) * 108 * rr(0.92, 1.04), Math.sin(a) * 108 * rr(0.92, 1.04)]); }
    const sh = shardGeo(pts.reverse());
    const mid = (a0 + a1) / 2, facing = key === 'A' ? Math.cos(mid) : -Math.cos(mid);
    const isF = facing > 0.45;
    const m = new THREE.Mesh(sh.g, isF ? lidMat.clone() : lidMat); m.position.set(sh.cx, lidY, sh.cz); group.add(m);
    if (isF) fPanels.push({ mesh: m, city: key, local: m.position.clone(), from: lidCol.clone() });
  }
  // 母城内部降雨
  const drops = [];
  for (let i = 0; i < 7000; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 102; drops.push([Math.cos(a) * r, lidY - 1, Math.sin(a) * r, lidY - 1, R() * 200, rr(38, 52)]); }
  const rain = rainMesh(drops, '#bcd4e4', 0.5, 6.0); group.add(rain);
  return { group, rain };
}
const cityA = buildCity('A');
const cityB = buildCity('B');

// ---------- 碰撞后的子层级 C-1305.2（F） ----------
const F = new THREE.Group(); scene.add(F);
const fStatic = new THREE.Group(); F.add(fStatic);

// 目标布局：在原点附近的破碎网格，避开主路和主角建筑区
{
  const cells = [];
  for (let gx = -6; gx <= 6; gx++) for (let gz = -6; gz <= 6; gz++) {
    const x = gx * 16 + rr(-2.5, 2.5), z = gz * 16 + rr(-2.5, 2.5);
    const r = Math.hypot(x, z); if (r > 86) continue;
    if (x > -40 && x < 96 && Math.abs(z) < 13) continue;
    if (Math.hypot(x - HERO.x, z - HERO.z) < 34) continue;
    if (R() < 0.18) continue;
    cells.push(V(x, 0, z));
  }
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  fPieces.forEach((p, i) => {
    if (i < cells.length) {
      const c = cells[i]; const near = c.length() < 30;
      p.tgt = V(c.x, near ? rr(-5, 5) : rr(-22, 16), c.z);
      p.rot = new THREE.Euler(rr(-0.05, 0.05), rr(-0.35, 0.35), rr(-0.05, 0.05));
    } else { // 多余的碎块成为悬浮残骸
      const a = R() * Math.PI * 2, r = rr(100, 135);
      p.tgt = V(Math.cos(a) * r, rr(-40, 40), Math.sin(a) * r);
      p.rot = new THREE.Euler(rr(-0.6, 0.6), rr(-3, 3), rr(-0.6, 0.6));
    }
  });
  // 天空盒碎片目标：分散在城区上空，部分出现贴图错误
  const types = ['#6d8da6', '#6c7174', '#2a2d31', '#d6d8d8', '#6c7174', '#2a2d31', '#d6d8d8', '#5a7890', '#6c7174', '#2a2d31'];
  fPanels.forEach((p, i) => {
    const a = i / fPanels.length * Math.PI * 2 + rr(-0.3, 0.3), r = rr(20, 78);
    p.tgt = V(Math.cos(a) * r, rr(96, 140), Math.sin(a) * r);
    p.rot = new THREE.Euler(rr(-0.12, 0.12), rr(-3, 3), rr(-0.12, 0.12));
    p.to = col(types[i % types.length]);
    p.colorless = types[i % types.length] === '#d6d8d8';
    p.mesh.material = p.mesh.material.clone();
    if (p.colorless || i % 4 === 1) { // 嵌在天空里的楼体碎块
      const b = new Builder();
      for (let k = 0; k < 4; k++) b.box(rr(4, 9), rr(5, 12), rr(4, 9), rr(-14, 14), rr(-3, 3), rr(-14, 14), pick(PAL.aBody), { rx: rr(-0.6, 0.6), rz: rr(-0.6, 0.6) });
      p.chunks = b.build(); p.mesh.add(p.chunks);
    }
  });
}

// 主路：带标线、井盖、排水沟和路灯，在 x=86 处被整齐截断
{
  const b = new Builder();
  const x0 = -36, x1 = 86, L = x1 - x0, cx = (x0 + x1) / 2;
  b.box(L, 1.2, 15, cx, -0.6, 0, PAL.asphalt, { jit: 0.02 });
  b.box(L, 0.35, 3, cx, 0.17, 9, PAL.walk); b.box(L, 0.35, 3, cx, 0.17, -9, PAL.walk);
  b.box(L, 0.45, 0.35, cx, 0.22, 7.4, PAL.curb); b.box(L, 0.45, 0.35, cx, 0.22, -7.4, PAL.curb);
  for (let x = x0 + 1; x < x1 - 1; x += 5) b.box(2.6, 0.06, 0.28, x, 0.03, 0, PAL.mark, { jit: 0 });
  b.box(L, 0.06, 0.2, cx, 0.03, 6.2, PAL.mark, { jit: 0 }); b.box(L, 0.06, 0.2, cx, 0.03, -6.2, PAL.mark, { jit: 0 });
  for (let x = x0 + 2; x < x1; x += 1.6) { b.box(0.8, 0.05, 0.5, x, 0.02, 6.9, '#121417', { jit: 0 }); b.box(0.8, 0.05, 0.5, x, 0.02, -6.9, '#121417', { jit: 0 }); }
  for (const mx of [-20, 8, 37, 66]) b.cyl(0.85, 0.85, 0.08, 8, mx, 0.04, mx % 2 ? 2.8 : -2.8, PAL.manhole);
  for (let x = x0 + 6; x < x1 - 2; x += 14) { lamp(b, x, 9.2, 0.35, -1); lamp(b, x + 7, -9.2, 0.35, 1); }
  // 截断面：沥青层、混凝土层、土层
  b.box(0.3, 1.2, 21, x1 + 0.15, -0.6, 0, '#8d939a', { jit: 0 });
  b.box(0.3, 4, 21, x1 + 0.15, -3.2, 0, '#6e675c', { jit: 0 });
  const under = new THREE.BoxGeometry(L, 10, 21, 8, 2, 2); under.translate(cx, -6.2, 0); jitterGeo(under, 2.5, -1.2);
  b.add(under, PAL.earth2, { jit: 0.06, step: 3 });
  const wedge = new THREE.ConeGeometry(30, 34, 6, 2); wedge.rotateX(Math.PI); wedge.scale(2.2, 1, 0.6); wedge.translate(cx - 10, -27, 0); jitterGeo(wedge, 6);
  b.add(wedge, PAL.earth, { jit: 0.07, step: 3 });
  // 路边两侧一些完整街区，营造“普通的雨中城市”
  for (let x = x0 + 8; x < 72; x += 13) {
    bldA(b, x, 17, 10, 8, rr(12, 26), 0.35); tile(b, x, 17, 13, false, 0, 'A');
    bldB(b, x + 3, -17, 9, 7, rr(18, 32), 0.35); tile(b, x + 3, -17, 13, false, 0, 'B');
  }
  fStatic.add(b.build());
}

// 主角建筑群：拼接楼、悬空楼、只剩墙板的残楼
{
  const b = new Builder();
  const hx = HERO.x, hz = HERO.z;
  // 1 拼接楼：A 的外墙 + B 的楼梯间，错位旋转
  bldA(b, hx, hz, 12, 10, 30, 2);
  b.box(15, 2.4, 13, hx, 0.8, hz, PAL.asphalt);
  {
    const g = new Builder();
    bldB(g, 0, 0, 5, 5, 38, 0);
    const m = g.build(); m.position.set(hx + 8.5, -3, hz + 2); m.rotation.set(0.03, 0.18, -0.05); fStatic.add(m);
  }
  // 2 悬空完整楼，底部没有地面
  bldB(b, hx - 26, hz + 12, 9, 8, 34, 14);
  b.box(9.4, 0.5, 8.4, hx - 26, 13.75, hz + 12, '#8b9095', { jit: 0 });
  for (let k = 0; k < 6; k++) b.box(0.2, rr(1, 3), 0.2, hx - 30 + k * 1.6, 13.0, hz + 12 + rr(-3, 3), PAL.rebar, { jit: 0 });
  // 3 残楼：几面墙 + 楼板 + 裸露钢筋和管道
  const rx = hx + 6, rz = hz - 24;
  b.box(14, 1.2, 12, rx, -0.6, rz, PAL.asphalt);
  b.box(0.6, 18, 12, rx - 7, 9, rz, '#6f7a83'); b.box(14, 13, 0.6, rx, 6.5, rz - 6, '#69747d');
  b.box(0.6, 9, 6, rx + 7, 4.5, rz - 3, '#6f7a83');
  for (const fy of [4.5, 9, 13.5]) b.box(fy > 10 ? 8 : 14, 0.5, fy > 10 ? 7 : 12, rx - (fy > 10 ? 3 : 0), fy, rz - (fy > 10 ? 2.5 : 0), '#7d868d');
  for (let k = 0; k < 14; k++) b.box(0.18, rr(1.5, 4), 0.18, rx - 7 + rr(-0.2, 0.2), 18 + rr(0, 2), rz + rr(-5.5, 5.5), PAL.rebar, { jit: 0, rz: rr(-0.4, 0.4) });
  for (let k = 0; k < 10; k++) b.box(0.18, rr(1, 3), 0.18, rx + rr(-6, 0), 14 + rr(0, 1.5), rz + rr(-6, 1), PAL.rebar, { jit: 0, rx: rr(-0.5, 0.5) });
  b.cyl(0.35, 0.35, 16, 6, rx - 6.2, 8, rz + 5.3, PAL.pipe); b.cyl(0.35, 0.35, 8, 6, rx - 2, 10, rz + 5.3, PAL.pipe, { rz: Math.PI / 2 });
  const uc = new THREE.ConeGeometry(28, 30, 6, 2); uc.rotateX(Math.PI); uc.translate(hx - 6, -16, hz - 6); jitterGeo(uc, 8);
  b.add(uc, PAL.earth, { jit: 0.07, step: 3 });
  fStatic.add(b.build());
}

// 碎片带：路灯、栏杆、空调外机、排水管、楼板碎块
const debris = [];
{
  for (let i = 0; i < 120; i++) {
    const b = new Builder(), type = i % 5;
    if (type === 0) { b.cyl(0.14, 0.2, 6.5, 5, 0, 0, 0, '#3c4347'); b.box(0.7, 0.25, 0.9, 0, 3.2, 0.9, PAL.lamp, { glow: R() < 0.4, jit: 0 }); }
    else if (type === 1) { for (let k = 0; k < 6; k++) b.box(0.12, 1.4, 0.12, k * 0.8 - 2, 0, 0, '#7e878c', { jit: 0 }); b.box(5, 0.14, 0.14, 0, 0.7, 0, '#7e878c', { jit: 0 }); }
    else if (type === 2) { b.box(2.4, 1.6, 0.9, 0, 0, 0, '#b8bcbd'); b.cyl(0.55, 0.55, 0.1, 8, 0.4, 0, 0.47, '#4d5357', { rx: Math.PI / 2 }); }
    else if (type === 3) { b.cyl(0.35, 0.35, 5, 6, 0, 0, 0, PAL.pipe); b.cyl(0.35, 0.35, 3, 6, 1.5, 2.5, 0, PAL.pipe, { rz: Math.PI / 2 }); }
    else { const w = rr(3, 7); b.box(w, 0.8, rr(3, 6), 0, 0, 0, pick([...PAL.aBody, ...PAL.bBody])); b.box(0.15, 2, 0.15, w / 2 - 0.4, 0.9, 0.6, PAL.rebar, { jit: 0 }); }
    const m = b.build();
    const a = R() * Math.PI * 2, r = rr(90, 150);
    debris.push({ m, base: V(Math.cos(a) * r, rr(-30, 55), Math.sin(a) * r), sp: rr(0.05, 0.25), ax: V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), ph: R() * 6, s: rr(1, 1.8) });
    m.scale.setScalar(debris[i].s); F.add(m);
  }
}

// F 的天空盒降雨 + 虚空降雨，一直落到水柱高度
const fRainDrops = [];
{
  const RING_Y = RING.y;
  fPanels.forEach(p => {
    for (let i = 0; i < 650; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 26; fRainDrops.push([p.tgt.x + Math.cos(a) * r, p.tgt.y - 1, p.tgt.z + Math.sin(a) * r, p.tgt.y - 1 - RING_Y, R() * 300, rr(42, 56)]); }
  });
  for (let i = 0; i < 4500; i++) { const a = R() * Math.PI * 2, r = rr(40, 200); fRainDrops.push([Math.cos(a) * r, 170, Math.sin(a) * r, 170 - RING_Y, R() * 300, rr(42, 56)]); }
}
const fRain = rainMesh(fRainDrops, '#c4dae8', 0.62, 7.0); F.add(fRain);
const nearRain = (() => {
  const d = []; for (let i = 0; i < 9000; i++) d.push([rr(0, 60), 0, rr(0, 60), 40, R() * 40, rr(16, 22)]);
  const m = rainMesh(d, '#c5dbe8', 0.5, 1.6, 1); return m;
})();
scene.add(nearRain);

// 环形水柱
const ring = (() => {
  const g = new THREE.TorusGeometry(RING.r, RING.tube, 10, 160); g.rotateX(Math.PI / 2);
  const ng = g.toNonIndexed(); ng.deleteAttribute('uv');
  const mat = new THREE.MeshPhongMaterial({ color: '#2c7392', emissive: '#0b2c3c', specular: '#9fd0e4', shininess: 50, flatShading: true, transparent: true, opacity: 0.94 });
  const m = new THREE.Mesh(ng, mat); m.position.y = RING.y; F.add(m);
  return { m, base: Float32Array.from(ng.attributes.position.array) };
})();
function updateRing(t) {
  const pos = ring.m.geometry.attributes.position, b = ring.base;
  for (let i = 0; i < pos.count; i++) {
    const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2];
    const th = Math.atan2(z, x), cx = Math.cos(th) * RING.r, cz = Math.sin(th) * RING.r;
    let nx = x - cx, ny = y, nz = z - cz; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const thick = 1 + 0.38 * Math.sin(th * 3 + 0.7) + 0.16 * Math.sin(th * 7 + 2.1);
    const phi = Math.atan2(ny, nx * Math.cos(th) + nz * Math.sin(th));
    const wave = 1.6 * Math.sin(th * 26 - t * 1.4 + phi * 2) + 0.9 * Math.sin(th * 61 + t * 2.2 - phi) + 0.5 * Math.sin(phi * 5 + t * 3.1 + th * 13);
    const rad = RING.tube * thick + wave;
    pos.setXYZ(i, cx + nx * rad, ny * rad * 0.8, cz + nz * rad);
  }
  pos.needsUpdate = true; ring.m.geometry.computeVertexNormals();
}

// 从城区边缘汇入水柱的水流 + 流动水珠（俯视时像虹膜纹理）
const streams = [], streamMeshes = [];
const flowMesh = (() => {
  const mat = new THREE.MeshPhongMaterial({ color: '#3d88a8', emissive: '#0d3446', specular: '#bfe2f0', shininess: 40, flatShading: true, transparent: true, opacity: 0.8 });
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2 + rr(-0.06, 0.06), r0 = rr(82, 96), ca = Math.cos(a), sa = Math.sin(a);
    const curve = new THREE.CatmullRomCurve3([V(ca * r0, rr(-22, -12), sa * r0), V(ca * (r0 + 14), -50, sa * (r0 + 14)), V(ca * (RING.r - 30), -80, sa * (RING.r - 30)), V(ca * (RING.r - 6), RING.y, sa * (RING.r - 6))]);
    const tg = new THREE.TubeGeometry(curve, 24, rr(1.6, 3.4), 5, false).toNonIndexed(); tg.deleteAttribute('uv');
    const sm = new THREE.Mesh(tg, mat); F.add(sm); streamMeshes.push(sm);
    streams.push(curve.getSpacedPoints(80));
  }
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.1, 0), new THREE.MeshLambertMaterial({ color: '#cfe8f2', flatShading: true }), N * 26);
  F.add(im); return im;
})();
const dummy = new THREE.Object3D();
function updateFlow(t) {
  let k = 0;
  streams.forEach((pts, i) => {
    for (let j = 0; j < 26; j++) {
      const s = ((j / 26 + t * 0.07 + i * 0.137) % 1) * (pts.length - 1), i0 = Math.floor(s), f = s - i0;
      dummy.position.copy(pts[i0]).lerp(pts[Math.min(i0 + 1, pts.length - 1)], f);
      dummy.rotation.set(t + j, j, i); dummy.scale.setScalar(0.6 + 0.5 * hash3(i, j, 1)); dummy.updateMatrix();
      flowMesh.setMatrixAt(k++, dummy.matrix);
    }
  });
  flowMesh.instanceMatrix.needsUpdate = true;
}

// “天上来的水”：从高空天空盒坠入水柱的巨大水瀑
const torrents = [];
{
  const mat = new THREE.MeshPhongMaterial({ color: '#6fb6d4', emissive: '#1d5670', specular: '#e6f6fc', shininess: 60, flatShading: true, transparent: true, opacity: 0.95 });
  for (const a of [RING.torrentAngle, RING.torrentAngle + 2.2, RING.torrentAngle - 2.0]) {
    const x = Math.cos(a) * RING.r, z = Math.sin(a) * RING.r, top = 360, h = top - RING.y;
    const g = new THREE.CylinderGeometry(14, 24, h, 9, 30, true).toNonIndexed(); g.deleteAttribute('uv');
    const m = new THREE.Mesh(g, mat); m.position.set(x, RING.y + h / 2, z); F.add(m);
    const sh = shardGeo(jaggedPoly(34, 9));
    const pm = new THREE.Mesh(sh.g, new THREE.MeshBasicMaterial({ vertexColors: true, color: '#5f7b90', side: THREE.DoubleSide })); pm.position.set(x, top + 2, z); F.add(pm);
    torrents.push({ m, base: Float32Array.from(g.attributes.position.array), h });
  }
}
function updateTorrents(t) {
  torrents.forEach((tr, ti) => {
    const pos = tr.m.geometry.attributes.position, b = tr.base;
    for (let i = 0; i < pos.count; i++) {
      const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2];
      const a = Math.atan2(z, x), r = Math.hypot(x, z);
      const w = 1 + 0.18 * Math.sin(y * 0.08 + t * 6 + a * 3 + ti) + 0.1 * Math.sin(a * 5 - y * 0.2 + t * 9);
      pos.setXYZ(i, Math.cos(a) * r * w, y, Math.sin(a) * r * w);
    }
    pos.needsUpdate = true; tr.m.geometry.computeVertexNormals();
  });
}

// 俯视“巨眼”的虹膜雾环
const iris = (() => {
  const g = new THREE.RingGeometry(84, RING.r + 26, 120, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#7fc0da', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  m.position.y = -62; F.add(m); return m;
})();

// 远方的尖碑与投影建筑
{
  const make = (x, z, s, ghost) => {
    const b = new Builder();
    b.box(60, 14, 60, 0, 7, 0, '#3a454e'); b.box(44, 10, 44, 0, 19, 0, '#34404a');
    const shaft = new THREE.CylinderGeometry(9, 18, 330, 4, 6); shaft.rotateY(Math.PI / 4); shaft.translate(0, 24 + 165, 0); b.add(shaft, '#3b4853', { jit: 0.05 });
    const tip = new THREE.ConeGeometry(9 * 1.0, 26, 4); tip.rotateY(Math.PI / 4); tip.translate(0, 24 + 330 + 13, 0); b.add(tip, '#56636d', { step: 3 });
    const m = ghost ? b.build(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false })) : b.build();
    m.position.set(x, -110, z); m.scale.setScalar(s); scene.add(m);
  };
  make(0, -760, 1, false);
  [[-520, -620, 0.6], [480, -700, 0.7], [-820, -200, 0.8], [760, 260, 0.6], [-300, 820, 0.7], [350, -980, 0.9], [900, -420, 0.5]].forEach(([x, z, s]) => make(x, z, s, true));
}
const fogTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(200,220,232,0.9)'); gr.addColorStop(0.5, 'rgba(170,200,218,0.35)'); gr.addColorStop(1, 'rgba(160,190,210,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
for (let i = 0; i < 14; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogTex, transparent: true, opacity: rr(0.35, 0.6), depthWrite: false, color: '#c4d8e4' }));
  s.position.set(rr(-90, 90), rr(-60, 260), -760 + rr(-60, 60)); s.scale.setScalar(rr(160, 280)); scene.add(s);
}

// 路灯光晕
const haloTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,225,170,0.85)'); gr.addColorStop(0.35, 'rgba(255,205,140,0.25)'); gr.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const haloMat = new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
// halos 记录的是局部坐标；只给 F 主路的路灯加光晕（它们在 fStatic 中）
function addHalos(list, parent, size = 5) { list.forEach(p => { const s = new THREE.Sprite(haloMat); s.position.copy(p); s.scale.setScalar(size); parent.add(s); }); }
addHalos(halos.slice(-1000).filter(p => Math.abs(p.z) > 7 && Math.abs(p.z) < 8 && p.x > -40), fStatic, 6);

// ---------- 错误拼接的居民楼内部 ----------
const interior = new THREE.Group(); interior.position.copy(INTERIOR); scene.add(interior);
const flickerMat = new THREE.MeshBasicMaterial({ color: '#ffe2b0' });
const roomLight = new THREE.PointLight('#ffd9a8', 22, 26, 1.6); roomLight.position.set(0, 4.6, -1); interior.add(roomLight);
{
  const b = new Builder();
  b.box(18, 0.5, 14, 0, -0.25, 0, '#5d5148', { jit: 0.05 });          // 地板
  b.box(18, 6, 0.4, 0, 3, -7, '#8a8f88');                              // 后墙
  b.box(0.4, 6, 6, -9, 3, -4, '#858a83'); b.box(0.4, 6, 4, -9, 3, 5, '#858a83'); // 左墙（中间留窗洞）
  b.box(0.4, 1.4, 4, -9, 0.7, 1, '#858a83'); b.box(0.4, 1.2, 4, -9, 5.4, 1, '#858a83');
  b.box(10, 0.4, 14, -4, 6.2, 0, '#9a9d97');                           // 半边天花板
  for (let k = 0; k < 5; k++) b.box(0.15, rr(0.8, 2), 0.15, 1 + rr(-0.2, 0.2), 6.0 - rr(0, 1), rr(-6, 6), PAL.rebar, { jit: 0 });
  // 错误拼接的楼梯：从室内升起，越过地板断口直通虚空
  for (let k = 0; k < 12; k++) b.box(1.6, 0.35, 2.4, 2 + k * 0.9, 0.2 + k * 0.42, -4.6, '#6f7a83');
  for (let k = 0; k < 7; k++) b.box(2.4, 0.35, 1.6, 12.6, 5.4 + k * 0.42, -4.6 + 1.2 + k * 0.9, '#3e5559');  // 另一座城市的楼梯段，被转了 90°
  b.box(0.12, 1, 12, 7.5, 3.5, -5.8, '#4d555b', { rz: -0.43 });
  // 穿模家具：沙发嵌进后墙、冰箱斜插进左墙、桌椅陷进地板、床穿过楼梯
  b.box(5, 1, 2, -4, 0.5, -6.6, '#5b4a43'); b.box(5, 1.4, 0.6, -4, 1.2, -7.4, '#5b4a43');
  b.box(1.8, 3.6, 1.6, -9, 1.8, -1.2, '#c9cdcc', { rz: 0.15, ry: 0.4 });
  b.box(3, 0.2, 1.8, -2, 0.55, 1.5, '#7a5a40', { rz: -0.12 }); for (const [dx, dz] of [[-1.3, -0.7], [1.3, -0.7], [-1.3, 0.7], [1.3, 0.7]]) b.box(0.15, 0.9, 0.15, -2 + dx, 0.15, 1.5 + dz, '#5a4030', { jit: 0 });
  b.box(1, 1.8, 1, 0.5, 0.2, 2.2, '#6b5038', { rx: 0.5 });
  b.box(4.4, 0.8, 2.6, 4.5, 1.2, -4.2, '#8c7a6a', { ry: 0.3 });
  b.box(1.2, 0.3, 1.2, -3, 6.0, -1, '#ffe2b0', { glow: true, jit: 0 });
  // 断口外的残骸与半截地面
  b.box(6, 0.5, 5, 13, -2.5, 6, '#5d5148', { rz: 0.2 });
  const uc = new THREE.ConeGeometry(11, 14, 6, 2); uc.rotateX(Math.PI); uc.translate(-1, -7.5, 0); jitterGeo(uc, 3);
  b.add(uc, PAL.earth, { jit: 0.07, step: 3 });
  interior.add(b.build());
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 1.1), flickerMat); bulb.position.set(-3, 5.85, -1); interior.add(bulb);
  for (let i = 0; i < 18; i++) { const d = debris[i * 5 % debris.length]; const m = d.m.clone(); m.position.set(rr(14, 40), rr(-12, 14), rr(-16, 24)); m.rotation.set(R() * 3, R() * 3, R() * 3); interior.add(m); }
  const d = []; for (let i = 0; i < 2500; i++) d.push([rr(-4, 40), 24, rr(5.5, 30), 50, R() * 50, rr(18, 24)]);
  interior.add(rainMesh(d, '#c5dbe8', 0.45, 1.8));
}

// A 主街上的流水（入口镜头：顺着水流方向前行）
const streetFlow = (() => {
  const g = new THREE.OctahedronGeometry(0.4, 0); g.scale(2.4, 0.12, 0.8);
  const im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#9fd0e2', flatShading: true }), 420);
  cityA.group.add(im); return im;
})();
function updateStreetFlow(t) {
  for (let i = 0; i < 420; i++) {
    const x = ((hash3(i, 1, 2) * 230 + t * 7) % 230) - 115, z = (hash3(i, 3, 4) - 0.5) * 12;
    const y = x > 102 ? 0.1 - (x - 102) * (x - 102) * 0.06 : 0.1;
    dummy.position.set(x, y, z); dummy.rotation.set(0, 0.1 * Math.sin(i), 0); dummy.scale.setScalar(0.6 + hash3(i, 5, 6)); dummy.updateMatrix();
    streetFlow.setMatrixAt(i, dummy.matrix);
  }
  streetFlow.instanceMatrix.needsUpdate = true;
}

// ---------- 时间轴：母城位置、碰撞、F 组装 ----------
function cityPos(key, t) {
  if (key === 'A') {
    if (t < 50.5) return V(-70, 0, 0);
    const u = smoother((t - 50.5) / 8); return V(lerp(-70, -620, u), lerp(0, -20, u), lerp(0, -60, u));
  }
  if (t < 38) return V(1600, 0, 0);
  if (t < 48) { const u = 1 - Math.pow(1 - (t - 38) / 10, 2.4); return V(lerp(760, 72, u), 0, 0); }
  if (t < 50.5) return V(lerp(72, 66, (t - 48) / 2.5), 0, 0);
  const u = smoother((t - 50.5) / 8); return V(lerp(66, 640, u), lerp(0, 10, u), lerp(0, 120, u));
}
const POST = { A: V(-620, -20, -60), B: V(640, 10, 120) };
const TD = 50.5;
function updateWorld(t) {
  const pre = t >= 28 && t < 58;
  const pa = pre ? cityPos('A', t) : POST.A, pb = pre ? cityPos('B', t) : POST.B;
  cityA.group.position.copy(pa); cityB.group.position.copy(pb);
  cityB.group.visible = !pre || t >= 38;
  const p = pre ? smoother((t - TD) / 6.5) : 1;
  const srcA = OVERLAP.A, srcB = OVERLAP.B;
  for (const pc of fPieces) {
    const owner = pc.city === 'A' ? cityA.group : cityB.group;
    if (p <= 0) {
      if (pc.grp.parent !== owner) owner.add(pc.grp);
      pc.grp.position.copy(pc.local); pc.grp.rotation.set(0, 0, 0); pc.chunk.scale.y = 0.001;
    } else {
      if (pc.grp.parent !== F) F.add(pc.grp);
      const src = (pc.city === 'A' ? srcA : srcB).clone().add(pc.local);
      pc.grp.position.lerpVectors(src, pc.tgt, p); pc.grp.position.y += Math.sin(Math.PI * p) * 26 * pc.arc;
      const w = Math.sin(Math.PI * p) * 0.7 * pc.arc;
      pc.grp.rotation.set(pc.rot.x * p + pc.spin.x * w, pc.rot.y * p + pc.spin.y * w, pc.rot.z * p + pc.spin.z * w);
      pc.chunk.scale.y = Math.max(0.001, p);
    }
  }
  for (const pn of fPanels) {
    const owner = pn.city === 'A' ? cityA.group : cityB.group;
    if (p <= 0) {
      if (pn.mesh.parent !== owner) owner.add(pn.mesh);
      pn.mesh.position.copy(pn.local); pn.mesh.rotation.set(0, 0, 0); pn.mesh.material.color.copy(pn.from);
      if (pn.chunks) pn.chunks.scale.setScalar(0.001);
    } else {
      if (pn.mesh.parent !== F) F.add(pn.mesh);
      const src = (pn.city === 'A' ? srcA : srcB).clone().add(pn.local);
      pn.mesh.position.lerpVectors(src, pn.tgt, p); pn.mesh.position.y += Math.sin(Math.PI * p) * 30;
      pn.mesh.rotation.set(pn.rot.x * p, pn.rot.y * p + Math.sin(Math.PI * p) * 0.5, pn.rot.z * p);
      pn.mesh.material.color.copy(pn.from).lerp(pn.to, smooth((p - 0.3) / 0.7));
      if (pn.chunks) pn.chunks.scale.setScalar(Math.max(0.001, smooth((p - 0.4) / 0.6)));
    }
  }
  const ps = pre ? smoother((t - 51) / 6) : 1;
  fStatic.visible = ps > 0; fStatic.position.y = lerp(-170, 0, ps);
  const pd = pre ? smoother((t - 53) / 5) : 1;
  debris.forEach(d => {
    d.m.visible = pd > 0;
    const k = 0.35 + 0.65 * pd;
    d.m.position.set(d.base.x * k + Math.sin(t * d.sp + d.ph) * 2, d.base.y + Math.sin(t * 0.4 + d.ph) * 1.5 - (1 - pd) * 60, d.base.z * k + Math.cos(t * d.sp + d.ph) * 2);
    d.m.setRotationFromAxisAngle(d.ax, t * d.sp + d.ph);
  });
  const post = !pre;
  ring.m.visible = post; flowMesh.visible = post; torrents.forEach(tr => tr.m.visible = post);
  streamMeshes.forEach(m => m.visible = post);
  fRain.visible = post; cityA.rain.visible = pre; cityB.rain.visible = pre;
  if (post) { updateRing(t); updateFlow(t); updateTorrents(t); }
  updateStreetFlow(t);
  const fl = 0.55 + 0.45 * Math.sin(t * 23) * Math.sin(t * 7.3 + 1) + (hash3(Math.floor(t * 12), 1, 1) > 0.85 ? -0.6 : 0);
  roomLight.intensity = 22 * clamp(fl, 0.15, 1.2); roomLight.visible = t >= 87.5 && t < 98.5; flickerMat.color.setScalar(clamp(0.35 + fl * 0.7, 0.2, 1)).multiply(col('#ffe2b0'));
}

// ---------- 2D 叠加层：前景雨丝、难度卡雨滴、粒子 ----------
const fx = document.getElementById('fx').getContext('2d');
const H = (i, k) => hash3(i * 1.37, k * 7.11, 3.3);
function drawFgRain(t, amt) {
  if (amt <= 0) return;
  fx.lineCap = 'round';
  for (let i = 0; i < 220 * amt; i++) {
    const sp = 1300 + H(i, 1) * 900, len = 26 + H(i, 2) * 50;
    const y = ((H(i, 3) * 1300 + t * sp) % 1300) - 110, x = ((H(i, 4) * 2100 + y * 0.12) % 2100) - 90;
    fx.strokeStyle = `rgba(205,225,238,${(0.08 + H(i, 5) * 0.16) * Math.min(1, amt * 1.5)})`; fx.lineWidth = 1 + H(i, 6) * 1.4;
    fx.beginPath(); fx.moveTo(x, y); fx.lineTo(x + len * 0.12, y + len); fx.stroke();
  }
}
const CARD = { x: 380, y: 300 };
function drawCardDrops(t, fade) {
  if (fade <= 0) return;
  for (let i = 0; i < 90; i++) {
    const ta = 19 + H(i, 7) * 6.2; if (t < ta) continue;
    const onBanner = i % 3 !== 0;
    let x = CARD.x + (onBanner ? 14 + H(i, 8) * 1030 : 880 + H(i, 8) * 220), y0 = CARD.y + (onBanner ? 14 + H(i, 9) * 124 : 30 + H(i, 9) * 260);
    const r = 3 + H(i, 10) * 7, ts = ta + 0.6 + H(i, 11) * 3;
    let y = y0;
    if (H(i, 12) > 0.45 && t > ts) y = y0 + Math.pow(t - ts, 1.6) * (40 + r * 12);
    const lim = onBanner ? CARD.y + 150 : CARD.y + 320; if (y > lim + 40) continue;
    const a = fade * clamp((t - ta) * 4) * (y > lim ? 1 - (y - lim) / 40 : 1);
    if (y > y0) { fx.strokeStyle = `rgba(230,242,250,${0.16 * a})`; fx.lineWidth = r * 0.7; fx.beginPath(); fx.moveTo(x, y0); fx.lineTo(x, y); fx.stroke(); }
    const sc = 1 + 0.25 * Math.exp(-(t - ta) * 9);
    fx.fillStyle = `rgba(225,238,248,${0.22 * a})`; fx.beginPath(); fx.ellipse(x, y, r * sc, r * 1.15 * sc, 0, 0, Math.PI * 2); fx.fill();
    fx.strokeStyle = `rgba(20,30,40,${0.35 * a})`; fx.lineWidth = 1.2; fx.stroke();
    fx.fillStyle = `rgba(255,255,255,${0.75 * a})`; fx.beginPath(); fx.arc(x - r * 0.35, y - r * 0.4, r * 0.28, 0, Math.PI * 2); fx.fill();
  }
}
function drawBreakup(t) { // 难度卡出场：横幅碎成雨滴落下
  if (t < 26.5 || t > 28.4) return;
  const u = t - 26.5;
  for (let i = 0; i < 260; i++) {
    const st = H(i, 20) * 0.7; if (u < st) continue;
    const k = u - st, x0 = CARD.x + 20 + H(i, 21) * 1020 + k * 220, y0 = CARD.y + 20 + H(i, 22) * 120;
    const y = y0 + k * k * 900 + k * 80; if (y > 1100) continue;
    fx.fillStyle = `rgba(200,222,236,${0.65 * (1 - k / 1.6)})`;
    fx.fillRect(x0, y, 2.4, 9 + H(i, 23) * 14);
  }
}

// ---------- DOM 叠加层 ----------
const $ = id => document.getElementById(id);
const stripes = $('banner').querySelector('.stripes');
for (let i = 0; i < 6; i++) { const s = document.createElement('i'); s.style.left = (i * 46) + 'px'; s.style.background = i % 2 ? '#3d3d3d' : '#a5a5a5'; stripes.appendChild(s); }
const stripeEls = [...stripes.children];
const itemEls = [...document.querySelectorAll('#items .it')];
const titleChars = [...document.querySelectorAll('#title .ch')];

const backOut = u => { u = clamp(u); const c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
function springPop(u) { if (u <= 0) return 0; return 1 - Math.exp(-7 * u) * Math.cos(11 * u); }

function updateDom(t) {
  // 标题
  const ti = smooth((t - 0.8) / 1.0) * (1 - smooth((t - 6.6) / 0.8));
  $('title').style.opacity = ti;
  $('title').querySelector('.welcome').style.transform = `translateY(${(1 - smooth((t - 0.8) / 1)) * 20}px)`;
  titleChars.forEach((c, i) => { const u = (t - 2.2 - i * 0.35); c.style.transform = `translateY(${(1 - springPop(u)) * 60}px)`; c.style.opacity = clamp(u * 3); });
  $('title').querySelector('.rule').style.width = 520 * smooth((t - 1.4) / 1.2) + 'px';

  // 字幕
  const s = SUBS.find(x => t >= x[0] && t < x[1]);
  const sub = $('sub');
  if (s) { sub.textContent = s[2]; sub.style.opacity = Math.min(clamp((t - s[0]) / 0.25), clamp((s[1] - t) / 0.25)); } else { sub.textContent = ''; }

  // 章节
  const ch = CHAPTERS.find(x => t >= x[0] && t < x[1]);
  const chEl = $('chapter');
  if (ch) {
    chEl.style.opacity = Math.min(clamp((t - ch[0] - 0.4) / 0.5), clamp((ch[1] - t) / 0.4));
    chEl.querySelector('.idx').textContent = ch[2]; chEl.querySelector('.zh').textContent = ch[3]; chEl.querySelector('.en').textContent = ch[4];
    chEl.style.transform = `translateX(${(1 - smooth((t - ch[0] - 0.4) / 0.6)) * -40}px)`;
  } else chEl.style.opacity = 0;

  // 生存难度卡
  const card = $('card'), on = t >= 16 && t < 28.5;
  card.style.display = on ? 'block' : 'none';
  if (on) {
    const out = t >= 26;
    // 横幅：从左滑入 + 擦除；出场向右滑出
    const bi = smoother((t - 16) / 0.6), bo = smoother((t - 26.9) / 0.7);
    $('banner').style.clipPath = `inset(0 ${100 - bi * 100}% 0 0)`;
    $('banner').style.transform = `translateX(${(1 - bi) * -160 + bo * 900}px)`;
    $('banner').style.opacity = 1 - smooth((t - 26.5) / 0.9);
    const t1 = $('banner').querySelector('.t1'), t2 = $('banner').querySelector('.t2');
    t1.style.transform = `translateY(${(1 - smooth((t - 16.4) / 0.6)) * 20}px)`; t1.style.opacity = smooth((t - 16.4) / 0.6);
    const n = Math.floor(clamp((t - 16.6) / 0.6) * 4); t2.textContent = '等级 2'.slice(0, n);
    stripeEls.forEach((e, i) => { const u = clamp((t - 16.8 - i * 0.08) / 0.25); e.style.opacity = u; e.style.filter = `brightness(${1 + (1 - u) * 1.5})`; });
    // 徽章：放大回弹 + 旋转 + 闪光；出场缩小旋转
    const bu = (t - 17.0) / 0.8, bout = smoother((t - 26.4) / 0.6);
    const sc = bu <= 0 ? 0 : (bu < 1 ? backOut(bu) : 1);
    $('badge').style.transform = `scale(${sc * (1 - bout)}) rotate(${(1 - smooth(bu)) * -15 + bout * 90}deg)`;
    const flash = Math.exp(-Math.pow((t - 17.6) / 0.12, 2));
    $('badge').style.filter = `brightness(${1 + flash * 1.8})`;
    // 列表：依次弹入；出场逆序淡出
    itemEls.forEach((e, i) => {
      const u = (t - 17.8 - i * 0.4) / 0.45, o = clamp((t - 26.0 - (2 - i) * 0.15) / 0.3);
      e.style.opacity = clamp(u) * (1 - o);
      e.style.transform = `translateX(${(1 - backOut(clamp(u))) * -60 - o * 30}px)`;
    });
    // 湿润反光
    $('wet').style.opacity = smooth((t - 19) / 2) * (1 - smooth((t - 26) / 0.6));
  }

  // 片尾
  const e = $('end'), eo = t >= 176;
  e.style.opacity = eo ? Math.min(smooth((t - 176.2) / 0.8), 1 - smooth((t - 179.2) / 0.7)) : 0;
  e.querySelectorAll('div').forEach((d, i) => { d.style.transform = `translateY(${(1 - smooth((t - 176.2 - i * 0.25) / 0.7)) * 24}px)`; });

  // 黑场
  let b = 0;
  for (const [a, c, kind] of FADES) {
    if (t < a || t > c) continue;
    const u = (t - a) / (c - a);
    b = Math.max(b, kind === 'in' ? 1 - u : kind === 'out' ? u : kind === 'hold' ? 1 : 1 - Math.abs(u * 2 - 1));
  }
  $('black').style.opacity = b;
}

// ---------- 主渲染 ----------
const glEl = $('gl');
function renderAt(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = SHOTS.find(s => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
  const u = (t - shot.t0) / (shot.t1 - shot.t0);
  const c = shot.cam(u, t);
  updateWorld(t);
  camera.up.set(...(c.up || [0, 1, 0]));
  camera.position.copy(c.pos); camera.fov = c.fov || 45; camera.updateProjectionMatrix(); camera.lookAt(c.look);
  scene.fog.near = c.fog[0]; scene.fog.far = c.fog[1];
  sky.position.copy(camera.position);
  nearRain.visible = !!c.nearRain;
  iris.material.opacity = c.iris || 0; iris.visible = iris.material.opacity > 0;
  const px = 1.6 * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / 1080;
  for (const ru of rainUniforms) { ru.uTime.value = t; ru.uPx.value = px; ru.uCam.value.copy(camera.position); ru.uFogNear.value = c.fog[0]; ru.uFogFar.value = c.fog[1]; }
  // 虚化镜头用低分辨率渲染再放大，既省算力又得到柔和的景深感
  const lowRes = !!c.blur, size = renderer.getSize(new THREE.Vector2());
  if (lowRes && size.x !== 192) renderer.setSize(192, 108, false);
  if (!lowRes && size.x !== 1920) renderer.setSize(1920, 1080, false);
  renderer.render(scene, camera);
  glEl.style.visibility = t >= 175.8 || lowRes ? 'hidden' : 'visible';

  fx.clearRect(0, 0, 1920, 1080);
  if (lowRes) { // 平滑放大低分辨率画面，作为难度卡背后的虚化背景
    fx.imageSmoothingEnabled = true; fx.imageSmoothingQuality = 'high';
    fx.filter = 'blur(10px)'; fx.drawImage(glEl, -40, -24, 2000, 1128); fx.filter = 'none';
    fx.fillStyle = `rgba(0,0,0,${1 - (c.dim || 1)})`; fx.fillRect(0, 0, 1920, 1080);
  }
  drawFgRain(t, c.fgRain ?? 0.3);
  if (t >= 16 && t < 28.5) { drawCardDrops(t, 1 - smooth((t - 26) / 0.7)); drawFgRain(t + 3.7, smooth((t - 19) / 1.2) * (1 - smooth((t - 26.5) / 1)) * 0.8); drawBreakup(t); }
  if (t >= 175.5) drawFgRain(t, 0.5);
  updateDom(t);
}
window.renderAt = t => renderAt(t);

// 预览：缩放舞台适配窗口
function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); const st = $('stage'); st.style.transform = `scale(${s})`; st.style.left = (innerWidth - 1920 * s) / 2 + 'px'; st.style.top = (innerHeight - 1080 * s) / 2 + 'px'; }
const q = new URLSearchParams(location.search);
if (q.has('export')) { renderAt(0); }
else if (q.has('t')) { fit(); renderAt(Number(q.get('t')) || 0); }
else {
  fit(); addEventListener('resize', fit);
  const start = performance.now();
  const loop = now => { renderAt(((now - start) / 1000) % DURATION); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
window.__ready = true;
