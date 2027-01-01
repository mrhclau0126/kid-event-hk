// Server-rendered SEO pages for GO KIDS HK permanent fixed places (parks, indoor playrooms, farms, museums, trails):
//   /places              -> /api/place-page?mode=index
//   /place/:id           -> /api/place-page?mode=detail&id=:id
//   /indoor-playrooms    -> /api/place-page?mode=hub&slug=indoor-playrooms
//   /playgrounds         -> /api/place-page?mode=hub&slug=playgrounds
//   /kite-spots          -> /api/place-page?mode=hub&slug=kite-spots
//   /cycling             -> /api/place-page?mode=hub&slug=cycling
//   /family-trails       -> /api/place-page?mode=hub&slug=family-trails
// Consolidated into a single serverless function to stay well under Vercel Hobby's 12-function limit.
const {
  SITE,
  esc,
  copyEsc,
  safeJsonLd,
  getTodayHkIso,
  resolveImageUrl,
  trimDesc,
  renderInstallBar,
  SHARED_CSS
} = require('./_seo-shared');
const {
  placesData,
  PLACE_CAT_META,
  CROWD_META,
  PLAY_FUNCTION_HUBS,
  DISTRICT_HUBS,
  getAllPlaces,
  findPlaceById,
  getDistrictForPlace,
  sortPlacesForSeo,
  formatPlaceRatingSeo,
  placeDisplayName,
  renderPlaceCardHtml,
  renderPlacesNav,
  renderDistrictNav,
  PLACES_EXTRA_CSS
} = require('./_places-seo');

const COMBINED_CSS = `${SHARED_CSS}\n${PLACES_EXTRA_CSS}`;

function sendHtml(res, html, status = 200) {
  res.status(status);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (status === 200) {
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
  } else {
    res.setHeader('X-Robots-Tag', 'noindex, follow');
  }
  res.send(html);
}

function renderTopbar(isEn, switchHref, appHref) {
  return `<header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="${isEn ? '/?lang=en' : '/'}">
        <img src="/logo-transparent.png?v=2" alt="GO KIDS HK" width="40" height="43">
        <div>
          <div class="brand-name">GO KIDS HK</div>
          <div class="brand-sub">${isEn ? 'Hong Kong Family Parks & Events' : '香港親子好去處・公園地圖'}</div>
        </div>
      </a>
      <nav class="top-links" aria-label="${isEn ? 'Navigation' : '主要導覽'}">
        <a class="nav-link" href="${isEn ? '/places?lang=en' : '/places'}">${isEn ? 'Places' : '全部好去處'}</a>
        <a class="nav-link" href="${isEn ? '/events?lang=en' : '/events'}">${isEn ? 'Events' : '最新活動'}</a>
        <a class="nav-link" href="${esc(switchHref)}">${isEn ? '中文' : 'EN'}</a>
        <a class="nav-link nav-link-primary" href="${esc(appHref)}">${isEn ? 'Open Map' : '打開互動地圖'}</a>
      </nav>
    </div>
  </header>`;
}

function renderFooter(isEn) {
  return `<footer class="site-footer">
    <span>GO KIDS HK｜${isEn ? 'Curated Hong Kong family parks, free indoor playrooms & weekend events' : '全港常駐公園、免費室內遊戲室及每日更新親子活動指南'}</span>
    <span class="footer-links">
      <a href="/">主頁月曆</a>
      <a href="/places">常駐好去處</a>
      <a href="/indoor-playrooms">免費室內遊戲室</a>
      <a href="/playgrounds">大型遊樂場</a>
      <a href="/events">最新活動目錄</a>
    </span>
    <span class="footer-operator">© Go Kids HK · Operated by Hong Kong Misting Limited・<a href="/about">About 關於我們</a>・<a href="/privacy">Privacy</a>・<a href="/llms.txt">LLMs.txt</a></span>
  </footer>`;
}

function renderPageHead({ title, desc, canonicalUrl, canonicalZh, canonicalEn, ogImage, ogType = 'website', isEn, jsonLd }) {
  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  <link rel="alternate" hreflang="zh-HK" href="${esc(canonicalZh)}">
  <link rel="alternate" hreflang="en-HK" href="${esc(canonicalEn)}">
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalZh)}">
  <link rel="alternate" type="text/markdown" title="GO KIDS HK LLMs Index" href="${SITE}/llms.txt">
  <meta property="og:type" content="${esc(ogType)}">
  <meta property="og:site_name" content="GO KIDS HK">
  <meta property="og:locale" content="${isEn ? 'en_HK' : 'zh_HK'}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${esc(ogImage || `${SITE}/og-share.jpg?v=3`)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${esc(ogImage || `${SITE}/og-share.jpg?v=3`)}">
  <meta name="theme-color" content="#f8f4ea">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=3">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+HK:wght@400;500;600;700&family=Nunito:wght@500;600;700&display=swap" rel="stylesheet">
  <script type="application/ld+json">
${safeJsonLd(jsonLd)}
  </script>
  <style>${COMBINED_CSS}</style>
</head>`;
}

function renderIndexPage(req, res, isEn) {
  const all = sortPlacesForSeo(getAllPlaces());
  const today = getTodayHkIso();
  const catOrder = ['park', 'indoor', 'mallpark', 'nature', 'museum', 'farm'];
  const groups = catOrder
    .map((key) => ({
      key,
      meta: PLACE_CAT_META[key],
      items: all.filter((p) => p.category === key)
    }))
    .filter((g) => g.items.length > 0);

  const canonicalZh = `${SITE}/places`;
  const canonicalEn = `${SITE}/places?lang=en`;
  const canonicalUrl = isEn ? canonicalEn : canonicalZh;
  const pageTitle = isEn
    ? `Hong Kong Family Parks, Playgrounds & Free Indoor Playrooms (${all.length} Spots) | GO KIDS HK`
    : `香港親子常駐好去處地圖（${all.length} 個）｜免費公園遊樂場・室內遊戲室・單車徑・郊遊徑｜GO KIDS HK`;
  const metaDesc = trimDesc(
    isEn
      ? `Complete guide to ${all.length} permanent Hong Kong family spots: free LCSD indoor playrooms, inclusive playgrounds, mall parks, kite lawns, cycling tracks & easy family trails with parking and parent tips.`
      : `整合全港 ${all.length} 個全年常駐親子放電場地：大型免費遊樂場、康文署免費室內兒童遊戲室、商場公園、放風箏大草地、單車徑及 1 星親子郊遊徑，附實景相、家長實評、人潮及泊車資訊。`,
    158
  );

  const faqsZh = [
    {
      q: 'GO KIDS HK 嘅「常駐好去處」同「親子活動」有咩分別？',
      a: `「常駐好去處」係全港 ${all.length} 個全年開放嘅固定公園、免費室內遊戲室、農莊、博物館同郊遊徑，隨時都可以去；「親子活動」則係有特定日期或檔期嘅限定展覽、市集同工作坊，兩者分開整理更易搵。`
    },
    {
      q: '點樣可以記錄小朋友去過邊啲香港公園？',
      a: '撳入 GO KIDS HK 互動好去處地圖，就可以為每個場地蓋「已去」印章、畀 1 至 5 星評分，仲可以收藏做「想去」清單排入週末行程。'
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
        ...(placesData && placesData.updatedAt ? { dateModified: placesData.updatedAt } : {}),
        publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'GO KIDS HK', url: `${SITE}/` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: all.length,
          itemListElement: all.slice(0, 60).map((p, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE}/place/${encodeURIComponent(p.id)}`,
            name: placeDisplayName(p, isEn)
          }))
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'GO KIDS HK', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: isEn ? 'Permanent Family Places' : '香港常駐好去處', item: canonicalUrl }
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

  const jumpHtml = `<nav class="hub-pills" aria-label="${isEn ? 'Jump to category' : '快速跳轉分類'}" style="margin-top:14px;margin-bottom:0">
    ${groups.map((g) => `<a class="hub-pill" href="#cat-${g.key}">${esc(isEn ? g.meta.en : g.meta.zh)}（${g.items.length}）</a>`).join('')}
  </nav>`;

  const sectionsHtml = groups
    .map(
      (g) => `<section aria-labelledby="cat-${g.key}">
        <h2 class="section-title" id="cat-${g.key}">${esc(isEn ? `${g.meta.en} (${g.items.length})` : `${g.meta.zh}（${g.items.length} 個）`)}</h2>
        <div class="event-grid">${g.items.map((p) => renderPlaceCardHtml(p, isEn)).join('')}</div>
      </section>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en-HK' : 'zh-HK'}">
${renderPageHead({ title: pageTitle, desc: metaDesc, canonicalUrl, canonicalZh, canonicalEn, isEn, jsonLd })}
<body>
  ${renderTopbar(isEn, isEn ? '/places' : '/places?lang=en', isEn ? '/?view=places&lang=en' : '/?view=places')}
  <main class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <a href="${isEn ? '/?lang=en' : '/'}">${isEn ? 'Home' : '主頁'}</a>
      <span aria-hidden="true">/</span>
      <span>${isEn ? 'Parks & Permanent Places' : '全港常駐好去處'}</span>
    </nav>

    ${renderPlacesNav('/places', isEn)}

    <div class="card">
      <h1>${isEn ? `Hong Kong Parks, Playrooms & Permanent Family Places (${all.length})` : `全港親子常駐好去處指南（${all.length} 個）`}</h1>
      <p>${copyEsc(metaDesc)}</p>
      <p class="event-card-meta">${isEn ? `Updated ${today} · Free LCSD playrooms, playgrounds, cycling tracks & nature trails` : `共收錄 ${all.length} 個全年開放場地・附實景相、家長實評、交通及泊車・更新 ${today}`}</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${isEn ? '/?view=places&lang=en' : '/?view=places'}">${isEn ? 'Open Interactive Places Map & Passport' : '打開互動好去處地圖・放電護照蓋印'}</a>
        <a class="btn" href="${isEn ? '/indoor-playrooms?lang=en' : '/indoor-playrooms'}">${isEn ? 'Free Indoor Playrooms' : '免費室內遊戲室合集'}</a>
      </div>
      ${jumpHtml}
    </div>

    <section aria-labelledby="districtsHeading">
      <h2 class="section-title" id="districtsHeading">${isEn ? 'Browse by Hong Kong 18 Districts' : '按香港 18 區搵公園及最新活動'}</h2>
      ${renderDistrictNav('', isEn)}
    </section>

    ${sectionsHtml}

    ${
      !isEn
        ? `<section aria-labelledby="faqHeading">
            <h2 class="section-title" id="faqHeading">常見問題</h2>
            <ul class="faq-list">${faqsZh.map((f) => `<li class="faq-item"><h3 class="faq-q">${copyEsc(f.q)}</h3><p class="faq-a">${copyEsc(f.a)}</p></li>`).join('')}</ul>
          </section>`
        : ''
    }
  </main>
  ${renderFooter(isEn)}
  ${renderInstallBar(isEn)}
</body>
</html>`;

  return sendHtml(res, html, 200);
}

function renderFunctionHubPage(req, res, slug, isEn) {
  const hub = PLAY_FUNCTION_HUBS.find((h) => h.slug === slug);
  if (!hub) {
    return sendHtml(
      res,
      `<!DOCTYPE html><html lang="zh-HK"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>搵唔到呢個好去處專頁｜GO KIDS HK</title><style>${COMBINED_CSS}</style></head><body><main class="wrap"><div class="card"><h1>搵唔到呢個好去處專頁</h1><p><a class="btn btn-primary" href="/places">返回全港常駐好去處目錄</a></p></div></main></body></html>`,
      404
    );
  }

  const allCount = getAllPlaces().length;
  const matched = sortPlacesForSeo(getAllPlaces().filter((p) => hub.match(p)));
  const today = getTodayHkIso();
  const canonicalZh = `${SITE}${hub.path}`;
  const canonicalEn = `${canonicalZh}?lang=en`;
  const canonicalUrl = isEn ? canonicalEn : canonicalZh;
  const pageTitle = isEn ? hub.titleEn : hub.titleZh;
  const h1 = isEn ? hub.h1En : hub.h1Zh;
  const intro = isEn ? hub.introEn : hub.introZh;
  const metaDesc = trimDesc(
    isEn ? `${matched.length} permanent spots: ${intro}` : `精選 ${matched.length} 個全年常駐場地：${intro}`,
    158
  );
  const firstImg = matched.find((p) => Array.isArray(p.images) && p.images[0]);
  const ogImage = firstImg ? resolveImageUrl(firstImg.images[0]) : `${SITE}/og-share.jpg?v=3`;

  const faqs = !isEn && Array.isArray(hub.faqsZh) ? hub.faqsZh : [];
  const graph = [
    {
      '@type': 'CollectionPage',
      name: pageTitle,
      description: metaDesc,
      url: canonicalUrl,
      inLanguage: isEn ? 'en-HK' : 'zh-HK',
      ...(placesData && placesData.updatedAt ? { dateModified: placesData.updatedAt } : {}),
      publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'GO KIDS HK', url: `${SITE}/` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: matched.length,
        itemListElement: matched.slice(0, 50).map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE}/place/${encodeURIComponent(p.id)}`,
          name: placeDisplayName(p, isEn)
        }))
      }
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'GO KIDS HK', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: isEn ? 'Permanent Places' : '全港常駐好去處', item: `${SITE}/places` },
        { '@type': 'ListItem', position: 3, name: isEn ? hub.navEn : hub.navZh, item: canonicalUrl }
      ]
    }
  ];
  if (faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a }
      }))
    });
  }

  const freeCount = matched.filter((p) => p.isFree).length;
  const parkCount = matched.filter((p) => p.easyParking).length;

  const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en-HK' : 'zh-HK'}">
${renderPageHead({ title: pageTitle, desc: metaDesc, canonicalUrl, canonicalZh, canonicalEn, ogImage, isEn, jsonLd: { '@context': 'https://schema.org', '@graph': graph } })}
<body>
  ${renderTopbar(isEn, isEn ? hub.path : `${hub.path}?lang=en`, `${hub.appHref}${isEn ? '&lang=en' : ''}`)}
  <main class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <a href="${isEn ? '/?lang=en' : '/'}">${isEn ? 'Home' : '主頁'}</a>
      <span aria-hidden="true">/</span>
      <a href="${isEn ? '/places?lang=en' : '/places'}">${isEn ? 'Permanent Places' : '全港常駐好去處'}</a>
      <span aria-hidden="true">/</span>
      <span>${esc(isEn ? hub.navEn : hub.navZh)}</span>
    </nav>

    ${renderPlacesNav(hub.path, isEn)}

    <div class="card">
      <h1>${copyEsc(h1)}</h1>
      <p>${copyEsc(intro)}</p>
      <div class="seo-stat-strip">
        <span class="seo-stat-pill">${isEn ? `${matched.length} spots` : `共 ${matched.length} 個場地`}</span>
        <span class="seo-stat-pill">${isEn ? `${freeCount} free` : `免費入場 ${freeCount} 個`}</span>
        <span class="seo-stat-pill">${isEn ? `${parkCount} easy parking` : `方便泊車 ${parkCount} 個`}</span>
        <span class="seo-stat-pill">${isEn ? `Updated ${today}` : `更新 ${today}`}</span>
      </div>
      <div class="cta-row">
        <a class="btn btn-primary" href="${esc(`${hub.appHref}${isEn ? '&lang=en' : ''}`)}">${isEn ? 'Filter on Interactive Map' : '喺互動地圖即時睇位置＋距離'}</a>
        <a class="btn" href="${isEn ? '/places?lang=en' : '/places'}">${isEn ? `All ${allCount} Permanent Places` : `睇晒全部 ${allCount} 個好去處`}</a>
      </div>
    </div>

    <section aria-labelledby="listHeading">
      <h2 class="section-title" id="listHeading">${isEn ? `Curated List (${matched.length})` : `精選場地清單（${matched.length} 個・高評分優先）`}</h2>
      <div class="event-grid">${matched.map((p) => renderPlaceCardHtml(p, isEn)).join('')}</div>
    </section>

    <section aria-labelledby="districtsHeading">
      <h2 class="section-title" id="districtsHeading">${isEn ? 'Explore by District' : '按香港 18 區搵同區公園及活動'}</h2>
      ${renderDistrictNav('', isEn)}
    </section>

    ${
      faqs.length
        ? `<section aria-labelledby="faqHeading">
            <h2 class="section-title" id="faqHeading">常見問題</h2>
            <ul class="faq-list">${faqs.map((f) => `<li class="faq-item"><h3 class="faq-q">${copyEsc(f.q)}</h3><p class="faq-a">${copyEsc(f.a)}</p></li>`).join('')}</ul>
          </section>`
        : ''
    }
  </main>
  ${renderFooter(isEn)}
  ${renderInstallBar(isEn)}
</body>
</html>`;

  return sendHtml(res, html, 200);
}

function renderDetailPage(req, res, rawId, isEn) {
  const allPlacesList = getAllPlaces();
  const p = findPlaceById(rawId);
  if (!p) {
    return sendHtml(
      res,
      `<!DOCTYPE html><html lang="zh-HK"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>搵唔到呢個好去處｜GO KIDS HK</title><style>${COMBINED_CSS}</style></head><body><main class="wrap"><div class="card"><h1>搵唔到呢個好去處</h1><p>場地資料可能已更新。你可以返去全港常駐好去處目錄搵最新公園同免費室內遊戲室。</p><div class="cta-row"><a class="btn btn-primary" href="/places">瀏覽全部 ${allPlacesList.length} 個常駐好去處</a><a class="btn" href="/?view=places">打開互動好去處地圖</a></div></div></main></body></html>`,
      404
    );
  }

  const encodedId = encodeURIComponent(p.id);
  const canonicalZh = `${SITE}/place/${encodedId}`;
  const canonicalEn = `${canonicalZh}?lang=en`;
  const canonicalUrl = isEn ? canonicalEn : canonicalZh;
  const appUrl = `/?view=places&place=${encodedId}${isEn ? '&lang=en' : ''}`;
  const catMeta = PLACE_CAT_META[p.category] || { zh: '親子好去處', en: 'Family Spot', shortZh: '好去處', badgeCls: '' };
  const crowd = CROWD_META[p.crowdLevel];
  const distHub = getDistrictForPlace(p);
  const name = placeDisplayName(p, isEn);
  const ratingText = formatPlaceRatingSeo(p, isEn);
  const imgs = Array.isArray(p.images) ? p.images.filter(Boolean).map((u) => resolveImageUrl(u)) : [];
  const ogImage = imgs[0] || (p.thumb ? resolveImageUrl(p.thumb) : `${SITE}/og-share.jpg?v=3`);

  const pageTitle = isEn
    ? `${name} | ${p.district || 'Hong Kong'} ${catMeta.en} · Parking & Tips | GO KIDS HK`
    : `${name}｜${p.district || '香港'}${catMeta.shortZh}・開放時間、交通、泊車及家長實評｜GO KIDS HK`;

  const rawDesc = isEn
    ? [p.district, p.admission, ratingText, p.highlights].filter(Boolean).join(' · ')
    : [p.district, p.admission, ratingText, p.highlights].filter(Boolean).join('・');
  const metaDesc = trimDesc(rawDesc || name, 158);

  const schemaType = p.category === 'museum' ? 'Museum' : p.category === 'park' || p.category === 'mallpark' ? 'Park' : 'TouristAttraction';
  const placeSchema = {
    '@type': schemaType,
    name: p.name,
    ...(p.nameEn ? { alternateName: p.nameEn } : {}),
    description: p.highlights || metaDesc,
    url: canonicalUrl,
    image: imgs.length ? imgs : [ogImage],
    isAccessibleForFree: Boolean(p.isFree),
    publicAccess: true,
    address: {
      '@type': 'PostalAddress',
      streetAddress: p.address || undefined,
      addressLocality: p.district || 'Hong Kong',
      addressRegion: p.region || 'Hong Kong',
      addressCountry: 'HK'
    },
    ...(typeof p.lat === 'number' && typeof p.lng === 'number'
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: p.lat,
            longitude: p.lng
          }
        }
      : {}),
    ...(p.url && /^https?:\/\//i.test(p.url) ? { sameAs: p.url } : {})
  };

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'GO KIDS HK', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: isEn ? 'Permanent Places' : '全港常駐好去處', item: `${SITE}/places` }
  ];
  if (distHub) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: isEn ? distHub.en : distHub.zh,
      item: `${SITE}/district/${distHub.slug}`
    });
  }
  breadcrumbItems.push({
    '@type': 'ListItem',
    position: breadcrumbItems.length + 1,
    name,
    item: canonicalUrl
  });

  const faqs = isEn
    ? [
        { q: `What are the opening hours and admission for ${name}?`, a: `${p.hours || 'Open daily'}. Admission: ${p.admission || (p.isFree ? 'Free' : 'See official site')}.` },
        { q: `How do I get to ${name} by MTR or car?`, a: `Transit: ${p.transit || p.address || 'Check Google Maps directions'}. Parking: ${p.parking || 'Check nearby carparks.'}` },
        { q: `When is ${name} least crowded for families?`, a: p.crowdNote || 'Weekday mornings or weekend mornings before 10:00 AM are generally calmer.' }
      ]
    : [
        { q: `${p.name}開放時間同入場費係點？`, a: `開放時間：${p.hours || '每日開放'}。入場費：${p.admission || (p.isFree ? '免費入場' : '詳見官方網頁')}。` },
        { q: `點去${p.name}？附近有冇停車場？`, a: `交通：${p.transit || p.address || '請參考頁內 Google Maps 路線'}。泊車：${p.parking || '出發前請查閱附近商場或公眾停車場。'}` },
        { q: `${p.name}幾時去最少人？有咩必玩設施？`, a: `${p.crowdNote ? `${p.crowdNote}。` : '平日上午或週末 10:00 前到場一般較鬆動。'}${Array.isArray(p.facilities) && p.facilities.length ? `主要設施包括：${p.facilities.join('、')}。` : ''}` }
      ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      placeSchema,
      { '@type': 'BreadcrumbList', itemListElement: breadcrumbItems },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      }
    ]
  };

  const mapsQuery = encodeURIComponent(p.googleMapsQuery || `${p.name} ${p.address || '香港'}`);
  const transitMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}&travelmode=transit`;
  const drivingMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}&travelmode=driving`;

  const allPlaces = getAllPlaces();
  const related = sortPlacesForSeo(
    allPlaces.filter((other) => other.id !== p.id && (other.district === p.district || (distHub && distHub.matchPlace(other)) || other.category === p.category))
  )
    .sort((a, b) => {
      const aSameDist = a.district === p.district ? 0 : 1;
      const bSameDist = b.district === p.district ? 0 : 1;
      if (aSameDist !== bSameDist) return aSameDist - bSameDist;
      return (b.starTier || 0) - (a.starTier || 0);
    })
    .slice(0, 6);

  const facs = Array.isArray(p.facilities) ? p.facilities : [];
  const comments = Array.isArray(p.parentComments) ? p.parentComments.filter(Boolean) : [];
  const langSuffix = isEn ? '?lang=en' : '';

  const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en-HK' : 'zh-HK'}">
${renderPageHead({ title: pageTitle, desc: metaDesc, canonicalUrl, canonicalZh, canonicalEn, ogImage, ogType: 'article', isEn, jsonLd })}
<body>
  ${renderTopbar(isEn, isEn ? `/place/${encodedId}` : `/place/${encodedId}?lang=en`, appUrl)}
  <main class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <a href="${isEn ? '/?lang=en' : '/'}">${isEn ? 'Home' : '主頁'}</a>
      <span aria-hidden="true">/</span>
      <a href="${isEn ? '/places?lang=en' : '/places'}">${isEn ? 'Permanent Places' : '全港常駐好去處'}</a>
      ${distHub ? `<span aria-hidden="true">/</span><a href="/district/${distHub.slug}${langSuffix}">${esc(isEn ? distHub.en : distHub.zh)}</a>` : ''}
      <span aria-hidden="true">/</span>
      <span>${copyEsc(name)}</span>
    </nav>

    <article class="card">
      <div class="badges">
        <span class="badge ${catMeta.badgeCls}">${esc(isEn ? catMeta.en : catMeta.zh)}</span>
        <span class="badge ${p.isFree ? 'badge-free' : 'badge-limited'}">${p.isFree ? (isEn ? 'Free Admission' : '免費入場') : (isEn ? 'Paid' : '收費')}</span>
        ${p.isIndoor ? `<a class="badge badge-cat-indoor" href="/indoor-playrooms${langSuffix}">${isEn ? 'Indoor / Rainy-Day' : '室內／落雨必去'}</a>` : ''}
        ${p.starTier === 5 ? `<span class="badge badge-star5">${isEn ? '5★ Top Pick' : '5★人氣必去'}</span>` : ''}
        ${ratingText ? `<span class="badge">${esc(ratingText)}</span>` : ''}
        ${crowd ? `<span class="badge ${crowd.cls}">${esc(isEn ? crowd.en : crowd.zh)}</span>` : ''}
        ${distHub ? `<a class="badge" href="/district/${distHub.slug}${langSuffix}">${esc(p.district || distHub.zh)}</a>` : ''}
      </div>

      <h1>${copyEsc(name)}</h1>
      ${p.nameEn && !isEn ? `<p class="event-card-meta" style="margin:-8px 0 16px">${esc(p.nameEn)}</p>` : ''}

      ${
        imgs.length === 1
          ? `<figure class="hero-media"><img src="${esc(imgs[0])}" alt="${esc(name)}" decoding="async"></figure>`
          : imgs.length > 1
            ? `<div class="place-gallery-grid">${imgs.slice(0, 4).map((src, i) => `<img src="${esc(src)}" alt="${esc(`${name} 實景圖 ${i + 1}`)}" loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async">`).join('')}</div>`
            : ''
      }

      ${p.highlights ? `<p>${copyEsc(p.highlights)}</p>` : ''}

      <div class="cta-row">
        <a class="btn btn-primary" href="${esc(appUrl)}">${isEn ? 'Open in GO KIDS Map & Stamp Passport' : '喺 GO KIDS 互動地圖打開・蓋「已去」印章'}</a>
        <a class="btn" href="${esc(transitMapsUrl)}" target="_blank" rel="noopener noreferrer">${isEn ? 'Transit Directions' : 'Google Maps 搭車路線'}</a>
        <a class="btn" href="${esc(drivingMapsUrl)}" target="_blank" rel="noopener noreferrer">${isEn ? 'Driving Directions' : '揸車導航'}</a>
        ${p.url && /^https?:\/\//i.test(p.url) ? `<a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${isEn ? 'Official Website' : '官方網頁'}</a>` : ''}
      </div>

      <dl class="meta-list">
        ${p.address ? `<div class="meta-row"><dt>${isEn ? 'Address' : '地址'}</dt><dd>${copyEsc(p.address)}</dd></div>` : ''}
        ${p.hours ? `<div class="meta-row"><dt>${isEn ? 'Opening Hours' : '開放時間'}</dt><dd>${copyEsc(p.hours)}</dd></div>` : ''}
        ${p.admission ? `<div class="meta-row"><dt>${isEn ? 'Admission' : '入場收費'}</dt><dd>${copyEsc(p.admission)}</dd></div>` : ''}
        ${p.sizeLabel ? `<div class="meta-row"><dt>${isEn ? 'Scale / Size' : '場地大細'}</dt><dd>${copyEsc(p.sizeLabel)}</dd></div>` : ''}
        ${p.crowdNote ? `<div class="meta-row"><dt>${isEn ? 'Crowd & Best Timing' : '人潮及建議時段'}</dt><dd>${copyEsc(p.crowdNote)}</dd></div>` : ''}
        ${p.transit ? `<div class="meta-row"><dt>${isEn ? 'Public Transport' : '公共交通'}</dt><dd>${copyEsc(p.transit)}</dd></div>` : ''}
        ${p.parking ? `<div class="meta-row"><dt>${isEn ? 'Parking' : '泊車資訊'}</dt><dd>${copyEsc(p.parking)}</dd></div>` : ''}
        ${
          facs.length
            ? `<div class="meta-row"><dt>${isEn ? 'Key Facilities' : '主要設施'}</dt><dd><div class="seo-chip-row" style="padding-top:2px">${facs.map((f) => `<span class="seo-chip">${copyEsc(f)}</span>`).join('')}</div></dd></div>`
            : ''
        }
      </dl>

      ${
        comments.length
          ? `<section aria-labelledby="parentTipsHeading">
              <h2 class="section-title" id="parentTipsHeading">${isEn ? 'Parent Real-World Tips' : '家長實評及放電貼士'}</h2>
              <ul class="place-quote-list">${comments.map((c) => `<li>「${copyEsc(c)}」</li>`).join('')}</ul>
            </section>`
          : ''
      }
    </article>

    <section aria-labelledby="faqHeading">
      <h2 class="section-title" id="faqHeading">${isEn ? 'Frequently Asked Questions' : '常見問題'}</h2>
      <ul class="faq-list">${faqs.map((f) => `<li class="faq-item"><h3 class="faq-q">${copyEsc(f.q)}</h3><p class="faq-a">${copyEsc(f.a)}</p></li>`).join('')}</ul>
    </section>

    ${
      related.length
        ? `<section aria-labelledby="relatedHeading">
            <h2 class="section-title" id="relatedHeading">${isEn ? `More Family Spots Near ${esc(p.district || 'Here')}` : `同區及相關常駐好去處（${esc(p.district || '香港')}）`}</h2>
            <div class="event-grid">${related.map((item) => renderPlaceCardHtml(item, isEn)).join('')}</div>
          </section>`
        : ''
    }

    ${
      distHub
        ? `<div class="cta-row" style="margin-top:24px">
            <a class="btn" href="/district/${distHub.slug}${langSuffix}">${isEn ? `All ${esc(distHub.en)} Parks & Active Events` : `睇晒「${esc(distHub.zh)}」所有公園＋最新親子活動`}</a>
            <a class="btn" href="/places${langSuffix}">${isEn ? `Browse All ${allPlacesList.length} Places` : `返回全部 ${allPlacesList.length} 個常駐好去處`}</a>
          </div>`
        : ''
    }
  </main>
  ${renderFooter(isEn)}
  ${renderInstallBar(isEn)}
</body>
</html>`;

  return sendHtml(res, html, 200);
}

module.exports = (req, res) => {
  const mode = typeof req.query.mode === 'string' ? req.query.mode.trim().toLowerCase() : 'detail';
  const isEn = req.query.lang === 'en';

  if (mode === 'index') {
    return renderIndexPage(req, res, isEn);
  }
  if (mode === 'hub') {
    const slug = typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
    return renderFunctionHubPage(req, res, slug, isEn);
  }
  const rawId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
  return renderDetailPage(req, res, rawId, isEn);
};
