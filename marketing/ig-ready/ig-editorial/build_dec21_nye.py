# 2026-12-21 IG editorial carousel (4 images, anti-spam spec: <=5 images, 0 @mention)
import os, inspect, hashlib
import build_ig_editorial as m

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dec21-nye-newyear")
os.makedirs(OUT, exist_ok=True)

src = inspect.getsource(m.build_cover).replace('cue_txt = "往右掃睇 5 個詳細時間地點 →"', 'cue_txt = cfg["cue"]')
exec(src, m.__dict__)

cover = {
    "photo": "official-photos/hk-nye-countdown-2027.jpg",
    "focus_y": 0.5,
    "top_badge": "12月31日・維港跨年煙花",
    "eyebrow": "今年加長到 15 分鐘，免費睇",
    "headline_lines": ["跨年到新年", "4 個免費親子節目"],
    "districts": "尖沙咀 · 灣仔 · 全港 14 區年宵",
    "cue": "往右掃睇另外 3 個 →",
}
items = [
    {"photo": "marketing/ig-ready/v2-packs/_remote_cache/hk-dragon-lion-2027-crop.jpg", "focus_y": 0.3,
     "district": "尖沙咀", "badge": "免費・唔使預約",
     "title": "元旦香港龍獅節：30 條龍 138 頭醒獅",
     "desc": "1 月 1 日開幕巡遊同武術匯演，1 月 2 日睇高樁醒獅比賽，兩日都有非遺工藝攤位。",
     "time": "1/1 12:00–18:00｜1/2 09:00–18:00",
     "venue": "尖沙咀香港文化中心露天廣場",
     "ig_handle": "2027 香港龍獅節"},
    {"photo": "official-photos/20261221-hk-cny-flower-market-2027.jpg", "focus_y": 0.6,
     "district": "全港 14 區", "badge": "免費入場",
     "title": "2027 農曆年宵市場",
     "desc": "維園、花墟、沙田、元朗、屯門等 14 個場地。帶細路去揀日頭或者傍晚早啲，人少啲好行。",
     "time": "1/31–2/6（至年初一清晨）",
     "venue": "維園、旺角花墟公園等 14 區場地",
     "ig_handle": "食環署年宵市場"},
    {"photo": "official-photos/20261221-hk-cny-fireworks-2027.jpg", "focus_y": 0.45,
     "district": "維港兩岸", "badge": "免費觀賞",
     "title": "年初二農曆新年煙花匯演",
     "desc": "政府已公布 2 月 7 日晚舉行，確實時間未公布。細路怕大聲可以預備耳罩。",
     "time": "2/7（年初二）晚，時間待公布",
     "venue": "尖沙咀、西九、中環及灣仔海濱",
     "ig_handle": "資料來源：政府新聞公報"},
]
seen = set()
for p in [cover["photo"]] + [i["photo"] for i in items]:
    h = hashlib.md5(open(os.path.join(m.ROOT, p), "rb").read()).hexdigest()
    assert h not in seen, "DUP " + p
    seen.add(h)
m.build_cover(cover, os.path.join(OUT, "01-cover.jpg"))
for i, it in enumerate(items, 1):
    m.build_event_slide(it, i, len(items), os.path.join(OUT, f"0{i+1}-slide.jpg"))
print("ok", os.listdir(OUT))
