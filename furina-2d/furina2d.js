// 2D 动漫 Q 版芙宁娜：Canvas 矢量手绘，深色线稿 + 两阶赛璐璐上色 + 高光
// 坐标原点在骨盆中心（y 向下），头部半径 R=78，约 2.5 头身
export const LINE = '#2b2350';
const C = {
  skin: '#fff0e6', skinS: '#f6cfc4', hair: '#fbfcff', hairS: '#d6e3f6', tip: '#9cd2f8', tipDeep: '#6aaeee',
  navy: '#27347f', navyS: '#1a2360', navyL: '#3a4ca8', royal: '#4062dc', blue: '#4d86f4', blueS: '#3157c4', light: '#a6d8fa',
  white: '#f7f8fc', whiteS: '#d8dcec', gold: '#f4c552', goldS: '#c7912e', gem: '#4cc8ff', black: '#2a2632', ruffle: '#3b3f94', blush: '#ff9fb0', mouth: '#c2485a',
};
let LW = 3;
export function setLineWidth(w) { LW = w; }

// 填色 + 阴影新月 + 描边
function shape(ctx, path, fill, shade, s = 5, stroke = true) {
  ctx.save();
  path(); ctx.fillStyle = shade || fill; ctx.fill();
  if (shade) { ctx.save(); path(); ctx.clip(); ctx.translate(s, -s); path(); ctx.fillStyle = fill; ctx.fill(); ctx.restore(); }
  if (stroke) { path(); ctx.lineWidth = LW; ctx.strokeStyle = LINE; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.restore();
}
function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
// 发束：从根部到发梢的叶形，带渐变（白 → 蓝梢）
function lock(ctx, x0, y0, x1, y1, w, bend, grad = true, shadeIt = true) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const path = () => {
    ctx.beginPath(); ctx.moveTo(x0 - nx * w, y0 - ny * w);
    ctx.quadraticCurveTo(mx - nx * w + nx * bend, my - ny * w + ny * bend, x1, y1);
    ctx.quadraticCurveTo(mx + nx * w * 0.9 + nx * bend, my + ny * w * 0.9 + ny * bend, x0 + nx * w, y0 + ny * w);
    ctx.closePath();
  };
  let fill = C.hair;
  if (grad) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, C.hair); g.addColorStop(0.55, C.hair); g.addColorStop(0.85, C.tip); g.addColorStop(1, C.tipDeep); fill = g; }
  shape(ctx, path, fill, shadeIt ? C.hairS : null, 4);
}
function limb(ctx, pts, w, color, shade) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const p = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
  p(); ctx.lineWidth = w + LW * 2; ctx.strokeStyle = LINE; ctx.stroke();
  p(); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
  if (shade) { ctx.save(); ctx.translate(-w * 0.18, w * 0.1); p(); ctx.lineWidth = w * 0.35; ctx.strokeStyle = shade; ctx.globalAlpha = 0.8; ctx.stroke(); ctx.restore(); }
  ctx.restore();
}
const lerp = (a, b, u) => a + (b - a) * u;
const lp = (p, q, u) => [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
const rotAbout = (p, c, a) => { const s = Math.sin(a), co = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * co - y * s, c[1] + x * s + y * co]; };

// ---------- 部件 ----------
function drawLeg(ctx, hip, knee, ankle, garter) {
  limb(ctx, [hip, knee], 30, C.skin, C.skinS);
  limb(ctx, [knee, ankle], 24, C.skin, C.skinS);
  const a = Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]);
  if (garter) { const g = lp(hip, knee, 0.5); ctx.save(); ctx.translate(g[0], g[1]); ctx.rotate(a); ctx.fillStyle = C.black; ctx.fillRect(-5, -16, 9, 32); ctx.fillStyle = C.gem; ell(ctx, 3, 20, 4, 6); ctx.fill(); ctx.restore(); }
  ctx.save(); ctx.translate(ankle[0], ankle[1]); ctx.rotate(a - Math.PI / 2);
  // 白色荷叶边袜口
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-16, -22); for (let i = 0; i <= 6; i++) ctx.quadraticCurveTo(-16 + i * 5.3 + 2.6, -30, -16 + (i + 1) * 5.3, -22); ctx.lineTo(16, -6); ctx.lineTo(-16, -6); ctx.closePath(); }, C.white, C.whiteS, 3);
  // 深蓝高跟鞋 + 蓝色蝴蝶结
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-18, 12, -6, 18); ctx.quadraticCurveTo(14, 22, 18, 10); ctx.quadraticCurveTo(16, -6, 12, -8); ctx.closePath(); }, C.navy, C.navyS, 3);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-2, -2); ctx.quadraticCurveTo(-14, -10, -12, 4); ctx.closePath(); ctx.moveTo(2, -2); ctx.quadraticCurveTo(14, -10, 12, 4); ctx.closePath(); }, C.blue, null);
  ctx.fillStyle = C.gem; ell(ctx, 0, 0, 3.5, 3.5); ctx.fill();
  ctx.restore();
}
function drawArm(ctx, sh, a, e, side, glove) {
  const u = 40, f = 36;
  const el = [sh[0] + Math.sin(a) * u, sh[1] + Math.cos(a) * u];
  const hd = [el[0] + Math.sin(a + e) * f, el[1] + Math.cos(a + e) * f];
  limb(ctx, [sh, el], 24, C.navy, C.navyS);
  limb(ctx, [el, hd], 22, C.navy, C.navyS);
  const ang = Math.atan2(hd[1] - el[1], hd[0] - el[0]);
  ctx.save(); ctx.translate(lerp(el[0], hd[0], 0.72), lerp(el[1], hd[1], 0.72)); ctx.rotate(ang);
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(-6, -14, 12, 28, 3); }, C.gold, C.goldS, 2);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(8, -15); for (let i = 0; i < 5; i++) ctx.quadraticCurveTo(15, -12 + i * 6.5, 8, -9 + i * 6.5); ctx.lineTo(8, 15); ctx.closePath(); }, C.white, C.whiteS, 2);
  ctx.restore();
  shape(ctx, () => ell(ctx, hd[0], hd[1], 12, 12), glove ? C.black : C.white, glove ? '#15131a' : C.whiteS, 3);
  return hd;
}
function drawHat(ctx, wob) {
  ctx.save(); ctx.translate(22, -70); ctx.rotate(-0.28 + wob);
  // 羽毛（后）
  { const fg = ctx.createLinearGradient(46, -10, 96, -64); fg.addColorStop(0, '#ffffff'); fg.addColorStop(1, '#cfe6fb');
    shape(ctx, () => { ctx.beginPath(); ctx.moveTo(46, -10); ctx.quadraticCurveTo(80, -20, 98, -58);
      for (let k = 0; k < 4; k++) ctx.quadraticCurveTo(88 - k * 10, -52 + k * 9, 84 - k * 10, -40 + k * 9);
      ctx.quadraticCurveTo(60, -20, 46, -10); ctx.closePath(); }, fg, C.hairS, 3); }
  // 帽檐
  shape(ctx, () => ell(ctx, 0, 0, 66, 15), C.navyS, null);
  // 帽身
  const body = () => { ctx.beginPath(); ctx.moveTo(-36, 2); ctx.lineTo(-40, -70); ctx.quadraticCurveTo(0, -80, 40, -70); ctx.lineTo(36, 2); ctx.quadraticCurveTo(0, 10, -36, 2); ctx.closePath(); };
  const g = ctx.createLinearGradient(-40, 0, 40, 0); g.addColorStop(0, C.navyS); g.addColorStop(0.45, C.navy); g.addColorStop(0.8, C.navyL); g.addColorStop(1, C.navy);
  shape(ctx, body, g, null);
  ctx.save(); body(); ctx.clip();
  ctx.fillStyle = C.white; ctx.fillRect(-45, -16, 90, 6); ctx.fillStyle = C.royal; ctx.fillRect(-45, -10, 90, 9);
  ctx.restore();
  // 金冠尖刺 + 宝石
  for (let k = 0; k < 5; k++) {
    const x = -32 + k * 16, h = k === 2 ? 34 : 24 + (k % 2) * 4;
    shape(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 5, -70); ctx.lineTo(x, -70 - h); ctx.lineTo(x + 5, -70); ctx.closePath(); }, C.gold, C.goldS, 2);
    shape(ctx, () => ell(ctx, x, -72 - h, 5, 5), C.gold, C.goldS, 1.5);
    ctx.fillStyle = C.gem; ctx.beginPath(); ctx.moveTo(x, -50); ctx.quadraticCurveTo(x + 6, -38, x, -34); ctx.quadraticCurveTo(x - 6, -38, x, -50); ctx.fill();
    ctx.lineWidth = LW * 0.6; ctx.strokeStyle = LINE; ctx.stroke();
  }
  // 侧边蝴蝶结
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(38, -16); ctx.quadraticCurveTo(70, -42, 66, -6); ctx.closePath(); ctx.moveTo(38, -12); ctx.quadraticCurveTo(72, 4, 56, 18); ctx.closePath(); }, C.blue, C.blueS, 3);
  shape(ctx, () => ell(ctx, 40, -12, 7, 7), C.gem, null);
  ctx.restore();
}
function drawEyes(ctx, P) {
  for (const s of [-1, 1]) {
    const x = s * 30 + P.turn * 12, y = 12;
    ctx.save(); ctx.translate(x, y);
    if (P.eyes === 'blink' || P.eyes === 'happy') {
      ctx.lineWidth = LW * 1.5; ctx.strokeStyle = LINE; ctx.lineCap = 'round'; ctx.beginPath();
      if (P.eyes === 'blink') { ctx.moveTo(-15, 4); ctx.quadraticCurveTo(0, 10, 15, 4); } else { ctx.moveTo(-14, 6); ctx.quadraticCurveTo(0, -10, 14, 6); }
      ctx.stroke(); ctx.restore(); continue;
    }
    if (P.eyes === 'shock') {
      ctx.fillStyle = '#fff'; ell(ctx, 0, 0, 16, 19); ctx.fill(); ctx.lineWidth = LW * 1.2; ctx.strokeStyle = LINE; ctx.stroke();
      ctx.fillStyle = LINE; ell(ctx, 0, 1, 3.5, 3.5); ctx.fill(); ctx.restore(); continue;
    }
    ctx.fillStyle = '#fff'; ell(ctx, 0, 2, 17, 22); ctx.fill();
    const g = ctx.createLinearGradient(0, -20, 0, 22); g.addColorStop(0, '#22358e'); g.addColorStop(0.5, C.blue); g.addColorStop(1, '#b6e6ff');
    ctx.fillStyle = g; ell(ctx, 0, 3, 14.5, 20); ctx.fill();
    ctx.fillStyle = '#1b2468'; ell(ctx, 0, 1, 7, 10); ctx.fill();
    ctx.lineWidth = LW * 0.6; ctx.strokeStyle = '#8fd8ff'; ell(ctx, 0, 6, 9, 11); ctx.stroke();
    ctx.fillStyle = '#fff'; ell(ctx, -s * 5 - 2, -7, 6, 7.5, -0.3); ctx.fill(); ell(ctx, s * 5, 11, 2.8, 2.8); ctx.fill();
    // 上睫毛
    ctx.fillStyle = LINE; ctx.beginPath(); ctx.moveTo(-19, -6); ctx.quadraticCurveTo(0, -30, 19, -8); ctx.quadraticCurveTo(22, -6, 21 * s > 0 ? 23 : 19, -2); ctx.quadraticCurveTo(0, -24, -17, -2); ctx.closePath(); ctx.fill();
    ctx.lineWidth = LW * 0.8; ctx.strokeStyle = LINE; ctx.beginPath(); ctx.moveTo(-10, 23); ctx.quadraticCurveTo(0, 26, 10, 23); ctx.stroke();
    ctx.restore();
  }
}
function drawMouth(ctx, P) {
  const x = P.turn * 10, y = 42;
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = LW; ctx.strokeStyle = LINE; ctx.lineCap = 'round';
  if (P.mouth === 'open' || P.mouth === 'o') {
    const h = P.mouth === 'o' ? 8 : 6, w = P.mouth === 'o' ? 6 : 8;
    ctx.fillStyle = C.mouth; ell(ctx, 0, 1, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8fa0'; ell(ctx, 0, h * 0.5, w * 0.6, h * 0.35); ctx.fill();
  } else { ctx.beginPath(); ctx.moveTo(-7, -1); ctx.quadraticCurveTo(0, 6, 7, -1); ctx.stroke(); }
  ctx.restore();
}
function drawHead(ctx, P) {
  ctx.save(); ctx.rotate(P.headTilt);
  // 后发：蓬松短发轮廓
  shape(ctx, () => {
    ctx.beginPath(); ctx.moveTo(-86, 0);
    ctx.bezierCurveTo(-96, -70, -60, -100, 0, -98); ctx.bezierCurveTo(60, -100, 96, -70, 86, 0);
    ctx.bezierCurveTo(96, 40, 80, 62, 70, 82); ctx.quadraticCurveTo(52, 70, 40, 86); ctx.lineTo(-40, 86); ctx.quadraticCurveTo(-52, 70, -70, 82); ctx.bezierCurveTo(-80, 62, -96, 40, -86, 0); ctx.closePath();
  }, C.hair, C.hairS, 6);
  // 脸
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-70, -10); ctx.bezierCurveTo(-72, 40, -40, 72, 0, 74); ctx.bezierCurveTo(40, 72, 72, 40, 70, -10); ctx.quadraticCurveTo(0, -40, -70, -10); ctx.closePath(); }, C.skin, C.skinS, 4);
  ctx.fillStyle = 'rgba(255,159,176,0.55)'; for (const s of [-1, 1]) { ell(ctx, s * 47 + P.turn * 8, 36, 12, 7); ctx.fill(); }
  ctx.strokeStyle = 'rgba(230,100,120,0.7)'; ctx.lineWidth = LW * 0.5; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(s * 47 + P.turn * 8 - 6 + k * 5, 39); ctx.lineTo(s * 47 + P.turn * 8 - 3 + k * 5, 33); ctx.stroke(); }
  drawEyes(ctx, P); drawMouth(ctx, P);
  // 刘海与鬓发
  const t = P.turn * 6;
  lock(ctx, -72, -30, -78, 70, 14, -8); lock(ctx, 72, -30, 80, 72, 14, 8);
  lock(ctx, -64, -40, -58, 52, 12, -10); lock(ctx, 64, -40, 60, 54, 12, 10);
  const bangs = [[-62, -60, -60, -6, 20], [-40, -74, -40, -22, 21], [-16, -78, -10, -14, 20], [10, -78, 18, -24, 20], [34, -72, 42, -16, 21], [58, -58, 62, -4, 19]];
  for (const [x0, y0, x1, y1, w] of bangs) lock(ctx, x0 + t, y0, x1 + t, y1, w, 6);
  lock(ctx, -22 + t, -70, 4 + t, -2, 11, -8); // 垂在眼间的一缕
  // 头顶高光
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = LW * 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -10, 74, -2.4, -1.9); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -10, 74, -1.6, -1.3); ctx.stroke();
  // 呆毛
  ctx.lineWidth = LW * 3.2; ctx.strokeStyle = LINE; ctx.beginPath(); ctx.moveTo(-14, -96); ctx.bezierCurveTo(-60, -150, -100, -96, -54, -86); ctx.stroke();
  ctx.lineWidth = LW * 1.6; ctx.strokeStyle = C.hair; ctx.stroke();
  drawHat(ctx, P.hatWob);
  ctx.restore();
}
function drawTorso(ctx) {
  // 外套
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(-42, -80); ctx.quadraticCurveTo(-44, -96, -26, -98); ctx.lineTo(26, -98); ctx.quadraticCurveTo(44, -96, 42, -80); ctx.lineTo(34, -6); ctx.closePath(); }, C.navy, C.navyS, 6);
  // 白色马甲与金边
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-14, -90); ctx.lineTo(14, -90); ctx.lineTo(18, -8); ctx.lineTo(-18, -8); ctx.closePath(); }, C.white, C.whiteS, 3);
  ctx.strokeStyle = C.gold; ctx.lineWidth = LW * 1.2; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 16, -90); ctx.lineTo(s * 21, -8); ctx.stroke(); }
  for (let k = 0; k < 3; k++) { ctx.fillStyle = C.gold; ell(ctx, -27, -70 + k * 18, 3, 3); ctx.fill(); }
  // 胸针
  shape(ctx, () => ell(ctx, 28, -66, 6, 6), C.gold, C.goldS, 1.5);
  // 高领与领巾
  shape(ctx, () => { ctx.beginPath(); ctx.roundRect(-20, -112, 40, 18, 6); }, C.navyS, null);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-16, -96); for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(-20 + i * 2, -84 + i * 9, -12 + i * 2, -80 + i * 9); ctx.lineTo(12, -54); for (let i = 3; i >= 0; i--) ctx.quadraticCurveTo(20 - i * 2, -84 + i * 9, 16 - i * 2, -88 + i * 9); ctx.closePath(); }, C.ruffle, '#2a2d72', 3);
  ctx.fillStyle = C.gem; ctx.beginPath(); ctx.moveTo(0, -78); ctx.quadraticCurveTo(10, -64, 0, -56); ctx.quadraticCurveTo(-10, -64, 0, -78); ctx.fill(); ctx.lineWidth = LW * 0.8; ctx.strokeStyle = LINE; ctx.stroke();
  ctx.fillStyle = '#fff'; ell(ctx, -2, -68, 2, 3); ctx.fill();
}
function drawBow(ctx) {
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(0, -12); ctx.bezierCurveTo(-30, -38, -56, -14, -40, 4); ctx.quadraticCurveTo(-22, 10, 0, -6); ctx.closePath(); }, C.blue, C.blueS, 4);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(0, -12); ctx.bezierCurveTo(30, -38, 56, -14, 40, 4); ctx.quadraticCurveTo(22, 10, 0, -6); ctx.closePath(); }, C.blue, C.blueS, 4);
  shape(ctx, () => ell(ctx, 0, -8, 10, 10), C.gem, '#2a9ad8', 3);
  ctx.fillStyle = '#fff'; ell(ctx, -3, -11, 3, 3); ctx.fill();
  limb(ctx, [[6, 0], [10, 22]], 3, C.gold);
}

// ---------- 整体 ----------
// P: x, y, scale, lean, headTilt, turn, armR{a,e}, armL{a,e}, cross, stand, lift, bob, eyes, mouth, hatWob, pony, squash
export function drawFurina(ctx, P) {
  ctx.save();
  ctx.translate(P.x, P.y); ctx.scale(P.scale, P.scale * (P.squash || 1));
  // 腿部关键点
  const sitL = { hip: [18, 8], knee: [27, 34], ankle: [31, 110] }, stdL = { hip: [18, 8], knee: [19, 60], ankle: [19, 112] };
  const sitR = { hip: [-18, 8], knee: [-27, 34], ankle: [-31, 110] }, crsR = { hip: [-18, 8], knee: [12, 24], ankle: [86, 64] };
  const liftR = { hip: [-18, 8], knee: [22, 8], ankle: [104, -4] }, stdR = { hip: [-18, 8], knee: [-19, 60], ankle: [-19, 112] };
  const mix = (a, b, u) => ({ hip: lp(a.hip, b.hip, u), knee: lp(a.knee, b.knee, u), ankle: lp(a.ankle, b.ankle, u) });
  const L = mix(sitL, stdL, P.stand);
  let Rr = mix(mix(sitR, crsR, P.cross), liftR, P.lift); Rr = mix(Rr, stdR, P.stand);
  Rr.ankle = rotAbout(Rr.ankle, Rr.knee, P.bob);

  // 侧马尾与燕尾（最后层）
  ctx.save(); ctx.rotate(P.lean);
  const ph = P.pony;
  lock(ctx, 52, -190, 92 + ph * 6, -6, 22, 26 + ph * 8);
  lock(ctx, 60, -180, 104 + ph * 8, 10, 13, 18 + ph * 6);
  for (const s of [-1, 1]) {
    const spread = lerp(1.25, 0.55, P.stand);
    shape(ctx, () => { ctx.beginPath(); ctx.moveTo(s * 26, -16); ctx.quadraticCurveTo(s * 90 * spread, 10, s * 78 * spread, 70 - P.stand * 10); ctx.quadraticCurveTo(s * 50, 40, s * 20, 10); ctx.closePath(); }, C.navy, C.navyS, 4);
    shape(ctx, () => { ctx.beginPath(); ctx.moveTo(s * 30, 0); ctx.quadraticCurveTo(s * 76 * spread, 24, s * 64 * spread, 76 - P.stand * 10); ctx.quadraticCurveTo(s * 44, 46, s * 22, 16); ctx.closePath(); }, C.light, '#7fbdf0', 3);
  }
  ctx.restore();

  // 腿：下方的腿先画，翘起的腿后画
  drawLeg(ctx, L.hip, L.knee, L.ankle, false);
  // 短裤
  ctx.save(); ctx.rotate(P.lean * 0.4);
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(-36, -8); ctx.lineTo(36, -8); ctx.lineTo(40, 22); ctx.quadraticCurveTo(20, 28, 2, 18); ctx.quadraticCurveTo(-20, 28, -40, 22); ctx.closePath(); }, C.white, C.whiteS, 4);
  ctx.restore();
  drawLeg(ctx, Rr.hip, Rr.knee, Rr.ankle, true);

  // 上身
  ctx.save(); ctx.rotate(P.lean);
  const shR = [-40, -86], shL = [40, -86];
  ctx.save(); drawArm(ctx, shR, P.armR.a, P.armR.e, -1, true); ctx.restore();
  drawTorso(ctx);
  ctx.save(); ctx.translate(0, -10); drawBow(ctx); ctx.restore();
  ctx.save(); ctx.translate(0, -104 - 70); drawHead(ctx, P); ctx.restore();
  P._handL = drawArm(ctx, shL, P.armL.a, P.armL.e, 1, false);
  ctx.restore();
  ctx.restore();
}
