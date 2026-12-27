import hashlib
import build_all_v2_packs as v2

RC = "./marketing/ig-ready/v2-packs/_remote_cache/"

PACK = {
    "slug": "dec28-newyear-week-new-finds",
    "poster_eyebrow": "12月28日 – 1月3日 · 元旦假期",
    "poster_title": "新年假期 8 個親子節目",
    "poster_sub": "3 個免費 × 2 個 12/31 得一日 × 1 個 12/31 截止",
    "outro_headline": "新年假期<br/>8 個親子節目，3 個免費",
    "outro_sub": "銅鑼灣 · 尖沙咀 · 中環 · 西沙 · 馬鞍山 · 全港戲院",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "銅鑼灣",
            "title": "皇室堡 BUCKET MAN 聖誕",
            "date_pill": "至12月29日 · 最後兩日 · 免費",
            "is_free": True,
            "summary": "本地動漫 BUCKET MAN 聖誕裝置擺到星期二就完。地下中庭有「選物所」賣 BUCKET MAN × 櫻桃小丸子聯乘精品，仲有爆谷補給站。全室內，行街順路影張相。",
            "location": "銅鑼灣皇室堡地下中庭（銅鑼灣站 E 出口）",
            "time": "10:00–22:00｜選物所 11:00–20:00",
            "price": "免費參觀",
            "photo": RC + "windsor-bucketman-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02", "district": "尖沙咀",
            "title": "藝術館《當下—香港藝術展》",
            "date_pill": "免費入場 · 星期四休館",
            "is_free": True,
            "summary": "19 位香港藝術家嘅繪畫、陶瓷、錄像同裝置，地下別館仲有開放式工作室，可以行入去睇藝術家點樣創作。全室內。12 月 31 日星期四休館，元旦開到夜晚 9 點。",
            "location": "尖沙咀梳士巴利道 10 號香港藝術館 2 樓",
            "time": "平日 10:00–18:00｜六日假期至 21:00",
            "price": "免費入場",
            "photo": "./official-photos/hkmoa-live-hk-art-2026.jpg",
            "pos": "72% 50%",
        },
        {
            "num": "03", "district": "西沙",
            "title": "紅樹林獨木舟生態導賞",
            "date_pill": "12月31日 13:00–17:00 · 要報名",
            "is_free": False,
            "summary": "除夕下晝一場：教練先教 45 分鐘基本划法，再帶隊划去深涌、榕樹澳一帶睇紅樹林。新手都玩得，6 歲或以上；名額 24 位，最少 4 人先開團，要先上網報名。",
            "location": "大埔西沙 GO PARK Aqua 集合",
            "time": "12/31（四）13:00 – 17:00",
            "price": "每位 $580（包教練同裝備）",
            "photo": "./official-photos/gopark-mangrove-kayak-2026.jpg",
            "pos": "60% 50%",
        },
        {
            "num": "04", "district": "全港戲院",
            "title": "《憤怒鳥大電影3》",
            "date_pill": "12月31日公映 · 粵語／英語版",
            "is_free": False,
            "summary": "憤怒鳥第三集除夕正式上映，有粵語版同英語版，部分戲院仲有 D-BOX 動感座位。元旦假期落雨或者轉涼，入戲院坐兩個鐘係一個選擇。票價同場次睇各戲院。",
            "location": "全港多區戲院",
            "time": "12/31（四）起，場次睇戲院",
            "price": "要買飛（票價睇戲院）",
            "photo": RC + "angrybirds3-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05", "district": "山頂 → 香港仔",
            "title": "綠色力量環島行 10 公里",
            "date_pill": "⏰ 12月31日截止報名",
            "is_free": False,
            "summary": "1 月 30 日舉行嘅慈善行山，今屆新增 10 公里路線：山頂道起步，行到香港仔郊野公園傷健樂園。屬籌款活動，要先上官網報名，額滿即止；12 月 31 日截止。",
            "location": "起點山頂道｜終點香港仔郊野公園",
            "time": "活動日 2027年1月30日（六）",
            "price": "籌款報名（金額睇官網）",
            "photo": RC + "greenpower-hike-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "06", "district": "銅鑼灣",
            "title": "第 60 屆工展會",
            "date_pill": "至1月4日 · 11:00–21:00",
            "is_free": False,
            "summary": "維園年度大型戶外展銷，過 900 個攤位，有美食區同舞台表演。門券 $10，官方寫明夜晚 7 點起免費入場。最後一日 1 月 4 日開到 20:00。露天場地，早晚記得著夠衫。",
            "location": "銅鑼灣維多利亞公園（天后站／銅鑼灣站）",
            "time": "11:00–21:00｜1/4 至 20:00",
            "price": "門券 $10｜19:00 起免費入場",
            "photo": RC + "hkbpe-60th-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "馬鞍山",
            "title": "新年一日森林營",
            "date_pill": "1月3日（日）· 4–8 歲 · 要報名",
            "is_free": False,
            "summary": "HK Forest Adventures 嘅新年森林營：小朋友自己入營 5 個鐘，喺山林爬石、探索、識新朋友，家長唔使陪。官網而家開放報名嘅係 1 月 3 日星期日一場。",
            "location": "馬鞍山大水坑森林營地（大水坑站）",
            "time": "1/3（日）10:00 – 15:00",
            "price": "每位 $980",
            "photo": RC + "hkfa-newyear-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "08", "district": "中環",
            "title": "聖約翰座堂新年感恩崇拜",
            "date_pill": "1月3日（日）16:00 茶聚 · 免費",
            "is_free": True,
            "summary": "喺過百年歷史嘅聖約翰座堂迎接新一年：下晝 4 點有茶聚，5 點開始晚禱崇拜，兩隊詩班領唱。廣東話進行，歡迎公眾帶埋親友出席，唔使報名。",
            "location": "中環花園道 4–8 號聖約翰座堂",
            "time": "1/3（日）16:00 茶聚｜17:00 崇拜",
            "price": "免費",
            "photo": RC + "stjohns-ny-contain.jpg",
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
