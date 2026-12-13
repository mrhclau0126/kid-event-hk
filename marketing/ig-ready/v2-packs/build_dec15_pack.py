import hashlib
from pathlib import Path
import build_all_v2_packs as v2

PACK_DEC15 = {
    "slug": "dec15-xmas-free-highlights",
    "poster_eyebrow": "聖誕前夕精選 × 免費放電＆預約提醒 · 12/15",
    "poster_title": "8 大聖誕親子焦點 · 6 個免費",
    "poster_sub": "西營盤白雲彈床 × 太空館天台觀星 × 啟德氣球巡遊 × 遇見海洋",
    "outro_headline": "聖誕前夕 8 大親子精選<br/>6 個免費＋12/18 新展預售",
    "outro_sub": "西營盤彈床 · 太空館 · AIRSIDE · JCCAC · 水知園 · 流水響",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01",
            "district": "西營盤",
            "title": "西營盤海濱《片片雲海》白雲彈床",
            "date_pill": "即日至 2月28日 · 免費免預約",
            "is_free": True,
            "summary": "全新維港海濱免費親子地標！設全港首個公共戶外白雲充氣彈床「片片雲海」、嬉水嬉沙區同日落滑梯，玩完仲可去隔離中山紀念公園大草地野餐！記得帶襪仔上彈床！",
            "location": "西營盤海濱公園（西營盤站 A2 出口步行 10 分鐘）",
            "time": "平日 11:00–20:00｜週末假 10:00–21:00",
            "price": "免費入場（3–14歲・須穿襪・避開13/17時清潔）",
            "photo": "./official-photos/sai-ying-pun-waterfront-cloud-2026.jpg",
            "pos": "50% 62%",
        },
        {
            "num": "02",
            "district": "尖沙咀",
            "title": "香港太空館《冬日星空派對》觀星夜",
            "date_pill": "12月23日（三）限定 · 免費派籌",
            "is_free": True,
            "summary": "聖誕前夕一晚限定免費天文夜！館內設八大行星挑戰站同科學示範，仲可以上天台用專業望遠鏡觀星；離場順道喺海旁影「巨型雪花水晶球」光影匯演！",
            "location": "尖沙咀香港太空館展覽廳及天台（尖東站 J 出口）",
            "time": "12月23日 19:00–21:00（18:45 正門派免費證）",
            "price": "免費參加（天台觀星設 4 節・先到先得）",
            "photo": "./official-photos/hkspm-winter-star-party-2026.jpg",
            "pos": "50% 42%",
        },
        {
            "num": "03",
            "district": "啟德",
            "title": "AIRSIDE《抱緊暖烘烘 2026》聖誕市集",
            "date_pill": "12月17日起開鑼 · 免費室內",
            "is_free": True,
            "summary": "橫跨聖誕跨年嘅大型室內暖心手作市集！雲集本地毛織、親子繪本、節日手作飾品同甜品小店，同場順道影 Pixar 40 週年聖誕奇趣裝置，落雨凍天行足半日！",
            "location": "啟德 AIRSIDE 3 樓及 4 樓（啟德站 C 出口直達）",
            "time": "12/17–1/3 12:00–20:00（24/25/31 延至 22:00）",
            "price": "免費入場（全室內冷氣・歡迎一家大小及毛孩）",
            "photo": "./official-photos/airside-soho-market-christmas-2026.jpg",
            "pos": "50% 42%",
        },
        {
            "num": "04",
            "district": "石硤尾",
            "title": "JCCAC × LIFE MART 聖誕手作市集",
            "date_pill": "12/19–20 週末限定 · 免費入場",
            "is_free": True,
            "summary": "歷史建築賽馬會創意藝術中心變身週末尋寶聖誕市集！齊集原創手作檔、插畫師聯乘扭蛋區、古董相機即影即有及集點換禮品，更免費開放藝術家工作室同導賞團！",
            "location": "石硤尾 JCCAC 賽馬會創意藝術中心（石硤尾站 C 出口）",
            "time": "12月19至20日 13:00 – 19:00",
            "price": "免費入場逛市集及開放工作室（工作坊另收費）",
            "photo": "./official-photos/jccac-lifemart-christmas-2026.jpg",
            "pos": "50% 35%",
        },
        {
            "num": "05",
            "district": "天水圍",
            "title": "水務署《水知園》互動展＆填色坊",
            "date_pill": "至 12/31 · 免費 · 須官網預約",
            "is_free": True,
            "summary": "兩層高 720 平方米免費政府室內互動科學館！設 12 個展區、54 件多媒體互動遊戲、水幕劇場及 3D 影片，12 月底前同場有免費親子填色工作坊，記得提早官網預約！",
            "location": "天水圍天柏路 20 號水知園（輕鐵天湖站步行 5 分鐘）",
            "time": "10:00 – 18:00（逢星期三休館）",
            "price": "免費入場（必須提前於水知園官網預約時段）",
            "photo": "./official-photos/h2ope-centre-tsw-2026.jpg",
            "pos": "50% 45%",
        },
        {
            "num": "06",
            "district": "粉嶺",
            "title": "漁護署 流水響「落羽杉」聖誕導賞",
            "date_pill": "12/25–27 聖誕限定 · 免費參加",
            "is_free": True,
            "summary": "聖誕三日限定！生態導賞員喺「香港天空之鏡」流水響水塘沿途駐點解說冬季轉紅嘅落羽杉同水塘生態，環塘步道平坦易行，啱晒聖誕假期帶小朋友親親大自然！",
            "location": "粉嶺八仙嶺郊野公園流水響水塘（粉嶺站乘 52B 小巴）",
            "time": "12月25至27日 09:00 – 16:00",
            "price": "免費參加（無須報名・沿途定點導賞）",
            "photo": "./official-photos/afcd-laushuiheung-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07",
            "district": "啟德",
            "title": "啟德體育園 Merry Balloon 氣球市集",
            "date_pill": "12/18–27 開鑼 · 12/27 巡遊免費",
            "is_free": False,
            "summary": "雲集近 20 個超人氣 IP（Snoopy、海綿寶寶、LINE FRIENDS、麥兜等）！設 7 米高巨型滑梯、充氣彈床同逾 40 檔市集；12 月 27 日更有大型飛行氣球巡遊免費睇！",
            "location": "啟德體育園東營及美食海灣（啟德／宋皇臺站）",
            "time": "12/18–27 10:00–20:00（12/27 15:00 巡遊）",
            "price": "市集小童 $40／成人 $60（80cm 下＆巡遊免費）",
            "photo": "./official-photos/kaitak-balloon-1.jpg",
            "pos": "58% 48%",
        },
        {
            "num": "08",
            "district": "尖沙咀",
            "title": "香港科學館《遇見海洋》光影特展",
            "date_pill": "12/18 開展 · 7 日前預售門票",
            "is_free": False,
            "summary": "香港科學館首個沉浸式光影藝術科學展！結合古海洋學與數碼空間藝術探索神祕深海，票價已包常設展，全室內落雨照玩，參觀前 7 日起城市售票網預售！",
            "location": "尖沙咀東部香港科學館（尖東站 P2／紅磡站 D1）",
            "time": "12/18–4/14 10:00–21:00（週三至 19:00｜週四休）",
            "price": "學生／週三優惠 $15 起｜標準 $50（4 歲下免票）",
            "photo": "./official-photos/20261130-science-ocean.jpg",
            "pos": "50% 45%",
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
    verify_md5_unique(PACK_DEC15)
    logo_pil = v2.load_rgba_resized(v2.ROOT / "logo-transparent.png", 290)
    v2.build_pack(PACK_DEC15, logo_pil)
