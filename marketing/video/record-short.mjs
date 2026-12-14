// SHORT 16 s cut. Records a real walk-through of gokids-hk.com on a phone-sized screen (headless Edge + CDP).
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
const W = 390, H = 741, DPR = 2;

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
    await new Promise((r) => setTimeout(r, 380));
    const b = el.getBoundingClientRect();
    d.style.left = (b.left + b.width / 2) + 'px'; d.style.top = (b.top + b.height / 2) + 'px';
    d.classList.add('on');
    await new Promise((r) => setTimeout(r, 420));
    d.classList.add('press');
    await new Promise((r) => setTimeout(r, 160));
    if (click) el.click();
    d.classList.remove('press');
    await new Promise((r) => setTimeout(r, 220));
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

// 16-second cut, timed to the voice-over (see build.py --short). Decided with Muse 2026-12-13.
const at = async (sec) => { const wait = sec * 1000 - (Date.now() - t0); if (wait > 0) await sleep(wait); };
cue('星期五晚先諗去邊？', '撳三吓搞掂');
await ev(`window.__tap(document.getElementById('decideDistrict'), false)`);
await ev(`(() => { const s = document.getElementById('decideDistrict'); const o = [...s.options].find((x) => /九龍/.test(x.textContent) && /全部/.test(x.textContent)) || s.options[1]; s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await at(2.7);
cue('揀你嗰區');
await at(4.0);
cue('撳「免費」');
await ev(`window.__tap(document.querySelector('[data-decide-filter="free"]'))`);
await at(5.2);
cue('再撳「落雨都去得」');
await ev(`window.__tap(document.querySelector('[data-decide-filter="indoor"]'))`);
await at(6.4);
cue('時間、收費、官方連結', '一頁睇晒');
await ev(`window.__tap(document.querySelector('#decideRail [data-open-event]'))`);
await sleep(500);
await ev(`(async () => { const m = [...document.querySelectorAll('.modal, .modal-body, [role=dialog]')].filter((x) => x.offsetParent && x.scrollHeight > x.clientHeight + 40).sort((a, b) => b.scrollHeight - a.scrollHeight)[0]; if (!m) return; const t = performance.now(); await new Promise((res) => { const step = (now) => { const p = Math.min(1, (now - t) / 1000); m.scrollTop = 200 * p; p < 1 ? requestAnimationFrame(step) : res(); }; requestAnimationFrame(step); }); })()`);
await at(9.5);
cue('啱就收藏', '唔使登入');
await ev(`(async () => { const b = [...document.querySelectorAll('[data-toggle-save]')].filter((x) => x.offsetParent && x.closest('.modal, [role=dialog]'))[0]; if (b) await window.__tap(b); })()`);
await at(11.3);

cue('__end__');
await sleep(300);
recording = false;
await send('Page.stopScreencast');
fs.writeFileSync(path.join(outDir, 'timeline.json'), JSON.stringify({ width: W * DPR, height: H * DPR, duration: (Date.now() - t0) / 1000, frames, cues }, null, 1));
console.log('frames', frames.length, 'duration', ((Date.now() - t0) / 1000).toFixed(1));
await send('Browser.close').catch(() => {});
edge.kill();
process.exit(0);
