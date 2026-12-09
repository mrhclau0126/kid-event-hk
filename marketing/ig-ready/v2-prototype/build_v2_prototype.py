import base64
import math
import os
import subprocess
import tempfile
from pathlib import Path

import cv2
import imageio_ffmpeg
import numpy as np
from PIL import Image

ROOT = Path(r"C:\Users\info\HKmisting Dropbox\lau gilbert\已傳送的檔案\kid event hk")
OUT_DIR = ROOT / "marketing" / "ig-ready" / "v2-prototype"
OUT_DIR.mkdir(parents=True, exist_ok=True)
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

W, H = 1080, 1350
FPS = 30


def to_data_uri(path: Path) -> str:
    ext = path.suffix.lower().lstrip(".")
    mime = "image/jpeg" if ext in ("jpg", "jpeg") else "image/png"
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


LOGO_URI = to_data_uri(ROOT / "logo-transparent.png")
MASCOT_FILES = {
    "ticket": ROOT / "mascot-limited.png",
    "weekend": ROOT / "mascot-weekend.png",
    "calendar": ROOT / "mascot-calendar.png",
}

SVG_PIN = (
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/>'
    '<circle cx="12" cy="10" r="2.5"/></svg>'
)
SVG_CLOCK = (
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>'
)
SVG_TICKET = (
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" '
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1a2 2 0 0 0 0 4v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a2 2 0 0 0 0-4V9z"/>'
    '<line x1="9" y1="7" x2="9" y2="17"/></svg>'
)

SCENES = [
    {
        "slug": "01-shatin-pony",
        "num": "01",
        "date_pill": "2026年12月12日（六）限定一日",
        "pill_bg": "#E04F33",
        "district": "沙田",
        "title": "賽前嘉年華 親親雪特蘭小馬",
        "summary": "只得星期六一日！沙田馬場變身大型親子樂園，小朋友可親親雪特蘭小馬、玩充氣彈床同 8 大馬匹工作坊，沙田站設免費接駁巴直達，玩足半日！",
        "location": "沙田馬場公眾席（沙田站 A4 出口免費接駁巴）",
        "time": "13:00 – 17:30",
        "price": "門票 $198（3 歲以下免費 · 須網上預購）",
        "badge_text": "門票",
        "badge_color": "#E04F33",
        "photo": ROOT / "official-photos" / "hkjc-pre-hkir-carnival-2026.jpg",
        "photo_pos": "50% 25%",
        "mascot": "ticket",
        "pan_start": (0.50, 0.44, 1.04),
        "pan_end": (0.50, 0.48, 1.15),
    },
    {
        "slug": "02-carboot-market",
        "num": "02",
        "date_pill": "2026年12月11日至13日（首週末）",
        "pill_bg": "#1F8A5B",
        "district": "尖沙咀",
        "title": "中港城 車尾箱聖誕市集",
        "summary": "今年以「START FROM ZERO」打造海濱＋室內雙區聖誕市集！超過百檔本地手作、特色小食同復古車尾箱打卡位，免費入場又唔怕凍，逛完仲可以睇維港海景！",
        "location": "中港城海豚池平台花園及 2 樓室內",
        "time": "14:00 – 21:00",
        "price": "免費入場",
        "badge_text": "免費",
        "badge_color": "#1F8A5B",
        "photo": ROOT / "official-photos" / "social-56aaca0c5d63.jpg",
        "photo_pos": "50% 34%",
        "mascot": "weekend",
        "pan_start": (0.50, 0.38, 1.00),
        "pan_end": (0.50, 0.42, 1.08),
    },
    {
        "slug": "03-repulsebay-market",
        "num": "03",
        "date_pill": "2026年12月12日至13日 · 19日至20日",
        "pill_bg": "#1F8A5B",
        "district": "淺水灣",
        "title": "影灣園 9 米海濱聖誕市集",
        "summary": "港島南最有歐陸氣氛嘅海濱市集！必睇高達 9 米巨型聖誕樹，同場仲有節慶美饌、生活精品同浪漫飄雪時刻，影完家庭聖誕相仲可以落淺水灣沙灘行個圈！",
        "location": "淺水灣道 109 號影灣園棕櫚庭、馥林",
        "time": "11:00 – 18:00",
        "price": "免費入場",
        "badge_text": "免費",
        "badge_color": "#1F8A5B",
        "photo": ROOT / "official-photos" / "repulsebay-xmasmarket-1.jpg",
        "photo_pos": "50% 30%",
        "mascot": "calendar",
        "pan_start": (0.46, 0.42, 1.04),
        "pan_end": (0.54, 0.46, 1.15),
    },
]


def render_html_to_png(html: str, out_png: Path, transparent: bool = False) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tf:
        tf.write(html)
        html_path = Path(tf.name)
    try:
        cmd = [
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--hide-scrollbars",
            "--run-all-compositor-stages-before-draw",
            "--virtual-time-budget=1200",
            f"--window-size={W},{H}",
            "--force-device-scale-factor=1",
            f"--screenshot={out_png}",
        ]
        if transparent:
            cmd.append("--default-background-color=00000000")
        cmd.append(html_path.as_uri())
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally:
        html_path.unlink(missing_ok=True)


def build_card_html(scene: dict, overlay_only: bool = False, include_static_mascot: bool = True) -> str:
    photo_uri = to_data_uri(scene["photo"])
    mascot_uri = to_data_uri(MASCOT_FILES[scene["mascot"]])
    bg_css = "background: transparent;" if overlay_only else "background: #12161D;"

    photo_block = ""
    if not overlay_only:
        photo_block = f"""
        <div class="photo-wrap">
          <img class="hero-photo" src="{photo_uri}" style="object-position: {scene['photo_pos']};" />
        </div>
        """

    mascot_html = ""
    if include_static_mascot and not overlay_only:
        mascot_html = f'<img class="corner-mascot" src="{mascot_uri}" />'

    return f"""<!doctype html>
<html lang="zh-HK">
<head>
<meta charset="utf-8" />
<style>
  :root {{
    --surface: #12161D;
    --ink: #FAF8F4;
    --ink-soft: #E5E1D8;
    --ink-muted: #B8C0CC;
    --amber: #FFB82E;
    --pill-bg: {scene['pill_bg']};
    --badge-bg: {scene['badge_color']};
    --border: rgba(255, 255, 255, 0.14);
  }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: {W}px;
    height: {H}px;
    overflow: hidden;
    {bg_css}
    font-family: "Noto Sans HK", "Noto Sans TC", "Microsoft JhengHei", sans-serif;
    -webkit-font-smoothing: antialiased;
  }}
  .canvas {{
    position: relative;
    width: {W}px;
    height: {H}px;
    overflow: hidden;
  }}
  .photo-wrap {{
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 760px;
    overflow: hidden;
  }}
  .hero-photo {{
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }}
  /* Top scrim for brand readability */
  .top-scrim {{
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 180px;
    background: linear-gradient(180deg, rgba(12, 16, 22, 0.68) 0%, rgba(12, 16, 22, 0) 100%);
    pointer-events: none;
  }}
  /* Smooth editorial transition from photo into solid dark text zone */
  .editorial-backdrop {{
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 830px;
    background: linear-gradient(
      180deg,
      rgba(18, 22, 29, 0) 0%,
      rgba(18, 22, 29, 0.45) 14%,
      rgba(18, 22, 29, 0.94) 29%,
      #12161D 38%,
      #12161D 100%
    );
  }}
  .top-bar {{
    position: absolute;
    top: 40px;
    left: 44px;
    right: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    z-index: 10;
  }}
  .brand-chip {{
    display: inline-flex;
    align-items: center;
    gap: 12px;
    padding: 8px 18px 8px 12px;
    border-radius: 999px;
    background: rgba(18, 22, 29, 0.78);
    border: 1px solid rgba(255, 255, 255, 0.18);
  }}
  .brand-chip img {{
    width: 44px;
    height: 44px;
    object-fit: contain;
  }}
  .brand-text {{
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--ink);
  }}
  .status-pill {{
    padding: 10px 22px;
    border-radius: 999px;
    background: var(--badge-bg);
    color: #FFFFFF;
    font-size: 23px;
    font-weight: 800;
    letter-spacing: 0.04em;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  }}
  .content {{
    position: absolute;
    left: 52px;
    right: 52px;
    bottom: 42px;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }}
  .num-row {{
    font-size: 64px;
    font-weight: 900;
    line-height: 1;
    color: var(--amber);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    margin-bottom: 14px;
    text-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
  }}
  .date-pill {{
    display: inline-block;
    padding: 10px 26px;
    border-radius: 10px;
    background: var(--pill-bg);
    color: #FFFFFF;
    font-size: 27px;
    font-weight: 800;
    letter-spacing: 0.02em;
    margin-bottom: 20px;
    font-variant-numeric: tabular-nums;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  }}
  .title {{
    font-size: 46px;
    font-weight: 900;
    line-height: 1.2;
    color: var(--ink);
    letter-spacing: -0.015em;
    margin-bottom: 20px;
  }}
  .title .dist {{
    color: var(--amber);
  }}
  .title .sep {{
    color: rgba(255, 255, 255, 0.45);
    margin: 0 10px;
    font-weight: 400;
  }}
  .summary {{
    font-size: 27px;
    font-weight: 500;
    line-height: 1.56;
    color: var(--ink-soft);
    text-align: left;
    width: 100%;
    margin-bottom: 28px;
  }}
  .meta-box {{
    width: 100%;
    border-top: 1px solid var(--border);
    padding-top: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    text-align: left;
  }}
  .meta-row {{
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 23px;
    font-weight: 600;
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }}
  .meta-split {{
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 28px;
  }}
  .meta-item {{
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }}
  .meta-icon {{
    color: var(--amber);
    display: inline-flex;
    flex-shrink: 0;
  }}
  .footer-strip {{
    width: 100%;
    margin-top: 22px;
    padding-top: 14px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 20px;
    color: rgba(250, 248, 244, 0.62);
    font-weight: 600;
  }}
  .footer-url {{
    color: var(--amber);
    font-weight: 800;
    letter-spacing: 0.02em;
  }}
  .corner-mascot {{
    position: absolute;
    right: 36px;
    top: 520px;
    width: 138px;
    height: auto;
    z-index: 12;
    filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.45));
    transform: rotate(6deg);
  }}
</style>
</head>
<body>
  <div class="canvas">
    {photo_block}
    <div class="top-scrim"></div>
    <div class="editorial-backdrop"></div>
    <div class="top-bar">
      <div class="brand-chip">
        <img src="{LOGO_URI}" />
        <span class="brand-text">GO KIDS HK</span>
      </div>
      <div class="status-pill">{scene['badge_text']}</div>
    </div>
    {mascot_html}
    <div class="content">
      <div class="num-row">{scene['num']}</div>
      <div class="date-pill">{scene['date_pill']}</div>
      <div class="title"><span class="dist">{scene['district']}</span><span class="sep">|</span>{scene['title']}</div>
      <div class="summary">{scene['summary']}</div>
      <div class="meta-box">
        <div class="meta-row">
          <span class="meta-icon">{SVG_PIN}</span>
          <span>{scene['location']}</span>
        </div>
        <div class="meta-row meta-split">
          <span class="meta-item"><span class="meta-icon">{SVG_CLOCK}</span><span>{scene['time']}</span></span>
          <span class="meta-item"><span class="meta-icon">{SVG_TICKET}</span><span>{scene['price']}</span></span>
        </div>
      </div>
      <div class="footer-strip">
        <span>輕鬆計劃，把時間留給孩子。</span>
        <span class="footer-url">GoKids-hk.com</span>
      </div>
    </div>
  </div>
</body>
</html>
"""


def build_outro_html() -> str:
    return f"""<!doctype html>
<html lang="zh-HK">
<head>
<meta charset="utf-8" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: {W}px;
    height: {H}px;
    overflow: hidden;
    background: radial-gradient(circle at 50% 34%, #1F3B2E 0%, #12161D 76%);
    font-family: "Noto Sans HK", "Noto Sans TC", "Microsoft JhengHei", sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    color: #FAF8F4;
  }}
  .kicker {{
    font-size: 26px;
    font-weight: 800;
    color: #FFB82E;
    letter-spacing: 0.14em;
    margin-bottom: 18px;
  }}
  .headline {{
    font-size: 56px;
    font-weight: 900;
    line-height: 1.24;
    margin-bottom: 24px;
    margin-top: 240px;
  }}
  .sub {{
    font-size: 30px;
    font-weight: 600;
    color: #E5E1D8;
    margin-bottom: 44px;
  }}
  .url-pill {{
    display: inline-block;
    padding: 18px 46px;
    border-radius: 999px;
    background: #FFB82E;
    color: #12161D;
    font-size: 36px;
    font-weight: 900;
    letter-spacing: 0.03em;
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
    margin-bottom: 30px;
  }}
  .tagline {{
    font-size: 26px;
    font-weight: 600;
    color: rgba(250, 248, 244, 0.72);
  }}
</style>
</head>
<body>
  <div class="headline">今個星期六（12/12）<br/>全港 288+ 親子活動免費睇</div>
  <div class="sub">18 區地圖 · 免費／收費篩選 · 泊車資訊一覽</div>
  <div class="url-pill">GoKids-hk.com</div>
  <div class="tagline">輕鬆計劃，把時間留給孩子。</div>
</body>
</html>
"""


def ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def ease_in_out_sine(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return -(math.cos(math.pi * x) - 1.0) / 2.0


def ken_burns_crop(img_bgr: np.ndarray, target_w: int, target_h: int, cx: float, cy: float, zoom: float) -> np.ndarray:
    ih, iw = img_bgr.shape[:2]
    target_aspect = target_w / target_h
    src_aspect = iw / ih
    if src_aspect > target_aspect:
        base_h = ih
        base_w = ih * target_aspect
    else:
        base_w = iw
        base_h = iw / target_aspect

    crop_w = base_w / zoom
    crop_h = base_h / zoom
    x0 = cx * iw - crop_w / 2.0
    y0 = cy * ih - crop_h / 2.0
    x0 = max(0.0, min(iw - crop_w, x0))
    y0 = max(0.0, min(ih - crop_h, y0))

    # Sub-pixel smooth warpAffine crop+resize (prevents jitter!)
    sx = target_w / crop_w
    sy = target_h / crop_h
    M = np.array([[sx, 0, -x0 * sx], [0, sy, -y0 * sy]], dtype=np.float32)
    return cv2.warpAffine(img_bgr, M, (target_w, target_h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def alpha_blend_rgba(bg_rgb: np.ndarray, fg_rgba: np.ndarray, dx: int = 0, dy: int = 0, opacity: float = 1.0) -> np.ndarray:
    if opacity <= 0.0:
        return bg_rgb
    bh, bw = bg_rgb.shape[:2]
    fh, fw = fg_rgba.shape[:2]
    x1 = max(0, dx)
    y1 = max(0, dy)
    x2 = min(bw, dx + fw)
    y2 = min(bh, dy + fh)
    if x1 >= x2 or y1 >= y2:
        return bg_rgb

    fx1 = x1 - dx
    fy1 = y1 - dy
    fx2 = fx1 + (x2 - x1)
    fy2 = fy1 + (y2 - y1)

    fg_crop = fg_rgba[fy1:fy2, fx1:fx2].astype(np.float32)
    alpha = (fg_crop[:, :, 3:4] / 255.0) * opacity
    bg_crop = bg_rgb[y1:y2, x1:x2].astype(np.float32)
    blended = fg_crop[:, :, :3] * alpha + bg_crop * (1.0 - alpha)
    out = bg_rgb.copy()
    out[y1:y2, x1:x2] = np.clip(blended, 0, 255).astype(np.uint8)
    return out


def load_rgba_resized(path: Path, target_width: int) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    ratio = target_width / im.width
    return im.resize((target_width, int(im.height * ratio)), Image.Resampling.LANCZOS)


def render_animated_mascot(base_pil: Image.Image, t: float, enter_p: float) -> tuple[np.ndarray, int, int]:
    # Gentle lively bounce + joyful tilt wiggle
    angle = math.sin(t * 5.2) * 8.5
    scale = 0.72 + 0.28 * ease_out_cubic(enter_p) + math.sin(t * 6.4) * 0.035
    w = max(16, int(base_pil.width * scale))
    h = max(16, int(base_pil.height * scale))
    scaled = base_pil.resize((w, h), Image.Resampling.LANCZOS)
    rotated = scaled.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    bob_y = int(math.sin(t * 5.2) * 10.0)
    return np.array(rotated), rotated.width, rotated.height, bob_y


def draw_story_progress(frame_rgb: np.ndarray, scene_idx: int, scene_progress: float, total_scenes: int = 3) -> np.ndarray:
    out = frame_rgb.copy()
    pad_x = 44
    gap = 12
    bar_y = 18
    bar_h = 6
    total_w = W - 2 * pad_x
    seg_w = (total_w - gap * (total_scenes - 1)) // total_scenes

    for i in range(total_scenes):
        x1 = pad_x + i * (seg_w + gap)
        x2 = x1 + seg_w
        # Track background
        overlay = out[bar_y : bar_y + bar_h, x1:x2].astype(np.float32)
        out[bar_y : bar_y + bar_h, x1:x2] = (overlay * 0.55 + 255.0 * 0.45 * 0.65).astype(np.uint8)
        fill = 1.0 if i < scene_idx else (scene_progress if i == scene_idx else 0.0)
        if fill > 0:
            fx2 = x1 + max(2, int(seg_w * fill))
            out[bar_y : bar_y + bar_h, x1:fx2] = np.array([255, 184, 46], dtype=np.uint8)
    return out


def main() -> None:
    print("1) Rendering static V2 Magazine Editorial Cards...")
    for idx in (0, 1):
        sc = SCENES[idx]
        png_path = OUT_DIR / f"v2-card-{sc['slug']}.png"
        jpg_path = OUT_DIR / f"v2-card-{sc['slug']}.jpg"
        render_html_to_png(build_card_html(sc, overlay_only=False, include_static_mascot=True), png_path, transparent=False)
        Image.open(png_path).convert("RGB").save(jpg_path, "JPEG", quality=93)
        print("   ->", png_path.name)

    print("2) Rendering transparent editorial overlays & outro for 10s Motion Video...")
    overlays = []
    photos_bgr = []
    mascots_pil = []
    for sc in SCENES:
        ov_path = OUT_DIR / f"_tmp_overlay_{sc['slug']}.png"
        render_html_to_png(build_card_html(sc, overlay_only=True, include_static_mascot=False), ov_path, transparent=True)
        overlays.append(np.array(Image.open(ov_path).convert("RGBA")))
        ov_path.unlink(missing_ok=True)
        # Load photo with Pillow to handle Unicode Windows paths safely
        photo_rgb = np.array(Image.open(sc["photo"]).convert("RGB"))
        photos_bgr.append(cv2.cvtColor(photo_rgb, cv2.COLOR_RGB2BGR))
        mascots_pil.append(load_rgba_resized(MASCOT_FILES[sc["mascot"]], 154))

    outro_path = OUT_DIR / "_tmp_outro.png"
    render_html_to_png(build_outro_html(), outro_path, transparent=False)
    outro_rgb = np.array(Image.open(outro_path).convert("RGB"))
    outro_path.unlink(missing_ok=True)
    logo_pil = load_rgba_resized(ROOT / "logo-transparent.png", 290)

    print("3) Compositing 30fps animated MP4 video...")
    scene_sec = 2.8
    outro_sec = 1.6
    scene_frames = int(scene_sec * FPS)  # 84 frames each
    outro_frames = int(outro_sec * FPS)  # 48 frames
    xfade_frames = 8  # crisp 0.27s cross-dissolve

    # Pre-generate subtle warm snow/gold motes in upper photo region
    rng = np.random.default_rng(42)
    motes = [
        (rng.uniform(40, W - 40), rng.uniform(40, 620), rng.uniform(2.0, 5.0), rng.uniform(18, 45), rng.uniform(0, 6.28))
        for _ in range(26)
    ]

    def render_scene_frame(sc_idx: int, local_f: int, global_t: float) -> np.ndarray:
        sc = SCENES[sc_idx]
        p = local_f / max(1, scene_frames - 1)
        ep = ease_in_out_sine(p)
        cx = sc["pan_start"][0] + (sc["pan_end"][0] - sc["pan_start"][0]) * ep
        cy = sc["pan_start"][1] + (sc["pan_end"][1] - sc["pan_start"][1]) * ep
        zm = sc["pan_start"][2] + (sc["pan_end"][2] - sc["pan_start"][2]) * ep

        # Base dark canvas
        canvas = np.full((H, W, 3), (18, 22, 29), dtype=np.uint8)
        hero_bgr = ken_burns_crop(photos_bgr[sc_idx], W, 760, cx, cy, zm)
        canvas[:760, :, :] = cv2.cvtColor(hero_bgr, cv2.COLOR_BGR2RGB)

        # Gentle floating festive motes in photo area
        mote_layer = canvas[:700].copy()
        for mx0, my0, r, spd, ph in motes:
            mx = int((mx0 + math.sin(global_t * 1.4 + ph) * 18.0) % W)
            my = int((my0 + global_t * spd) % 680)
            cv2.circle(mote_layer, (mx, my), int(r), (255, 245, 220), -1, lineType=cv2.LINE_AA)
        canvas[:700] = cv2.addWeighted(mote_layer, 0.30, canvas[:700], 0.70, 0)

        # Animated overlay slide-up on first 14 frames
        enter_p = min(1.0, local_f / 14.0)
        slide_dy = int((1.0 - ease_out_cubic(enter_p)) * 42)
        canvas = alpha_blend_rgba(canvas, overlays[sc_idx], dx=0, dy=slide_dy, opacity=ease_out_cubic(enter_p))

        # Animated bouncing & waving GO KIDS Smiley mascot ("識郁既 icon")
        m_rgba, mw, mh, bob_y = render_animated_mascot(mascots_pil[sc_idx], global_t, enter_p)
        anchor_cx = W - 115
        anchor_cy = 588 + bob_y
        canvas = alpha_blend_rgba(
            canvas,
            m_rgba,
            dx=anchor_cx - mw // 2,
            dy=anchor_cy - mh // 2,
            opacity=min(1.0, local_f / 8.0),
        )

        # Story progress bar on top
        canvas = draw_story_progress(canvas, sc_idx, p, total_scenes=len(SCENES))
        return canvas

    def render_outro_frame(local_f: int, global_t: float) -> np.ndarray:
        canvas = outro_rgb.copy()
        enter_p = min(1.0, local_f / 14.0)
        # Bouncing GO KIDS logo centered upper-middle
        angle = math.sin(global_t * 4.5) * 4.5
        scale = 0.78 + 0.22 * ease_out_cubic(enter_p) + math.sin(global_t * 5.0) * 0.025
        w = max(20, int(logo_pil.width * scale))
        h = max(20, int(logo_pil.height * scale))
        rot = logo_pil.resize((w, h), Image.Resampling.LANCZOS).rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
        bob_y = int(math.sin(global_t * 4.5) * 8.0)
        canvas = alpha_blend_rgba(
            canvas,
            np.array(rot),
            dx=W // 2 - rot.width // 2,
            dy=355 + bob_y - rot.height // 2,
            opacity=ease_out_cubic(enter_p),
        )
        return canvas

    # Assemble all frames with smooth cross-dissolves
    frames = []
    # Scene 0, 1, 2
    scene_buffers = []
    t_cursor = 0.0
    for idx in range(len(SCENES)):
        buf = []
        for f in range(scene_frames):
            buf.append(render_scene_frame(idx, f, t_cursor + f / FPS))
        scene_buffers.append(buf)
        t_cursor += scene_sec
    outro_buf = [render_outro_frame(f, t_cursor + f / FPS) for f in range(outro_frames)]

    all_clips = scene_buffers + [outro_buf]
    frames.extend(all_clips[0])
    for clip in all_clips[1:]:
        # Blend last xfade_frames of frames with first xfade_frames of clip
        for k in range(xfade_frames):
            alpha = (k + 1) / (xfade_frames + 1)
            prev = frames[-(xfade_frames - k)]
            nxt = clip[k]
            frames[-(xfade_frames - k)] = cv2.addWeighted(nxt, alpha, prev, 1.0 - alpha, 0)
        frames.extend(clip[xfade_frames:])

    mp4_path = OUT_DIR / "v2-motion-dec12-highlights.mp4"
    writer = imageio_ffmpeg.write_frames(
        str(mp4_path),
        size=(W, H),
        fps=FPS,
        codec="libx264",
        pix_fmt_out="yuv420p",
        macro_block_size=2,
        output_params=["-crf", "18", "-preset", "medium", "-movflags", "+faststart"],
    )
    writer.send(None)
    for fr in frames:
        writer.send(fr.tobytes())
    writer.close()

    # Save 4 keyframe snapshots for 1:1 visual QA
    qa_indices = [
        ("qa-frame-1-scene1.png", 28),
        ("qa-frame-2-scene2.png", scene_frames + 22),
        ("qa-frame-3-scene3.png", scene_frames * 2 + 16),
        ("qa-frame-4-outro.png", len(frames) - 12),
    ]
    for name, fi in qa_indices:
        Image.fromarray(frames[min(len(frames) - 1, fi)]).save(OUT_DIR / name)

    size_mb = mp4_path.stat().st_size / (1024 * 1024)
    print(f"DONE! Video: {mp4_path} ({len(frames)} frames, {len(frames)/FPS:.2f}s, {size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
