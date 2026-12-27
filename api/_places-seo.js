// Shared helpers, play-function hubs, and Hong Kong 18-district definitions
// for GO KIDS HK evergreen Places & District SSR SEO pages.
// Strict Separation: reads permanent places exclusively from ../places-data.json.
const placesData = require('../places-data.json');
const {
  SITE,
  esc,
  copyEsc,
  resolveImageUrl,
  trimDesc
} = require('./_seo-shared');

const PLACE_CAT_META = {
  park: { zh: '公園／遊樂場', en: 'Parks & Playgrounds', shortZh: '公園', badgeCls: 'badge-cat-park' },
  mallpark: { zh: '商場公園', en: 'Mall Playgrounds', shortZh: '商場公園', badgeCls: 'badge-cat-mallpark' },
  indoor: { zh: '免費室內遊戲室', en: 'Indoor Playrooms', shortZh: '室內遊戲室', badgeCls: 'badge-cat-indoor' },
  museum: { zh: '親子博物館', en: 'Family Museums', shortZh: '博物館', badgeCls: 'badge-cat-museum' },
  nature: { zh: '大自然／郊遊', en: 'Nature & Trails', shortZh: '郊遊自然', badgeCls: 'badge-cat-nature' },
  farm: { zh: '親子農莊', en: 'Family Farms', shortZh: '農莊', badgeCls: 'badge-cat-farm' }
};

const CROWD_META = {
  low: { zh: '人流鬆動', en: 'Usually calm', cls: 'badge-free' },
  medium: { zh: '人流中等', en: 'Moderate crowd', cls: 'badge-ongoing' },
  high: { zh: '假日旺場', en: 'Busy on weekends', cls: 'badge-limited' }
};

const PLAY_FUNCTION_HUBS = [
  {
    slug: 'indoor-playrooms',
    path: '/indoor-playrooms',
    navZh: '免費室內遊戲室',
    navEn: 'Indoor Playrooms',
    titleZh: '香港免費室內兒童遊戲室合集｜康文署遊戲室・落雨放電好去處｜GO KIDS HK',
    titleEn: 'Free Indoor Playrooms in Hong Kong | LCSD Playrooms & Rainy-Day Spots | GO KIDS HK',
    h1Zh: '香港免費室內兒童遊戲室・落雨放電好去處',
    h1En: 'Free Indoor Playrooms & Rainy-Day Kids Spots in Hong Kong',
    introZh: '整合全港康文署免費室內兒童遊戲室及室內親子放電場地，附實景相、開放節數、排隊取籌貼士、港鐵出口及泊車資訊，落雨天或酷熱天氣帶小朋友出門必備。',
    introEn: 'Directory of free LCSD indoor children playrooms and weather-proof family spaces across Hong Kong, with photos, session hours, MTR exits, and parking notes.',
    appHref: '/?view=places&trait=free,indoor',
    match: (p) => Boolean(p.isFree) && Boolean(p.isIndoor),
    faqsZh: [
      {
        q: '香港康文署免費兒童遊戲室點樣入場？要唔要網上預約？',
        a: '康文署室內兒童遊戲室全部免費入場，一般採現場派籌制（每節 45 至 50 分鐘，通常於該節開始前 15 至 30 分鐘派籌，先到先得），無須網上預約；入場前小朋友及陪同成人均須除鞋及穿著襪子。'
      },
      {
        q: '康文署室內遊戲室適合幾歲小朋友？',
        a: '康文署免費兒童遊戲室主要供 4 至 9 歲、身高 142 厘米以下兒童使用；4 歲以下幼童須由家長或監護人全程陪同入場。'
      },
      {
        q: '邊間免費室內兒童遊戲室最大、最值得專程去？',
        a: '沙田圓洲角體育館（叢林主題）、將軍澳調景嶺體育館（海洋主題）、青衣西南體育館（海洋大場）及上水保榮路體育館都係全港人氣大型主題遊戲室，建議平日上午或提早半小時排籌。'
      }
    ]
  },
  {
    slug: 'playgrounds',
    path: '/playgrounds',
    navZh: '大型兒童遊樂場',
    navEn: 'Playgrounds',
    titleZh: '香港大型免費兒童遊樂場推介｜共融公園・長滑梯・玩水沙池合集｜GO KIDS HK',
    titleEn: 'Best Free Kids Playgrounds in Hong Kong | Inclusive Parks, Slides & Sandpits | GO KIDS HK',
    h1Zh: '香港大型免費兒童遊樂場・共融公園推介',
    h1En: 'Best Free Playgrounds & Inclusive Parks in Hong Kong',
    introZh: '精選港九新界免費大型兒童遊樂場、2024–2026 新開幕翻新公園及商場戶外公園，列出長滑梯、攀爬塔、沙池玩水設施、家長實評、人潮時段及附近泊車。',
    introEn: 'Curated free playgrounds, newly renovated 2024–2026 parks, and mall rooftop playgrounds across Hong Kong with slides, water-sand zones, crowd notes, and parking.',
    appHref: '/?view=places&cat=park',
    match: (p) => p.category === 'park',
    faqsZh: [
      {
        q: '香港有邊啲免費大型共融遊樂場推介？',
        a: '熱門必去包括屯門公園共融遊樂場（玩水玩沙）、茶果嶺海濱公園、啟德車站廣場、深水埗公園共融遊樂場、大圍車公廟路遊樂場、紅磡都市公園及奧海城／新城市廣場等商場公園。'
      },
      {
        q: '幾點去大型免費遊樂場最少人？',
        a: '週末及公眾假期 11:00 至 17:00 最旺，建議平日上午或週末 09:30 前到場，玩沙池、彈床同長滑梯都鬆動得多，亦較易搵泊車位。'
      }
    ]
  },
  {
    slug: 'kite-spots',
    path: '/kite-spots',
    navZh: '放風箏・大草地',
    navEn: 'Kite & Picnic Lawns',
    titleZh: '香港放風箏好去處・親子大草地野餐公園合集｜附交通及泊車｜GO KIDS HK',
    titleEn: 'Best Kite-Flying & Family Picnic Lawns in Hong Kong | GO KIDS HK',
    h1Zh: '香港放風箏好去處・親子大草地野餐推介',
    h1En: 'Kite-Flying Spots & Family Picnic Lawns in Hong Kong',
    introZh: '集合香港最適合放風箏、搭帳篷野餐同畀小朋友自由奔跑嘅大草地與海濱公園，包括大埔海濱公園、西九藝術公園、數碼港海濱長廊、添馬公園及清水灣大坳門等。',
    introEn: 'Open seaside lawns and official kite-flying hills across Hong Kong for family picnics and running free, complete with transit and carpark notes.',
    appHref: '/?view=places&trait=lawn',
    match: (p) => Array.isArray(p.playFunctions) && p.playFunctions.includes('lawn'),
    faqsZh: [
      {
        q: '香港邊度可以合法又安全帶小朋友放風箏？',
        a: '大埔海濱公園放風箏區、清水灣郊野公園大坳門（風箏場）及龍鼓灘等都係熱門安全放風箏地點；市區海濱草地（如西九藝術公園、添馬公園、數碼港）則以野餐放電為主，放風箏前請留意場地告示。'
      },
      {
        q: '去大草地野餐邊個場最方便泊車？',
        a: '大埔海濱公園、數碼港海濱公園、佐敦谷公園、西沙 GO PARK 及清水灣大坳門均設有公眾或商場停車場，假日建議早上 10:30 前到達。'
      }
    ]
  },
  {
    slug: 'cycling',
    path: '/cycling',
    navZh: '親子單車徑',
    navEn: 'Family Cycling',
    titleZh: '香港親子單車徑及海濱踏單車好去處｜平衡車・兒童單車場推介｜GO KIDS HK',
    titleEn: 'Family Cycling Tracks & Balance Bike Parks in Hong Kong | GO KIDS HK',
    h1Zh: '香港親子單車徑・安全兒童踏單車好去處',
    h1En: 'Family Cycling Tracks & Kids Bike Parks in Hong Kong',
    introZh: '整理香港適合親子踏單車、玩平衡車及安全兒童單車公園嘅常駐場地，涵蓋沙田至大埔海濱單車徑、將軍澳跨灣大橋單車徑、香港單車館公園及東涌海濱等。',
    introEn: 'Flat waterfront cycling paths and dedicated children cycling parks across Hong Kong suitable for balance bikes and young riders.',
    appHref: '/?view=places&trait=cycling',
    match: (p) => Array.isArray(p.playFunctions) && p.playFunctions.includes('cycling'),
    faqsZh: [
      {
        q: '幼兒初學平衡車或四輪單車去邊度最安全？',
        a: '香港單車館公園、沙田公園／小瀝源路遊樂場、荃灣海濱及大埔海濱公園均有平緩路段或兒童單車練習場，遠離馬路兼有單車租借點。'
      },
      {
        q: '香港有邊條親子海濱單車路線最平易近人？',
        a: '大圍／沙田沿城門河踩至科學園及大埔海濱公園，或將軍澳海濱長廊連跨灣大橋路段，全程平路兼沿途多洗手間同補給點，最啱一家大細。'
      }
    ]
  },
  {
    slug: 'family-trails',
    path: '/family-trails',
    navZh: '親子郊遊徑',
    navEn: 'Easy Family Trails',
    titleZh: '香港 1 粒星親子郊遊徑・新手輕鬆行山看紅葉大自然推介｜GO KIDS HK',
    titleEn: 'Easy 1-Star Family Hiking Trails & Nature Parks in Hong Kong | GO KIDS HK',
    h1Zh: '香港 1 粒星親子郊遊徑・新手行山及大自然好去處',
    h1En: 'Easy Family Trails & Nature Outings in Hong Kong',
    introZh: '精選全港 1 粒星難度、平緩易行（部分推 BB 車都行到）嘅親子郊遊徑、自然教育徑、落羽杉紅葉水塘及郊野公園，附交通、泊車同適合年齡貼士。',
    introEn: 'Gentle 1-star Hong Kong family hiking trails, boardwalks, reservoir walks, and country park nature loops suitable for young kids.',
    appHref: '/?view=places&trait=trail',
    match: (p) => Boolean(p.easyTrail) || (Array.isArray(p.playFunctions) && p.playFunctions.includes('trail')),
    faqsZh: [
      {
        q: '香港有邊條 1 粒星行山徑適合 3 至 6 歲小朋友？',
        a: '太平山頂盧吉道環迴步行徑（推車友善）、香港仔水塘自然教育徑、城門水塘畔塘徑、粉嶺流水響水塘及大潭水塘家樂徑都係路況平緩、景觀豐富嘅新手親子路線。'
      },
      {
        q: '帶小朋友行郊遊徑要注意咩？',
        a: '建議帶備防蚊液、充足飲用水、帽及替換衫，留意水塘及郊野公園路段多猴子（如城門水塘、金山），切勿手持膠袋或餵飼野生動物。'
      }
    ]
  }
];

function matchPlaceText(obj, re) {
  const hay = [obj.address, obj.name].filter(Boolean).join(' ');
  return re.test(hay);
}

function matchEventText(obj, re) {
  const hay = [obj.location, obj.title].filter(Boolean).join(' ');
  return re.test(hay);
}

// All 18 Official Hong Kong Districts (evergreen combined hubs: places + active events separated cleanly)
const DISTRICT_HUBS = [
  {
    slug: 'central-western',
    regionGroup: 'hk-island',
    zh: '中西區',
    shortZh: '中環・西環',
    en: 'Central & Western',
    areaDetailZh: '中環、金鐘、山頂、西環、堅尼地城',
    introZh: '涵蓋中環海濱、添馬公園、香港公園、動植物公園、山頂盧吉道及西環卑路乍灣海濱等常駐親子場地，以及中西區最新限定週末活動。',
    introEn: 'Family parks, Central Harbourfront, Hong Kong Park, Peak Loop, Belcher Bay, and active events across Central & Western District.',
    matchPlace: (p) => ['中環／金鐘', '西環'].includes(p.district) || matchPlaceText(p, /中西區|中環|金鐘|山頂|西環|堅尼地城|卑路乍灣/),
    matchEvent: (ev) => ['中環／金鐘', '西環', '中西區'].includes(ev.district) || matchEventText(ev, /中環|金鐘|山頂|西環|堅尼地城|大館|PMQ|ifc/)
  },
  {
    slug: 'wan-chai',
    regionGroup: 'hk-island',
    zh: '灣仔區',
    shortZh: '灣仔・銅鑼灣',
    en: 'Wan Chai',
    areaDetailZh: '灣仔、銅鑼灣、維多利亞公園、跑馬地',
    introZh: '整理灣仔海濱水上運動及康樂主題區、維多利亞公園、利東街及銅鑼灣商場最新親子活動、公園與泊車資料。',
    introEn: 'Wan Chai Harbourfront, Victoria Park, Lee Tung Avenue, Causeway Bay malls, playgrounds, and family events.',
    matchPlace: (p) => ['灣仔／銅鑼灣'].includes(p.district) || matchPlaceText(p, /灣仔|銅鑼灣|維多利亞公園|跑馬地/),
    matchEvent: (ev) => ['灣仔／銅鑼灣', '灣仔'].includes(ev.district) || matchEventText(ev, /灣仔|銅鑼灣|利東街|會展|維多利亞公園|時代廣場|希慎/)
  },
  {
    slug: 'eastern',
    regionGroup: 'hk-island',
    zh: '東區',
    shortZh: '港島東・太古',
    en: 'Eastern District',
    areaDetailZh: '北角、鰂魚涌、太古、西灣河、筲箕灣、柴灣',
    introZh: '一覽鰂魚涌公園、愛秩序灣公園、柴灣公園、東岸板道、太古城及北角免費室內遊戲室與港島東親子活動。',
    introEn: 'Quarry Bay Park, East Coast Boardwalk, Taikoo Shing, Aldrich Bay, indoor playrooms, and Eastern District family events.',
    matchPlace: (p) => ['港島東'].includes(p.district) || matchPlaceText(p, /港島東|北角|鰂魚涌|太古(?!廣場)|西灣河|筲箕灣|柴灣|杏花邨|愛秩序灣/),
    matchEvent: (ev) => ['港島東', '東區'].includes(ev.district) || matchEventText(ev, /港島東|太古(?!廣場)|北角|鰂魚涌|西灣河|筲箕灣|柴灣|油街實現/)
  },
  {
    slug: 'southern',
    regionGroup: 'hk-island',
    zh: '南區',
    shortZh: '港島南・赤柱',
    en: 'Southern District',
    areaDetailZh: '香港仔、黃竹坑、數碼港、薄扶林、淺水灣、赤柱',
    introZh: '收錄數碼港海濱公園、香港仔水塘郊遊徑、薄鳧林牧場、淺水灣及赤柱親子海濱好去處與南區最新活動。',
    introEn: 'Cyberport Waterfront Park, Aberdeen Reservoir trail, Pokfulam Farm, Stanley, Repulse Bay, and Southern District family events.',
    matchPlace: (p) => ['港島南'].includes(p.district) || matchPlaceText(p, /港島南|香港仔|黃竹坑|數碼港|薄扶林|薄鳧林|淺水灣|赤柱|海洋公園/),
    matchEvent: (ev) => ['港島南', '南區'].includes(ev.district) || matchEventText(ev, /港島南|香港仔|黃竹坑|數碼港|薄扶林|薄鳧林|淺水灣|赤柱|海洋公園/)
  },
  {
    slug: 'yau-tsim-mong',
    regionGroup: 'kowloon',
    zh: '油尖旺區',
    shortZh: '尖沙咀・西九・奧運',
    en: 'Yau Tsim Mong',
    areaDetailZh: '尖沙咀、西九文化區、佐敦、油麻地、旺角、奧運',
    introZh: '集合西九藝術公園大草地、香港科學館、太空館、九龍公園、奧海城商場公園，以及尖沙咀、西九同旺角最新免費親子活動。',
    introEn: 'West Kowloon Art Park, HK Science & Space Museums, Kowloon Park, Olympian City, and family events across TST, Mong Kok & Olympic.',
    matchPlace: (p) => ['尖沙咀／佐敦', '旺角／奧運'].includes(p.district) || matchPlaceText(p, /尖沙咀|佐敦(?!谷)|西九|九龍站|圓方|油麻地|旺角|奧運|大角咀|太子/),
    matchEvent: (ev) => ['尖沙咀／佐敦', '旺角／奧運', '西九龍／九龍站'].includes(ev.district) || matchEventText(ev, /尖沙咀|佐敦(?!谷)|西九|九龍站|圓方|油麻地|旺角|奧運|大角咀|MOKO|海港城|K11|科學館|太空館/)
  },
  {
    slug: 'sham-shui-po',
    regionGroup: 'kowloon',
    zh: '深水埗區',
    shortZh: '深水埗・長沙灣・美孚',
    en: 'Sham Shui Po',
    areaDetailZh: '深水埗、長沙灣、荔枝角、美孚、南昌、石硤尾',
    introZh: '包含深水埗公園共融遊樂場、荔枝角公園、美荷樓、JCCAC 及免費室內兒童遊戲室，以及長沙灣南昌一帶最新親子活動。',
    introEn: 'Sham Shui Po Park inclusive playground, Lai Chi Kok Park, Mei Ho House, indoor playrooms, and local family events.',
    matchPlace: (p) => (p.district === '九龍塘／長沙灣' && !/九龍塘|又一城|歌和老街/.test(`${p.name} ${p.address}`)) || matchPlaceText(p, /深水埗|長沙灣|荔枝角|美孚|南昌|石硤尾|美荷樓/),
    matchEvent: (ev) => (ev.district === '九龍塘／長沙灣' && !/九龍塘|又一城/.test(`${ev.title} ${ev.location}`)) || matchEventText(ev, /深水埗|長沙灣|荔枝角|美孚|南昌|石硤尾|JCCAC|美荷樓/)
  },
  {
    slug: 'kowloon-city',
    regionGroup: 'kowloon',
    zh: '九龍城區',
    shortZh: '啟德・紅磡・九龍塘',
    en: 'Kowloon City',
    areaDetailZh: '啟德、九龍城、紅磡、土瓜灣、九龍塘、何文田',
    introZh: '覆蓋啟德車站廣場、AIRSIDE、紅磡都市公園、黃埔海濱、九龍寨城公園、九龍塘公園及最新維港無人機／市集親子活動。',
    introEn: 'Kai Tak Station Square, AIRSIDE, Hung Hom Urban Park, Kowloon Walled City Park, Kowloon Tong, and Kowloon City family events.',
    matchPlace: (p) => ['九龍城', '紅磡／土瓜灣'].includes(p.district) || (p.district === '啟德／鑽石山' && !/鑽石山|斧山|南蓮|志蓮|慈雲山/.test(`${p.name} ${p.address}`)) || (p.district === '九龍塘／長沙灣' && /九龍塘|又一城|歌和老街/.test(`${p.name} ${p.address}`)),
    matchEvent: (ev) => ['九龍城', '紅磡', '紅磡／土瓜灣'].includes(ev.district) || (ev.district === '啟德／鑽石山' && !/鑽石山|荷里活廣場/.test(`${ev.title} ${ev.location}`)) || matchEventText(ev, /啟德|AIRSIDE|九龍城|紅磡|土瓜灣|黃埔|九龍塘|又一城/)
  },
  {
    slug: 'wong-tai-sin',
    regionGroup: 'kowloon',
    zh: '黃大仙區',
    shortZh: '黃大仙・鑽石山・樂富',
    en: 'Wong Tai Sin',
    areaDetailZh: '黃大仙、鑽石山、樂富、新蒲崗、慈雲山',
    introZh: '收錄鑽石山活水公園、南蓮園池、斧山公園、蒲崗村道公園單車場、樂富及黃大仙免費室內遊戲室與商場親子活動。',
    introEn: 'Diamond Hill Water Park, Nan Lian Garden, Po Kong Village Road Park, indoor playrooms, and Wong Tai Sin family events.',
    matchPlace: (p) => p.district === '黃大仙' || (p.district === '啟德／鑽石山' && /鑽石山|斧山|南蓮|志蓮|慈雲山/.test(`${p.name} ${p.address}`)) || matchPlaceText(p, /黃大仙|鑽石山|樂富|新蒲崗|慈雲山|蒲崗村道/),
    matchEvent: (ev) => ev.district === '黃大仙' || (ev.district === '啟德／鑽石山' && /鑽石山|荷里活廣場/.test(`${ev.title} ${ev.location}`)) || matchEventText(ev, /黃大仙|鑽石山|荷里活廣場|樂富|新蒲崗|慈雲山/)
  },
  {
    slug: 'kwun-tong',
    regionGroup: 'kowloon',
    zh: '觀塘區',
    shortZh: '觀塘・九龍灣・茶果嶺',
    en: 'Kwun Tong',
    areaDetailZh: '觀塘、九龍灣、茶果嶺、佐敦谷、藍田、油塘',
    introZh: '一頁睇齊茶果嶺海濱公園、佐敦谷公園大草地、觀塘海濱、零碳天地、九龍灣免費室內遊戲室及觀塘最新商場玩具展與市集。',
    introEn: 'Cha Kwo Ling Promenade Park, Jordan Valley Park, Zero Carbon Park, Kwun Tong & Kowloon Bay malls and family events.',
    matchPlace: (p) => ['觀塘／九龍灣'].includes(p.district) || matchPlaceText(p, /觀塘|九龍灣|茶果嶺|佐敦谷|藍田|油塘|彩榮路|順利邨/),
    matchEvent: (ev) => ['觀塘／九龍灣', '觀塘'].includes(ev.district) || matchEventText(ev, /觀塘|九龍灣|零碳天地|茶果嶺|APM|MegaBox|油塘|藍田|The ANGLE/)
  },
  {
    slug: 'kwai-tsing',
    regionGroup: 'nt-west',
    zh: '葵青區',
    shortZh: '青衣・葵芳・葵涌',
    en: 'Kwai Tsing',
    areaDetailZh: '青衣、葵芳、葵涌、葵興',
    introZh: '包含青衣西南體育館大型免費室內兒童遊戲室、青衣公園、青衣東北公園、新都會廣場及 life@KCC 親子活動與泊車資訊。',
    introEn: 'Tsing Yi Southwest Sports Centre free playroom, Tsing Yi Park, Metroplaza, life@KCC, and Kwai Tsing family outings.',
    matchPlace: (p) => ['青衣', '葵涌／葵芳'].includes(p.district) || matchPlaceText(p, /青衣|葵涌|葵芳|葵興|葵青/),
    matchEvent: (ev) => ['青衣', '葵涌', '葵涌／葵芳', '葵青'].includes(ev.district) || matchEventText(ev, /青衣|葵涌|葵芳|葵興|新都會|KCC/)
  },
  {
    slug: 'tsuen-wan',
    regionGroup: 'nt-west',
    zh: '荃灣區',
    shortZh: '荃灣・馬灣',
    en: 'Tsuen Wan',
    areaDetailZh: '荃灣、荃灣西、南豐紗廠、愉景新城、馬灣',
    introZh: '整理荃灣公園、荃灣海濱、三棟屋博物館、南豐紗廠 CHAT 六廠、愉景新城 D·PARK、荃新天地及馬灣 1868 親子活動。',
    introEn: 'Tsuen Wan Park, The Mills CHAT, Sam Tung Uk Museum, D·PARK, Ma Wan, and active Tsuen Wan family events.',
    matchPlace: (p) => p.district === '荃灣' || matchPlaceText(p, /荃灣|南豐紗廠|三棟屋|愉景新城|馬灣|城門水塘/),
    matchEvent: (ev) => ev.district === '荃灣' || matchEventText(ev, /荃灣|南豐紗廠|三棟屋|D·PARK|愉景新城|荃新天地|如心|馬灣/)
  },
  {
    slug: 'tuen-mun',
    regionGroup: 'nt-west',
    zh: '屯門區',
    shortZh: '屯門・黃金海岸',
    en: 'Tuen Mun',
    areaDetailZh: '屯門市中心、黃金海岸、屯門公園、兆麟、湖山',
    introZh: '涵蓋全港人氣屯門公園水沙共融遊樂場、黃金海岸、兆麟免費室內遊戲室、屯門市廣場及 V city 親子好去處。',
    introEn: 'Tuen Mun Park Inclusive Playground, Gold Coast, Siu Lun free indoor playroom, and Tuen Mun family events.',
    matchPlace: (p) => p.district === '屯門' || matchPlaceText(p, /屯門|黃金海岸|兆麟|龍鼓灘|大欖/),
    matchEvent: (ev) => ev.district === '屯門' || matchEventText(ev, /屯門|黃金海岸|V city/)
  },
  {
    slug: 'yuen-long',
    regionGroup: 'nt-west',
    zh: '元朗區',
    shortZh: '元朗・天水圍・錦田',
    en: 'Yuen Long',
    areaDetailZh: '元朗、天水圍、濕地公園、錦田、屏山',
    introZh: '集合香港濕地公園、天水圍公園、元朗公園、YOHO MALL、錦田親子農莊及天水圍免費室內遊戲室與元朗區週末活動。',
    introEn: 'Hong Kong Wetland Park, Tin Shui Wai Park, Kam Tin family farms, YOHO MALL, and Yuen Long kids activities.',
    matchPlace: (p) => ['元朗', '天水圍'].includes(p.district) || matchPlaceText(p, /元朗|天水圍|濕地公園|錦田|屏山|大棠|米埔|下白泥/),
    matchEvent: (ev) => ['元朗', '天水圍'].includes(ev.district) || matchEventText(ev, /元朗|天水圍|濕地公園|錦田|YOHO|大棠|米埔/)
  },
  {
    slug: 'north',
    regionGroup: 'nt-east',
    zh: '北區',
    shortZh: '粉嶺・上水・塱原',
    en: 'North District',
    areaDetailZh: '粉嶺、上水、塱原自然生態公園、流水響、鹿頸',
    introZh: '收錄上水保榮路免費室內遊戲室、流水響水塘落羽杉、塱原自然生態公園、粉嶺有機農莊及北區免費生態導賞與活動。',
    introEn: 'Po Wing Road free indoor playroom, Lau Shui Heung, Long Valley Nature Park, organic farms, and North District events.',
    matchPlace: (p) => (['粉嶺／上水', '北區'].includes(p.district) && !/大埔鳳園/.test(p.address || '')) || matchPlaceText(p, /上水|北區|塱原|流水響|鶴藪|保榮路|聯和墟|沙頭角/),
    matchEvent: (ev) => ['粉嶺／上水', '北區'].includes(ev.district) || matchEventText(ev, /粉嶺|上水|北區|塱原|流水響|綠田園/)
  },
  {
    slug: 'tai-po',
    regionGroup: 'nt-east',
    zh: '大埔區',
    shortZh: '大埔・林村・白石角',
    en: 'Tai Po',
    areaDetailZh: '大埔海濱、白石角、香港鐵路博物館、林村、大美督',
    introZh: '一覽大埔海濱公園（放風箏＋單車徑＋昆蟲屋）、鐵路博物館、嘉道理農場、林村親子農莊、白石角海濱及大埔超級城活動。',
    introEn: 'Tai Po Waterfront Park, HK Railway Museum, Kadoorie Farm, Lam Tsuen farms, Pak Shek Kok, and Tai Po family events.',
    matchPlace: (p) => p.district === '大埔' || matchPlaceText(p, /大埔|林村|大美督|嘉道理|鐵路博物館|鳳園|綠匯學苑/),
    matchEvent: (ev) => ev.district === '大埔' || matchEventText(ev, /大埔|林村|白石角|大美督|嘉道理|鐵路博物館|鳳園|綠匯學苑/)
  },
  {
    slug: 'sha-tin',
    regionGroup: 'nt-east',
    zh: '沙田區',
    shortZh: '沙田・大圍・馬鞍山',
    en: 'Sha Tin',
    areaDetailZh: '沙田、大圍、馬鞍山、科學園、西沙 GO PARK',
    introZh: '涵蓋沙田圓洲角免費室內遊戲室、香港文化博物館兒童探知館、車公廟路新遊樂場、史諾比開心世界、馬鞍山公園及西沙 GO PARK。',
    introEn: 'Yuen Chau Kok free playroom, Heritage Museum Discovery Gallery, Che Kung Miu playground, Ma On Shan & Sai Sha GO PARK.',
    matchPlace: (p) => ['沙田', '馬鞍山'].includes(p.district) || matchPlaceText(p, /沙田|大圍|馬鞍山|圓洲角|車公廟|科學園|西沙|火炭|石門/),
    matchEvent: (ev) => ['沙田', '馬鞍山'].includes(ev.district) || matchEventText(ev, /沙田|大圍|馬鞍山|新城市|文化博物館|科學園|西沙|GO PARK|圍方/)
  },
  {
    slug: 'sai-kung',
    regionGroup: 'nt-east',
    zh: '西貢區',
    shortZh: '將軍澳・西貢・康城',
    en: 'Sai Kung & TKO',
    areaDetailZh: '將軍澳、調景嶺、康城、坑口、西貢市中心、清水灣',
    introZh: '集合調景嶺體育館大型免費室內遊戲室、香港單車館公園、將軍澳海濱單車徑、清水灣大坳門放風箏場、鹽田梓及西貢親子好去處。',
    introEn: 'Tiu Keng Leng free playroom, HK Velodrome Park, TKO waterfront cycling, Clear Water Bay kite hill, and Sai Kung outings.',
    matchPlace: (p) => ['將軍澳', '西貢'].includes(p.district) || matchPlaceText(p, /將軍澳|西貢|調景嶺|坑口|康城|(?<!新)清水灣(?!道)|大坳門|鹽田梓|獅子會自然教育中心/),
    matchEvent: (ev) => ['將軍澳', '西貢'].includes(ev.district) || matchEventText(ev, /將軍澳|西貢|調景嶺|坑口|康城|PopCorn|東港城|(?<!新)清水灣(?!道)|鹽田梓/)
  },
  {
    slug: 'islands',
    regionGroup: 'nt-west',
    zh: '離島區',
    shortZh: '東涌・愉景灣・大嶼山',
    en: 'Islands & Lantau',
    areaDetailZh: '東涌、愉景灣、大嶼山、昂坪、長洲、南丫島',
    introZh: '整理東涌海濱公園、愉景灣大白灣沙灘遊樂場、昂坪、長洲及離島親子一日遊常駐好去處與週末限定活動。',
    introEn: 'Tung Chung Promenade, Discovery Bay Tai Pak Beach, Ngong Ping, Cheung Chau, and Lantau family events.',
    matchPlace: (p) => ['離島', '東涌／大嶼山'].includes(p.district) || matchPlaceText(p, /離島|東涌|大嶼山|愉景灣|昂坪|長洲|南丫島|大澳|梅窩|坪洲|迪士尼/),
    matchEvent: (ev) => ['離島', '東涌／大嶼山', '昂坪'].includes(ev.district) || matchEventText(ev, /離島|東涌|大嶼山|愉景灣|昂坪|長洲|南丫島|大澳|梅窩|東薈城/)
  }
];

function getAllPlaces() {
  return Array.isArray(placesData.places) ? placesData.places : [];
}

function findPlaceById(rawId) {
  if (!rawId) return null;
  let decoded = rawId;
  try {
    decoded = decodeURIComponent(rawId);
  } catch (_) {}
  const list = getAllPlaces();
  return list.find((p) => p && (p.id === rawId || p.id === decoded)) || null;
}

function getDistrictForPlace(p) {
  if (!p) return null;
  return DISTRICT_HUBS.find((d) => d.matchPlace(p)) || null;
}

function getDistrictForEvent(ev) {
  if (!ev) return null;
  return DISTRICT_HUBS.find((d) => d.matchEvent(ev)) || null;
}

function sortPlacesForSeo(list) {
  return [...list].sort((a, b) => {
    const aStar = a.starTier || 0;
    const bStar = b.starTier || 0;
    if (aStar !== bStar) return bStar - aStar;
    const aRate = a.googleRating || 0;
    const bRate = b.googleRating || 0;
    if (aRate !== bRate) return bRate - aRate;
    return (b.googleReviews || 0) - (a.googleReviews || 0);
  });
}

function formatPlaceRatingSeo(p, isEn) {
  if (!p || !p.googleRating) return '';
  const rev = p.googleReviews
    ? p.googleReviews >= 1000
      ? `${(p.googleReviews / 1000).toFixed(1).replace(/\.0$/, '')}K`
      : String(p.googleReviews)
    : '';
  return isEn
    ? `Google ${p.googleRating}★${rev ? ` (${rev})` : ''}`
    : `Google ${p.googleRating}★${rev ? `（${rev}評）` : ''}`;
}

function placeDisplayName(p, isEn) {
  return isEn && p.nameEn ? p.nameEn : p.name;
}

function resolvePlaceThumb(p) {
  const raw = (Array.isArray(p.images) && p.images[0]) || p.thumb || '';
  return raw ? resolveImageUrl(raw) : '';
}

function renderPlaceCardHtml(p, isEn) {
  const href = `/place/${encodeURIComponent(p.id)}${isEn ? '?lang=en' : ''}`;
  const catMeta = PLACE_CAT_META[p.category] || { zh: '好去處', en: 'Spot', shortZh: '好去處', badgeCls: '' };
  const crowd = CROWD_META[p.crowdLevel];
  const rating = formatPlaceRatingSeo(p, isEn);
  const thumb = resolvePlaceThumb(p);
  const title = placeDisplayName(p, isEn);
  const metaParts = [p.district, rating].filter(Boolean);
  const summary = p.highlights || (Array.isArray(p.parentComments) && p.parentComments[0]) || p.transit || '';
  const facs = Array.isArray(p.facilities) ? p.facilities.slice(0, 3) : [];
  return `<a class="event-card place-seo-card" href="${href}" aria-label="${esc(title)}">
    ${thumb ? `<img class="event-card-thumb place-seo-thumb" src="${esc(thumb)}" alt="" loading="lazy" decoding="async">` : ''}
    <div class="badges">
      <span class="badge ${catMeta.badgeCls}">${esc(isEn ? catMeta.en : catMeta.shortZh)}</span>
      <span class="badge ${p.isFree ? 'badge-free' : 'badge-limited'}">${p.isFree ? (isEn ? 'Free' : '免費') : (isEn ? 'Paid' : '收費')}</span>
      ${p.starTier === 5 ? `<span class="badge badge-star5">${isEn ? '5★ Top Pick' : '5★人氣'}</span>` : ''}
      ${crowd ? `<span class="badge ${crowd.cls}">${esc(isEn ? crowd.en : crowd.zh)}</span>` : ''}
    </div>
    <span class="event-card-title">${copyEsc(title)}</span>
    <span class="event-card-meta">${copyEsc(metaParts.join(isEn ? ' · ' : '，'))}</span>
    <p class="event-card-summary">${copyEsc(trimDesc(summary, 78))}</p>
    ${facs.length ? `<div class="seo-chip-row">${facs.map((f) => `<span class="seo-chip">${copyEsc(f)}</span>`).join('')}</div>` : ''}
  </a>`;
}

function renderPlacesNav(currentPath, isEn) {
  const totalCount = getAllPlaces().length;
  const links = [
    { path: '/places', label: isEn ? `All ${totalCount} Places` : '全部常駐好去處' },
    ...PLAY_FUNCTION_HUBS.map((h) => ({ path: h.path, label: isEn ? h.navEn : h.navZh })),
    { path: '/events', label: isEn ? 'Events Directory' : '最新限定活動' }
  ];
  return `<nav class="hub-pills" aria-label="${isEn ? 'Browse permanent places by type' : '按玩樂類型瀏覽常駐好去處'}">
    ${links
      .map((item) => {
        const href = `${item.path}${isEn ? '?lang=en' : ''}`;
        const active = item.path === currentPath ? ' is-active' : '';
        return `<a class="hub-pill${active}" href="${href}">${esc(item.label)}</a>`;
      })
      .join('')}
  </nav>`;
}

function renderDistrictNav(currentSlug, isEn) {
  return `<nav class="district-pills" aria-label="${isEn ? 'Browse Hong Kong 18 Districts' : '按香港 18 區瀏覽'}">
    ${DISTRICT_HUBS.map((d) => {
      const href = `/district/${d.slug}${isEn ? '?lang=en' : ''}`;
      const active = d.slug === currentSlug ? ' is-active' : '';
      return `<a class="district-pill${active}" href="${href}">${esc(isEn ? d.en : d.zh)}</a>`;
    }).join('')}
  </nav>`;
}

const PLACES_EXTRA_CSS = `
.place-seo-card {
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), border-color 180ms ease, box-shadow 180ms ease;
}
.place-seo-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(48, 35, 28, 0.08);
}
.place-seo-thumb {
  border-radius: 8px;
}
.badge-star5 { background: #f6ebd7; color: #8a4b06; }
.badge-cat-park { background: #e3f0e8; color: #1d6440; }
.badge-cat-mallpark { background: #f6e2d7; color: #882f20; }
.badge-cat-indoor { background: #f1e6f0; color: #6b3a6e; }
.badge-cat-museum { background: #e3ecf2; color: #2b4f68; }
.badge-cat-nature { background: #e0efed; color: #1f5f5b; }
.badge-cat-farm { background: #f6ebd7; color: #7a4b10; }
.seo-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: auto;
  padding-top: 6px;
}
.seo-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--surface-raised);
  color: var(--ink-2);
  font-size: 12px;
  font-weight: 500;
}
.place-gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin: 0 0 20px;
}
.place-gallery-grid img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface-raised);
  display: block;
}
.place-quote-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.place-quote-list li {
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--surface-raised);
  border-left: 3px solid var(--accent);
  color: var(--ink);
  font-size: 14.5px;
}
.district-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 20px;
}
.district-pill {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--ink-2);
  font-size: 13.5px;
  font-weight: 600;
  transition: background-color 150ms ease, border-color 150ms ease, transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.district-pill:hover {
  background: var(--surface-raised);
  color: var(--ink);
  text-decoration: none;
}
.district-pill:active { transform: scale(0.96); }
.district-pill.is-active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--ink-on-accent);
}
.seo-stat-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 12px 0 0;
}
.seo-stat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  background: var(--surface-raised);
  color: var(--ink);
  font-size: 13.5px;
  font-weight: 600;
}
@media (prefers-reduced-motion: reduce) {
  .place-seo-card, .district-pill, .btn, .hub-pill, .nav-link {
    transition: none !important;
    transform: none !important;
  }
}
`;

module.exports = {
  placesData,
  PLACE_CAT_META,
  CROWD_META,
  PLAY_FUNCTION_HUBS,
  DISTRICT_HUBS,
  getAllPlaces,
  findPlaceById,
  getDistrictForPlace,
  getDistrictForEvent,
  sortPlacesForSeo,
  formatPlaceRatingSeo,
  placeDisplayName,
  resolvePlaceThumb,
  renderPlaceCardHtml,
  renderPlacesNav,
  renderDistrictNav,
  PLACES_EXTRA_CSS
};
