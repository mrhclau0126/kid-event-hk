import hashlib
import build_all_v2_packs as v2

RC = "./marketing/ig-ready/v2-packs/_remote_cache/"

PACK = {
    "slug": "dec23-xmas-newyear-new-finds",
    "poster_eyebrow": "今朝新上架 · 聖誕假到新年",
    "poster_title": "聖誕假到新年 8 個新發現",
    "poster_sub": "7 個免費 × 平安夜親子崇拜 × 荃灣 3 個免費點",
    "outro_headline": "聖誕假到新年<br/>8 個新發現，7 個免費",
    "outro_sub": "中環 · 西九 · 荃灣 · 北角 · 沙田 · 元朗",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "中環",
            "title": "香港浸信教會平安夜親子崇拜",
            "date_pill": "12月24日（四）18:00 · 免費",
            "is_free": True,
            "summary": "堅道香港浸信教會平安夜特設親子崇拜《以馬內利：從應許到同在》，傍晚 6 點開始、約個半鐘，啱帶小朋友一齊感受平安夜。免費入場；聖誕日早上都有崇拜，6 樓設兒童聚會。",
            "location": "中環堅道 50 號香港浸信教會一樓禮堂（中環站 D2 出口，經半山扶手電梯約 10 分鐘）",
            "time": "12/24（四）18:00 – 19:30",
            "price": "免費入場",
            "photo": RC + "hkbc-xmas-eve-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02", "district": "西九",
            "title": "《那一年，打轉教室》",
            "date_pill": "12月25日 – 1月10日 · 門票",
            "is_free": False,
            "summary": "鄧樹榮執導嘅無對白動作喜劇，全劇約 70 分鐘靠肢體同節奏搞笑，小朋友唔使聽得明對白都笑得出。建議 3 歲或以上；喺 POPTICKET 買飛。",
            "location": "西九文化區自由空間大盒（九龍站 E4／E5 出口步行約 10 分鐘）",
            "time": "下晝 15:00／夜晚 20:00（場次睇售票頁）",
            "price": "$480／$680／$880",
            "photo": RC + "westk-detention-class-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "03", "district": "荃灣",
            "title": "三棟屋「師傅到！」非遺示範",
            "date_pill": "12月27日起 · 免費免報名",
            "is_free": True,
            "summary": "12/27（日）老字號醬油廠傳人講豉油點釀；1 月仲有客家茶粿、粵菜、潮州滷水示範。免費、唔使報名，開場前 15 分鐘入座，先到先得；順便行埋二百年歷史嘅客家圍村。",
            "location": "荃灣三棟屋博物館非遺中心導覽室 2（荃灣站 E 出口步行約 5 分鐘）",
            "time": "12/27 14:00 – 16:00｜1 月場 14:30 – 16:30",
            "price": "免費（先到先得）",
            "photo": "./official-photos/icho-meet-the-masters-2027.jpg",
            "pos": "60% 45%",
        },
        {
            "num": "04", "district": "北角",
            "title": "油街實現《感知譯站》",
            "date_pill": "即日至 1月31日 · 免費",
            "is_free": True,
            "summary": "倉庫變成一個由大家一齊創作嘅《社區大腦》：小朋友用平板揀顏色同感受，整出自己嘅「感知細胞」，即時投上大屏幕。室內、唔使預約，凍或者落雨都去得。平安夜 17:00 閉館。",
            "location": "北角油街 12 號油街實現倉庫 2（炮台山站 A 出口步行約 5 分鐘）",
            "time": "星期一 14:00 – 20:00｜二至日 10:00 – 20:00",
            "price": "免費（無須預約）",
            "photo": RC + "oi-sensing-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05", "district": "荃灣",
            "title": "CHAT 六廠《飛越溫暖牌》",
            "date_pill": "即日至 2月21日 · 免費",
            "is_free": True,
            "summary": "1930 至 2020 年代嘅香港童年布藝：背兒帶、手工布公仔、懷舊玩具，仲有親子互動體驗區。帶小朋友睇吓爸爸媽媽、公公婆婆細個玩乜著乜。",
            "location": "荃灣南豐紗廠 CHAT 六廠（荃灣站 A3 出口步行約 8 分鐘）",
            "time": "11:00 – 19:00（星期二休館）",
            "price": "免費入場",
            "photo": RC + "chat-childhood-textiles-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "06", "district": "荃灣",
            "title": "南豐紗廠新年手作市集",
            "date_pill": "1月1–3、16–17日 · 免費",
            "is_free": True,
            "summary": "SOHO MARKET 元旦假期開檔，主題「寵愛生活」：寵物用品、原創布藝花藝、烘焙同生活雜貨。喺室內 1 樓走廊，凍都行得舒服，帶埋毛孩都得；同 CHAT 六廠展覽一次過行。",
            "location": "荃灣南豐紗廠 The Mills 1 樓走廊（荃灣站 A3 出口步行約 8 分鐘）",
            "time": "12:00 – 20:00",
            "price": "免費入場",
            "photo": RC + "soho-newyear-market-crop.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "沙田",
            "title": "文化博物館《福壽無疆》",
            "date_pill": "即日至 2027年7月26日 · 免費",
            "is_free": True,
            "summary": "約百件賀壽文物：明清瓷器、壽幛、粵劇戲服，仲重置咗舊式酒樓「龍鳳大禮堂」俾大家影相。同館有兒童探知館，夾埋就係一個免費室內半日遊。",
            "location": "沙田文林路 1 號香港文化博物館一樓（車公廟站 A 出口步行約 5 分鐘）",
            "time": "平日 10:00 – 18:00｜週末假期至 19:00（二休館）",
            "price": "免費入場",
            "photo": RC + "heritage-longevity-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "08", "district": "元朗",
            "title": "WWF 米埔慈善行 2027",
            "date_pill": "3月7日（日）· 免費要登記",
            "is_free": True,
            "summary": "沿米埔 4 公里濕地路線睇雀，行完仲有自然教育嘉年華。免費參加但要網上登記，名額 600 個、先到先得；5 歲或以上，16 歲以下要大人陪。大會有免費穿梭巴往返元朗站。",
            "location": "元朗米埔自然保護區（元朗站有大會免費穿梭巴，登記時留位）",
            "time": "步行 09:00 – 11:00｜嘉年華 11:00 起",
            "price": "免費（須預先網上登記）",
            "photo": RC + "wwf-maipo-contain.jpg",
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
