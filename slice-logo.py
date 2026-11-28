#!/usr/bin/env python3
"""
Slices logo-1024.png into standard PWA & favicon sizes per HKM GPT Image Rules:
  - logo-1024.png (1024x1024)
  - icon-512.png (512x512)
  - icon-192.png (192x192)
  - apple-touch-icon.png (180x180)
  - favicon-32.png (32x32)
Usage: python slice-logo.py [source_image_path]
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "logo-1024.png"

if not SRC.exists():
    print(f"Source logo not found: {SRC}")
    sys.exit(1)

img = Image.open(SRC).convert("RGBA")
w, h = img.size
side = min(w, h)
left = (w - side) // 2
top = (h - side) // 2
square = img.crop((left, top, left + side, top + side))

targets = [
    ("logo-1024.png", 1024),
    ("icon-512.png", 512),
    ("icon-192.png", 192),
    ("apple-touch-icon.png", 180),
    ("favicon-32.png", 32),
]

for name, size in targets:
    out = square.resize((size, size), Image.Resampling.LANCZOS)
    out.save(ROOT / name, format="PNG", optimize=True)
    print(f"Wrote {name} ({size}x{size})")
