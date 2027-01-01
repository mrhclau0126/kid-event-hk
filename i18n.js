/* GO KIDS HK — English interface.
 * The app is written in Chinese; in English mode this file swaps every on-screen phrase
 * (text, placeholders, aria-labels, titles) for its English version as the page renders.
 * Event text comes from events-en.js (see translate-events.mjs). */
(function () {
  'use strict';

  const LANG_KEY = 'kidEventHk.lang';

  function detectLang() {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'zh') {
        localStorage.setItem(LANG_KEY, q);
        return q;
      }
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'zh') return saved;
    } catch (_) {}
    // First visit: follow the phone's language (Chinese phones stay Chinese).
    const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'zh'];
    return /^zh/i.test(langs[0] || '') ? 'zh' : 'en';
  }

  const lang = detectLang();

  // Exact phrases. Keys are the Chinese text as it appears on screen.
  const DICT = {
    // Districts & regions
    '全港': 'All HK', '青衣': 'Tsing Yi', '荃灣': 'Tsuen Wan', '葵涌／葵芳': 'Kwai Chung / Kwai Fong', '屯門': 'Tuen Mun',
    '元朗': 'Yuen Long', '天水圍': 'Tin Shui Wai', '沙田': 'Sha Tin', '大埔': 'Tai Po', '粉嶺／上水': 'Fanling / Sheung Shui',
    '將軍澳': 'Tseung Kwan O', '西貢': 'Sai Kung', '尖沙咀／佐敦': 'Tsim Sha Tsui / Jordan', '旺角／奧運': 'Mong Kok / Olympic',
    '九龍塘／長沙灣': 'Kowloon Tong / Cheung Sha Wan', '觀塘／九龍灣／啟德': 'Kwun Tong / Kowloon Bay / Kai Tak',
    '觀塘／九龍灣': 'Kwun Tong / Kowloon Bay', '中環／金鐘': 'Central / Admiralty', '灣仔／銅鑼灣': 'Wan Chai / Causeway Bay',
    '太古／北角／港島東': 'Taikoo / North Point / Island East', '香港仔／港島南': 'Aberdeen / Island South', '北區': 'North District',
    '葵涌': 'Kwai Chung', '港島東': 'Island East', '紅磡': 'Hung Hom', '啟德／鑽石山': 'Kai Tak / Diamond Hill', '馬鞍山': 'Ma On Shan',
    '東涌／大嶼山': 'Tung Chung / Lantau', '全港多區': 'Multiple districts', '昂坪': 'Ngong Ping', '港島南': 'Island South',
    '西九龍／九龍站': 'West Kowloon / Kowloon Station', '香港': 'Hong Kong', '九龍東': 'Kowloon East', '九龍西': 'Kowloon West',
    '新界西': 'New Territories West', '新界東': 'New Territories East', '青衣／荃灣': 'Tsing Yi / Tsuen Wan', '港島': 'HK Island',
    '葵青': 'Kwai Tsing', '大嶼山': 'Lantau', '其他地區': 'Other areas', '香港島（全部）': 'HK Island (all)', '香港島': 'Hong Kong Island',
    '九龍（全部）': 'Kowloon (all)', '九龍': 'Kowloon', '新界及離島（全部）': 'NT & Islands (all)', '新界及離島': 'NT & Islands', '新界': 'New Territories', '離島': 'Outlying Islands',
    '全部地區': 'All districts', '分區總覽': 'Regions', '按細分地區': 'Districts', '同區': 'Same district', '呢區': 'This area', '自訂出發點': 'Custom start point', '查看紀錄': 'View record',
    // Weekdays
    '星期日': 'Sunday', '星期一': 'Monday', '星期二': 'Tuesday', '星期三': 'Wednesday', '星期四': 'Thursday', '星期五': 'Friday', '星期六': 'Saturday',
    '日': 'Sun', '一': 'Mon', '二': 'Tue', '三': 'Wed', '四': 'Thu', '五': 'Fri', '六': 'Sat', '週六': 'Sat', '週日': 'Sun', '週一': 'Mon', '週二': 'Tue', '週三': 'Wed', '週四': 'Thu', '週五': 'Fri',
    '有車場': 'Car park', '設商場／場地停車場': 'Mall / venue car park', '附近有車場（須自查）': 'Car parks nearby (please check)', '視乎場地安排': 'Depends on venue',
    '每日自動更新全港最新親子活動｜免費註冊即可收藏及新增自家活動': 'Updated daily with the latest family events | sign up free to save events and add your own', '星期': '', '週': '',
    // Tags & categories
    '戶外': 'Outdoor', '展覽': 'Exhibition', '免費': 'Free', '工作坊': 'Workshop', '商場活動': 'Mall event', '見面會': 'Meet & greet',
    '要報名／預約': 'Booking needed', '要預約': 'Booking needed', '最近屋企': 'Near home', '市集': 'Market', 'NGO／社區': 'NGO / Community',
    '大自然': 'Nature', '行山': 'Hiking', '收費活動': 'Paid', '收費': 'Paid', '全部費用': 'Any price', '費用篩選': 'Filter by price', '活動主題標籤': 'Event tags', '搜尋活動、地點、商場…': 'Search events, venues, malls…', '新加入': 'New', '明確泊車': 'Confirmed parking', '已收藏': 'Saved',
    '早上': 'Morning', '下午': 'Afternoon', '晚上': 'Night event', '夜間活動': 'Night event',
    '全部主題': 'All topics', '全部類型': 'All types', '查看已過場次': 'Past sessions',
    '搜尋現場直擊／攻略': 'Search field reports & guides',
    '全頁篩選': 'Full filter view', '冇限定活動': 'No limited events', '冇長駐展覽': 'No ongoing shows', '今日最後': 'Last day',
    '活動概覽': 'Event Overview', '活動亮點': 'Highlights', '主打體驗': 'What to expect', '費用與名額': 'Price & booking', '泊車與貼士': 'Parking & tips',
    // Kinds
    '限定': 'Limited', '特別場次': 'Special session', '長駐': 'Ongoing', '限定活動': 'Limited', '長駐展覽': 'Ongoing', '限時': 'Limited', '長期': 'Ongoing', '篩選': 'Filter', '費用': 'Cost', '類型': 'Type', '揀日子': 'Pick a date', '全部日子': 'All dates', '揀選日子睇活動': 'Pick a date', '清除指定日子': 'Clear date', '紅點＝當日有限定活動': 'Dot = limited events on this day',
    '限定日期': 'Limited dates', '長駐檔期': 'Ongoing run', '只此一日': 'One day only', '最後一日': 'Last day', '長駐展覽特別場次': 'Special sessions at ongoing exhibitions',
    '長駐最後一日': 'Ongoing — last day', '長駐展覽最後一日': 'Ongoing exhibitions — last day', '今日係最後一日': 'Last day today',
    '長駐展覽今日完': 'Ongoing exhibition ends today', '限定活動（過咗就冇）': 'Limited events (gone after this)', '待確認': 'To be confirmed',
    '日期待確認': 'Date to be confirmed', '已結束': 'Ended', '已結束（歸檔）': 'Ended (archived)',
    // Navigation & headers
    '月曆': 'Calendar', '活動': 'Events', '地圖': 'Map', '收藏': 'Saved', '全部': 'All', '地區': 'District', '重設': 'Reset', '讀取中': 'Loading',
    '重設篩選': 'Reset filters', '重設全部篩選': 'Reset all filters', '重設篩選睇全部': 'Reset filters to see all', '全部活動一次睇晒': 'See all events',
    '全部週末': 'All weekends', '回到今日': 'Today', '14 日視圖': '14 days', '7 日視圖': '7 days', '整月': 'Month', '資料同步中': 'Syncing data',
    '每日自動更新全港最新親子活動': 'Updated daily with the latest family events across Hong Kong',
    '育兒活動集匯': 'Family events hub', '全部活動': 'All events', '限定場次同長駐活動，附泊車、距離同官方連結': 'Limited and ongoing events, with parking, distance and official links',
    '排序方式': 'Sort by', '按預設順序': 'Default order', '最多人收藏（人氣優先）': 'Most saved first', '有明確泊車優先': 'Confirmed parking first', '免費活動優先': 'Free events first',
    '我的收藏': 'My saved events', '心心收藏嘅活動同排好日子嘅行程都喺度；登入後可以跨裝置同步': 'Your saved events and planned days live here; sign in to sync across devices',
    '香港地圖': 'Hong Kong map', '按區域搵下，睇下有咩活動進行中，Join！': 'Browse by district, see what’s on right now — and join in!', '今日': 'Today', '今個週末': 'This weekend', '未來 14 日': 'Next 14 days', '全港地圖': 'All of HK',
    '地圖上嘅活動': 'Events on the map', '返回主頁': 'Back to home', '返回 GO KIDS HK 主頁': 'Back to GO KIDS HK home', '週末親子精選': 'Weekend picks',
    '一齊揀星期六、日嘅限定場次，順手睇埋距離同泊車': 'Pick Saturday and Sunday sessions, with distance and parking at a glance',
    '慢慢去都得，未睇過嘅排先': 'No rush — ones you have not seen come first', '今日截止／即將完結': 'Ending today / ending soon', '今日進行中': 'On today', '今個星期即將舉行／完結': 'This week: starting and ending', '長駐｜今日特別場次': 'Ongoing | special session today', '今日進行中活動橫幅': 'On today banner', '本週即將舉行或完結活動橫幅': 'This week banner', '上一張本週活動': 'Previous', '下一張本週活動': 'Next', '即將完結': 'Ending soon',
    '聖誕檔期熱選': 'Christmas highlights', '今日截止': 'Ends today', '聽日截止': 'Ends tomorrow', '長駐展覽橫幅': 'Ongoing exhibitions banner',
    // Event actions & detail
    '查看詳情': 'Details', '分享': 'Share', '分享畀朋友': 'Share with friends', '加入日曆': 'Add to calendar', '連結': 'Link', '收藏活動': 'Save event',
    '取消收藏': 'Unsave', '日期時間': 'Date & time', '地點與交通': 'Location & transport', 'Google Maps 路線（自選搭車／揸車）': 'Google Maps directions (transit or drive)',
    '停車場': 'Parking', '費用與年齡': 'Price & age', '活動內容': 'About this event', '官方來源': 'Official source', '前往官方主頁': 'Open official page',
    '官網相片來源': 'Photo: official website', '備忘（會一齊加入日曆）': 'Note (added to your calendar)', '選擇日期': 'Choose date',
    '備忘（例如：14:30 到、帶替換衫）': 'Note (e.g. arrive 14:30, bring spare clothes)', '路線導航': 'Directions', '開啟官方連結': 'Open official link',
    '詳見詳情': 'See details', '詳見活動頁': 'See event page', '請見官方頁': 'See official page', '暫無額外內容': 'No further details',
    '未列停車場資料，出發前請自行查詢': 'No parking info listed — please check before you go', '未列泊車資料': 'No parking info',
    '此活動已結束並自動歸檔，資料僅供參考。': 'This event has ended and been archived; details are for reference only.',
    '此活動日期或場次標記為待確認，出發前請核實官方頁面。': 'Dates or sessions are unconfirmed — please check the official page before going.',
    '此為戶外或天氣敏感活動，出發前留意天氣狀況。': 'Outdoor or weather-dependent event — check the weather before you go.',
    '好評中': 'Well reviewed', '家長口碑': 'Parent reviews', '家長讚': 'Parents liked', '到訪者讚': 'Visitors liked', '留意': 'Watch out for', '去 Threads 睇原帖': 'Read the post on Threads', '去 Instagram 睇原帖': 'Read the post on Instagram', '睇原帖': 'Read the post',
    '加入時間或泊車備忘（例如：14:00 出發、泊一期車場）': 'Add a time or parking note (e.g. leave 14:00, park in Phase 1)',
    '標記已完成': 'Mark done', '移除行程': 'Remove plan', '移除': 'Remove', '已排入行程': 'Planned', '已排行程': 'Planned', '當日家庭行程': 'Family plan for the day',
    // Day sheet & agenda
    '限定／特別場次': 'Limited / special', '呢日冇限定活動': 'No limited events this day', '呢日冇長駐展覽開放': 'No ongoing exhibitions open this day',
    '當日限定與特別活動（過咗就冇）': 'Limited & special events today (gone after this)', '指定日子限定場次，睇準時間同小朋友去玩': 'Date-specific sessions — check the times',
    '目前正套用篩選或搜尋條件，重設後可睇齊當日全部限定活動。': 'Filters or search are on — reset to see all limited events for the day.',
    '可睇下方長駐商場裝置或常設親子景點。': 'See ongoing mall displays and permanent attractions below.',
    '見面會、飄雪、巡遊或限定表演時段': 'Meet & greets, snow shows, parades and special performances', '提早留意提示': 'Heads-up',
    '當日休館提醒': 'Closed today', '這天沒有符合篩選的限定活動': 'No limited events match your filters this day', '這天沒有限定活動': 'No limited events this day',
    '冇限定活動，可睇長駐展覽': 'No limited events — see ongoing exhibitions', '點擊收合商場主題裝置與常設展覽': 'Tap to collapse mall displays and exhibitions',
    '點擊展開睇齊商場主題裝置與常設展覽': 'Tap to show all mall displays and exhibitions', '目前正套用篩選，重設後可睇齊當日全部活動。': 'Filters are on — reset to see everything for the day.',
    '可以睇「長駐展覽」分頁。': 'Try the “Ongoing exhibitions” tab.', '呢段日子冇限定活動': 'No limited events in this period',
    '目前正套用篩選或搜尋條件，重設後可睇齊全部活動。': 'Filters or search are on — reset to see all events.', '可以揀「未來 14 日」或者睇地圖上嘅長駐展覽。': 'Try “Next 14 days” or the ongoing exhibitions on the map.',
    '找不到符合條件的活動': 'No events match', '請嘗試清除搜尋關鍵字或切換篩選分類。': 'Try clearing the search or changing filters.',
    '活動名稱與標籤': 'Event & tags', '日期與場次': 'Dates & sessions', '地點、距離與泊車': 'Location, distance & parking', '操作': 'Actions',
    '暫時未有已排定行程或收藏活動': 'No saved events or plans yet', '瀏覽週末精選': 'Browse weekend picks', '已收藏心水活動': 'Saved events',
    '在「月曆」、「週末精選」或「全部活動」點擊心心收藏或「加入當日行程」，都會自動集中顯示喺呢度，方便一鍵加入行事曆。': 'Tap the heart on any event and it will show up here, ready to add to your calendar.',
    // Map
    '地圖載入唔到，請檢查網絡後再試；右邊清單仍然可用。': 'The map could not load — check your connection. The list still works.',
    '你而家喺度': 'You are here', '呢部機用唔到定位': 'Location is not available on this device', '你而家唔喺香港範圍，顯示返全港地圖': 'You are outside Hong Kong — showing the whole map',
    '你附近暫時冇活動': 'No events near you right now', '呢個日子範圍冇活動，試下揀「未來 14 日」': 'No events in this range — try “Next 14 days”',
    '請喺瀏覽器設定允許 GO KIDS 使用位置': 'Please allow GO KIDS to use your location in browser settings', '暫時搵唔到你嘅位置，請稍後再試': 'Could not find your location — please try again',
    '搵我附近嘅活動': 'Find events near me', '地圖日子範圍': 'Map date range', '活動地圖': 'Event map', '地圖圖例': 'Map legend', '圖例': 'Legend',
    '&copy; 地政總署地圖資料': '© Lands Department map data', '© 地政總署地圖資料': '© Lands Department map data',
    // Account & auth
    '會員': 'Member', '登入／註冊': 'Sign in / Sign up', '登入或註冊帳號': 'Sign in or sign up', '會員帳號': 'Account', '電郵帳號': 'Email account',
    '電郵提醒': 'Email reminders', '登入之後，喺會員帳號可以開或者熄電郵提醒。': 'Sign in, then turn email reminders on or off in Account.', '收藏嘅活動報名就快截止，提我': 'Remind me before booking closes for events I saved', '逢星期四，寄今個週末精選畀我': 'Send me this weekend\'s picks every Thursday', '隨時可以喺呢度熄，或者撳電郵入面嘅「取消訂閱」。': 'Turn these off here any time, or tap Unsubscribe in any email.', '全港': 'All of Hong Kong', '所有年齡': 'All ages', '已儲存電郵提醒設定': 'Email reminder settings saved', '已停止所有電郵提醒': 'All email reminders are off', '未能儲存電郵提醒設定，請稍後再試': 'Could not save email reminder settings. Please try again later.', '已取消訂閱，唔會再收到 GO KIDS 電郵': 'Unsubscribed. You will not get GO KIDS emails any more.', '呢條取消訂閱連結已失效': 'This unsubscribe link no longer works', '未能取消訂閱，請登入後喺會員帳號熄電郵提醒': 'Could not unsubscribe. Sign in and turn off email reminders in Account.',
    'Google 帳號': 'Google account', 'Apple 帳號': 'Apple account', 'Outlook / Microsoft 帳號': 'Outlook / Microsoft account', '已以': 'Signed in as',
    '自家新增活動': 'My own events', '已排家庭行程': 'Family plans', '登出帳號': 'Sign out', '新增自家活動': 'Add my own event', '完成': 'Done',
    '免費註冊 GO KIDS HK 帳號': 'Create a free GO KIDS HK account', '會員登入': 'Sign in', '寄出登入連結': 'Email me a sign-in link', '免費註冊帳號': 'Sign up free',
    '登入帳號': 'Sign in', '註冊新帳號': 'Sign up', '密碼登入': 'Password', '免密碼連結': 'Email link', '電郵登入方式': 'Email sign-in method',
    '電郵地址（支援 Gmail、iCloud、Outlook）': 'Email (Gmail, iCloud, Outlook supported)', '設定密碼（最少 6 位字元）': 'Choose a password (at least 6 characters)',
    '密碼': 'Password', '記住我的登入（下次打開自動保持登入）': 'Keep me signed in', '點擊收件箱連結即完成登入': 'Tap the link in your inbox to sign in',
    '註冊後自動保存收藏與自家活動': 'Your saves and own events are kept after signing up', '使用 Google 繼續': 'Continue with Google',
    '使用 Apple 繼續': 'Continue with Apple', '使用 Outlook / Microsoft 繼續': 'Continue with Outlook / Microsoft', '或用 Google / Apple / Outlook 電郵': 'or use your email',
    '請先註冊或登入帳號，即可收藏心水活動並於不同裝置隨時查閱。': 'Sign up or sign in to save events and see them on any device.',
    '請先登入帳號，即可查看及篩選你收藏嘅親子活動。': 'Sign in to see and filter your saved events.',
    '請先註冊或登入帳號，即可新增並管理自家親子活動。': 'Sign up or sign in to add and manage your own events.',
    '免費建立帳號即可使用「收藏活動」及「新增自家活動」，瀏覽全港活動則毋須登入。': 'A free account lets you save events and add your own. Browsing needs no account.',
    '加 GO KIDS HK 到手機主畫面': 'Add GO KIDS HK to your home screen', '加到主畫面': 'Add to Home Screen', '下載電腦 App': 'Get Desktop App', '安裝電腦 App': 'Install Desktop App', '安裝電腦版桌面 App': 'Install desktop app', '下載 GO KIDS HK 電腦 App': 'Get GO KIDS HK Desktop App', '立即下載電腦 App（免費）': 'Install Desktop App (Free)', '立即下載電腦 App': 'Install Desktop App', '立即下載': 'Install now', '睇下載方法': 'How to install', '複製網址': 'Copy link', '用 Chrome 打開': 'Open in Chrome',
    '轉用 Safari／Chrome 開啟': 'Open in Safari / Chrome', '已登入會員・獨立桌面視窗同步手機行程': 'Signed in · standalone desktop window synced with phone', '已登入會員・隨時一撳睇你嘅同步行程': 'Signed in · 1-tap access to your synced plans', '免費獨立視窗・登入會員即可同手機同步行程': 'Free desktop window · sign in to sync plans with your phone', '獨立桌面視窗一撳即開，隨時同手機同步行程': 'Standalone desktop window · syncs plans with your phone', '獨立桌面視窗打開・免費免註冊試用・登入會員即同步手機行程': 'Standalone desktop window · free to browse, sign in to sync with phone', '裝落手機主畫面當 App 用': 'Add to your phone home screen', '免 App Store，一撳即睇你嘅同步收藏同行程': 'No App Store needed · 1-tap access to synced saves & plans', '想電腦同手機同步收藏同「我的行程」？': 'Want to sync saves & plans between computer and phone?', '免費登入會員': 'Sign in free', '免費登入': 'Sign in free', '先瀏覽週末精選': 'Browse weekend picks first', '免費登入・排入「我的行程」': 'Sign in free to schedule in My Plans', '免費登入・同步你嘅親子行程': 'Sign in free to sync your family plans', '直接於 gokids-hk.com 安全登入，絕不讀取電郵內容。': 'Sign in securely on gokids-hk.com — we never read your emails.', 'Google 登入頁顯示 supabase.co 屬本站官方安全驗證，絕不讀取電郵內容。': 'Seeing supabase.co on Google sign-in is our official auth service — we never read your emails.', '排入「我的行程」＋一鍵匯出 Google／Apple 手機日曆': 'Schedule in My Plans + 1-click export to Google / Apple Calendar', '手機 App・電腦 App 雲端同步無限收藏同「想去」好去處': 'Cloud-sync unlimited saves & want-to-go places across phone & desktop apps', '可選每週四晚「今個週末精選」電郵提醒（隨時取消）': 'Optional Thursday evening Weekend Picks email digest (unsubscribe anytime)', '已安裝 GO KIDS HK 電腦 App，可喺桌面直接打開': 'Installed GO KIDS HK Desktop App — open it straight from your desktop', '已登入並加入「想去」清單': 'Signed in and added to Want-to-Go list', '已登入，此項目已在你嘅清單內': 'Signed in — this item is already in your list', '已暫存於呢部裝置（免登入可先存 2 項）': 'Saved on this device (try up to 2 without sign-in)', '已暫存「想去」（免登入可先存 2 項）': 'Added to Want-to-Go (try up to 2 without sign-in)', '已收藏／想去': 'Saved / Want to go',
    '正在安全登入 Google 帳號…': 'Signing in securely with Google…', '未能連接 Google 登入，請稍後再試或用下方電郵。': 'Could not connect to Google sign-in. Please try again or use email below.',
    '免費建立 GO KIDS HK 會員，瀏覽活動同公園全部免費，登入後即解鎖以下功能：': 'Create a free GO KIDS HK account. Browsing is always free — sign in to unlock:',
    '免費登入之後，你收藏咗嘅活動手機同電腦 App 都同步睇到，仲可以排時間入「我的行程」。': 'Sign in free to sync your saved events across phone & desktop apps and schedule them in My Plans.',
    '免費登入即可無限收藏活動同「想去」好去處，手機同電腦 App 自動同步。': 'Sign in free for unlimited saves and want-to-go places, synced across phone & desktop apps.',
    '免費登入即可將活動／好去處排入「我的行程」並一鍵匯出手機日曆，電腦同手機 App 自動同步。': 'Sign in free to add events & places to My Plans, export to your phone calendar, and sync across devices.',
    '免登入可先試存 2 個心水活動或好去處；免費登入即可無限收藏、排入「我的行程」並於手機同電腦 App 同步。': 'Try saving up to 2 events or places without an account. Sign in free for unlimited saves, My Plans scheduling, and phone + desktop app sync.',
    '按瀏覽器裝成桌面獨立 App（建議用 Chrome／Edge／Mac Safari）：': 'Install as a standalone desktop app (Chrome / Edge / Mac Safari):',
    'Chrome／Edge：': 'Chrome / Edge: ', '撳瀏覽器網址列最右邊嘅「安裝」圖示，或者右上角選單揀「安裝 GO KIDS HK」': 'Click the Install icon at the right of the address bar, or choose "Install GO KIDS HK" from the menu',
    'Mac Safari：': 'Mac Safari: ', '頂部選單撳「檔案」→「加入 Dock」': 'In the top menu, click File → Add to Dock',
    '裝好之後喺桌面／工作列一撳就開，登入會員即同步手機收藏同「我的行程」。': 'Once installed, launch straight from your desktop or taskbar — sign in to sync saves & plans with your phone.',
    '限時活動': 'Limited', '長期展覽': 'Ongoing', '時段': 'Time', '早': 'Morning', '午': 'Afternoon', '晚': 'Night',
    '類別': 'Category', '全部類別': 'All categories', '室內／落雨': 'Indoor / Rainy', '不限日期': 'Any date',
    '月曆視圖': 'Calendar', '全部清單': 'All Events', '除夕／元旦好去處': 'New Year 2027',
    '裝落手機主畫面，一撳即開': 'Install GO KIDS HK on your phone', '免費免 App Store・每日更新親子活動': 'Free Web App · Daily HK family events',
    '立即安裝': 'Install', '教學安裝': 'How to install', '去安裝': 'Install', '安裝 GO KIDS HK 到手機主畫面': 'Install GO KIDS HK to home screen',
    '裝落手機主畫面，隨時睇收藏': 'Add to Home Screen to keep saves handy', '一撳即裝・免 App Store 隨時打開行程': 'One tap · open your saved plans anytime',
    '加到主畫面，下次一撳即睇收藏活動': 'One tap to view your saved events anytime', '裝落手機主畫面，下次唔使再搵': 'Add GO KIDS HK to your home screen',
    '加 GO KIDS HK 到主畫面': 'Add GO KIDS HK to Home Screen', '免費 Web App・全螢幕隨時睇週末活動': 'Free Web App · full-screen weekend guide',
    '轉去 Safari 即可裝成手機 App': 'Open in Safari to install as an app', '轉去 Chrome 即可裝成手機 App': 'Open in Chrome to install as an app',
    '用 Safari／Chrome 開先可以裝落主畫面同登入': 'Open in Safari / Chrome to install & sign in',
    '用瀏覽器開': 'Open in browser', '複製連結去 Safari 開': 'Copy link for Safari',
    '已複製網址，去 Safari／Chrome 貼上打開': 'Link copied — paste into Safari or Chrome',
    '裝落手機主畫面，一撳就開，全螢幕用，唔使再搵網址。': 'Put it on your home screen: one tap to open, full screen, no need to look up the link again.',
    'iPhone 用 Safari 三步裝好：': 'On iPhone, three steps in Safari:', '用 Chrome 裝：': 'Install with Chrome:',
    '撳底部（或右上角）「分享」掣': 'Tap the Share button (bottom or top right)', '向下碌，揀「加入主畫面」': 'Scroll down and choose "Add to Home Screen"',
    '撳「新增」，主畫面就有 GO KIDS HK': 'Tap "Add" and GO KIDS HK appears on your home screen', '撳右上角「⋮」選單': 'Tap the "⋮" menu at the top right',
    '揀「安裝應用程式」或「加到主畫面」': 'Choose "Install app" or "Add to Home screen"', '撳「安裝」，主畫面就有 GO KIDS HK': 'Tap "Install" and GO KIDS HK appears on your home screen',
    '撳右上角「⋯」': 'Tap "⋯" at the top right', '揀「在瀏覽器中開啟」或「喺 Safari 開啟」': 'Choose "Open in browser" or "Open in Safari"',
    '喺 Safari 撳「分享」掣': 'In Safari, tap the Share button', '揀「加入主畫面」，再撳「新增」': 'Choose "Add to Home Screen", then tap "Add"',
    '電腦用 Chrome 或 Edge：撳網址列右邊嘅「安裝」圖示，或者喺選單揀「安裝 GO KIDS HK」。手機開 gokids-hk.com 再撳「加到主畫面」都得。': 'On a computer with Chrome or Edge: click the install icon at the right of the address bar, or choose "Install GO KIDS HK" from the menu. On a phone, open gokids-hk.com and tap "Add to Home Screen".',
    '裝好喇，喺主畫面搵 GO KIDS HK': 'Installed. Find GO KIDS HK on your home screen', '已複製網址，去 Chrome／Safari 貼上打開': 'Link copied. Paste it into Chrome or Safari', '網址：gokids-hk.com': 'Link: gokids-hk.com',
    '知道有親子活動未上架？': 'Know a family event we are missing?',
    '家長、社企、NGO、小團體都歡迎報料，我哋核實後免費刊登': 'Parents, social enterprises, NGOs and small groups are all welcome. We check it and list it for free.',
    '免費報料': 'Suggest an event',
    '免費報料：推介親子活動': 'Suggest a family event',
    '填幾項就得。我哋會向主辦方官方資料核實，啱嘅就免費刊登。': 'Just a few fields. We check it against official organiser info and list it for free.',
    '活動名稱（必填）': 'Event name (required)',
    '例如：親子農莊收割體驗日': 'e.g. Family farm harvest day',
    '日期同時間（必填）': 'Date and time (required)',
    '例如：12 月 14 日（六）10:00–13:00': 'e.g. Sat 14 Dec, 10:00–13:00',
    '活動連結或帖文網址': 'Event link or post URL',
    'https://（Facebook／IG／Threads／官網都得）': 'https:// (Facebook, Instagram, Threads or website)',
    '或者上載海報（最大 5 MB）': 'Or upload the poster (max 5 MB)',
    '連結同海報最少要有一樣': 'Add a link or a poster (at least one)',
    '簡介／地點／收費': 'Details, venue, price',
    '例如：上水農莊，$120／家庭，適合 3–10 歲，要預約': 'e.g. Sheung Shui farm, $120 per family, ages 3–10, booking needed',
    '機構名（可選）': 'Organisation (optional)',
    '聯絡電郵（可選）': 'Contact email (optional)',
    '有問題先會聯絡你': 'Only used if we have a question',
    '送出報料': 'Send',
    '送出中…': 'Sending…',
    '請填活動名稱': 'Please enter the event name',
    '請填日期同時間': 'Please enter the date and time',
    '活動連結格式唔啱，請貼返完整網址': 'That link does not look right. Please paste the full URL',
    '請貼活動連結，或者上載海報': 'Please add a link or upload the poster',
    '海報太大，請揀 5 MB 以下嘅圖片': 'The poster is too large. Please pick an image under 5 MB',
    '海報要係圖片檔': 'The poster must be an image',
    '多謝報料！我哋核實後會盡快刊登': 'Thanks! We will check it and list it soon',
    '你啱啱報咗好多項，請遲啲再試': 'You have sent several already. Please try again later',
    '送唔到，請檢查網絡再試一次': 'Could not send. Check your connection and try again',
    '我不感興趣': 'Not interested', '取消不感興趣': 'Undo not interested', '不感興趣': 'Not interested',
    '已還原，會再喺活動同橫幅出現': 'Restored. It will show in lists and banners again',
    '已移去「我不感興趣」，喺篩選或搜尋可以搵返': 'Moved to Not interested. Find it again with that filter or search',
    '請先登入帳號，即可將唔啱嘅活動移去「我不感興趣」。': 'Sign in to move events you do not want into Not interested.',
    '我不感興趣（會員功能，登入後可用）': 'Not interested (members only, sign in to use)',
    '有自己嘅活動？': 'Have your own plans?',
    '生日會、playdate、興趣班都可以加入「我的行程」，同收藏活動一齊喺日曆睇（會員功能）': 'Add birthday parties, playdates or classes to My schedule and see them with your saved events (members only)',
    '新增我的活動': 'Add my event',
    '我的行程': 'My schedule',
    '自己嘅活動、排咗時間嘅收藏活動都喺日曆度；登入後手機同電腦同步': 'Your own events and the saved events you gave a time, on one calendar. Sign in to sync across devices',
    '開始時間': 'Start time',
    '完結時間': 'End time',
    '同時加入我的行程日曆': 'Also add to my schedule',
    '排入我的行程': 'Add to my schedule',
    '唔填時間就放喺日曆頂嘅「全日」': 'Leave the time empty to put it in the all-day row',
    '備忘': 'Note',
    '例如：泊一期停車場、帶水壺': 'e.g. park in car park 1, bring water',
    '移出行程': 'Remove from schedule',
    '儲存': 'Save',
    '請揀日期': 'Please pick a date',
    '請先填開始時間': 'Please add a start time first',
    '完結時間要遲過開始時間': 'The end time must be after the start time',
    '已移出我的行程': 'Removed from my schedule',
    '已加入我的行程': 'Added to my schedule',
    '已儲存我的活動': 'Event saved',
    '全日': 'All day',
    '上一段日子': 'Previous days',
    '下一段日子': 'Next days',
    '我的行程日曆係會員功能': 'My schedule is for members',
    '登入後可以加入自己嘅活動、幫收藏活動排時間，手機同電腦都會同步。': 'Sign in to add your own events and give saved events a time. It syncs across your phone and computer.',
    '登入／免費註冊': 'Sign in / Sign up free',
    '排時間': 'Set a time',
    '改時間': 'Change time',
    '暫時未有收藏活動': 'No saved events yet',
    '喺「月曆」或「活動」撳心心收藏，就會喺呢度出現；再撳「排時間」就會放入上面嘅日曆。': 'Tap the heart on any event to save it here, then tap Set a time to put it on the calendar above.',
    '備忘（例如：泊一期車場、帶水壺）': 'Note (e.g. park in car park 1, bring water)',
    '「我不感興趣」係會員功能。登入後，唔啱嘅活動會由橫幅同清單收起。': 'Not interested is for members. Sign in and events you skip are tucked away from the rails and lists.',
    '「我的行程」日曆係會員功能。登入後可以加入自己嘅活動、幫收藏活動排時間。': 'My schedule is for members. Sign in to add your own events and give saved events a time.',
    '只想記低呢個活動？': 'Just want to save this event to your phone?',
    '直接加落手機日曆（唔使登入）': 'Add straight to phone calendar (no sign-in)',
    '揀日子即自動入時間': 'Pick a day to auto-fill time',
    '揀日子排入日曆': 'Pick a day to schedule',
    '揀場次：': 'Sessions:',
    '裝落手機主畫面，週末一撳即搵活動': 'Add to Home Screen for instant weekend plans',
    '免費免 App Store・每日更新全港親子好去處': 'Free Web App · Daily HK family events',
    '立即加到主畫面': 'Add to Home Screen now',
    '遲啲先（7 日內唔再提示）': 'Not now (hide for 7 days)',
    '固定好去處（公園・農莊・博物館）': 'Fixed Places (Parks · Farms · Museums)',
    '公園・好去處': 'Parks & Places',
    '好去處': 'Places',
    '全港公園及固定好去處': 'HK Parks & Fixed Family Places',
    '按區點擊放大睇實景相、家長實評、設施大細、人潮、坐車同泊車；按「全港地圖」或手機上一頁即可縮返全港': 'Tap any district to zoom in for real photos, parent tips, scale, crowds, transit & parking; tap Back or Full HK Map to zoom out',
    '全部人潮／規模': 'All crowds & sizes',
    '人氣必去（5★ 大場）': 'Top 5★ Flagship Picks',
    '2024–26 新場／新翻新': 'New / Renovated 2024–26',
    '大型公園／超闊放電': 'Large Parks & Spaces',
    '少人鬆動（避人潮）': 'Less Crowded Spots',
    '玩樂': 'Play',
    '條件': 'Traits',
    '已去印章': 'Visited',
    '未去過': 'Not visited yet',
    '蓋「已去」印章': 'Stamp Visited',
    '已去': 'Visited',
    '我嘅評分': 'My rating',
    '+ 去過': '+ Been here',
    '人氣': 'Popular',
    '新公園': 'New Parks',
    '大型場': 'Large Venues',
    '官方網頁': 'Official Website',
    '人氣必去': 'Top 5★ Picks',
    '大公園': 'Large Park',
    '大草地': 'Big Lawn',
    '風箏場': 'Kite Flying',
    '單車徑': 'Cycling Track',
    '玩水玩沙': 'Water & Sand',
    '長滑梯／彈床': 'Slides & Trampolines',
    '全港固定親子好去處地圖': 'HK Fixed Family Places Map',
    '公園、農莊、博物館、室內遊戲室同沙灘獨立分類（唔同限定活動撈埋），附坐車同泊車資訊': 'Parks, farms, museums, indoor playrooms & beaches (kept separate from events), with transit & parking info',
    '全部好去處': 'All places',
    '公園／遊樂場': 'Parks & Playgrounds',
    '商場公園': 'Mall Parks',
    '親子農莊': 'Family Farms',
    '博物館／展覽館': 'Museums',
    '室內／圖書館': 'Indoor & Libraries',
    '郊遊／海灘／離島': 'Nature & Beaches',
    '易泊車': 'Easy parking',
    '港鐵直達': 'MTR access',
    '大型場地': 'Large venue',
    '少人鬆動': 'Less crowded',
    '2024–26 新場': 'New 2024–26',
    '新場': 'New',
    '5★必去': '5★ Must-Go',
    '5★ 必去大場': '5★ Flagship Pick',
    '家長實評／貼士': 'Parent Reviews & Tips',
    '放風箏': 'Kite flying',
    '親子郊遊徑': 'Family trails',
    '想去': 'Want to go',
    '已想去': 'Saved',
    '去咗': 'Visited',
    '已加入「想去」，可喺「收藏／我的行程」排日子': 'Added to Want to Go — schedule it in My Schedule',
    '已移出「想去」': 'Removed from Want to Go',
    '取消想去': 'Remove from Want to Go',
    '加入想去，之後喺我的行程排期': 'Add to Want to Go, then schedule it in My Schedule',
    '已加入想去（撳一下取消）': 'Saved (tap to undo)',
    '已放大檢視': 'Zoomed in',
    '載入緊你想去嘅好去處…': 'Loading your places…',
    '好去處資料暫時載入唔到，請再試一次': 'Places could not be loaded. Please try again.',
    '已標記「去咗」，唔再喺日曆顯示': 'Marked as visited — hidden from calendar',
    '隨時開放': 'Open year-round',
    '已收藏／想去清單': 'Saved Events & Wanted Places',
    '排入行程': 'Schedule',
    '改行程時間': 'Edit time',
    '評粒星：': 'Rate:',
    '人流鬆動': 'Less crowded',
    '人流中等': 'Moderate crowd',
    '假日旺場': 'Busy on weekends',
    '場地大細：': 'Scale: ',
    '人潮分析：': 'Crowd tips: ',
    'Google 即時人潮／評價': 'Google Live Crowd & Reviews',
    '全港固定好去處': 'HK Fixed Places',
    '搭車路線': 'Transit route',
    '全港公園及固定好去處地圖': 'Map of HK parks and fixed places',
    '搵我附近好去處': 'Find places near me',
    '按類別篩選好去處': 'Filter places by type',
    '按地區篩選好去處': 'Filter places by district',
    '精選及條件篩選': 'Top picks and conditions',
    '重設好去處篩選': 'Reset place filters',
    '公園玩樂功能': 'Things to play',
    '搜尋好去處': 'Search places',
    '搜尋公園、滑梯、沙池、風箏、單車、地區…': 'Search parks, slides, sand, kites, cycling, district…',
    '搜尋及篩選全港好去處': 'Search and filter HK places',
    '公園': 'Parks',
    '農莊': 'Farms',
    '室內': 'Indoor',
    '郊遊': 'Nature',
    '郊遊／海灘': 'Nature & Beaches',
    '開放：': 'Hours: ',
    '收費：': 'Fee: ',
    '坐車：': 'Transit: ',
    '泊車：': 'Parking: ',
    '已去 ✓': 'Visited ✓',
    '標記已去': 'Mark as visited',
    '已去（撳一下取消）': 'Visited (tap to undo)',
    'Google 參考評分': 'Google rating',
    '點擊放大・左右掃睇相': 'Tap to enlarge, swipe for more photos',
    '搵唔到符合條件嘅固定好去處': 'No places match',
    '試下轉其他類別標籤或者清除搜尋字。': 'Try another type or clear the search.',
    '蓋咗「已去」印章！可以順手畀粒星評分': 'Marked as visited. You can add a star rating too.',
    '已取消「已去」印章': 'Visit removed',
    '未開定位權限，未能搵附近好去處': 'Location is off, so nearby places cannot be found',
    '暫時攞唔到定位': 'Could not get your location',
    '好去處資料暫時載入唔到': 'Places could not be loaded',
    '再試一次': 'Try again',
    '黃大仙': 'Wong Tai Sin',
    '九龍城': 'Kowloon City',
    '中環／西環': 'Central / Western',
    '西環': 'Western District',
    '香港島': 'Hong Kong Island',
    '九龍': 'Kowloon',
    '新界及離島': 'New Territories & Islands',
    '我的放電護照': 'Play Passport',
    '已打卡': 'Stamped',
    '地圖': 'Map',
    '清單': 'List',
    '返回區域': 'Back to region',
    '重設篩選': 'Reset filters',
    '好去處詳情': 'Place details',
    '儲存失敗（瀏覽器空間已滿），請清理空間再試': 'Could not save (browser storage full). Please clear space and try again.',
    '紅磡／土瓜灣': 'Hung Hom / To Kwa Wan',
    '觀塘': 'Kwun Tong',
    '九龍塘': 'Kowloon Tong',
    '啟德': 'Kai Tak',
    '中環': 'Central',
    '旺角': 'Mong Kok',
    '尖沙咀': 'Tsim Sha Tsui',
    '灣仔': 'Wan Chai',
    '紅磡': 'Hung Hom',
    '粉嶺': 'Fanling',
    '揸車導航': 'Drive / Park',
    '重設密碼': 'Reset password',
    '設定新密碼': 'Set a new password',
    '輸入註冊時用嘅電郵，我哋會寄一條重設密碼連結畀你。撳連結返嚟就可以設定新密碼。': 'Enter the email you signed up with and we will send a reset link. Open it to set a new password.',
    '返回密碼登入': 'Back to sign in',
    '寄重設密碼連結': 'Send reset link',
    '忘記密碼？': 'Forgot password?',
    '顯示密碼': 'Show password',
    '隱藏密碼': 'Hide password',
    '新密碼（最少 6 位字元）': 'New password (at least 6 characters)',
    '設定後會保持登入': 'You stay signed in afterwards',
    '儲存新密碼': 'Save new password',
    '新密碼已儲存，下次用新密碼登入': 'New password saved. Use it next time you sign in',
    '登入中…': 'Signing in…',
    '電郵未完成驗證：請到收件箱撳確認連結，再返嚟登入。': 'Your email is not confirmed yet. Open the confirmation link in your inbox, then sign in.',
    '電郵或密碼唔啱。密碼已保留，可以撳眼仔睇下有冇打錯字；唔記得就撳「忘記密碼？」。': 'Wrong email or password. Your password is kept, so tap the eye to check for typos, or tap Forgot password?.',
    '用電郵連結登入': 'Sign in with an email link',
    '繼續': 'Continue',
    '密碼（新用戶就即場設定，最少 6 位）': 'Password (new here? choose one now, at least 6 characters)',
    '新電郵會即刻開好帳號，唔使收驗證信': 'A new email gets an account right away, no confirmation email',
    '改用密碼登入': 'Use a password instead',
    '唔想用密碼？寄登入連結到電郵': 'No password? Email me a sign-in link',
    '呢個電郵之前註冊咗但未驗證：請撳下面「寄登入連結到電郵」，一撳就登入。': 'This email signed up before but was never confirmed. Tap Email me a sign-in link below to get in.',
    '已開好帳號並登入': 'Account created and signed in',
    '密碼唔啱。密碼已保留，可以撳眼仔睇下有冇打錯字；唔記得就撳「忘記密碼？」。': 'Wrong password. It is kept, so tap the eye to check for typos, or tap Forgot password?.',
    'iPhone 三步裝好：': 'Install on iPhone in three steps:',
    'iPhone Safari 三步裝好：': 'Install with iPhone Safari in three steps:',
    '加入主畫面': 'Add to Home Screen',
    '撳右上角「新增」，主畫面就有 GO KIDS HK': 'Tap Add at the top right. GO KIDS HK is now on your home screen',
    '搵唔到嘅話，用 Safari 開 gokids-hk.com 再撳「加到主畫面」。': 'Cannot find it? Open gokids-hk.com in Safari and tap Add to Home Screen.',
    '底部條工具列唔見咗？輕輕向下碌一下或者撳一下網址，工具列就會出返嚟。': 'Toolbar gone? Scroll up a little or tap the address and it comes back.',
    'iPhone Safari 四步裝好，跟住圖撳：': 'Install with iPhone Safari in four steps. Follow the pictures:',
    '撳 Safari 底部最右邊嘅「⋯」': 'Tap the ⋯ button at the bottom right of Safari',
    '舊版 iPhone 底部中間有「分享」掣，直接撳佢，跳去第 3 步。': 'On older iPhones the Share button is in the middle of the bottom bar. Tap it and go to step 3.',
    '揀「分享」': 'Choose Share',
    '向上碌，揀「加入主畫面」（見唔到就撳「查看更多」）': 'Scroll up and choose Add to Home Screen (tap View More if you cannot see it)',
    '去到 Safari 再撳一次「加到主畫面」，跟住圖解做': 'In Safari, tap Add to Home Screen again and follow the pictures',
    '加入書籤': 'Add Bookmark',
    '新增分頁': 'New Tab',
    '拷貝': 'Copy',
    '加入閱讀列表': 'Add to Reading List',
    '新增': 'Add',
    '上一個星期': 'Previous week',
    '下一個星期': 'Next week',
    '最新加入優先': 'Newest first',
    '就快舉行優先': 'Happening soonest',
    '文藝': 'Arts',
    '人文': 'Culture',
    '教會': 'Church',
    '音樂會': 'Concert',
    '劇場': 'Theatre',
    '博物館': 'Museum',
    '歷史': 'History',
    '已收埋': 'Hidden',
    '7 日': '7 days',
    '加入我的行程': 'Add to My plans',
    '備忘（會一齊加入我的行程）': 'Note (saved with the plan)',
    '揀日子': 'Pick a day',
    '收藏係會員功能': 'Saving is for members',
    '撳心心就收藏到，唔使登入': 'Tap the heart to save. No sign-in needed',
    '收藏會留喺呢部手機；想手機同電腦同步，先至免費登入。': 'Saved events stay on this phone. Sign in free only if you want them on your other devices.',
    '已收藏喺呢部手機（喺底部「收藏」睇返）': 'Saved on this phone (see Saved below)',
    '免費同步': 'Sync free',
    '免費登入，換機都睇到': 'Sign in free to see them on any device',
    '免費登入就換機都睇到，仲可以幫活動排時間入「我的行程」。': 'Sign in free to see them on any device and give each event a time in My schedule.',
    '免費登入就換機都睇到，仲可以排時間入「我的行程」。': 'Sign in free to see them on any device and schedule them in My schedule.',
    '暫時唔使': 'Not now',
    '呢篇帖講嘅活動': 'Events from this post',
    '今個週末，帶小朋友去邊？': 'Where to take the kids this weekend?',
    '我嗰區：全港': 'My area: all HK',
    '落雨都去得': 'Rain-proof',
    '0 至 2 歲': 'Age 0–2', '3 至 5 歲': 'Age 3–5', '6 歲以上': 'Age 6+',
    '呢個組合今個週末未有活動，放寬一個條件試下。': 'Nothing this weekend for this mix. Try loosening one choice.',
    '清除條件': 'Clear choices',
    '屋企人揀咗呢幾個活動': 'Picked by your family',
    '睇下邊個啱；撳心心收藏你想去嗰個。': 'See which one suits you. Tap the heart on the ones you want.',
    '夾屋企人去邊個？一條連結 send 晒你揀嘅活動。': 'Deciding together? Send your picks in one link.',
    'Share 畀屋企人': 'Share with family',
    '未有可以 Share 嘅收藏活動': 'No saved events to share yet',
    '已複製活動清單同連結，可以貼畀屋企人': 'List and link copied. Paste it to your family.',
    '下個週末，帶小朋友去邊？': 'Where to take the kids next weekend?',
    '呢個組合下個週末未有活動，放寬一個條件試下。': 'Nothing next weekend for this mix. Try loosening one choice.',
    '撳心心收藏，唔使登入': 'Tap the heart to save, no sign-in',
    '每日自動更新全港最新親子活動｜撳心心即收藏，唔使登入': 'Updated daily with the latest family events | tap the heart to save, no sign-in',
    '免費登入之後，你收藏咗嘅活動手機同電腦都睇到，仲可以幫活動排時間入「我的行程」。': 'Sign in free and your saved events show on your phone and computer, and you can give each one a time in My schedule.',
    '收藏唔使登入。免費登入係為咗手機同電腦同步，同埋幫活動排時間入「我的行程」。': 'Saving needs no sign-in. A free account syncs your phone and computer and lets you give events a time in My schedule.',
    '免費會員可以將收藏同步去所有裝置、幫活動排時間入「我的行程」、收起唔啱嘅活動同加入自家活動。瀏覽同收藏都唔使登入。': 'Free members sync saved events across devices, give events a time in My schedule, tuck away events they skip and add their own. Browsing and saving need no sign-in.',
    '免費登入之後撳心心收藏活動，手機同電腦都會同步。': 'Sign in free, then tap the heart to save events. They sync across your phone and computer.',
    '私隱政策': 'Privacy policy',
    '資料刪除': 'Data deletion',
    '刪除資料': 'Data deletion',
    '聯絡我們': 'Contact us',
    '登入即表示同意': 'By signing in you agree to the ',
    '關於 GO KIDS': 'About GO KIDS',
    '我哋嘅故事': 'Our story',
    '報料親子活動': 'Suggest an event',
    '關於我們': 'About us',
    '合作、更正資料、刪除帳號，或者純粹想講聲多謝，都歡迎搵我哋。': 'Partnerships, corrections, deleting your account, or just saying thanks: we would love to hear from you.',
    '電郵': 'Email',
    '想推介活動？用「免費報料」最快，我哋核實後免費刊登。': 'Want to suggest an event? Suggest an event is quickest. We check it and list it free.',
    '好多個週末，我都要 plan 下同小朋友去邊度玩好。明知香港本身有好多地方、好多好玩活動，但有時 bookmark 咗又唔記得咗，有時漏眼，有時睇到人哋個 thread 先知原來過咗期，好想有條理咁計劃下。': 'Many weekends I had to plan where to take the kids. Hong Kong has so many places and fun events, but sometimes I bookmarked one and forgot, sometimes I missed it, and sometimes I only found out from someone’s thread that it had already ended. I wanted a tidier way to plan.',
    '所以就做咗 GO KIDS！定時每星期幫你掃一轉過百個網站，擺返靚靚，方便你隨時查閱，按時間、地區揀，可以 bookmark、預先規劃，甚至即時部署下一站，幫大人減省搵行程嘅時間，因為時間係用嚟享受同小朋友相處嘅。': 'So I made GO KIDS! Every week it checks over a hundred websites and lays everything out neatly, so you can look things up any time, pick by date or area, bookmark, plan ahead, or decide your next stop on the spot. Less time hunting for plans, because time is for enjoying the kids.',
    '畀個大大嘅肯定你哋先，你哋都好錫你嘅小朋友，祝你哋一家都有好多黃金記憶球！': 'First, a big well done to you: you clearly love your kids. Wishing your whole family lots of golden memories!',
    'GO KIDS HK 創辦人 - Gilbert Lau': 'Gilbert Lau, founder of GO KIDS HK',
    '收埋已過嘅日子': 'Hide past days',
    '活動詳情': 'Event details',
    '改返未去': 'Not been yet',
    '已改返未去': 'Marked as not been yet',
    '已標記「已去」，收咗去最底': 'Marked as been there and moved to the bottom',
    '兒女是耶和華所賜的產業，所懷的胎是他所給的賞賜。': 'Children are a heritage from the Lord, offspring a reward from him.',
    '詩篇 127:3': 'Psalm 127:3',
    '嗰日已經排咗呢個活動': 'This event is already planned that day',
    '嗰日已經排咗呢個項目': 'Already planned on that day',
    '小朋友年齡': 'Child age',
    '全部年齡': 'All ages',
    '學前（0 至 2 歲）': 'Pre-school (0 to 2)',
    '幼稚園（3 至 5 歲）': 'Kindergarten (3 to 5)',
    '小學（6 至 12 歲）': 'Primary (6 to 12)',
    '不限年齡': 'All ages',
    '適合年齡（揀一個）': 'Suitable age (pick one)',
    '已取消年齡篩選': 'Age filter cleared',
    '未能儲存年齡設定，請稍後再試': 'Could not save the age setting. Please try again later.',
    '已按你嘅設定，只顯示啱學前小朋友嘅活動': 'Showing events for your pre-school child, as set in your account',
    '已記住：下次登入會自動只顯示啱學前嘅活動': 'Saved: next time you sign in, only events for pre-school children will show',
    '已按你嘅設定，只顯示啱幼稚園小朋友嘅活動': 'Showing events for your kindergarten child, as set in your account',
    '已記住：下次登入會自動只顯示啱幼稚園嘅活動': 'Saved: next time you sign in, only events for kindergarten children will show',
    '已按你嘅設定，只顯示啱小學小朋友嘅活動': 'Showing events for your primary school child, as set in your account',
    '已記住：下次登入會自動只顯示啱小學嘅活動': 'Saved: next time you sign in, only events for primary school children will show',
    '輕鬆計劃，把時間留給孩子。': 'Plan less, be there more.',
    '會員登入／註冊': 'Sign in / Sign up', '已登入': 'Signed in', '已登入並收藏活動': 'Signed in and saved',
    '請輸入最少 6 位密碼。': 'Please enter a password of at least 6 characters.', '註冊成功，已自動登入！': 'Signed up — you are now signed in!',
    '登入失敗：請檢查電郵、密碼，或確認電郵已完成驗證。': 'Sign-in failed: check your email and password, or confirm your email first.',
    '歡迎返嚟，已登入帳號': 'Welcome back — you are signed in', '已登出帳號': 'Signed out',
    // Toasts & misc
    '已複製活動資料同連結，可以貼畀朋友': 'Event details and link copied — paste them to a friend', '已取消收藏': 'Removed from saved',
    '已加入收藏（喺底部「收藏」睇返）': 'Saved (find it under “Saved” at the bottom)', '已收藏喺呢部機；登入後可跨裝置同步': 'Saved on this device; sign in to sync across devices',
    '已從當日行程移除': 'Removed from the day plan', '尚未有可匯出嘅行程': 'No plans to export yet', '已重設全部篩選': 'All filters reset',
    '再按一次上一頁即可離開 GO KIDS HK': 'Press back again to leave GO KIDS HK', '已複製 GO KIDS HK 分享連結': 'GO KIDS HK link copied',
    '已刪除該行程': 'Plan deleted', '已儲存自訂親子活動': 'Your event has been saved', '已切換為揸車模式（顯示泊車資訊）': 'Switched to driving (parking shown)',
    '已切換為搭車模式（公共交通路線）': 'Switched to public transport',
    '上網資料散而多，又怕睇漏眼，等 GO KIDS 幫你掃一轉，擺靚靚，方便你隨時查閱、bookmark、加入日曆，預先規劃或即時部署下一站，大人細路都鍾意': 'Family event info is scattered all over the web. GO KIDS gathers it in one tidy place so you can browse, bookmark, add to your calendar and plan ahead — or decide on the spot. Fun for grown-ups and kids alike',
    // Accessibility labels & form
    '主要視圖': 'Main views', '分享 GO KIDS HK 連結': 'Share GO KIDS HK', '分享網站連結': 'Share site link', '活動類別、地區、搜尋與篩選': 'Event type, district, search and filters',
    '活動類別（主要分類）': 'Event type', '按地區篩選活動': 'Filter by district', '搜尋活動': 'Search events', '活動分類篩選': 'Category filters',
    '日曆視圖': 'Calendar view', '上一張精選橫幅': 'Previous banner', '下一張精選橫幅': 'Next banner', '即將完結活動橫幅': 'Ending soon banner',
    '上一張長駐展覽': 'Previous exhibition', '下一張長駐展覽': 'Next exhibition', '上一時段': 'Previous period', '下一時段': 'Next period', '日曆顯示模式': 'Calendar mode',
    '活動日曆': 'Event calendar', '週末精選視圖': 'Weekend view', '全部活動清單': 'All events list', '家庭行程表': 'Family plan', '手機底部導覽': 'Bottom navigation',
    '關閉詳情': 'Close details', '關閉當日活動': 'Close day view', '活動類別': 'Event type', '當日活動分類篩選': 'Day category filters', '關閉視窗': 'Close',
    '縮放相片': 'Zoom photo', '縮小相片': 'Zoom out', '縮小': 'Zoom out', '放大': 'Zoom in', '重設縮放至 100%': 'Reset zoom to 100%', '重設大小': 'Reset size',
    '放大相片': 'Zoom in', '關閉相片': 'Close photo', '上一張相片': 'Previous photo', '下一張相片': 'Next photo', '跳到主要內容': 'Skip to content',
    '拖曳移動・雙指／滾輪縮放': 'Drag to move · pinch or scroll to zoom', '新增自訂親子活動': 'Add your own event', '活動名稱': 'Event name', '日期': 'Date',
    '時間': 'Time', '地點': 'Location', '停車場備註': 'Parking note', '官方或報名連結': 'Official or booking link', '活動內容與備忘': 'Details & notes',
    '同時加入當日家庭行程': 'Also add to the family plan for that day', '取消': 'Cancel', '儲存活動': 'Save event', '例如：西九海濱親子草地野餐': 'e.g. Picnic at West Kowloon harbourfront',
    '場地或商場名稱': 'Venue or mall name', '例如：商場停車場 $24/小時': 'e.g. Mall car park $24/hr', '免費入場，適合小朋友': 'Free entry, good for kids',
    '備註事項、要帶物件或預約細節': 'Notes, things to bring or booking details', '自訂活動': 'My event', '自訂地點': 'My location', '自訂': 'Custom',
    '活動連結': 'Event link', '家長手動新增': 'Added by parent', '自訂新增': 'Added manually', '香港親子活動資料庫': 'Hong Kong family events',
    'GO KIDS HK｜育兒活動集匯': 'GO KIDS HK | Family events, all in one place',
    'GO KIDS HK｜香港親子活動月曆・週末親子好去處・免費小朋友活動地圖': 'GO KIDS HK | Hong Kong Kids & Family Events Calendar, Weekend Picks & Map',
    '香港親子活動完整目錄': 'Full HK kids events directory',
    '今個週末好去處': 'This weekend',
    '免費親子活動': 'Free events',
    '戶外大自然': 'Outdoor & nature',
    '親子工作坊': 'Workshops',
    '週末市集': 'Weekend markets',
    '見面會及商場展': 'Meetups & mall shows',
    '文藝及博物館': 'Arts & museums',
    '港島好去處': 'HK Island',
    '九龍好去處': 'Kowloon',
    '新界西及大嶼山': 'NT West & Lantau',
    '新界東好去處': 'NT East',
    '全部活動完整目錄': 'All events directory',
    'GO KIDS HK：香港親子週末活動日曆': 'GO KIDS HK: Hong Kong family events calendar'
  };

  // Phrases with numbers or names inside. {} = a value; {0}, {1}… = where it goes in English.
  const PATTERNS = [
    ['共 {#} 個地點', '{0} places'],
    ['共 {#} 個｜已去 {#}', '{0} places | {1} visited'],
    ['你附近｜{#} 個好去處', 'Near you | {0} places'],
    ['{}｜{#} 個好去處', '{0} | {1} places'],
    ['{#}相', '{0} photos'],
    ['我評 {#}★', 'My rating {0}★'],
    ['評 {#} 粒星', 'Rate {0} stars'],
    ['已去 {#}★', 'Visited {0}★'],
    ['已評分 {#}★ 並蓋上「已去」印章', 'Rated {0}★ and marked as visited'],
    ['已定位，附近有 {#} 個公園／好去處', 'Found {0} places near you'],
    ['{} 實景圖 {#}', '{0} photo {1}'],
    ['已搬去 {}', 'Moved to {0}'],
    ['已收藏 {} 個活動喺呢部手機', '{0} events saved on this phone'],
    ['已收藏 {} 項活動／好去處喺呢部手機', '{0} items saved on this phone'],
    ['同步 {} 個收藏活動', 'Sync {0} saved events'],
    ['同步並繼續收藏（已暫存 {#} 項）', 'Sync & keep saving ({0} saved)'],
    ['已免費暫存 {#} 項。登入後會自動加入第 3 項，並同步去手機及電腦 App。', '{0} items saved on this device. Sign in to add your 3rd item and sync across phone & desktop apps.'],
    ['Google 快速登入未完成（{}），請改按上方「使用 Google 繼續」或用下方電郵登入。', 'Google sign-in did not complete ({0}). Please tap "Continue with Google" above or use email below.'],
    ['已暫存喺 {}；轉去 Safari 先留得住收藏同裝 App', 'Saved in {0}; open in Safari to keep saves & install'],
    ['已暫存喺 {}；轉去 Chrome 先留得住收藏同裝 App', 'Saved in {0}; open in Chrome to keep saves & install'],
    ['帖內 {} 個活動', '{0} events in this post'],
    ['共 {} 個活動', '{0} events'],
    ['搜尋「{}」結果（{#} 項）', 'Search “{0}” ({1} results)'],
    ['搜尋「{}」・{}（{}）', 'Search “{0}” · {1} ({2})'],
    ['全部日子 {#} 場', 'All dates ({0})'],
    ['搵唔到「{}」相關活動，試下換個關鍵字或清除篩選。', 'No events found for “{0}”. Try another keyword or clear filters.'],
    ['排入 {}', 'Plan {0}'],
    ['已去／已結束 {} 項', 'Been there / ended: {0}'],
    ['排入我的行程 {}', 'Plan for {0}'],
    ['登入唔到：{}', 'Could not sign in: {0}'],
    ['{} 項行程', '{0} planned'],
    ['已排入 {} 我的行程', 'Added to My schedule: {0}'],
    ['已排入 {} 我的行程，並自動收藏', 'Added to My schedule: {0}, and saved'],
    ['已排入 {}', 'Added to schedule: {0}'],
    ['新增 {} 我的活動', 'Add my event at {0}'],
    ['重設密碼連結已寄到 {}。打開電郵撳連結，返嚟就可以設定新密碼（睇埋垃圾郵件）。', 'Reset link sent to {0}. Open it to set a new password (check spam too).'],
    ['你已經用重設連結登入 {}。請設定新密碼，下次就用新密碼登入。', 'You opened the reset link for {0}. Set a new password to use next time.'],
    ['{} 內置瀏覽器加唔到主畫面。撳下面個掣用 Chrome 打開，再撳一次「加到主畫面」就得。', "{0}'s built-in browser can't add to the home screen. Tap below to open in Chrome, then tap \"Add to Home Screen\" again."],
    ['{} 內置瀏覽器加唔到主畫面，要先轉去 Safari：', "{0}'s built-in browser can't add to the home screen. Switch to Safari first:"],
    ['用 {} 開裝唔到，一撳轉去 Safari', "Can't install in {0} — switch to Safari"],
    ['用 {} 開裝唔到，一撳轉去 Chrome', "Can't install in {0} — switch to Chrome"],
    ['{} 內置瀏覽器裝唔到 App 亦登入唔到', "{0}'s in-app browser can't install or sign in"],
    ['已暫存喺 {}；轉去 Safari 開先留得住收藏同裝 App', 'Saved in {0}; open in Safari to keep saves & install'],
    ['已暫存喺 {}；轉去 Chrome 開先留得住收藏同裝 App', 'Saved in {0}; open in Chrome to keep saves & install'],
    ['{} 內置瀏覽器唔支援裝 App 或 Google 登入。撳下面一鍵轉去 Chrome：', "{0}'s built-in browser can't install apps or sign in with Google. Tap below to open in Chrome:"],
    ['{} 內置瀏覽器唔支援裝 App 或 Google 登入：請撳右上角「⋯」→ 揀「在瀏覽器中開啟」／「喺 Safari 開啟」。', "{0}'s built-in browser can't install apps or sign in with Google. Tap \"⋯\" top-right → Open in Safari."],
    ['{#} 月 {#} 日 {}', '{2}, {1}/{0}'], ['{} 月 {} 日至 {} 月 {} 日', '{1}/{0} – {3}/{2}'], ['{} 月 {} 日', '{1}/{0}'], ['{} 年 {} 月', '{1}/{0}'],
    ['{}（第 {} 張）', '{0} (photo {1})'], ['第 {} 張相片', 'Photo {0}'], ['放大睇 {} 嘅相片', 'View photos of {0}'], ['更多官方相片（{} 張）', 'More official photos ({0})'],
    ['約 {} km', 'about {0} km'], ['{}（已有 {} 人收藏）', '{0} ({1} saved)'], ['備忘：{}', 'Note: {0}'], ['加入日曆 {}', 'Add to calendar {0}'],
    ['分享 {}', 'Share {0}'], ['將 {}（{}）加入日曆', 'Add {0} ({1}) to calendar'], ['全部地區 ({})', 'All districts ({0})'], ['{} ({#})', '{0} ({1})'],
    ['尚餘 {} 日', '{0} days left'], ['{} 項限定活動', '{0} limited events'], ['{} 項特別場次', '{0} special sessions'], ['{} 項長駐展覽', '{0} ongoing exhibitions'],
    ['{} 項長駐展覽最後一日', '{0} ongoing exhibitions end today'], ['{} 項已排行程', '{0} planned'], ['已加入 {} 家庭行程', 'Added to the family plan for {0}'],
    ['時間：{}', 'Time: {0}'], ['泊車：{}', 'Parking: {0}'], ['費用／年齡：{}', 'Price / age: {0}'], ['家庭備忘：{}', 'Family note: {0}'], ['連結：{}', 'Link: {0}'],
    ['會員帳號：{}', 'Account: {0}'], ['已登入 {}｜收藏與自家活動會自動保存', 'Signed in as {0} | saves and own events are kept'], ['近{}', 'Near {0}'],
    ['顯示 {} / {} 項活動（已歸檔 {} 項）', 'Showing {0} / {1} events ({2} archived)'], ['顯示 {} / {} 項活動', 'Showing {0} / {1} events'],
    ['地區「{}」', 'District “{0}”'], ['分類「{}」', 'Category “{0}”'], ['搜尋「{}」', 'Search “{0}”'], ['目前正套用篩選：{}（顯示 {} / {} 項活動）', 'Filters on: {0} (showing {1} / {2} events)'],
    ['{}，㩒一下重設', '{0} — tap to reset'], ['育兒活動集匯｜最後更新：{}', 'Family events | last updated {0}'], ['{#} 日後截止（{}）', 'Ends in {0} days ({1})'],
    ['長駐｜{} 開始', 'Ongoing | from {0}'], ['長駐｜至 {}', 'Ongoing | until {0}'], ['查看 {} 詳情', 'View {0} details'], 
    ['今日截止 {} 項', '{0} end today'], ['今日有 {} 項', '{0} on today'], ['即將舉行 {} 項', '{0} starting'], ['本週完結 {} 項', '{0} ending this week'], ['限定｜今日・至 {}', 'Limited | today, until {0}'], ['長駐｜{} 截止', 'Ongoing | ends {0}'], ['7 日內完結 {} 項', '{0} end within 7 days'], ['{} 個長駐展覽，慢慢去都得；未睇過嘅排先', '{0} ongoing exhibitions — no rush; ones you have not seen come first'], ['{} 個長駐展覽，最快完結排先', '{0} ongoing exhibitions — soonest-ending first'],
    ['{} 月 {} 日至 {} 月 {} 日', '{1}/{0} – {3}/{2}'], ['限定，{}', 'Limited, {0}'], ['長駐展覽特別場次，{}', 'Special session, {0}'], ['長駐最後一日 {} 項', '{0} ongoing end today'],
    ['提早留意 {} 項', '{0} heads-up'], ['已排 {}', 'Planned {0}'], ['其餘 +{#} 場', '+{0} more'], ['長駐 {} 項', '{0} ongoing'], ['+{} 場', '+{0}'], ['長駐 {}', 'Ongoing {0}'],
    ['限定活動 {}', 'Limited {0}'], ['特別場次 {}', 'Special {0}'], ['長駐開放 {}', 'Ongoing open {0}'], ['已排行程 {}', 'Planned {0}'], ['{#} 項', '{0} items'],
    ['當日開放長駐／商場裝置（{} 項）', 'Ongoing exhibitions & mall displays open today ({0})'], ['{}（六）至 {}（日）', '{0} (Sat) – {1} (Sun)'],
    ['{}（日・本週末餘下場次）', '{0} (Sun · rest of this weekend)'], ['共 {} 場限定活動', '{0} limited events'], ['{} 場限定', '{0} limited'], ['{} 至 {}', '{0} – {1}'],
    ['已結束活動歸檔（{} 項・已自動隱藏）', 'Ended events archive ({0}, hidden)'], ['{} 結束', 'Ended {0}'], ['{} 項活動', '{0} events'], ['{} 項收藏', '{0} saved'], ['已結束 {} 項', 'Ended ({0})'],
    ['限定 {}｜特別場次 {}｜長駐 {}｜已排 {}', 'Limited {0} | Special {1} | Ongoing {2} | Planned {3}'], ['限定 {}｜特別場次 {}｜長駐 {}', 'Limited {0} | Special {1} | Ongoing {2}'],
    ['限定／特別場次 {}', 'Limited / special {0}'], ['長駐展覽 {}', 'Ongoing {0}'], ['長駐至 {}', 'Ongoing until {0}'], ['{}｜只此一日', '{0} | one day only'],
    ['{}一帶｜{} 個活動', 'Around {0} | {1} events'], ['限定 {}｜場次 {}｜長駐 {}', 'Limited {0} | Sessions {1} | Ongoing {2}'], ['長駐展覽・{} 項', 'Ongoing exhibitions · {0}'],
    ['你附近｜{} 個活動', 'Near you | {0} events'], ['{}｜{} 個活動', '{0} | {1} events'], ['至{d}', 'until {0}'], ['共 {} 日', '{0} days'],
    ['已準備行事曆（共 {} 項），開啟即可加入手機行事曆', 'Calendar file ready ({0} items) — open it to add to your phone'],
    ['登入連結已寄到 {}，請打開收件箱點擊連結即可自動登入（支援 Gmail、iCloud、Outlook）。', 'Sign-in link sent to {0} — open your inbox and tap the link.'],
    ['驗證電郵已寄出至 {}，請到收件箱點擊確認連結即可完成註冊並啟用收藏及新增活動功能。', 'Verification email sent to {0} — tap the link in it to finish signing up.'],
    ['寄出登入連結失敗：{}', 'Could not send the sign-in link: {0}'], ['註冊失敗：{}', 'Sign-up failed: {0}'], ['未能連接 {}：{}', 'Could not connect {0}: {1}'],
    ['出發點已切換為「{}」', 'Start point set to “{0}”'], ['{}（{#} 項活動）', '{0} ({1} events)'],
    ['有車場（{}/小時）', 'Car park ({0}/hr)'], ['有車場（每小時{}）', 'Car park ({0}/hr)'], ['有車場（{}）', 'Car park ({0})'],
    // Generic shapes last, so the specific ones above win.
    ['{}｜{}', '{0} | {1}'], ['{}：{}', '{0}: {1}'], ['{} {#} 場', '{0} {1} sessions'], ['{}（{}）', '{0} ({1})']
  ];

  const compiled = PATTERNS.map(([zh, en]) => {
    // {} = any text, {#} = a number, {d} = a short date like 1/31
    const TOKENS = { '{}': '(.+?)', '{#}': '([\\d,.]+)', '{d}': '([\\d/]+)' };
    const source = zh
      .split(/(\{\}|\{#\}|\{d\})/)
      .map((p) => TOKENS[p] || p.replace(/[.*+?^$()|[\]\\]/g, '\\$&'))
      .join('');
    return { re: new RegExp(`^${source}$`), en, comma: zh.includes('，') };
  });

  function translate(text, depth) {
    if (!text || !/[㐀-鿿]/.test(text)) return null;
    const trimmed = text.trim();
    if (Object.prototype.hasOwnProperty.call(DICT, trimmed)) {
      return text.replace(trimmed, () => DICT[trimmed]);
    }
    if ((depth || 0) > 4) return null;
    // Whole phrases that themselves contain ， go first.
    for (const { re, en, comma } of compiled) {
      if (!comma) continue;
      const m = trimmed.match(re);
      if (m) return text.replace(trimmed, () => en.replace(/\{(\d)\}/g, (_, i) => translate(m[Number(i) + 1] || '', (depth || 0) + 1) ?? (m[Number(i) + 1] || '')));
    }
    // A list joined with ， (e.g. screen-reader labels): translate each piece.
    if (trimmed.includes('，')) {
      const parts = trimmed.split('，').map((p) => translate(p, (depth || 0) + 1) ?? p);
      return text.replace(trimmed, () => parts.join(', '));
    }
    for (const { re, en } of compiled) {
      const m = trimmed.match(re);
      if (!m) continue;
      const out = en.replace(/\{(\d)\}/g, (_, i) => {
        const v = m[Number(i) + 1] || '';
        return translate(v, (depth || 0) + 1) ?? v;
      });
      return text.replace(trimmed, () => out);
    }
    return null;
  }

  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT']);

  function translateNode(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      const t = translate(root.data);
      if (t != null && t !== root.data) root.data = t;
      return;
    }
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    for (const a of ATTRS) {
      const v = root.getAttribute(a);
      if (v) {
        const t = translate(v);
        if (t != null && t !== v) root.setAttribute(a, t);
      }
    }
    if (root.nodeName === 'INPUT' && (root.type === 'button' || root.type === 'submit')) {
      const t = translate(root.value);
      if (t != null) root.value = t;
    }
    if (root.nodeName === 'OPTION') {
      const t = translate(root.textContent);
      if (t != null && t !== root.textContent) root.textContent = t;
      return;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeType === 1 && SKIP.has(n.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    let n = walker.nextNode();
    const nodes = [];
    while (n) {
      nodes.push(n);
      n = walker.nextNode();
    }
    for (const node of nodes) {
      if (node.nodeType === 3) {
        // Text typed into a textarea is the user's own, never translate it.
        if (node.parentNode && node.parentNode.nodeName === 'TEXTAREA') continue;
        const t = translate(node.data);
        if (t != null && t !== node.data) node.data = t;
      } else {
        for (const a of ATTRS) {
          const v = node.getAttribute(a);
          if (v) {
            const t = translate(v);
            if (t != null && t !== v) node.setAttribute(a, t);
          }
        }
        if (node.nodeName === 'OPTION') {
          const t = translate(node.textContent);
          if (t != null && t !== node.textContent) node.textContent = t;
        }
      }
    }
  }

  function setLang(next) {
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch (_) {}
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    location.replace(url.toString());
  }

  function start() {
    const btn = document.getElementById('langToggleBtn');
    if (btn) {
      btn.textContent = lang === 'en' ? '中' : 'EN';
      btn.setAttribute('aria-label', lang === 'en' ? '轉做中文' : 'Switch to English');
      btn.setAttribute('lang', lang === 'en' ? 'zh-HK' : 'en');
      btn.addEventListener('click', () => setLang(lang === 'en' ? 'zh' : 'en'));
    }
    if (lang !== 'en') return;
    document.documentElement.lang = 'en';
    const tt = translate(document.title);
    if (tt) document.title = tt;
    translateNode(document.body);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') translateNode(r.target);
        else if (r.type === 'attributes') {
          // Only the changed attribute, not the whole subtree.
          const v = r.target.getAttribute(r.attributeName);
          const t = v ? translate(v) : null;
          if (t != null && t !== v) r.target.setAttribute(r.attributeName, t);
        }
        else r.addedNodes.forEach((node) => translateNode(node));
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  window.GK_I18N = { lang, translate, t: (s) => (lang === 'en' ? translate(s) ?? s : s) };
  if (lang === 'en') document.documentElement.lang = 'en';
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
