// 2D 画布直出：每帧调用 window.frameJPEG(t) 取画布 JPEG（不截屏、不走 WebGL），送入 FFmpeg
// 静帧：node render2d.js stills <目录> 3 22 40
// 成片：node render2d.js video <输出.mp4> [fps] [起始秒] [结束秒]
const http = require('http'), fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright-core');
const ROOT = __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const CHROME = process.env.CHROME_PATH || path.join(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');

(async () => {
  const [mode, out, ...rest] = process.argv.slice(2);
  const server = await new Promise(res => { const s = http.createServer((q, r) => {
    const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
  }).listen(0, '127.0.0.1', () => res(s)); });
  const browser = await chromium.launch({ executablePath: CHROME });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?export=1`);
  await page.waitForFunction('window.__ready === true', null, { timeout: 60000 }).catch(() => {});
  if (errors.length) throw new Error(errors.join('\n'));
  const grab = async t => { const d = await page.evaluate(t => window.frameJPEG(t), t); if (errors.length) throw new Error(errors.join('\n')); return Buffer.from(d.split(',')[1], 'base64'); };
  try {
    if (mode === 'stills') {
      fs.mkdirSync(out, { recursive: true });
      for (const t of rest.map(Number)) fs.writeFileSync(path.join(out, `t${t.toFixed(2).padStart(6, '0')}.jpg`), await grab(t));
    } else {
      const fps = Number(rest[0] || 24), a = Number(rest[1] || 0), b = Number(rest[2] || 60);
      const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] });
      const s = Date.now();
      for (let f = Math.round(a * fps); f < Math.round(b * fps); f++) { const buf = await grab(f / fps); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
      ff.stdin.end(); const code = await new Promise(r => ff.on('close', r)); if (code) throw new Error('ffmpeg ' + code);
      console.log(`video ${a}-${b}s in ${((Date.now() - s) / 1000).toFixed(1)}s`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
