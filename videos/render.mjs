// מרנדר סרטון מסצנת HTML: פריים אחרי פריים ב-Playwright, ישר אל ffmpeg.
// שימוש:
//   node render.mjs projects/<name>              → out/<name>.mp4
//   node render.mjs projects/<name> --still 4.2  → out/<name>@4.2.png (פריים בודד לבדיקה)
//   node render.mjs projects/<name> --sheet      → out/<name>-sheet.png (פריים כל שנייה, לסקירה מהירה)
//   node render.mjs projects/<name> --from 3 --to 6
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve, basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const dir = args.find(a => !a.startsWith('--') && !/^[\d.]+$/.test(a));
if (!dir) { console.error('צריך תיקיית פרויקט: node render.mjs projects/<name>'); process.exit(1); }
const opt = k => { const i = args.indexOf('--' + k); return i < 0 ? undefined : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const name = basename(resolve(dir)), outDir = resolve('out');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', e => errors.push(String(e)));
await page.goto(pathToFileURL(join(resolve(dir), 'index.html')).href);
await page.waitForFunction(() => window.VIDEO && window.VIDEO.ready, null, { timeout: 30000 });
const V = await page.evaluate(() => ({ ...window.VIDEO, ready: undefined }));
await page.setViewportSize({ width: V.width, height: V.height });
const seek = t => page.evaluate(t => window.seek(t), t);
const shot = (type = 'jpeg') => page.screenshot(type === 'png' ? { type } : { type, quality: 94 });

const still = opt('still'), sheet = opt('sheet');
if (still !== undefined) {
  const t = Number(still) || 0, f = join(outDir, `${name}@${t}.png`);
  await seek(t); await page.screenshot({ path: f });
  console.log(f);
} else if (sheet) {
  // דף מגע: פריים כל שנייה, מוקטן, ברשת
  const n = Math.ceil(V.duration), cols = Math.min(n, 6), w = 270, h = Math.round(w * V.height / V.width);
  const imgs = [];
  for (let s = 0; s < n; s++) { await seek(s + .5); imgs.push((await shot()).toString('base64')); }
  const p2 = await browser.newPage({ viewport: { width: cols * w, height: Math.ceil(n / cols) * h } });
  await p2.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px);background:#111">${imgs.map((b, i) => `<div style="position:relative"><img src="data:image/jpeg;base64,${b}" style="width:${w}px;display:block"><b style="position:absolute;top:6px;left:8px;color:#fd0;font:700 20px sans-serif">${i + .5}s</b></div>`).join('')}</body>`);
  const f = join(outDir, `${name}-sheet.png`); await p2.screenshot({ path: f, fullPage: true }); console.log(f);
} else {
  const from = Number(opt('from') ?? 0), to = Math.min(Number(opt('to') ?? V.duration), V.duration);
  const total = Math.round((to - from) * V.fps), file = join(outDir, `${name}.mp4`);
  const audio = ['audio.mp3', 'audio.wav', 'audio.m4a'].map(a => join(resolve(dir), a)).find(existsSync);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(V.fps), '-i', '-',
    ...(audio ? ['-ss', String(from), '-i', audio] : []),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(V.fps),
    ...(audio ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, bad) => ff.on('close', c => c ? bad(new Error('ffmpeg ' + c)) : ok()));
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    await seek(from + i / V.fps);
    if (!ff.stdin.write(await shot())) await new Promise(r => ff.stdin.once('drain', r));
    if (i % V.fps === 0) process.stdout.write(`\r${i}/${total}`);
  }
  ff.stdin.end(); await done;
  console.log(`\r${file}  (${total} פריימים, ${((Date.now() - t0) / 1000).toFixed(1)} שניות${audio ? ', עם סאונד' : ''})`);
}
await browser.close();
if (errors.length) { console.error('שגיאות בקונסול:\n' + errors.join('\n')); process.exit(2); }
