import hashlib
from pathlib import Path
import build_all_v2_packs as v2

PACK_DEC16 = {
    "slug": "dec16-weekend-new-finds",
    "poster_eyebrow": "今個週末＋拆禮物日新發現 × 報名提醒 · 12/16",
    "poster_title": "8 個親子新發現 · 5 個免費",
    "poster_sub": "美荷樓聖誕手作 × M+ 巨畫 × 紗廠併條機 × $13 香草日營",
    "outro_headline": "今個週末 8 個親子新發現<br/>5 個免費＋12/17 截止提醒",
    "outro_sub": "美荷樓 · M+ · CHAT 六廠 · 赤柱 · 馬灣 · 西貢 · PMQ · 西沙",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01",
            "district": "深水埗",
            "title": "美荷樓《親子體驗營》聖誕限定場",
            "date_pill": "12月19日（六）· 免費 · 須報名",
            "is_free": True,
            "summary": "導賞員帶你行美荷樓生活館，睇返 1950 至 70 年代徙置區屋企點樣生活，之後親手整聖誕鹿同雪花吊飾。報名要付 $20 按金，出席後自動退回！",
            "location": "深水埗 YHA 美荷樓（深水埗站 B2／石硤尾站 A）",
            "time": "12月19日 14:00–16:00｜16:30–18:30",
            "price": "免費（art-mate 家庭組報名・5 歲或以上）",
            "photo": "./official-photos/meiho-xmas-family-camp-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02",
            "district": "西九",
            "title": "M+ 親子隨玩現場《畫畫不尋常》",
            "date_pill": "12月20日、27日（日）· 免費免預約",
            "is_free": True,
            "summary": "掃把、牙刷都變成畫筆！M+ 教學人員將日常物品改造成不尋常「畫筆」，大人小朋友一齊喺巨型畫紙上面畫，全室內，落雨凍天都玩得！",
            "location": "西九 M+ 博物館工作室 2（九龍站 E4／E5）",
            "time": "12月20日及27日 14:00 – 17:00",
            "price": "免費參與（無須登記・即場排隊）",
            "photo": "./official-photos/mplus-unusual-drawing-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "03",
            "district": "荃灣",
            "title": "CHAT 六廠「櫻桃」併條機示範",
            "date_pill": "12月19日（六）· 免費 · 一日三節",
            "is_free": True,
            "summary": "80 年代喺南豐棉紡廠做過嘅退休女工儀姐，親手開動香港最後一間紗廠捐出嘅巨型「櫻桃」併條機，小朋友近距離睇棉條點樣變幼紗！",
            "location": "荃灣南豐紗廠 CHAT 六廠（荃灣站 A3 步行 8 分鐘）",
            "time": "12月19日 13:30｜15:30｜17:30（每節 15 分鐘）",
            "price": "免費參觀（下次示範 1月16日、2月20日）",
            "photo": "./official-photos/chat-cherry-machine-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "04",
            "district": "赤柱",
            "title": "赤柱廣場《海濱節拍聖誕市集》",
            "date_pill": "12/18–20、24–27 · 免費入場",
            "is_free": True,
            "summary": "赤柱年度海濱聖誕市集今個星期五開鑼！過百個手作同特色美食攤位、2.5 米高耳機霓虹拱門同現場音樂表演，市集日設免費穿梭巴士！",
            "location": "赤柱廣場地下、天幕廣場及美利樓",
            "time": "12/18–20 及 12/24–27 12:00 – 21:00",
            "price": "免費入場（戶外海濱・歡迎毛孩）",
            "photo": "./official-photos/stanley-xmas-2.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05",
            "district": "馬灣",
            "title": "宣麗堂《聖誕嘉年華會 2026》",
            "date_pill": "12月26日 拆禮物日 · 免費",
            "is_free": True,
            "summary": "拆禮物日喺馬灣嘅社區聖誕嘉年華！有小朋友啱玩嘅攤位遊戲、趣味小手工同小禮物換領，玩完順道行馬灣舊村同海邊，半日海島遊！",
            "location": "馬灣大街村北 337 號地下 The Zone",
            "time": "12月26日（六）14:00 – 17:00",
            "price": "免費（歡迎街坊及一家大小）",
            "photo": "./official-photos/sunlai-mawan-xmas-carnival-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "06",
            "district": "西貢",
            "title": "康文署《「綠」在園圃》香草主題日營",
            "date_pill": "12月26日場 · 12月17日截止報名",
            "is_free": False,
            "summary": "西貢戶外康樂中心親子園藝日營！認識有機農圃，聞香草、試味道，每人送小盆栽同種子書籤，仲可以玩營地兒童遊樂設施。名額 100 人先到先得！",
            "location": "西貢對面海區康健路西貢戶外康樂中心",
            "time": "12月26日（六）10:00 – 16:00",
            "price": "小童 $13｜成人 $26（3 歲以下免費）",
            "photo": "./official-photos/lcsd-skorc-green-in-the-garden-day-camp-2026.jpg",
            "pos": "50% 6%",
        },
        {
            "num": "07",
            "district": "中環",
            "title": "PMQ 繪本館《這樣看，那樣看》繪本展",
            "date_pill": "至 1月10日 · 日票 $20",
            "is_free": False,
            "summary": "本地繪本組合 All Things Bright and Beautiful 策展，用鏡像同多角度畫面，同小朋友睇同一個故事嘅唔同感受。室內共讀空間，12月20日有小小音樂會！",
            "location": "中環 PMQ 元創方 B 座 5 樓 H501（上環站 E2）",
            "time": "星期三至日 13:00 – 18:00",
            "price": "日票 $20｜展期通行證 $80",
            "photo": "./official-photos/pmq-picture-book-atbb-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "08",
            "district": "西沙",
            "title": "GO PARK Sports 滾軸溜冰單堂體驗班",
            "date_pill": "12月19日（六）· 48 小時前報名",
            "is_free": False,
            "summary": "專業教練小班教前滑、煞車同安全跌倒技巧，免費借溜冰鞋、頭盔同全套護具，零基礎都上到。開課前 48 小時截止，即係 12月17日下晝前報名！",
            "location": "大埔西沙 GO PARK Sports（大學站／烏溪沙站轉車）",
            "time": "12月19日 16:00 – 17:00",
            "price": "$220／位（5–12 歲・包裝備借用）",
            "photo": "./official-photos/gopark-roller-skating-2026.jpg",
            "pos": "50% 40%",
        },
    ],
}


def verify_md5_unique(pack):
    seen = {}
    for item in pack["items"]:
        p = v2.ROOT / item["photo"].lstrip("./")
        assert p.exists(), f"Missing photo: {p}"
        digest = hashlib.md5(p.read_bytes()).hexdigest()
        assert digest not in seen, f"DUPLICATE MD5 PHOTO: {item['photo']} == {seen[digest]}"
        seen[digest] = item["photo"]
    print(f"[OK] MD5 dedup passed: {len(seen)}/8 unique official photos.")


if __name__ == "__main__":
    verify_md5_unique(PACK_DEC16)
    logo_pil = v2.load_rgba_resized(v2.ROOT / "logo-transparent.png", 290)
    v2.build_pack(PACK_DEC16, logo_pil)
