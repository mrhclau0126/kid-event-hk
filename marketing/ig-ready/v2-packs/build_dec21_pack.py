import hashlib
import build_all_v2_packs as v2

PACK_DEC21 = {
    "slug": "dec21-xmas-week-free-by-district",
    "poster_eyebrow": "聖誕週 · 12月21–27日",
    "poster_title": "聖誕週 8 個免費打卡位",
    "poster_sub": "全部免費入場免預約 × 上水到中環按區揀 × 平安夜見聖誕老人",
    "outro_headline": "聖誕週 8 個免費親子打卡位<br/>全部免預約，按區揀",
    "outro_sub": "上水 · 屯門 · 元朗 · 荃灣 · 沙田 · 大圍 · 銅鑼灣 · 中環",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "上水",
            "title": "上水廣場 × Snoopy《聖誕夢幻小鎮》",
            "date_pill": "即日至 1月5日 · 免費",
            "is_free": True,
            "summary": "歐陸風 Snoopy 聖誕村：3 米高發光熱氣球、巨型禮物屋，入夜仲有戶外光影花園。全部免費影相，上水站 A4 出口一出就到，北區家長唔使出九龍。",
            "location": "上水廣場 1 期 2 樓中庭及 2 期地下（上水站 A4 直達）",
            "time": "每日 10:00 – 22:00",
            "price": "免費入場（無須預約）",
            "photo": "./marketing/ig-ready/v2-packs/_remote_cache/landmarknorth-snoopy-crop.jpg",
            "pos": "50% 60%",
        },
        {
            "num": "02", "district": "屯門",
            "title": "黃金海岸《聖誕快樂研究所》＋海濱市集",
            "date_pill": "市集 12/24–27 · 免費",
            "is_free": True,
            "summary": "5 米高霓虹聖誕樹、拍拍燈同巨型波波機互動裝置。海濱好物市集 12/24–27 連開四日；聖誕老人 12/24、25 下晝 2 點至 4 點出嚟影相，行完順便去泳灘散步。",
            "location": "屯門青山公路青山灣段 1 號黃金海岸商場中庭及海濱",
            "time": "每日 10:00 – 22:00｜聖誕老人 12/24–25 14:00 – 16:00",
            "price": "免費入場（市集消費另計）",
            "photo": "./official-photos/goldcoast-xmas-1.jpg",
            "pos": "55% 45%",
        },
        {
            "num": "03", "district": "荃灣・沙田・元朗",
            "title": "薯蛋頭夫婦《聖誕狂想曲》",
            "date_pill": "即日至 1月3日 · 三個商場 · 免費",
            "is_free": True,
            "summary": "三個商場各有主題打卡區：百老匯舞台、復古音樂廳同魔術表演，有磁鐵自拍鏡同感應音樂燈箱。荃灣、沙田、元朗都有，揀近屋企嗰個就得，全室內。",
            "location": "荃灣千色匯 1 期地下｜沙田廣場 L3｜元朗千色匯地下中庭",
            "time": "每日 12:00 – 21:00",
            "price": "免費入場（無須預約）",
            "photo": "./official-photos/social-05c055cab402.jpg",
            "pos": "50% 45%",
        },
        {
            "num": "04", "district": "大圍",
            "title": "圍方《復仇者聯盟5：末日降臨》主題展",
            "date_pill": "即日至 1月3日 · 免費參觀",
            "is_free": True,
            "summary": "6.5 米高「末日博士」雕像，加三位英雄 1:1 原大雕像同末日博士×史迪仔打卡位。屬雕像展，唔係遊樂區，啱鍾意 Marvel 嘅大細路；大圍站上蓋，全室內。",
            "location": "大圍車公廟路 18 號圍方（大圍站上蓋）",
            "time": "商場營業時間內",
            "price": "免費參觀（無須預約）",
            "photo": "./official-photos/thewai-avengers-1.jpg",
            "pos": "35% 50%",
        },
        {
            "num": "05", "district": "元朗",
            "title": "朗壹廣場《「壹」號車站》＋聖誕小火車",
            "date_pill": "即日至 1月3日 · 免費參觀",
            "is_free": True,
            "summary": "5 米聖誕樹同冬日幻像鏡屋免費影。聖誕小火車圍住聖誕樹行，啱 3–12 歲（身高 80–150cm，要家長陪）；坐車要用商場會員 1 分或即日消費滿 $100 換參加證。",
            "location": "元朗康業街 8 號朗壹廣場地下中庭（朗屏站步行約 8 分鐘）",
            "time": "小火車 平日 14:30 – 18:30｜六日假期 12:00 – 19:00",
            "price": "免費參觀（小火車須換參加證）",
            "photo": "./official-photos/onenorth-xmas-1.jpg",
            "pos": "50% 62%",
        },
        {
            "num": "06", "district": "銅鑼灣",
            "title": "時代廣場《聖誕奇妙總部》",
            "date_pill": "即日至 1月3日 · 免費",
            "is_free": True,
            "summary": "聖誕老人嘅秘密工作基地：兩棵 8 米高聖誕樹，小朋友可以跟 Santa Crew 玩互動節日任務。傍晚亮燈之後最靚；香薰蠟燭、花環等主題工作坊要另外網上預約。",
            "location": "時代廣場地面露天廣場及 2 樓中庭（銅鑼灣站 A 直達）",
            "time": "每日 10:00 – 22:00",
            "price": "免費入場（工作坊另須預約）",
            "photo": "./official-photos/20261130-timessquare-santa.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "中環・尖沙咀",
            "title": "《冬日小鎮》中環＋尖沙咀光影表演",
            "date_pill": "即日至 1月5日 · 免費",
            "is_free": True,
            "summary": "中環皇后像廣場嘅戶外聖誕小鎮每日 18:00 亮燈，光影表演每 30 分鐘一場；尖沙咀文化中心外牆每晚都有光影表演。夜晚戶外，記得同小朋友著夠衫。",
            "location": "中環皇后像廣場｜尖沙咀香港文化中心一帶",
            "time": "中環 平日 16:00 起、週末 11:00 起｜光影 18:00 – 23:00",
            "price": "免費入場（無須預約）",
            "photo": "./official-photos/gallery-6b56421a4a57-d346af5a.jpg",
            "pos": "40% 50%",
        },
        {
            "num": "08", "district": "銅鑼灣",
            "title": "希慎廣場《Flower Miffy》10 週年限定店",
            "date_pill": "即日至 12月30日 · 免費",
            "is_free": True,
            "summary": "荷蘭繪本 Miffy 官方花店品牌 10 週年快閃店，有 Miffy 花藝打卡位同限定紀念品。12 月 30 日完，鍾意 Miffy 嘅小朋友可以同時代廣場一次過行埋。",
            "location": "希慎廣場 B1 層（銅鑼灣站 F2 直達）",
            "time": "每日 11:00 – 21:00",
            "price": "免費入場（無須預約）",
            "photo": "./official-photos/miffy-hysan-1.jpg",
            "pos": "50% 100%",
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
    verify_md5_unique(PACK_DEC21)
    logo_pil = v2.load_rgba_resized(v2.ROOT / "logo-transparent.png", 290)
    v2.build_pack(PACK_DEC21, logo_pil)
