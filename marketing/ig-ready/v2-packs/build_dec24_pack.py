import hashlib
import build_all_v2_packs as v2

RC = "./marketing/ig-ready/v2-packs/_remote_cache/"

PACK = {
    "slug": "dec24-boxing-day-to-nye",
    "poster_eyebrow": "拆禮物日 · 除夕 · 1 月",
    "poster_title": "聖誕後到除夕 8 個新節目",
    "poster_sub": "2 個免費 × 3 個除夕倒數 × 12/30 前早鳥",
    "outro_headline": "聖誕後到除夕<br/>8 個新節目，要留位嘅早啲報",
    "outro_sub": "柴灣 · 長洲 · 北角 · 馬灣 · 尖沙咀 · 荃灣 · 大埔",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "柴灣",
            "title": "Gateway 聖誕音樂會",
            "date_pill": "12月26日（六）19:30 · 免費",
            "is_free": True,
            "summary": "拆禮物日夜晚，青年廣場 Y 綜藝館有廣東話＋英語聖誕音樂會，現場樂隊帶一家大細唱聖誕歌。室內有座位，凍都坐得舒服。門票 $0，但要先上主辦網站攞飛。",
            "location": "柴灣道 238 號青年廣場 LG1 樓 Y 綜藝館（柴灣站 A 出口經天橋約 3 分鐘）",
            "time": "12/26（六）19:30 開始",
            "price": "免費（要網上攞飛）",
            "photo": RC + "ywam-gateway-concert-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02", "district": "長洲",
            "title": "西園《帶著爸媽去求生》",
            "date_pill": "12月27日（日）14:30 · 要報名",
            "is_free": False,
            "summary": "歷奇教練帶小朋友做一日荒島探險家：執柴、學野外生火，再親手整爆谷同 S'more 棉花糖夾餅。廣東話進行，4 歲或以上；1/24、2/21 仲有場。",
            "location": "長洲西灣西園（長洲碼頭轉街渡到西灣，落船行約 5 分鐘）",
            "time": "14:30 – 17:00",
            "price": "二人家庭 $560／三人 $780",
            "photo": "./official-photos/saiyuen-surviving-2026.jpg",
            "pos": "45% 40%",
        },
        {
            "num": "03", "district": "北角",
            "title": "《聖誕輕鬆玩》親子遊戲日",
            "date_pill": "12月30日（三）14:30 · 免費",
            "is_free": True,
            "summary": "假期尾聲嘅室內免費選擇：陀螺對戰（有陀螺借）、Switch 2、桌遊、繪本同小玩具區。唔使報名，即場入去玩；6 歲以下要家長陪。",
            "location": "北角電氣道 233 號城市中心商場 2 樓 7a8 室（炮台山站 B 出口約 5 分鐘）",
            "time": "12/30（三）14:30 – 17:00",
            "price": "免費（即場參加）",
            "photo": RC + "npac-xmas-playday-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "04", "district": "馬灣",
            "title": "挪亞方舟跨年觀星營",
            "date_pill": "12月31日 – 1月1日 · 要報名",
            "is_free": False,
            "summary": "除夕唔想逼市區：喺馬灣食海景晚餐、摸小動物、用 32 吋望遠鏡睇行星，紮營倒數再迎 2027 第一道晨光。3 歲或以上；每位送挪亞方舟門票，名額有限、額滿即止。",
            "location": "馬灣公園挪亞方舟及太陽館（荃灣／葵芳有巴士入馬灣）",
            "time": "12/31 18:00 – 1/1 09:30",
            "price": "每位 $1,600｜三人 $4,200",
            "photo": RC + "noahs-ark-nye-crop.jpg",
            "pos": "50% 40%",
        },
        {
            "num": "05", "district": "尖沙咀",
            "title": "海港城煙花觀賞專區",
            "date_pill": "12月31日（四）· 12/30 前半價",
            "is_free": False,
            "summary": "除夕夜海運大廈天台露天停車場開放做慈善觀賞區，居高睇維港跨年煙花，唔使喺海傍人逼人。Klook 訂票：12/30 或之前早鳥 $150，除夕當日 $300。",
            "location": "尖沙咀海港城海運大廈露天停車場（尖沙咀站 A1 出口約 10 分鐘）",
            "time": "12/31（四）晚上",
            "price": "早鳥 $150｜當日 $300",
            "photo": RC + "harbourcity-nycd-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "06", "district": "荃灣",
            "title": "荃新天地除夕倒數",
            "date_pill": "12月31日（四）21:30 · 會員換證",
            "is_free": False,
            "summary": "室內商場倒數，唔怕夜晚轉涼：晚安莉莉、ARVIN 曾傲棐、TELLER 同 DJ SimonGirl 輪流現場演出。S⁺ REWARDS 會員用 20 分喺 App 換入場證，一證一人，換完即止。",
            "location": "荃灣楊屋道 1 號荃新天地 1 期中庭（荃灣西站 D 出口）",
            "time": "12/31 21:30 – 1/1 00:15",
            "price": "會員 20 分換入場證",
            "photo": RC + "citywalk-nye-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "尖東",
            "title": "科學館地球科學工作坊",
            "date_pill": "1月3日起 6 日 · 即場參加",
            "is_free": False,
            "summary": "1 月新一輪 30 分鐘實驗工作坊：1/3《海洋危機》、1/16《深海「床」寶》、1/20 識岩石、1/23 DIY 空氣發射器。有常設展門票就即場免費玩，每節 24 人。",
            "location": "尖沙咀東香港科學館 1 樓地球科學廳（尖東站 P2 出口約 10 分鐘）",
            "time": "多數 14:30／15:30 兩節",
            "price": "常設展門票 $20／$10",
            "photo": "./official-photos/hkscm-earth-science-jan-2027.jpg",
            "pos": "40% 50%",
        },
        {
            "num": "08", "district": "大埔",
            "title": "嘉道理《動物全接觸》",
            "date_pill": "1月10日起 5 個星期日 · 即場登記",
            "is_free": False,
            "summary": "護理員帶住獲救嘅「動物大使」同小朋友近距離見面：11:30 本土哺乳動物、13:15 竹節蟲、14:15 蟒蛇、15:15 猛禽。每節 20 人，10:30 起喺接待處即場登記。",
            "location": "大埔林錦公路嘉道理農場暨植物園（大埔墟／太和站轉 64K 巴士）",
            "time": "1/10、1/17、2/7、2/14、2/21",
            "price": "每節 $40（另加入園費）",
            "photo": RC + "kfbg-animal-encounters-contain.jpg",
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
