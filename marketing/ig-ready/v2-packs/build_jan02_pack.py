import hashlib
import build_all_v2_packs as v2

RC = "./marketing/ig-ready/v2-packs/_remote_cache/"

PACK = {
    "slug": "jan03-sun-last-day-xmas-new-finds",
    "poster_eyebrow": "1月3日 · 星期日",
    "poster_title": "聽日星期日 8 個親子去處",
    "poster_sub": "3 個聽日最後一日 × 2 個免費 × 5 個室內",
    "outro_headline": "聽日星期日<br/>8 個親子去處，3 個最後一日",
    "outro_sub": "荔枝角 · 尖沙咀 · 大埔 · 中環 · 元朗 · 大角咀",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "荔枝角",
            "title": "D2 Place 天台飄雪國",
            "date_pill": "聽日最後一日 · 免費入場",
            "is_free": True,
            "summary": "D2 Place 一期天台花園有 3 米高聖誕樹、北極熊同雪頂小木屋。聽日下晝 4 點至 8 點有飄雪體驗，之後就收爐。戶外天台，早晚涼記得著外套。",
            "location": "荔枝角長義街 9 號 D2 Place 一期天台花園",
            "time": "12:00–22:00｜飄雪 16:00–20:00",
            "price": "免費入場",
            "photo": RC + "d2place-snow-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02", "district": "尖沙咀",
            "title": "藝術館《物色對話》",
            "date_pill": "免費 · 現場領即日門票",
            "is_free": True,
            "summary": "用赤、青、黃、白、黑五種顏色，展出超過 600 件瓷器、漆器、玉器同珠寶。唔使預先登記，喺地下大堂領即日指定時段門票就入得。全室內。",
            "location": "尖沙咀梳士巴利道 10 號香港藝術館 2 樓",
            "time": "六日假期 10:00–21:00｜星期四休館",
            "price": "免費（現場領票）",
            "photo": "./official-photos/hkmoa-conversing-colours-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "03", "district": "大埔",
            "title": "嘉道理《小小冬日探險家》",
            "date_pill": "11 歲或以下免費 · 至1月4日",
            "is_free": False,
            "summary": "活動期內 11 歲或以下小朋友免費入園，仲有一份「探索家貼紙地圖」（派完即止）。去之前要先喺官網登記，入場要帶年齡證明。戶外山區，著多件衫。",
            "location": "大埔林錦公路嘉道理農場暨植物園（64K 巴士）",
            "time": "09:30–17:00｜最後入場 16:00",
            "price": "小朋友免費｜成人 $50",
            "photo": RC + "kfbg-winter-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "04", "district": "尖沙咀",
            "title": "樂高探索中心 聖誕假日工作坊",
            "date_pill": "聽日最後一日 · 要買門票",
            "is_free": False,
            "summary": "小朋友做「聖誕小幫手」，喺樂高聖誕小鎮幫聖誕老人完成限定任務，聽日係最後一日。成人要同 2 至 11 歲小朋友一齊入場。全室內。",
            "location": "尖沙咀 K11 MUSEA 地庫 1 樓（尖東站）",
            "time": "10:00–19:00｜最後入場 18:00",
            "price": "要買門票（票價睇官網）",
            "photo": "./official-photos/20261130-legoland-hk.jpg",
            "pos": "50% 40%",
        },
        {
            "num": "05", "district": "中環",
            "title": "中環街市 冬日夢幻溜冰場",
            "date_pill": "聽日最後一日 · 12:00–20:00",
            "is_free": False,
            "summary": "中環街市地下變咗溜冰場，聽日係最後一日。每節門票 $68 起，入場要著長襪（可以即場買）。年齡同身高要求睇售票頁。全室內。",
            "location": "中環皇后大道中 93 號中環街市地下",
            "time": "聽日 12:00–20:00",
            "price": "每節 $68 起（要買飛）",
            "photo": RC + "central-market-ice-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "06", "district": "中環",
            "title": "置地「告羅士打酒店」聖誕裝置",
            "date_pill": "聖誕檔期尾聲 · 10:30–19:30",
            "is_free": False,
            "summary": "置地廣塲中庭砌咗一間多層嘅「告羅士打酒店」。買入場券可以玩滑梯同復古照相館，收益全數捐香港明愛。完結日同票價出發前睇置地官網。",
            "location": "中環置地廣塲中庭地下（中環站 G 出口）",
            "time": "10:30–19:30",
            "price": "玩滑梯要買入場券",
            "photo": "./official-photos/landmark-gloucester-hotel-christmas-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "元朗",
            "title": "大棠有機生態園",
            "date_pill": "每日 09:00–18:00 · 要買飛",
            "is_free": False,
            "summary": "元朗大棠嘅大型農莊，有生態園、馬房同水果採摘。活動項目 10:00 至 17:30；騎馬分朝早同下晝兩節。戶外地方大，聽日天氣乾爽啱放電，著多件衫。",
            "location": "元朗大棠山道 11 號（朗屏站轉 K66）",
            "time": "09:00–18:00｜最後售票 17:00",
            "price": "要買飛（收費睇官網）",
            "photo": RC + "taitong-ecopark-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "08", "district": "大角咀",
            "title": "Super Sports Park",
            "date_pill": "室內放電 · 要買飛",
            "is_free": False,
            "summary": "近奧海城嘅室內運動遊樂場，官方話有 5 萬平方呎。聽日朝早得 13 度，怕凍嘅屋企可以揀呢度。場次同票價睇官網，建議先訂飛。",
            "location": "大角咀（近奧海城）Super Sports Park",
            "time": "場次睇官網",
            "price": "要買飛（票價睇官網）",
            "photo": "./official-photos/20261130-supersportspark.jpg",
            "pos": "50% 50%",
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
    verify_md5_unique(PACK)
    logo_pil = v2.load_rgba_resized(v2.ROOT / "logo-transparent.png", 290)
    v2.build_pack(PACK, logo_pil)
