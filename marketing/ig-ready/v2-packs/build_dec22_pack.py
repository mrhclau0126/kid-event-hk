import hashlib
import build_all_v2_packs as v2

RC = "./marketing/ig-ready/v2-packs/_remote_cache/"

PACK = {
    "slug": "dec22-jan-book-early",
    "poster_eyebrow": "提早報名提醒 · 2027年1月",
    "poster_title": "1 月親子節目 8 個先記低",
    "poster_sub": "4 個免費 × 玩具馬賽 12/27 截 × 模擬飛行 12/31 截",
    "outro_headline": "1 月 8 個親子節目<br/>要報名嘅，截止日記低",
    "outro_sub": "沙田 · 長沙灣 · 大埔 · 灣仔 · 西九 · 金鐘",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "沙田",
            "title": "Hobby Horse 玩具馬預選賽",
            "date_pill": "1月16、23日 · 12/27 截止報名",
            "is_free": True,
            "summary": "小三至小六（7–12 歲）騎住玩具馬跳障礙賽道，仲可以入 Pony World 馬房參觀。大會借玩具馬，唔使識騎馬；勝出可以晉級 1 月底亞博馬術盛典決賽。名額有限，先到先得。",
            "location": "沙田彭福公園「小馬大本營」（火炭站 C 出口步行約 15 分鐘）",
            "time": "1/16、1/23（六）11:30 – 17:00",
            "price": "免費（12/27 或之前網上報名）",
            "photo": "./official-photos/20261218-hobby-horse-2027.jpg",
            "pos": "45% 40%",
        },
        {
            "num": "02", "district": "長沙灣",
            "title": "YMCA 模擬飛行訓練半日營",
            "date_pill": "1月16日（六）· 12/31 截止報名",
            "is_free": False,
            "summary": "7–14 歲對住特大螢幕飛行模擬器，親手練滑行、起飛、巡航同降落，仲有航空 STEM 實作同未來機師小測試，完成有證書同機師閃卡。設上午、下午兩節。",
            "location": "長沙灣順寧道 YMCA The Beacon（長沙灣站 C2 出口）",
            "time": "1/16（六）09:30 – 12:30／14:00 – 17:00",
            "price": "$480／位（12/31 截止報名）",
            "photo": RC + "ymca-aviation-sim-crop.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "03", "district": "大埔・元朗・上水",
            "title": "女童軍親子營 3 個 $60 起",
            "date_pill": "1月17、23、30日 · 1/3 起截止",
            "is_free": False,
            "summary": "公眾都報得（免費登記 OCRS 會員）：1/17 大美督黃昏觀星營 $60（1/3 截）；1/23 元朗節能日營連午餐 $100（1/9 截）；1/30–31 古洞兩日一夜宿營連燒烤 $150（1/16 截）。",
            "location": "大美督梁省德海上活動訓練中心／元朗康樂中心／古洞碧溪莊",
            "time": "1/17 18:00｜1/23 09:30｜1/30 15:00",
            "price": "$60 – $150／位（網上報名）",
            "photo": "./official-photos/hkgga-satc-stargazing-2027.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "04", "district": "灣仔",
            "title": "BGCA 童遊繪本嘉年華 2027",
            "date_pill": "1月10日（日）· 1/7 前報名",
            "is_free": False,
            "summary": "小童群益會用《團圓》《好想長大的小青椒》《小紅帽和小灰狼》等繪本同小朋友講故事，仲有新年同動物主題攤位、自由玩同團體遊戲。室內禮堂，上午分三場。",
            "location": "灣仔駱克道 3 號小童群益會總部禮堂（灣仔站 C 出口）",
            "time": "1/10（日）10:00 – 13:00（三場）",
            "price": "每個家庭每場 $50 – $79",
            "photo": "./official-photos/20261218-bgca-picturebook-2027.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05", "district": "灣仔會展",
            "title": "潮玩館 Pop & Play 2027",
            "date_pill": "1月10–13日 · 免費（要登記）",
            "is_free": True,
            "summary": "玩具展入面唯一開放畀公眾嘅展館：過 200 個潮玩 IP、爆旋陀螺 X 大賽、設計師簽名會。免費入場，但要先喺貿發局網站登記攞門票；11 歲或以下要有持票大人陪。",
            "location": "灣仔香港會議展覽中心會議廳（會展站 B3 出口）",
            "time": "1/10 10:30 – 18:30｜1/11–13 09:30 – 18:30",
            "price": "免費（須預先網上登記）",
            "photo": "./official-photos/hktdc-pop-and-play-2027.jpg",
            "pos": "50% 60%",
        },
        {
            "num": "06", "district": "中環・大埔",
            "title": "《玩轉太空泡泡Show》",
            "date_pill": "1月13–17日 · 城市售票網",
            "is_free": False,
            "summary": "康文署「冬日開懷集」：澳洲泡泡實驗室有泡泡火箭、超級包泡同「百萬泡泡派對」，全長約 60 分鐘，啱 3 歲或以上。同系列 1 月仲有屯門《搗蛋四人組》同西灣河《芙烈達的奇幻旅程》。",
            "location": "香港大會堂劇院（1/13–15）／大埔文娛中心（1/16–17）",
            "time": "1/13–16 19:30｜1/15 15:30｜1/17 14:30",
            "price": "$220 – $320（全日制學生半價）",
            "photo": RC + "lcsd-space-bubble-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "西九 M+",
            "title": "親子隨玩現場《奇幻創世記》",
            "date_pill": "1月24、31日（日）· 免費",
            "is_free": True,
            "summary": "配合《神話與怪獸》特展嘅免費自助工作坊：用透光幾何圖形拼出飛天輪船、貝殼屋同奇幻生物。唔使預先登記，每節 25 分鐘即場參加，滿座就現場排隊。",
            "location": "西九文化區 M+ 博物館學舍（九龍站 E4／E5 出口）",
            "time": "1/24、1/31（日）14:00 – 16:55",
            "price": "免費（無須預約）",
            "photo": "./official-photos/mplus-building-fantasia-2027.jpg",
            "pos": "50% 45%",
        },
        {
            "num": "08", "district": "金鐘",
            "title": "香港公園《清晨觀鳥匯敘》",
            "date_pill": "逢星期三朝早 · 免費",
            "is_free": True,
            "summary": "康文署同香港觀鳥會合辦，觀鳥專家帶隊喺人工湖同綠蔭小徑睇市區野鳥，即場講解。唔使預約，喺人工湖白橋即場報名；完咗可以順便行觀鳥園同兒童遊樂場。",
            "location": "金鐘香港公園人工湖白橋（金鐘站 C1 出口步行約 8 分鐘）",
            "time": "逢星期三 08:00 – 10:00（公眾假期除外）",
            "price": "免費（即場報名）",
            "photo": RC + "hkp-bird-watching-contain.jpg",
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
