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
const STATE_PATH = path.join(__dirname, 'threads-watch-state.json');
const REPORT_PATH = path.join(__dirname, '待查Threads新線索.md');

// Load .env if present (never hardcode tokens)
if (fs.existsSync(ENV_PATH)) {
  for (const line of fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

const ACCESS_TOKEN = process.env.THREADS_ACCESS_TOKEN || '';
const TEST_MODE = process.argv.includes('--test');

// Curated HK kids / micro-workshop keywords (well within 2,200 queries / 24h free quota)
const KEYWORDS = [
  '香港親子工作坊',
  '親子工作坊 香港',
  '親子Playgroup',
  '香港親子活動',
  '親子農莊 香港',
  '親子義工 香港',
  '香港開放日 親子',
  '香港森林學校',
  '香港聖誕工作坊 親子',
  '六色積木',
  '大埔林村 工作坊',
  '二澳 工作坊'
];

// Exclude spam, tutoring, political/natedu noise (aligned with SKILL.md Hard Rule #7)
const EXCLUDE_RE = /(補習|呈分試|升中面試|Phonics班|股票|加密貨幣|代購|減肥|醫美|明德親子|民建聯|工聯會|新民黨|經民聯|同鄉社團|關愛隊|國安教育|國民教育|區議員辦事處)/i;
// Positive HK family workshop / event cues
const HK_EVENT_RE = /(報名|留位|DM|WhatsApp|日期|時間|免費|名額|工作坊|嘉年華|開放日|市集|農莊|體驗|導賞|Playgroup|屯門|大埔|元朗|深水埗|銅鑼灣|西九|尖沙咀|沙田|荃灣|觀塘|將軍澳|港島|香港)/i;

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
    fields: 'id,text,media_type,media_url,permalink,timestamp,username,is_reply',
    access_token: ACCESS_TOKEN
  });
  const url = `https://graph.threads.net/v1.0/keyword_search?${params.toString()}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  const body = await res.json();
  if (!res.ok || body.error) {
    throw new Error(body.error ? `${body.error.message} (code ${body.error.code})` : `HTTP ${res.status}`);
  }
  return Array.isArray(body.data) ? body.data : [];
}

async function main() {
  if (!ACCESS_TOKEN) {
    console.error('[check-threads-api] Missing THREADS_ACCESS_TOKEN in .env or environment.');
    console.error('Add THREADS_ACCESS_TOKEN=your_long_lived_token to .env after Meta App Review approval.');
    process.exit(1);
  }

  if (TEST_MODE) {
    console.log('Testing Meta Threads Keyword Search API with query "親子工作坊"...');
    const items = await searchKeyword('親子工作坊');
    console.log(`Success! Returned ${items.length} post(s).`);
    if (items[0]) {
      console.log('Sample:', JSON.stringify(items[0], null, 2));
    } else {
      console.log('Note: 0 results is normal before Meta approves threads_keyword_search (dev mode only searches your own posts).');
    }
    return;
  }

  const prevState = loadJson(STATE_PATH, { seenIds: [], checkedAt: null });
  const seenSet = new Set(prevState.seenIds || []);
  const freshLeads = [];
  const errors = [];

  // Only keep posts from the last 14 days
  const cutoffMs = Date.now() - 14 * 24 * 60 * 60 * 1000;

  for (const kw of KEYWORDS) {
    try {
      const posts = await searchKeyword(kw);
      for (const p of posts) {
        if (!p.id || seenSet.has(p.id) || p.is_reply) continue;
        const ts = p.timestamp ? Date.parse(p.timestamp) : Date.now();
        if (ts < cutoffMs) continue;
        const text = (p.text || '').trim();
        if (text.length < 18) continue;
        if (EXCLUDE_RE.test(text)) continue;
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
  fs.writeFileSync(STATE_PATH, JSON.stringify({ checkedAt: nowIso, seenIds: nextSeen }, null, 2), 'utf8');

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
