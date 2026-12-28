/* Shared Markdown Event Parser for Kid Event HK
 * Works in both Node.js (sync-events.mjs) and Browser (app.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KidEventParser = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toIso(y, m, d) {
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  function parseIso(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(iso, delta) {
    const dt = parseIso(iso);
    dt.setDate(dt.getDate() + delta);
    return toIso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  }

  function diffDays(startIso, endIso) {
    const a = parseIso(startIso);
    const b = parseIso(endIso);
    return Math.round((b - a) / 86400000);
  }

  function expandRange(startIso, endIso, maxDays) {
    const limit = maxDays || 120;
    const out = [];
    if (!startIso || !endIso) return out;
    let cur = startIso;
    let guard = 0;
    while (cur <= endIso && guard < limit) {
      out.push(cur);
      cur = addDays(cur, 1);
      guard++;
    }
    return out;
  }

  function inferYear(month, baseYear, baseMonth) {
    if (baseMonth >= 9 && month <= 3) return baseYear + 1;
    if (baseMonth <= 3 && month >= 9) return baseYear - 1;
    return baseYear;
  }

  function extractMarkdownLinks(text) {
    const links = [];
    if (!text) return links;
    const re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      links.push({ label: m[1].trim(), url: m[2].trim() });
    }
    // Also catch bare URLs not wrapped in markdown links
    const stripped = text.replace(re, ' ');
    const bareRe = /(https?:\/\/[^\s,、;)）]+)/g;
    while ((m = bareRe.exec(stripped)) !== null) {
      const url = m[1].trim();
      if (!links.some((l) => l.url === url)) {
        links.push({ label: '活動連結', url });
      }
    }
    return links;
  }

  function stripMarkdownLinks(text) {
    if (!text) return '';
    return text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1').trim();
  }

  function detectDistrict(location, tags) {
    const loc = `${location || ''} ${(tags || []).join(' ')}`;
    const districts = [
      { key: '青衣', group: '青衣／荃灣', lat: 22.3526, lng: 114.1066, patterns: ['青衣', '長亨', '長康'] },
      { key: '荃灣', group: '青衣／荃灣', lat: 22.3713, lng: 114.1135, patterns: ['荃灣', '如心廣場', '荃新天地', 'D·PARK', '愉景新城'] },
      { key: '葵涌', group: '葵青', lat: 22.3612, lng: 114.1292, patterns: ['葵涌', '葵芳', '葵豐'] },
      { key: '屯門', group: '新界西', lat: 22.3916, lng: 113.9771, patterns: ['屯門', '黃金海岸'] },
      { key: '元朗', group: '新界西', lat: 22.4445, lng: 114.0347, patterns: ['元朗', 'YOHO'] },
      { key: '天水圍', group: '新界西', lat: 22.4601, lng: 114.0038, patterns: ['天水圍', '濕地公園', '嘉湖'] },
      { key: '馬鞍山', group: '新界東', lat: 22.4246, lng: 114.2318, patterns: ['馬鞍山', 'MOSTown', '新港城'] },
      { key: '沙田', group: '新界東', lat: 22.3818, lng: 114.1887, patterns: ['沙田', '新城市'] },
      { key: '大埔', group: '新界東', lat: 22.4508, lng: 114.1642, patterns: ['大埔', '西沙', 'GO PARK', '深涌'] },
      { key: '北區', group: '新界東', lat: 22.4947, lng: 114.1381, patterns: ['粉嶺', '上水', '古洞'] },
      { key: '將軍澳', group: '新界東', lat: 22.3075, lng: 114.2597, patterns: ['將軍澳', 'PopCorn'] },
      { key: '西貢', group: '新界東', lat: 22.3814, lng: 114.2705, patterns: ['西貢'] },
      { key: '西九龍／九龍站', group: '九龍西', lat: 22.3044, lng: 114.1617, patterns: ['圓方', 'ELEMENTS', '西九文化區', '九龍站'] },
      { key: '尖沙咀／佐敦', group: '九龍西', lat: 22.2988, lng: 114.1722, patterns: ['尖沙咀', '佐敦', '海港城', 'K11', '科學館', '香港文化中心', 'iSQUARE', '中港城', '廣東道', '尖東', 'Mira Place'] },
      { key: '旺角／奧運', group: '九龍西', lat: 22.3186, lng: 114.1686, patterns: ['旺角', '朗豪坊', '奧海城', '大角咀'] },
      { key: '九龍塘／長沙灣', group: '九龍西', lat: 22.3372, lng: 114.1746, patterns: ['又一城', '九龍塘', '長沙灣'] },
      { key: '紅磡', group: '九龍西', lat: 22.3033, lng: 114.1818, patterns: ['紅磡'] },
      { key: '啟德／鑽石山', group: '九龍東', lat: 22.3316, lng: 114.1995, patterns: ['啟德', 'AIRSIDE', '天璽‧天', '天璽天', '天Mall', 'Cullinan Sky', '鑽石山', '荷里活廣場'] },
      { key: '觀塘／九龍灣', group: '九龍東', lat: 22.3155, lng: 114.2175, patterns: ['觀塘', '九龍灣', '東九文化中心', 'MegaBox', '德福', '牛頭角', 'apm'] },
      { key: '中環／金鐘', group: '港島', lat: 22.2819, lng: 114.1588, patterns: ['中環', '大館', 'ifc', '金鐘', '太古廣場', '西營盤', '皇后像廣場'] },
      { key: '灣仔／銅鑼灣', group: '港島', lat: 22.2783, lng: 114.1795, patterns: ['灣仔', '利東街', '銅鑼灣', '利園'] },
      { key: '港島東', group: '港島', lat: 22.2882, lng: 114.2121, patterns: ['北角', '鰂魚涌', '太古坊', '太古城'] },
      { key: '港島南', group: '港島', lat: 22.2484, lng: 114.1552, patterns: ['香港仔', '薄扶林', '海洋公園', '赤柱', '淺水灣'] },
      { key: '昂坪', group: '大嶼山', lat: 22.2567, lng: 113.9013, patterns: ['昂坪'] },
      { key: '東涌／大嶼山', group: '大嶼山', lat: 22.2893, lng: 113.9416, patterns: ['東涌', '東薈城', '大嶼山', '迪士尼'] },
      // 民坊 runs across many estates in different districts, so do not pin it to one place.
      { key: '全港多區', group: '其他地區', lat: 22.3193, lng: 114.1694, patterns: ['民坊'] }
    ];
    for (const d of districts) {
      if (d.patterns.some((p) => loc.includes(p))) {
        return { district: d.key, region: d.group, lat: d.lat, lng: d.lng };
      }
    }
    return { district: '香港', region: '其他地區', lat: 22.3193, lng: 114.1694 };
  }

  function detectParkingStatus(parkingText) {
    const t = parkingText || '';
    if (!t || t.includes('無寫停車場') || t.includes('未列停車場')) {
      if (t.includes('商場') || t.includes('政府停車場') || t.includes('附近')) {
        return { level: 'partial', short: '附近有車場（須自查）' };
      }
      return { level: 'unknown', short: '未列泊車資料' };
    }
    const priceMatch = t.match(/\$\d+\s*\/?\s*小時|每小時\s*\$\d+/);
    if (priceMatch) {
      return { level: 'confirmed', short: `有車場（${priceMatch[0].replace(/\s+/g, '')}）` };
    }
    if (t.includes('免費泊車') || t.includes('免費時數') || t.includes('停車場')) {
      return { level: 'confirmed', short: '設商場／場地停車場' };
    }
    return { level: 'unknown', short: '視乎場地安排' };
  }

  function detectCostSummary(costText, tags) {
    const t = costText || '';
    const hasFreeTag = (tags || []).includes('免費');
    const prices = t.match(/\$\d+(?:,\d{3})*/g);
    // Paid events often mention a free sub-case (「3 歲以下免費入場」「免費打卡」); show their ticket prices instead.
    const isPaid = (tags || []).includes('收費活動');
    if (isPaid && prices && prices.length > 0) {
      return prices.length > 1 ? `${prices[0]}–${prices[prices.length - 1]}` : prices[0];
    }
    if (!isPaid && (t.includes('免費入場') ||t.includes('免費參觀') || t.includes('免費打卡') || t.includes('免費觀賞') || t.includes('免費看'))) {
      if (prices && prices.length > 0) return `免費入場（部分項目 ${prices[0]} 起）`;
      return '免費';
    }
    if (prices && prices.length > 0) {
      return prices.length > 1 ? `${prices[0]}–${prices[prices.length - 1]}` : prices[0];
    }
    if (hasFreeTag) return '免費';
    if (t.includes('購票')) return '須購票';
    return '詳見活動頁';
  }

  function extractClosedWeekdays(dateText) {
    const closed = [];
    const map = { '日': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6 };
    // 「星期一休館」「逢星期三休園」「逢星期二、三休息」 all mean closed on those days.
    const re = /星期([日一二三四五六、及和]+)(?:休館|休園|休息|暫停開放)/g;
    let m;
    while ((m = re.exec(dateText)) !== null) {
      for (const ch of m[1]) {
        if (map[ch] !== undefined && !closed.includes(map[ch])) closed.push(map[ch]);
      }
    }
    return closed;
  }

  function extractOnlyWeekdays(dateText) {
    // e.g. "逢星期五、六、日" (before any later daily expansion)
    const map = { '日': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6 };
    const m = dateText.match(/逢星期([日一二三四五六、及和]+)/);
    if (!m) return null;
    // 「逢星期三休園」 is a closing day, not the only open day.
    if (/^\s*(?:休館|休園|休息|暫停開放)/.test(dateText.slice(m.index + m[0].length))) return null;
    const days = [];
    for (const ch of m[1]) {
      if (map[ch] !== undefined && !days.includes(map[ch])) days.push(map[ch]);
    }
    return days.length ? days : null;
  }

  /**
   * Extract date tokens & ranges from a sentence or clause.
   */
  function extractDatesFromClause(clause, baseYear, baseMonth) {
    const dates = new Set();
    const ranges = [];
    if (!clause) return { dates: [], ranges: [] };

    // Normalize whitespace around Chinese date characters & ranges
    const text = clause
      .replace(/(\d+)\s*年\s*(\d+)\s*月/g, '$1年$2月')
      .replace(/(\d+)\s*月\s*(\d+)/g, '$1月$2')
      .replace(/(\d+)\s*([、,及和])\s*(\d+)/g, '$1$2$3')
      .replace(/(\d+)\s*日?\s*[–—\-至到]\s*(\d+)\s*日/g, '$1–$2日')
      .replace(/(\d+)\s*日/g, '$1日');

    // Ignore explicitly old year mentions (e.g. 2025) and past booking-open announcements
    const cleaned = text
      .replace(/202[0-5]年\d{1,2}月\d{1,2}日/g, '')
      .replace(/預約已於[^。；;，,]+開始/g, '');

    let lastYear = baseYear;
    let lastMonth = baseMonth;

    // 1. Full cross-month/year ranges: e.g. 2026年11月20日至2027年1月3日 or 11月28日至12月12日 or 即日至2026年12月13日
    const fullRangeRe = /(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日?\s*[至到–—\-]\s*(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/g;
    let m;
    const consumedSpans = [];

    while ((m = fullRangeRe.exec(cleaned)) !== null) {
      const y1 = m[1] ? Number(m[1]) : inferYear(Number(m[2]), baseYear, baseMonth);
      const mo1 = Number(m[2]);
      const d1 = Number(m[3]);
      const mo2 = Number(m[5]);
      const d2 = Number(m[6]);
      const y2 = m[4] ? Number(m[4]) : (mo2 < mo1 ? y1 + 1 : y1);
      const startIso = toIso(y1, mo1, d1);
      const endIso = toIso(y2, mo2, d2);
      ranges.push({ start: startIso, end: endIso, spanDays: diffDays(startIso, endIso) + 1 });
      consumedSpans.push([m.index, m.index + m[0].length]);
      lastYear = y2;
      lastMonth = mo2;
    }

    // "至 2027年1月3日" / "即日至 2026年12月13日" without explicit start
    const openEndRe = /(?:即日)?至\s*(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/g;
    while ((m = openEndRe.exec(cleaned)) !== null) {
      const idx = m.index;
      if (consumedSpans.some(([s, e]) => idx >= s && idx < e)) continue;
      const mo2 = Number(m[2]);
      const d2 = Number(m[3]);
      const y2 = m[1] ? Number(m[1]) : inferYear(mo2, baseYear, baseMonth);
      const startIso = toIso(baseYear, baseMonth, 1);
      const endIso = toIso(y2, mo2, d2);
      ranges.push({ start: startIso, end: endIso, spanDays: diffDays(startIso, endIso) + 1, openStart: true });
      consumedSpans.push([idx, idx + m[0].length]);
      lastYear = y2;
      lastMonth = mo2;
    }

    // Remove consumed range segments before scanning individual dates / short same-month ranges
    let remainder = '';
    for (let i = 0; i < cleaned.length; i++) {
      const inside = consumedSpans.some(([s, e]) => i >= s && i < e);
      remainder += inside ? ' ' : cleaned[i];
    }

    // 2. Scan sequentially for month-day ranges, lists, and single dates
    // Patterns:
    // - (YYYY年)?M月D1–D2日
    // - (YYYY年)?M月D1、D2、D3及D4日
    // - (YYYY年)?M月D日
    // - bare D1–D2日 (inheriting lastMonth, e.g. "12月5–6日及12–13日" or "24至26日")
    const tokenRe = /(?:(\d{4})年)?(?:(\d{1,2})月)?(\d{1,2})(?:\s*[–—\-至到]\s*(\d{1,2})|(?:\s*[、,]\s*\d{1,2})*(?:\s*[及和]\s*\d{1,2})?)日/g;
    while ((m = tokenRe.exec(remainder)) !== null) {
      const raw = m[0];
      const hasMonth = Boolean(m[2]);
      const y = m[1] ? Number(m[1]) : (hasMonth ? inferYear(Number(m[2]), baseYear, baseMonth) : lastYear);
      const mo = hasMonth ? Number(m[2]) : lastMonth;
      if (!hasMonth) {
        // Require an explicit month earlier in the same clause so bare day numbers after a semicolon never inherit baseMonth
        if (!/\d{1,2}月/.test(cleaned.slice(0, m.index))) continue;
        if (!/月/.test(remainder.slice(Math.max(0, m.index - 25), m.index + raw.length))) {
          // Guard against stray numbers followed by 日 (e.g., "第3日" or "3日內") unless preceded by a month context
          const prevSlice = remainder.slice(Math.max(0, m.index - 20), m.index);
          if (!/(?:及|和|、|，|,|日|月)/.test(prevSlice)) continue;
        }
      }
      lastYear = y;
      lastMonth = mo;

      if (m[4]) {
        const d1 = Number(m[3]);
        const d2 = Number(m[4]);
        if (d1 >= 1 && d1 <= 31 && d2 >= d1 && d2 <= 31) {
          for (let d = d1; d <= d2; d++) dates.add(toIso(y, mo, d));
        }
      } else {
        const nums = raw.replace(/^\d{4}年/, '').replace(/^\d{1,2}月/, '').match(/\d{1,2}/g) || [];
        for (const numStr of nums) {
          const d = Number(numStr);
          if (d >= 1 && d <= 31) dates.add(toIso(y, mo, d));
        }
      }
    }

    // 3. Also handle "12月12、20、25及26日" where numbers sit between 月 and 日
    const multiDayRe = /(?:(\d{4})年)?(\d{1,2})月(\d{1,2}(?:\s*[、,及和]\s*\d{1,2})+)日/g;
    while ((m = multiDayRe.exec(remainder)) !== null) {
      const mo = Number(m[2]);
      const y = m[1] ? Number(m[1]) : inferYear(mo, baseYear, baseMonth);
      const nums = m[3].match(/\d{1,2}/g) || [];
      for (const n of nums) {
        const d = Number(n);
        if (d >= 1 && d <= 31) dates.add(toIso(y, mo, d));
      }
    }

    return {
      dates: Array.from(dates).sort(),
      ranges
    };
  }

  function extractTimeRange(text) {
    if (!text) return '';
    const m = text.match(/(\d{1,2}:\d{2}\s*[–—\-]\s*\d{1,2}:\d{2})/);
    return m ? m[1].replace(/\s+/g, '') : '';
  }

  function extractAllTimeRanges(text) {
    if (!text) return '';
    const matches = text.match(/\d{1,2}:\d{2}\s*[–—\-]\s*\d{1,2}:\d{2}/g);
    if (!matches || !matches.length) return '';
    return Array.from(new Set(matches.map((s) => s.replace(/\s+/g, '')))).join('、');
  }

  function summarizeHighlightClause(clause) {
    const clean = clause.trim();
    if (/見面會|Pikachu|伊布|耿鬼|姆明|Teddy|聖誕老人/.test(clean)) {
      const time = extractAllTimeRanges(clean) || extractTimeRange(clean);
      const locMatch = clean.match(/（([^）]{2,30})）/);
      const who =
        clean.includes('Pikachu（雌性）') ? 'Pikachu（雌性）與伊布見面會' :
        clean.includes('Pikachu（雄性）') ? 'Pikachu（雄性）與耿鬼見面會' :
        clean.includes('姆明見面會') ? '姆明見面會' :
        clean.includes('Teddy LuLu') ? 'Teddy LuLu 見面會' :
        clean.includes('聖誕老人驚喜巡遊') ? '聖誕老人驚喜巡遊' :
        clean.includes('聖誕老人巡遊') ? '聖誕老人巡遊' :
        clean.includes('聖誕老人見面會') ? '聖誕老人見面會' :
        '角色見面會';
      const base = time ? `${who} ${time}` : who;
      return locMatch && /樓|中庭|廣場|花園|船尾/.test(locMatch[1]) ? `${base}（${locMatch[1]}）` : base;
    }
    if (/泡泡光影秀/.test(clean)) return '泡泡光影秀（17:00–21:00 每小時）';
    if (/Snowfall|飄雪/.test(clean)) return '戶外飄雪（18:00–20:00 每半小時）';
    if (/寶寶聖誕同樂日/.test(clean)) return '寶寶聖誕同樂日（須網上報名）';
    if (/無伴奏合唱/.test(clean)) return '青協無伴奏合唱 Gala 16:00–18:00';
    if (/聖誕動感派對/.test(clean)) return '聖誕動感派對';
    if (/氣球扭扭樂/.test(clean)) return '氣球扭扭樂與聖誕頌歌';
    if (/聖誕頌歌/.test(clean)) return '聖誕頌歌';
    if (/小確幸週末市集/.test(clean)) return '小確幸週末市集';
    if (/金莎朱古力試食/.test(clean)) return '費列羅金莎試食 14:00–18:00';
    if (/音樂表演/.test(clean)) return '聖誕音樂表演 18:30–19:00';
    if (/挑戰站/.test(clean)) return 'TETEUM 聖誕挑戰站';
    if (/Art Jam/.test(clean)) return 'Art Jam 工作坊';
    if (/亮燈/.test(clean)) return '聖誕樹亮燈 18:30–19:30';
    if (/兒童遊樂區/.test(clean)) return '週末限定兒童遊樂區';
    return trimHighlightText(clean);
  }

  // Keep whole activity segments; never stop in the middle of a name.
  function trimHighlightText(text, limit = 34) {
    const t = text
      .trim()
      .replace(/^(?:另|並|及|官方已確認|官方帖寫|帖寫)\s*/, '')
      .replace(/^[^：:]{0,12}(?:場次|日子|重點)[^：:]{0,8}[：:]\s*/, '')
      .replace(/^(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日(?:\s*[及、–—-]\s*(?:\d{1,2}\s*月\s*)?\d{1,2}\s*日?)*\s*(?:（[^）]*）)?\s*[，,：:]?\s*/, '')
      .trim();
    if (t.length <= limit) return t;
    const parts = t.split(/[、；;，,／]/).map((s) => s.trim()).filter(Boolean);
    let out = '';
    let used = 0;
    for (const part of parts) {
      const next = out ? `${out}、${part}` : part;
      if (next.length > limit) break;
      out = next;
      used++;
    }
    if (out) return used < parts.length ? `${out} 等 ${parts.length} 項` : out;
    const cut = Math.max(t.lastIndexOf(' ', limit), t.lastIndexOf('（', limit));
    return `${t.slice(0, cut > 8 ? cut : limit).trim()}…`;
  }

  /**
   * Parse the schedule of a single event into:
   * - scheduleType: 'dated' | 'ongoing' | 'recurring'
   * - dates: exact YYYY-MM-DD dates where this event is featured as a dated item
   * - ongoingRange: { start, end } if long-running (> 10 days)
   * - specialDates: [{ date, note }] for highlights on specific days of an ongoing event
   * - closedWeekdays: [0..6]
   * - onlyWeekdays: [0..6] | null
   */
  function parseEventSchedule(title, dateText, windowStart, windowEnd) {
    const baseParts = (windowStart || '2026-11-28').split('-').map(Number);
    const baseYear = baseParts[0] || 2026;
    const baseMonth = baseParts[1] || 11;

    const closedWeekdays = extractClosedWeekdays(dateText);
    const onlyWeekdays = extractOnlyWeekdays(dateText);
    const needsConfirm = /日期待確認|再確認日期|再確認時間|未能完整讀取/.test(dateText);

    // Split by Chinese sentence periods / semicolons to separate main run from special sessions
    const clauses = dateText.split(/[。；;]/).map((s) => s.trim()).filter(Boolean);

    let ongoingRange = null;
    const exactDates = new Set();
    const specialMap = new Map(); // date -> [notes]

    function addSpecial(dateIso, note) {
      if (!specialMap.has(dateIso)) specialMap.set(dateIso, []);
      const arr = specialMap.get(dateIso);
      if (note && !arr.includes(note)) arr.push(note);
    }

    // Check every clause
    clauses.forEach((clause, idx) => {
      // Skip explicit "休館" date enumerations (like "即 12 月 3 日及 10 日會休館")
      if (/休館|休息/.test(clause) && /即/.test(clause)) return;

      const parsed = extractDatesFromClause(clause, baseYear, baseMonth);

      // Handle ranges
      for (const r of parsed.ranges) {
        if (r.spanDays >= 12) {
          // Long-running exhibition / installation — merge earliest start & latest end
          const candStart = r.openStart ? windowStart : r.start;
          if (!ongoingRange) {
            ongoingRange = { start: candStart, end: r.end };
          } else {
            ongoingRange = {
              start: candStart < ongoingRange.start ? candStart : ongoingRange.start,
              end: r.end > ongoingRange.end ? r.end : ongoingRange.end
            };
          }
          // Check if the clause also mentions "每個週末" (e.g. PopCorn Snowfall)
          if (/每個週末/.test(clause)) {
            const all = expandRange(r.start < windowStart ? windowStart : r.start, r.end, 60);
            for (const d of all) {
              const dow = parseIso(d).getDay();
              if (dow === 0 || dow === 6) {
                addSpecial(d, summarizeHighlightClause(clause));
              }
            }
          }
        } else {
          // Short multi-day range (e.g. 11/26–30, 12/3–6)
          const days = expandRange(r.start, r.end, 15);
          for (const d of days) {
            if (ongoingRange) {
              addSpecial(d, summarizeHighlightClause(clause));
            } else {
              exactDates.add(d);
            }
          }
        }
      }

      // Handle explicit dates in clause
      if (parsed.dates.length > 0) {
        // Special handling for clauses mentioning specific highlight activities inside an ongoing mall event
        const isSubHighlight =
          ongoingRange !== null ||
          (idx > 0 && /見面會|泡泡|飄雪|同樂日|合唱|派對|巡遊|市集|試食|音樂|挑戰站|工作坊|遊樂區/.test(clause));

        for (const d of parsed.dates) {
          if (isSubHighlight) {
            addSpecial(d, summarizeHighlightClause(clause));
          } else {
            exactDates.add(d);
          }
        }
      }

      // Handle PopCorn Snowfall: "11月28–29日及每個週末（至 12 月 20 日）"
      if (/每個週末/.test(clause) && parsed.ranges.length === 0) {
        const untilMatch = clause.match(/至\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
        if (untilMatch) {
          const endMo = Number(untilMatch[1]);
          const endDay = Number(untilMatch[2]);
          const endIso = toIso(inferYear(endMo, baseYear, baseMonth), endMo, endDay);
          const days = expandRange(windowStart, endIso, 60);
          for (const d of days) {
            const dow = parseIso(d).getDay();
            if (dow === 0 || dow === 6) {
              addSpecial(d, summarizeHighlightClause(clause));
            }
          }
        }
      }
    });

    // Special case: permanent venues without explicit end date (Science Museum, Wetland Park, Plaza Hollywood)
    if (!ongoingRange && exactDates.size === 0) {
      ongoingRange = {
        start: windowStart || '2026-11-28',
        end: '2027-01-31'
      };
    }

    // Special case: if an event like 奧海城 Teddy LuLu has exactDates (11/29) AND ongoingRange (till 2027-01-03)
    if (ongoingRange && exactDates.size > 0) {
      const fallbackNote = summarizeHighlightClause(`${title} ${clauses[0] || ''}`);
      for (const d of exactDates) {
        addSpecial(d, fallbackNote);
      }
      exactDates.clear();
    }

    // Special case: 荷里活廣場 starts 2026-11-06 with no end date parsed -> ongoing
    if (!ongoingRange && exactDates.size === 1 && /開始日期|現正列出/.test(dateText)) {
      const onlyDate = Array.from(exactDates)[0];
      ongoingRange = { start: onlyDate, end: '2027-01-03' };
      exactDates.clear();
    }

    // Special case: 鐵路展 "逢星期五、六、日" till 12/13, then daily 12/16–1/3
    const specialDates = Array.from(specialMap.entries())
      .map(([date, notes]) => ({ date, note: notes.join('／') }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const scheduleType = ongoingRange ? 'ongoing' : 'dated';

    return {
      scheduleType,
      dates: Array.from(exactDates).sort(),
      ongoingRange,
      specialDates,
      closedWeekdays,
      onlyWeekdays,
      needsConfirm,
      primaryTime: extractTimeRange(dateText)
    };
  }

  /**
   * Parse "12 月中之後提早留意" bullets into lightweight preview notices with dates
   */
  function parseUpcomingNotes(sectionText, baseYear, baseMonth) {
    if (!sectionText) return [];
    const lines = sectionText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith('- '));
    return lines.map((line, i) => {
      const text = line.replace(/^-\s*/, '').trim();
      const parsed = extractDatesFromClause(text, baseYear, baseMonth);
      return {
        id: `upcoming-${i}`,
        text,
        dates: parsed.dates
      };
    });
  }

  /**
   * Parse a single Markdown file into structured meta + events
   */
  function parseMarkdown(markdown, fileName) {
    const text = (markdown || '').replace(/\r\n/g, '\n');
    const lines = text.split('\n');

    const meta = {
      title: '香港親子活動資料庫',
      updated: '',
      windowText: '',
      windowStart: '2026-11-28',
      windowEnd: '2026-12-12',
      origin: '青衣長亨邨',
      audience: '',
      previewLink: null,
      sourceFile: fileName || '活動清單.md',
      notes: [],
      unverified: [],
      upcoming: []
    };

    const h1 = text.match(/^#\s+(.+)$/m);
    if (h1) meta.title = h1[1].trim();

    const upd = text.match(/^-\s*最後更新[：:]\s*(.+)$/m);
    if (upd) meta.updated = upd[1].trim();

    const win = text.match(/^-\s*視窗[：:]\s*(.+)$/m);
    if (win) {
      meta.windowText = win[1].trim();
      const parsedWin = extractDatesFromClause(meta.windowText, 2026, 11);
      if (parsedWin.ranges.length > 0) {
        meta.windowStart = parsedWin.ranges[0].start;
        meta.windowEnd = parsedWin.ranges[0].end;
      }
    }

    const orig = text.match(/^-\s*出發點[：:]\s*(.+)$/m);
    if (orig) meta.origin = orig[1].trim();

    const aud = text.match(/^-\s*對象[：:]\s*(.+)$/m);
    if (aud) meta.audience = aud[1].trim();

    const prev = text.match(/^-\s*預告頁[：:]\s*(.+)$/m);
    if (prev) {
      const links = extractMarkdownLinks(prev[1]);
      if (links.length) meta.previewLink = links[0];
    }

    // Extract section blocks by ## headings
    const sections = {};
    let currentH2 = '_intro';
    sections[currentH2] = [];
    for (const line of lines) {
      const m = line.match(/^##\s+(.+)$/);
      if (m) {
        currentH2 = m[1].trim();
        sections[currentH2] = [];
      } else {
        sections[currentH2].push(line);
      }
    }

    // Verification notes
    for (const [k, arr] of Object.entries(sections)) {
      if (k.includes('資料來源')) {
        meta.notes = arr.map((s) => s.trim()).filter(Boolean);
      } else if (k.includes('提早留意')) {
        const baseParts = meta.windowStart.split('-').map(Number);
        meta.upcoming = parseUpcomingNotes(arr.join('\n'), baseParts[0] || 2026, baseParts[1] || 11);
      } else if (k.includes('未能證實') || k.includes('沒有收錄')) {
        meta.unverified = arr
          .map((s) => s.trim())
          .filter((s) => s.startsWith('- '))
          .map((s) => s.replace(/^-\s*/, '').trim());
      }
    }

    // Parse events (any ### block across the document, primarily inside ## 活動清單)
    const eventSectionLines =
      sections['活動清單'] ||
      Object.entries(sections)
        .filter(([k]) => !k.includes('標籤') && !k.includes('資料來源') && !k.includes('未能證實'))
        .flatMap(([, v]) => v);

    const events = [];
    let current = null;

    function flushEvent() {
      if (!current) return;
      const fields = current.fields;
      const tagsRaw = fields['標籤'] || fields['分類'] || fields['Tag'] || '';
      const tags = tagsRaw
        .split(/[、,，/]/)
        .map((s) => s.trim())
        .filter(Boolean);
      // Preserve compound tag names like "NGO／社區" and "要報名／預約"
      const cleanTags = tagsRaw
        .split(/[、,，]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const dateText = fields['日期時間'] || fields['日期'] || fields['時間'] || '';
      const location = fields['地點'] || fields['地址'] || '';
      const parking = fields['停車場'] || fields['泊車'] || '';
      const costAge = fields['費用／年齡'] || fields['費用'] || fields['年齡'] || '';
      const summary = fields['內容'] || fields['簡介'] || fields['詳情'] || '';
      const sourceRaw = fields['來源'] || fields['連結'] || fields['Link'] || fields['網址'] || '';

      const links = extractMarkdownLinks(sourceRaw);
      const sourceLabel = stripMarkdownLinks(sourceRaw);
      const schedule = parseEventSchedule(current.title, dateText, meta.windowStart, meta.windowEnd);
      const geo = detectDistrict(location, cleanTags);
      const parkingInfo = detectParkingStatus(parking);
      const costSummary = detectCostSummary(costAge, cleanTags);
      const isAlert = /賽事提示|休館提示|注意/.test(current.title);
      const nearHome =
        cleanTags.includes('最近屋企') ||
        geo.region === '青衣／荃灣' ||
        /青衣|長亨|長康|荃灣/.test(`${location} ${summary}`);

      const id = current.title
        .toLowerCase()
        .replace(/[^\u4e00-\u9fff\w]+/g, '-')
        .replace(/^-|-$/g, '') || `evt-${events.length + 1}`;

      events.push({
        id,
        title: current.title,
        tags: cleanTags,
        dateText,
        location,
        district: geo.district,
        region: geo.region,
        lat: geo.lat,
        lng: geo.lng,
        parking,
        parkingLevel: parkingInfo.level,
        parkingShort: parkingInfo.short,
        costAge,
        costSummary,
        summary,
        links,
        sourceLabel,
        sourceFile: meta.sourceFile,
        isAlert,
        nearHome,
        isFree: !cleanTags.includes('收費活動') && (cleanTags.includes('免費') || costSummary.startsWith('免費')),
        isPaid: cleanTags.includes('收費活動'),
        needsBooking: cleanTags.includes('要報名／預約') || /(?<![無毋不唔])須[^。；;]*?預約|(?<![無毋不唔])須[^。；;]*?報名|領取[^。；;]*?入場券/.test(`${dateText} ${costAge}`.replace(/[無毋不唔]須(?:預先|事先)?(?:預約|報名|登記)(?:或門票|及門票)?/g, '')),
        isOutdoor: cleanTags.includes('戶外') || cleanTags.includes('大自然') || cleanTags.includes('行山'),
        weatherSensitive: /天氣敏感|隨天氣/.test(`${dateText} ${summary}`),
        scheduleType: schedule.scheduleType,
        dates: schedule.dates,
        ongoingRange: schedule.ongoingRange,
        specialDates: schedule.specialDates,
        closedWeekdays: schedule.closedWeekdays,
        onlyWeekdays: schedule.onlyWeekdays,
        needsConfirm: schedule.needsConfirm || /日期待確認/.test(summary),
        primaryTime: schedule.primaryTime
      });
    }

    for (const line of eventSectionLines) {
      const h3 = line.match(/^###\s+(.+)$/);
      if (h3) {
        flushEvent();
        current = { title: h3[1].trim(), fields: {}, lastKey: null };
        continue;
      }
      if (!current) continue;
      if (/^---+$/.test(line.trim())) {
        flushEvent();
        current = null;
        continue;
      }
      const fieldMatch = line.match(/^-\s*([^：:]{1,12})[：:]\s*(.*)$/);
      if (fieldMatch) {
        const key = fieldMatch[1].trim();
        const val = fieldMatch[2].trim();
        current.fields[key] = val;
        current.lastKey = key;
      } else if (line.trim() && current.lastKey) {
        current.fields[current.lastKey] += ' ' + line.trim();
      }
    }
    flushEvent();

    return { meta, events };
  }

  /**
   * Merge multiple parsed markdown files (oldest -> newest).
   * Newer files override events with the same normalized title while preserving unique older events.
   */
  function normalizeTitle(title) {
    return String(title || '')
      .toLowerCase()
      .replace(/[\s·．・‧•「」『』《》〈〉（）()【】\[\]、，,。.!！?？:：;；'"“”‘’\-–—／/|＋+×&＃#®™]/g, '');
  }

  function sharesSchedule(a, b) {
    const datesA = new Set(a.dates || []);
    if ((b.dates || []).some((d) => datesA.has(d))) return true;
    return Boolean(a.ongoingRange && b.ongoingRange && a.ongoingRange.start === b.ongoingRange.start);
  }

  // Same venue, overlapping dates and one title extending the other = one event listed twice.
  // Keep the fuller entry, carry over the other's links, and remember the dropped id as an alias.
  function dedupeEvents(events) {
    const kept = [];
    for (const ev of events) {
      const key = normalizeTitle(ev.title);
      const twin = kept.find((k) => {
        const other = normalizeTitle(k.title);
        const shorter = key.length < other.length ? key : other;
        const longer = shorter === key ? other : key;
        return shorter.length >= 6 && longer.startsWith(shorter) && k.district === ev.district && sharesSchedule(k, ev);
      });
      if (!twin) {
        kept.push(ev);
        continue;
      }
      const [keep, drop] = normalizeTitle(ev.title).length > normalizeTitle(twin.title).length ? [ev, twin] : [twin, ev];
      const links = [...(keep.links || [])];
      for (const l of drop.links || []) if (!links.some((x) => x.url === l.url)) links.push(l);
      keep.links = links;
      keep.tags = Array.from(new Set([...(keep.tags || []), ...(drop.tags || [])]));
      keep.aliases = Array.from(new Set([...(keep.aliases || []), drop.id, ...(drop.aliases || [])]));
      kept[kept.indexOf(twin)] = keep;
    }
    return kept;
  }

  function mergeParsedFiles(parsedList) {
    if (!parsedList || !parsedList.length) {
      return { meta: { title: '香港親子活動資料庫', files: [] }, events: [] };
    }
    const eventMap = new Map();
    const files = [];
    let latestMeta = parsedList[parsedList.length - 1].meta;

    for (const item of parsedList) {
      files.push({
        name: item.meta.sourceFile,
        updated: item.meta.updated,
        count: item.events.length
      });
      for (const ev of item.events) {
        eventMap.set(ev.id, ev);
      }
    }

    return {
      meta: {
        ...latestMeta,
        files
      },
      events: dedupeEvents(Array.from(eventMap.values()))
    };
  }

  return {
    parseMarkdown,
    mergeParsedFiles,
    toIso,
    parseIso,
    addDays
  };
});
