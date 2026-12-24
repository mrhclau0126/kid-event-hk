#!/usr/bin/env node
/**
 * Official Meta Threads Keyword Search API Radar for GO KIDS HK
 * Uses Meta's official Graph API: GET https://graph.threads.net/v1.0/keyword_search
 * Requires: THREADS_ACCESS_TOKEN in .env (with threads_basic + threads_keyword_search)
 *
 * Usage:
 *   node check-threads-api.mjs            # Scan all HK kids keywords & write 待查Threads新線索.md
 *   node check-threads-api.mjs --test     # Test token validity & print sample result
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.join(__dirname, '.env');
const USER_ENV_PATH = path.join(process.env.USERPROFILE || process.env.HOME || '', '.gokids', 'threads.env');
const STATE_PATH = path.join(__dirname, 'threads-watch-state.json');
const REPORT_PATH = path.join(__dirname, '待查Threads新線索.md');

// Load .env and ~/.gokids/threads.env if present (never hardcode tokens)
for (const p of [ENV_PATH, USER_ENV_PATH]) {
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

let ACCESS_TOKEN = process.env.THREADS_ACCESS_TOKEN || '';
const TEST_MODE = process.argv.includes('--test');
const REFRESH_MODE = process.argv.includes('--refresh');

// Curated HK kids / micro-workshop keywords (14 queries << 2,200 queries / 24h Meta free quota)
const KEYWORDS = [
  '香港親子活動',
  '香港親子工作坊',
  '親子工作坊 香港',
  '免費親子活動 香港',
  '香港親子市集',
  '親子農莊 香港',
  '香港開放日 親子',
  '親子Playgroup 香港',
  '香港森林學校',
  '香港親子營',
  '香港親子展覽',
  '香港元旦 親子',
  '香港新年 親子',
  '親子義工 香港'
];

// Exclude spam, tutoring, political/natedu, and non-HK (Taiwan/Japan/Mainland/Overseas) noise
const EXCLUDE_RE = /(補習|呈分試|升中面試|Phonics班|股票|加密貨幣|代購|減肥|醫美|明德親子|民建聯|工聯會|新民黨|經民聯|同鄉社團|關愛隊|國安教育|國民教育|區議員辦事處|台北|臺北|新北|桃園|台中|臺中|台南|臺南|高雄|南投|彰化|屏東|新竹|苗栗|嘉義|宜蘭|花蓮|台東|台灣|臺灣|LINE\s*@|札幌|北海道|沖繩|東京|大阪|京都|福岡|滑雪學校|北上|深圳|廣州|珠海|中山|佛山|惠州|澳門|澳洲|英國遊學|海外遊學|門票團購|團購優惠)/i;
// Require explicit Hong Kong location/locale cue so Taiwan/overseas posts never pollute the list
const HK_LOCALE_RE = /(香港|港島|九龍|新界|中環|金鐘|上環|銅鑼灣|灣仔|天后|北角|太古|柴灣|堅尼地城|赤柱|香港仔|黃竹坑|尖沙咀|佐敦|油麻地|旺角|太子|奧運|深水埗|長沙灣|荔枝角|石硤尾|九龍塘|紅磡|黃埔|土瓜灣|九龍灣|觀塘|啟德|西九|將軍澳|調景嶺|康城|沙田|大圍|馬鞍山|火炭|大埔|林村|粉嶺|上水|元朗|錦田|天水圍|屯門|荃灣|葵芳|葵涌|青衣|西貢|馬灣|長洲|愉景灣|大嶼山|東涌|南丫島|港鐵|MTR|K11|PMQ|JCCAC|AIRSIDE|M\+|HKG|HK\b)/i;
// Positive HK family workshop / event cues
const HK_EVENT_RE = /(報名|留位|WhatsApp|日期|時間|免費|名額|工作坊|嘉年華|開放日|市集|農莊|體驗|導賞|Playgroup|展覽|音樂會|劇場|露營|親子營|同樂日|打卡|市集)/i;

function loadJson(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}

async function searchKeyword(q) {
  const params = new URLSearchParams({
    q,
    search_type: 'RECENT',
    fields: 'id,text,media_type,media_url,permalink,timestamp,username',
    limit: '25'
  });
  const url = `https://graph.threads.net/v1.0/keyword_search?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${ACCESS_TOKEN}`
    }
  });
  const body = await res.json();
  if (!res.ok || body.error) {
    throw new Error(body.error ? `${body.error.message} (code ${body.error.code})` : `HTTP ${res.status}`);
  }
  return Array.isArray(body.data) ? body.data : [];
}

function persistTokenToEnv(newToken) {
  const target = fs.existsSync(ENV_PATH) ? ENV_PATH : USER_ENV_PATH;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  let lines = fs.existsSync(target) ? fs.readFileSync(target, 'utf8').split(/\r?\n/) : [];
  let updated = false;
  lines = lines.map((line) => {
    if (/^\s*THREADS_ACCESS_TOKEN\s*=/.test(line)) {
      updated = true;
      return `THREADS_ACCESS_TOKEN=${newToken}`;
    }
    return line;
  });
  if (!updated) lines.push(`THREADS_ACCESS_TOKEN=${newToken}`);
  fs.writeFileSync(target, lines.filter((l, i, a) => l || i < a.length - 1).join('\n') + '\n', 'utf8');
  return target;
}

async function refreshLongLivedToken() {
  const url = `https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=${encodeURIComponent(ACCESS_TOKEN)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  const body = await res.json();
  if (!res.ok || !body.access_token) {
    throw new Error(body.error ? body.error.message : `HTTP ${res.status}`);
  }
  ACCESS_TOKEN = body.access_token;
  persistTokenToEnv(ACCESS_TOKEN);
  return body.expires_in || 5184000;
}

async function main() {
  if (!ACCESS_TOKEN) {
    console.error('[check-threads-api] Missing THREADS_ACCESS_TOKEN in .env or ~/.gokids/threads.env.');
    console.error('Connect Threads on https://gokids-hk.com/admin and save the 60-day token to .env.');
    process.exit(1);
  }

  const prevState = loadJson(STATE_PATH, { seenIds: [], checkedAt: null, tokenRefreshedAt: null });

  // Auto-refresh long-lived token every 40 days (Meta tokens last 60 days)
  const lastRefreshMs = prevState.tokenRefreshedAt ? Date.parse(prevState.tokenRefreshedAt) : 0;
  if (REFRESH_MODE || (lastRefreshMs && Date.now() - lastRefreshMs > 40 * 86400000)) {
    try {
      const expiresIn = await refreshLongLivedToken();
      prevState.tokenRefreshedAt = new Date().toISOString();
      console.log(`[check-threads-api] Token refreshed cleanly (valid ~${Math.round(expiresIn / 86400)} days).`);
      if (REFRESH_MODE) {
        fs.writeFileSync(STATE_PATH, JSON.stringify(prevState, null, 2), 'utf8');
        return;
      }
    } catch (err) {
      console.warn(`[check-threads-api] Token refresh skipped: ${err.message}`);
      if (REFRESH_MODE) process.exit(1);
    }
  } else if (!prevState.tokenRefreshedAt) {
    prevState.tokenRefreshedAt = new Date().toISOString();
  }

  if (TEST_MODE) {
    console.log('Testing Meta Threads Keyword Search API with query "親子"...');
    const items = await searchKeyword('親子');
    const external = items.filter((p) => (p.username || '').toLowerCase() !== 'hkgokids');
    console.log(`Success! Returned ${items.length} post(s) (${external.length} from third-party public accounts).`);
    if (external[0]) {
      console.log('Sample external post:', JSON.stringify(external[0], null, 2));
    } else if (items.length > 0) {
      console.log('WARNING: Only returned @hkgokids own posts -> Meta App is still in Development Mode (switch App to Live / Publish in Meta App Dashboard).');
    }
    return;
  }

  const seenSet = new Set(prevState.seenIds || []);
  const freshLeads = [];
  const errors = [];

  // Only keep posts from the last 14 days
  const cutoffMs = Date.now() - 14 * 24 * 60 * 60 * 1000;

  for (const kw of KEYWORDS) {
    try {
      const posts = await searchKeyword(kw);
      for (const p of posts) {
        if (!p.id || seenSet.has(p.id)) continue;
        if ((p.username || '').toLowerCase() === 'hkgokids') continue;
        const ts = p.timestamp ? Date.parse(p.timestamp) : Date.now();
        if (ts < cutoffMs) continue;
        const text = (p.text || '').trim();
        if (text.length < 18) continue;
        if (EXCLUDE_RE.test(text)) continue;
        if (!HK_LOCALE_RE.test(text) && !/hk/i.test(p.username || '')) continue;
        if (!HK_EVENT_RE.test(text)) continue;

        seenSet.add(p.id);
        freshLeads.push({
          id: p.id,
          keyword: kw,
          username: p.username || 'unknown',
          timestamp: p.timestamp || '',
          permalink: p.permalink || '',
          mediaUrl: p.media_url || '',
          text: text.replace(/\r?\n/g, ' ').slice(0, 260)
        });
      }
    } catch (err) {
      errors.push(`${kw}: ${err.message}`);
    }
  }

  // Keep latest 1500 seen IDs so state stays compact
  const nextSeen = [...seenSet].slice(-1500);
  const nowIso = new Date().toISOString();
  fs.writeFileSync(
    STATE_PATH,
    JSON.stringify({ checkedAt: nowIso, tokenRefreshedAt: prevState.tokenRefreshedAt || nowIso, seenIds: nextSeen }, null, 2),
    'utf8'
  );

  const lines = [
    '# Threads 官方 API 公開親子工作坊新線索',
    '',
    `- 掃描時間：${nowIso}`,
    `- 掃描關鍵字：${KEYWORDS.length} 組`,
    `- 發現新候選帖文：${freshLeads.length} 則`,
    ''
  ];

  if (errors.length) {
    lines.push('## API 錯誤／提醒', ...errors.map((e) => `- ${e}`), '');
  }

  if (freshLeads.length === 0) {
    lines.push('今輪暫無新公開 Threads 親子工作坊線索。');
  } else {
    lines.push('## 待核實新線索（由新到舊）', '');
    freshLeads.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
    for (const l of freshLeads) {
      lines.push(`### @${l.username}（關鍵字：${l.keyword}｜${l.timestamp.slice(0, 10)}）`);
      lines.push(`- 原帖：${l.permalink}`);
      if (l.mediaUrl) lines.push(`- 圖片：${l.mediaUrl}`);
      lines.push(`- 摘要：${l.text}`);
      lines.push('');
    }
  }

  fs.writeFileSync(REPORT_PATH, lines.join('\n'), 'utf8');
  console.log(`Threads API scan done: ${freshLeads.length} new lead(s) -> ${REPORT_PATH}`);
}

main().catch((err) => {
  console.error('[check-threads-api] Fatal:', err.message);
  process.exit(1);
});
