// 2D 动漫舞台：Canvas 矢量绘制（世界坐标 1920×1080，镜头通过缩放/平移取景）
import { LINE } from './furina2d.js';
let LW = 3;
export function setSceneLine(w) { LW = w; }
const hash = (x, y = 0) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
function ell(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function shape(ctx, path, fill, shade, s = 6, stroke = true) {
  ctx.save(); path(); ctx.fillStyle = shade || fill; ctx.fill();
  if (shade) { ctx.save(); path(); ctx.clip(); ctx.translate(s, -s); path(); ctx.fillStyle = fill; ctx.fill(); ctx.restore(); }
  if (stroke) { path(); ctx.lineWidth = LW; ctx.strokeStyle = LINE; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.restore();
}
export const LAYOUT = {
  floorY: 640, chair: { x: 900, seat: 760 }, table: { x: 1190, top: 735 },
  radio: { x: 1088, w: 118, h: 96 }, tv: { x: 1262, w: 206, h: 168 },
};
LAYOUT.tvScreen = { x: LAYOUT.tv.x - 22, y: LAYOUT.table.top - 84, w: 132, h: 104 };

export function drawBackground(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#3a1f4c'); g.addColorStop(1, '#6a3a78');
  ctx.fillStyle = g; ctx.fillRect(-400, -300, 2720, 960);
  // 菱形壁纸暗纹
  ctx.fillStyle = 'rgba(255,220,255,0.05)';
  for (let y = 20; y < 620; y += 60) for (let x = -380; x < 2300; x += 60) { const ox = (y / 60) % 2 ? 30 : 0; ctx.beginPath(); ctx.moveTo(x + ox, y - 10); ctx.lineTo(x + ox + 8, y); ctx.lineTo(x + ox, y + 10); ctx.lineTo(x + ox - 8, y); ctx.fill(); }
  // 护墙板
  for (let x = -300; x < 2300; x += 300) {
    shape(ctx, () => { ctx.beginPath(); ctx.roundRect(x + 30, 380, 240, 250, 10); }, '#7a4688', '#62386e', 6);
  }
  ctx.fillStyle = '#4a2654'; ctx.fillRect(-400, 620, 2720, 24);
  // 中央画框：雨中的小城
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(810, 150, 300, 200, 14); }, '#f4c552', '#c7912e', 6);
  const sky = ctx.createLinearGradient(0, 170, 0, 330); sky.addColorStop(0, '#2c5f96'); sky.addColorStop(1, '#5aa0d6');
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(830, 170, 260, 160, 8); }, sky, null);
  ctx.save(); ctx.beginPath(); ctx.roundRect(830, 170, 260, 160, 8); ctx.clip();
  ctx.fillStyle = '#1f3c66'; for (let k = 0; k < 9; k++) { const h = 30 + hash(k) * 60; ctx.fillRect(840 + k * 28, 330 - h, 22, h); }
  ctx.strokeStyle = 'rgba(220,240,255,0.6)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 40; i++) { const x = 830 + (hash(i, 1) * 260 + t * 15) % 260, y = 170 + (hash(i, 2) * 160 + t * 120) % 160; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 9); ctx.stroke(); }
  ctx.restore();
  // 壁灯
  for (const x of [520, 1400]) {
    const gl = ctx.createRadialGradient(x, 300, 0, x, 300, 120); gl.addColorStop(0, 'rgba(255,220,160,0.45)'); gl.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - 120, 180, 240, 240);
    shape(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 22, 300); ctx.lineTo(x + 22, 300); ctx.lineTo(x + 14, 270); ctx.lineTo(x - 14, 270); ctx.closePath(); }, '#ffe7b0', '#f4c552', 3);
    shape(ctx, () => { ctx.beginPath(); ctx.roundRect(x - 5, 300, 10, 36, 3); }, '#f4c552', '#c7912e', 2);
  }
}
export function drawFloor(ctx) {
  const top = 640, bot = 1100, vx = 960;
  const g = ctx.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#b97a46'); g.addColorStop(1, '#e2a868');
  ctx.fillStyle = g; ctx.fillRect(-400, top, 2720, bot - top + 200);
  ctx.strokeStyle = 'rgba(90,45,25,0.45)'; ctx.lineWidth = 2.2;
  for (let k = -24; k <= 24; k++) { ctx.beginPath(); ctx.moveTo(vx + k * 36, top); ctx.lineTo(vx + k * 150, bot); ctx.stroke(); }
  for (let y = top + 18, s = 18; y < bot; s *= 1.18, y += s) { ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(-400, y); ctx.lineTo(2320, y); ctx.stroke(); ctx.globalAlpha = 1; }
  // 舞台前沿与脚灯
  ctx.fillStyle = '#7a3e5a'; ctx.fillRect(-400, 1030, 2720, 120);
  ctx.fillStyle = '#f4c552'; ctx.fillRect(-400, 1026, 2720, 8);
  for (let x = 120; x < 1900; x += 180) { ctx.fillStyle = '#ffe7b0'; ell(ctx, x, 1022, 22, 8); ctx.fill(); ctx.lineWidth = LW * 0.7; ctx.strokeStyle = LINE; ctx.stroke(); }
}
export function drawSpot(ctx, t, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const cone = ctx.createLinearGradient(0, -100, 0, 920);
  cone.addColorStop(0, `rgba(255,236,190,${0.0 * a})`); cone.addColorStop(1, `rgba(255,236,190,${0.16 * a})`);
  ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(990, -120); ctx.lineTo(1050, -120); ctx.lineTo(1440, 900); ctx.lineTo(600, 900); ctx.closePath(); ctx.fill();
  const pool = ctx.createRadialGradient(1020, 900, 0, 1020, 900, 420); pool.addColorStop(0, `rgba(255,236,190,${0.35 * a})`); pool.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = pool; ctx.save(); ctx.translate(1020, 900); ctx.scale(1, 0.28); ctx.translate(-1020, -900); ell(ctx, 1020, 900, 420, 420); ctx.fill(); ctx.restore();
  ctx.restore();
}
export function drawDust(ctx, t, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const y = 900 - ((hash(i, 3) * 1000 + t * (12 + hash(i, 4) * 18)) % 1000), k = (900 - y) / 1020;
    const x = 1020 + (hash(i, 5) - 0.5) * (840 - k * 780) + Math.sin(t * 0.5 + i) * 10;
    ctx.fillStyle = `rgba(255,240,200,${a * (0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i)))})`;
    ell(ctx, x, y, 2.2, 2.2); ctx.fill();
  }
  ctx.restore();
}
export function drawChair(ctx) {
  const x = LAYOUT.chair.x, s = LAYOUT.chair.seat;
  const wood = '#b86e3c', woodS = '#8c4e28', vel = '#ec4f6e', velS = '#c23656';
  for (const d of [-1, 1]) shape(ctx, () => { ctx.beginPath(); ctx.moveTo(x + d * 100, s + 10); ctx.quadraticCurveTo(x + d * 122, s + 70, x + d * 104, s + 140); ctx.lineTo(x + d * 90, s + 140); ctx.quadraticCurveTo(x + d * 104, s + 70, x + d * 86, s + 10); ctx.closePath(); }, wood, woodS, 4);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 110, s - 10); ctx.lineTo(x - 110, s - 260); ctx.bezierCurveTo(x - 110, s - 360, x + 110, s - 360, x + 110, s - 260); ctx.lineTo(x + 110, s - 10); ctx.closePath(); }, wood, woodS, 6);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 84, s - 20); ctx.lineTo(x - 84, s - 250); ctx.bezierCurveTo(x - 84, s - 326, x + 84, s - 326, x + 84, s - 250); ctx.lineTo(x + 84, s - 20); ctx.closePath(); }, vel, velS, 8);
  ctx.strokeStyle = 'rgba(255,220,120,0.9)'; ctx.lineWidth = LW * 1.2; ctx.beginPath(); ctx.moveTo(x - 72, s - 30); ctx.lineTo(x - 72, s - 248); ctx.bezierCurveTo(x - 72, s - 310, x + 72, s - 310, x + 72, s - 248); ctx.lineTo(x + 72, s - 30); ctx.stroke();
  shape(ctx, () => ell(ctx, x, s - 344, 16, 16), '#f4c552', '#c7912e', 3);
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(x - 118, s - 12, 236, 34, 14); }, vel, velS, 5);
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(x - 122, s + 16, 244, 20, 8); }, wood, woodS, 4);
}
export function drawArmrests(ctx) {
  const x = LAYOUT.chair.x, s = LAYOUT.chair.seat;
  for (const d of [-1, 1]) {
    shape(ctx, () => { ctx.beginPath(); ctx.roundRect(x + d * 118 - 10, s - 72, 20, 76, 6); }, '#b86e3c', '#8c4e28', 3);
    shape(ctx, () => { ctx.beginPath(); ctx.roundRect(x + d * 118 - 18, s - 86, 36, 18, 9); }, '#f4c552', '#c7912e', 3);
  }
}
export function drawTable(ctx) {
  const { x, top } = LAYOUT.table;
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 16, top + 20); ctx.quadraticCurveTo(x - 30, top + 110, x - 14, top + 150); ctx.lineTo(x + 14, top + 150); ctx.quadraticCurveTo(x + 30, top + 110, x + 16, top + 20); ctx.closePath(); }, '#b86e3c', '#8c4e28', 4);
  shape(ctx, () => ell(ctx, x, top + 160, 60, 14), '#8c4e28', null);
  shape(ctx, () => ell(ctx, x, top + 10, 168, 34), '#f4c552', '#c7912e', 3);
  shape(ctx, () => ell(ctx, x, top, 164, 32), '#cf8650', '#b06a3c', 6);
}
export function drawRadio(ctx, on, t, play) {
  const { x, w, h } = LAYOUT.radio, b = LAYOUT.table.top + 6, v = play ? Math.sin(t * 30) * 1.5 : 0;
  ctx.save(); ctx.translate(x, b); ctx.scale(1 + Math.abs(v) * 0.006, 1 - Math.abs(v) * 0.006);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h * 0.55); ctx.bezierCurveTo(-w / 2, -h * 1.15, w / 2, -h * 1.15, w / 2, -h * 0.55); ctx.lineTo(w / 2, 0); ctx.closePath(); }, '#a85a2e', '#7e3e1e', 6);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-w * 0.36, -h * 0.34); ctx.lineTo(-w * 0.36, -h * 0.6); ctx.bezierCurveTo(-w * 0.36, -h * 0.96, w * 0.36, -h * 0.96, w * 0.36, -h * 0.6); ctx.lineTo(w * 0.36, -h * 0.34); ctx.closePath(); }, '#f2dcae', '#d8bd88', 4);
  ctx.strokeStyle = '#7e3e1e'; ctx.lineWidth = LW * 1.1; for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(k * w * 0.09, -h * 0.36); ctx.lineTo(k * w * 0.09, -h * (0.78 - Math.abs(k) * 0.03)); ctx.stroke(); }
  const dial = on ? `rgba(255,${170 + Math.sin(t * 25) * 30},60,1)` : '#4a3418';
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(-w * 0.3, -h * 0.26, w * 0.6, h * 0.14, 4); }, dial, null);
  if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(0, -h * 0.19, 0, 0, -h * 0.19, 60); gl.addColorStop(0, 'rgba(255,190,80,0.5)'); gl.addColorStop(1, 'rgba(255,190,80,0)'); ctx.fillStyle = gl; ctx.fillRect(-60, -h * 0.19 - 60, 120, 120); ctx.restore(); }
  ctx.fillStyle = '#c02020'; ctx.fillRect(-w * 0.2 + (on ? Math.min(1, t % 100 > 0 ? 1 : 0) * w * 0.22 : 0), -h * 0.26, 3, h * 0.14);
  for (const d of [-1, 1]) shape(ctx, () => ell(ctx, d * w * 0.36, -h * 0.13, 9, 9), '#f4c552', '#c7912e', 2);
  ctx.restore();
}
export function drawTV(ctx, t, screenFn) {
  const { x, w, h } = LAYOUT.tv, b = LAYOUT.table.top + 6, S = LAYOUT.tvScreen;
  ctx.lineWidth = LW * 0.9; ctx.strokeStyle = LINE;
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, b - h); ctx.lineTo(x + d * 70, b - h - 110); ctx.stroke(); ctx.fillStyle = '#ddd'; ell(ctx, x + d * 70, b - h - 112, 6, 6); ctx.fill(); ctx.stroke(); }
  shape(ctx, () => ell(ctx, x, b - h - 2, 18, 9), '#4a4a52', null);
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(x - w / 2, b - h, w, h, 18); }, '#9c5428', '#783c1a', 7);
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(S.x - S.w / 2 - 10, S.y - S.h / 2 - 10, S.w + 20, S.h + 20, 20); }, '#5a2e14', null);
  ctx.save(); ctx.beginPath(); ctx.roundRect(S.x - S.w / 2, S.y - S.h / 2, S.w, S.h, 18); ctx.clip(); screenFn(S); ctx.restore();
  ctx.beginPath(); ctx.roundRect(S.x - S.w / 2, S.y - S.h / 2, S.w, S.h, 18); ctx.lineWidth = LW; ctx.strokeStyle = LINE; ctx.stroke();
  for (const yy of [-50, -10]) shape(ctx, () => ell(ctx, x + 76, b - h / 2 + yy + 14, 11, 11), '#f4c552', '#c7912e', 2);
  ctx.strokeStyle = '#3a1c0a'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + 62, b - 46 + k * 8); ctx.lineTo(x + 90, b - 46 + k * 8); ctx.stroke(); }
  for (const d of [-1, 1]) shape(ctx, () => { ctx.beginPath(); ctx.roundRect(x + d * 80 - 8, b - 4, 16, 12, 3); }, '#5a2e14', null);
}
// 红布：盖住电视（draped）或飞走（fly：0..1）
export function drawCloth(ctx, t, fly) {
  const { x, w, h } = LAYOUT.tv, b = LAYOUT.table.top + 6;
  const red = '#ea3a52', redS = '#b82640';
  if (fly <= 0) {
    shape(ctx, () => {
      ctx.beginPath(); ctx.moveTo(x - w / 2 - 14, b - h * 0.42);
      ctx.bezierCurveTo(x - w / 2 - 18, b - h - 10, x - w / 2 + 10, b - h - 22, x, b - h - 22);
      ctx.bezierCurveTo(x + w / 2 - 10, b - h - 22, x + w / 2 + 18, b - h - 10, x + w / 2 + 14, b - h * 0.42);
      for (let k = 0; k < 6; k++) { const xx = x + w / 2 + 14 - (k + 1) * (w + 28) / 6; ctx.quadraticCurveTo(xx + (w + 28) / 12, b - h * 0.42 + (k % 2 ? 26 : 14), xx, b - h * 0.42); }
      ctx.closePath();
    }, red, redS, 8);
    ctx.strokeStyle = 'rgba(120,10,30,0.6)'; ctx.lineWidth = LW * 0.8;
    for (const k of [-0.3, 0.05, 0.35]) { ctx.beginPath(); ctx.moveTo(x + k * w, b - h - 16); ctx.quadraticCurveTo(x + k * w + 6, b - h * 0.7, x + k * w - 4, b - h * 0.45); ctx.stroke(); }
    ctx.strokeStyle = '#f4c552'; ctx.lineWidth = LW * 1.4; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(x - w / 2 - 12, b - h * 0.45); ctx.lineTo(x + w / 2 + 12, b - h * 0.45); ctx.stroke(); ctx.setLineDash([]);
    return;
  }
  const cx = x - 160 * fly - 220 * fly * fly, cy = b - h - 40 - 520 * fly + 120 * fly * fly, rot = fly * 4, sc = 1 - fly * 0.25;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc);
  shape(ctx, () => {
    ctx.beginPath(); ctx.moveTo(-130, -70);
    for (let k = 0; k <= 4; k++) ctx.quadraticCurveTo(-130 + k * 65 + 32, -70 + Math.sin(t * 14 + k) * 22, -130 + (k + 1) * 65, -70);
    ctx.quadraticCurveTo(160 + Math.sin(t * 12) * 20, 0, 130, 80);
    for (let k = 0; k <= 4; k++) ctx.quadraticCurveTo(130 - k * 65 - 32, 80 + Math.sin(t * 13 + k) * 24, 130 - (k + 1) * 65, 80);
    ctx.quadraticCurveTo(-160, 0, -130, -70); ctx.closePath();
  }, red, redS, 10);
  ctx.restore();
}
export function drawCurtains(ctx, t, open) {
  const red = '#e23a56', redD = '#b52444', redL = '#ff6a84';
  for (const side of [-1, 1]) {
    const inner = 960 + side * (2 + open * 700), outer = 960 + side * 1100, w = Math.abs(outer - inner), n = 9;
    for (let k = 0; k < n; k++) {
      const x0 = inner + side * (k / n) * w, x1 = inner + side * ((k + 1) / n) * w;
      const tie = open * 220 * (1 - k / n);
      const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, redD); g.addColorStop(0.45, red); g.addColorStop(0.7, redL); g.addColorStop(1, redD);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, -40); ctx.lineTo(x1, -40);
      ctx.bezierCurveTo(x1, 400, x1 + side * tie * 0.6, 640, x1 + side * tie, 1120); ctx.lineTo(x0 + side * tie, 1120);
      ctx.bezierCurveTo(x0 + side * tie * 0.6, 640, x0, 400, x0, -40); ctx.closePath(); ctx.fill();
    }
    ctx.lineWidth = LW; ctx.strokeStyle = LINE; ctx.beginPath(); ctx.moveTo(inner, -40); ctx.bezierCurveTo(inner, 400, inner + side * open * 132, 640, inner + side * open * 220, 1120); ctx.stroke();
    if (open > 0.4) { const ty = 660, tx = inner + side * (open * 110 + 60); shape(ctx, () => { ctx.beginPath(); ctx.roundRect(tx - 40, ty - 10, 80, 20, 10); }, '#f4c552', '#c7912e', 3); shape(ctx, () => ell(ctx, tx, ty + 30, 12, 26), '#f4c552', '#c7912e', 3); }
  }
}
export function drawValance(ctx) {
  ctx.fillStyle = '#c82c4a'; ctx.fillRect(-400, -300, 2720, 380);
  for (let x = -380; x < 2320; x += 160) {
    shape(ctx, () => { ctx.beginPath(); ctx.moveTo(x, 70); ctx.quadraticCurveTo(x + 80, 170, x + 160, 70); ctx.closePath(); }, '#e23a56', '#b52444', 6);
    ctx.fillStyle = '#f4c552'; for (let k = 0; k < 9; k++) { const u = k / 8, px = x + u * 160, py = 70 + Math.sin(u * Math.PI) * 50; ctx.fillRect(px - 2, py, 4, 14); }
    shape(ctx, () => ell(ctx, x, 74, 10, 10), '#f4c552', '#c7912e', 2);
  }
  ctx.fillStyle = '#f4c552'; ctx.fillRect(-400, 66, 2720, 8);
}
export function drawProscenium(ctx) {
  const g = ctx.createLinearGradient(0, 0, 90, 0); g.addColorStop(0, '#c7912e'); g.addColorStop(0.5, '#ffd77a'); g.addColorStop(1, '#c7912e');
  for (const x of [-60, 1890]) { ctx.save(); ctx.translate(x, 0); ctx.fillStyle = g; ctx.fillRect(0, -300, 90, 1500); ctx.lineWidth = LW; ctx.strokeStyle = LINE; ctx.strokeRect(0, -300, 90, 1500); ctx.restore(); }
}
export function drawAudience(ctx) {
  ctx.fillStyle = '#2a1830'; ctx.strokeStyle = '#1a0f20'; ctx.lineWidth = 3;
  for (let x = -40; x < 2000; x += 110) { ctx.beginPath(); ctx.roundRect(x, 1060 + (Math.floor(x / 110) % 2) * 8, 96, 90, 30); ctx.fill(); ctx.stroke(); }
}
