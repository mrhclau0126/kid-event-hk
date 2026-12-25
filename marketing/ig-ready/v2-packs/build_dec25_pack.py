import hashlib
import build_all_v2_packs as v2

RC = "./marketing/ig-ready/v2-packs/_remote_cache/"

PACK = {
    "slug": "dec26-sat-boxing-day-new-finds",
    "poster_eyebrow": "12月26日（六）· 拆禮物日",
    "poster_title": "聽日拆禮物日 8 個新去處",
    "poster_sub": "3 個免費 × 荃灣一區有 3 個 × 5 個室內",
    "outro_headline": "聽日拆禮物日<br/>8 個新去處，3 個免費",
    "outro_sub": "荃灣 · 九龍站 · 觀塘 · 啟德 · 西九 · 西沙",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "荃灣",
            "title": "荃灣區防火應急教育日",
            "date_pill": "12月26日（六）13:00 · 免費",
            "is_free": True,
            "summary": "得聽日一日：消防車同救護車開放畀小朋友近睇，有消防工作犬示範、消防及救護演練，仲可以著兒童消防制服影相。唔使報名，遊戲券即場派，獎品送完即止。",
            "location": "荃灣沙咀道遊樂場（荃灣站 A 出口或荃灣西站行約 8–10 分鐘）",
            "time": "12/26（六）13:00 – 17:00",
            "price": "免費入場",
            "photo": RC + "tw-fire-safety-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02", "district": "九龍站",
            "title": "圓方 Steiff 泰迪熊客廳",
            "date_pill": "至12月27日 · 免費",
            "is_free": True,
            "summary": "德國百年毛公仔品牌 Steiff 嘅繪本風聖誕客廳，可以同巨型聖誕小熊影相。聽日係聖誕老人見面會最後一日，14:00 同 15:15 各一節。全室內，凍都唔怕。",
            "location": "ELEMENTS 圓方金區 L1 層（九龍站直達）",
            "time": "11:00 – 20:00",
            "price": "免費參觀",
            "photo": RC + "elements-steiff-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "03", "district": "觀塘",
            "title": "The ANGLE 聖誕玩具嘉年華",
            "date_pill": "至1月2日 · 免費",
            "is_free": True,
            "summary": "TOMICA、PLARAIL、ANIA、爆旋陀螺 X 四個玩具品牌齊晒：近 6 米高玩具聖誕樹、巨型 TOMICA 車盒、鐵道城市同陀螺自由對戰區。聽日巧明街仲有封街聖誕派對同美食市集。",
            "location": "觀塘巧明街 98 號 The ANGLE（觀塘站 A1 出口約 5 分鐘）",
            "time": "11:00 – 21:00",
            "price": "免費入場",
            "photo": "./official-photos/the-angle-takara-tomy-2026.jpg",
            "pos": "50% 45%",
        },
        {
            "num": "04", "district": "啟德",
            "title": "PAWS AT THE PIER 人寵嘉年華",
            "date_pill": "至12月27日 12:00–22:00 · 要買飛",
            "is_free": False,
            "summary": "郵輪碼頭第一次開放前沿區做聖誕嘉年華：8 米高彩虹聖誕樹、巨型充氣公仔、58 檔美食同市集，對住成個維港。啟德站有免費穿梭巴士，中環 4 號碼頭有免費渡輪。海邊好大風，著夠衫。",
            "location": "啟德郵輪碼頭地下行李大堂 A 及碼頭前沿區",
            "time": "12:00 – 22:00",
            "price": "收費（Klook／現場買飛）",
            "photo": RC + "paws-pier-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05", "district": "西九",
            "title": "故宮《天馬凌雲》馬畫展",
            "date_pill": "至2027年3月17日 · 星期六開到 20:00",
            "is_free": False,
            "summary": "馬年前帶小朋友睇馬：元代到 20 世紀 60 幾位名家近百件畫馬珍品，有郎世寧畫嘅乾隆騎馬圖。室內有暖氣，星期五、六同公眾假期開到夜晚 8 點，星期二休館。",
            "location": "西九文化區香港故宮文化博物館展廳 4（九龍站 E4／E5 出口）",
            "time": "星期六 10:00 – 20:00",
            "price": "成人 $70｜7–11 歲 $35",
            "photo": "./official-photos/hkpm-heavenly-horses-2027.jpg",
            "pos": "50% 38%",
        },
        {
            "num": "06", "district": "荃灣西",
            "title": "Momoland 室內遊樂場",
            "date_pill": "假日 10:30–20:00 · 室內",
            "is_free": False,
            "summary": "近 12,000 呎室內放電場：4.5 米高魔鬼滑梯、100 米忍者迷宮、方格大戰，0 至 16 歲都玩得。入場要著防滑襪、另收 $200 按金（離場退回）。北角匯有分店。",
            "location": "荃灣西海之戀商場 2 樓（荃灣西站直達）",
            "time": "星期六日及假期 10:30 – 20:00",
            "price": "假日 1 大 1 小 $200／小時",
            "photo": "./official-photos/momoland-playhouse-hk.jpg",
            "pos": "50% 55%",
        },
        {
            "num": "07", "district": "荃灣",
            "title": "浩海立方・探游館",
            "date_pill": "每日 4 節 · 每節 2 小時",
            "is_free": False,
            "summary": "室內睇水母：水母萬花筒、水母實驗室、餵食示範同導賞，再玩 VR／MR 海洋遊戲同兒童樂園。每日 10:30、12:00、14:00、16:00 四節，網上訂飛有折。",
            "location": "荃灣楊屋道 88 號 Plaza 88（荃灣西站 D 出口約 6 分鐘）",
            "time": "10:30 – 18:00",
            "price": "小童 $148｜成人 $174",
            "photo": "./official-photos/cube-o-discovery-park-hk.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "08", "district": "西沙",
            "title": "深涌原野 BBQ 日營",
            "date_pill": "12月30日（三）11:00 · 要報名",
            "is_free": False,
            "summary": "由 GO PARK 坐船入深涌大草地，喺營帳燒烤、自己整雞蛋仔，再跟導賞睇百年小教堂。3 歲或以上；全團 12 位，今日下晝官網顯示仲有 8 個位。",
            "location": "西沙 GO PARK Aqua 集合（大學站／烏溪沙站轉車）",
            "time": "12/30（三）11:00 – 16:00",
            "price": "每位 $520（包船、食材）",
            "photo": "./official-photos/gopark-sham-chung-bbq-2026.jpg",
            "pos": "40% 60%",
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
