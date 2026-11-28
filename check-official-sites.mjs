#!/usr/bin/env node
/**
 * Zero-Token Official HK Kid/Mall Event Change Monitor
 * Fetches official HK mall & government event listing pages directly via HTTP (0 AI tokens),
 * compares extracted headings/links against official-watch-state.json & events-data.json,
 * and writes a tiny 待查新變動.md so any AI bot only inspects pages that actually changed.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_PATH = path.join(__dirname, 'official-watch-state.json');
const REPORT_PATH = path.join(__dirname, '待查新變動.md');
const DATA_PATH = path.join(__dirname, 'events-data.json');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const WATCH_SOURCES = [
  { id: 'maritime', name: '青衣城 Maritime Square', url: 'https://www.maritimesquare.com/tch/promotions/' },
  { id: 'tmtp', name: '屯門市廣場 tmtplaza', url: 'https://www.tmtp.com.hk/tc/Promotion' },
  { id: 'ninamall', name: '如心廣場 NINA MALL', url: 'https://www.ninamall.com.hk/happening/' },
  { id: 'dpark', name: 'D·PARK 愉景新城', url: 'https://www.dpark.com.hk/tc/' },
  { id: 'tsuenwanplaza', name: '荃灣廣場', url: 'https://www.tsuenwanplaza.com.hk/' },
  { id: 'citywalk', name: '荃新天地 Citywalk', url: 'https://www.citywalk.com.hk/tc/' },
  { id: 'festivalwalk', name: '又一城 Festival Walk', url: 'https://www.festivalwalk.com.hk/zh-hk/happenings/' },
  { id: 'langham', name: '朗豪坊 Langham Place', url: 'https://www.langhamplace.com.hk/shopping' },
  { id: 'olympian', name: '奧海城 Olympian City', url: 'https://www.olympiancity.com.hk/tc/' },
  { id: 'airside', name: '啟德 AIRSIDE', url: 'https://www.airside.com.hk/zh-hk/happenings' },
  { id: 'popcorn', name: '將軍澳 PopCorn', url: 'https://www.popcorntko.com.hk/tch/promotions/' },
  { id: 'telford', name: '德福廣場 Telford Plaza', url: 'https://www.telford-plaza.com/tch/promotions/' },
  { id: 'plazahollywood', name: '荷里活廣場', url: 'https://www.plazahollywood.com.hk/tc/whats-on-tc/' },
  { id: 'yoho', name: 'YOHO MALL', url: 'https://www.yohomall.hk/zh-hk/events' },
  { id: 'k11', name: 'K11 Art Mall', url: 'https://hk.k11.com/zh-hk/happenings/' },
  { id: 'harbourcity', name: '海港城 Harbour City', url: 'https://www.harbourcity.com.hk/tc/happening/' },
  { id: 'pacificplace', name: '太古廣場 Pacific Place', url: 'https://www.pacificplace.com.hk/zh-hk/entertainment/happenings' },
  { id: 'cityplaza', name: '太古城中心 Cityplaza', url: 'https://www.cityplaza.com/zh-hk/' },
  { id: 'harbournorth', name: '北角匯 Harbour North', url: 'https://www.harbournorth.com.hk/zh/happenings-tc/' },
  { id: 'fortunemalls', name: '置富 Malls (+WOO 嘉湖等)', url: 'https://www.fortunemalls.com.hk/tc/events/' },
  { id: 'science', name: '香港科學館', url: 'https://hk.science.museum/tc/web/scm/exhibition/cg.html' },
  { id: 'afcd', name: '漁護署郊野公園活動', url: 'https://www.afcd.gov.hk/tc_chi/country/cou_wha/event_announancement.html' }
];

function loadJson(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}

function extractSignals(html, baseUrl) {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');

  const links = [];
  const seen = new Set();
  const aRe = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = aRe.exec(cleaned)) !== null) {
    const rawHref = m[1].trim();
    const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!label || label.length < 4 || label.length > 90) continue;
    if (!/(event|promo|happen|what|xmas|christmas|kid|family|market|workshop|市集|聖誕|親子|見面|工作坊|展|嘉年華|同樂)/i.test(`${rawHref} ${label}`)) {
      continue;
    }
    let fullUrl = '';
    try {
      fullUrl = new URL(rawHref, baseUrl).href;
    } catch {
      continue;
    }
    const key = `${label}::${fullUrl}`;
    if (!seen.has(key)) {
      seen.add(key);
      links.push({ label, url: fullUrl });
    }
  }

  const fingerprintSource = links.map((l) => `${l.label}|${l.url}`).sort().join('\n');
  const hash = crypto.createHash('sha1').update(fingerprintSource || cleaned.slice(0, 4000)).digest('hex').slice(0, 12);
  return { hash, links: links.slice(0, 25) };
}

async function checkSite(site) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(site.url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-HK,zh-TW;q=0.9,en;q=0.8'
      }
    });
    if (!res.ok) return { ...site, ok: false, status: res.status };
    const html = await res.text();
    const sig = extractSignals(html, res.url || site.url);
    return { ...site, ok: true, hash: sig.hash, links: sig.links };
  } catch (err) {
    return { ...site, ok: false, error: err.name || 'fetch_error' };
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  const prevState = loadJson(STATE_PATH, { checkedAt: null, sites: {} });
  const isBaseline = !prevState.checkedAt;
  const dataset = loadJson(DATA_PATH, { events: [] });
  const existingUrls = new Set(
    (dataset.events || []).flatMap((e) => (e.links || []).map((l) => l.url))
  );

  const results = await Promise.all(WATCH_SOURCES.map(checkSite));
  const nextSites = { ...(prevState.sites || {}) };
  const changed = [];
  let okCount = 0;

  for (const r of results) {
    if (!r.ok) continue;
    okCount++;
    const prev = prevState.sites && prevState.sites[r.id];
    const prevLinkSet = new Set(((prev && prev.links) || []).map((l) => l.url));
    const newLinks = r.links.filter((l) => !prevLinkSet.has(l.url) && !existingUrls.has(l.url));

    if (!isBaseline && prev && prev.hash !== r.hash && newLinks.length > 0) {
      changed.push({ name: r.name, url: r.url, newLinks: newLinks.slice(0, 6) });
    }
    nextSites[r.id] = {
      name: r.name,
      hash: r.hash,
      links: r.links,
      checkedAt: new Date().toISOString()
    };
  }

  const nowIso = new Date().toISOString();
  fs.writeFileSync(STATE_PATH, JSON.stringify({ checkedAt: nowIso, sites: nextSites }, null, 2), 'utf8');

  const lines = [
    '# 官方網站 0-Token 變動監察報告',
    '',
    `- 檢查時間：${nowIso}`,
    `- 成功掃描：${okCount} / ${WATCH_SOURCES.length} 個官方頁面`,
    `- 發現新變動：${changed.length} 個商場／機構`,
    ''
  ];

  if (isBaseline) {
    lines.push('首次建立基線完成。下次執行時只會列出「真正出現新活動連結」嘅網站，無變動時唔需要開 AI 搜尋。');
  } else if (changed.length === 0) {
    lines.push('今日沒有發現官方活動頁新增項目，**無須開 AI 重掃官網（0 Token）**。');
  } else {
    lines.push('以下網站出現未收錄嘅新連結，請只針對呢幾個連結整理新增活動（寫入 `新增-YYYY-MM-DD.md`）：', '');
    for (const c of changed) {
      lines.push(`## ${c.name}`);
      for (const l of c.newLinks) {
        lines.push(`- [${l.label}](${l.url})`);
      }
      lines.push('');
    }
  }

  fs.writeFileSync(REPORT_PATH, lines.join('\n') + '\n', 'utf8');
  console.log(`Official monitor: ${okCount}/${WATCH_SOURCES.length} reachable, ${changed.length} site(s) with new links (${isBaseline ? 'baseline created' : 'diff ready'}).`);
}

main();
