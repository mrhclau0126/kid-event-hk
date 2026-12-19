import os
import json
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT_DIR = os.path.join(os.path.dirname(__file__), "dec20-sun-editorial")
os.makedirs(OUT_DIR, exist_ok=True)

W, H = 1080, 1350

FONT_BOLD = r"C:\Windows\Fonts\msjhbd.ttc"
FONT_REG = r"C:\Windows\Fonts\msjh.ttc"

def font(size, bold=True):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)

def cover_crop(img, tw, th, focus_y=0.45):
    iw, ih = img.size
    scale = max(tw / iw, th / ih)
    nw, nh = int(round(iw * scale)), int(round(ih * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    left = max(0, (nw - tw) // 2)
    top = int(round((nh - th) * focus_y))
    top = max(0, min(nh - th, top))
    return resized.crop((left, top, left + tw, top + th))

def add_vertical_gradient(img, y_start, y_end, color=(16, 13, 11), max_alpha=235):
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    px = overlay.load()
    span = max(1, y_end - y_start)
    for y in range(max(0, y_start), min(img.height, img.height)):
        if y < y_end:
            t = (y - y_start) / span
            # smooth ease-in curve
            a = int(max_alpha * (t ** 1.55))
        else:
            a = max_alpha
        for x in range(img.width):
            px[x, y] = (color[0], color[1], color[2], a)
    return Image.alpha_composite(img.convert("RGBA"), overlay)

def add_top_scrim(img, height=190, max_alpha=115):
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    px = overlay.load()
    for y in range(0, min(height, img.height)):
        t = 1.0 - (y / height)
        a = int(max_alpha * (t ** 1.6))
        for x in range(img.width):
            px[x, y] = (14, 12, 10, a)
    return Image.alpha_composite(img.convert("RGBA"), overlay)

def draw_pill(draw, x, y, text, fnt, bg_rgba, fg_rgb, pad_x=22, pad_y=11, border_rgba=None):
    bbox = draw.textbbox((0, 0), text, font=fnt)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    pw = tw + pad_x * 2
    ph = th + pad_y * 2
    draw.rounded_rectangle(
        [x, y, x + pw, y + ph],
        radius=ph // 2,
        fill=bg_rgba,
        outline=border_rgba,
        width=2 if border_rgba else 0,
    )
    draw.text((x + pad_x - bbox[0], y + pad_y - bbox[1]), text, font=fnt, fill=fg_rgb)
    return pw, ph

import re

def wrap_text(draw, text, fnt, max_width):
    # Tokenize keeping English words, numbers, and attached closing punctuation atomic
    raw_tokens = re.findall(r'[A-Za-z0-9.\-+/_]+|.', text)
    tokens = []
    for tok in raw_tokens:
        if tokens and tok in '》」』）)！？。，、：:!?,.;':
            tokens[-1] += tok
        else:
            tokens.append(tok)
    lines = []
    cur = ""
    for tok in tokens:
        test = (cur + tok).lstrip() if not cur else cur + tok
        w = draw.textbbox((0, 0), test, font=fnt)[2]
        if w <= max_width or not cur:
            cur = test
        else:
            lines.append(cur.rstrip())
            cur = tok.lstrip()
    if cur:
        lines.append(cur.rstrip())
    return lines

def build_cover(cfg, out_path):
    raw = Image.open(os.path.join(ROOT, cfg["photo"])).convert("RGB")
    base = cover_crop(raw, W, H, focus_y=cfg.get("focus_y", 0.48))
    img = add_top_scrim(base, height=220, max_alpha=120)
    img = add_vertical_gradient(img, y_start=620, y_end=1180, color=(15, 12, 10), max_alpha=240)
    draw = ImageDraw.Draw(img, "RGBA")

    # Top bar pills
    draw_pill(
        draw, 56, 56, cfg["top_badge"], font(28, True),
        bg_rgba=(214, 113, 62, 238), fg_rgb=(255, 252, 247), pad_x=24, pad_y=12
    )
    brand_txt = "GO KIDS HK"
    bf = font(24, True)
    bw = draw.textbbox((0, 0), brand_txt, font=bf)[2] + 40
    draw_pill(
        draw, W - 56 - bw, 58, brand_txt, bf,
        bg_rgba=(20, 17, 15, 165), fg_rgb=(250, 245, 238),
        pad_x=20, pad_y=11, border_rgba=(255, 255, 255, 70)
    )

    # Bottom editorial typography block
    eyebrow_f = font(36, True)
    h1_f = font(84, True)
    sub_f = font(30, False)

    # Eyebrow
    draw.text((60, 845), cfg["eyebrow"], font=eyebrow_f, fill=(246, 200, 118))

    # Big 2-line headline (readable even at tiny 3-col IG grid thumbnail!)
    y = 908
    for line in cfg["headline_lines"]:
        # subtle drop shadow for crispness
        draw.text((62, y + 3), line, font=h1_f, fill=(0, 0, 0, 150))
        draw.text((60, y), line, font=h1_f, fill=(255, 253, 248))
        y += 104

    # Accent divider bar
    draw.rounded_rectangle([60, y + 14, 148, y + 22], radius=4, fill=(235, 134, 78, 255))

    # Bottom district + swipe cue
    draw.text((60, y + 46), cfg["districts"], font=sub_f, fill=(235, 228, 220))
    cue_f = font(26, True)
    cue_txt = "往右掃睇 5 個詳細時間地點 →"
    draw.text((60, H - 86), cue_txt, font=cue_f, fill=(246, 200, 118))

    img.convert("RGB").save(out_path, "JPEG", quality=93, optimize=True)

def build_event_slide(item, idx, total, out_path):
    raw = Image.open(os.path.join(ROOT, item["photo"])).convert("RGB")
    photo_h = 840
    top_photo = cover_crop(raw, W, photo_h, focus_y=item.get("focus_y", 0.42))

    canvas = Image.new("RGBA", (W, H), (24, 21, 19, 255))
    canvas.paste(top_photo.convert("RGBA"), (0, 0))

    # Top scrim + smooth fade into editorial bottom panel
    canvas = add_top_scrim(canvas, height=170, max_alpha=105)
    canvas = add_vertical_gradient(canvas, y_start=650, y_end=840, color=(24, 21, 19), max_alpha=255)
    draw = ImageDraw.Draw(canvas, "RGBA")

    # Top-left index + district pill
    draw_pill(
        draw, 52, 48, f"0{idx} / {item['district']}", font(28, True),
        bg_rgba=(20, 17, 15, 185), fg_rgb=(255, 252, 247),
        pad_x=22, pad_y=11, border_rgba=(255, 255, 255, 65)
    )
    # Top-right free/walk-in badge
    badge_txt = item["badge"]
    bf = font(26, True)
    bw = draw.textbbox((0, 0), badge_txt, font=bf)[2] + 44
    draw_pill(
        draw, W - 52 - bw, 48, badge_txt, bf,
        bg_rgba=(42, 132, 88, 235), fg_rgb=(255, 255, 255), pad_x=22, pad_y=11
    )

    # Bottom editorial info panel (y = 855 .. 1300)
    title_f = font(48, True)
    body_f = font(30, False)
    meta_f = font(27, True)
    tag_f = font(25, False)

    title_lines = wrap_text(draw, item["title"], title_f, W - 112)[:2]
    y = 852
    for ln in title_lines:
        draw.text((56, y), ln, font=title_f, fill=(255, 252, 247))
        y += 62

    y += 14
    body_lines = wrap_text(draw, item["desc"], body_f, W - 112)[:2]
    for ln in body_lines:
        draw.text((56, y), ln, font=body_f, fill=(214, 206, 198))
        y += 44

    # Clean info divider
    div_y = 1132
    draw.line([(56, div_y), (W - 56, div_y)], fill=(255, 255, 255, 34), width=2)

    # Time & Location rows
    draw.text((56, div_y + 24), f"時間｜{item['time']}", font=meta_f, fill=(246, 200, 118))
    draw.text((56, div_y + 68), f"地點｜{item['venue']}", font=meta_f, fill=(242, 237, 230))

    # Footer bar: organizer IG handle + page counter + GO KIDS HK
    draw.text((56, H - 72), item["ig_handle"], font=tag_f, fill=(165, 158, 150))
    foot_right = f"GO KIDS HK · {idx + 1}/{total + 1}"
    rw = draw.textbbox((0, 0), foot_right, font=tag_f)[2]
    draw.text((W - 56 - rw, H - 72), foot_right, font=tag_f, fill=(165, 158, 150))

    canvas.convert("RGB").save(out_path, "JPEG", quality=93, optimize=True)

def main():
    cover = {
        "photo": "official-photos/westk-xmas-1.jpg",
        "focus_y": 0.45,
        "top_badge": "12月20日（日）免費即去",
        "eyebrow": "聽日星期日帶小朋友去邊？",
        "headline_lines": ["5 個免費唔使預約", "香港聖誕親子好去處"],
        "districts": "西九 · 中環 · 尖沙咀（全部實景・即場入場）",
    }
    items = [
        {
            "photo": "official-photos/20261201-mplus-imagination.jpg",
            "focus_y": 0.42,
            "district": "西九文化區",
            "badge": "免費・唔使預約",
            "title": "M+ 巨型軟積木《幻想遊樂園》",
            "desc": "小朋友喺博物館室內自由砌巨型藍色軟積木，落雨都照玩得，每節最多 15 位兒童即場排隊。",
            "time": "12/20（日）14:00–16:45（每日 4 節）",
            "venue": "西九 M+ 博物館會堂（九龍站步行約 10 分鐘）",
            "ig_handle": "@mplusmuseum",
        },
        {
            "photo": "official-photos/mplus-unusual-drawing-2026.jpg",
            "focus_y": 0.45,
            "district": "西九文化區",
            "badge": "免費・室內放電",
            "title": "M+《畫畫不尋常》日常物品巨畫創作",
            "desc": "用牙刷、掃把等日常工具喺巨型畫紙自由創作，零預約壓力，玩完軟積木順路連玩兩場！",
            "time": "12/20（日）14:00–17:00",
            "venue": "西九 M+ 博物館工作室 2",
            "ig_handle": "@mplusmuseum",
        },
        {
            "photo": "official-photos/taikwun-little-circus-2026.jpg",
            "focus_y": 0.35,
            "district": "中環",
            "badge": "免費入場",
            "title": "大館 12 米聖誕樹＋馬戲季打卡",
            "desc": "免費行古蹟檢閱廣場影 12 米聖誕樹；同場《小馬戲大挑戰》體驗另收費 $40 起並須預約。",
            "time": "12/20（日）08:00–23:00（馬戲季 12:00–18:00）",
            "venue": "中環荷李活道 10 號大館檢閱廣場",
            "ig_handle": "@taikwun.hk",
        },
        {
            "photo": "official-photos/harbourcity-cloverwood-2026.jpg",
            "focus_y": 0.32,
            "district": "尖沙咀",
            "badge": "免費打卡",
            "title": "海港城 × b.wing 森林聖誕小鎮",
            "desc": "森林小精靈聖誕裝置配互動打卡位，室內暖笠笠唔怕吹風，海港城另一邊（LCX）仲有 Pingu 小鎮。",
            "time": "即日起至 1/3　10:00–22:00",
            "venue": "尖沙咀海港城港威商場大堂 II",
            "ig_handle": "@harbourcity",
        },
        {
            "photo": "official-photos/westk-xmas-1.jpg",
            "focus_y": 0.45,
            "district": "西九海濱",
            "badge": "免費入場",
            "title": "西九聖誕小鎮 20 米維港巨樹＋市集",
            "desc": "喺大草坪放電再行海濱睇維港夕陽同 20 米巨型聖誕樹，週末午後開始有聖誕市集。",
            "time": "12/20（日）12:00–23:00（週末市集 14:00 起）",
            "venue": "西九文化區藝術公園海濱草坪",
            "ig_handle": "@westk.hk",
        },
    ]

    build_cover(cover, os.path.join(OUT_DIR, "01-cover.jpg"))
    for i, it in enumerate(items, 1):
        build_event_slide(it, i, len(items), os.path.join(OUT_DIR, f"0{i+1}-{it['district']}.jpg"))

    print("Generated 6 editorial IG slides in:", OUT_DIR)
    for fn in sorted(os.listdir(OUT_DIR)):
        p = os.path.join(OUT_DIR, fn)
        print(f"  {fn} ({os.path.getsize(p)//1024}KB)")

if __name__ == "__main__":
    main()
