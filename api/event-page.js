// Server-rendered SEO event detail page: /event/:id -> /api/event-page?id=:id
// Gives Googlebot (and social link previews) clean semantic HTML, Event JSON-LD,
// unique title/description, official organizer photos, and internal district links.
const fs = require('fs');
const path = require('path');
const {
  SITE,
  data,
  esc,
  copyEsc,
  safeJsonLd,
  getTodayHkIso,
  getEventEndIso,
  getEventStartIso,
  parseEventTimes,
  deriveOrganizer,
  getOfficialEventLinks,
  getEventAgeInfo,
  isIndoorEvent,
  resolveImageUrl,
  localizeEvent,
  parseOfferPrice,
  trimDesc,
  getAreaSlugForEvent,
  renderHubNav,
  renderInstallBar,
  SHARED_CSS
} = require('./_seo-shared');
const { getDistrictForEvent } = require('./_places-seo');

function findEvent(rawId) {
  if (!rawId) return null;
  let decoded = rawId;
  try {
    decoded = decodeURIComponent(rawId);
  } catch (_) {}
  const list = data.events || [];
  return (
    list.find((ev) => ev.id === rawId || ev.id === decoded) ||
    list.find((ev) => (ev.aliases || []).includes(rawId) || (ev.aliases || []).includes(decoded)) ||
    null
  );
}

module.exports = (req, res) => {
  const rawId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
  const isEn = req.query.lang === 'en';
  const rawEv = findEvent(rawId);

  if (!rawEv) {
    res.status(404);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, follow');
    res.send(`<!DOCTYPE html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>搵唔到呢個活動｜GO KIDS HK</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
  <main class="wrap">
    <div class="card">
      <h1>搵唔到呢個活動</h1>
      <p>活動可能已更新或移走。你可以返回 GO KIDS HK 主頁或活動總覽搵最新香港親子活動。</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="/">打開 GO KIDS HK 月曆</a>
        <a class="btn" href="/events">瀏覽全部活動目錄</a>
      </div>
    </div>
  </main>
</body>
</html>`);
    return;
  }

  const ev = localizeEvent(rawEv, isEn);
  const today = getTodayHkIso();
  const startIso = getEventStartIso(rawEv, today);
  const endIso = getEventEndIso(rawEv);
  const isEnded = endIso < today;
  const encodedId = encodeURIComponent(rawEv.id);
  const canonicalUrl = `${SITE}/event/${encodedId}`;
  const enUrl = `${canonicalUrl}?lang=en`;
  const appUrl = `/?event=${encodedId}${isEn ? '&lang=en' : ''}`;
  const ogImage = resolveImageUrl(rawEv.imageUrl);

  const pageTitle = isEn
    ? `${ev.title} | ${ev.district || 'Hong Kong'} Kids Event | GO KIDS HK`
    : `${ev.title}｜${ev.district || '香港'}親子活動｜GO KIDS HK`;

  const rawDesc = isEn
    ? [ev.dateText, ev.location, ev.costSummary, ev.summary].filter(Boolean).join(' · ')
    : [ev.dateText, ev.location, ev.costSummary, ev.summary].filter(Boolean).join('・');
  const metaDesc = trimDesc(rawDesc || ev.title, 158);

  const offer = parseOfferPrice(rawEv.costSummary, rawEv.isFree, rawEv.isPaid);
  const { startTime, endTime } = parseEventTimes(rawEv);
  const officialLinks = getOfficialEventLinks(rawEv, isEn);
  const ageInfo = getEventAgeInfo(rawEv, isEn);
  const indoor = isIndoorEvent(rawEv);
  const eventSchema = {
    '@type': 'Event',
    name: ev.title,
    description: ev.summary || metaDesc,
    url: canonicalUrl,
    startDate: `${startIso}T${startTime}+08:00`,
    endDate: `${endIso}T${endTime}+08:00`,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    inLanguage: isEn ? 'en-HK' : 'zh-HK',
    image: [ogImage],
    isAccessibleForFree: Boolean(rawEv.isFree && !rawEv.isPaid),
    typicalAgeRange: ageInfo.typicalAgeRange,
    audience: {
      '@type': 'PeopleAudience',
      audienceType: isEn ? 'Families and children' : '親子及兒童',
      ...(ageInfo.minAge !== undefined ? { suggestedMinAge: ageInfo.minAge } : {}),
      ...(ageInfo.maxAge !== undefined ? { suggestedMaxAge: ageInfo.maxAge } : {})
    },
    organizer: deriveOrganizer(rawEv),
    location: {
      '@type': 'Place',
      name: ev.location || ev.district || 'Hong Kong',
      address: {
        '@type': 'PostalAddress',
        streetAddress: ev.location || undefined,
        addressLocality: ev.district || 'Hong Kong',
        addressCountry: 'HK'
      },
      ...(typeof rawEv.lat === 'number' && typeof rawEv.lng === 'number'
        ? {
            geo: {
              '@type': 'GeoCoordinates',
              latitude: rawEv.lat,
              longitude: rawEv.lng
            }
          }
        : {})
    },
    ...(offer
      ? {
          offers: {
            '@type': 'Offer',
            ...offer,
            url: (officialLinks[0] && officialLinks[0].url) || canonicalUrl,
            availability: isEnded ? 'https://schema.org/Discontinued' : 'https://schema.org/InStock'
          }
        }
      : {})
  };

  const breadcrumbSchema = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'GO KIDS HK', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: isEn ? 'All HK Kids Events' : '香港親子活動目錄', item: `${SITE}/events` },
      { '@type': 'ListItem', position: 3, name: ev.title, item: canonicalUrl }
    ]
  };

  let guidesData = {};
  try {
    guidesData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'events-guides.json'), 'utf8'));
  } catch (_) {}
  const rawGuide = guidesData[rawEv.id];
  const guideObj = !rawGuide
    ? { overview: '', highlights: [], links: [] }
    : Array.isArray(rawGuide)
      ? { overview: '', highlights: [], links: rawGuide }
      : {
          overview: rawGuide.overview || '',
          highlights: Array.isArray(rawGuide.highlights) ? rawGuide.highlights : [],
          links: Array.isArray(rawGuide.links) ? rawGuide.links : []
        };

  const faqEntries = isEn
    ? [
        { q: `When is ${ev.title}?`, a: ev.dateText || `${startIso} to ${endIso}` },
        {
          q: `Is ${ev.title} free or is booking required?`,
          a: `${ev.costAge || ev.costSummary || (rawEv.isFree ? 'Free admission' : 'See official page')}${rawEv.needsBooking ? ' (advance booking required)' : ''}.`
        },
        {
          q: `Where is ${ev.title} and is parking available?`,
          a: `${ev.location || ev.district || 'Hong Kong'}. ${ev.parking || 'Please check nearby parking before heading out.'}`
        }
      ]
    : [
        { q: `${ev.title}幾時舉行？`, a: ev.dateText || `${startIso} 至 ${endIso}` },
        {
          q: `${ev.title}係咪免費？要唔要預約？`,
          a: `${ev.costAge || ev.costSummary || (rawEv.isFree ? '免費入場' : '詳見官方頁')}（${rawEv.needsBooking ? '須預先報名／預約' : '無須預約'}）。`
        },
        {
          q: `${ev.title}喺邊度舉行？有冇停車場？`,
          a: `地點：${ev.location || ev.district || '香港'}。泊車：${ev.parking || '出發前請查閱附近商場或公眾停車場。'}`
        }
      ];

  const faqSchema = {
    '@type': 'FAQPage',
    mainEntity: faqEntries.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a }
    }))
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [eventSchema, breadcrumbSchema, faqSchema]
  };

  const autoHighlights = [];
  if (!isEn && guideObj.highlights.length) {
    guideObj.highlights.forEach((h) => {
      if (h && h.title && h.text) autoHighlights.push({ title: String(h.title), text: String(h.text) });
    });
  } else {
    if (ev.summary) autoHighlights.push({ title: isEn ? 'What to expect' : '主打體驗', text: ev.summary });
    if (ev.costAge || ev.costSummary) {
      autoHighlights.push({
        title: isEn ? 'Fee & booking' : '費用與預約',
        text: `${ev.costAge || ev.costSummary}${rawEv.needsBooking ? (isEn ? ' (booking required)' : '（須預約）') : (isEn ? ' (walk-in)' : '（免預約）')}`
      });
    }
    if (ev.parking) autoHighlights.push({ title: isEn ? 'Parking' : '泊車資訊', text: ev.parking });
  }
  const overviewLead = !isEn && guideObj.overview
    ? guideObj.overview
    : isEn
      ? `${ev.title} takes place in ${ev.district || 'Hong Kong'} (${ev.dateText || `${startIso}–${endIso}`}).`
      : `${ev.title}於${ev.district || '香港'}舉行（${ev.dateText ? String(ev.dateText).split(/[。；]/)[0] : `${startIso} 至 ${endIso}`}），${rawEv.isFree && !rawEv.isPaid ? '免費入場' : ev.costSummary || '詳見活動資料'}。`;

  const mediaLinksHtml = (guideObj.links || [])
    .filter((l) => l && /^https?:\/\//i.test(l.url || ''))
    .map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label || l.url)}</a></li>`)
    .join('');

  // Related active events (prefer same district, then same scheduleType)
  const related = (data.events || [])
    .filter((other) => other.id !== rawEv.id && getEventEndIso(other) >= today)
    .sort((a, b) => {
      const aDist = a.district && a.district === rawEv.district ? 0 : 1;
      const bDist = b.district && b.district === rawEv.district ? 0 : 1;
      if (aDist !== bDist) return aDist - bDist;
      const aType = a.scheduleType === rawEv.scheduleType ? 0 : 1;
      const bType = b.scheduleType === rawEv.scheduleType ? 0 : 1;
      return aType - bType;
    })
    .slice(0, 6)
    .map((other) => localizeEvent(other, isEn));

  const kindLabel =
    rawEv.scheduleType === 'dated'
      ? isEn
        ? 'Limited dates'
        : '限定活動'
      : isEn
        ? 'Ongoing exhibition'
        : '長駐展覽';

  const areaSlug = getAreaSlugForEvent(rawEv);
  const distHub = getDistrictForEvent(rawEv);
  const langSuffix = isEn ? '?lang=en' : '';
  const badgesHtml = [
    `<span class="badge ${rawEv.scheduleType === 'dated' ? 'badge-limited' : 'badge-ongoing'}">${esc(kindLabel)}</span>`,
    rawEv.isFree ? `<a class="badge badge-free" href="/free${langSuffix}">${isEn ? 'Free' : '免費'}</a>` : '',
    indoor ? `<a class="badge" href="/indoor${langSuffix}">${isEn ? 'Indoor' : '室內'}</a>` : '',
    `<span class="badge">${esc(ageInfo.label)}</span>`,
    rawEv.district
      ? distHub
        ? `<a class="badge" href="/district/${distHub.slug}${langSuffix}">${esc(rawEv.district)}</a>`
        : areaSlug
          ? `<a class="badge" href="/area/${areaSlug}${langSuffix}">${esc(rawEv.district)}</a>`
          : `<span class="badge">${esc(rawEv.district)}</span>`
      : '',
    isEnded ? `<span class="badge">${isEn ? 'Ended (Archived)' : '已結束（歸檔）'}</span>` : ''
  ]
    .filter(Boolean)
    .join('');

  const linksHtml = officialLinks
    .map(
      (l) =>
        `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label || l.url)}</a></li>`
    )
    .join('');

  const relatedHtml = related
    .map((item) => {
      const href = `/event/${encodeURIComponent(item.id)}${isEn ? '?lang=en' : ''}`;
      return `<a class="event-card" href="${href}">
        <span class="event-card-title">${copyEsc(item.title)}</span>
        <span class="event-card-meta">${copyEsc([item.district, item.costSummary].filter(Boolean).join('，'))}</span>
        <p class="event-card-summary">${copyEsc(trimDesc(item.dateText || item.summary, 86))}</p>
      </a>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en-HK' : 'zh-HK'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <meta name="robots" content="${isEnded ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'}">
  <link rel="canonical" href="${esc(isEn ? enUrl : canonicalUrl)}">
  <link rel="alternate" hreflang="zh-HK" href="${esc(canonicalUrl)}">
  <link rel="alternate" hreflang="en-HK" href="${esc(enUrl)}">
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}">
  <link rel="alternate" type="text/markdown" title="GO KIDS HK LLMs Index" href="${SITE}/llms.txt">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="GO KIDS HK">
  <meta property="og:locale" content="${isEn ? 'en_HK' : 'zh_HK'}">
  <meta property="og:url" content="${esc(isEn ? enUrl : canonicalUrl)}">
  <meta property="og:title" content="${esc(pageTitle)}">
  <meta property="og:description" content="${esc(metaDesc)}">
  <meta property="og:image" content="${esc(ogImage)}">
  <meta property="og:image:alt" content="${esc(ev.title)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(pageTitle)}">
  <meta name="twitter:description" content="${esc(metaDesc)}">
  <meta name="twitter:image" content="${esc(ogImage)}">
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
        <a class="nav-link" href="${isEn ? '/events?lang=en' : '/events'}">${isEn ? 'All events' : '活動總覽'}</a>
        <a class="nav-link" href="${isEn ? `/event/${encodedId}` : `/event/${encodedId}?lang=en`}">${isEn ? '中文' : 'EN'}</a>
        <a class="nav-link nav-link-primary" href="${esc(appUrl)}">${isEn ? 'Open Calendar' : '打開互動月曆'}</a>
      </nav>
    </div>
  </header>

  <main class="wrap">
    <nav class="crumb" aria-label="Breadcrumb">
      <a href="${isEn ? '/?lang=en' : '/'}">${isEn ? 'Home' : '主頁'}</a>
      <span aria-hidden="true">/</span>
      <a href="${isEn ? '/events?lang=en' : '/events'}">${isEn ? 'All Hong Kong Kids Events' : '香港親子活動目錄'}</a>
      ${rawEv.district ? `<span aria-hidden="true">/</span><span>${copyEsc(rawEv.district)}</span>` : ''}
    </nav>

    <article class="card">
      <div class="badges">${badgesHtml}</div>
      <h1>${copyEsc(ev.title)}</h1>

      ${
        rawEv.imageUrl
          ? `<figure class="hero-media">
              <img src="${esc(ogImage)}" alt="${esc(ev.title)}" loading="eager" referrerpolicy="no-referrer">
            </figure>`
          : ''
      }

      <div class="cta-row">
        <a class="btn btn-primary" href="${esc(appUrl)}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M5 8h15M3 6h4M3 12h4M3 18h4"/></svg>
          <span>${isEn ? 'Open in Calendar (Save & Map)' : '喺月曆打開（收藏／加入日曆／地圖）'}</span>
        </a>
        <a class="btn" href="${isEn ? '/events?lang=en' : '/events'}">
          <span>${isEn ? 'Browse all HK kids events' : '睇晒全部香港親子活動'}</span>
        </a>
      </div>

      <section class="ai-overview-box" aria-labelledby="ovHeading" style="margin:18px 0;padding:16px 18px;border:1px solid var(--border-strong);border-radius:12px;background:var(--bg)">
        <h2 id="ovHeading" style="margin:0 0 8px;font-size:15px;color:var(--accent-ink)">✦ ${isEn ? 'Event Overview & Highlights' : '活動概覽與亮點'}</h2>
        <p style="margin:0 0 10px;line-height:1.65">${copyEsc(overviewLead)}</p>
        ${
          autoHighlights.length
            ? `<ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;line-height:1.55">${autoHighlights
                .map((h) => `<li><strong>${copyEsc(h.title)}：</strong>${copyEsc(h.text)}</li>`)
                .join('')}</ul>`
            : ''
        }
      </section>

      <dl class="meta-list">
        ${ev.costAge || ev.costSummary ? `<div class="meta-row"><dt>${isEn ? 'Fee & Age' : '費用與適合年齡'}</dt><dd>${copyEsc(ev.costAge || ev.costSummary)}</dd></div>` : ''}
        ${ev.dateText ? `<div class="meta-row"><dt>${isEn ? 'Date & Time' : '日期時間'}</dt><dd>${copyEsc(ev.dateText)}</dd></div>` : ''}
        ${ev.location ? `<div class="meta-row"><dt>${isEn ? 'Location' : '地點'}</dt><dd>${copyEsc(ev.location)}</dd></div>` : ''}
        ${ev.parking ? `<div class="meta-row"><dt>${isEn ? 'Parking' : '停車場及泊車資訊'}</dt><dd>${copyEsc(ev.parking)}</dd></div>` : ''}
        ${ev.summary ? `<div class="meta-row"><dt>${isEn ? 'About this event' : '活動介紹'}</dt><dd>${copyEsc(ev.summary)}</dd></div>` : ''}
        ${
          linksHtml || mediaLinksHtml
            ? `<div class="meta-row"><dt>${isEn ? 'Official & Guide Links' : '官方及介紹攻略連結'}</dt><dd><ul class="source-list">${linksHtml}${mediaLinksHtml}</ul></dd></div>`
            : ''
        }
      </dl>

      <section aria-labelledby="evFaqHeading" style="margin-top:20px;padding-top:16px;border-top:1px solid var(--border)">
        <h2 id="evFaqHeading" style="margin:0 0 10px;font-size:16px">${isEn ? 'Quick Q&A' : '常見問題'}</h2>
        <ul class="faq-list">
          ${faqEntries.map((f) => `<li class="faq-item"><h3 class="faq-q">${copyEsc(f.q)}</h3><p class="faq-a">${copyEsc(f.a)}</p></li>`).join('')}
        </ul>
      </section>
    </article>

    ${
      relatedHtml
        ? `<section aria-labelledby="relatedHeading">
            <h2 class="section-title" id="relatedHeading">${isEn ? 'More Hong Kong Family Events' : '更多香港親子活動推介'}</h2>
            <div class="event-grid">${relatedHtml}</div>
          </section>`
        : ''
    }

    <section aria-labelledby="hubsHeading">
      <h2 class="section-title" id="hubsHeading">${isEn ? 'Browse by Topic or Region' : '按主題或地區搵更多親子好去處'}</h2>
      ${renderHubNav('', isEn)}
    </section>
  </main>

  <footer class="site-footer">
    <span>GO KIDS HK｜${isEn ? 'Updated daily with Hong Kong family & kids events' : '每日更新香港親子活動、週末好去處、免費展覽及18區地圖'}</span>
    <span class="footer-links"><a href="/">主頁月曆</a><a href="/places">常駐好去處</a><a href="/events">全部活動目錄</a><a href="/?view=map">活動地圖</a></span>
    <span class="footer-operator">© Go Kids HK · Operated by Hong Kong Misting Limited・<a href="/about">About 關於我們</a>・<a href="/privacy">Privacy</a>・<a href="/llms.txt">LLMs.txt</a></span>
  </footer>
  ${renderInstallBar(isEn)}
</body>
</html>`;

  res.status(200);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (isEnded) {
    res.setHeader('X-Robots-Tag', 'noindex, follow');
  }
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
  res.send(html);
};
