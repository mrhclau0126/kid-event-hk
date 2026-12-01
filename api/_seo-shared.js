// Shared helpers and warm-editorial styles for GO KIDS HK SSR SEO pages (/events and /event/:id).
const data = require('../events-data.json');
let enMap = {};
try {
  enMap = require('../events-en.json');
} catch (_) {
  enMap = {};
}

const SITE = 'https://gokids-hk.com';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function copyEsc(str) {
  return esc(
    String(str || '')
      .replace(/[—–]/g, '至')
      .replace(/'/g, '’')
      .replace(/"([^"]*)"/g, '「$1」')
  );
}

function safeJsonLd(obj) {
  return JSON.stringify(obj, null, 2).replace(/<\/script/gi, '<\\/script');
}

function getTodayHkIso() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function getEventEndIso(ev) {
  if (ev.ongoingRange && ev.ongoingRange.end) return ev.ongoingRange.end;
  if (ev.dates && ev.dates.length) return ev.dates[ev.dates.length - 1];
  return '2099-12-31';
}

function getEventStartIso(ev, today) {
  if (ev.scheduleType === 'dated' && ev.dates && ev.dates.length) {
    return ev.dates.find((d) => d >= today) || ev.dates[0];
  }
  if (ev.ongoingRange && ev.ongoingRange.start) return ev.ongoingRange.start;
  return today;
}

function resolveImageUrl(url) {
  if (!url || typeof url !== 'string') return `${SITE}/og-share.jpg?v=3`;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('./')) return `${SITE}/${url.slice(2)}`;
  if (url.startsWith('/')) return `${SITE}${url}`;
  return `${SITE}/${url}`;
}

function localizeEvent(ev, isEn) {
  if (!isEn) return ev;
  const tr = enMap[ev.id];
  if (!tr) return ev;
  return {
    ...ev,
    title: tr.title || ev.title,
    summary: tr.summary || ev.summary,
    location: tr.location || ev.location,
    dateText: tr.dateText || ev.dateText,
    costAge: tr.costAge || ev.costAge,
    costSummary: tr.costSummary || ev.costSummary,
    parking: tr.parking || ev.parking,
    parkingShort: tr.parkingShort || ev.parkingShort
  };
}

function parseOfferPrice(costSummary, isFree, isPaid) {
  if (isFree && !isPaid) return { price: '0', priceCurrency: 'HKD' };
  const m = String(costSummary || '').match(/\$\s*(\d[\d,]*)/);
  if (m) {
    return { price: m[1].replace(/,/g, ''), priceCurrency: 'HKD' };
  }
  return null;
}

function trimDesc(text, maxLen = 158) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + '…';
}

const SHARED_CSS = `/* Hallmark · shape: app screen · genre: editorial · theme: warm-editorial · v2.0.0 */
:root {
  --bg: #f8f4ea;
  --surface: #fffdf7;
  --surface-raised: #f3eee3;
  --ink: #30231c;
  --ink-2: #564437;
  --ink-3: #6a5849;
  --accent: #9d3c26;
  --accent-hover: #81301e;
  --accent-soft: #f6e2d7;
  --ink-on-accent: #fffdf7;
  --green: #1d6440;
  --green-soft: #e3f0e8;
  --slate: #2b4f68;
  --slate-soft: #e3ecf2;
  --border: rgba(58, 39, 26, 0.15);
  --border-strong: rgba(58, 39, 26, 0.28);
  --font-sans: 'Nunito', 'Noto Sans HK', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
  --radius-sm: 8px;
  --radius-md: 12px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
}
*, *::before, *::after { box-sizing: border-box; }
html, body { overflow-x: clip; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
a:focus-visible, button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.topbar {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 10;
}
.topbar-inner {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--space-3) var(--space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--ink);
  text-decoration: none;
  min-height: 44px;
}
.brand:hover { text-decoration: none; }
.brand img { width: 40px; height: 43px; display: block; }
.brand-name { font-weight: 700; font-size: 16px; line-height: 1.2; color: var(--ink); }
.brand-sub { font-size: 12px; color: var(--ink-3); }
.top-links { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
.nav-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
}
.nav-link:hover { background: var(--surface-raised); text-decoration: none; }
.nav-link:active { transform: translateY(1px); }
.nav-link-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--ink-on-accent);
}
.nav-link-primary:hover { background: var(--accent-hover); color: var(--ink-on-accent); }
.wrap {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-4) var(--space-8);
}
.crumb {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  font-size: 14px;
  color: var(--ink-3);
  margin: 0 0 var(--space-4);
}
.crumb a { color: var(--ink-2); }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: var(--space-6);
}
.badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0 0 var(--space-3);
}
.badge {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: var(--surface-raised);
  color: var(--ink-2);
}
.badge-limited { background: var(--accent-soft); color: var(--accent); }
.badge-ongoing { background: var(--slate-soft); color: var(--slate); }
.badge-free { background: var(--green-soft); color: var(--green); }
h1 {
  margin: 0 0 var(--space-4);
  font-size: clamp(22px, 3vw, 30px);
  line-height: 1.3;
  letter-spacing: -0.01em;
  text-wrap: balance;
}
.hero-media {
  margin: 0 0 var(--space-6);
  border-radius: var(--radius-sm);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--surface-raised);
}
.hero-media img {
  display: block;
  width: 100%;
  max-height: 480px;
  object-fit: cover;
}
.cta-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin: var(--space-4) 0 var(--space-6);
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: 44px;
  padding: 0 var(--space-4);
  border-radius: var(--radius-sm);
  font-size: 15px;
  font-weight: 600;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--ink);
  text-decoration: none;
}
.btn:hover { background: var(--surface-raised); text-decoration: none; }
.btn:active { transform: translateY(1px); }
.btn-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--ink-on-accent);
}
.btn-primary:hover { background: var(--accent-hover); color: var(--ink-on-accent); }
.meta-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-4);
  margin: 0;
  padding: var(--space-4) 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}
.meta-row dt {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
  margin: 0 0 var(--space-1);
}
.meta-row dd {
  margin: 0;
  color: var(--ink);
  font-size: 15px;
}
.mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.section-title {
  margin: var(--space-8) 0 var(--space-3);
  font-size: 19px;
  line-height: 1.35;
  text-wrap: balance;
}
.event-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-4);
}
.event-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  color: var(--ink);
  text-decoration: none;
}
.event-card:hover { border-color: var(--border-strong); text-decoration: none; }
.event-card:active { transform: translateY(1px); }
.event-card-title { font-weight: 700; font-size: 16px; line-height: 1.35; color: var(--ink); }
.event-card-meta { font-size: 14px; color: var(--ink-2); }
.event-card-summary { font-size: 15px; color: var(--ink-3); margin: 0; }
.source-list { list-style: none; padding: 0; margin: var(--space-2) 0 0; display: flex; flex-wrap: wrap; gap: var(--space-2); }
.source-list a {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  font-size: 14px;
  color: var(--ink-2);
  background: var(--surface-raised);
}
.site-footer {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-4) var(--space-8);
  border-top: 1px solid var(--border);
  color: var(--ink-3);
  font-size: 14px;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-3);
}
.footer-links {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-4);
}
@media (max-width: 640px) {
  .card { padding: var(--space-4); }
  .topbar-inner { flex-wrap: wrap; }
}`;

module.exports = {
  SITE,
  data,
  enMap,
  esc,
  copyEsc,
  safeJsonLd,
  getTodayHkIso,
  getEventEndIso,
  getEventStartIso,
  resolveImageUrl,
  localizeEvent,
  parseOfferPrice,
  trimDesc,
  SHARED_CSS
};
