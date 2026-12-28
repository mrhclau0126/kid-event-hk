// Shared helpers, hub definitions, and warm-editorial styles for GO KIDS HK SSR SEO pages.
const data = require('../events-data.json');
let enMap = {};
try {
  enMap = require('../events-en.json');
} catch (_) {
  enMap = {};
}

const SITE = 'https://gokids-hk.com';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function copyEsc(str) {
  return esc(
    String(str || '')
      .replace(/[—–]/g, '至')
      .replace(/'/g, '’')
      .replace(/"([^"]*)"/g, '「$1」')
  );
}

function safeJsonLd(obj) {
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

function getTodayHkIso() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function addDaysIso(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function getUpcomingWeekendIsos(todayIso) {
  const d = new Date(`${todayIso}T00:00:00Z`);
  const dow = d.getUTCDay(); // 0 Sun .. 6 Sat
  if (dow === 6) return [todayIso, addDaysIso(todayIso, 1)];
  if (dow === 0) return [addDaysIso(todayIso, -1), todayIso];
  const daysToSat = 6 - dow;
  const sat = addDaysIso(todayIso, daysToSat);
  return [sat, addDaysIso(sat, 1)];
}

function isEventOpenOnDate(ev, dateIso) {
  if (!ev || !dateIso) return false;
  if (ev.scheduleType === 'dated') {
    return Array.isArray(ev.dates) && ev.dates.includes(dateIso);
  }
  if (ev.ongoingRange) {
    const start = ev.ongoingRange.start || '2000-01-01';
    const end = ev.ongoingRange.end || '2099-12-31';
    if (dateIso < start || dateIso > end) return false;
    const dow = new Date(`${dateIso}T00:00:00Z`).getUTCDay();
    if (Array.isArray(ev.closedWeekdays) && ev.closedWeekdays.includes(dow)) return false;
    if (Array.isArray(ev.onlyWeekdays) && ev.onlyWeekdays.length && !ev.onlyWeekdays.includes(dow)) return false;
    return true;
  }
  return false;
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

function parseEventTimes(ev) {
  const src = [ev.primaryTime, ev.dateText].filter(Boolean).join(' ');
  const m = src.match(/(\d{1,2}):(\d{2})\s*[–—~-]\s*(\d{1,2}):(\d{2})/);
  if (!m) return { startTime: '10:00:00', endTime: '20:00:00' };
  const pad = (n) => String(Math.min(23, Math.max(0, Number(n)))).padStart(2, '0');
  return {
    startTime: `${pad(m[1])}:${m[2]}:00`,
    endTime: `${pad(m[3])}:${m[4]}:00`
  };
}

function getOfficialEventLinks(ev, isEn = false) {
  const links = Array.isArray(ev && ev.links)
    ? ev.links.filter((l) => l && /^https?:\/\//i.test(l.url || ''))
    : [];
  if (links.length) return links;
  if (ev && ev.imageKind === 'official' && /^https?:\/\//i.test(ev.imageSourceUrl || '')) {
    return [{ label: ev.sourceLabel || (isEn ? 'Official event page' : '官方活動頁'), url: ev.imageSourceUrl }];
  }
  return [];
}

function getEventAgeInfo(ev, isEn = false) {
  const tags = Array.isArray(ev && ev.tags) ? ev.tags : [];
  if (tags.includes('不限')) {
    return {
      typicalAgeRange: '0-',
      minAge: 0,
      maxAge: undefined,
      labelZh: '不限年齡',
      labelEn: 'All ages',
      label: isEn ? 'All ages' : '不限年齡'
    };
  }
  const ca = String((ev && ev.costAge) || '');
  const m = ca.match(/(?:適合(?:親子家庭及|一家大小及)?|建議|年滿|對象[為：:]?|年齡[：:]?)\s*(\d+(?:\.\d+)?)\s*(?:歲?\s*[-–—至到~]\s*(\d+(?:\.\d+)?)\s*歲|歲\s*(?:或以上|以上))/);
  if (m) {
    const lo = Number(m[1]);
    const hi = m[2] ? Number(m[2]) : null;
    if (hi !== null && lo >= 0 && hi > lo && hi <= 18) {
      const labelZh = `適合 ${lo}–${hi} 歲`;
      const labelEn = `Ages ${lo}-${hi}`;
      return { typicalAgeRange: `${lo}-${hi}`, minAge: lo, maxAge: hi, labelZh, labelEn, label: isEn ? labelEn : labelZh };
    }
    if (hi === null && lo > 0 && lo <= 15) {
      const labelZh = `適合 ${lo} 歲或以上`;
      const labelEn = `Ages ${lo}+`;
      return { typicalAgeRange: `${lo}-`, minAge: lo, maxAge: undefined, labelZh, labelEn, label: isEn ? labelEn : labelZh };
    }
  }
  if (tags.includes('學前')) {
    return { typicalAgeRange: '0-2', minAge: 0, maxAge: 2, labelZh: '適合 0–2 歲', labelEn: 'Ages 0-2', label: isEn ? 'Ages 0-2' : '適合 0–2 歲' };
  }
  if (tags.includes('幼稚園')) {
    return { typicalAgeRange: '3-5', minAge: 3, maxAge: 5, labelZh: '適合 3–5 歲', labelEn: 'Ages 3-5', label: isEn ? 'Ages 3-5' : '適合 3–5 歲' };
  }
  if (tags.includes('小學')) {
    return { typicalAgeRange: '6-12', minAge: 6, maxAge: 12, labelZh: '適合 6–12 歲', labelEn: 'Ages 6-12', label: isEn ? 'Ages 6-12' : '適合 6–12 歲' };
  }
  return {
    typicalAgeRange: '0-',
    minAge: 0,
    maxAge: undefined,
    labelZh: '不限年齡',
    labelEn: 'All ages',
    label: isEn ? 'All ages' : '不限年齡'
  };
}

function deriveOrganizer(ev) {
  const link = getOfficialEventLinks(ev)[0] || null;
  const name =
    (ev.sourceLabel && String(ev.sourceLabel).trim()) ||
    (link && link.label && String(link.label).replace(/（官方）|\(官方\)|官網/g, '').trim()) ||
    ev.district ||
    '香港活動主辦方';
  return {
    '@type': 'Organization',
    name,
    ...(link ? { url: link.url } : {})
  };
}

function resolveImageUrl(url) {
  if (!url || typeof url !== 'string') return `${SITE}/og-share.jpg?v=3`;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('./')) return `${SITE}/${url.slice(2)}`;
  if (url.startsWith('/')) return `${SITE}${url}`;
  return `${SITE}/${url}`;
}

function localizeEvent(ev, isEn) {
  if (!isEn) return ev;
  const tr = enMap[ev.id];
  if (!tr) return ev;
  return {
    ...ev,
    title: tr.title || ev.title,
    summary: tr.summary || ev.summary,
    location: tr.location || ev.location,
    dateText: tr.dateText || ev.dateText,
    costAge: tr.costAge || ev.costAge,
    costSummary: tr.costSummary || ev.costSummary,
    parking: tr.parking || ev.parking,
    parkingShort: tr.parkingShort || ev.parkingShort
  };
}

function parseOfferPrice(costSummary, isFree, isPaid) {
  if (isFree && !isPaid) return { price: '0', priceCurrency: 'HKD' };
  const m = String(costSummary || '').match(/\$\s*(\d[\d,]*)/);
  if (m) {
    return { price: m[1].replace(/,/g, ''), priceCurrency: 'HKD' };
  }
  return null;
}

function trimDesc(text, maxLen = 158) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + '…';
}

function hasTag(ev, list) {
  const tags = Array.isArray(ev.tags) ? ev.tags : [];
  return list.some((t) => tags.includes(t));
}

function getAreaSlugForEvent(ev) {
  const r = ev.region || '';
  if (r === '港島') return 'hk-island';
  if (r === '九龍西' || r === '九龍東') return 'kowloon';
  if (r === '新界東') return 'nt-east';
  if (r === '新界西' || r === '青衣／荃灣' || r === '葵青' || r === '大嶼山') return 'nt-west';
  return null;
}

// Christmas and winter-festival events, by title or summary.
const XMAS_RE = /聖誕|Christmas|Xmas|冬日|Winter|報佳音|Carol|胡桃夾子|Nutcracker|聖誕老人|Santa|飄雪|聖誕樹|聖誕市集/i;
// Indoor (rain-proof) events: tagged indoor or held in a mall, museum, theatre, cinema or similar;
// purely outdoor outings (hiking, farms, beaches, camping, cycling, open-air venues) are left out.
const INDOOR_VENUE_RE = /商場|博物館|科學館|太空館|藝術館|M\+|故宮|圖書館|Playhouse|室內|戲院|電影|劇院|劇場|文化中心|大會堂|展覽館|會展|博覽館/;
const OUTDOOR_ONLY_RE = /行山|農莊|農場|沙灘|露營|單車|郊野|遠足|露天/;
function isIndoorEvent(ev) {
  const tags = Array.isArray(ev.tags) ? ev.tags : [];
  const taggedIndoor = tags.includes('室內');
  if (ev.isOutdoor && !taggedIndoor) return false;
  if (OUTDOOR_ONLY_RE.test(`${ev.title || ''} ${ev.location || ''}`)) return false;
  return taggedIndoor || tags.includes('商場活動') || INDOOR_VENUE_RE.test(`${ev.title || ''} ${ev.location || ''}`);
}

const TOPIC_HUBS = [
  {
    slug: 'weekend',
    path: '/weekend',
    navZh: '今個週末',
    navEn: 'This Weekend',
    titleZh: '今個週末香港親子好去處｜星期六日限定活動及免費放電推介｜GO KIDS HK',
    titleEn: 'Hong Kong Weekend Kids Events | Saturday & Sunday Family Activities | GO KIDS HK',
    h1Zh: '今個週末香港親子好去處',
    h1En: 'Hong Kong Weekend Kids & Family Events',
    introZh: '精選今個星期六、日進行中嘅香港限定親子活動、免費市集、見面會、工作坊及商場展覽，附地點、泊車及官方來源，方便家長即刻計劃週末行程。',
    introEn: 'Curated Hong Kong family events happening this Saturday and Sunday — limited sessions, markets, workshops, and ongoing mall exhibitions with parking details.',
    appHref: '/?view=weekends',
    match: (ev, today) => {
      const [sat, sun] = getUpcomingWeekendIsos(today);
      return isEventOpenOnDate(ev, sat) || isEventOpenOnDate(ev, sun);
    },
    faqsZh: [
      {
        q: '點樣搵今個週末香港免費親子活動？',
        a: '你可以喺呢頁睇標註「免費」嘅週末活動，或者打開免費親子好去處專頁，亦可直接進入互動月曆按「免費」一鍵篩選。'
      },
      {
        q: '週末活動資料幾時更新？',
        a: '網站每日追蹤官方機構、商場及主辦方網站更新資料，並附官方來源連結，建議出發前再核實最新場次及天氣安排。'
      }
    ]
  },
  {
    slug: 'christmas',
    path: '/christmas',
    navZh: '聖誕好去處',
    navEn: 'Christmas',
    titleZh: '2026 香港聖誕親子好去處｜免費商場打卡・聖誕市集・親子工作坊與報佳音｜GO KIDS HK',
    titleEn: 'Christmas 2026 in Hong Kong for Families | Mall Displays, Markets, Workshops & Carols | GO KIDS HK',
    h1Zh: '2026 香港聖誕親子好去處',
    h1En: 'Christmas 2026 Family Events in Hong Kong',
    introZh: '整理全港 2026 年聖誕及冬日親子活動：免費商場聖誕佈置同飄雪、聖誕市集、親子工作坊、聖誕音樂會、報佳音同胡桃夾子演出，附日期、地點、交通及泊車資料。',
    introEn: 'Hong Kong Christmas and winter family events for 2026: free mall displays and snow shows, Christmas markets, workshops, carol concerts and Nutcracker performances, with dates, transport and parking.',
    appHref: '/?q=%E8%81%96%E8%AA%95',
    match: (ev) => XMAS_RE.test(`${ev.title || ''} ${ev.summary || ''}`),
    faqsZh: [
      {
        q: '2026 香港有邊啲免費聖誕親子好去處？',
        a: '各大商場嘅聖誕佈置、飄雪表演、打卡位同部分聖誕市集都係免費入場。呢頁每項活動都有「免費」標記，亦可以開免費親子活動專頁一次睇晒。'
      },
      {
        q: '聖誕活動有冇交通同泊車資料？',
        a: '每個活動詳情頁都列出地點、就近港鐵站出口同附近停車場資料，聖誕期間商場泊車位較緊張，建議預早出發或搭港鐵。'
      },
      {
        q: '聖誕工作坊同表演使唔使預約？',
        a: '工作坊、音樂會同劇場多數要預先報名或買飛，商場佈置同市集一般即場入場。詳情頁會標明「要報名／預約」，並附主辦單位官方連結。'
      }
    ]
  },
  {
    slug: 'new-year',
    path: '/new-year',
    navZh: '除夕／元旦好去處',
    navEn: 'New Year 2027',
    titleZh: '2027 香港除夕元旦親子好去處｜跨年倒數煙花・1 月免費活動・室內放電推介｜GO KIDS HK',
    titleEn: 'New Year 2027 & January Family Events in Hong Kong | NYE Countdown, Free & Indoor Picks | GO KIDS HK',
    h1Zh: '2027 香港除夕元旦親子好去處・1 月免費活動',
    h1En: 'New Year 2027 & January Kids Events in Hong Kong',
    introZh: '一頁睇齊 2026 除夕至 2027 元旦長假期（12/31–1/3）及 1 月香港親子好去處：維港跨年倒數煙花、無人機匯演、免費手作市集、室內商場展覽及 1 月親子工作坊，附地點、交通及泊車資訊。',
    introEn: 'Curated Hong Kong family events for New Year’s Eve through Jan 3, 2027 and January: Victoria Harbour fireworks, drone shows, free holiday markets, indoor exhibitions, and kids workshops with transport and parking.',
    appHref: '/?view=calendar',
    match: (ev) => {
      const nyeDays = ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
      const openOverNye = nyeDays.some((d) => isEventOpenOnDate(ev, d));
      const inJanDated =
        ev.scheduleType === 'dated' &&
        Array.isArray(ev.dates) &&
        ev.dates.some((d) => d >= '2027-01-01' && d <= '2027-01-31');
      return openOverNye || inJanDated;
    },
    buildSections: (matched, isEn) => {
      const nyeDays = ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
      const isNyeOpen = (ev) => nyeDays.some((d) => isEventOpenOnDate(ev, d));
      const countdownRe = /除夕|倒數|跨年|煙花|無人機|元旦|新年|2027/;
      const countdown = matched.filter(
        (ev) =>
          isNyeOpen(ev) &&
          (ev.scheduleType === 'dated' || countdownRe.test(`${ev.title || ''} ${ev.summary || ''}`))
      );
      const countdownIds = new Set(countdown.map((e) => e.id));
      const freeNye = matched.filter((ev) => isNyeOpen(ev) && ev.isFree && !countdownIds.has(ev.id));
      const freeIds = new Set(freeNye.map((e) => e.id));
      const indoorNye = matched.filter(
        (ev) => isNyeOpen(ev) && isIndoorEvent(ev) && !countdownIds.has(ev.id) && !freeIds.has(ev.id)
      );
      const shownIds = new Set([...countdownIds, ...freeIds, ...indoorNye.map((e) => e.id)]);
      const janDated = matched.filter(
        (ev) =>
          ev.scheduleType === 'dated' &&
          !shownIds.has(ev.id) &&
          Array.isArray(ev.dates) &&
          ev.dates.some((d) => d >= '2027-01-04' && d <= '2027-01-31')
      );
      const sections = [
        {
          id: 'nye-countdown',
          title: isEn
            ? `NYE Countdown, Fireworks & Holiday Specials (Dec 31–Jan 3, ${countdown.length})`
            : `除夕倒數・煙花及跨年限定活動（12/31–1/3・${countdown.length} 項）`,
          items: countdown
        },
        {
          id: 'nye-free',
          title: isEn
            ? `Free New Year Holiday Activities (Dec 31–Jan 3, ${freeNye.length})`
            : `元旦假期免費好去處（12/31–1/3・${freeNye.length} 項）`,
          items: freeNye
        },
        {
          id: 'nye-indoor',
          title: isEn
            ? `Indoor & Rainy-Day Picks Over New Year (${indoorNye.length})`
            : `室內落雨都玩得（12/31–1/3 商場・展覽・${indoorNye.length} 項）`,
          items: indoorNye
        },
        {
          id: 'jan-picks',
          title: isEn
            ? `More January 2027 Limited-Date Kids Events (${janDated.length})`
            : `2027 年 1 月精選限定親子活動（${janDated.length} 項）`,
          items: janDated
        }
      ];
      return sections.filter((s) => s.items.length > 0);
    },
    faqsZh: [
      {
        q: '2027 香港除夕倒數煙花同元旦有咩免費親子活動？',
        a: '12 月 31 日晚有旅發局「2027 香港跨年倒數」維港煙花音樂匯演及西九聖誕小鎮「Cheers to 2027」（開到凌晨 1 時）；1 月 1 至 2 日日間重頭戲係尖沙咀文化中心免費「2027 香港龍獅節」（30 條祥龍 138 頭醒獅巡遊＋非遺攤位），1 月 1 日晚亦有維港 2,000 架無人機展演、啟德 AIRSIDE 跨年市集及九龍灣零碳天地職業體驗。'
      },
      {
        q: '帶幼兒除夕唔想捱到午夜迫維港，有咩適合早啲去嘅跨年選擇？',
        a: '全港暫未見官方公布 8–9 點幼兒早場倒數派對；帶幼童家庭建議揀西九文化區聖誕小鎮（除夕中午 12 時起開放，下晝行到入夜睇燈）或中環海濱 AIA 友邦嘉年華日間場，既感受到節日氣氛又唔會過夜。'
      },
      {
        q: '元旦假期（1 月 1 至 3 日）帶小朋友落雨去邊好？',
        a: '可揀全室內免費或商場場地，包括香港科學館及太空館特備展覽、沙田文化博物館兒童探知館、將軍澳東港城 MegaHouse 動漫展（1/1 延長至 22:00）、啟德 AIRSIDE 室內市集、九龍灣零碳天地及海港城、朗豪坊等大型商場主題展。'
      },
      {
        q: '2027 年 1 月香港免費親子工作坊使唔使提早報名？',
        a: '部分人氣免費活動（例如上水塱原自然生態公園 1 月導賞團、香港科學館工作坊、建造業零碳天地及圖書館工作坊）須預先網上登記或抽籤；呢頁每張活動卡都標明開放日子，點擊入詳情頁即有官方報名連結及交通泊車資訊。'
      }
    ]
  },
  {
    slug: 'free',
    path: '/free',
    navZh: '免費親子活動',
    navEn: 'Free Events',
    titleZh: '香港免費親子好去處｜免費商場展覽、市集、戶外放電活動合集｜GO KIDS HK',
    titleEn: 'Free Kids & Family Activities in Hong Kong | GO KIDS HK',
    h1Zh: '香港免費親子好去處合集',
    h1En: 'Free Kids & Family Activities in Hong Kong',
    introZh: '集合全港最新免費入場親子活動，包括商場節日主題展、週末市集、卡通見面會、戶外嘉年華及社區開放日，零門票都可以同小朋友開心放電。',
    introEn: 'Free-admission Hong Kong family events including mall exhibitions, weekend markets, outdoor carnivals, character meet-and-greets, and community open days.',
    appHref: '/?view=directory&filter=free',
    match: (ev) => Boolean(ev.isFree),
    faqsZh: [
      {
        q: '免費親子活動使唔使預先報名？',
        a: '大部分商場展覽、市集及戶外打卡展都可以免費即場入場；部分見面會或工作坊需要即日排隊領籌或網上預約，每頁詳情均已標明。'
      },
      {
        q: '有冇附設停車場資料？',
        a: '每個活動詳情頁都盡量列出商場或附近停車場收費及免費泊車優惠，方便揸車家庭部署。'
      }
    ]
  },
  {
    slug: 'indoor',
    path: '/indoor',
    navZh: '室內及落雨好去處',
    navEn: 'Indoor & Rainy Day',
    titleZh: '香港室內親子好去處｜落雨放電・免費商場活動・博物館及工作坊｜GO KIDS HK',
    titleEn: 'Indoor Kids Activities in Hong Kong | Rainy Day Ideas, Malls, Museums & Workshops | GO KIDS HK',
    h1Zh: '香港室內及落雨親子好去處',
    h1En: 'Indoor & Rainy Day Family Activities in Hong Kong',
    introZh: '落雨、太熱或者天氣唔穩定都唔怕：精選全港室內親子活動，包括商場主題展同見面會、博物館及科學館、室內遊樂場、劇場、親子電影同工作坊，附交通及泊車資料。',
    introEn: 'Rain-proof Hong Kong family activities: mall exhibitions and meet-and-greets, museums and the Science Museum, indoor playgrounds, theatre, family films and workshops, with transport and parking.',
    appHref: '/?view=directory',
    match: (ev) => isIndoorEvent(ev),
    faqsZh: [
      {
        q: '香港落雨帶小朋友去邊度放電好？',
        a: '可以揀商場主題展同見面會、室內遊樂場、科學館同博物館，或者睇兒童劇同親子電影。呢頁只列室內進行嘅活動，唔會包括行山、農莊、沙灘等戶外行程。'
      },
      {
        q: '有邊啲免費室內親子活動？',
        a: '商場聖誕及節日佈置、卡通見面會同部分博物館展覽都係免費。呢頁每項活動都有「免費」標記，亦可以開免費親子活動專頁篩選。'
      },
      {
        q: '室內活動使唔使預約？',
        a: '商場展覽一般即場參觀；室內遊樂場、工作坊同劇場多數要預約或買飛。詳情頁會標明「要報名／預約」，並附官方連結。'
      }
    ]
  },
  {
    slug: 'outdoor',
    path: '/outdoor',
    navZh: '戶外及大自然',
    navEn: 'Outdoor & Nature',
    titleZh: '香港戶外親子好去處｜農莊、森林探索、海濱嘉年華、大自然體驗｜GO KIDS HK',
    titleEn: 'Outdoor & Nature Kids Activities in Hong Kong | GO KIDS HK',
    h1Zh: '香港戶外及大自然親子好去處',
    h1En: 'Outdoor & Nature Family Activities in Hong Kong',
    introZh: '精選全港戶外親子放電活動：親子有機農莊、森林自然體驗班、觀鳥生態導賞、海濱充氣嘉年華及草地市集，帶小朋友親近香港大自然。',
    introEn: 'Outdoor Hong Kong kids activities from organic farms, forest school playgroups, and birdwatching walks to harbourfront carnivals and open-air markets.',
    appHref: '/?view=directory&filter=%E6%88%B6%E5%A4%96',
    match: (ev) => Boolean(ev.isOutdoor) || hasTag(ev, ['戶外', '大自然', '行山']),
    faqsZh: [
      {
        q: '落雨或天氣唔好點算？',
        a: '所有戶外活動均對天氣敏感，建議出發前查閱主辦方官方連結嘅惡劣天氣安排，或切換到商場展覽／文藝專頁作後備方案。'
      }
    ]
  },
  {
    slug: 'workshops',
    path: '/workshops',
    navZh: '親子工作坊',
    navEn: 'Workshops',
    titleZh: '香港親子工作坊及兒童體驗班｜STEAM、烘焙、手作、森林自然班｜GO KIDS HK',
    titleEn: 'Hong Kong Kids Workshops & Classes | STEAM, Baking & Crafts | GO KIDS HK',
    h1Zh: '香港親子工作坊及兒童體驗班',
    h1En: 'Hong Kong Kids Workshops & Hands-On Classes',
    introZh: '搜羅全港最新親子工作坊：STEAM 科學體驗、親子烘焙、手作工藝、音樂律動及自然探索課，列出適合年齡、費用、地點及官方報名連結。',
    introEn: 'Hands-on Hong Kong kids workshops covering STEAM, baking, crafts, music, and nature experiential classes with age guidance and booking links.',
    appHref: '/?view=directory&filter=%E5%B7%A5%E4%BD%9C%E5%9D%8A',
    match: (ev) => hasTag(ev, ['工作坊']),
    faqsZh: [
      {
        q: '親子工作坊適合幾歲小朋友參加？',
        a: '各個工作坊年齡要求唔同（由 1.5 歲幼兒親子班到小學 STEAM 班都有），請按活動詳情頁嘅「費用與適合年齡」及官方報名頁核對。'
      }
    ]
  },
  {
    slug: 'markets',
    path: '/markets',
    navZh: '親子市集',
    navEn: 'Markets',
    titleZh: '香港週末親子市集及嘉年華｜聖誕市集、兒童市集、海濱市集｜GO KIDS HK',
    titleEn: 'Hong Kong Family Markets & Weekend Carnivals | GO KIDS HK',
    h1Zh: '香港週末親子市集及嘉年華',
    h1En: 'Hong Kong Family Markets & Weekend Carnivals',
    introZh: '整理港九新界週末市集、節日主題市集、兒童小檔主市集及親子嘉年華，一次睇清開放日期、地點、入場費同交通泊車。',
    introEn: 'Weekend markets, festive fairs, kids markets, and family carnivals across Hong Kong Island, Kowloon, and the New Territories.',
    appHref: '/?view=directory&filter=%E5%B8%82%E9%9B%86',
    match: (ev) => hasTag(ev, ['市集']),
    faqsZh: [
      {
        q: '香港親子市集通常星期幾開？',
        a: '大部分市集集中在星期六、日及公眾假期開放，部分節日市集平日亦會營業，建議先睇詳情頁日期時間。'
      }
    ]
  },
  {
    slug: 'meetups',
    path: '/meetups',
    navZh: '見面會及商場展',
    navEn: 'Meetups & Mall Shows',
    titleZh: '香港卡通見面會及商場親子展覽｜打卡佈置、飄雪、期間限定店｜GO KIDS HK',
    titleEn: 'Hong Kong Character Meet & Greets & Mall Exhibitions | GO KIDS HK',
    h1Zh: '香港卡通見面會及商場親子展覽',
    h1En: 'Hong Kong Character Meet & Greets & Mall Exhibitions',
    introZh: '一覽全港商場最新卡通主題展覽、角色見面會、飄雪光影匯演及打卡互動區，落雨天室內放電首選，附免費泊車及領籌須知。',
    introEn: 'Indoor mall character exhibitions, meet-and-greets, snow shows, and interactive family zones across Hong Kong — ideal rainy-day outings.',
    appHref: '/?view=directory&filter=%E8%A6%8B%E9%9D%A2%E6%9C%83',
    match: (ev) => hasTag(ev, ['見面會', '商場活動']),
    faqsZh: [
      {
        q: '商場卡通見面會要唔要提早攞籌？',
        a: '人氣角色見面會多數需要即日排隊領免費入場券或憑商場電子消費換領，各活動頁已整理好官方換領時間及方法。'
      }
    ]
  },
  {
    slug: 'culture',
    path: '/culture',
    navZh: '文藝及博物館',
    navEn: 'Arts & Museums',
    titleZh: '香港親子文藝、音樂會及博物館活動｜展覽、演出、社區開放日｜GO KIDS HK',
    titleEn: 'Hong Kong Family Arts, Concerts & Museum Events | GO KIDS HK',
    h1Zh: '香港親子文藝、音樂會及博物館活動',
    h1En: 'Hong Kong Family Arts, Concerts & Museum Events',
    introZh: '精選適合一家大細欣賞嘅兒童音樂會、芭蕾舞劇、博物館親子日、藝術展覽及 NGO 社區文化活動，培養小朋友藝術與文化興趣。',
    introEn: 'Family concerts, ballet, museum family days, art exhibitions, and community cultural programs curated for Hong Kong families.',
    appHref: '/?view=directory&filter=%E6%96%87%E8%97%9D',
    match: (ev) => hasTag(ev, ['文藝', '人文', '展覽', 'NGO／社區']),
    faqsZh: [
      {
        q: '兒童音樂會同演出有冇最低年齡限制？',
        a: '不同演出場地（如香港文化中心、大會堂、故宮文化博物館）年齡限制由 0 歲至 6 歲不等，購票前請先核對詳情頁及官方票務規定。'
      }
    ]
  }
];

const AREA_HUBS = [
  {
    slug: 'hk-island',
    path: '/area/hk-island',
    navZh: '港島好去處',
    navEn: 'HK Island',
    titleZh: '港島親子好去處｜中環、灣仔、銅鑼灣、太古、港島南最新活動｜GO KIDS HK',
    titleEn: 'Hong Kong Island Kids & Family Events | Central, Wan Chai & Taikoo | GO KIDS HK',
    h1Zh: '港島親子好去處及最新活動',
    h1En: 'Hong Kong Island Kids & Family Events',
    introZh: '整理香港島各區（中環、金鐘、灣仔、銅鑼灣、太古、北角、香港仔及港島南）最新親子活動、市集、海濱展覽及工作坊。',
    introEn: 'Latest kids and family activities across Hong Kong Island including Central, Admiralty, Wan Chai, Causeway Bay, Taikoo, North Point, and Island South.',
    appHref: '/?view=map',
    match: (ev) => getAreaSlugForEvent(ev) === 'hk-island'
  },
  {
    slug: 'kowloon',
    path: '/area/kowloon',
    navZh: '九龍好去處',
    navEn: 'Kowloon',
    titleZh: '九龍親子好去處｜尖沙咀、西九、旺角、九龍塘、觀塘、啟德活動｜GO KIDS HK',
    titleEn: 'Kowloon Kids & Family Events | TST, West Kowloon, Kai Tak & Kwun Tong | GO KIDS HK',
    h1Zh: '九龍親子好去處及最新活動',
    h1En: 'Kowloon Kids & Family Events',
    introZh: '集合九龍東西各區（尖沙咀、西九文化區、旺角、奧運、九龍塘、紅磡、觀塘、九龍灣、啟德及鑽石山）商場展覽、見面會、市集及親子工作坊。',
    introEn: 'Family events across Kowloon including Tsim Sha Tsui, West Kowloon, Mong Kok, Olympic, Kowloon Tong, Kwun Tong, Kowloon Bay, and Kai Tak.',
    appHref: '/?view=map',
    match: (ev) => getAreaSlugForEvent(ev) === 'kowloon'
  },
  {
    slug: 'nt-west',
    path: '/area/nt-west',
    navZh: '新界西及大嶼山',
    navEn: 'NT West & Lantau',
    titleZh: '新界西及大嶼山親子好去處｜荃灣、青衣、屯門、元朗、天水圍、東涌｜GO KIDS HK',
    titleEn: 'New Territories West & Lantau Kids Events | Tsuen Wan, Tuen Mun & Yuen Long | GO KIDS HK',
    h1Zh: '新界西及大嶼山親子好去處',
    h1En: 'New Territories West & Lantau Family Events',
    introZh: '搜羅荃灣、青衣、葵芳、屯門、元朗、天水圍、馬灣及東涌大嶼山最新商場活動、親子農莊、生態團及週末市集，附泊車資訊。',
    introEn: 'Curated family outings across Tsuen Wan, Tsing Yi, Kwai Chung, Tuen Mun, Yuen Long, Tin Shui Wai, Ma Wan, Tung Chung, and Lantau.',
    appHref: '/?view=map',
    match: (ev) => getAreaSlugForEvent(ev) === 'nt-west'
  },
  {
    slug: 'nt-east',
    path: '/area/nt-east',
    navZh: '新界東好去處',
    navEn: 'NT East',
    titleZh: '新界東親子好去處｜沙田、大埔、西沙、馬鞍山、將軍澳、西貢、北區｜GO KIDS HK',
    titleEn: 'New Territories East Kids Events | Sha Tin, Tai Po, Sai Kung & TKO | GO KIDS HK',
    h1Zh: '新界東親子好去處及最新活動',
    h1En: 'New Territories East Kids & Family Events',
    introZh: '一覽沙田、馬鞍山、大埔、西沙 GO PARK、將軍澳、西貢及粉嶺上水最新親子戶外探索、森林班、商場展覽及週末好去處。',
    introEn: 'Family activities across Sha Tin, Ma On Shan, Tai Po, Sai Sha GO PARK, Tseung Kwan O, Sai Kung, Fanling, and Sheung Shui.',
    appHref: '/?view=map',
    match: (ev) => getAreaSlugForEvent(ev) === 'nt-east'
  }
];

const ALL_HUBS = [...TOPIC_HUBS, ...AREA_HUBS];

function renderHubNav(currentPath, isEn) {
  const links = [
    { path: '/events', label: isEn ? 'All Events' : '全部活動' },
    { path: '/places', label: isEn ? 'Parks & Places' : '常駐公園・好去處' },
    { path: '/indoor-playrooms', label: isEn ? 'Free Indoor Playrooms' : '免費室內遊戲室' },
    ...ALL_HUBS.map((h) => ({ path: h.path, label: isEn ? h.navEn : h.navZh }))
  ];
  return `<nav class="hub-pills" aria-label="${isEn ? 'Browse by topic or region' : '按主題及地區瀏覽'}">
    ${links
      .map((item) => {
        const href = `${item.path}${isEn ? '?lang=en' : ''}`;
        const active = item.path === currentPath ? ' is-active' : '';
        return `<a class="hub-pill${active}" href="${href}">${esc(item.label)}</a>`;
      })
      .join('')}
  </nav>`;
}

const SHARED_CSS = `/* Hallmark · shape: app screen · genre: editorial · theme: warm-editorial · v2.0.0 */
:root {
  --bg: #f8f4ea;
  --surface: #fffdf7;
  --surface-raised: #f3eee3;
  --ink: #30231c;
  --ink-2: #564437;
  --ink-3: #6a5849;
  --accent: #9d3c26;
  --accent-hover: #81301e;
  --accent-soft: #f6e2d7;
  --ink-on-accent: #fffdf7;
  --green: #1d6440;
  --green-soft: #e3f0e8;
  --slate: #2b4f68;
  --slate-soft: #e3ecf2;
  --border: rgba(58, 39, 26, 0.15);
  --border-strong: rgba(58, 39, 26, 0.28);
  --font-sans: 'Nunito', 'Noto Sans HK', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
  --radius-sm: 8px;
  --radius-md: 12px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
}
*, *::before, *::after { box-sizing: border-box; }
html, body { overflow-x: clip; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
a:focus-visible, button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.topbar {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 10;
}
.topbar-inner {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--space-3) var(--space-4);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--ink);
  text-decoration: none;
  min-height: 44px;
}
.brand:hover { text-decoration: none; }
.brand img { width: 40px; height: 43px; display: block; }
.brand-name { font-weight: 700; font-size: 16px; line-height: 1.2; color: var(--ink); }
.brand-sub { font-size: 12px; color: var(--ink-3); }
.top-links { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
.nav-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
}
.nav-link:hover { background: var(--surface-raised); text-decoration: none; }
.nav-link:active { transform: translateY(1px); }
.nav-link-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--ink-on-accent);
}
.nav-link-primary:hover { background: var(--accent-hover); color: var(--ink-on-accent); }
.wrap {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-4) var(--space-8);
}
.crumb {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  font-size: 14px;
  color: var(--ink-3);
  margin: 0 0 var(--space-4);
}
.crumb a { color: var(--ink-2); }
.hub-pills {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0 0 var(--space-6);
}
.hub-pill {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--ink-2);
  font-size: 14px;
  font-weight: 600;
}
.hub-pill:hover { background: var(--surface-raised); text-decoration: none; color: var(--ink); }
.hub-pill:active { transform: translateY(1px); }
.hub-pill.is-active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--ink-on-accent);
}
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: var(--space-6);
}
.badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0 0 var(--space-3);
}
.badge {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: var(--surface-raised);
  color: var(--ink-2);
}
a.badge { min-height: 36px; padding: 6px 12px; }
a.badge:hover { text-decoration: none; border-color: var(--border-strong); filter: brightness(0.96); }
.badge-limited { background: var(--accent-soft); color: var(--accent); }
.badge-ongoing { background: var(--slate-soft); color: var(--slate); }
.badge-free { background: var(--green-soft); color: var(--green); }
h1 {
  margin: 0 0 var(--space-4);
  font-size: clamp(22px, 3vw, 30px);
  line-height: 1.3;
  letter-spacing: -0.01em;
  text-wrap: balance;
}
.hero-media {
  margin: 0 0 var(--space-6);
  border-radius: var(--radius-sm);
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--surface-raised);
}
.hero-media img {
  display: block;
  width: 100%;
  max-height: 480px;
  object-fit: cover;
}
.cta-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin: var(--space-4) 0 var(--space-6);
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: 44px;
  padding: 0 var(--space-4);
  border-radius: var(--radius-sm);
  font-size: 15px;
  font-weight: 600;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--ink);
  text-decoration: none;
}
.btn:hover { background: var(--surface-raised); text-decoration: none; }
.btn:active { transform: translateY(1px); }
.btn-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--ink-on-accent);
}
.btn-primary:hover { background: var(--accent-hover); color: var(--ink-on-accent); }
.meta-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-4);
  margin: 0;
  padding: var(--space-4) 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}
.meta-row dt {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-3);
  margin: 0 0 var(--space-1);
}
.meta-row dd {
  margin: 0;
  color: var(--ink);
  font-size: 15px;
}
.mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.section-title {
  margin: var(--space-8) 0 var(--space-3);
  font-size: 19px;
  line-height: 1.35;
  text-wrap: balance;
}
section[id], h2[id], h3[id] { scroll-margin-top: 84px; }
.event-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-4);
}
.event-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  color: var(--ink);
  text-decoration: none;
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), border-color 180ms ease, box-shadow 180ms ease;
}
.event-card:hover { border-color: var(--border-strong); text-decoration: none; transform: translateY(-2px); box-shadow: 0 8px 20px rgba(48, 35, 28, 0.08); }
.event-card:active { transform: scale(0.985); }
.event-card-thumb {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background: var(--surface-raised);
  margin-bottom: var(--space-1);
  display: block;
}
.event-card-title { font-weight: 700; font-size: 16px; line-height: 1.35; color: var(--ink); }
.event-card-meta { font-size: 14px; color: var(--ink-2); }
.event-card-summary { font-size: 15px; color: var(--ink-3); margin: 0; }
.faq-list {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}
.faq-item {
  padding: var(--space-4);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}
.faq-q { margin: 0 0 var(--space-2); font-size: 16px; font-weight: 700; color: var(--ink); }
.faq-a { margin: 0; font-size: 15px; color: var(--ink-2); }
.source-list { list-style: none; padding: 0; margin: var(--space-2) 0 0; display: flex; flex-wrap: wrap; gap: var(--space-2); }
.source-list a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  font-size: 14px;
  color: var(--ink-2);
  background: var(--surface-raised);
}
.site-footer {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-4) var(--space-8);
  border-top: 1px solid var(--border);
  color: var(--ink-3);
  font-size: 14px;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-3);
}
.footer-operator {
  flex-basis: 100%;
  font-size: 12px;
}
.footer-links {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-4);
}
.seo-install-bar {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(14px + env(safe-area-inset-bottom));
  z-index: 90;
  max-width: 440px;
  margin-inline: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px 10px 12px;
  background: var(--surface);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  box-shadow: 0 10px 28px rgba(42, 31, 22, 0.14);
}
.seo-install-bar[hidden] { display: none; }
.seo-install-icon {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border: 1px solid var(--border);
  object-fit: cover;
}
.seo-install-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  line-height: 1.35;
  color: var(--ink-3);
}
.seo-install-copy strong {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.seo-install-copy span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.seo-install-cta {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}
.seo-install-close {
  flex-shrink: 0;
  min-width: 44px;
  min-height: 44px;
  border: none;
  background: transparent;
  color: var(--ink-3);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
@media (max-width: 640px) {
  .card { padding: var(--space-4); }
  .topbar-inner { flex-wrap: wrap; }
  .site-footer { padding-bottom: 96px; }
  section[id], h2[id], h3[id] { scroll-margin-top: 164px; }
}
@media (prefers-reduced-motion: reduce) {
  .event-card, .btn, .hub-pill, .nav-link { transition: none !important; transform: none !important; }
}`;

function renderInstallBar(isEn) {
  const href = isEn ? '/?install=1&from=seo&lang=en' : '/?install=1&from=seo';
  const title = isEn ? 'Add GO KIDS HK to Home Screen' : '裝 GO KIDS HK 落手機主畫面';
  const sub = isEn ? 'Free Web App · Daily HK family events' : '免費免 App Store・隨時睇全港親子活動';
  const cta = isEn ? 'Install' : '立即安裝';
  const closeLabel = isEn ? 'Dismiss' : '暫時唔使';
  return `<div class="seo-install-bar" id="seoInstallBar" role="region" aria-label="${esc(title)}" hidden>
    <img class="seo-install-icon" src="/icon-192.png?v=3" alt="" width="38" height="38" aria-hidden="true">
    <div class="seo-install-copy"><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>
    <a class="seo-install-cta" href="${href}">${esc(cta)}</a>
    <button type="button" class="seo-install-close" id="seoInstallClose" aria-label="${esc(closeLabel)}">&times;</button>
  </div>
  <script>(function(){try{var k='kidEventHk.installBannerDismissed.v1';var app=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true;var mob=window.matchMedia&&window.matchMedia('(max-width: 768px)').matches;var d=Number(localStorage.getItem(k)||0);if(app||!mob||(d&&Date.now()-d<7*86400000))return;var bar=document.getElementById('seoInstallBar');var btn=document.getElementById('seoInstallClose');if(!bar)return;setTimeout(function(){bar.hidden=false;},2000);if(btn)btn.addEventListener('click',function(){bar.hidden=true;try{localStorage.setItem(k,String(Date.now()));}catch(_){}});}catch(_){}})();</script>`;
}

module.exports = {
  SITE,
  data,
  enMap,
  esc,
  copyEsc,
  safeJsonLd,
  getTodayHkIso,
  getUpcomingWeekendIsos,
  isEventOpenOnDate,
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
  hasTag,
  getAreaSlugForEvent,
  TOPIC_HUBS,
  AREA_HUBS,
  ALL_HUBS,
  renderHubNav,
  renderInstallBar,
  SHARED_CSS
};
