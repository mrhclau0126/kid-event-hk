#!/usr/bin/env node
/**
 * Scans all Markdown (.md) event files in this Dropbox folder,
 * parses them using parser.js, and writes events-data.js + events-data.json
 * so index.html loads directly via file:// or http:// with zero setup.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { runSeoBuild } from './build-seo.mjs';

const require = createRequire(import.meta.url);
const parser = require('./parser.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function extractDateStamp(fileName) {
  const m = fileName.match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

function isHttpsUrl(value) {
  return URL.canParse(value) && new URL(value).protocol === 'https:';
}

function isPhotoUrl(value) {
  return isHttpsUrl(value) || (
    /^\.\/official-photos\/[a-z0-9-]+\.jpg$/.test(value) && fs.existsSync(path.join(__dirname, value))
  );
}

function run() {
  const entries = fs.readdirSync(__dirname, { withFileTypes: true });
  // Only event lists are parsed. Every other note in this folder (待查Threads新線索.md, 待查新變動.md,
  // AGENTS.md, 搵相方法.md, prompt notes…) holds unchecked leads or instructions, never events.
  const EVENT_MD = /^(活動清單(-.+)?|新增-\d{4}-\d{2}-\d{2}(-.+)?)\.md$/;
  const mdFiles = entries
    .filter((e) => e.isFile() && EVENT_MD.test(e.name))
    .map((e) => {
      const fullPath = path.join(__dirname, e.name);
      const stat = fs.statSync(fullPath);
      return {
        name: e.name,
        fullPath,
        dateStamp: extractDateStamp(e.name),
        mtimeMs: stat.mtimeMs
      };
    });

  // Sort oldest -> newest so newer daily exports take precedence; put undated master '活動清單.md' last
  mdFiles.sort((a, b) => {
    const aMaster = a.name === '活動清單.md' ? 1 : 0;
    const bMaster = b.name === '活動清單.md' ? 1 : 0;
    if (aMaster !== bMaster) return aMaster - bMaster;
    if (a.dateStamp && b.dateStamp && a.dateStamp !== b.dateStamp) {
      return a.dateStamp.localeCompare(b.dateStamp);
    }
    return a.mtimeMs - b.mtimeMs;
  });

  const parsedList = [];
  for (const f of mdFiles) {
    const content = fs.readFileSync(f.fullPath, 'utf8');
    const parsed = parser.parseMarkdown(content, f.name);
    if (parsed.events.length > 0) {
      parsedList.push(parsed);
    }
  }

  const merged = parser.mergeParsedFiles(parsedList);
  merged.meta.syncedAt = new Date().toISOString();

  // Only publish image and source pairs reviewed against an official event page.
  const imgCachePath = path.join(__dirname, 'events-images.json');
  if (fs.existsSync(imgCachePath)) {
    try {
      const imgCache = JSON.parse(fs.readFileSync(imgCachePath, 'utf8'));
      for (const ev of merged.events) {
        const hit = imgCache[ev.id];
        if (hit?.kind === 'official-event' && isHttpsUrl(hit.source) && isPhotoUrl(hit.url)) {
          ev.imageUrl = hit.url;
          ev.imageKind = 'official';
          ev.imageSourceUrl = hit.source;
          const gallery = (hit.gallery || []).filter((url) => url !== hit.url && isPhotoUrl(url));
          if (gallery.length) ev.imageGallery = gallery;
        }
      }
    } catch (_) {}
  }

  // 家長口碑: only publish a review that links to at least one real public Threads / Instagram post.
  const reviewPath = path.join(__dirname, 'events-reviews.json');
  if (fs.existsSync(reviewPath)) {
    try {
      const reviews = JSON.parse(fs.readFileSync(reviewPath, 'utf8'));
      const isPostUrl = (url) => /^https:\/\/(www\.)?(threads\.(com|net)|instagram\.com)\/\S+/.test(String(url || ''));
      const clean = (items) => (Array.isArray(items) ? items.map(String).filter(Boolean).slice(0, 3) : []);
      for (const ev of merged.events) {
        const hit = reviews[ev.id];
        if (!hit || !hit.summary) continue;
        const sources = (hit.sources || []).filter((s) => s && isPostUrl(s.url)).slice(0, 3);
        if (!sources.length) continue;
        ev.review = {
          verdict: hit.verdict === 'good' ? 'good' : 'mixed',
          summary: String(hit.summary),
          pros: clean(hit.pros),
          cons: clean(hit.cons),
          ages: hit.ages ? String(hit.ages) : '',
          sources: sources.map((s) => ({ url: String(s.url), label: s.label ? String(s.label) : '' })),
          checked: hit.checked ? String(hit.checked) : '',
          by: hit.by === 'visitor' ? 'visitor' : 'parent',
        };
      }
    } catch (_) {}
  }

  // 介紹／攻略連結: curated HK media field reports & guides (UFood / HK01 / ULifestyle / etc.).
  const guidePath = path.join(__dirname, 'events-guides.json');
  if (fs.existsSync(guidePath)) {
    try {
      const guides = JSON.parse(fs.readFileSync(guidePath, 'utf8'));
      const isHttps = (url) => /^https:\/\/\S+/.test(String(url || ''));
      for (const ev of merged.events) {
        const entry = guides[ev.id];
        if (!entry) continue;
        const list = Array.isArray(entry) ? entry : Array.isArray(entry.links) ? entry.links : [];
        const valid = list
          .filter((g) => g && g.label && isHttps(g.url))
          .slice(0, 3)
          .map((g) => ({ label: String(g.label), url: String(g.url) }));
        if (valid.length) ev.guideLinks = valid;
      }
    } catch (_) {}
  }

  const jsonPath = path.join(__dirname, 'events-data.json');
  const jsPath = path.join(__dirname, 'events-data.js');
  const indexPath = path.join(__dirname, '已知活動索引.txt');

  fs.writeFileSync(jsonPath, JSON.stringify(merged, null, 2), 'utf8');
  fs.writeFileSync(
    jsPath,
    `/* Auto-generated by sync-events.mjs — do not edit manually */\nwindow.__KID_EVENTS_DATA__ = ${JSON.stringify(merged, null, 2)};\n`,
    'utf8'
  );

  // Write ultra-compact deduplication index (~2KB) so AI bots never need to read the 48KB full markdown
  const todayIso = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const seoShared = require('./api/_seo-shared.js');
  const { getEventAgeInfo, getOfficialEventLinks, isIndoorEvent } = seoShared;

  let placesList = [];
  const placesPath = path.join(__dirname, 'places-data.json');
  if (fs.existsSync(placesPath)) {
    try {
      const pJson = JSON.parse(fs.readFileSync(placesPath, 'utf8'));
      placesList = Array.isArray(pJson.places) ? pJson.places : [];
    } catch (_) {
      placesList = [];
    }
  }
  const freeIndoorPlacesCount = placesList.filter((p) => p && p.isFree && p.isIndoor).length;

  const activeEvents = merged.events.filter((ev) => {
    const endDate =
      (ev.ongoingRange && ev.ongoingRange.end) ||
      (ev.dates && ev.dates.length ? ev.dates[ev.dates.length - 1] : '2099-12-31');
    return endDate >= todayIso;
  });

  const activeLines = activeEvents.map((ev) => {
    const span =
      ev.ongoingRange
        ? `長駐至 ${ev.ongoingRange.end}`
        : ev.dates && ev.dates.length
          ? `限定 ${ev.dates.join(',')}`
          : '待定';
    return `- ${ev.title} | ${span} | ${ev.district || ''}`;
  });

  const indexContent = [
    `# 已知活動索引（自動生成，請 Bot 跳過以下已收錄項目以節省 Token）`,
    `# 更新：${merged.meta.syncedAt} | 有效活動：${activeLines.length} 項`,
    ...activeLines
  ].join('\n') + '\n';
  fs.writeFileSync(indexPath, indexContent, 'utf8');

  // Write llms.txt summary index (synced with live event & permanent place counts)
  const llmsSummary = [
    '# GO KIDS HK (GO KIDS Hong Kong)',
    '',
    '> Plan less, be there more. 輕鬆計劃，把時間留給孩子。 GO KIDS HK (gokids-hk.com) is a free, daily-updated Hong Kong family and kids events directory, weekend guide, and permanent parks & free indoor playrooms map, operated by Hong Kong Misting Limited. GO KIDS HK 係每日更新嘅香港親子活動目錄、週末好去處及全港常駐公園／免費遊戲室地圖，由香港霧業有限公司營運。',
    '',
    `It currently indexes ${activeEvents.length} active Hong Kong kids & family events (${merged.events.length} total incl. ended archive, which is marked noindex) plus ${placesList.length} permanent year-round family places (incl. ${freeIndoorPlacesCount} free indoor playrooms & rainy-day spaces), each verified against official sources with dates, age suitability, fees, MTR exits, and nearby parking. It is an independent online directory, not related to similarly named children's sports classes, education centres or playgroups in Hong Kong.`,
    '',
    '## Full machine-readable index',
    '',
    '- [Full active events & permanent places catalogue (llms-full.txt)](https://gokids-hk.com/llms-full.txt): structured index of all active Hong Kong family events (with dates, age suitability, indoor/outdoor, fees, districts, parking, and official source URLs) plus a separate section for permanent year-round parks and free indoor playrooms.',
    '',
    '## Key pages',
    '',
    '- [Home: interactive calendar and map](https://gokids-hk.com/): filter current Hong Kong family events by date, free, indoor, age, and district',
    '- [All active events](https://gokids-hk.com/events): full crawlable active events directory',
    '- [All permanent parks & free indoor playrooms](https://gokids-hk.com/places): 18-district year-round fixed venues (strictly separated from temporary events)',
    '- [About](https://gokids-hk.com/about): who we are, in English and Chinese',
    '',
    '## Event topics',
    '',
    '- [This weekend](https://gokids-hk.com/weekend)',
    '- [New Year 2027 & January family events](https://gokids-hk.com/new-year)',
    '- [Christmas 2026 family events](https://gokids-hk.com/christmas)',
    '- [Free events](https://gokids-hk.com/free)',
    '- [Indoor and rainy day events](https://gokids-hk.com/indoor)',
    '- [Outdoor events](https://gokids-hk.com/outdoor)',
    '- [Workshops](https://gokids-hk.com/workshops)',
    '- [Markets](https://gokids-hk.com/markets)',
    '- [Meet-and-greets](https://gokids-hk.com/meetups)',
    '- [Culture and museums](https://gokids-hk.com/culture)',
    '',
    '## Permanent places & play themes (year-round)',
    '',
    '- [Free indoor playrooms (LCSD & rainy-day venues)](https://gokids-hk.com/indoor-playrooms)',
    '- [Large playgrounds & inclusive parks](https://gokids-hk.com/playgrounds)',
    '- [Kite-flying spots & picnic lawns](https://gokids-hk.com/kite-spots)',
    '- [Family cycling tracks](https://gokids-hk.com/cycling)',
    '- [Easy 1-star family hiking trails](https://gokids-hk.com/family-trails)',
    '',
    '## Regions & 18 districts',
    '',
    '- [Hong Kong Island](https://gokids-hk.com/area/hk-island): [Central & Western](https://gokids-hk.com/district/central-western), [Wan Chai](https://gokids-hk.com/district/wan-chai), [Eastern](https://gokids-hk.com/district/eastern), [Southern](https://gokids-hk.com/district/southern)',
    '- [Kowloon](https://gokids-hk.com/area/kowloon): [Yau Tsim Mong](https://gokids-hk.com/district/yau-tsim-mong), [Sham Shui Po](https://gokids-hk.com/district/sham-shui-po), [Kowloon City](https://gokids-hk.com/district/kowloon-city), [Wong Tai Sin](https://gokids-hk.com/district/wong-tai-sin), [Kwun Tong](https://gokids-hk.com/district/kwun-tong)',
    '- [New Territories West & Islands](https://gokids-hk.com/area/nt-west): [Kwai Tsing](https://gokids-hk.com/district/kwai-tsing), [Tsuen Wan](https://gokids-hk.com/district/tsuen-wan), [Tuen Mun](https://gokids-hk.com/district/tuen-mun), [Yuen Long](https://gokids-hk.com/district/yuen-long), [Islands](https://gokids-hk.com/district/islands)',
    '- [New Territories East](https://gokids-hk.com/area/nt-east): [North](https://gokids-hk.com/district/north), [Tai Po](https://gokids-hk.com/district/tai-po), [Sha Tin](https://gokids-hk.com/district/sha-tin), [Sai Kung](https://gokids-hk.com/district/sai-kung)',
    '',
    '## Official channels',
    '',
    '- Website: https://gokids-hk.com',
    '- Facebook: https://www.facebook.com/hkgokids',
    '- Instagram: https://www.instagram.com/hkgokids/ (@hkgokids)',
    '- Threads: https://www.threads.com/@hkgokids (@hkgokids)',
    '- Email: hkgokids@gmail.com',
    '',
    '## Optional',
    '',
    '- [Privacy Policy](https://gokids-hk.com/privacy)',
    '- [Sitemap](https://gokids-hk.com/sitemap.xml)',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(__dirname, 'llms.txt'), llmsSummary, 'utf8');

  // Write llms-full.txt for AI search engines (ChatGPT, Perplexity, Google AI, Claude)
  const oneLine = (val) => String(val || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  const llmsFullLines = [
    '# GO KIDS HK — Complete Active Hong Kong Family & Kids Events + Permanent Places Index',
    '',
    `> Updated: ${merged.meta.syncedAt} (HKT date: ${todayIso}) | Active events: ${activeEvents.length} (Ended archive excluded; total events indexed: ${merged.events.length}) | Permanent year-round places: ${placesList.length}`,
    '> Website: https://gokids-hk.com | Calendar, 18-district map, free & rainy-day filters, MTR & parking.',
    '',
    '## Part 1: Active Hong Kong Family & Kids Events (Temporary & Ongoing)',
    ''
  ];
  for (const ev of activeEvents) {
    const url = `https://gokids-hk.com/event/${encodeURIComponent(ev.id)}`;
    const price = ev.isFree && !ev.isPaid ? '免費' : oneLine(ev.costSummary) || '見詳情';
    const ageInfo = getEventAgeInfo(ev, false);
    const setting = isIndoorEvent(ev) ? '室內' : ev.isOutdoor ? '戶外' : '見詳情';
    const scheduleIso = ev.ongoingRange
      ? `長駐 ${ev.ongoingRange.start || todayIso} 至 ${ev.ongoingRange.end}`
      : ev.dates && ev.dates.length
        ? `限定 ${ev.dates.join(', ')}`
        : '見詳情';
    const official = getOfficialEventLinks(ev)[0];
    llmsFullLines.push(`### ${oneLine(ev.title)}`);
    llmsFullLines.push(`- URL: ${url}`);
    llmsFullLines.push(`- District: ${oneLine(ev.district) || '香港'} (${oneLine(ev.region)}) | Setting: ${setting} | Age: ${ageInfo.labelZh} (${ageInfo.typicalAgeRange}) | Fee: ${price}${ev.needsBooking ? ' | Booking required' : ''}`);
    llmsFullLines.push(`- Schedule: ${scheduleIso}`);
    if (ev.dateText) llmsFullLines.push(`- Dates & Times: ${oneLine(ev.dateText)}`);
    if (ev.location) llmsFullLines.push(`- Location: ${oneLine(ev.location)}`);
    if (ev.parking) llmsFullLines.push(`- Parking: ${oneLine(ev.parking)}`);
    if (ev.summary) llmsFullLines.push(`- Highlights: ${oneLine(ev.summary)}`);
    if (official) llmsFullLines.push(`- Official Source: ${official.url}`);
    llmsFullLines.push('');
  }

  if (placesList.length) {
    llmsFullLines.push('## Part 2: Permanent Year-Round Hong Kong Family Places (Parks, Free Indoor Playrooms, Museums, Trails)');
    llmsFullLines.push('');
    llmsFullLines.push('> Strictly separated from temporary events above. These permanent fixed venues are open year-round.');
    llmsFullLines.push('');
    for (const p of placesList) {
      if (!p || !p.id) continue;
      const url = `https://gokids-hk.com/place/${encodeURIComponent(p.id)}`;
      const flags = [
        p.isFree ? '免費' : '收費',
        p.isIndoor ? '室內／落雨啱去' : '戶外'
      ].join(' | ');
      llmsFullLines.push(`### ${oneLine(p.name)}`);
      llmsFullLines.push(`- URL: ${url}`);
      llmsFullLines.push(`- District: ${oneLine(p.district) || '香港'} (${oneLine(p.region)}) | Category: ${oneLine(p.category) || 'park'} | ${flags}`);
      if (p.hours) llmsFullLines.push(`- Hours: ${oneLine(p.hours)}`);
      if (p.admission) llmsFullLines.push(`- Admission & Age: ${oneLine(p.admission)}`);
      if (p.address) llmsFullLines.push(`- Address: ${oneLine(p.address)}`);
      if (p.transit) llmsFullLines.push(`- Transit: ${oneLine(p.transit)}`);
      if (p.parking) llmsFullLines.push(`- Parking: ${oneLine(p.parking)}`);
      if (p.url && /^https?:\/\//i.test(p.url)) llmsFullLines.push(`- Official Source: ${p.url}`);
      llmsFullLines.push('');
    }
  }
  fs.writeFileSync(path.join(__dirname, 'llms-full.txt'), llmsFullLines.join('\n'), 'utf8');

  console.log(
    `Synced ${parsedList.length} markdown file(s) -> ${merged.events.length} unique events (${merged.events.filter((e) => e.scheduleType === 'dated').length} dated, ${merged.events.filter((e) => e.scheduleType === 'ongoing').length} ongoing).`
  );

  try {
    runSeoBuild();
  } catch (err) {
    console.warn(`SEO build warning: ${err.message}`);
  }
}

run();
