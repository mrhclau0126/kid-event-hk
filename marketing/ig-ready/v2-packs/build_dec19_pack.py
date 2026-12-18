import hashlib
import build_all_v2_packs as v2

PACK_DEC19 = {
    "slug": "dec19-sat-xmas-week-new-finds",
    "poster_eyebrow": "聽日星期六＋聖誕週新發現 · 12/19 起",
    "poster_title": "8 個親子新發現 · 7 個免費",
    "poster_sub": "旺角 60 攤位嘉年華 × 元朗亮燈 × 維港無人機 × 恐龍悠藝日",
    "outro_headline": "星期六＋聖誕週 8 個親子新發現<br/>7 個免費＋12/22 截止提醒",
    "outro_sub": "旺角 · 元朗 · 北角 · 中環 · 馬鞍山 · 金鐘 · 紅磡 · 尖沙咀",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "旺角",
            "title": "諸聖座堂《諸聖嘉年華 2026》",
            "date_pill": "12月19日（六）· 免費免預約",
            "is_free": True,
            "summary": "135 周年堂慶嘉年華，麥花臣遊樂場一日過有逾 60 個遊戲、手作同故事攤位，仲有逾 30 場歌舞才藝表演。戶外大場，小朋友可以盡情放電！",
            "location": "旺角麥花臣遊樂場（旺角站 E2 步行約 5 分鐘）",
            "time": "12月19日（六）10:00 – 17:00",
            "price": "免費入場（無須報名）",
            "photo": "./official-photos/20261218-allsaints-carnival.jpg",
            "pos": "50% 0%",
        },
        {
            "num": "02", "district": "元朗",
            "title": "同心村《聖誕嘉年華暨感恩晚會》",
            "date_pill": "12月19日（六）· 免費 · 18:00 亮燈",
            "is_free": True,
            "summary": "新界西家庭唔使出區！下晝有聖誕市集、打卡位同舞台才藝表演，現場派爆谷，傍晚 6 點仲有聖誕樹亮燈儀式，食完下午茶先去啱啱好。",
            "location": "元朗東頭山貝路 1 號同心村（元朗站 G2 步行約 12 分鐘）",
            "time": "12月19日（六）15:00 – 20:00",
            "price": "免費入場（歡迎公眾）",
            "photo": "./official-photos/20261218-tongsum-xmas-carnival.jpg",
            "pos": "50% 0%",
        },
        {
            "num": "03", "district": "北角",
            "title": "宣道會北角堂《歡樂聖誕村》同樂日",
            "date_pill": "12月19日（六）· 免費 · 憑券入場",
            "is_free": True,
            "summary": "全室內聖誕同樂日：13:30 起玩攤位遊戲，15:30 睇舞台表演，有禮物同小食。遊戲券喺北宣各堂點接待處免費索取，每人限 4 張，派完即止！",
            "location": "北角電氣道 233 號城市中心二樓（炮台山站 B）",
            "time": "12月19日（六）13:30 – 17:00",
            "price": "免費（適合 3–12 歲・須攤位遊戲券）",
            "photo": "./official-photos/20261218-npac-xmas-funday.jpg",
            "pos": "50% 0%",
        },
        {
            "num": "04", "district": "中環",
            "title": "ifc 商場聖誕限定現場音樂",
            "date_pill": "12/19、20、24、25 · 免費欣賞",
            "is_free": True,
            "summary": "ifc「聖誕夢幻航空」加推四場現場音樂：今個週末由 Nat Wan 與樂隊演出，平安夜同聖誕正日再有兩場。全室內風雨不改，順道影 11 個復古航空打卡位！",
            "location": "中環 ifc 商場 1 樓橢圓中庭（香港站 F／中環站 A）",
            "time": "各場 18:30 – 19:00",
            "price": "免費欣賞（無須預約）",
            "photo": "./official-photos/ifc-xmas-live-music-2026.jpg",
            "pos": "50% 30%",
        },
        {
            "num": "05", "district": "馬鞍山",
            "title": "烏溪沙 YMCA 125 周年運動市集",
            "date_pill": "12月19–20日 · 入場 $20",
            "is_free": False,
            "summary": "草地有充氣城堡，仲可以試匹克球、地壺球、芬蘭木柱等新興運動，課室有親子工作坊，籃球場有聖誕市集攤檔。6 歲以下同 60 歲或以上免門票！",
            "location": "馬鞍山烏溪沙青年新村（烏溪沙站 A1 步行約 5 分鐘）",
            "time": "12/19 10:00–17:00｜12/20 09:00–17:00",
            "price": "$20（6 歲以下及 60 歲或以上免費）",
            "photo": "./official-photos/ymca-125-sports-market-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "06", "district": "金鐘",
            "title": "香港公園霍士傑溫室《秋海棠展》",
            "date_pill": "即日至 1月10日 · 免費免預約",
            "is_free": True,
            "summary": "溫室入面約 300 株秋海棠，有玫瑰海棠、蛤蟆秋海棠，仲有香港原生嘅「香港秋海棠」。睇完可以順道去尤德觀鳥園同兒童遊樂場，半日行程好輕鬆。",
            "location": "金鐘紅棉路 19 號香港公園（金鐘站 C1 步行約 10 分鐘）",
            "time": "每日 09:00 – 17:00",
            "price": "免費入場（無須預約）",
            "photo": "./official-photos/20261218-hkp-begonia-exhibition.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "紅磡",
            "title": "維港 2,000 架聖誕無人機光影展演",
            "date_pill": "12月23日（三）20:00 · 免費",
            "is_free": True,
            "summary": "2,000 架無人機喺維港上空砌出聖誕老人、禮物盒、雪花同巨型聖誕樹，全程約 15 分鐘。海濱長廊推 BB 車都方便；戶外演出，出發前留意主辦當日公佈。",
            "location": "紅磡新海濱長廊／尖沙咀海濱花園",
            "time": "12月23日 20:00 – 20:15（12/30、1/1 亦有場）",
            "price": "免費觀賞（無須門票）",
            "photo": "./official-photos/20261216-hunghom-drone-show.jpg",
            "pos": "50% 12%",
        },
        {
            "num": "08", "district": "尖沙咀",
            "title": "文物探知館《見龍在田・聖誕悠藝日》",
            "date_pill": "12月25–27日 · 12/22 中午截抽籤",
            "is_free": True,
            "summary": "配合恐龍化石展，一連三日有恐龍泥膠坊、筆筒同襟章手作、恐龍照相館，12/26 有聖誕親子音樂會、12/27 有魔術表演。部分工作坊同導賞團要先網上抽籤！",
            "location": "尖沙咀九龍公園香港文物探知館（尖沙咀站 A1）",
            "time": "12月25、26、27日 10:00 – 19:00",
            "price": "免費（部分項目 12/22 12:00 前報名抽籤）",
            "photo": "./official-photos/20261218-amo-dino-xmas.jpg",
            "pos": "82% 50%",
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
    verify_md5_unique(PACK_DEC19)
    logo_pil = v2.load_rgba_resized(v2.ROOT / "logo-transparent.png", 290)
    v2.build_pack(PACK_DEC19, logo_pil)
