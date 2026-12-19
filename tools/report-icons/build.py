"""Packs the report's icons: the icon library's 材料, 料理 and 武器 folders
become WebP files under apps/desktop/src-tauri/report-icons, one per item name,
small enough to sit in the exe. Weapons keep the library's rarity background
plates, which the growth block's weapon detail cards show.

Usage: python tools/report-icons/build.py <icon library folder>
"""

import os
import sys
from PIL import Image

# What the report can list: bag materials and dishes, and the weapons of the
# growth block's detail cards (with their rarity plates, as the library draws them).
FOLDERS = ("材料", "料理", "武器")
# The report draws an item icon about 31 px wide, and its section images at
# three times that, so 128 px leaves room to spare.
SIZE = 128
QUALITY = 92

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
out = os.path.join(root, "apps", "desktop", "src-tauri", "report-icons")

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
library = sys.argv[1]

os.makedirs(out, exist_ok=True)
for name in os.listdir(out):
    if name.endswith(".webp"):
        os.remove(os.path.join(out, name))

written = 0
skipped = 0
total = 0
seen = set()
for folder in FOLDERS:
    base = os.path.join(library, folder)
    for dirpath, _dirnames, filenames in os.walk(base):
        for filename in sorted(filenames):
            if not filename.lower().endswith(".png"):
                continue
            stem = os.path.splitext(filename)[0]
            if stem in seen:
                skipped += 1
                continue
            seen.add(stem)
            with Image.open(os.path.join(dirpath, filename)) as image:
                image = image.convert("RGBA")
                image.thumbnail((SIZE, SIZE), Image.LANCZOS)
                path = os.path.join(out, f"{stem}.webp")
                image.save(path, format="WEBP", quality=QUALITY, method=6)
            written += 1
            total += os.path.getsize(path)

print(f"wrote {written} icons ({total / 1048576:.1f} MB), skipped {skipped} duplicates")
