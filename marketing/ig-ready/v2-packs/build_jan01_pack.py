import hashlib
import build_all_v2_packs as v2

RC = "./marketing/ig-ready/v2-packs/_remote_cache/"

PACK = {
    "slug": "jan02-sat-free-museums-new-finds",
    "poster_eyebrow": "1月2日 · 星期六",
    "poster_title": "聽日星期六 8 個親子去處",
    "poster_sub": "5 個免費 × 5 個室內 × 尖沙咀一區 2 個免費展覽",
    "outro_headline": "聽日星期六<br/>8 個親子去處，5 個免費",
    "outro_sub": "尖沙咀 · 金鐘 · 西灣河 · 大埔 · 荃灣 · 中環 · 長洲",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "尖沙咀",
            "title": "恐龍化石展《見龍在田》",
            "date_pill": "免費入場 · 聽日開到 19:00",
            "is_free": True,
            "summary": "香港赤洲出土嘅恐龍骨骼化石全部展出，仲有徐氏亞洲暴龍骨骼化石、帶胚胎嘅恐龍蛋，合共 66 組展品。喺九龍公園入面嘅文物探知館，全室內，唔使預約。",
            "location": "尖沙咀九龍公園香港文物探知館（尖沙咀站 A1）",
            "time": "六日假期 10:00–19:00｜星期四休館",
            "price": "免費入場",
            "photo": RC + "amo-dino-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02", "district": "尖沙咀東",
            "title": "歷史博物館《廟語大嶼》",
            "date_pill": "免費參觀 · 至2月14日",
            "is_free": True,
            "summary": "用模型、三維打印同無人機高空影片，介紹 19 間大嶼山廟宇嘅建築同故事。喺歷史博物館一樓大堂，同恐龍展同一區，一日行得晒兩個。全室內。",
            "location": "尖沙咀漆咸道南 100 號香港歷史博物館",
            "time": "六日假期 10:00–19:00｜星期二休館",
            "price": "免費參觀",
            "photo": RC + "hkmh-lantau-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "03", "district": "金鐘",
            "title": "香港公園「藝趣坊」",
            "date_pill": "元旦新一期 · 免費入場",
            "is_free": True,
            "summary": "康文署新一期手工藝市集元旦開鑼：10 個攤位有布藝、編織同飾物，仲有即場人像素描同書法。喺茶具文物館外空地，行完可以順路去公園嘅兒童遊樂場。",
            "location": "金鐘香港公園茶具文物館外空地",
            "time": "逢星期六日及假期 12:00–18:00",
            "price": "免費入場（買嘢另計）",
            "photo": "./official-photos/20261230-hkpark-artscorner.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "04", "district": "西灣河",
            "title": "電影資料館《25 搜影禮》",
            "date_pill": "免費入場 · 開到 20:00",
            "is_free": True,
            "summary": "行入仿照菲林儲存庫嘅「片倉隧道」，睇修復人員用嘅真工具。仲有知專學生設計嘅遊戲，等小朋友玩住體驗搵菲林、修復菲林。全室內。",
            "location": "西灣河鯉景道 50 號香港電影資料館",
            "time": "10:00–20:00｜星期二休館",
            "price": "免費入場",
            "photo": RC + "hkfa-25a-contain.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05", "district": "大埔",
            "title": "香港鐵路博物館",
            "date_pill": "免費入場 · 10:00–18:00",
            "is_free": True,
            "summary": "1913 年建成嘅舊大埔墟火車站，而家係露天鐵路博物館，有舊火車頭同歷史車卡俾小朋友近距離睇。聽日乾爽啱行戶外，早晚涼記得帶外套。",
            "location": "大埔墟崇德街 13 號（太和站／大埔墟站）",
            "time": "10:00–18:00｜星期二休館",
            "price": "免費入場",
            "photo": "./official-photos/hk-railway-museum-taipo-2026.jpg",
            "pos": "50% 38%",
        },
        {
            "num": "06", "district": "荃灣",
            "title": "CHAT 六廠《手作半個鐘》",
            "date_pill": "週末 13:00–19:00 · 即場參加",
            "is_free": False,
            "summary": "南豐紗廠入面嘅即場手作：熱縮織嘜鎖匙扣、蠟染布袋、點點珠鑰匙扣等等。唔使經驗、唔使預約，每份 $40 至 $200。當日安排以現場為準。",
            "location": "荃灣南豐紗廠 CHAT 六廠（CHAT 客廳）",
            "time": "週末及公眾假期 13:00–19:00",
            "price": "每份 $40–$200",
            "photo": "./official-photos/20261228-chat-dropin-craft-2027.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "中環",
            "title": "海事博物館 模擬駕駛船橋",
            "date_pill": "逢星期六 · 要買門票",
            "is_free": False,
            "summary": "海事博物館逢星期六有「模擬駕駛船橋體驗」，小朋友可以試吓做船長。博物館喺中環 8 號碼頭，全室內。場次同名額以當日館方安排為準。",
            "location": "中環 8 號碼頭香港海事博物館",
            "time": "六日假期 10:00–19:00",
            "price": "要買門票（票價睇官網）",
            "photo": "./official-photos/hkmm-weekend-ship-simulator-2026.jpg",
            "pos": "60% 50%",
        },
        {
            "num": "08", "district": "長洲",
            "title": "《長洲偵探社》解謎遊",
            "date_pill": "要先預約 · 親子解謎",
            "is_free": False,
            "summary": "攞住任務書、地圖、望遠鏡同指南針，一家人喺長洲搵線索、解謎、儲平安包角色印章，完成可以換明信片。要先 WhatsApp 主辦叁三文化預約。",
            "location": "長洲（主辦：叁三文化）",
            "time": "預約時同主辦確認",
            "price": "收費向主辦查詢",
            "photo": RC + "cheungchau-detective-contain.jpg",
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
