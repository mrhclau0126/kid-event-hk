// Server-rendered SEO directory of all active Hong Kong kids events: /events -> /api/events-index
// Gives search engines a fast, complete crawlable hub linking to every /event/<id> page.
const {
  SITE,
  data,
  esc,
  copyEsc,
  safeJsonLd,
  getTodayHkIso,
  getEventEndIso,
  getEventStartIso,
  getEventAgeInfo,
  isIndoorEvent,
  localizeEvent,
  trimDesc,
  renderHubNav,
  renderInstallBar,
  SHARED_CSS
} = require('./_seo-shared');

module.exports = (req, res) => {
  const isEn = req.query.lang === 'en';
  const today = getTodayHkIso();
  const all = Array.isArray(data.events) ? data.events : [];

  const active = all.filter((ev) => ev && ev.id && getEventEndIso(ev) >= today);
  const limited = active
    .filter((ev) => ev.scheduleType === 'dated')
    .sort((a, b) => getEventStartIso(a, today).localeCompare(getEventStartIso(b, today)));
  const ongoing = active
    .filter((ev) => ev.scheduleType !== 'dated')
    .sort((a, b) => getEventEndIso(a).localeCompare(getEventEndIso(b)));

  const canonicalUrl = isEn ? `${SITE}/events?lang=en` : `${SITE}/events`;
  const pageTitle = isEn
    ? 'Hong Kong Kids & Family Events Directory | Weekend Picks & Free Activities | GO KIDS HK'
    : '香港親子活動總覽目錄｜最新週末好去處、免費商場活動、工作坊、展覽｜GO KIDS HK';
  const metaDesc = isEn
    ? `Browse ${active.length} curated Hong Kong kids and family events (${limited.length} limited-date sessions, ${ongoing.length} ongoing exhibitions), complete with dates, locations, parking and official links.`
    : `GO KIDS HK 整理全港最新 ${active.length} 個香港親子活動及週末好去處，包括 ${limited.length} 個限定場次（市集、見面會、工作坊、嘉年華）及 ${ongoing.length} 個長駐展覽，附泊車及官方連結。`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: pageTitle,
    description: metaDesc,
    url: canonicalUrl,
    inLanguage: isEn ? 'en-HK' : 'zh-HK',
    ...(data && data.meta && data.meta.syncedAt ? { dateModified: data.meta.syncedAt } : {}),
    publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'GO KIDS HK', url: `${SITE}/` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: active.length,
      itemListElement: [...limited, ...ongoing].slice(0, 60).map((ev, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${SITE}/event/${encodeURIComponent(ev.id)}`,
        name: localizeEvent(ev, isEn).title
      }))
    }
  };

  function renderCards(list) {
    return list
      .map((raw) => {
        const ev = localizeEvent(raw, isEn);
        const ageInfo = getEventAgeInfo(raw, isEn);
        const href = `/event/${encodeURIComponent(raw.id)}${isEn ? '?lang=en' : ''}`;
        const meta = [raw.district, ev.costSummary, ageInfo.label].filter(Boolean).join(isEn ? ' · ' : '，');
        return `<a class="event-card" href="${href}">
          <div class="badges">
            <span class="badge ${raw.scheduleType === 'dated' ? 'badge-limited' : 'badge-ongoing'}">${raw.scheduleType === 'dated' ? (isEn ? 'Limited' : '限定') : isEn ? 'Ongoing' : '長駐'}</span>
            ${raw.isFree ? `<span class="badge badge-free">${isEn ? 'Free' : '免費'}</span>` : ''}
            ${isIndoorEvent(raw) ? `<span class="badge">${isEn ? 'Indoor' : '室內'}</span>` : ''}
          </div>
          <span class="event-card-title">${copyEsc(ev.title)}</span>
          <span class="event-card-meta">${isEn ? esc(meta) : copyEsc(meta)}</span>
          <p class="event-card-summary">${copyEsc(trimDesc(String(ev.dateText || ev.summary || '').split(/[。；]/)[0], 72))}</p>
        </a>`;
      })
      .join('');
  }

  const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en-HK' : 'zh-HK'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  <link rel="alternate" hreflang="zh-HK" href="${SITE}/events">
  <link rel="alternate" hreflang="en-HK" href="${SITE}/events?lang=en">
  <link rel="alternate" hreflang="x-default" href="${SITE}/events">
  <link rel="alternate" type="text/markdown" title="GO KIDS HK LLMs Index" href="${SITE}/llms.txt">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="GO KIDS HK">
  <meta property="og:locale" content="${isEn ? 'en_HK' : 'zh_HK'}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <meta property="og:title" content="${esc(pageTitle)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:image" content="${SITE}/og-share.jpg?v=3">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#f8f4ea">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=3">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+HK:wght@400;500;600;700&family=Nunito:wght@500;600;700&display=swap" rel="stylesheet">
  <script type="application/ld+json">
${safeJsonLd(jsonLd)}
  </script>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="${isEn ? '/?lang=en' : '/'}">
        <img src="/logo-transparent.png?v=2" alt="GO KIDS HK" width="40" height="43">
        <div>
          <div class="brand-name">GO KIDS HK</div>
          <div class="brand-sub">${isEn ? 'Hong Kong Family Events Calendar' : '香港親子活動月曆'}</div>
        </div>
      </a>
      <nav class="top-links" aria-label="${isEn ? 'Navigation' : '主要導覽'}">
        <a class="nav-link" href="${isEn ? '/places?lang=en' : '/places'}">${isEn ? 'Parks & Places' : '常駐好去處'}</a>
        <a class="nav-link" href="${isEn ? '/?view=map&lang=en' : '/?view=map'}">${isEn ? 'Map' : '活動地圖'}</a>
        <a class="nav-link" href="${isEn ? '/events' : '/events?lang=en'}">${isEn ? '中文' : 'EN'}</a>
        <a class="nav-link nav-link-primary" href="${isEn ? '/?lang=en' : '/'}">${isEn ? 'Interactive Calendar' : '打開互動月曆'}</a>
      </nav>
    </div>
  </header>

  <main class="wrap">
    ${renderHubNav('/events', isEn)}
    <div class="card">
      <h1>${isEn ? 'Hong Kong Kids & Family Events Directory' : '香港親子活動總覽目錄'}</h1>
      <p>${esc(metaDesc)}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${isEn ? '/?lang=en' : '/'}">${isEn ? 'Open Calendar View' : '打開互動月曆（按日篩選／收藏）'}</a>
        <a class="btn" href="${isEn ? '/?view=map&lang=en' : '/?view=map'}">${isEn ? 'Browse 18-District Map' : '按區域睇香港活動地圖'}</a>
      </div>
    </div>

    <section aria-labelledby="limitedHeading">
      <h2 class="section-title" id="limitedHeading">${isEn ? `Limited-Date Kids Events (${limited.length})` : `限定親子活動・週末精選（${limited.length} 項）`}</h2>
      <div class="event-grid">${renderCards(limited)}</div>
    </section>

    <section aria-labelledby="ongoingHeading">
      <h2 class="section-title" id="ongoingHeading">${isEn ? `Ongoing Exhibitions & Mall Events (${ongoing.length})` : `長駐親子展覽及商場活動（${ongoing.length} 項）`}</h2>
      <div class="event-grid">${renderCards(ongoing)}</div>
    </section>
  </main>

  <footer class="site-footer">
    <span>GO KIDS HK｜${isEn ? 'Updated daily with Hong Kong family & kids events' : '每日更新全港最新香港親子活動、週末好去處、免費展覽及泊車資訊'}</span>
    <span class="footer-links"><a href="/">主頁月曆</a><a href="/places">常駐好去處</a><a href="/indoor-playrooms">免費室內遊戲室</a><a href="/?view=weekends">週末精選</a><a href="/?view=map">活動地圖</a></span>
    <span class="footer-operator">© Go Kids HK · Operated by Hong Kong Misting Limited・<a href="/about">About 關於我們</a>・<a href="/privacy">Privacy</a>・<a href="/llms.txt">LLMs.txt</a></span>
  </footer>
  ${renderInstallBar(isEn)}
</body>
</html>`;

  res.status(200);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
  res.send(html);
};
