import argparse
import base64
import hashlib
import math
import shutil
import subprocess
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import imageio_ffmpeg
import numpy as np
from PIL import Image

import living_poster_engine as lpe

ROOT = Path(r"C:\Users\info\HKmisting Dropbox\lau gilbert\已傳送的檔案\kid event hk")
OUT_BASE = ROOT / "marketing" / "ig-ready" / "v2-packs"
CACHE_DIR = OUT_BASE / "_remote_cache"
OUT_BASE.mkdir(parents=True, exist_ok=True)
CACHE_DIR.mkdir(parents=True, exist_ok=True)
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

W, H = 1080, 1350
FPS = 30


def to_data_uri(path: Path) -> str:
    ext = path.suffix.lower().lstrip(".")
    mime = "image/jpeg" if ext in ("jpg", "jpeg") else "image/png"
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


LOGO_URI = to_data_uri(ROOT / "logo-transparent.png")
BIG_POSTER_BG_PATH = ROOT / "marketing" / "ig-ready" / "xmas-guide-family-bg-4x5.png"
BIG_POSTER_BG_URI = to_data_uri(BIG_POSTER_BG_PATH)
MASCOT_FILES = {
    "ticket": ROOT / "mascot-limited.png",
    "weekend": ROOT / "mascot-weekend.png",
    "calendar": ROOT / "mascot-calendar.png",
    "mall": ROOT / "mascot-mall.png",
    "map": ROOT / "mascot-map.png",
    "favorite": ROOT / "mascot-favorite.png",
}
MASCOT_URIS = {k: to_data_uri(v) for k, v in MASCOT_FILES.items()}
MASCOT_CYCLE = ["ticket", "weekend", "calendar", "mall", "map", "favorite", "weekend", "calendar"]

SVG_PIN = (
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/>'
    '<circle cx="12" cy="10" r="2.5"/></svg>'
)
SVG_CLOCK = (
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>'
)
SVG_TICKET = (
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1a2 2 0 0 0 0 4v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a2 2 0 0 0 0-4V9z"/>'
    '<line x1="9" y1="7" x2="9" y2="17"/></svg>'
)


def resolve_photo(src: str, slug: str) -> Path:
    if src.startswith("http://") or src.startswith("https://"):
        ext = ".png" if ".png" in src.lower() else ".jpg"
        dst = CACHE_DIR / f"{slug}{ext}"
        if not dst.exists() or dst.stat().st_size < 5000:
            req = urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                dst.write_bytes(resp.read())
        return dst
    rel = src.lstrip("./")
    p = ROOT / rel
    if not p.exists():
        raise FileNotFoundError(f"Missing photo: {p}")
    return p


PACKS = [
    {
        "slug": "dec09-kaitak",
        "poster_eyebrow": "今日新上架精選 · NEW EVENTS 12/09",
        "poster_title": "新搵到 8 大焦點特展 × 啟德聖誕攻略",
        "poster_sub": "免費迪士尼 × 3.6米高達 × M+ 設計展 × 冰上迪士尼",
        "outro_headline": "新搵到 8 大焦點特展<br/>啟德聖誕攻略一次睇晒",
        "outro_sub": "免費迪士尼 · 3.6米高達 · M+ 設計展 · 泊車資訊",
        "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
        "items": [
            {
                "num": "01",
                "district": "啟德",
                "title": "SOGO × 迪士尼 聖誕魔法城堡",
                "date_pill": "即日至 2027年1月3日 · 免費入場",
                "is_free": True,
                "summary": "必影戶外 5.3 米高《魔雪奇緣》聖誕樹同指定日子飄雪！正門有米奇米妮城堡，地下更有近 2 米巨型 Duffy 遊玩屋，掃碼尋寶仲免費換小白禮品！",
                "location": "啟德雙子匯 1 期崇光啟德店（啟德站 B 出口直達）",
                "time": "10:00 – 22:00",
                "price": "免費入場打卡及尋寶",
                "photo": "./official-photos/sogo-kaitak-disney-2026.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "02",
                "district": "啟德",
                "title": "雙子匯 2 期 THE GUNDAM BASE 展",
                "date_pill": "即日至 2027年1月10日 · 免費入場",
                "is_free": True,
                "summary": "全港首展 3.6 米巨型 ν高達立像同 6 米高達模型聖誕樹！小朋友集齊 5 個商場印章免費換限量高達模型，戶外仲可以免費睇草間彌生巨型南瓜！",
                "location": "啟德雙子匯 2 期三道（啟德站 B 出口步 3 分鐘）",
                "time": "10:00 – 22:00",
                "price": "免費入場及集章換模型",
                "photo": "./official-photos/the-twins-gundam-2026.jpg",
                "pos": "50% 30%",
            },
            {
                "num": "03",
                "district": "啟德",
                "title": "啟德零售館 2 × JISOO CLICK BEAR",
                "date_pill": "即日至 2027年1月3日 · 免費打卡",
                "is_free": True,
                "summary": "韓國人氣角色 CLICK BEAR 首度襲港！場內有 3 米巨型小熊主展區、許願摩天輪、雪花光影走廊同 8 米高戶外星願聖誕樹，午後逛街賞燈一流！",
                "location": "啟德體育園啟德零售館 2（啟德站 D 出口）",
                "time": "12:00 – 20:00",
                "price": "免費入場打卡",
                "photo": "./official-photos/kaitak-click-bear-2026.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "04",
                "district": "啟德",
                "title": "啟德體藝館 冰上迪士尼 2027",
                "date_pill": "2027年1月29日至31日 · 現正發售",
                "is_free": False,
                "summary": "米奇米妮化身 DJ 帶小朋友重溫《魔雪奇緣 2》、《獅子王》、《小魚仙》同史迪仔驚喜登場！全室內體育園大館演出，記住提早搶心水場次！",
                "location": "啟德體育園啟德體藝館（啟德站 D 出口）",
                "time": "11:30 / 15:30 / 19:30",
                "price": "門票 $128 起（快達票發售）",
                "photo": "./official-photos/disney-on-ice-2027.jpg",
                "pos": "50% 30%",
            },
            {
                "num": "05",
                "district": "西九龍",
                "title": "M+ 大型親子特展《設計啊！》",
                "date_pill": "即日至 2027年1月10日 · 6歲以下免費",
                "is_free": False,
                "summary": "源自日本 NHK 人氣兒童節目《Design Ah! neo》！滿場可親手觸摸操作嘅趣味設計遊戲同沉浸式視聽互動，幼童至小學生都玩到唔願走！",
                "location": "西九文化區 M+ 地下大展廳（九龍站 E4/E5 出口）",
                "time": "10:00 – 18:00（逢週一休館）",
                "price": "小童 $100｜6 歲或以下免費",
                "photo": "./official-photos/mplus-design-ah-2026.jpg",
                "pos": "50% 42%",
            },
            {
                "num": "06",
                "district": "旺角",
                "title": "小魔女 DoReMi 25 週年紀念展",
                "date_pill": "即日至 2027年1月3日 · 週末設見面會",
                "is_free": False,
                "summary": "經典魔法少女 25 週年香港站！設多個夢幻魔法場景打卡位同角色立牌，12月12–13日及 19–20日週末更設現場角色見面會，爸媽小朋友一齊重溫童年！",
                "location": "旺角創興廣場 B1 INCUBASE Arena（旺角站 E1）",
                "time": "11:00 – 22:00（平日 12:00 開）",
                "price": "單人 $78 · 二人 $148（Klook）",
                "photo": "./official-photos/doremi-25th-exhibition-2026.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "07",
                "district": "金鐘",
                "title": "港島香格里拉 聖誕老人秘密國度",
                "date_pill": "2026年12月11日至26日指定日子",
                "is_free": False,
                "summary": "1 小時沉浸式魔法故事體驗！小朋友化身精靈玩音樂遊戲、整紙燈籠，壓軸於夢幻房間私人見聖誕老人合照仲收北極回信，儀式感滿分！",
                "location": "金鐘太古廣場港島香格里拉（金鐘站 F 出口直達）",
                "time": "09:00 – 17:30",
                "price": "$648 起（2 歲或以下免費）",
                "photo": "./official-photos/island-shangrila-santa-2026.jpg",
                "pos": "50% 30%",
            },
            {
                "num": "08",
                "district": "中環",
                "title": "四季酒店 × 文學節 兒童故事坊",
                "date_pill": "2026年12月21日至23日 · 須預訂",
                "is_free": False,
                "summary": "香港四季酒店聯乘國際文學節舉辦三場繪本故事與創意手作坊，由專業插畫家帶領設計專屬帽子同圖像故事，適合 4–12 歲小朋友培養閱讀興趣！",
                "location": "中環金融街 8 號香港四季酒店 2 樓（香港站 E1）",
                "time": "11:00 – 12:00",
                "price": "$380（包 1 大 1 細 · 提早 24h 預訂）",
                "photo": "./official-photos/four-seasons-kids-workshop-2026.jpg",
                "pos": "50% 38%",
            },
        ],
    },
    {
        "slug": "dec10-outdoor",
        "poster_eyebrow": "今日新上架精選 · NEW EVENTS 12/10",
        "poster_title": "新搵到 8 大農莊 × 戶外歷奇 × 手作坊",
        "poster_sub": "免費餵羊農莊 × 林村小農夫 × 獨木舟 × LEGO 版畫",
        "outro_headline": "8 大農莊 × 戶外歷奇<br/>週末帶小朋友親親大自然",
        "outro_sub": "免費餵羊農莊 · 獨木舟生態遊 · $30 康文署宿營",
        "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
        "items": [
            {
                "num": "01",
                "district": "天水圍",
                "title": "綠田園農莊 免費入場餵羊踩船",
                "date_pill": "即日至 2027年3月31日 · 免預約",
                "is_free": True,
                "summary": "毋須預約免費入園親親小動物同餵羊咩咩！週末全開水上單車、手搖船、撈金魚同有蓋燒烤場，輕輕鬆鬆陪小朋友戶外放電玩足半日！",
                "location": "天水圍沙江圍側天華路綠田園（輕鐵頌富/天富站）",
                "time": "10:00 – 18:00（週末 BBQ 至 21:30）",
                "price": "免費入場（遊樂設施按項收費）",
                "photo": "./official-photos/green-park-tsw-2026.jpg",
                "pos": "50% 38%",
            },
            {
                "num": "02",
                "district": "粉嶺",
                "title": "鶴藪綠田園基金 免費有機農場導賞",
                "date_pill": "2027年1月10日 · 2月14日（須報名）",
                "is_free": True,
                "summary": "由有機耕種導師帶一家大細漫步鶴藪有機教育農場，認識冬季時令農作物兼睇真實農耕示範！每場只限 20 人，記得提早上官網免費登記！",
                "location": "粉嶺鶴藪村 18 號綠田園基金（粉嶺站轉 52B 小巴）",
                "time": "14:00 – 15:00",
                "price": "免費報名（每場限 20 人）",
                "photo": "./official-photos/produce-green-tour-2027.jpg",
                "pos": "50% 36%",
            },
            {
                "num": "03",
                "district": "大埔",
                "title": "林村香草農莊 兔仔小農夫體驗",
                "date_pill": "即日至 2027年2月28日 · 二人成團",
                "is_free": False,
                "summary": "60 分鐘戶外小農夫體驗！導師帶落田收割有機菜、餵羊同兔仔、探盾臂龜、玩彈彈床再 DIY 迷迭香包，完結仲送時令有機菜一包返屋企！",
                "location": "大埔林村新村塘面村香草農莊（太和站轉 64K）",
                "time": "12:00 – 17:00",
                "price": "$68 – $168（1 歲以下免費）",
                "photo": "./official-photos/herbs-country-farmer-2026.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "04",
                "district": "石硤尾",
                "title": "JCCAC 聖誕花藝 ＆ LEGO 版畫卡",
                "date_pill": "2026年12月12日 · 12月19日",
                "is_free": False,
                "summary": "親民價玩高質聖誕藝術手作！12/12 用 LEGO 印版畫卡加整 30cm 迷你聖誕樹，12/19 編織諾貝松花圈仲可以順道逛 JCCAC 聖誕手作市集！",
                "location": "石硤尾白田街 30 號 JCCAC（石硤尾站 C 出口）",
                "time": "12/12 14:00–18:30｜12/19 13:30–15:00",
                "price": "$220 – $400（6 歲+ · 陪同家長免費）",
                "photo": "./official-photos/jccac-floral-workshop-2026.jpg",
                "pos": "50% 38%",
            },
            {
                "num": "05",
                "district": "西沙",
                "title": "GO PARK Aqua 直立板日落親子遊",
                "date_pill": "2026年12月13日（日）· 12/10 截止",
                "is_free": False,
                "summary": "專業教練帶大小朋友划直立板出海欣賞西沙絕美冬日日落！路程輕鬆適合親子新手一齊試玩水上運動，記住 12 月 10 日前報名留位！",
                "location": "大埔西沙海映路 9 號 GO PARK Aqua",
                "time": "16:00 – 19:00",
                "price": "$690／位（6 歲+ · 包教練及器材）",
                "photo": "./official-photos/gopark-sup-sunset-2026.jpg",
                "pos": "50% 42%",
            },
            {
                "num": "06",
                "district": "西沙",
                "title": "GO PARK Aqua 紅樹林獨木舟生態遊",
                "date_pill": "2026年12月17日（四）· 12/14 截止",
                "is_free": False,
                "summary": "包基礎獨木舟教學，新手親子都可以輕鬆上手！沿平靜水域划入西沙紅樹林近距離觀察海岸生態，12 月 14 日截止報名！",
                "location": "大埔西沙海映路 9 號 GO PARK Aqua",
                "time": "13:00 – 17:00",
                "price": "$580／位（6 歲+ · 包裝備）",
                "photo": "./official-photos/gopark-kayak-mangrove-2026.jpg",
                "pos": "50% 36%",
            },
            {
                "num": "07",
                "district": "西貢",
                "title": "康文署西貢中心《大自然探索行》宿營",
                "date_pill": "2027年1月16–17日 · 2月13–14日",
                "is_free": False,
                "summary": "性價比爆棚兩日一夜宿營！首日玩射箭、攀石、繩網陣，翌日朝早由導師帶行蕉坑自然教育徑認識生態！小童只係 $30，約齊家庭組團必搶！",
                "location": "西貢對面海康健路 21 號西貢戶外康樂中心",
                "time": "兩日一夜（14:30 入營 → 翌日 12:30）",
                "price": "小童 $30 · 成人 $59（先到先得）",
                "photo": "./official-photos/lcsd-skorc-nature-discovery-camp-2027.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "08",
                "district": "東涌",
                "title": "亞博館 亞洲室內運動節 2027",
                "date_pill": "2027年1月15日至17日 · 全室內",
                "is_free": False,
                "summary": "全室內大型親子運動博覽！除咗睇劍擊柔道比賽，仲有匹克球、VR 科技運動同高輪單車即場試玩，同場設嬰幼家居品牌開倉，落雨凍天放電首選！",
                "location": "亞洲國際博覽館 5/7/9/11 號展館（博覽館站）",
                "time": "10:00 – 20:00",
                "price": "門票 $20（1 米以下小童免費）",
                "photo": "./official-photos/sportival-asia-2027.jpg",
                "pos": "50% 36%",
            },
        ],
    },
    {
        "slug": "dec11-sat",
        "poster_eyebrow": "2026 週末親子精選 · SATURDAY HIGHLIGHT",
        "poster_title": "12月12日（六）必去 8 大親子亮點",
        "poster_sub": "星期六限定 · 市集 × 姆明見面會 × 親親小馬",
        "outro_headline": "12月12日（六）週末精選<br/>全港 300+ 親子活動免費睇",
        "outro_sub": "親親小馬 · 車尾箱市集 · 免費見姆明＆飄雪",
        "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
        "items": [
            {
                "num": "01",
                "district": "沙田",
                "title": "賽前嘉年華 親親雪特蘭小馬",
                "date_pill": "2026年12月12日（六）限定一日",
                "is_free": False,
                "summary": "只得星期六一日！沙田馬場變身大型親子樂園，小朋友可親親雪特蘭小馬、玩充氣彈床同 8 大馬匹工作坊，沙田站設免費接駁巴直達，玩足半日！",
                "location": "沙田馬場公眾席（沙田站 A4 出口免費接駁巴）",
                "time": "13:00 – 17:30",
                "price": "門票 $198（3 歲以下免費 · 須網上預購）",
                "photo": "./official-photos/hkjc-pre-hkir-carnival-2026.jpg",
                "pos": "50% 25%",
            },
            {
                "num": "02",
                "district": "尖沙咀",
                "title": "中港城 車尾箱聖誕市集",
                "date_pill": "2026年12月11日至13日（首週末）",
                "is_free": True,
                "summary": "今年以「START FROM ZERO」打造海濱＋室內雙區聖誕市集！超過百檔本地手作、特色小食同復古車尾箱打卡位，免費入場又唔怕凍，逛完仲可以睇維港海景！",
                "location": "中港城海豚池平台花園及 2 樓室內",
                "time": "14:00 – 21:00",
                "price": "免費入場",
                "photo": "./official-photos/social-56aaca0c5d63.jpg",
                "pos": "50% 38%",
            },
            {
                "num": "03",
                "district": "淺水灣",
                "title": "影灣園 9 米海濱聖誕市集",
                "date_pill": "2026年12月12日至13日 · 19日至20日",
                "is_free": True,
                "summary": "港島南最有歐陸氣氛嘅海濱市集！必睇高達 9 米巨型聖誕樹，同場仲有節慶美饌、生活精品同浪漫飄雪時刻，影完家庭聖誕相仲可以落淺水灣沙灘行個圈！",
                "location": "淺水灣道 109 號影灣園棕櫚庭、馥林",
                "time": "11:00 – 18:00",
                "price": "免費入場",
                "photo": "./official-photos/repulsebay-xmasmarket-1.jpg",
                "pos": "50% 30%",
            },
            {
                "num": "04",
                "district": "將軍澳",
                "title": "PopCorn 姆明見面會 ＆ 戶外飄雪",
                "date_pill": "12月12日（六）14:00–18:00 見面會",
                "is_free": True,
                "summary": "姆明粉絲必去！星期六下午 L1 中庭舉行免費姆明見面會同華夏中樂演奏，傍晚 18:00 起每半小時更有戶外浪漫飄雪，港鐵將軍澳站 C 出口直達超方便！",
                "location": "將軍澳 PopCorn 1 期 L1 中庭（將軍澳站 C 出口）",
                "time": "見面會 14:00–18:00｜飄雪 18:00–20:00",
                "price": "免費入場",
                "photo": "https://www.popcorntko.com.hk/v3/assets/blt8bcfaa71fdb930ca/blt5f494e563230b68f/6af68bc4814d5c27a551b1ab/Moomin_Xmas_KV_Website_Banner_1500x968.png",
                "pos": "50% 35%",
            },
            {
                "num": "05",
                "district": "青衣",
                "title": "愛協「毛孩感恩大派對」天台市集",
                "date_pill": "2026年12月12日（六）限定一日",
                "is_free": True,
                "summary": "愛協青衣全新百周年中心開放天台寵物共享花園！現場有人寵友善市集、狗狗障礙賽、波波池、聖誕打卡位同 DIY 工作坊，小朋友愛小動物必去！",
                "location": "青衣長輝路 38 號愛協百周年中心",
                "time": "12:00 – 18:00",
                "price": "免費登記入場（親子及寵物友善）",
                "photo": "./official-photos/spca-party-1.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "06",
                "district": "北角",
                "title": "油街實現 × 嘉頓《園來無限》野餐",
                "date_pill": "12月12日（六）色彩野餐音樂盛宴",
                "is_free": True,
                "summary": "康文署油街實現免費藝術秘密花園！有嘉頓百年袖珍展同紅白格仔打卡位，星期六限定加碼色彩野餐音樂會、手作果醬同高球推桿，免費玩足成個下午！",
                "location": "北角油街 12 號油街實現（炮台山站 A 出口）",
                "time": "10:30 – 18:00（展期至 12/27）",
                "price": "免費入場",
                "photo": "./official-photos/20261201-oi-garden.jpg",
                "pos": "50% 38%",
            },
            {
                "num": "07",
                "district": "旺角",
                "title": "全城傳承交通安全日 警犬＋警車打卡",
                "date_pill": "2026年12月12日（六）免費同樂日",
                "is_free": True,
                "summary": "車迷小朋友尖叫！旺角麥花臣免費睇威風警犬示範、近距離影交通警車同宣傳車，仲有模擬駕駛體驗、爆旋陀螺挑戰賽同攤位集印花換禮品！",
                "location": "旺角奶路臣街 38 號麥花臣球場（旺角站 E2）",
                "time": "14:30 – 17:00（嘉年華 15:00 開始）",
                "price": "免費入場",
                "photo": "./official-photos/roadsafety-2026-1.jpg",
                "pos": "50% 36%",
            },
            {
                "num": "08",
                "district": "尖沙咀",
                "title": "香港歷史博物館《神奇鑄幣作坊》",
                "date_pill": "12月12日（六）· 上午 10:00 領免費籌",
                "is_free": True,
                "summary": "全室內免費長知識親子坊！帶小朋友認識香港貨幣演變，親手壓出老香港電話亭、藥材舖圖案專屬紀念幣！每節限 32 人，記得 10:00 準時一樓領籌！",
                "location": "尖沙咀香港歷史博物館一樓大堂（尖東站 P2）",
                "time": "10:45 – 12:15（10:00 現場領籌）",
                "price": "免費參加（先到先得）",
                "photo": "./official-photos/hkmh-coinpress-workshop-2026.jpg",
                "pos": "50% 45%",
            },
        ],
    },
    {
        "slug": "dec12-sun",
        "poster_eyebrow": "2026 週末親子精選 · SUNDAY HIGHLIGHT",
        "poster_title": "12月13日（日）必去 8 大親子亮點",
        "poster_sub": "星期日限定 · 耿鬼首登場 × 氣球巡遊 × 露天市集",
        "outro_headline": "12月13日（日）零重複精選<br/>全港 300+ 親子活動免費睇",
        "outro_sub": "耿鬼香港首登場 · 企鵝氣球巡遊 · 愉景灣市集",
        "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
        "items": [
            {
                "num": "01",
                "district": "九龍塘",
                "title": "又一城 Pokémon Pikachu ＆ 耿鬼見面會",
                "date_pill": "12月13日（日）· 11:00 領免費籌",
                "is_free": True,
                "summary": "耿鬼香港首次喺此系列登場！除咗打卡 10 米精靈球展區，星期日 15:00 及 16:00 設免費見面會，記得當朝 11:00 到 G 層 THE GULU 機拎免費籌！",
                "location": "九龍塘又一城 G 層（九龍塘站 C2 出口直達）",
                "time": "見面會 15:00 / 16:00（11:00 領籌）",
                "price": "免費入場（每組最多 4 人）",
                "photo": "https://resources.festivalwalk.com.hk/happening/Z0PJPVuZwLzHuvaP.jpeg",
                "pos": "50% 35%",
            },
            {
                "num": "02",
                "district": "愉景灣",
                "title": "意式冬日慶典 ＆ 海濱露天聖誕市集",
                "date_pill": "12月12日至13日 · 週末免費渡輪",
                "is_free": True,
                "summary": "異國渡假感爆棚！意大利玻璃工藝巨型聖誕樹配光影隧道、週末露天手作市集，加碼週末中環免費單程渡輪，逛完市集仲可以去大白灣沙灘放電！",
                "location": "大嶼山愉景廣場及大白灣沙灘（東涌/中環碼頭）",
                "time": "11:00 – 18:00（燈飾至 1 月 3 日）",
                "price": "免費入場",
                "photo": "./official-photos/20261130-db-winter-wonderland.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "03",
                "district": "香港仔",
                "title": "香港仔中心 企鵝波波巨型氣球巡遊",
                "date_pill": "12月13日（日）· 12月20日 14:00–17:00",
                "is_free": True,
                "summary": "超萌企鵝波波巨型氣球星期日下午出巡香港仔廣場！場內更有 5 大海鮮盛宴趣味聖誕打卡位，免費入場影相勁得意，港島南爸媽必去！",
                "location": "香港仔南寧街香港仔廣場及香港仔中心",
                "time": "巡遊 14:00 – 17:00",
                "price": "免費入場打卡及睇巡遊",
                "photo": "./official-photos/social-c5a0cbe0a02a.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "04",
                "district": "奧運",
                "title": "奧海城 Teddy LuLu 復古列車見面會",
                "date_pill": "12月13日（日）14:30–17:00 免費排隊",
                "is_free": True,
                "summary": "人氣罐頭豬 LuLu 化身復古列車站長！星期日下午 14:30、15:30、16:30 設三節免費排隊見面會，同場復古列車聖誕小鎮任影唔嬲！",
                "location": "奧海城 2 期地下主題中庭（奧運站 D 出口）",
                "time": "14:30 / 15:30 / 16:30（每節 30 分鐘）",
                "price": "免費排隊參加（名額有限）",
                "photo": "https://www.olympiancity.com.hk/storage/800/img/Promotion/image_list/722/20261106192049_0588ca6cdd906139d2d12e06c8649f38.jpeg",
                "pos": "50% 32%",
            },
            {
                "num": "05",
                "district": "將軍澳",
                "title": "The LOHAS 康城 聖誕老人＋扭氣球",
                "date_pill": "12月13日（日）14:00–17:00",
                "is_free": True,
                "summary": "全室內暖笠笠聖誕打卡！星期日下午 14:00 起有聖誕老人見面會加免費扭氣球，L3 中庭仲有巨型聖誕倒數月曆裝置同夾禮物機，一站式玩晒！",
                "location": "將軍澳 The LOHAS 康城 L3 中庭（康城站直達）",
                "time": "見面會 14:00–17:00｜氣球 14:00–16:00",
                "price": "免費入場",
                "photo": "./official-photos/lohas-xmas-2026-1.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "06",
                "district": "大埔",
                "title": "綠匯學苑（舊大埔警署）古蹟開放日",
                "date_pill": "12月13日（日）10:00–16:30 免費開放",
                "is_free": True,
                "summary": "一級歷史建築舊大埔警署星期日免費開放！帶小朋友漫步百年古蹟同草木庭園、行永續互助市集，12/13 仲有「幸福沙龍」繪本閱讀分享，寫意又富教育意義！",
                "location": "大埔運頭角里 11 號綠匯學苑（大埔墟站 A2）",
                "time": "10:00 – 16:30",
                "price": "免費入場",
                "photo": "./official-photos/20261201-greenhub-xmas.jpg",
                "pos": "50% 35%",
            },
            {
                "num": "07",
                "district": "紅磡",
                "title": "港鐵紅磡站《載遇．站見》鐵路展",
                "date_pill": "12月13日（日）· 免費參觀須預約",
                "is_free": True,
                "summary": "小小鐵路迷天堂！紅磡站大堂近距離登車參觀退役東鐵黃頭、烏蠅頭列車同珍貴鐵路文物，免費場次每節 75 分鐘（須官網預約），仲可加配模擬駕駛！",
                "location": "港鐵紅磡站大堂 C1 出口旁",
                "time": "09:30 – 17:00（多節 · 須預約）",
                "price": "免費預約（模擬駕駛 $68 起）",
                "photo": "https://d9o6r1yg21ljj.cloudfront.net/upload/huhgallery/files/landing%20page/v2_banner_desktop_chi.jpg.jpeg?2026-05-08-113017",
                "pos": "50% 42%",
            },
            {
                "num": "08",
                "district": "東涌",
                "title": "第 13 屆兒童書展暨超級親子用品展",
                "date_pill": "12月13日（日）尾日 · 3 歲以下免費",
                "is_free": False,
                "summary": "尾日最後掃貨＋放電機會！八大展區包冬日圖書、兒童 AI 互動、大型充氣樂園同全港最大型聖誕 BB 爬行＆搬公仔大賽，現場登記會員即送 2 枚代幣！",
                "location": "亞洲國際博覽館 5 號展覽廳（博覽館站直達）",
                "time": "10:00 – 19:00（尾日）",
                "price": "小童 $50 · 成人 $120（3 歲以下免費）",
                "photo": "./official-photos/20261201-cbf-awe.jpg",
                "pos": "50% 38%",
            },
        ],
    },
]


def render_html_to_png(html: str, out_png: Path, transparent: bool = False) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tf:
        tf.write(html)
        html_path = Path(tf.name)
    try:
        cmd = [
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--hide-scrollbars",
            "--run-all-compositor-stages-before-draw",
            "--virtual-time-budget=1200",
            f"--window-size={W},{H}",
            "--force-device-scale-factor=1",
            f"--screenshot={out_png}",
        ]
        if transparent:
            cmd.append("--default-background-color=00000000")
        cmd.append(html_path.as_uri())
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally:
        html_path.unlink(missing_ok=True)


def build_card_html(item: dict, photo_path: Path, mascot_key: str, overlay_only: bool = False) -> str:
    pill_bg = "#1F8A5B" if item["is_free"] else "#E04F33"
    badge_text = "免費" if item["is_free"] else "門票"
    bg_css = "background: transparent;" if overlay_only else "background: #12161D;"

    photo_block = ""
    if not overlay_only:
        photo_uri = to_data_uri(photo_path)
        photo_block = f"""
        <div class="photo-wrap">
          <img class="hero-photo" src="{photo_uri}" style="object-position: {item['pos']};" />
        </div>
        """

    mascot_html = ""
    if not overlay_only:
        mascot_html = f'<img class="corner-mascot" src="{MASCOT_URIS[mascot_key]}" />'

    # Keep title concise & single-line readable; auto-shrink slightly if long
    full_title_len = len(item["district"]) + len(item["title"])
    title_px = 42 if full_title_len > 19 else 46

    return f"""<!doctype html>
<html lang="zh-HK">
<head>
<meta charset="utf-8" />
<style>
  :root {{
    --surface: #12161D;
    --ink: #FAF8F4;
    --ink-soft: #E5E1D8;
    --ink-muted: #B8C0CC;
    --amber: #FFB82E;
    --pill-bg: {pill_bg};
    --border: rgba(255, 255, 255, 0.14);
  }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: {W}px;
    height: {H}px;
    overflow: hidden;
    {bg_css}
    font-family: "Noto Sans HK", "Noto Sans TC", "Microsoft JhengHei", sans-serif;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    position: relative;
    width: {W}px;
    height: {H}px;
    overflow: hidden;
  }}
  .photo-wrap {{
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 760px;
    overflow: hidden;
  }}
  .hero-photo {{
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }}
  .top-scrim {{
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 180px;
    background: linear-gradient(180deg, rgba(12, 16, 22, 0.68) 0%, rgba(12, 16, 22, 0) 100%);
  }}
  .editorial-backdrop {{
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 830px;
    background: linear-gradient(
      180deg,
      rgba(18, 22, 29, 0) 0%,
      rgba(18, 22, 29, 0.45) 14%,
      rgba(18, 22, 29, 0.94) 29%,
      #12161D 38%,
      #12161D 100%
    );
  }}
  .top-bar {{
    position: absolute;
    top: 40px; left: 44px; right: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 10;
  }}
  .brand-chip {{
    display: inline-flex;
    align-items: center;
    gap: 12px;
    padding: 8px 18px 8px 12px;
    border-radius: 999px;
    background: rgba(18, 22, 29, 0.78);
    border: 1px solid rgba(255, 255, 255, 0.18);
  }}
  .brand-chip img {{ width: 44px; height: 44px; object-fit: contain; }}
  .brand-text {{
    font-size: 22px; font-weight: 800; letter-spacing: 0.04em; color: var(--ink);
  }}
  .status-pill {{
    padding: 10px 22px;
    border-radius: 999px;
    background: var(--pill-bg);
    color: #FFFFFF;
    font-size: 23px;
    font-weight: 800;
    letter-spacing: 0.04em;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  }}
  .content {{
    position: absolute;
    left: 52px; right: 52px; bottom: 40px;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }}
  .num-row {{
    font-size: 62px; font-weight: 900; line-height: 1;
    color: var(--amber);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    margin-bottom: 14px;
    text-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
  }}
  .date-pill {{
    display: inline-block;
    padding: 10px 26px;
    border-radius: 10px;
    background: var(--pill-bg);
    color: #FFFFFF;
    font-size: 26px; font-weight: 800; letter-spacing: 0.02em;
    margin-bottom: 18px;
    font-variant-numeric: tabular-nums;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  }}
  .title {{
    font-size: {title_px}px;
    font-weight: 900;
    line-height: 1.2;
    color: var(--ink);
    letter-spacing: -0.015em;
    margin-bottom: 18px;
  }}
  .title .dist {{ color: var(--amber); }}
  .title .sep {{ color: rgba(255, 255, 255, 0.45); margin: 0 10px; font-weight: 400; }}
  .summary {{
    font-size: 26px;
    font-weight: 500;
    line-height: 1.56;
    color: var(--ink-soft);
    text-align: left;
    width: 100%;
    margin-bottom: 26px;
  }}
  .meta-box {{
    width: 100%;
    border-top: 1px solid var(--border);
    padding-top: 18px;
    display: flex;
    flex-direction: column;
    gap: 11px;
    text-align: left;
  }}
  .meta-row {{
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 22px;
    font-weight: 600;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }}
  .meta-split {{
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 24px;
  }}
  .meta-item {{ display: inline-flex; align-items: center; gap: 9px; }}
  .meta-icon {{ color: var(--amber); display: inline-flex; flex-shrink: 0; }}
  .footer-strip {{
    width: 100%;
    margin-top: 20px;
    padding-top: 14px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 20px;
    color: rgba(250, 248, 244, 0.62);
    font-weight: 600;
  }}
  .footer-url {{ color: var(--amber); font-weight: 800; letter-spacing: 0.02em; }}
  .corner-mascot {{
    position: absolute;
    right: 36px;
    top: 520px;
    width: 134px;
    height: auto;
    z-index: 12;
    filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.45));
    transform: rotate(6deg);
  }}
</style>
</head>
<body>
  <div class="canvas">
    {photo_block}
    <div class="top-scrim"></div>
    <div class="editorial-backdrop"></div>
    <div class="top-bar">
      <div class="brand-chip">
        <img src="{LOGO_URI}" />
        <span class="brand-text">GO KIDS HK</span>
      </div>
      <div class="status-pill">{badge_text}</div>
    </div>
    {mascot_html}
    <div class="content">
      <div class="num-row">{item['num']}</div>
      <div class="date-pill">{item['date_pill']}</div>
      <div class="title"><span class="dist">{item['district']}</span><span class="sep">|</span>{item['title']}</div>
      <div class="summary">{item['summary']}</div>
      <div class="meta-box">
        <div class="meta-row">
          <span class="meta-icon">{SVG_PIN}</span>
          <span>{item['location']}</span>
        </div>
        <div class="meta-row meta-split">
          <span class="meta-item"><span class="meta-icon">{SVG_CLOCK}</span><span>{item['time']}</span></span>
          <span class="meta-item"><span class="meta-icon">{SVG_TICKET}</span><span>{item['price']}</span></span>
        </div>
      </div>
      <div class="footer-strip">
        <span>輕鬆計劃，把時間留給孩子。</span>
        <span class="footer-url">GoKids-hk.com</span>
      </div>
    </div>
  </div>
</body>
</html>
"""


def build_big_poster_html(pack: dict, photo_paths: list[Path]) -> str:
    cards_html = []
    for item, p in zip(pack["items"], photo_paths):
        uri = to_data_uri(p)
        badge_cls = "free" if item["is_free"] else "paid"
        badge_txt = "免費" if item["is_free"] else "門票"
        # Keep full date_pill so multi-date events & ticket/deadline info show on the big poster
        short_loc = item["location"].split("（")[0].strip()
        short_date = item["date_pill"].strip()
        cards_html.append(f"""
        <div class="ev-card">
          <div class="thumb-wrap">
            <img src="{uri}" style="object-position: {item['pos']};" />
            <span class="badge {badge_cls}">{badge_txt}</span>
          </div>
          <div class="ev-info">
            <div class="ev-top">
              <div class="ev-title">{item['title']}</div>
              <span class="dist-tag">{item['district']}</span>
            </div>
            <div class="ev-meta">
              <div class="ev-row"><span class="ico pin">{SVG_PIN}</span><span class="txt">{short_loc}</span></div>
              <div class="ev-row"><span class="ico clk">{SVG_CLOCK}</span><span class="txt">{short_date}</span></div>
            </div>
          </div>
        </div>
        """)
    cards_joined = "\n".join(cards_html)
    return f"""<!doctype html>
<html lang="zh-HK">
<head>
<meta charset="utf-8" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: {W}px;
    height: {H}px;
    overflow: hidden;
    font-family: "Noto Sans HK", "Noto Sans TC", "Microsoft JhengHei", sans-serif;
    -webkit-font-smoothing: antialiased;
    background: #0D3320;
  }}
  .poster {{
    position: relative;
    width: {W}px;
    height: {H}px;
    overflow: hidden;
  }}
  /* Exact 1080x1350 distortion-free 4:5 background — NEVER stretch! */
  .bg-img {{
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }}
  .top-readability {{
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 235px;
    background: linear-gradient(180deg, rgba(8, 28, 18, 0.56) 0%, rgba(8, 28, 18, 0.64) 68%, rgba(8, 28, 18, 0) 100%);
  }}
  .frame {{
    position: absolute;
    inset: 18px;
    border: 1.5px solid rgba(255, 224, 150, 0.34);
    border-radius: 26px;
    pointer-events: none;
    z-index: 5;
  }}
  .header {{
    position: relative;
    z-index: 10;
    padding-top: 52px;
    text-align: center;
  }}
  .eyebrow {{
    display: inline-block;
    padding: 6px 24px;
    border-radius: 999px;
    background: rgba(14, 38, 24, 0.84);
    border: 1px solid rgba(255, 214, 128, 0.55);
    color: #FFE4A8;
    font-size: 19px;
    font-weight: 700;
    letter-spacing: 0.08em;
    margin-bottom: 12px;
  }}
  .main-title {{
    font-size: 46px;
    font-weight: 900;
    color: #FFFDF7;
    letter-spacing: 0.01em;
    line-height: 1.15;
    text-shadow: 0 4px 18px rgba(0, 0, 0, 0.72), 0 1px 3px rgba(0, 0, 0, 0.85);
    margin-bottom: 8px;
  }}
  .sub-title {{
    font-size: 21px;
    font-weight: 700;
    color: #FFE099;
    text-shadow: 0 2px 10px rgba(0, 0, 0, 0.78);
    letter-spacing: 0.03em;
  }}
  .grid {{
    position: relative;
    z-index: 10;
    margin: 18px 34px 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 11px 14px;
  }}
  .ev-card {{
    background: rgba(252, 249, 240, 0.96);
    border-radius: 18px;
    padding: 9px 11px;
    height: 114px;
    display: flex;
    align-items: center;
    gap: 11px;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.32);
    border: 1px solid rgba(255, 255, 255, 0.75);
  }}
  .thumb-wrap {{
    position: relative;
    width: 96px;
    height: 96px;
    border-radius: 13px;
    overflow: hidden;
    flex-shrink: 0;
    background: #1C2520;
  }}
  .thumb-wrap img {{
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }}
  .badge {{
    position: absolute;
    left: 5px;
    bottom: 5px;
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 800;
    color: #FFFFFF;
    line-height: 1.3;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  }}
  .badge.free {{ background: #1F8A5B; }}
  .badge.paid {{ background: #D9452C; }}
  .ev-info {{
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 2px 0;
  }}
  .ev-top {{
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 6px;
  }}
  .ev-title {{
    font-size: 18px;
    font-weight: 900;
    color: #16261E;
    line-height: 1.24;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }}
  .dist-tag {{
    flex-shrink: 0;
    padding: 2px 8px;
    border-radius: 7px;
    background: #E2F1EC;
    color: #1B6B52;
    font-size: 13px;
    font-weight: 800;
    white-space: nowrap;
  }}
  .ev-meta {{
    display: flex;
    flex-direction: column;
    gap: 3px;
  }}
  .ev-row {{
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 13.5px;
    font-weight: 600;
    color: #46574F;
    line-height: 1.25;
  }}
  .ev-row .txt {{
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }}
  .ico {{
    display: inline-flex;
    flex-shrink: 0;
    color: #C85A32;
  }}
  .ico.clk {{ color: #266A52; }}
  .ico svg {{ width: 14px; height: 14px; }}
  .footer-bar {{
    position: absolute;
    left: 34px;
    right: 34px;
    bottom: 24px;
    height: 76px;
    border-radius: 20px;
    background: rgba(11, 33, 21, 0.92);
    border: 1px solid rgba(255, 224, 150, 0.34);
    padding: 0 22px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 10;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  }}
  .foot-left {{
    display: flex;
    align-items: center;
    gap: 14px;
  }}
  .foot-logo {{
    width: 48px;
    height: 48px;
    object-fit: contain;
  }}
  .foot-title {{
    font-size: 21px;
    font-weight: 900;
    color: #FAF8F2;
    letter-spacing: 0.02em;
  }}
  .foot-sub {{
    font-size: 15px;
    font-weight: 600;
    color: rgba(250, 248, 242, 0.78);
    margin-top: 2px;
  }}
  .foot-right {{
    text-align: right;
  }}
  .url-badge {{
    display: inline-block;
    padding: 6px 20px;
    border-radius: 999px;
    background: #F4DB8D;
    color: #16261E;
    font-size: 20px;
    font-weight: 900;
    letter-spacing: 0.02em;
  }}
  .foot-note {{
    font-size: 12px;
    color: rgba(250, 248, 242, 0.65);
    margin-top: 3px;
  }}
</style>
</head>
<body>
  <div class="poster">
    <img class="bg-img" src="{BIG_POSTER_BG_URI}" />
    <div class="top-readability"></div>
    <div class="frame"></div>
    <div class="header">
      <div class="eyebrow">{pack['poster_eyebrow']}</div>
      <div class="main-title">{pack['poster_title']}</div>
      <div class="sub-title">✦ {pack['poster_sub']} ✦</div>
    </div>
    <div class="grid">
      {cards_joined}
    </div>
    <div class="footer-bar">
      <div class="foot-left">
        <img class="foot-logo" src="{LOGO_URI}" />
        <div>
          <div class="foot-title">GO KIDS HK · 全站 300+ 親子活動</div>
          <div class="foot-sub">輕鬆計劃，把時間留給孩子。</div>
        </div>
      </div>
      <div class="foot-right">
        <div class="url-badge">GoKids-hk.com</div>
        <div class="foot-note">詳情以主辦方最新公佈為準</div>
      </div>
    </div>
  </div>
</body>
</html>
"""


def build_outro_html(headline: str, sub: str) -> str:
    return f"""<!doctype html>
<html lang="zh-HK">
<head>
<meta charset="utf-8" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: {W}px; height: {H}px; overflow: hidden;
    background: radial-gradient(circle at 50% 34%, #1F3B2E 0%, #12161D 76%);
    font-family: "Noto Sans HK", "Noto Sans TC", "Microsoft JhengHei", sans-serif;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; color: #FAF8F4;
  }}
  .headline {{ font-size: 54px; font-weight: 900; line-height: 1.26; margin-bottom: 24px; margin-top: 245px; }}
  .sub {{ font-size: 29px; font-weight: 600; color: #E5E1D8; margin-bottom: 44px; }}
  .url-pill {{
    display: inline-block; padding: 18px 46px; border-radius: 999px;
    background: #FFB82E; color: #12161D; font-size: 36px; font-weight: 900;
    letter-spacing: 0.03em; box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45); margin-bottom: 30px;
  }}
  .tagline {{ font-size: 26px; font-weight: 600; color: rgba(250, 248, 244, 0.72); }}
</style>
</head>
<body>
  <div class="headline">{headline}</div>
  <div class="sub">{sub}</div>
  <div class="url-pill">GoKids-hk.com</div>
  <div class="tagline">輕鬆計劃，把時間留給孩子。</div>
</body>
</html>
"""


def ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def ease_in_out_sine(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return -(math.cos(math.pi * x) - 1.0) / 2.0


def ken_burns_crop(img_bgr: np.ndarray, target_w: int, target_h: int, cx: float, cy: float, zoom: float) -> np.ndarray:
    ih, iw = img_bgr.shape[:2]
    target_aspect = target_w / target_h
    src_aspect = iw / ih
    if src_aspect > target_aspect:
        base_h = ih
        base_w = ih * target_aspect
    else:
        base_w = iw
        base_h = iw / target_aspect
    crop_w = base_w / zoom
    crop_h = base_h / zoom
    x0 = max(0.0, min(iw - crop_w, cx * iw - crop_w / 2.0))
    y0 = max(0.0, min(ih - crop_h, cy * ih - crop_h / 2.0))
    sx = target_w / crop_w
    sy = target_h / crop_h
    M = np.array([[sx, 0, -x0 * sx], [0, sy, -y0 * sy]], dtype=np.float32)
    return cv2.warpAffine(img_bgr, M, (target_w, target_h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def alpha_blend_rgba(bg_rgb: np.ndarray, fg_rgba: np.ndarray, dx: int = 0, dy: int = 0, opacity: float = 1.0) -> np.ndarray:
    if opacity <= 0.0:
        return bg_rgb
    bh, bw = bg_rgb.shape[:2]
    fh, fw = fg_rgba.shape[:2]
    x1, y1 = max(0, dx), max(0, dy)
    x2, y2 = min(bw, dx + fw), min(bh, dy + fh)
    if x1 >= x2 or y1 >= y2:
        return bg_rgb
    fx1, fy1 = x1 - dx, y1 - dy
    fx2, fy2 = fx1 + (x2 - x1), fy1 + (y2 - y1)
    fg_crop = fg_rgba[fy1:fy2, fx1:fx2].astype(np.float32)
    alpha = (fg_crop[:, :, 3:4] / 255.0) * opacity
    bg_crop = bg_rgb[y1:y2, x1:x2].astype(np.float32)
    out = bg_rgb.copy()
    out[y1:y2, x1:x2] = np.clip(fg_crop[:, :, :3] * alpha + bg_crop * (1.0 - alpha), 0, 255).astype(np.uint8)
    return out


def load_rgba_resized(path: Path, target_width: int) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    return im.resize((target_width, int(im.height * (target_width / im.width))), Image.Resampling.LANCZOS)


def draw_story_progress(frame_rgb: np.ndarray, scene_idx: int, scene_progress: float, total_scenes: int = 3) -> np.ndarray:
    out = frame_rgb.copy()
    pad_x, gap, bar_y, bar_h = 44, 12, 18, 6
    seg_w = (W - 2 * pad_x - gap * (total_scenes - 1)) // total_scenes
    for i in range(total_scenes):
        x1 = pad_x + i * (seg_w + gap)
        x2 = x1 + seg_w
        overlay = out[bar_y : bar_y + bar_h, x1:x2].astype(np.float32)
        out[bar_y : bar_y + bar_h, x1:x2] = (overlay * 0.55 + 255.0 * 0.45 * 0.65).astype(np.uint8)
        fill = 1.0 if i < scene_idx else (scene_progress if i == scene_idx else 0.0)
        if fill > 0:
            out[bar_y : bar_y + bar_h, x1 : x1 + max(2, int(seg_w * fill))] = np.array([255, 184, 46], dtype=np.uint8)
    return out


def build_pack(pack: dict, logo_pil: Image.Image, big_poster_only: bool = False) -> None:
    slug = pack["slug"]
    pack_dir = OUT_BASE / slug
    pack_dir.mkdir(parents=True, exist_ok=True)

    # 1. Resolve all 8 photos + STRICT MD5 DEDUPE CHECK
    photo_paths = []
    seen_md5 = {}
    for item in pack["items"]:
        p = resolve_photo(item["photo"], f"{slug}-{item['num']}")
        md5 = hashlib.md5(p.read_bytes()).hexdigest()
        if md5 in seen_md5:
            raise RuntimeError(f"DUPLICATE PHOTO MD5 in {slug}: {item['num']} matches {seen_md5[md5]} ({p.name})")
        seen_md5[md5] = item["num"]
        photo_paths.append(p)
    print(f"[{slug}] MD5 dedupe PASSED (8/8 unique photos)")

    if big_poster_only:
        big_poster_html = build_big_poster_html(pack, photo_paths)
        big_poster_png = pack_dir / "00-big-poster.png"
        render_html_to_png(big_poster_html, big_poster_png, False)
        Image.open(big_poster_png).convert("RGB").save(pack_dir / "00-big-poster.jpg", "JPEG", quality=93)
        print(f"[{slug}] Big poster updated!")
        return

    # 2. Render Distortion-Free 4:5 Big Poster + 8 Static V2 Cards + ALL 8 Video Overlays + 1 Outro in parallel
    video_indices = pack.get("video_indices") or list(range(len(pack["items"])))
    jobs = []
    big_poster_html = build_big_poster_html(pack, photo_paths)
    big_poster_png = pack_dir / "00-big-poster.png"
    jobs.append((big_poster_html, big_poster_png, False))

    for idx, item in enumerate(pack["items"]):
        mascot_k = MASCOT_CYCLE[idx % len(MASCOT_CYCLE)]
        html = build_card_html(item, photo_paths[idx], mascot_k, overlay_only=False)
        out_png = pack_dir / f"{item['num']}-card.png"
        jobs.append((html, out_png, False))

    for v_pos, item_idx in enumerate(video_indices):
        item = pack["items"][item_idx]
        ov_html = build_card_html(item, photo_paths[item_idx], MASCOT_CYCLE[item_idx % len(MASCOT_CYCLE)], overlay_only=True)
        jobs.append((ov_html, pack_dir / f"_ov_{v_pos}.png", True))

    outro_html = build_outro_html(pack["outro_headline"], pack["outro_sub"])
    jobs.append((outro_html, pack_dir / "_outro.png", False))

    with ThreadPoolExecutor(max_workers=6) as ex:
        list(ex.map(lambda j: render_html_to_png(j[0], j[1], j[2]), jobs))

    # Save crisp JPG for Big Poster + 3.0s seamless Living Big Poster MP4 (Spinning Ferris Wheel + Twinkling Lights + Snow, $0)
    big_poster_rgb = np.array(Image.open(big_poster_png).convert("RGB"))
    Image.fromarray(big_poster_rgb).save(pack_dir / "00-big-poster.jpg", "JPEG", quality=93)
    living_poster_frames = lpe.render_living_big_poster_frames(big_poster_rgb, duration_sec=3.0, fps=FPS)
    living_poster_mp4 = pack_dir / "00-big-poster-living.mp4"
    lpe.save_mp4(living_poster_frames, living_poster_mp4, fps=FPS, crf=19)

    # Convert static PNGs to crisp JPGs & assemble 4x2 QA contact sheet
    sheet = Image.new("RGB", (4 * 540, 2 * 675), (18, 22, 29))
    for idx, item in enumerate(pack["items"]):
        png_p = pack_dir / f"{item['num']}-card.png"
        jpg_p = pack_dir / f"{item['num']}-card.jpg"
        im = Image.open(png_p).convert("RGB")
        im.save(jpg_p, "JPEG", quality=93)
        thumb = im.resize((540, 675), Image.Resampling.LANCZOS)
        sheet.paste(thumb, ((idx % 4) * 540, (idx // 4) * 675))
    sheet.save(pack_dir / "qa-contact-sheet.jpg", "JPEG", quality=88)

    # 4. Composite Full 8-Event Living MP4 Video:
    #    Living Big Poster Intro (Spinning Ferris Wheel, 2.4s) -> ALL 8 events (01->08, theme-aware $0 effects, zero photo warp) -> Outro
    total_scenes = len(video_indices)
    mascot_cache = {k: load_rgba_resized(v, 150) for k, v in MASCOT_FILES.items()}
    video_mascots = [mascot_cache[MASCOT_CYCLE[item_idx % len(MASCOT_CYCLE)]] for item_idx in video_indices]
    theme_renderers = []
    overlays = []
    photos_bgr = []
    for v_pos, item_idx in enumerate(video_indices):
        item = pack["items"][item_idx]
        ov_p = pack_dir / f"_ov_{v_pos}.png"
        overlays.append(np.array(Image.open(ov_p).convert("RGBA")))
        ov_p.unlink(missing_ok=True)
        ph_rgb = np.array(Image.open(photo_paths[item_idx]).convert("RGB"))
        photos_bgr.append(cv2.cvtColor(ph_rgb, cv2.COLOR_RGB2BGR))
        theme = lpe.detect_card_theme(item)
        theme_renderers.append(lpe.create_theme_overlay_renderer(theme, seed=abs(hash(f"{slug}-{v_pos}")), photo_h=760))

    outro_p = pack_dir / "_outro.png"
    outro_rgb = np.array(Image.open(outro_p).convert("RGB"))
    outro_p.unlink(missing_ok=True)

    intro_sec, scene_sec, outro_sec = 2.4, 2.0, 1.8
    intro_frames, scene_frames, outro_frames, xfade = int(intro_sec * FPS), int(scene_sec * FPS), int(outro_sec * FPS), 6

    def render_sc(v_pos: int, lf: int, gt: float) -> np.ndarray:
        p = lf / max(1, scene_frames - 1)
        ep = ease_in_out_sine(p)
        zm = 1.02 + 0.08 * ep
        cy = 0.38 + 0.04 * ep
        canvas = np.full((H, W, 3), (18, 22, 29), dtype=np.uint8)
        hero = ken_burns_crop(photos_bgr[v_pos], W, 760, 0.50, cy, zm)
        canvas[:760] = cv2.cvtColor(hero, cv2.COLOR_BGR2RGB)

        # Theme-aware $0 living effects (maple leaves / starry glints / water sparkles / snow — ZERO photo jelly-warp!)
        canvas = theme_renderers[v_pos](canvas, gt, p)

        enter_p = min(1.0, lf / 12.0)
        slide_dy = int((1.0 - ease_out_cubic(enter_p)) * 36)
        canvas = alpha_blend_rgba(canvas, overlays[v_pos], dx=0, dy=slide_dy, opacity=ease_out_cubic(enter_p))

        # Bouncing Smiley mascot
        base_m = video_mascots[v_pos]
        ang = math.sin(gt * 5.2) * 8.5
        sc_f = 0.74 + 0.26 * ease_out_cubic(enter_p) + math.sin(gt * 6.4) * 0.035
        rot = base_m.resize(
            (max(16, int(base_m.width * sc_f)), max(16, int(base_m.height * sc_f))),
            Image.Resampling.LANCZOS,
        ).rotate(ang, resample=Image.Resampling.BICUBIC, expand=True)
        bob_y = int(math.sin(gt * 5.2) * 10.0)
        canvas = alpha_blend_rgba(
            canvas,
            np.array(rot),
            dx=(W - 115) - rot.width // 2,
            dy=(588 + bob_y) - rot.height // 2,
            opacity=min(1.0, lf / 8.0),
        )
        return draw_story_progress(canvas, v_pos, p, total_scenes=total_scenes)

    def render_outro(lf: int, gt: float) -> np.ndarray:
        canvas = outro_rgb.copy()
        enter_p = min(1.0, lf / 14.0)
        ang = math.sin(gt * 4.5) * 4.5
        sc_f = 0.78 + 0.22 * ease_out_cubic(enter_p) + math.sin(gt * 5.0) * 0.025
        rot = logo_pil.resize(
            (max(20, int(logo_pil.width * sc_f)), max(20, int(logo_pil.height * sc_f))),
            Image.Resampling.LANCZOS,
        ).rotate(ang, resample=Image.Resampling.BICUBIC, expand=True)
        bob_y = int(math.sin(gt * 4.5) * 8.0)
        return alpha_blend_rgba(
            canvas,
            np.array(rot),
            dx=W // 2 - rot.width // 2,
            dy=(355 + bob_y) - rot.height // 2,
            opacity=ease_out_cubic(enter_p),
        )

    clips = [living_poster_frames[:intro_frames]]
    t_cur = intro_sec
    for v_pos in range(total_scenes):
        clips.append([render_sc(v_pos, f, t_cur + f / FPS) for f in range(scene_frames)])
        t_cur += scene_sec
    clips.append([render_outro(f, t_cur + f / FPS) for f in range(outro_frames)])

    frames = list(clips[0])
    for clip in clips[1:]:
        for k in range(xfade):
            a = (k + 1) / (xfade + 1)
            frames[-(xfade - k)] = cv2.addWeighted(clip[k], a, frames[-(xfade - k)], 1.0 - a, 0)
        frames.extend(clip[xfade:])

    mp4_path = pack_dir / "00-motion-reel.mp4"
    lpe.save_mp4(frames, mp4_path, fps=FPS, crf=20)
    dur_s = len(frames) / FPS
    print(
        f"[{slug}] DONE! Big poster + living-poster ({living_poster_mp4.stat().st_size / (1024*1024):.2f} MB) "
        f"+ 8 cards + QA sheet + {total_scenes}-scene MP4 ({dur_s:.1f}s, {mp4_path.stat().st_size / (1024*1024):.2f} MB)"
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", help="Only build specified pack slugs")
    ap.add_argument("--big-poster-only", action="store_true", help="Only re-render 00-big-poster")
    args = ap.parse_args()
    logo_pil = load_rgba_resized(ROOT / "logo-transparent.png", 290)
    selected = [p for p in PACKS if not args.only or p["slug"] in args.only]
    for pack in selected:
        build_pack(pack, logo_pil, big_poster_only=args.big_poster_only)
    print(f"BUILT {len(selected)} PACK(S) SUCCESSFULLY!")


if __name__ == "__main__":
    main()
