// Server-rendered Topic & Regional SEO landing pages:
// /weekend, /christmas, /free, /indoor, /outdoor, /workshops, /markets, /meetups, /culture,
// /area/hk-island, /area/kowloon, /area/nt-west, /area/nt-east
const {
  SITE,
  data,
  esc,
  copyEsc,
  safeJsonLd,
  getTodayHkIso,
  getUpcomingWeekendIsos,
  getEventEndIso,
  getEventStartIso,
  getEventAgeInfo,
  isIndoorEvent,
  resolveImageUrl,
  localizeEvent,
  trimDesc,
  ALL_HUBS,
  renderHubNav,
  renderInstallBar,
  SHARED_CSS
} = require('./_seo-shared');
const {
  DISTRICT_HUBS,
  getAllPlaces,
  sortPlacesForSeo,
  renderPlaceCardHtml,
  renderPlacesNav,
  renderDistrictNav,
  PLACES_EXTRA_CSS
} = require('./_places-seo');

function renderDistrictHubPage(req, res, slug, isEn) {
  const dist = DISTRICT_HUBS.find((d) => d.slug === slug);
  if (!dist) {
    res.status(404);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, follow');
    res.send(`<!DOCTYPE html>
<html lang="zh-HK">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>搵唔到呢個地區專頁｜GO KIDS HK</title><style>${SHARED_CSS}\n${PLACES_EXTRA_CSS}</style></head>
<body><main class="wrap"><div class="card"><h1>搵唔到呢個地區專頁</h1><p><a class="btn btn-primary" href="/places">瀏覽香港 18 區常駐好去處</a></p></div></main></body>
</html>`);
    return;
  }

  const today = getTodayHkIso();
  const matchedPlaces = sortPlacesForSeo(getAllPlaces().filter((p) => dist.matchPlace(p)));
  const allEvents = Array.isArray(data.events) ? data.events : [];
  const matchedEvents = allEvents
    .filter((ev) => ev && ev.id && getEventEndIso(ev) >= today && dist.matchEvent(ev))
    .sort((a, b) => {
      const aDated = a.scheduleType === 'dated' ? 0 : 1;
      const bDated = b.scheduleType === 'dated' ? 0 : 1;
      if (aDated !== bDated) return aDated - bDated;
      return getEventStartIso(a, today).localeCompare(getEventStartIso(b, today));
    });

  const canonicalZh = `${SITE}/district/${dist.slug}`;
  const canonicalEn = `${canonicalZh}?lang=en`;
  const canonicalUrl = isEn ? canonicalEn : canonicalZh;
  const pageTitle = isEn
    ? `${dist.en} Kids Activities, Parks & Free Playrooms (${matchedPlaces.length} Spots) | GO KIDS HK`
    : `${dist.zh}親子好去處｜${dist.shortZh}公園、免費室內遊戲室及最新活動（附泊車）｜GO KIDS HK`;
  const metaDesc = trimDesc(
    isEn
      ? `${dist.en} family guide: ${matchedPlaces.length} permanent parks & indoor playrooms plus ${matchedEvents.length} active kids events. ${dist.introEn}`
      : `${dist.zh}（${dist.areaDetailZh}）親子放電指南：整理 ${matchedPlaces.length} 個常駐公園／免費遊戲室及 ${matchedEvents.length} 個最新活動，附交通、泊車同家長實評。`,
    158
  );

  const indoorCount = matchedPlaces.filter((p) => p.isIndoor).length;
  const freePlaceCount = matchedPlaces.filter((p) => p.isFree).length;
  const topPlaceNames = matchedPlaces.slice(0, 4).map((p) => p.name).join('、');
  const faqsZh = [
    {
      q: `${dist.zh}（${dist.shortZh}）有咩免費親子公園同室內遊戲室？`,
      a: `${dist.zh}現收錄 ${matchedPlaces.length} 個常駐親子好去處（免費 ${freePlaceCount} 個、室內／落雨啱去 ${indoorCount} 個）${topPlaceNames ? `，熱門推介包括${topPlaceNames}` : ''}。每個場地專頁都列出開放時間、交通出口同附近泊車。`
    },
    {
      q: `${dist.zh}今個週末有咩最新親子活動？`,
      a: matchedEvents.length
        ? `${dist.zh}現有 ${matchedEvents.length} 個進行中或即將舉行嘅期間限定／商場親子活動，全部已於本頁下半部分獨立列出，每日追蹤官方網站更新。`
        : `${dist.zh}現時以全年開放嘅常駐公園、免費室內遊戲室及親子設施為主；你亦可以打開「今個週末好去處」或互動地圖搵鄰近地區最新活動。`
    }
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: pageTitle,
        description: metaDesc,
        url: canonicalUrl,
        inLanguage: isEn ? 'en-HK' : 'zh-HK',
        ...(data && data.meta && data.meta.syncedAt ? { dateModified: data.meta.syncedAt } : {}),
        publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'GO KIDS HK', url: `${SITE}/` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: matchedPlaces.length + matchedEvents.length,
          itemListElement: [
            ...matchedPlaces.slice(0, 25).map((p, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              url: `${SITE}/place/${encodeURIComponent(p.id)}`,
              name: isEn && p.nameEn ? p.nameEn : p.name
            })),
            ...matchedEvents.slice(0, 20).map((ev, i) => ({
              '@type': 'ListItem',
              position: Math.min(25, matchedPlaces.length) + i + 1,
              url: `${SITE}/event/${encodeURIComponent(ev.id)}`,
              name: localizeEvent(ev, isEn).title
            }))
          ]
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'GO KIDS HK', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: isEn ? 'Hong Kong 18 Districts' : '香港 18 區好去處', item: `${SITE}/places` },
          { '@type': 'ListItem', position: 3, name: isEn ? dist.en : dist.zh, item: canonicalUrl }
        ]
      },
      ...(!isEn
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: faqsZh.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: { '@type': 'Answer', text: f.a }
              }))
            }
          ]
        : [])
    ]
  };

  function renderDistrictEventCards(list) {
    return list
      .map((raw) => {
        const ev = localizeEvent(raw, isEn);
        const ageInfo = getEventAgeInfo(raw, isEn);
        const href = `/event/${encodeURIComponent(raw.id)}${isEn ? '?lang=en' : ''}`;
        const meta = [raw.district, ev.costSummary, ageInfo.label].filter(Boolean).join(isEn ? ' · ' : '，');
        const dateShort = String(ev.dateText || ev.summary || '').split(/[。；]/)[0];
        const thumb = raw.imageUrl
          ? `<img class="event-card-thumb" src="${esc(resolveImageUrl(raw.imageUrl))}" alt="${esc(ev.title)}" loading="lazy" referrerpolicy="no-referrer">`
          : '';
        return `<a class="event-card" href="${href}">
          ${thumb}
          <div class="badges">
            <span class="badge ${raw.scheduleType === 'dated' ? 'badge-limited' : 'badge-ongoing'}">${raw.scheduleType === 'dated' ? (isEn ? 'Limited' : '限定') : isEn ? 'Ongoing' : '長駐展覽'}</span>
            ${raw.isFree ? `<span class="badge badge-free">${isEn ? 'Free' : '免費'}</span>` : ''}
            ${isIndoorEvent(raw) ? `<span class="badge">${isEn ? 'Indoor' : '室內'}</span>` : ''}
          </div>
          <span class="event-card-title">${copyEsc(ev.title)}</span>
          <span class="event-card-meta">${isEn ? esc(meta) : copyEsc(meta)}</span>
          <p class="event-card-summary">${copyEsc(trimDesc(dateShort, 68))}</p>
        </a>`;
      })
      .join('');
  }

  const firstPlaceImg = matchedPlaces.find((p) => Array.isArray(p.images) && p.images[0]);
  const ogImage = firstPlaceImg ? resolveImageUrl(firstPlaceImg.images[0]) : `${SITE}/og-share.jpg?v=3`;
  const langSuffix = isEn ? '?lang=en' : '';

  const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en-HK' : 'zh-HK'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  <link rel="alternate" hreflang="zh-HK" href="${esc(canonicalZh)}">
  <link rel="alternate" hreflang="en-HK" href="${esc(canonicalEn)}">
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalZh)}">
  <link rel="alternate" type="text/markdown" title="GO KIDS HK LLMs Index" href="${SITE}/llms.txt">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="GO KIDS HK">
  <meta property="og:locale" content="${isEn ? 'en_HK' : 'zh_HK'}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <meta property="og:title" content="${esc(pageTitle)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:image" content="${esc(ogImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(pageTitle)}">
  <meta name="twitter:description" content="${esc(metaDesc)}">
  <meta name="theme-color" content="#f8f4ea">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=3">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+HK:wght@400;500;600;700&family=Nunito:wght@500;600;700&display=swap" rel="stylesheet">
  <script type="application/ld+json">
${safeJsonLd(jsonLd)}
  </script>
  <style>${SHARED_CSS}\n${PLACES_EXTRA_CSS}</style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="${isEn ? '/?lang=en' : '/'}">
        <img src="/logo-transparent.png?v=2" alt="GO KIDS HK" width="40" height="43">
        <div>
          <div class="brand-name">GO KIDS HK</div>
          <div class="brand-sub">${isEn ? 'Hong Kong 18-District Family Guide' : '香港 18 區親子好去處'}</div>
        </div>
      </a>
      <nav class="top-links" aria-label="${isEn ? 'Navigation' : '主要導覽'}">
        <a class="nav-link" href="/places${langSuffix}">${isEn ? 'All Places' : '常駐好去處'}</a>
        <a class="nav-link" href="/events${langSuffix}">${isEn ? 'All Events' : '全部活動'}</a>
        <a class="nav-link" href="${isEn ? `/district/${dist.slug}` : `/district/${dist.slug}?lang=en`}">${isEn ? '中文' : 'EN'}</a>
        <a class="nav-link nav-link-primary" href="${isEn ? '/?view=places&lang=en' : '/?view=places'}">${isEn ? 'Open Map' : '打開互動地圖'}</a>
      </nav>
    </div>
  </header>

  <main class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <a href="${isEn ? '/?lang=en' : '/'}">${isEn ? 'Home' : '主頁'}</a>
      <span aria-hidden="true">/</span>
      <a href="/places${langSuffix}">${isEn ? '18 Districts Guide' : '香港 18 區好去處'}</a>
      <span aria-hidden="true">/</span>
      <span>${esc(isEn ? dist.en : dist.zh)}</span>
    </nav>

    <div class="card">
      <h1>${isEn ? `${esc(dist.en)} Family Outings: Parks, Playrooms & Kids Events` : `${esc(dist.zh)}親子好去處（${esc(dist.shortZh)}）`}</h1>
      <p>${copyEsc(isEn ? dist.introEn : dist.introZh)}</p>
      <div class="seo-stat-strip">
        <span class="seo-stat-pill">${isEn ? `${matchedPlaces.length} permanent places` : `常駐公園／好去處 ${matchedPlaces.length} 個`}</span>
        <span class="seo-stat-pill">${isEn ? `${matchedEvents.length} active events` : `最新進行中活動 ${matchedEvents.length} 項`}</span>
        <span class="seo-stat-pill">${isEn ? `Updated ${today}` : `更新 ${today}`}</span>
      </div>
      <div class="cta-row">
        <a class="btn btn-primary" href="${isEn ? '/?view=places&lang=en' : '/?view=places'}">${isEn ? 'Open Interactive Places Map' : '喺互動地圖睇全港公園＋蓋印'}</a>
        <a class="btn" href="/area/${dist.regionGroup}${langSuffix}">${isEn ? 'View Broader Region Events' : '睇所屬大區更多活動'}</a>
      </div>
      ${
        matchedPlaces.length && matchedEvents.length
          ? `<nav class="hub-pills" aria-label="${isEn ? 'Jump to section' : '快速跳轉分段'}" style="margin-top:12px;margin-bottom:0">
              <a class="hub-pill" href="#district-places">${isEn ? `Permanent Parks & Playrooms (${matchedPlaces.length})` : `常駐公園及免費遊戲室（${matchedPlaces.length}）`}</a>
              <a class="hub-pill" href="#district-events">${isEn ? `Active Limited Events (${matchedEvents.length})` : `區內最新活動（${matchedEvents.length}）`}</a>
            </nav>`
          : ''
      }
    </div>

    ${
      matchedPlaces.length
        ? `<section aria-labelledby="district-places">
            <h2 class="section-title" id="district-places">${isEn ? `Permanent Parks, Playrooms & Family Spots in ${esc(dist.en)} (${matchedPlaces.length})` : `${esc(dist.zh)}常駐公園・免費室內遊戲室及好去處（${matchedPlaces.length} 個・全年開放）`}</h2>
            <div class="event-grid">${matchedPlaces.map((p) => renderPlaceCardHtml(p, isEn)).join('')}</div>
          </section>`
        : ''
    }

    ${
      matchedEvents.length
        ? `<section aria-labelledby="district-events">
            <h2 class="section-title" id="district-events">${isEn ? `Active Kids & Family Events in ${esc(dist.en)} (${matchedEvents.length})` : `${esc(dist.zh)}最新進行中／即將舉行親子活動（${matchedEvents.length} 項）`}</h2>
            <div class="event-grid">${renderDistrictEventCards(matchedEvents)}</div>
          </section>`
        : `<section aria-labelledby="district-events">
            <h2 class="section-title" id="district-events">${isEn ? `Active Events in ${esc(dist.en)}` : `${esc(dist.zh)}最新限定活動`}</h2>
            <div class="card"><p>${isEn ? 'No temporary events scheduled specifically in this district right now — check nearby districts or browse all weekend picks.' : '呢一區暫未有新增期間限定活動，不妨睇返上面全年開放嘅常駐公園，或者按以下掣瀏覽今個週末全港活動。'}</p><div class="cta-row" style="margin-bottom:0"><a class="btn btn-primary" href="/weekend${langSuffix}">${isEn ? 'This Weekend Events' : '睇今個週末全港活動'}</a><a class="btn" href="/area/${dist.regionGroup}${langSuffix}">${isEn ? 'Nearby Region' : '睇同區鄰近活動'}</a></div></div>
          </section>`
    }

    <section aria-labelledby="allDistrictsHeading">
      <h2 class="section-title" id="allDistrictsHeading">${isEn ? 'Switch Hong Kong 18 Districts' : '切換香港其他 18 區好去處'}</h2>
      ${renderDistrictNav(dist.slug, isEn)}
    </section>

    <section aria-labelledby="placesHubHeading">
      <h2 class="section-title" id="placesHubHeading">${isEn ? 'Browse Evergreen Place Themes' : '按玩樂類型搵常駐好去處'}</h2>
      ${renderPlacesNav('', isEn)}
    </section>

    ${
      !isEn
        ? `<section aria-labelledby="faqHeading">
            <h2 class="section-title" id="faqHeading">常見問題</h2>
            <ul class="faq-list">${faqsZh.map((f) => `<li class="faq-item"><h3 class="faq-q">${copyEsc(f.q)}</h3><p class="faq-a">${copyEsc(f.a)}</p></li>`).join('')}</ul>
          </section>`
        : ''
    }
  </main>

  <footer class="site-footer">
    <span>GO KIDS HK｜${isEn ? 'Hong Kong 18-District Parks & Family Events Guide' : '香港 18 區常駐公園、免費遊戲室及每日更新親子活動'}</span>
    <span class="footer-links"><a href="/">主頁月曆</a><a href="/places">常駐好去處</a><a href="/indoor-playrooms">免費室內遊戲室</a><a href="/weekend">今個週末</a><a href="/events">全部活動</a></span>
    <span class="footer-operator">© Go Kids HK · Operated by Hong Kong Misting Limited・<a href="/about">About 關於我們</a>・<a href="/privacy">Privacy</a>・<a href="/llms.txt">LLMs.txt</a></span>
  </footer>
  ${renderInstallBar(isEn)}
</body>
</html>`;

  res.status(200);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
  res.send(html);
}

module.exports = (req, res) => {
  const mode = typeof req.query.mode === 'string' ? req.query.mode.trim().toLowerCase() : '';
  const slug = typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
  const isEn = req.query.lang === 'en';
  if (mode === 'district') {
    return renderDistrictHubPage(req, res, slug, isEn);
  }
  const hub = ALL_HUBS.find((h) => h.slug === slug);

  if (!hub) {
    res.status(404);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, follow');
    res.send(`<!DOCTYPE html>
<html lang="zh-HK">
<head><meta charset="UTF-8"><title>搵唔到呢個分類頁｜GO KIDS HK</title><style>${SHARED_CSS}</style></head>
<body><main class="wrap"><div class="card"><h1>搵唔到呢個分類頁</h1><p><a class="btn btn-primary" href="/events">返回香港親子活動總覽</a></p></div></main></body>
</html>`);
    return;
  }

  const today = getTodayHkIso();
  const [satIso, sunIso] = getUpcomingWeekendIsos(today);
  const all = Array.isArray(data.events) ? data.events : [];

  const matched = all
    .filter((ev) => ev && ev.id && getEventEndIso(ev) >= today && hub.match(ev, today))
    .sort((a, b) => {
      const aDated = a.scheduleType === 'dated' ? 0 : 1;
      const bDated = b.scheduleType === 'dated' ? 0 : 1;
      if (aDated !== bDated) return aDated - bDated;
      return getEventStartIso(a, today).localeCompare(getEventStartIso(b, today));
    });

  const limited = matched.filter((ev) => ev.scheduleType === 'dated');
  const ongoing = matched.filter((ev) => ev.scheduleType !== 'dated');

  const canonicalZh = `${SITE}${hub.path}`;
  const canonicalEn = `${canonicalZh}?lang=en`;
  const canonicalUrl = isEn ? canonicalEn : canonicalZh;

  const pageTitle = isEn ? hub.titleEn : hub.titleZh;
  const h1 =
    hub.slug === 'weekend'
      ? isEn
        ? `${hub.h1En} (${satIso} to ${sunIso})`
        : `${hub.h1Zh}（${satIso.slice(5).replace('-', '/')} 至 ${sunIso.slice(5).replace('-', '/')}）`
      : isEn
        ? hub.h1En
        : hub.h1Zh;
  const intro = isEn ? hub.introEn : hub.introZh;
  const metaDesc = trimDesc(
    isEn
      ? `${matched.length} curated events: ${intro}`
      : `最新整理 ${matched.length} 個活動：${intro}`,
    158
  );

  const graph = [
    {
      '@type': 'CollectionPage',
      name: pageTitle,
      description: metaDesc,
      url: canonicalUrl,
      inLanguage: isEn ? 'en-HK' : 'zh-HK',
      ...(data && data.meta && data.meta.syncedAt ? { dateModified: data.meta.syncedAt } : {}),
      publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'GO KIDS HK', url: `${SITE}/` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: matched.length,
        itemListElement: matched.slice(0, 40).map((ev, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE}/event/${encodeURIComponent(ev.id)}`,
          name: localizeEvent(ev, isEn).title
        }))
      }
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'GO KIDS HK', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: isEn ? 'All Events' : '香港親子活動目錄', item: `${SITE}/events` },
        { '@type': 'ListItem', position: 3, name: isEn ? hub.navEn : hub.navZh, item: canonicalUrl }
      ]
    }
  ];

  const faqs = !isEn && Array.isArray(hub.faqsZh) ? hub.faqsZh : [];
  if (faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a
        }
      }))
    });
  }

  const jsonLd = { '@context': 'https://schema.org', '@graph': graph };

  function renderCards(list) {
    return list
      .map((raw) => {
        const ev = localizeEvent(raw, isEn);
        const ageInfo = getEventAgeInfo(raw, isEn);
        const href = `/event/${encodeURIComponent(raw.id)}${isEn ? '?lang=en' : ''}`;
        const meta = [raw.district, ev.costSummary, ageInfo.label].filter(Boolean).join(isEn ? ' · ' : '，');
        const dateShort = String(ev.dateText || ev.summary || '').split(/[。；]/)[0];
        const thumb = raw.imageUrl
          ? `<img class="event-card-thumb" src="${esc(resolveImageUrl(raw.imageUrl))}" alt="${esc(ev.title)}" loading="lazy" referrerpolicy="no-referrer">`
          : '';
        return `<a class="event-card" href="${href}">
          ${thumb}
          <div class="badges">
            <span class="badge ${raw.scheduleType === 'dated' ? 'badge-limited' : 'badge-ongoing'}">${raw.scheduleType === 'dated' ? (isEn ? 'Limited' : '限定') : isEn ? 'Ongoing' : '長駐'}</span>
            ${raw.isFree ? `<span class="badge badge-free">${isEn ? 'Free' : '免費'}</span>` : ''}
            ${isIndoorEvent(raw) ? `<span class="badge">${isEn ? 'Indoor' : '室內'}</span>` : ''}
          </div>
          <span class="event-card-title">${copyEsc(ev.title)}</span>
          <span class="event-card-meta">${isEn ? esc(meta) : copyEsc(meta)}</span>
          <p class="event-card-summary">${copyEsc(trimDesc(dateShort, 68))}</p>
        </a>`;
      })
      .join('');
  }

  const customSections = typeof hub.buildSections === 'function' ? hub.buildSections(matched, isEn) : null;
  const sectionJumpHtml = customSections && customSections.length > 1
    ? `<nav class="hub-nav" aria-label="${isEn ? 'Jump to section' : '快速跳轉分段'}" style="margin-top:14px">${customSections
        .map((s) => `<a class="hub-pill" href="#${esc(s.id)}">${copyEsc(s.title)}</a>`)
        .join('')}</nav>`
    : '';
  const bodySectionsHtml = customSections
    ? customSections
        .map(
          (s) => `<section aria-labelledby="${esc(s.id)}">
            <h2 class="section-title" id="${esc(s.id)}">${copyEsc(s.title)}</h2>
            <div class="event-grid">${renderCards(s.items)}</div>
          </section>`
        )
        .join('')
    : `${
        limited.length
          ? `<section aria-labelledby="limitedHeading">
              <h2 class="section-title" id="limitedHeading">${isEn ? `Limited-Date Events (${limited.length})` : `限定場次（${limited.length} 項）`}</h2>
              <div class="event-grid">${renderCards(limited)}</div>
            </section>`
          : ''
      }
      ${
        ongoing.length
          ? `<section aria-labelledby="ongoingHeading">
              <h2 class="section-title" id="ongoingHeading">${isEn ? `Ongoing Exhibitions & Runs (${ongoing.length})` : `長駐展覽及期間限定（${ongoing.length} 項）`}</h2>
              <div class="event-grid">${renderCards(ongoing)}</div>
            </section>`
          : ''
      }`;

  const faqHtml = faqs.length
    ? `<section aria-labelledby="faqHeading">
        <h2 class="section-title" id="faqHeading">常見問題</h2>
        <ul class="faq-list">
          ${faqs
            .map(
              (f) => `<li class="faq-item"><h3 class="faq-q">${copyEsc(f.q)}</h3><p class="faq-a">${copyEsc(f.a)}</p></li>`
            )
            .join('')}
        </ul>
      </section>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en-HK' : 'zh-HK'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  <link rel="alternate" hreflang="zh-HK" href="${esc(canonicalZh)}">
  <link rel="alternate" hreflang="en-HK" href="${esc(canonicalEn)}">
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalZh)}">
  <link rel="alternate" type="text/markdown" title="GO KIDS HK LLMs Index" href="${SITE}/llms.txt">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="GO KIDS HK">
  <meta property="og:locale" content="${isEn ? 'en_HK' : 'zh_HK'}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <meta property="og:title" content="${esc(pageTitle)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:image" content="${SITE}/og-share.jpg?v=3">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(pageTitle)}">
  <meta name="twitter:description" content="${esc(metaDesc)}">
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
        <a class="nav-link" href="${isEn ? '/events?lang=en' : '/events'}">${isEn ? 'All events' : '全部活動'}</a>
        <a class="nav-link" href="${isEn ? hub.path : `${hub.path}?lang=en`}">${isEn ? '中文' : 'EN'}</a>
        <a class="nav-link nav-link-primary" href="${esc(hub.appHref)}">${isEn ? 'Open Calendar' : '打開互動月曆'}</a>
      </nav>
    </div>
  </header>

  <main class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <a href="${isEn ? '/?lang=en' : '/'}">${isEn ? 'Home' : '主頁'}</a>
      <span aria-hidden="true">/</span>
      <a href="${isEn ? '/events?lang=en' : '/events'}">${isEn ? 'All Events' : '香港親子活動目錄'}</a>
      <span aria-hidden="true">/</span>
      <span>${esc(isEn ? hub.navEn : hub.navZh)}</span>
    </nav>

    ${renderHubNav(hub.path, isEn)}

    <div class="card">
      <h1>${copyEsc(h1)}</h1>
      <p>${copyEsc(intro)}</p>
      <p class="event-card-meta">${isEn ? `Currently ${matched.length} active events (${limited.length} limited, ${ongoing.length} ongoing) · Updated ${today}` : `現有 ${matched.length} 個進行中或即將舉行活動（限定 ${limited.length} 項，長駐 ${ongoing.length} 項），最後更新 ${today}`}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${esc(hub.appHref)}">${isEn ? 'Filter in Interactive Calendar' : '喺互動月曆按日期／泊車篩選'}</a>
        <a class="btn" href="${isEn ? '/?view=map&lang=en' : '/?view=map'}">${isEn ? 'View on 18-District Map' : '喺香港 18 區地圖睇位置'}</a>
      </div>
      ${sectionJumpHtml}
    </div>

    ${bodySectionsHtml}

    ${faqHtml}
  </main>

  <footer class="site-footer">
    <span>GO KIDS HK｜${isEn ? 'Updated daily with Hong Kong family & kids events' : '每日更新香港親子活動、週末好去處、免費展覽及泊車資訊'}</span>
    <span class="footer-links"><a href="/">主頁月曆</a><a href="/places">常駐好去處</a><a href="/indoor-playrooms">免費室內遊戲室</a><a href="/weekend">今個週末</a><a href="/free">免費活動</a><a href="/events">全部活動目錄</a></span>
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
