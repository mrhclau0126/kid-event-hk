"""
GO KIDS HK — $0 Local Living Poster Engine (Zero API Cost, Zero Token Cost)
Reusable module imported by build_all_v2_packs.py:
  1. render_living_big_poster_frames(poster_rgb, duration_sec, fps):
     - Smoothly SPINNING Ferris wheel behind Smiley, gift box & Christmas tree (45 deg = 2-spoke seamless loop)
     - Auto-detected twinkling golden Christmas fairy lights, star & HK skyline glow
     - Two-layer parallax drifting snow over illustrated areas (white 8-card grid stays 100% crisp)
  2. detect_card_theme(item) & create_theme_overlay_renderer(theme, seed):
     - ZERO jelly-warp (real photos stay 100% rigid & sharp!)
     - Auto-selects theme motion layer:
         * 'maple': drifting 3-lobed Hong Kong sweetgum leaves (楓香葉) + warm backlit sunbeam
         * 'star' : twinkling golden stars + subtle night-sky glow (太空館/星空/觀星)
         * 'water': shimmering sunlight water sparkles + gentle coastal breeze motes
         * 'xmas' : warm golden fairy-light bokeh + soft drifting snow
         * 'nature': sunlit golden pollen motes + delicate green/amber leaf drift
"""
import math
from pathlib import Path

import cv2
import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1080, 1350
FPS = 30


def make_maple_leaf_sprite(size: int, color_rgb: tuple[int, int, int], vein_rgb: tuple[int, int, int]) -> Image.Image:
    """Draw a delicate 3-lobed Hong Kong sweetgum (楓香) maple leaf RGBA sprite."""
    scale = 4
    s = size * scale
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    cx, cy = s * 0.5, s * 0.58
    pts = [
        (0.0, -0.44), (0.09, -0.22), (0.16, -0.15),
        (0.42, -0.18), (0.28, -0.02), (0.32, 0.08),
        (0.16, 0.14), (0.12, 0.24), (0.03, 0.20),
        (0.0, 0.23), (-0.03, 0.20), (-0.12, 0.24),
        (-0.16, 0.14), (-0.32, 0.08), (-0.28, -0.02),
        (-0.42, -0.18), (-0.16, -0.15), (-0.09, -0.22),
    ]
    poly = [(cx + px * s, cy + py * s) for px, py in pts]
    draw.polygon(poly, fill=(*color_rgb, 232))
    lw = max(2, s // 65)
    draw.line([(cx, cy + 0.36 * s), (cx, cy - 0.36 * s)], fill=(*vein_rgb, 185), width=lw)
    draw.line([(cx, cy + 0.10 * s), (cx + 0.33 * s, cy - 0.14 * s)], fill=(*vein_rgb, 165), width=max(1, lw - 1))
    draw.line([(cx, cy + 0.10 * s), (cx - 0.33 * s, cy - 0.14 * s)], fill=(*vein_rgb, 165), width=max(1, lw - 1))
    return im.resize((size, size), Image.Resampling.LANCZOS)


def make_sparkle_sprite(size: int, color_rgb: tuple[int, int, int]) -> Image.Image:
    """Draw a crisp 4-point star glint sprite for starry/water/festive themes."""
    scale = 4
    s = size * scale
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    c = s * 0.5
    r_out = s * 0.44
    r_in = s * 0.09
    pts = [
        (c, c - r_out), (c + r_in, c - r_in),
        (c + r_out, c), (c + r_in, c + r_in),
        (c, c + r_out), (c - r_in, c + r_in),
        (c - r_out, c), (c - r_in, c - r_in),
    ]
    draw.polygon(pts, fill=(*color_rgb, 240))
    draw.ellipse([c - r_in * 1.4, c - r_in * 1.4, c + r_in * 1.4, c + r_in * 1.4], fill=(255, 255, 255, 255))
    return im.resize((size, size), Image.Resampling.LANCZOS)


def alpha_blend_rgba(bg_rgb: np.ndarray, fg_rgba: np.ndarray, dx: int, dy: int, opacity: float = 1.0) -> np.ndarray:
    if opacity <= 0.0:
        return bg_rgb
    bh, bw = bg_rgb.shape[:2]
    fh, fw = fg_rgba.shape[:2]
    x1, y1 = max(0, dx), max(0, dy)
    x2, y2 = min(bw, dx + fw), min(bh, dy + fh)
    if x1 >= x2 or y1 >= y2:
        return bg_rgb
    fx1, fy1 = x1 - dx, y1 - dy
    fx2, fy2 = fx1 + (x2 - x1), fy1 + (y2 - y1)
    fg_crop = fg_rgba[fy1:fy2, fx1:fx2].astype(np.float32)
    alpha = (fg_crop[:, :, 3:4] / 255.0) * opacity
    bg_crop = bg_rgb[y1:y2, x1:x2].astype(np.float32)
    out = bg_rgb.copy()
    out[y1:y2, x1:x2] = np.clip(fg_crop[:, :, :3] * alpha + bg_crop * (1.0 - alpha), 0, 255).astype(np.uint8)
    return out


def detect_card_theme(item: dict) -> str:
    blob = " ".join(str(item.get(k, "")) for k in ("title", "summary", "location", "date_pill"))
    if any(k in blob for k in ("楓香", "紅葉", "落羽杉", "秋葉", "大棠")):
        return "maple"
    if any(k in blob for k in ("觀星", "星空", "太空", "天文", "星願", "燈飾", "光影")):
        return "star"
    if any(k in blob for k in ("獨木舟", "直立板", "海濱", "海灘", "沙灘", "維港", "海洋", "渡輪", "水知園")):
        return "water"
    if any(k in blob for k in ("農莊", "農場", "郊野", "自然", "生態", "森林", "花海", "野餐", "濕地")):
        return "nature"
    return "xmas"


def create_theme_overlay_renderer(theme: str, seed: int, photo_h: int = 760):
    """Return a fast callable apply(canvas_rgb, gt_sec, progress_0_1) applying $0 theme particles/light (zero photo warp!)."""
    rng = np.random.default_rng(seed % 100000)

    if theme == "maple":
        palette = [
            ((212, 56, 36), (138, 28, 18)),
            ((232, 92, 34), (156, 48, 16)),
            ((236, 136, 42), (168, 76, 20)),
            ((186, 42, 38), (118, 20, 20)),
            ((244, 162, 58), (176, 94, 24)),
        ]
        yy, xx = np.mgrid[0:photo_h, 0:W].astype(np.float32)
        nx, ny = xx / W, yy / photo_h
        beam = np.clip(
            (np.exp(-(((nx * 0.85 - ny * 0.55 + 0.15) / 0.18) ** 2)) * 0.75
             + np.exp(-(((nx * 0.85 - ny * 0.55 - 0.22) / 0.14) ** 2)) * 0.55) * (1.0 - ny * 0.55),
            0.0, 1.0,
        )[:, :, None].astype(np.float32)
        sun_rgb = np.array([255.0, 224.0, 155.0], dtype=np.float32)

        leaves = []
        for i in range(9):
            depth = rng.uniform(0.55, 1.08)
            c1, c2 = palette[i % len(palette)]
            spr = make_maple_leaf_sprite(int(48 * depth), c1, c2)
            if depth < 0.72:
                spr = spr.filter(ImageFilter.GaussianBlur(radius=1.2))
            leaves.append({
                "sprite": spr,
                "x0": rng.uniform(30, W - 30),
                "y0": rng.uniform(-30, photo_h - 60),
                "vx": rng.uniform(28, 62) * depth,
                "vy": rng.uniform(115, 195) * depth,
                "sway": rng.uniform(16, 34) * depth,
                "rot0": rng.uniform(0, 360),
                "vrot": rng.choice([-1, 1]) * rng.uniform(45, 95),
                "ph": rng.uniform(0, 2 * math.pi),
                "op": 0.58 if depth < 0.72 else 0.86,
            })

        def apply_maple(canvas: np.ndarray, gt: float, p: float) -> np.ndarray:
            sun_pulse = 0.05 + 0.06 * (0.5 + 0.5 * math.sin(gt * 2.1))
            top = np.clip(canvas[:photo_h].astype(np.float32) + sun_rgb * (beam * sun_pulse), 0, 255).astype(np.uint8)
            canvas[:photo_h] = top
            for lf in leaves:
                y_pos = ((lf["y0"] + gt * lf["vy"]) % (photo_h + 90)) - 50
                x_pos = (lf["x0"] + gt * lf["vx"] + math.sin(gt * 2.4 + lf["ph"]) * lf["sway"]) % (W + 70) - 35
                y_fade = 1.0 if y_pos <= 520 else max(0.0, 1.0 - (y_pos - 520) / 140.0)
                if y_fade <= 0.02:
                    continue
                ang = lf["rot0"] + gt * lf["vrot"]
                tilt_x = 0.55 + 0.45 * abs(math.cos(gt * 2.2 + lf["ph"]))
                spr = lf["sprite"]
                rot_spr = spr.resize((max(10, int(spr.width * tilt_x)), spr.height), Image.Resampling.BILINEAR).rotate(
                    ang, resample=Image.Resampling.BICUBIC, expand=True
                )
                canvas = alpha_blend_rgba(
                    canvas, np.array(rot_spr),
                    dx=int(x_pos - rot_spr.width // 2), dy=int(y_pos - rot_spr.height // 2),
                    opacity=lf["op"] * y_fade,
                )
            return canvas

        return apply_maple

    if theme in ("star", "water"):
        color = (255, 232, 165) if theme == "star" else (232, 248, 255)
        glints = []
        for _ in range(14):
            sz = int(rng.uniform(22, 42))
            glints.append({
                "sprite": make_sparkle_sprite(sz, color),
                "x": int(rng.uniform(50, W - 50)),
                "y": int(rng.uniform(60 if theme == "star" else 220, 560)),
                "freq": rng.uniform(2.2, 4.4),
                "ph": rng.uniform(0, 2 * math.pi),
            })
        motes = [
            (rng.uniform(40, W - 40), rng.uniform(40, 620), rng.uniform(2.0, 4.2), rng.uniform(14, 34), rng.uniform(0, 6.28))
            for _ in range(20)
        ]

        def apply_glint(canvas: np.ndarray, gt: float, p: float) -> np.ndarray:
            mote_layer = canvas[:660].copy()
            col_rgb = (255, 244, 210) if theme == "star" else (230, 248, 255)
            for mx0, my0, r, spd, ph in motes:
                mx = int((mx0 + math.sin(gt * 1.4 + ph) * 16.0) % W)
                my = int((my0 + gt * spd) % 640)
                cv2.circle(mote_layer, (mx, my), int(r), col_rgb, -1, lineType=cv2.LINE_AA)
            canvas[:660] = cv2.addWeighted(mote_layer, 0.24, canvas[:660], 0.76, 0)
            for gl in glints:
                pulse = max(0.0, math.sin(gt * gl["freq"] + gl["ph"])) ** 2
                if pulse < 0.08:
                    continue
                spr = gl["sprite"]
                sc = 0.65 + 0.45 * pulse
                scaled = spr.resize((max(8, int(spr.width * sc)), max(8, int(spr.height * sc))), Image.Resampling.BILINEAR)
                canvas = alpha_blend_rgba(
                    canvas, np.array(scaled),
                    dx=gl["x"] - scaled.width // 2, dy=gl["y"] - scaled.height // 2,
                    opacity=0.82 * pulse,
                )
            return canvas

        return apply_glint

    # Default 'xmas' / 'nature': warm sunlit motes or soft winter snow
    mote_color = (255, 240, 190) if theme == "nature" else (255, 248, 232)
    motes = [
        (rng.uniform(40, W - 40), rng.uniform(40, 620), rng.uniform(2.0, 5.0), rng.uniform(20, 46), rng.uniform(0, 6.28))
        for _ in range(26)
    ]

    def apply_motes(canvas: np.ndarray, gt: float, p: float) -> np.ndarray:
        mote_layer = canvas[:680].copy()
        for mx0, my0, r, spd, ph in motes:
            mx = int((mx0 + math.sin(gt * 1.5 + ph) * 20.0) % W)
            my = int((my0 + gt * spd) % 660)
            cv2.circle(mote_layer, (mx, my), int(r), mote_color, -1, lineType=cv2.LINE_AA)
        canvas[:680] = cv2.addWeighted(mote_layer, 0.28, canvas[:680], 0.72, 0)
        return canvas

    return apply_motes


def build_ferris_wheel_layers(poster_rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, tuple[int, int]]:
    """
    Build 3 clean layers for seamless 360-degree spinning Ferris wheel behind the Smiley, gift box & Christmas tree:
      1. clean_bg: poster_rgb with the original static wheel disc erased to match the dark night sky
      2. wheel_rgba: clean 16-spoke (22.5 deg symmetric) transparent wheel sprite built from the unobstructed top arc
      3. fg_mask: soft foreground mask (0..1) preserving the gift box, Smiley+Santa hat, and Christmas tree in front
    """
    cx, cy = 801, 882
    r_outer = 99
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dx = xx - cx
    dy = yy - cy
    rr = np.sqrt(dx * dx + dy * dy)
    ang = np.degrees(np.arctan2(dy, dx))

    sky_sel = (rr >= 105) & (rr <= 124) & (ang >= -150) & (ang <= -55)
    sky_color = np.median(poster_rgb[sky_sel], axis=0).astype(np.float32)

    patch_r = 104
    size = patch_r * 2
    py, px = np.mgrid[0:size, 0:size].astype(np.float32)
    pdx = px - patch_r
    pdy = py - patch_r
    pr = np.sqrt(pdx * pdx + pdy * pdy)
    pang = np.degrees(np.arctan2(pdy, pdx))

    # Fold every angle into the unobstructed 45-deg top-left sector [-135, -90) (2 spokes = 45 deg pitch)
    folded = ((pang + 135.0) % 45.0) - 135.0
    src_x = (cx + pr * np.cos(np.radians(folded))).astype(np.float32)
    src_y = (cy + pr * np.sin(np.radians(folded))).astype(np.float32)
    tiled_rgb = cv2.remap(poster_rgb, src_x, src_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

    diff = np.linalg.norm(tiled_rgb.astype(np.float32) - sky_color[None, None, :], axis=2)
    radial_fade = np.clip((r_outer - pr) / 6.0, 0.0, 1.0)
    alpha = np.clip((diff - 14.0) / 36.0, 0.0, 1.0) * radial_fade
    hub = np.clip((10.0 - pr) / 5.0, 0.0, 1.0)
    alpha = np.maximum(alpha, hub)

    wheel_rgba = np.zeros((size, size, 4), dtype=np.uint8)
    wheel_rgba[:, :, :3] = tiled_rgb
    wheel_rgba[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    fg = np.zeros((H, W), dtype=np.float32)
    gift_poly = np.array([[665, 895], [705, 886], [748, 898], [764, 924], [760, 1015], [665, 1015]], dtype=np.int32)
    cv2.fillPoly(fg, [gift_poly], 1.0)
    smiley_poly = np.array([
        [756, 985], [774, 934], [798, 914], [835, 902], [878, 904],
        [916, 922], [945, 955], [955, 1030], [745, 1030],
    ], dtype=np.int32)
    cv2.fillPoly(fg, [smiley_poly], 1.0)
    tree_poly = np.array([[898, 795], [886, 855], [866, 892], [876, 925], [980, 925], [980, 795]], dtype=np.int32)
    cv2.fillPoly(fg, [tree_poly], 1.0)
    fg_mask = cv2.GaussianBlur(fg, (7, 7), 0)

    wheel_disc = np.clip((r_outer - rr) / 6.0, 0.0, 1.0) * (1.0 - fg_mask)
    clean_bg = poster_rgb.astype(np.float32)
    sky_patch = np.full_like(clean_bg, sky_color)
    rng_sky = np.random.default_rng(77)
    sky_patch += rng_sky.normal(0.0, 4.5, size=clean_bg.shape).astype(np.float32)
    clean_bg = np.clip(clean_bg * (1.0 - wheel_disc[:, :, None]) + sky_patch * wheel_disc[:, :, None], 0, 255).astype(np.uint8)

    return clean_bg, wheel_rgba, fg_mask, (cx, cy)


def render_living_big_poster_frames(poster_rgb: np.ndarray, duration_sec: float = 3.0, fps: int = FPS) -> list[np.ndarray]:
    """Render seamless-loop frames of any 1080x1350 Big Poster with spinning Ferris wheel, twinkling lights & snow."""
    clean_bg, wheel_rgba, fg_mask, (fcx, fcy) = build_ferris_wheel_layers(poster_rgb)
    wheel_pil = Image.fromarray(wheel_rgba, mode="RGBA")
    fg_mask_3 = fg_mask[:, :, None]

    bg_zone = np.ones((H, W), dtype=np.float32)
    bg_zone[205:730, 30:1050] = 0.0
    bg_zone[1242:1332, 30:1050] = 0.0
    bg_zone = cv2.GaussianBlur(bg_zone, (15, 15), 0)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    non_wheel = (np.sqrt((xx - fcx) ** 2 + (yy - fcy) ** 2) > 102).astype(np.float32)
    hsv = cv2.cvtColor(poster_rgb, cv2.COLOR_RGB2HSV)
    warm_gold = (
        (hsv[:, :, 0] >= 12) & (hsv[:, :, 0] <= 38)
        & (hsv[:, :, 1] >= 75)
        & (hsv[:, :, 2] >= 175)
    ).astype(np.float32) * bg_zone * np.maximum(non_wheel, fg_mask)

    twinkle_layers = []
    for k in range(4):
        pat = (np.sin(xx * 0.037 + k * 1.7) * np.cos(yy * 0.041 - k * 1.3) > 0.15).astype(np.float32)
        twinkle_layers.append(cv2.GaussianBlur(warm_gold * pat, (21, 21), 0)[:, :, None])

    star_glow = cv2.GaussianBlur(
        ((hsv[:, :, 2] >= 225) & (hsv[:, :, 0] >= 14) & (hsv[:, :, 0] <= 36)).astype(np.float32) * bg_zone * non_wheel,
        (35, 35),
        0,
    )[:, :, None]

    rng = np.random.default_rng(1214)
    snowflakes = []
    for i in range(48):
        fg_flake = i < 16
        snowflakes.append({
            "x0": rng.uniform(20, W - 20),
            "y0": rng.uniform(0, H),
            "r": rng.uniform(3.2, 5.8) if fg_flake else rng.uniform(1.6, 3.0),
            "fall": 260.0 if fg_flake else 140.0,
            "sway": rng.uniform(14, 30) if fg_flake else rng.uniform(6, 15),
            "ph": rng.uniform(0, 2 * math.pi),
        })

    total_frames = max(1, int(round(duration_sec * fps)))
    gold_rgb = np.array([255.0, 226.0, 142.0], dtype=np.float32)
    frames = []

    for f in range(total_frames):
        tau = 2.0 * math.pi * (f / total_frames)
        frac = f / total_frames

        # 1. Spin Ferris wheel clockwise by 45 deg (exact 2-spoke pitch -> seamless loop!)
        rot_wheel = wheel_pil.rotate(-45.0 * frac, resample=Image.Resampling.BICUBIC, expand=False)
        frame = alpha_blend_rgba(
            clean_bg,
            np.array(rot_wheel),
            dx=fcx - rot_wheel.width // 2,
            dy=fcy - rot_wheel.height // 2,
            opacity=1.0,
        )
        frame = np.clip(
            frame.astype(np.float32) * (1.0 - fg_mask_3) + poster_rgb.astype(np.float32) * fg_mask_3,
            0, 255,
        ).astype(np.uint8)

        # 2. Staggered fairy-light twinkling
        glow_acc = np.zeros((H, W, 1), dtype=np.float32)
        for k, layer in enumerate(twinkle_layers):
            pulse = 0.5 + 0.5 * math.sin(tau * (1 + (k % 2)) + k * 1.57)
            glow_acc += layer * (0.45 * pulse)
        glow_acc += star_glow * (0.35 + 0.30 * math.sin(tau))
        frame = np.clip(frame.astype(np.float32) + gold_rgb * glow_acc, 0, 255).astype(np.uint8)

        # 3. Drifting parallax snow on illustrated zones
        snow_layer = frame.copy()
        for sf in snowflakes:
            sx = int((sf["x0"] + math.sin(tau + sf["ph"]) * sf["sway"]) % W)
            sy = int((sf["y0"] + frac * sf["fall"]) % H)
            if bg_zone[sy, sx] < 0.35:
                continue
            cv2.circle(snow_layer, (sx, sy), int(round(sf["r"])), (255, 252, 240), -1, lineType=cv2.LINE_AA)
        frame = cv2.addWeighted(snow_layer, 0.52, frame, 0.48, 0)
        frames.append(frame)

    return frames


def synthesize_warm_bgm_wav(duration_sec: float, wav_path: Path, sr: int = 44100) -> None:
    """
    Generate a soft, warm, 100% original royalty-free winter kalimba/celesta chord loop (.wav).
    Zero copyright risk, zero external files, satisfies IG/FB Reels AAC audio best practices.
    """
    import wave

    n = int(round(duration_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    # Gentle warm major-7th progression (C - Am7 - Fmaj7 - G6), 4-second cycle
    chords = [
        [261.63, 329.63, 392.00, 493.88],  # Cmaj7
        [220.00, 261.63, 329.63, 392.00],  # Am7
        [174.61, 261.63, 329.63, 440.00],  # Fmaj7
        [196.00, 246.94, 293.66, 392.00],  # G6
    ]
    audio = np.zeros(n, dtype=np.float64)
    beat_sec = 0.5  # 120 BPM gentle arpeggio pluck
    total_beats = int(math.ceil(duration_sec / beat_sec))

    for b in range(total_beats):
        chord = chords[(b // 4) % len(chords)]
        note_freq = chord[b % len(chord)]
        # Play soft warm bell-pluck + gentle octave shimmer on beat 0
        start_i = int(b * beat_sec * sr)
        note_len = min(int(1.35 * sr), n - start_i)
        if note_len <= 0:
            continue
        nt = np.arange(note_len, dtype=np.float64) / sr
        env = (1.0 - np.exp(-nt / 0.012)) * np.exp(-nt / 0.42)
        tone = (
            0.65 * np.sin(2.0 * math.pi * note_freq * nt)
            + 0.22 * np.sin(2.0 * math.pi * note_freq * 2.0 * nt) * np.exp(-nt / 0.22)
            + 0.08 * np.sin(2.0 * math.pi * note_freq * 3.0 * nt) * np.exp(-nt / 0.12)
        )
        audio[start_i : start_i + note_len] += 0.16 * env * tone

        # Soft warm pad root on every bar start
        if b % 4 == 0:
            pad_len = min(int(2.1 * sr), n - start_i)
            pt = np.arange(pad_len, dtype=np.float64) / sr
            penv = np.sin(math.pi * np.clip(pt / 2.1, 0.0, 1.0)) ** 0.8
            pad = 0.08 * penv * (
                np.sin(2.0 * math.pi * (chord[0] * 0.5) * pt)
                + 0.5 * np.sin(2.0 * math.pi * chord[1] * pt)
            )
            audio[start_i : start_i + pad_len] += pad

    # Smooth fade-in (0.25s) and fade-out (0.35s) for clean loop
    fi = min(int(0.25 * sr), n)
    fo = min(int(0.35 * sr), n)
    audio[:fi] *= np.linspace(0.0, 1.0, fi)
    audio[-fo:] *= np.linspace(1.0, 0.0, fo)

    # Normalize gently to ~-14 dBFS so it's warm and never loud
    peak = np.max(np.abs(audio)) or 1.0
    audio = (audio / peak) * 0.26
    pcm = np.clip(audio * 32767.0, -32767, 32767).astype(np.int16)

    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def save_mp4(frames: list[np.ndarray], out_mp4: Path, fps: int = FPS, crf: int = 20, add_bgm: bool = True) -> None:
    import subprocess
    import tempfile

    if not add_bgm:
        writer = imageio_ffmpeg.write_frames(
            str(out_mp4),
            size=(W, H),
            fps=fps,
            codec="libx264",
            pix_fmt_out="yuv420p",
            macro_block_size=2,
            output_params=["-crf", str(crf), "-preset", "medium", "-movflags", "+faststart"],
        )
        writer.send(None)
        for fr in frames:
            writer.send(fr.tobytes())
        writer.close()
        return

    with tempfile.TemporaryDirectory() as td:
        tmp_vid = Path(td) / "vid.mp4"
        tmp_wav = Path(td) / "bgm.wav"
        writer = imageio_ffmpeg.write_frames(
            str(tmp_vid),
            size=(W, H),
            fps=fps,
            codec="libx264",
            pix_fmt_out="yuv420p",
            macro_block_size=2,
            output_params=["-crf", str(crf), "-preset", "medium"],
        )
        writer.send(None)
        for fr in frames:
            writer.send(fr.tobytes())
        writer.close()

        dur_sec = len(frames) / float(fps)
        synthesize_warm_bgm_wav(dur_sec, tmp_wav)

        ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
        subprocess.run(
            [
                ffmpeg_exe, "-y",
                "-i", str(tmp_vid),
                "-i", str(tmp_wav),
                "-c:v", "copy",
                "-c:a", "aac", "-b:a", "128k",
                "-shortest",
                "-movflags", "+faststart",
                str(out_mp4),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
