import hashlib
import build_all_v2_packs as v2

RC = "./marketing/ig-ready/v2-packs/_remote_cache/"

PACK = {
    "slug": "dec27-sun-last-day-picks",
    "poster_eyebrow": "12月27日（日）· 聖誕假最後一日",
    "poster_title": "聽日星期日 8 個親子去處",
    "poster_sub": "4 個聽日最後一日 × 3 個免費 × 5 個室內",
    "outro_headline": "聽日星期日<br/>8 個親子去處，3 個免費",
    "outro_sub": "將軍澳 · 荔枝角 · 九龍灣 · 灣仔 · 石硤尾 · 西灣河 · 馬灣",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "將軍澳",
            "title": "東港城 MegaHouse 模型展",
            "date_pill": "聽日 10:00–22:00 · 免費",
            "is_free": True,
            "summary": "《高智能方程式》35 週年大型賽車模型 ZENITH ASURADA 香港首次展出，仲有多款 MegaHouse 原型模型。全室內，聽日特別延長開到夜晚 10 點，凍都行得舒服。",
            "location": "將軍澳東港城 1 樓中庭（坑口站直達）",
            "time": "12/27（日）10:00 – 22:00",
            "price": "免費參觀",
            "photo": RC + "epc-megahouse-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02", "district": "荔枝角",
            "title": "耶穌生日應援市集",
            "date_pill": "聽日最後一日 10:00–20:00 · 免費",
            "is_free": True,
            "summary": "將韓國「生日應援」玩法搬嚟聖誕：有自拍亭、聖誕咖啡車、限定杯套同本地文創攤檔，完成互動任務可以換紀念品。免費入場、唔使預約，聽日係最後一日。",
            "location": "荔枝角長順街 15 號 D2 Place TWO 地下 The Garage",
            "time": "12/27（日）10:00 – 20:00",
            "price": "免費入場",
            "photo": RC + "networkj-market-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "03", "district": "九龍灣",
            "title": "零碳天地聖誕精靈村",
            "date_pill": "至1月3日 12:00–20:00 · 免費",
            "is_free": True,
            "summary": "聖誕小屋入面玩建造業職業體驗：砌磚砌聖誕樹、鋪瓦、油環保袋、英泥擺件，共 10 項。工作坊免費但要網上登記，每節 50 人；1 月 1 至 3 日仲有場。",
            "location": "九龍灣常悅道 8 號建造業零碳天地（九龍灣站 A 出口）",
            "time": "工作坊 12:00–15:00、16:00–19:00",
            "price": "免費（工作坊要登記）",
            "photo": RC + "zcp-elf-village-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "04", "district": "灣仔",
            "title": "第 24 屆香港冬日美食節",
            "date_pill": "至12月28日 · 聽日 10:00–20:00",
            "is_free": False,
            "summary": "會展 3 號館全室內掃小食同年貨。朝早 10:00–11:30 喺會展售票處買飛有半價；3 歲或以下小朋友同 65 歲或以上長者免費入場。星期一係最後一日，開到 19:00。",
            "location": "灣仔香港會議展覽中心 3 號館（會展站）",
            "time": "12/27（日）10:00 – 20:00",
            "price": "門票 $30｜3 歲或以下免費",
            "photo": RC + "food-expo-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05", "district": "石硤尾",
            "title": "親子 Magic 工作坊",
            "date_pill": "聽日 14:30 最後一場 · 要報名",
            "is_free": False,
            "summary": "香港兒童魔術團帶小朋友學魔術：睇魔術表演、即場學、親子一齊變，最後行上黑盒劇場舞台試演。全程約 90 分鐘，5 歲或以上，票價包埋材料同道具。",
            "location": "石硤尾白田街 30 號 JCCAC 黑盒劇場（石硤尾站 C 出口）",
            "time": "12/27（日）14:30 – 16:00",
            "price": "$150｜全日制學生 $100",
            "photo": RC + "jccac-magic-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "06", "district": "西灣河",
            "title": "兒童音樂劇《百老匯之夜》",
            "date_pill": "聽日最後一日 · 三場",
            "is_free": False,
            "summary": "香港兒童音樂劇團小團員粵語演出。聽日 11:45 同 16:30 係 3–4 歲小演員主演嘅《搞事鵝》，講學識輪流玩同分享；20:30 加埋《神奇小盒子》。不設劃位，冇年齡限制。",
            "location": "西灣河文娛中心文娛廳（西灣河站）",
            "time": "11:45、16:30、20:30",
            "price": "$160（大小同價）",
            "photo": RC + "hkcmt-broadway-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "馬灣",
            "title": "挪亞方舟《職趣童萌派對》",
            "date_pill": "月球車工程師 · 聽日最後一日",
            "is_free": False,
            "summary": "小朋友試做見習聖誕老人、動物護理員。「月球探測工程師」只做到聽日：親手砌玉兔號月球車模型帶返屋企。官網或正門買 2 張成人正價飛送 1 張，戶外位多要著夠衫。",
            "location": "馬灣珀欣路 33 號香港挪亞方舟",
            "time": "10:00 – 18:00",
            "price": "成人 $198｜小童 $158",
            "photo": RC + "noahsark-jobparty-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "08", "district": "九龍灣",
            "title": "Kids Kids Playhouse 室內樂園",
            "date_pill": "MegaBox L9 · 全室內",
            "is_free": False,
            "summary": "MegaBox 9 樓嘅室內遊樂場，有 20 幾個主題區：AR 互動投影波波池、建築學園、汽車維修站，仲可以扮消防員、警察同廚師。天氣凍想喺室內放電可以揀呢度。",
            "location": "九龍灣宏照道 38 號 MegaBox L9 2–21 號舖",
            "time": "入場時間睇場地公佈",
            "price": "收費（Klook／現場買飛）",
            "photo": "./official-photos/megabox-kids-kids-playhouse-2026.jpg",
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
