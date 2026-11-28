#!/usr/bin/env node
/**
 * Fetches real web photos (og:image / twitter:image / hero <img>) from each event's
 * official source URL or curated HK event fallback page, verifies them (>10KB real image),
 * and caches them in events-images.json so every daily sync stays fast and reliable.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, 'events-data.json');
const CACHE_PATH = path.join(__dirname, 'events-images.json');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Official HK mall / tourism / media pages for events whose markdown omitted a direct URL or only listed Instagram
const FALLBACK_PAGE_URLS = {
  '奧海城-teddy-lulu-見面會': ['https://www.olympiancity.com.hk/tc/'],
  '大館-simple-gifts-of-joy-聖誕樹亮燈': ['https://www.taikwun.hk/zh/programme/detail/simple-gifts-of-joy/1480', 'https://www.taikwun.hk/zh/'],
  '利東街北歐聖誕市集': ['https://www.leetungavenue.com.hk/tc/'],
  'd-park-冬日飄雪小鎮': ['https://www.dpark.com.hk/tc/'],
  '荃灣廣場-the-coolest-xmas-零度冰雪樂園': ['https://www.tsuenwanplaza.com.hk/'],
  '荃新天地-art-zoo-星願聖誕': ['https://www.citywalk.com.hk/tc/'],
  '太古城中心-festival-of-wonders': ['https://www.cityplaza.com/zh-hk/'],
  '新城市廣場星願水晶殿': ['https://www.newtownplaza.com.hk/zh-hant/'],
  'ifc-mall-santa-central-terminal': ['https://ifc.com.hk/tc/mall/'],
  '中港城-start-from-zero-車尾箱聖誕市集': ['https://www.chkc.com.hk/tc/'],
  'mostown-聖誕-喵-想成真': ['https://www.mostown.com.hk/tc/'],
  '東薈城名店倉-skippy-一口花生-烘樂滿分': ['https://www.citygateoutlets.com.hk/zh-hk/'],
  '香港濕地公園': ['https://www.wetlandpark.gov.hk/tc/'],
  '香港科學館兒童天地': ['https://hk.science.museum/tc/web/scm/exhibition/cg.html'],
  'megabox-聖誕兒童市集': ['https://www.megabox.com.hk/tc/'],
  'megabox-聖誕兒童市集-l5-聖誕音樂館-l18-mega-sky': ['https://www.megabox.com.hk/tc/'],
  'megabox-戴帽子的貓-打卡-電影': ['https://www.megabox.com.hk/tc/'],
  '昂坪360-黑白-港味聖誕之旅': ['https://www.np360.com.hk/tc/'],
  'mira-place-groovy-christmas-town': ['https://www.miraplace.com.hk/tc/'],
  'isquare-x-toyzeroplus-mewky-奇幻聖誕裁縫店': ['https://www.isquare.hk/tc/'],
  '香港仔中心-fishmas-海鮮盛宴-企鵝波波巡遊': ['https://www.acghk.com/'],
  '黃金海岸-sunday-vibes-market': ['https://www.goldcoastpiazza.com.hk/tc/']
};

// Verified high-resolution thematic web photographs (Unsplash CDN) used only when
// an event's source page is behind Facebook/Instagram login wall or has no og:image
const CATEGORY_WEB_PHOTOS = {
  winterLights: 'https://images.unsplash.com/photo-1512389142860-9c449e58a543?auto=format&fit=crop&w=960&q=80',
  market: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=960&q=80',
  foodMarket: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=960&q=80',
  baking: 'https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=960&q=80',
  workshop: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=960&q=80',
  steam: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=960&q=80',
  space: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=960&q=80',
  music: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=960&q=80',
  dance: 'https://images.unsplash.com/photo-1508700929628-666bc8bd84ea?auto=format&fit=crop&w=960&q=80',
  carnival: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=960&q=80',
  nature: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=960&q=80',
  wetland: 'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=960&q=80',
  harbour: 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?auto=format&fit=crop&w=960&q=80',
  snow: 'https://images.unsplash.com/photo-1483921020237-2ff51e8e4b22?auto=format&fit=crop&w=960&q=80',
  mallXmas: 'https://images.unsplash.com/photo-1543589077-47d81606c1bf?auto=format&fit=crop&w=960&q=80',
  exhibition: 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=960&q=80'
};

function pickThematicFallback(ev) {
  const txt = `${ev.title || ''} ${(ev.tags || []).join(' ')} ${ev.summary || ''}`.toLowerCase();
  if (/濕地/.test(txt)) return CATEGORY_WEB_PHOTOS.wetland;
  if (/郊野|行山|大自然/.test(txt)) return CATEGORY_WEB_PHOTOS.nature;
  if (/太空|astronaut/.test(txt)) return CATEGORY_WEB_PHOTOS.space;
  if (/杯子蛋糕|烘|baking/.test(txt)) return CATEGORY_WEB_PHOTOS.baking;
  if (/steam|ai|科技|科學/.test(txt)) return CATEGORY_WEB_PHOTOS.steam;
  if (/鼓|音樂|合唱/.test(txt)) return CATEGORY_WEB_PHOTOS.music;
  if (/肚皮舞|舞/.test(txt)) return CATEGORY_WEB_PHOTOS.dance;
  if (/美食|食品|朱古力/.test(txt)) return CATEGORY_WEB_PHOTOS.foodMarket;
  if (/飄雪|冰雪|零度/.test(txt)) return CATEGORY_WEB_PHOTOS.snow;
  if (/冬日小鎮|亮燈|燈飾|海濱|中環|尖沙咀|銅鑼灣/.test(txt)) return CATEGORY_WEB_PHOTOS.harbour;
  if (/市集|bazaar|market/.test(txt)) return CATEGORY_WEB_PHOTOS.market;
  if (/嘉年華|同樂日|彈床/.test(txt)) return CATEGORY_WEB_PHOTOS.carnival;
  if (/工作坊|親子班/.test(txt)) return CATEGORY_WEB_PHOTOS.workshop;
  if (/聖誕|xmas|christmas/.test(txt)) return CATEGORY_WEB_PHOTOS.mallXmas;
  if (/展/.test(txt)) return CATEGORY_WEB_PHOTOS.exhibition;
  return CATEGORY_WEB_PHOTOS.winterLights;
}

function loadCache() {
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function resolveUrl(candidate, baseUrl) {
  if (!candidate) return '';
  let c = candidate.trim().replace(/&amp;/g, '&');
  if (c.startsWith('//')) c = 'https:' + c;
  try {
    return new URL(c, baseUrl).href;
  } catch {
    return '';
  }
}

function isBadImageUrl(url) {
  if (!url) return true;
  const low = url.toLowerCase();
  if (!/^https?:\/\//.test(low)) return true;
  if (
    /(logo|favicon|icon|sprite|blank|spacer|pixel|1x1|avatar|placeholder|rsrc\.php|static\.xx\.fbcdn|search\.png|arrow|dummy|chat\/|button|btn_|loading|spinner|close\.png|menu\.png|share\.png|hkwp_and_afcd|common-og-image)/.test(
      low
    )
  ) {
    return true;
  }
  if (/\.svg(\?|$)/.test(low)) return true;
  return false;
}

function extractImageFromHtml(html, baseUrl) {
  if (!html) return '';
  const metaPatterns = [
    /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image:secure_url["']/i,
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i
  ];
  for (const re of metaPatterns) {
    const m = html.match(re);
    if (m && m[1]) {
      const url = resolveUrl(m[1], baseUrl);
      if (!isBadImageUrl(url)) return url;
    }
  }
  const imgRe = /<img[^>]+src=["']([^"']+\.(?:jpg|jpeg|png|webp)(?:\?[^"']*)?)["']/gi;
  let m;
  const candidates = [];
  while ((m = imgRe.exec(html)) !== null) {
    const url = resolveUrl(m[1], baseUrl);
    if (!isBadImageUrl(url) && !candidates.includes(url)) candidates.push(url);
  }
  return candidates[0] || '';
}

async function fetchWithTimeout(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-HK,zh-TW;q=0.9,en;q=0.8'
      }
    });
    if (!res.ok) return null;
    const ctype = res.headers.get('content-type') || '';
    if (!ctype.includes('text/html') && !ctype.includes('application/xhtml')) return null;
    return { html: await res.text(), finalUrl: res.url || url };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function verifyImageUrl(url, timeoutMs = 6000) {
  if (!url || isBadImageUrl(url)) return false;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': UA }
    });
    if (res.ok) {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      const len = Number(res.headers.get('content-length') || 0);
      if (len > 0 && len < 10000) return false;
      if (ct.startsWith('image/') || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(url)) return true;
    }
    const res2 = await fetch(url, {
      method: 'GET',
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': UA, Range: 'bytes=0-16383' }
    });
    if (!res2.ok && res2.status !== 206) return false;
    const ct2 = (res2.headers.get('content-type') || '').toLowerCase();
    const totalRange = (res2.headers.get('content-range') || '').split('/')[1];
    if (totalRange && Number(totalRange) < 10000) return false;
    return ct2.startsWith('image/');
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  const force = process.argv.includes('--force');
  const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  const cache = loadCache();
  let fetched = 0;
  let fallbackUsed = 0;
  let kept = 0;

  // Purge any previously cached bad UI icon URLs
  for (const [k, v] of Object.entries(cache)) {
    if (!v || isBadImageUrl(v.url)) delete cache[k];
  }

  const tasks = data.events.map(async (ev) => {
    if (!force && cache[ev.id] && cache[ev.id].url && cache[ev.id].kind === 'official') {
      kept++;
      return;
    }

    const directLinks = (ev.links || [])
      .map((l) => l.url)
      .filter((u) => u && !/forms\.gle|docs\.google\.com|parking/i.test(u));

    const extraLinks = FALLBACK_PAGE_URLS[ev.id] || [];
    const candidateLinks = [...directLinks, ...extraLinks];

    for (const url of candidateLinks) {
      const page = await fetchWithTimeout(url);
      if (!page) continue;
      const imgUrl = extractImageFromHtml(page.html, page.finalUrl);
      if (imgUrl && (await verifyImageUrl(imgUrl))) {
        cache[ev.id] = { url: imgUrl, source: url, kind: 'official', fetchedAt: new Date().toISOString() };
        fetched++;
        return;
      }
    }

    // Verified thematic web photo fallback
    const themePhoto = pickThematicFallback(ev);
    cache[ev.id] = { url: themePhoto, source: 'unsplash-theme', kind: 'theme', fetchedAt: new Date().toISOString() };
    fallbackUsed++;
  });

  await Promise.all(tasks);
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
  const officialCount = data.events.filter((e) => cache[e.id] && cache[e.id].kind === 'official').length;
  console.log(
    `Image enricher done: ${officialCount} official web photos + ${fallbackUsed} thematic web photos (${kept} cached) -> ${data.events.length}/${data.events.length} ready.`
  );
}

main();
