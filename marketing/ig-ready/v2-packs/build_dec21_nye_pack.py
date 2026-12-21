import hashlib
import build_all_v2_packs as v2

PACK = {
    "slug": "dec21-nye-newyear-new-finds",
    "poster_eyebrow": "今朝新上架 · 12月27日至2月7日",
    "poster_title": "跨年到新年 8 個親子節目",
    "poster_sub": "6 個免費 × 跨年倒數煙花 × 元旦龍獅節 × 年宵花市",
    "outro_headline": "跨年到新年 8 個親子節目<br/>6 個免費，而家記低",
    "outro_sub": "粉嶺 · 尖沙咀 · 灣仔 · 啟德 · 全港 14 區花市",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "粉嶺",
            "title": "《SOUL CHRISTMAS》聖誕市集",
            "date_pill": "12月27日（日）· 免費",
            "is_free": True,
            "summary": "粉嶺教會辦嘅社區聖誕市集：小朋友繪畫區、迷宮探險、過百本繪本任睇、沙畫體驗，仲有爆旋陀螺公開賽同手作檔。免費入場，粉嶺站行約 10 分鐘。",
            "location": "粉嶺璧峰路 4 號九龍五旬節會粉嶺堂（粉嶺站 C 出口）",
            "time": "12/27（日）13:00 – 15:30",
            "price": "免費入場（無須預約）",
            "photo": "./marketing/ig-ready/v2-packs/_remote_cache/pchurch-soul-christmas-crop.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "02", "district": "維港兩岸",
            "title": "《2027 香港跨年倒數》煙花匯演",
            "date_pill": "12月31日深夜 · 免費",
            "is_free": True,
            "summary": "旅發局今年將倒數煙花加長到 15 分鐘，23 艘躉船橫跨 1.3 公里海面，有孔雀開屏、蝴蝶造型煙花。8 個官方觀賞點有同步音響；夜晚海邊凍，同小朋友著夠衫、早啲到。",
            "location": "尖沙咀文化中心海濱、星光大道、西九、中環及灣仔海濱",
            "time": "12/31 23:00 起｜1/1 00:00 煙花 15 分鐘",
            "price": "免費觀賞（建議搭港鐵）",
            "photo": "./official-photos/hk-nye-countdown-2027.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "03", "district": "尖沙咀・灣仔",
            "title": "2027 香港龍獅節暨世界龍獅日",
            "date_pill": "1月1–2日 · 免費",
            "is_free": True,
            "summary": "元旦日頭嘅免費節目：1 月 1 日有 30 條龍、138 頭醒獅開幕巡遊同武術匯演；1 月 2 日睇高樁醒獅比賽。兩日都有非遺工藝互動攤位，戶外場地。",
            "location": "尖沙咀香港文化中心露天廣場（1/1 16:00 另有金紫荊廣場匯演）",
            "time": "1/1 12:00 – 18:00｜1/2 09:00 – 18:00",
            "price": "免費入場（無須預約）",
            "photo": "./marketing/ig-ready/v2-packs/_remote_cache/hk-dragon-lion-2027-crop.jpg",
            "pos": "50% 0%",
        },
        {
            "num": "04", "district": "尖沙咀",
            "title": "科學館 1 月親子科學工作坊",
            "date_pill": "1月2日起 · $10 起",
            "is_free": False,
            "summary": "憑常設展門票即場玩：自然實驗室有蝴蝶、蝙蝠、鯨豚主題，地球科學廳有岩石同 DIY 空氣發射器。每節名額有限，先到先得；逢星期三常設展免費。",
            "location": "尖沙咀東香港科學館（尖東站 P2 出口步行約 10 分鐘）",
            "time": "指定日子 14:00 – 16:00（各主題日期見官網）",
            "price": "常設展門票 $20／優惠 $10",
            "photo": "./official-photos/hkscm-biodiversity-jan-2027.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05", "district": "尖沙咀",
            "title": "《遇見海洋》免費繪本故事劇場",
            "date_pill": "1月6日（三）· 免費",
            "is_free": True,
            "summary": "跟綠海龜祖母米亞同摩樂去太平洋歷險嘅繪本故事劇場，由科學館同海事博物館合辦。星期三常設展都免費，聽完故事可以順便行展廳；座位先到先得。",
            "location": "香港科學館地下示範劇場",
            "time": "1/6（三）15:30 及 16:30（每場 30 分鐘）",
            "price": "免費即場參加",
            "photo": "./official-photos/hkscm-mya-mora-ocean-2027.jpg",
            "pos": "50% 45%",
        },
        {
            "num": "06", "district": "啟德",
            "title": "Tiny Steam Factory 巴士模型工作坊",
            "date_pill": "即日至 3月31日 · 須預約",
            "is_free": False,
            "summary": "微影 × 九巴嘅 STEAM 工作坊：小朋友自己設計車身、操控機械臂或者親手組裝巴士模型，完成有紀念駕駛執照同證書。啱 6 歲或以上，全室內，場次要網上預約。",
            "location": "啟德體育園啟德零售館 2 三樓（宋皇臺站 D 出口）",
            "time": "每日開放（場次須預先網上預約）",
            "price": "工作坊 $238 – $278",
            "photo": "./marketing/ig-ready/v2-packs/_remote_cache/tiny-steam-factory-crop.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "07", "district": "全港 14 區",
            "title": "2027 農曆年宵市場",
            "date_pill": "1月31日至2月6日 · 免費",
            "is_free": True,
            "summary": "食環署年宵市場今年 14 個場地，維園、花墟、沙田源禾、元朗、屯門都有。帶細路去建議揀日頭或者傍晚早啲，避開深夜人潮；開放時間以食環署公布為準。",
            "location": "維園、旺角花墟公園、沙田源禾遊樂場等 14 區場地",
            "time": "一連 7 日至年初一清晨",
            "price": "免費入場",
            "photo": "./official-photos/20261221-hk-cny-flower-market-2027.jpg",
            "pos": "50% 60%",
        },
        {
            "num": "08", "district": "維港兩岸",
            "title": "農曆新年煙花匯演（年初二）",
            "date_pill": "2月7日（年初二）· 免費",
            "is_free": True,
            "summary": "政府已公布年初二煙花喺 2 月 7 日晚舉行，確實時間同交通安排未公布，我哋會跟進更新。細路怕大聲可以預備耳罩。",
            "location": "尖沙咀海濱、西九、中環及灣仔海濱",
            "time": "2/7 晚（時間待官方公布）",
            "price": "免費觀賞",
            "photo": "./official-photos/20261221-hk-cny-fireworks-2027.jpg",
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
    verify_md5_unique(PACK)
    logo_pil = v2.load_rgba_resized(v2.ROOT / "logo-transparent.png", 290)
    v2.build_pack(PACK, logo_pil)
