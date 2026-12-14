"""Turns a record.mjs capture into a 1080x1920 tutorial video (captions on top, phone screen below).

  python build.py <captureDir> <out.mp4>

No AI: frames are the real site, captions are plain text drawn with Pillow, encoded by ffmpeg.
"""
import json
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

CAP = Path(sys.argv[1])
OUT = Path(sys.argv[2])
SHORT = "--short" in sys.argv  # 16 s cut: no intro card, voice-over <captureDir>/vo.mp3, Reels safe zones
REPO = Path(__file__).resolve().parents[2]
FPS = 30
W, H = 1080, 1920
PAPER, SURFACE, INK, SOFT, ACCENT, RULE = "#f8f4ea", "#fffdf7", "#30231c", "#6a5849", "#9d3c26", "#d9cfba"
PHONE_W, PHONE_H = (800, 1520) if SHORT else (780, 1560)
PHONE_X, PHONE_Y = (100, 400) if SHORT else ((W - PHONE_W) // 2, 324)
CAP_Y = 110 if SHORT else 0  # push captions below the Reels top bar
RADIUS = 44
INTRO, OUTRO = (0, 2.0) if SHORT else (1.6, 3.2)
for arg in sys.argv:
    if arg.startswith("--outro="):
        OUTRO = float(arg.split("=")[1])  # long enough for the spoken tagline

BOLD = r"C:\Windows\Fonts\msjhbd.ttc"
REG = r"C:\Windows\Fonts\msjh.ttc"


def font(path, size):
    return ImageFont.truetype(path, size)


F_CAP, F_SUB, F_BRAND = font(BOLD, 68), font(REG, 40), font(BOLD, 34)
F_BIG, F_MID, F_URL = font(BOLD, 96), font(REG, 48), font(BOLD, 64)

timeline = json.loads((CAP / "timeline.json").read_text(encoding="utf-8"))
frames = timeline["frames"]
cues = [c for c in timeline["cues"] if c["text"] != "__end__"]
duration = timeline["duration"]

mask = Image.new("L", (PHONE_W, PHONE_H), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, PHONE_W, PHONE_H), RADIUS, fill=255)


def centered(draw, y, text, fnt, fill):
    box = draw.textbbox((0, 0), text, font=fnt)
    draw.text(((W - (box[2] - box[0])) // 2 - box[0], y), text, font=fnt, fill=fill)


def base():
    img = Image.new("RGB", (W, H), PAPER)
    draw = ImageDraw.Draw(img)
    centered(draw, 56 + CAP_Y, "GO KIDS HK", F_BRAND, ACCENT)
    return img, draw


def scene(shot, cue):
    img, draw = base()
    if cue["sub"]:
        centered(draw, 118 + CAP_Y, cue["text"], F_CAP, INK)
        centered(draw, 222 + CAP_Y, cue["sub"], F_SUB, SOFT)
    else:
        centered(draw, 150 + CAP_Y, cue["text"], F_CAP, INK)
    draw.rounded_rectangle((PHONE_X - 6, PHONE_Y - 6, PHONE_X + PHONE_W + 6, PHONE_Y + PHONE_H + 6), RADIUS + 6, fill=RULE)
    img.paste(shot, (PHONE_X, PHONE_Y), mask)
    return img


def card(lines):
    img, draw = base()
    total = sum(f.size + 36 for _, f, _ in lines) - 36
    y = (H - total) // 2
    for text, fnt, fill in lines:
        centered(draw, y, text, fnt, fill)
        y += fnt.size + 36
    return img


intro = card([("週末帶小朋友", F_BIG, INK), ("去邊好？", F_BIG, INK), ("30 秒睇點用 GO KIDS HK", F_MID, SOFT)])
logo = Image.open(REPO / "logo-transparent.png").convert("RGBA")
logo.thumbnail((360, 360))
outro = card([("輕鬆計劃", F_BIG, INK), ("把時間留給孩子", F_BIG, INK), ("gokids-hk.com", F_URL, ACCENT), ("免費｜無廣告｜唔使下載", F_MID, SOFT)])
outro.paste(logo, ((W - logo.width) // 2, 250), logo)

OUT.parent.mkdir(parents=True, exist_ok=True)
cmd = [
    imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
    *(["-i", str(CAP / "vo.mp3")] if SHORT else ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100", "-shortest"]), "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(OUT),
]
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)


def emit(img, seconds):
    data = img.tobytes()
    for _ in range(round(seconds * FPS)):
        proc.stdin.write(data)


if INTRO:
    emit(intro, INTRO)
fi = ci = 0
cache_key, cache_img = None, None
for n in range(int(duration * FPS)):
    t = n / FPS
    while fi + 1 < len(frames) and frames[fi + 1]["t"] <= t:
        fi += 1
    while ci + 1 < len(cues) and cues[ci + 1]["t"] <= t:
        ci += 1
    key = (fi, ci)
    if key != cache_key:
        shot = Image.open(CAP / "frames" / frames[fi]["file"]).convert("RGB").resize((PHONE_W, PHONE_H))
        cache_img, cache_key = scene(shot, cues[ci]).tobytes(), key
    proc.stdin.write(cache_img)
emit(outro, OUTRO)
proc.stdin.close()
proc.wait()
print("wrote", OUT, f"{INTRO + duration + OUTRO:.1f}s")
