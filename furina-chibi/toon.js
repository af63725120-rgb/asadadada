import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

// 动漫小人风：三阶色调的卡通渲染 + 反向外壳描边
const grad = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
export const gradientMap = grad;

const mats = new Map();
export function toonMat(emissive = '#000000') {
  if (!mats.has(emissive)) mats.set(emissive, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad, emissive }));
  return mats.get(emissive);
}
export const basicMat = new THREE.MeshBasicMaterial({ vertexColors: true });

const outlineMats = new Map();
export function outlineMat(color = '#2a1830', width = 0.0022) {
  const k = color + width;
  if (!outlineMats.has(k)) outlineMats.set(k, new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uW: { value: width } }, side: THREE.BackSide,
    vertexShader: `uniform float uW; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal);
      mv.xyz += n * uW * max(-mv.z, 0.3); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.0); }',
  }));
  return outlineMats.get(k);
}
export function withOutline(mesh, color, width) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat(color, width));
  o.renderOrder = mesh.renderOrder; mesh.add(o); return mesh;
}

const hsh = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
// 保留索引（平滑法线，适合卡通渲染）；顶点色可按 y 做渐变
export function prep(g, color, { grad: gr = null, j = 0 } = {}) {
  if (!g.index) { const idx = []; for (let i = 0; i < g.attributes.position.count; i++) idx.push(i); g.setIndex(idx); }
  for (const k of ['uv', 'uv1']) if (g.attributes[k]) g.deleteAttribute(k);
  g.clearGroups();
  const p = g.attributes.position;
  if (j) for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + (hsh(x, y, z) - 0.5) * j, y + (hsh(z, x, y) - 0.5) * j, z + (hsh(y, z, x) - 0.5) * j); }
  g.computeVertexNormals();
  const n = p.count, arr = new Float32Array(n * 3), a = new THREE.Color(color), b = gr ? new THREE.Color(gr[0]) : null;
  let ymin = Infinity, ymax = -Infinity;
  if (gr) for (let i = 0; i < n; i++) { ymin = Math.min(ymin, p.getY(i)); ymax = Math.max(ymax, p.getY(i)); }
  for (let i = 0; i < n; i++) {
    const c = a.clone();
    if (gr) { const u = 1 - (p.getY(i) - ymin) / Math.max(1e-6, ymax - ymin); c.lerp(b, Math.max(0, (u - gr[1]) / (1 - gr[1]))); }
    arr.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// 组合构件：toon 部分自动加描边，basic 部分（眼睛、发光物）不描边
export class Part {
  constructor({ emissive = '#000000', outline = '#2a1830', width = 0.0022 } = {}) { this.o = { emissive, outline, width }; this.lit = []; this.basic = []; }
  add(g, color, o = {}) { (o.basic ? this.basic : this.lit).push(prep(g, color, o)); return this; }
  tf(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) { g.scale(sx, sy, sz); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; }
  box(w, h, d, c, t = {}, o = {}) { return this.add(this.tf(new THREE.BoxGeometry(w, h, d), t), c, o); }
  rbox(w, h, d, r, c, t = {}, o = {}) { // 圆角盒
    const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
      const cl = new THREE.Vector3(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
      const dir = v.clone().sub(cl); if (dir.lengthSq() > 1e-9) dir.normalize().multiplyScalar(r); p.setXYZ(i, cl.x + dir.x, cl.y + dir.y, cl.z + dir.z);
    }
    g.deleteAttribute('normal'); const m = mergeVerts(g); return this.add(this.tf(m, t), c, o);
  }
  sph(r, c, t = {}, o = {}, ws = 18, hs = 12) { return this.add(this.tf(new THREE.SphereGeometry(r, ws, hs), t), c, o); }
  cap(r, len, c, t = {}, o = {}) { return this.add(this.tf(new THREE.CapsuleGeometry(r, len, 4, 12), t), c, o); }
  cyl(rt, rb, h, seg, c, t = {}, o = {}) { return this.add(this.tf(new THREE.CylinderGeometry(rt, rb, h, seg), t), c, o); }
  cone(r, h, seg, c, t = {}, o = {}) { return this.add(this.tf(new THREE.ConeGeometry(r, h, seg), t), c, o); }
  torus(r, tube, rs, ts, arc, c, t = {}, o = {}) { return this.add(this.tf(new THREE.TorusGeometry(r, tube, rs, ts, arc), t), c, o); }
  oct(r, c, t = {}, o = {}) { return this.add(this.tf(new THREE.OctahedronGeometry(r, 0), t), c, o); }
  mesh({ shadow = true } = {}) {
    const g = new THREE.Group();
    if (this.lit.length) {
      const m = new THREE.Mesh(mergeGeometries(this.lit, false), toonMat(this.o.emissive)); m.castShadow = shadow; m.receiveShadow = true;
      if (this.o.outline) withOutline(m, this.o.outline, this.o.width); g.add(m);
    }
    if (this.basic.length) g.add(new THREE.Mesh(mergeGeometries(this.basic, false), basicMat));
    return g;
  }
}
function mergeVerts(g) {
  // 合并重合顶点，得到平滑法线（圆角盒用）
  const p = g.attributes.position, map = new Map(), pos = [], idx = [];
  const src = g.index ? g.index.array : [...Array(p.count).keys()];
  for (const i of src) {
    const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    if (!map.has(key)) { map.set(key, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    idx.push(map.get(key));
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); return out;
}
