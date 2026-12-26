"""Build 1420x1000 'contain' canvases (blurred official image behind, sharp image in front) for the dec27 pack."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[3]
OP = ROOT / "official-photos"
RC = Path(__file__).resolve().parent / "_remote_cache"
W, H = 1420, 1000


def canvas_from(im):
    bg = im.copy()
    s = max(W / bg.width, H / bg.height)
    bg = bg.resize((int(bg.width * s) + 1, int(bg.height * s) + 1), Image.LANCZOS)
    l, t = (bg.width - W) // 2, (bg.height - H) // 2
    bg = bg.crop((l, t, l + W, t + H)).filter(ImageFilter.GaussianBlur(38))
    return ImageEnhance.Brightness(bg).enhance(0.55)


def contain(parts, out, scale_w=0.76, scale_h=0.80, dx=0, dy=-20, gap=24):
    """parts: list of PIL images stacked vertically inside the safe box."""
    parts = [p.convert("RGB") for p in parts]
    cv = canvas_from(parts[0])
    box_w, box_h = W * scale_w, H * scale_h
    tw = max(p.width for p in parts)
    norm = [p.resize((tw, int(p.height * tw / p.width)), Image.LANCZOS) if p.width != tw else p for p in parts]
    th = sum(p.height for p in norm) + gap * (len(norm) - 1)
    s = min(box_w / tw, box_h / th)
    y = int((H - th * s) / 2) + dy
    for p in norm:
        q = p.resize((int(p.width * s), int(p.height * s)), Image.LANCZOS)
        cv.paste(q, (int((W - q.width) / 2) + dx, y))
        y += q.height + int(gap * s)
    cv.save(RC / out, "JPEG", quality=93)
    print(out, "scale", round(s, 2))


o = lambda n: Image.open(OP / n)
epc = o("20261221-eastpointcity-megahouse.jpg");            contain([epc.crop((0, 0, 787, 800))], "epc-megahouse-contain.jpg")
nj = o("networkj-jesus-birthday-market-2026.jpg");          contain([nj.crop((0, 430, 1400, 1700))], "networkj-market-contain.jpg")
contain([o("20261218-zcp-elf-village.jpg")], "zcp-elf-village-contain.jpg")
contain([Image.open(RC / "food-banner1.jpg"), o("20261130-food-expo-24th.jpg").crop((0, 110, 750, 450))], "food-expo-contain.jpg", dx=-70, dy=-40)
jc = o("20261218-jccac-magic-xmas.jpg");                    contain([jc.crop((0, 0, 933, 640))], "jccac-magic-contain.jpg")
contain([o("hkcmt-broadway-express-2026.jpg")], "hkcmt-broadway-contain.jpg", scale_h=0.74, dx=-80, dy=0)
contain([o("noahsark-jobparty-2026.jpg")], "noahsark-jobparty-contain.jpg", dx=-40, dy=-40)
