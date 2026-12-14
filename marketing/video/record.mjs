// Records a real walk-through of gokids-hk.com on a phone-sized screen (headless Edge + CDP).
// Output: <outDir>/frames/*.jpg + <outDir>/timeline.json (frame times and caption cues).
// Then run build.py to turn it into a 1080x1920 video.
//   node record.mjs <outDir> [siteUrl]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const outDir = process.argv[2];
const site = process.argv[3] || 'https://gokids-hk.com/?lang=zh';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9347;
const W = 390, H = 780, DPR = 2;

fs.rmSync(path.join(outDir, 'frames'), { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'frames'), { recursive: true });
const profile = path.join(outDir, 'edge-profile');
fs.rmSync(profile, { recursive: true, force: true });

const edge = spawn(EDGE, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--hide-scrollbars', '--lang=zh-HK', `--window-size=${W},${H}`, 'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(300);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    target = list.find((t) => t.type === 'page');
  } catch (_) {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
const frames = [];
const cues = [];
let t0 = 0;
let recording = false;
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); return; }
  if (d.method === 'Page.screencastFrame') {
    ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId: d.params.sessionId } }));
    if (!recording) return;
    const name = `f${String(frames.length).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(outDir, 'frames', name), Buffer.from(d.params.data, 'base64'));
    frames.push({ t: (Date.now() - t0) / 1000, file: name });
  }
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'eval failed');
  return r.result.result.value;
};
const cue = (text, sub = '') => cues.push({ t: (Date.now() - t0) / 1000, text, sub });

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });
await send('Emulation.setUserAgentOverride', {
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
});
await send('Page.navigate', { url: site });
await sleep(7000);

// A visible finger dot so viewers can follow each tap.
await ev(`(() => {
  const s = document.createElement('style');
  s.textContent = '#tapDot{position:fixed;z-index:2147483647;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(157,60,38,.28);border:2px solid rgba(157,60,38,.9);pointer-events:none;opacity:0;transform:scale(1.6);transition:opacity .25s,transform .25s,left .45s ease,top .45s ease}#tapDot.on{opacity:1;transform:scale(1)}#tapDot.press{transform:scale(.7);background:rgba(157,60,38,.55)}';
  document.head.appendChild(s);
  const d = document.createElement('div'); d.id = 'tapDot'; d.style.left = '50%'; d.style.top = '60%';
  document.body.appendChild(d);
  window.__tap = async (el, click = true) => {
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    await new Promise((r) => setTimeout(r, 650));
    const b = el.getBoundingClientRect();
    d.style.left = (b.left + b.width / 2) + 'px'; d.style.top = (b.top + b.height / 2) + 'px';
    d.classList.add('on');
    await new Promise((r) => setTimeout(r, 600));
    d.classList.add('press');
    await new Promise((r) => setTimeout(r, 220));
    if (click) el.click();
    d.classList.remove('press');
    await new Promise((r) => setTimeout(r, 350));
    d.classList.remove('on');
  };
  window.__glide = (y, ms) => new Promise((res) => {
    const start = window.scrollY, t = performance.now();
    const step = (now) => { const p = Math.min(1, (now - t) / ms); const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; window.scrollTo(0, start + (y - start) * e); p < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  });
  return true;
})()`);
await ev(`window.scrollTo(0, 0)`);
await sleep(400);

await send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * DPR, maxHeight: H * DPR, everyNthFrame: 1 });
t0 = Date.now();
recording = true;

// 1. Home
cue('週末帶小朋友去邊？', '打開 gokids-hk.com，唔使下載');
await sleep(2600);

// 2. Pick an area
cue('第一步：揀你嗰區');
await ev(`window.__tap(document.getElementById('decideDistrict'), false)`);
await ev(`(() => { const s = document.getElementById('decideDistrict'); const o = [...s.options].find((x) => x.value === 'region:kln') || s.options[1]; s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(1800);

// 3. Free only
cue('一撳，只睇免費');
await ev(`window.__tap(document.querySelector('[data-decide-filter="free"]'))`);
await sleep(1700);

// 4. Rainy day
cue('落雨？撳「落雨都去得」');
await ev(`window.__tap(document.querySelector('[data-decide-filter="indoor"]'))`);
await sleep(1900);

// 5. Open one event
cue('時間、收費、官方連結', '一頁睇晒');
await ev(`window.__tap(document.querySelector('#decideRail [data-open-event]'))`);
await sleep(1500);
await ev(`(async () => { const m = [...document.querySelectorAll('.modal, .modal-body, [role=dialog]')].filter((x) => x.offsetParent && x.scrollHeight > x.clientHeight + 40).sort((a, b) => b.scrollHeight - a.scrollHeight)[0]; if (!m) return; const t = performance.now(); await new Promise((res) => { const step = (now) => { const p = Math.min(1, (now - t) / 1800); m.scrollTop = 420 * p; p < 1 ? requestAnimationFrame(step) : res(); }; requestAnimationFrame(step); }); })()`);
await sleep(900);

// 6. Save without signing in
cue('啱心水？收藏低', '唔使登入');
await ev(`(async () => { const b = [...document.querySelectorAll('[data-toggle-save]')].filter((x) => x.offsetParent && x.closest('.modal, [role=dialog]'))[0]; if (b) await window.__tap(b); })()`);
await sleep(1500);
await ev(`(() => { const c = [...document.querySelectorAll('.modal [aria-label*="關閉"], [role=dialog] [aria-label*="關閉"], .modal-close')].find((x) => x.offsetParent); if (c) c.click(); })()`);
await sleep(700);

// 7. Saved list + share
cue('Share 畀屋企人', '一條連結，一齊揀');
await ev(`window.__tap(document.querySelector('[data-view="plan"]'))`);
await sleep(1200);
await ev(`(async () => { navigator.share = async () => {}; const b = document.querySelector('[data-share-saved]'); if (b) await window.__tap(b, false); })()`);
await sleep(1600);

cue('__end__');
await sleep(300);
recording = false;
await send('Page.stopScreencast');
fs.writeFileSync(path.join(outDir, 'timeline.json'), JSON.stringify({ width: W * DPR, height: H * DPR, duration: (Date.now() - t0) / 1000, frames, cues }, null, 1));
console.log('frames', frames.length, 'duration', ((Date.now() - t0) / 1000).toFixed(1));
await send('Browser.close').catch(() => {});
edge.kill();
process.exit(0);
