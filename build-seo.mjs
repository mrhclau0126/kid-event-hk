#!/usr/bin/env node
/**
 * Generates SEO artifacts from events-data.json:
 * 1. sitemap.xml (root, EN view, /events directory, and all /event/<id> pages)
 * 2. Updates structured JSON-LD (WebSite, Organization, ItemList) and <noscript>
 *    crawlable links inside index.html between marker comments.
 *
 * Run standalone (`node build-seo.mjs`) or automatically from sync-events.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE = 'https://gokids-hk.com';

function xmlEsc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function htmlEsc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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

function eventUrl(id) {
  return `${SITE}/event/${encodeURIComponent(id)}`;
}

function placeUrl(id) {
  return `${SITE}/place/${encodeURIComponent(id)}`;
}

const HUB_PATHS = [
  '/weekend',
  '/christmas',
  '/new-year',
  '/free',
  '/indoor',
  '/outdoor',
  '/workshops',
  '/markets',
  '/meetups',
  '/culture',
  '/area/hk-island',
  '/area/kowloon',
  '/area/nt-west',
  '/area/nt-east'
];

const PLACE_HUB_PATHS = [
  '/places',
  '/indoor-playrooms',
  '/playgrounds',
  '/kite-spots',
  '/cycling',
  '/family-trails'
];

const DISTRICT_SLUGS = [
  'central-western',
  'wan-chai',
  'eastern',
  'southern',
  'yau-tsim-mong',
  'sham-shui-po',
  'kowloon-city',
  'wong-tai-sin',
  'kwun-tong',
  'kwai-tsing',
  'tsuen-wan',
  'tuen-mun',
  'yuen-long',
  'north',
  'tai-po',
  'sha-tin',
  'sai-kung',
  'islands'
];

function buildSitemap(events, places, today) {
  const urls = [
    { loc: `${SITE}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
    { loc: `${SITE}/events`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    ...PLACE_HUB_PATHS.map((p) => ({
      loc: `${SITE}${p}`,
      lastmod: today,
      changefreq: 'weekly',
      priority: '0.9'
    })),
    ...HUB_PATHS.map((p) => ({
      loc: `${SITE}${p}`,
      lastmod: today,
      changefreq: 'daily',
      priority: '0.9'
    })),
    ...DISTRICT_SLUGS.map((slug) => ({
      loc: `${SITE}/district/${slug}`,
      lastmod: today,
      changefreq: 'weekly',
      priority: '0.85'
    })),
    { loc: `${SITE}/?lang=en`, lastmod: today, changefreq: 'daily', priority: '0.8' },
    { loc: `${SITE}/about`, lastmod: today, changefreq: 'monthly', priority: '0.6' }
  ];

  // Evergreen permanent places (parks, free indoor playrooms, farms, trails)
  const seenPlaces = new Set();
  for (const p of places) {
    if (!p || !p.id || seenPlaces.has(p.id)) continue;
    seenPlaces.add(p.id);
    urls.push({
      loc: placeUrl(p.id),
      lastmod: today,
      changefreq: 'monthly',
      priority: p.starTier === 5 ? '0.85' : '0.8'
    });
  }

  // Only include active/upcoming events in sitemap.xml so crawl budget focuses on live pages.
  // Expired /event/:id URLs remain live (200 archived) for existing links but are pruned from sitemap.
  const seen = new Set();
  for (const ev of events) {
    if (!ev || !ev.id || seen.has(ev.id)) continue;
    seen.add(ev.id);
    const endIso = getEventEndIso(ev);
    if (endIso < today) continue;
    const priority = ev.scheduleType === 'dated' ? '0.8' : '0.7';
    urls.push({
      loc: eventUrl(ev.id),
      lastmod: today,
      changefreq: 'weekly',
      priority
    });
  }

  const body = urls
    .map(
      (u) =>
        `  <url>\n` +
        `    <loc>${xmlEsc(u.loc)}</loc>\n` +
        `    <lastmod>${xmlEsc(u.lastmod)}</lastmod>\n` +
        `    <changefreq>${u.changefreq}</changefreq>\n` +
        `    <priority>${u.priority}</priority>\n` +
        `  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

function buildHomepageJsonLd(events, today) {
  const active = events
    .filter((ev) => ev && ev.id && getEventEndIso(ev) >= today)
    .sort((a, b) => {
      const aDated = a.scheduleType === 'dated' ? 0 : 1;
      const bDated = b.scheduleType === 'dated' ? 0 : 1;
      if (aDated !== bDated) return aDated - bDated;
      return getEventStartIso(a, today).localeCompare(getEventStartIso(b, today));
    });

  const topEvents = active.slice(0, 30);

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE}/#organization`,
        name: 'GO KIDS HK',
        alternateName: [
          'GO KIDS Hong Kong',
          'GoKids Hong Kong',
          'GoKids HK',
          'GO KIDS HK 育兒活動集匯',
          'Go Kids',
          'GoKids',
          'Go Kids HK',
          'GO KIDS HK 香港親子活動月曆'
        ],
        url: `${SITE}/`,
        description:
          'GO KIDS HK (GO KIDS Hong Kong, gokids-hk.com) is a free, daily-updated Hong Kong family and kids events directory and weekend guide, operated by Hong Kong Misting Limited. GO KIDS HK 係每日更新嘅香港親子活動目錄及週末好去處，由香港霧業有限公司營運。',
        slogan: 'Plan less, be there more. 輕鬆計劃，把時間留給孩子。',
        email: 'hkgokids@gmail.com',
        parentOrganization: {
          '@type': 'Organization',
          name: 'Hong Kong Misting Limited',
          alternateName: '香港霧業有限公司'
        },
        sameAs: [
          'https://www.facebook.com/hkgokids',
          'https://www.instagram.com/hkgokids/',
          'https://www.threads.com/@hkgokids'
        ],
        logo: {
          '@type': 'ImageObject',
          url: `${SITE}/icon-512.png`,
          width: 512,
          height: 512
        }
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE}/#website`,
        name: 'GO KIDS HK｜香港親子活動月曆',
        alternateName: ['GO KIDS HK', 'GO KIDS Hong Kong', 'GoKids Hong Kong', 'GoKids HK'],
        url: `${SITE}/`,
        inLanguage: ['zh-HK', 'en-HK'],
        description:
          'Plan less, be there more. 輕鬆計劃，把時間留給孩子。GO KIDS HK (GO KIDS Hong Kong) at gokids-hk.com: a free Hong Kong family and kids events directory and weekend guide, updated daily. 每日更新全港最新香港親子活動及週末好去處，集合免費商場活動、市集、工作坊、見面會、長駐展覽及香港18區活動地圖，附泊車及交通資料。',
        publisher: { '@id': `${SITE}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${SITE}/?q={search_term_string}`
          },
          'query-input': 'required name=search_term_string'
        }
      },
      {
        '@type': 'ItemList',
        '@id': `${SITE}/#featured-events`,
        name: '香港最新親子活動及週末好去處',
        numberOfItems: topEvents.length,
        itemListElement: topEvents.map((ev, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: eventUrl(ev.id),
          name: ev.title,
          item: {
            '@type': 'Event',
            name: ev.title,
            url: eventUrl(ev.id),
            startDate: `${getEventStartIso(ev, today)}T10:00:00+08:00`,
            endDate: `${getEventEndIso(ev)}T20:00:00+08:00`,
            eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
            eventStatus: 'https://schema.org/EventScheduled',
            image: resolveImageUrl(ev.imageUrl),
            location: {
              '@type': 'Place',
              name: ev.location || ev.district || '香港',
              address: {
                '@type': 'PostalAddress',
                addressLocality: ev.district || 'Hong Kong',
                addressCountry: 'HK'
              }
            }
          }
        }))
      }
    ]
  };

  // Prevent </script> or <!-- injection inside JSON-LD
  const safeJson = JSON.stringify(graph, null, 2).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">\n${safeJson}\n  </script>`;
}

function buildNoscriptList(events, places, today) {
  const active = events
    .filter((ev) => ev && ev.id && getEventEndIso(ev) >= today)
    .slice(0, 80);

  const items = active
    .map((ev) => {
      const meta = [ev.district, ev.costSummary].filter(Boolean).join('，');
      const titleSafe = String(ev.title || '').replace(/[—–]/g, ' ').replace(/[·•]/g, ' ');
      const metaSafe = meta.replace(/[—–]/g, '至').replace(/[·•]/g, '，');
      return `      <li><a href="/event/${encodeURIComponent(ev.id)}">${htmlEsc(titleSafe)}</a>${metaSafe ? `（${htmlEsc(metaSafe)}）` : ''}</li>`;
    })
    .join('\n');

  const topPlaces = (Array.isArray(places) ? places : [])
    .filter((p) => p && p.id)
    .slice(0, 40)
    .map((p) => `      <li><a href="/place/${encodeURIComponent(p.id)}">${htmlEsc(p.name)}</a>${p.district ? `（${htmlEsc(p.district)}）` : ''}</li>`)
    .join('\n');

  return (
    `<noscript>\n` +
    `    <section class="noscript-directory" style="max-width:860px;margin:24px auto;padding:16px;font-family:sans-serif;line-height:1.6;">\n` +
    `      <h2>GO KIDS HK｜香港親子活動目錄（最新 ${active.length} 項）</h2>\n` +
    `      <p>每日更新香港親子活動、週末好去處、免費商場活動、工作坊、市集及展覽。<a href="/events">瀏覽完整活動目錄頁</a>｜<a href="/places">瀏覽全港 ${places.length} 個常駐公園及免費室內遊戲室</a></p>\n` +
    `      <ul>\n${items}\n      </ul>\n` +
    (topPlaces
      ? `      <h3>全港常駐公園及免費室內遊戲室精選</h3>\n` +
        `      <p><a href="/indoor-playrooms">免費室內遊戲室</a>｜<a href="/playgrounds">大型遊樂場</a>｜<a href="/kite-spots">放風箏大草地</a>｜<a href="/cycling">親子單車徑</a>｜<a href="/family-trails">親子郊遊徑</a></p>\n` +
        `      <ul>\n${topPlaces}\n      </ul>\n`
      : '') +
    `    </section>\n` +
    `  </noscript>`
  );
}

function replaceBlock(html, startMarker, endMarker, replacement) {
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return null;
  return html.slice(0, startIdx + startMarker.length) + '\n  ' + replacement + '\n  ' + html.slice(endIdx);
}

export function runSeoBuild() {
  const dataPath = path.join(__dirname, 'events-data.json');
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const events = Array.isArray(data.events) ? data.events : [];
  let places = [];
  try {
    const pData = JSON.parse(fs.readFileSync(path.join(__dirname, 'places-data.json'), 'utf8'));
    places = Array.isArray(pData.places) ? pData.places : [];
  } catch (_) {
    places = [];
  }
  const today = getTodayHkIso();

  // 1. Write sitemap.xml
  const sitemapXml = buildSitemap(events, places, today);
  fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), sitemapXml, 'utf8');

  // 2. Update index.html markers if present
  const indexPath = path.join(__dirname, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');
  let changed = false;

  const updatedJsonLd = replaceBlock(
    html,
    '<!-- SEO-JSONLD-START -->',
    '<!-- SEO-JSONLD-END -->',
    buildHomepageJsonLd(events, today)
  );
  if (updatedJsonLd !== null) {
    html = updatedJsonLd;
    changed = true;
  }

  const updatedNoscript = replaceBlock(
    html,
    '<!-- SEO-NOSCRIPT-START -->',
    '<!-- SEO-NOSCRIPT-END -->',
    buildNoscriptList(events, places, today)
  );
  if (updatedNoscript !== null) {
    html = updatedNoscript;
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(indexPath, html, 'utf8');
  }

  const activeCount = events.filter((ev) => ev && ev.id && getEventEndIso(ev) >= today).length;
  const totalUrls = (sitemapXml.match(/<loc>/g) || []).length;
  console.log(`SEO built: sitemap.xml (${totalUrls} URLs: ${activeCount} active events + ${places.length} permanent places + 18 districts + hubs) + index.html structured data.`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  runSeoBuild();
}
