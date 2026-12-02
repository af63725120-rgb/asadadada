// 逐帧渲染（遵循 code-animation-prompts 的 window.renderAt(t) 接口）
// 静帧：node render.js stills out_dir 0 8.5 30 ...
// 分段：node render.js segment out.mp4 <起始秒> <结束秒> [fps]
// 由于单条命令有时长限制，整片按段渲染后再用 ffmpeg 拼接。
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright-core');

const ROOT = __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
const CHROME = process.env.CHROME_PATH || path.join(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');

function serve() {
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

async function open() {
  const server = await serve();
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !String(m.location().url).includes('favicon')) errors.push(m.text() + ' ' + m.location().url); });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?export=1`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 60000 }).catch(() => {});
  await page.evaluate('document.fonts.ready');
  if (errors.length) throw new Error(errors.join('\n'));
  return { server, browser, page, errors };
}

async function frame(ctx, t, type = 'jpeg') {
  await ctx.page.evaluate(t => window.renderAt(t), t);
  if (ctx.errors.length) throw new Error(ctx.errors.join('\n'));
  return ctx.page.screenshot(type === 'jpeg' ? { type, quality: 95 } : { type });
}

(async () => {
  const [mode, out, ...rest] = process.argv.slice(2);
  const ctx = await open();
  try {
    if (mode === 'stills') {
      fs.mkdirSync(out, { recursive: true });
      for (const t of rest.map(Number)) {
        const s = Date.now();
        fs.writeFileSync(path.join(out, `t${t.toFixed(2).padStart(6, '0')}.jpg`), await frame(ctx, t));
        console.log(`t=${t} ${Date.now() - s}ms`);
      }
    } else if (mode === 'auto') {
      // 每 1 秒一个片段，已存在则跳过；超出时间预算就退出，下次继续
      const [a, b, budget, fpsArg] = rest.map(Number); const fps = fpsArg || 24;
      fs.mkdirSync(out, { recursive: true });
      const s = Date.now(); let done = 0;
      for (let sec = a; sec < b; sec++) {
        const file = path.join(out, `seg_${String(sec).padStart(3, '0')}.mp4`);
        if (fs.existsSync(file)) continue;
        if ((Date.now() - s) / 1000 > budget) break;
        const tmp = file + '.part.mp4';
        const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0',
          '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', '-r', String(fps), '-video_track_timescale', '12288', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
        for (let f = 0; f < fps; f++) {
          const buf = await frame(ctx, sec + f / fps);
          if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
        }
        ff.stdin.end();
        const code = await new Promise(r => ff.on('close', r));
        if (code) throw new Error('ffmpeg failed ' + code);
        fs.renameSync(tmp, file); done++;
      }
      const left = [...Array(b - a).keys()].filter(i => !fs.existsSync(path.join(out, `seg_${String(a + i).padStart(3, '0')}.mp4`))).length;
      console.log(`rendered ${done} s in ${((Date.now() - s) / 1000).toFixed(0)}s, remaining ${left} s`);
    } else if (mode === 'segment') {
      const [a, b, fpsArg] = rest.map(Number); const fps = fpsArg || 24;
      const f0 = Math.round(a * fps), f1 = Math.round(b * fps);
      const tmp = out + '.part.mp4';
      const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', '-r', String(fps), tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
      const s = Date.now();
      for (let f = f0; f < f1; f++) {
        const buf = await frame(ctx, f / fps);
        if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      }
      ff.stdin.end();
      const code = await new Promise(r => ff.on('close', r));
      if (code) throw new Error('ffmpeg failed ' + code);
      fs.renameSync(tmp, out);
      console.log(`segment ${a}-${b}s: ${f1 - f0} frames in ${((Date.now() - s) / 1000).toFixed(1)}s`);
    }
  } finally {
    await ctx.browser.close(); ctx.server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
