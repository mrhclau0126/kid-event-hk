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
  const todayIso = new Date().toISOString().slice(0, 10);
  const activeLines = merged.events
    .filter((ev) => {
      const endDate =
        (ev.ongoingRange && ev.ongoingRange.end) ||
        (ev.dates && ev.dates.length ? ev.dates[ev.dates.length - 1] : '2099-12-31');
      return endDate >= todayIso;
    })
    .map((ev) => {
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

  // Write llms-full.txt for AI search engines (ChatGPT, Perplexity, Google AI, Claude)
  const activeEvents = merged.events.filter((ev) => {
    const endDate =
      (ev.ongoingRange && ev.ongoingRange.end) ||
      (ev.dates && ev.dates.length ? ev.dates[ev.dates.length - 1] : '2099-12-31');
    return endDate >= todayIso;
  });
  const llmsFullLines = [
    '# GO KIDS HK — Complete Active Hong Kong Family & Kids Events Index',
    '',
    `> Updated: ${merged.meta.syncedAt} | Active events: ${activeEvents.length} (Total indexed: ${merged.events.length})`,
    '> Website: https://gokids-hk.com | Calendar, 18-district map, free & rainy-day filters, MTR & parking.',
    ''
  ];
  for (const ev of activeEvents) {
    const url = `https://gokids-hk.com/event/${encodeURIComponent(ev.id)}`;
    const price = ev.isFree && !ev.isPaid ? '免費' : ev.costSummary || '見詳情';
    llmsFullLines.push(`## ${ev.title}`);
    llmsFullLines.push(`- URL: ${url}`);
    llmsFullLines.push(`- District: ${ev.district || '香港'} (${ev.region || ''}) | Fee: ${price}${ev.needsBooking ? ' | Booking required' : ''}`);
    if (ev.dateText) llmsFullLines.push(`- Dates & Times: ${ev.dateText}`);
    if (ev.location) llmsFullLines.push(`- Location: ${ev.location}`);
    if (ev.parking) llmsFullLines.push(`- Parking: ${ev.parking}`);
    if (ev.summary) llmsFullLines.push(`- Highlights: ${ev.summary}`);
    llmsFullLines.push('');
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
