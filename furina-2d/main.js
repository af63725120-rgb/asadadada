import { drawFurina, setLineWidth, LINE } from './furina2d.js';
import * as SC from './scene2d.js';
import { DURATION, SHOTS, SUBS, KEYS, POSES, EVENTS } from './story.js';

// 纯 2D Canvas 渲染：整个画面（场景、人物、特效、字幕）都画在同一张 1920×1080 画布上
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const W = 1920, H = 1080;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const range = (t, [a, b]) => clamp((t - a) / (b - a));
const hash = (x, y = 0) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const FONT = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "WenQuanYi Zen Hei", sans-serif';
const EMOJI = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji"';

const cityImg = new Image(); const cityReady = new Promise(r => { cityImg.onload = r; cityImg.onerror = r; }); cityImg.src = './assets/tv-city.jpg';
const noise = document.createElement('canvas'); noise.width = 96; noise.height = 72; const nctx = noise.getContext('2d');

// ---------- 姿势 ----------
function mixPose(a, b, u) {
  const o = {};
  for (const k of Object.keys(a)) {
    if (typeof a[k] === 'object') o[k] = { a: lerp(a[k].a, b[k].a, u), e: lerp(a[k].e, b[k].e, u) };
    else o[k] = lerp(a[k], b[k] ?? a[k], u);
  }
  return o;
}
function poseAt(t) {
  let i = 0; while (i < KEYS.length - 1 && KEYS[i + 1][0] <= t) i++;
  const [ta, pa] = KEYS[i], [tb, pb] = KEYS[Math.min(i + 1, KEYS.length - 1)];
  return mixPose(POSES[pa], POSES[pb], tb > ta ? smooth((t - ta) / (tb - ta)) : 0);
}
function furinaState(t) {
  const P = poseAt(t);
  const frozen = t >= EVENTS.shock[0] && t < EVENTS.shock[1];
  const sitting = t < EVENTS.hop[0];
  P.bob = sitting && !frozen ? Math.sin(t * 2.4) * 0.22 : (frozen ? Math.sin(t * 40) * 0.02 : 0);
  P.pony = Math.sin(t * 1.3);
  P.hatWob = Math.sin(t * 1.1) * 0.02 + (t > EVENTS.snap ? Math.sin((t - EVENTS.snap) * 9) * 0.12 * Math.exp(-(t - EVENTS.snap) * 2.5) : 0);
  P.squash = 1 + Math.sin(t * 1.8) * 0.008;
  P.y += Math.sin(t * 1.8) * 1.2;
  if (frozen) P.x += Math.sin(t * 70) * 1.2;
  // 跳下椅子
  const hu = range(t, EVENTS.hop);
  if (hu > 0 && hu < 1) P.y -= Math.sin(hu * Math.PI) * 110;
  const land = t - EVENTS.hop[1]; if (land > 0 && land < 0.3) P.squash = 1 - Math.sin(land / 0.3 * Math.PI) * 0.1;
  // 表情
  const talking = SUBS.some(x => x[2] === 'host' && t >= x[0] + 0.1 && t < x[1] - 0.3);
  const happy = (t > 22.6 && t < 24.4) || t > EVENTS.snap;
  P.eyes = frozen ? 'shock' : happy ? 'happy' : ((t % 3.4) < 0.13 ? 'blink' : 'normal');
  P.mouth = frozen ? 'o' : talking && Math.sin(t * 18) > 0 ? 'open' : (t > 55.2 ? 'open' : 'smile');
  return P;
}
function headWorld(P) { return [P.x + Math.sin(P.lean) * 174 * P.scale, P.y - Math.cos(P.lean) * 174 * P.scale]; }
function handWorld(P, arm, side) {
  const s = P.scale, sh = [side * 40, -86];
  const ex = sh[0] + Math.sin(arm.a) * 40, ey = sh[1] + Math.cos(arm.a) * 40;
  const hx = ex + Math.sin(arm.a + arm.e) * 36, hy = ey + Math.cos(arm.a + arm.e) * 36;
  const c = Math.cos(P.lean), si = Math.sin(P.lean);
  return [P.x + (hx * c - hy * si) * s, P.y + (hx * si + hy * c) * s];
}

// ---------- 特效 ----------
function star(x, y, r, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a; ctx.fillStyle = '#fff7c8'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12;
  ctx.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.22 : r, an = i / 8 * Math.PI * 2; ctx.lineTo(Math.sin(an) * rr, -Math.cos(an) * rr); } ctx.closePath(); ctx.fill(); ctx.restore();
}
function outlinedText(txt, x, y, size, fill, line = LINE, lw = 8, font = FONT, weight = 900) {
  ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.strokeText(txt, x, y); ctx.fillStyle = fill; ctx.fillText(txt, x, y);
}
function drawEffects(t, P) {
  const [hx, hy] = headWorld(P);
  const sn = EVENTS.sparkleName;
  if (t >= sn[0] && t < sn[1]) for (let i = 0; i < 12; i++) {
    const k = t - sn[0] - i * 0.12; if (k < 0) continue;
    const a = i / 12 * Math.PI * 2 + t * 0.5, r = 120 + (i % 3) * 22;
    star(hx + Math.cos(a) * r, hy - 10 + Math.sin(a) * r * 0.75, 14 * Math.abs(Math.sin(k * 5 + i)) * clamp((sn[1] - t) * 2), 1);
  }
  const [s0, s1] = EVENTS.shock, sk = t - s0;
  if (sk > 0 && sk < 1.6) { const pop = 1 - Math.exp(-sk * 12) * Math.cos(sk * 22); ctx.save(); ctx.translate(hx + 110, hy - 140); ctx.scale(pop, pop); ctx.rotate(0.15); outlinedText('!', 0, 0, 120, '#ffd23f', LINE, 14); ctx.restore(); }
  if (sk > 0 && sk < 1.0) { // 震惊放射线
    ctx.save(); ctx.strokeStyle = LINE; ctx.lineWidth = 5; ctx.globalAlpha = 1 - sk;
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * 150, hy + Math.sin(a) * 140); ctx.lineTo(hx + Math.cos(a) * 190, hy + Math.sin(a) * 175); ctx.stroke(); }
    ctx.restore();
  }
  if (t > s0 + 0.3 && t < s1) { // 汗滴
    const k = ((t - s0 - 0.3) % 2.2) / 2.2, x = hx - 95, y = hy - 60 + k * 30;
    ctx.save(); ctx.globalAlpha = 1 - k * 0.5; ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.bezierCurveTo(x + 22, y, x + 18, y + 22, x, y + 22); ctx.bezierCurveTo(x - 18, y + 22, x - 22, y, x, y - 26);
    ctx.fillStyle = '#9fdcff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = LINE; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - 6, y + 6, 4, 7, 0.3, 0, 7); ctx.fill(); ctx.restore();
  }
  // 收音机：声波与音符
  const R = SC.LAYOUT.radio, rx = R.x, ry = SC.LAYOUT.table.top - R.h * 0.6;
  const on = t >= EVENTS.radioOn[0] && t < EVENTS.radioOn[1], play = t >= EVENTS.notes[0] && t < EVENTS.notes[1];
  if (on) {
    ctx.save(); ctx.strokeStyle = '#ffe3a0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const k = (t * 1.3 + i / 3) % 1; ctx.globalAlpha = (1 - k) * 0.9; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(rx, ry, 70 + k * 70, d < 0 ? Math.PI * 0.8 : -Math.PI * 0.2, d < 0 ? Math.PI * 1.2 : Math.PI * 0.2); ctx.stroke(); } }
    ctx.restore();
  }
  if (play) for (let i = 0; i < 10; i++) {
    const life = ((t - EVENTS.notes[0]) * 0.5 + i / 10) % 1; if (t - EVENTS.notes[0] < i * 0.2) continue;
    const x = rx + (hash(i) - 0.4) * 160 * life + Math.sin(life * 7 + i) * 18, y = ry - 40 - life * 230;
    ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * life); ctx.translate(x, y); ctx.rotate(Math.sin(life * 5 + i) * 0.3);
    outlinedText(i % 2 ? '♪' : '♫', 0, 0, 44 + (i % 3) * 8, ['#ffd23f', '#9fdcff', '#ff9fb0'][i % 3], LINE, 6, 'serif', 700); ctx.restore();
  }
  // 响指：指尖星光 + 水泡泡
  const sp = t - EVENTS.snap;
  if (sp > 0 && sp < 0.8) { const [fx, fy] = handWorld(P, P.armL, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; star(fx + Math.cos(a) * sp * 90, fy + Math.sin(a) * sp * 90, 16 * (1 - sp / 0.8)); } star(fx, fy, 26 * (1 - sp / 0.8)); }
  const T = SC.LAYOUT.tv;
  for (let i = 0; i < 18; i++) {
    const k = sp - hash(i, 7) * 0.4; if (k <= 0 || k > 1.8) continue;
    const x = T.x + (hash(i, 8) - 0.5) * 260 * k, y = SC.LAYOUT.table.top - T.h - 20 - (80 + hash(i, 9) * 260) * k, r = (8 + hash(i, 10) * 14) * (k > 1.4 ? (1.8 - k) / 0.4 : 1);
    ctx.save(); ctx.fillStyle = 'rgba(160,220,255,0.35)'; ctx.strokeStyle = 'rgba(220,245,255,0.95)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.35, r * 0.22, r * 0.14, -0.6, 0, 7); ctx.fill(); ctx.restore();
  }
}

// ---------- 电视屏幕 ----------
function tvScreen(t) {
  return S => {
    const x0 = S.x - S.w / 2, y0 = S.y - S.h / 2;
    if (t < EVENTS.tvStatic[0]) {
      const g = ctx.createLinearGradient(x0, y0, x0 + S.w, y0 + S.h); g.addColorStop(0, '#3a5a5a'); g.addColorStop(1, '#1a2a2c');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, S.w, S.h);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(x0 + S.w * 0.3, y0 + S.h * 0.28, S.w * 0.2, S.h * 0.1, -0.4, 0, 7); ctx.fill();
    } else if (t < EVENTS.tvCity) {
      const img = nctx.createImageData(96, 72), f = Math.floor(t * 24);
      for (let i = 0; i < img.data.length; i += 4) { const v = hash(i, f) * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
      nctx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(noise, x0, y0, S.w, S.h); ctx.imageSmoothingEnabled = true;
    } else {
      const k = clamp((t - EVENTS.tvCity) / 0.6), roll = (1 - k) * 30 * Math.sin(t * 40);
      ctx.fillStyle = '#000'; ctx.fillRect(x0, y0, S.w, S.h);
      ctx.globalAlpha = 0.4 + 0.6 * k; ctx.drawImage(cityImg, x0, y0 + roll, S.w, S.h); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(215,235,250,0.55)'; ctx.lineWidth = 0.6;
      for (let i = 0; i < 80; i++) { const x = x0 + (hash(i, 1) * S.w + t * 6) % S.w, y = y0 + (hash(i, 2) * S.h + t * 70) % S.h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 0.6, y + 4); ctx.stroke(); }
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = y0; y < y0 + S.h; y += 1.6) ctx.fillRect(x0, y, S.w, 0.5);
    }
    const vg = ctx.createRadialGradient(S.x, S.y, S.h * 0.25, S.x, S.y, S.w * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(x0, y0, S.w, S.h);
  };
}

// ---------- 屏幕层：标题、ON AIR、字幕 ----------
function drawOverlay(t) {
  const vg = ctx.createRadialGradient(960, 560, 420, 960, 560, 1150); vg.addColorStop(0, 'rgba(20,0,30,0)'); vg.addColorStop(1, 'rgba(20,0,30,0.45)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  const ti = smooth((t - 0.9) / 1.0) * (1 - smooth((t - 5.3) / 0.7));
  if (ti > 0) {
    ctx.save(); ctx.globalAlpha = ti; ctx.translate(0, (1 - smooth((t - 0.9) / 1.2)) * 24);
    outlinedText('✦ ━━━━  ✦  ━━━━ ✦', 960, 330, 34, '#ffe08a', '#7a1030', 6);
    const chars = '拾枝后室';
    for (let i = 0; i < 4; i++) { const u = t - 1.4 - i * 0.18, b = u > 0 ? 1 - Math.exp(-u * 8) * Math.cos(u * 14) : 0; ctx.save(); ctx.translate(690 + i * 180, 460 + (1 - b) * 40); ctx.scale(b, b); outlinedText(chars[i], 0, 0, 150, '#fff3c4', '#7a1030', 18); ctx.restore(); }
    outlinedText('THE BACKROOMS ARCHIVE', 960, 580, 36, '#ffe08a', '#7a1030', 7, FONT, 700);
    outlinedText('本期 · Level C-1305.2「江介市」', 960, 650, 36, '#ffffff', '#7a1030', 7, FONT, 700);
    ctx.restore();
  }
  const ui = smooth((t - 12.5) / 0.8) * (1 - smooth((t - 55.2) / 0.6));
  if (ui > 0) {
    ctx.save(); ctx.globalAlpha = ui;
    ctx.fillStyle = 'rgba(40,20,60,0.6)'; ctx.beginPath(); ctx.roundRect(60, 52, 250, 60, 30); ctx.fill();
    ctx.font = `800 30px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffe08a'; ctx.fillText('🌿 拾枝后室', 84, 83);
    ctx.fillStyle = 'rgba(40,20,60,0.6)'; ctx.beginPath(); ctx.roundRect(1650, 52, 210, 60, 30); ctx.fill();
    ctx.fillStyle = Math.floor(t * 1.6) % 2 ? 'rgba(255,70,70,0.35)' : '#ff4646'; ctx.beginPath(); ctx.arc(1684, 82, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('ON AIR', 1708, 83);
    ctx.restore();
  }
  const s = SUBS.find(x => t >= x[0] && t < x[1]);
  if (s) {
    const a = Math.min(clamp((t - s[0]) / 0.25), clamp((s[1] - t) / 0.25));
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = `700 44px ${FONT}`; const tw = ctx.measureText(s[3]).width;
    const tag = s[2] === 'host' ? '芙宁娜' : '📻 收音机'; ctx.font = `800 32px ${FONT}, ${EMOJI}`; const gw = ctx.measureText(tag).width + 36;
    const total = gw + 20 + tw, x0 = 960 - total / 2, y = 990;
    ctx.fillStyle = 'rgba(30,14,46,0.55)'; ctx.beginPath(); ctx.roundRect(x0 - 26, y - 42, total + 52, 84, 42); ctx.fill();
    ctx.fillStyle = s[2] === 'host' ? '#4d6ff0' : '#d8962a'; ctx.beginPath(); ctx.roundRect(x0, y - 26, gw, 52, 26); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(tag, x0 + 18, y + 1);
    ctx.font = `700 44px ${FONT}`; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,8,30,0.9)'; ctx.strokeText(s[3], x0 + gw + 20, y + 2);
    ctx.fillStyle = s[2] === 'host' ? '#ffffff' : '#ffd77a'; ctx.fillText(s[3], x0 + gw + 20, y + 2);
    ctx.restore();
  }
  const b = Math.max(1 - clamp(t / 1.0), range(t, EVENTS.fadeOut));
  if (b > 0) { ctx.fillStyle = `rgba(0,0,0,${b})`; ctx.fillRect(0, 0, W, H); }
}

// ---------- 主渲染 ----------
function renderAt(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = SHOTS.find(s => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
  const cam = shot.cam((t - shot.t0) / (shot.t1 - shot.t0));
  const lw = 3.2 / Math.pow(cam.z, 0.55);
  setLineWidth(lw); SC.setSceneLine(lw);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.cx, -cam.cy);
  const open = smooth(range(t, EVENTS.curtainOpen)), spot = smooth(range(t, EVENTS.spot));
  SC.drawBackground(ctx, t);
  SC.drawFloor(ctx);
  SC.drawSpot(ctx, t, spot * 0.6);
  SC.drawChair(ctx);
  SC.drawArmrests(ctx);
  SC.drawTable(ctx);
  const on = t >= EVENTS.radioOn[0] && t < EVENTS.radioOn[1];
  SC.drawRadio(ctx, on, t, t >= EVENTS.notes[0] && t < EVENTS.notes[1]);
  SC.drawTV(ctx, t, tvScreen(t));
  const fly = range(t, EVENTS.cloth);
  if (t < EVENTS.cloth[0]) SC.drawCloth(ctx, t, 0);
  const P = furinaState(t);
  drawFurina(ctx, P);
  drawEffects(t, P);
  if (fly > 0 && fly < 1) SC.drawCloth(ctx, t, fly);
  SC.drawSpot(ctx, t, spot * 0.5);
  SC.drawDust(ctx, t, 0.3 + 0.7 * spot);
  SC.drawCurtains(ctx, t, open);
  SC.drawValance(ctx);
  SC.drawProscenium(ctx);
  SC.drawAudience(ctx);
  ctx.restore();
  drawOverlay(t);
}
window.renderAt = renderAt;
window.frameJPEG = (t, q = 0.92) => { renderAt(t); return canvas.toDataURL('image/jpeg', q); };

function fit() { const s = Math.min(innerWidth / W, innerHeight / H); canvas.style.width = W * s + 'px'; canvas.style.height = H * s + 'px'; }
await cityReady; await document.fonts.ready;
const q = new URLSearchParams(location.search);
if (q.has('export')) renderAt(0);
else if (q.has('t')) { fit(); renderAt(Number(q.get('t')) || 0); }
else { fit(); addEventListener('resize', fit); const st = performance.now(); const loop = now => { renderAt(((now - st) / 1000) % DURATION); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
window.__ready = true;
