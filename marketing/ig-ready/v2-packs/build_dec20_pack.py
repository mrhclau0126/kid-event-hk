import hashlib
import build_all_v2_packs as v2

PACK_DEC20 = {
    "slug": "dec20-sun-highlight",
    "poster_eyebrow": "聽日星期日 · 12月20日",
    "poster_title": "星期日 8 個親子好去處",
    "poster_sub": "5 個免費免預約 × 故宮家庭日尾日 × 兩套合家歡劇場",
    "outro_headline": "12月20日星期日 8 個親子好去處<br/>5 個免費免預約",
    "outro_sub": "西九 · 沙田 · 啟德 · 半山 · 馬灣 · 屯門",
    "video_indices": [0, 1, 2, 3, 4, 5, 6, 7],
    "items": [
        {
            "num": "01", "district": "西九",
            "title": "M+《日常的奇妙時刻》繪本故事時間",
            "date_pill": "12月20日（日）· 免費即場參加",
            "is_free": True,
            "summary": "導師用繪本帶小朋友發掘日常用品背後嘅設計心思。全日 5 節，每節 20 分鐘：14:00、15:30、16:30 廣東話，14:30、16:00 英語，唔使預約，行過就坐低聽！",
            "location": "西九文化區 M+ 博物館（九龍站 C1／D1 步行約 10 分鐘）",
            "time": "12月20日（日）14:00 – 16:50",
            "price": "免費（無須預約）",
            "photo": "./official-photos/20261201-mplus-storytime.jpg",
            "pos": "60% 40%",
        },
        {
            "num": "02", "district": "沙田",
            "title": "文化博物館兒童探知館＋農村入廚樂",
            "date_pill": "逢星期六、日 · 免費免預約",
            "is_free": True,
            "summary": "全室內免費放電位：有米埔沼澤探索、模擬考古發掘同懷舊玩具展區，逢星期六日仲有《農村入廚樂》工作坊。部分工作坊名額先到先得，適合 4–10 歲。",
            "location": "沙田香港文化博物館地下（車公廟站 A 步行約 5 分鐘）",
            "time": "星期日 10:00 – 19:00",
            "price": "免費入場（無須預約）",
            "photo": "./official-photos/hkhm-childrens-discovery-2026.jpg",
            "pos": "50% 30%",
        },
        {
            "num": "03", "district": "啟德",
            "title": "啟航1331 彩色跑道＋海濱單車通道",
            "date_pill": "每日開放 · 免費",
            "is_free": True,
            "summary": "舊機場跑道變身彩色跑道園區，有退役飛機打卡位，平坦闊落，啱晒踩平衡車、滑板車同有輔助輪單車。啟德站 A 出口有免費穿梭巴士，戶外場地記得睇天氣。",
            "location": "啟德承豐道「啟航1331」（啟德站 A 轉免費穿梭巴士）",
            "time": "免費穿梭巴士 07:00 – 21:10",
            "price": "免費入場",
            "photo": "./official-photos/kaitak-runway1331-cycling-2026.jpg",
            "pos": "50% 60%",
        },
        {
            "num": "04", "district": "半山",
            "title": "佑寧堂《草地聖誕報佳音》",
            "date_pill": "12月20日（日）15:00 · 免費",
            "is_free": True,
            "summary": "喺半山教堂花園草地聽詩班同銅管四重奏現場奏唱聖誕頌歌，之後有免費輕食茶點。主辦建議著紅或綠色應節；戶外草地，出發前留意天氣。",
            "location": "中環半山堅尼地道 22A 佑寧堂（金鐘／中環站轉小巴）",
            "time": "12月20日（日）15:00 – 16:30",
            "price": "免費入場（無須預約）",
            "photo": "./official-photos/20261201-union-carols.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "05", "district": "馬灣",
            "title": "馬灣1868《點亮馬灣》冬日節慶",
            "date_pill": "即日至 1月3日 · 免費入場",
            "is_free": True,
            "summary": "海島彩繪村逾 70 間文創小店換上聖誕裝，有露天市集同戴聖誕帽嘅熊貓。海邊原創天燈每晚 18:00–21:00 亮燈，可以同隔籬挪亞方舟串成一日遊。",
            "location": "馬灣舊村「馬灣1868」（青衣／荃灣／葵芳站轉珀麗灣巴士）",
            "time": "天燈每晚 18:00 – 21:00 亮燈",
            "price": "免費入場（市集消費另計）",
            "photo": "./official-photos/mawan1868-light-up-2026.jpg",
            "pos": "50% 50%",
        },
        {
            "num": "06", "district": "西九",
            "title": "香港故宮《見．築．物》家庭日",
            "date_pill": "12月20日（日）尾日 · 門票 $35 起",
            "is_free": False,
            "summary": "三日家庭日嘅最後一日！憑當日展覽門票就可以玩攤位任務、睇劇場表演、畫面部彩繪同砌拼豆建築，大部分即場參加。全室內，6 歲或以下免票。",
            "location": "西九香港故宮文化博物館（九龍站 E4／E5 步行約 10–15 分鐘）",
            "time": "12月20日（日）10:00 – 18:00",
            "price": "成人 $70｜7–11 歲及學生 $35",
            "photo": "./official-photos/20261201-hkpm-familyday.jpg",
            "pos": "64% 50%",
        },
        {
            "num": "07", "district": "沙田",
            "title": "韓國 SSAK 劇團《幻想空間》偶戲",
            "date_pill": "12月20日（日）11:00／15:00 · 門票",
            "is_free": False,
            "summary": "愛丁堡藝穗節得獎嘅韓國無對白偶戲：用光影同戲偶講女孩遇上深海巨鯨嘅旅程，細路唔識字都睇得明。全長約 1 小時，門票喺城市售票網，買之前睇返餘票。",
            "location": "沙田大會堂文娛廳（沙田站 A3 經新城市廣場約 5 分鐘）",
            "time": "12月20日（日）11:00、15:00",
            "price": "標準票 $300（設家庭套票）",
            "photo": "./official-photos/20261201-lcsd-55434.jpg",
            "pos": "12% 50%",
        },
        {
            "num": "08", "district": "屯門",
            "title": "普劇場《Cinderella 聖誕奇緣》音樂劇",
            "date_pill": "12/20、24–27 · 門票 $145 起",
            "is_free": False,
            "summary": "原創合家歡聖誕音樂劇，全場小朋友一齊幫 Cinderella 搵返玻璃鞋，全長約 75 分鐘，適合 4 歲或以上。聽日有兩場，聖誕假 12/24–27 仲有多場日場。",
            "location": "屯門大會堂文娛廳（屯門站 B 步行約 5 分鐘）",
            "time": "12月20日（日）11:45、15:30",
            "price": "學生 $145–$160｜成人 $290–$320",
            "photo": "./official-photos/20261201-poptheatre-cinderella.jpg",
            "pos": "50% 25%",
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
    verify_md5_unique(PACK_DEC20)
    logo_pil = v2.load_rgba_resized(v2.ROOT / "logo-transparent.png", 290)
    v2.build_pack(PACK_DEC20, logo_pil)
