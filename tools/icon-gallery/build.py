"""Packs the icon gallery: the icon library's index and small WebP thumbnails
become two files under apps/desktop/src-tauri/gallery-assets, built into the
exe. The originals stay in the library folder the user keeps on this computer;
the app reads them from there only when one is opened or saved.

Usage: python tools/icon-gallery/build.py <icon library folder>
"""

import csv
import hashlib
import io
import json
import os
import sys
import time
from collections import OrderedDict
from concurrent.futures import ProcessPoolExecutor

from PIL import Image

# The gallery grid draws icons at about 64 CSS px; 80 px stays sharp at 125%
# scaling without growing the exe by another ten megabytes.
SIZE = 80
QUALITY = 75
METHOD = 6
ALPHA_QUALITY = 80
WORKERS = min(12, os.cpu_count() or 4)

# The library's own folder order is extraction order, so the menu uses this
# reading order; any category added later follows at the end.
CATEGORY_ORDER = (
    "角色",
    "武器",
    "圣遗物",
    "材料",
    "料理",
    "怪物",
    "NPC头像",
    "名片",
    "摆设",
    "摆设套装",
    "成就",
    "命之座",
    "固有天赋",
    "七圣召唤",
    "千星奇域",
    "活动与玩法图标",
    "剧情图标",
    "地图图标",
    "界面图标",
    "元素",
    "国家徽记",
    "原神表情包",
)

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
out = os.path.join(root, "apps", "desktop", "src-tauri", "gallery-assets")

_LIBRARY = ""


def _init_worker(library):
    global _LIBRARY
    _LIBRARY = library


def make_thumb(rel):
    path = os.path.join(_LIBRARY, rel)
    with Image.open(path) as image:
        image.load()
        if image.mode not in ("RGB", "RGBA"):
            image = image.convert("RGBA")
        else:
            image = image.copy()
    image.thumbnail((SIZE, SIZE), Image.Resampling.LANCZOS)
    buffer = io.BytesIO()
    image.save(
        buffer,
        format="WEBP",
        quality=QUALITY,
        method=METHOD,
        alpha_quality=ALPHA_QUALITY,
    )
    return buffer.getvalue()


def checked_rel(text):
    rel = text.replace("\\", "/").strip()
    if not rel or rel.startswith("/") or ":" in rel:
        return None
    if any(part in ("", ".", "..") for part in rel.split("/")):
        return None
    return rel


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    library = os.path.abspath(sys.argv[1])
    index_csv = os.path.join(library, "清单_细分类.csv")
    if not os.path.isfile(index_csv):
        raise SystemExit(f"not an icon library (missing 清单_细分类.csv): {library}")

    with open(index_csv, encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    columns = list(rows[0].keys())
    for required in ("分类", "子类", "细类", "地区", "名称", "稀有度", "游戏ID", "望月图标名",
                     "宽", "高", "字节", "文件", "来源", "底纹"):
        if required not in columns:
            raise SystemExit(f"清单_细分类.csv has no column {required}")

    present = {row["分类"] for row in rows}
    categories = [name for name in CATEGORY_ORDER if name in present]
    categories += sorted(present - set(categories))

    sources = []
    for row in rows:
        if row["来源"] not in sources:
            sources.append(row["来源"])

    # Group each category's rows under their subcategory, keeping the CSV's
    # first-seen order of subcategories and its order inside each one.
    groups = OrderedDict((name, OrderedDict()) for name in categories)
    ordered = []
    for name in categories:
        for row in rows:
            if row["分类"] != name:
                continue
            sub = row["子类"].strip()
            groups[name].setdefault(sub, []).append(row)
        for sub_rows in groups[name].values():
            ordered.extend(sub_rows)

    if len(ordered) != len(rows):
        raise SystemExit(f"row count changed while grouping: {len(ordered)} != {len(rows)}")

    total = len(ordered)
    print(f"packing {total} icons from {library}", flush=True)
    started = time.time()
    pack = bytearray()
    spans = []
    shared = {}
    duplicates = 0
    paths = [checked_rel(row["文件"]) for row in ordered]
    for position, rel in enumerate(paths):
        if rel is None:
            raise SystemExit(f"invalid or empty file path at row {position}: {ordered[position]['文件']!r}")
        if not os.path.isfile(os.path.join(library, rel)):
            raise SystemExit(f"missing file: {rel}")

    with ProcessPoolExecutor(
        max_workers=WORKERS, initializer=_init_worker, initargs=(library,)
    ) as pool:
        for position, (row, rel, thumb) in enumerate(
            zip(ordered, paths, pool.map(make_thumb, paths, chunksize=32))
        ):
            digest = hashlib.blake2b(thumb, digest_size=16).digest()
            span = shared.get(digest)
            if span is None:
                start = len(pack)
                pack.extend(thumb)
                span = (start, len(thumb))
                shared[digest] = span
            else:
                duplicates += 1
            spans.append(span)
            if (position + 1) % 2000 == 0 or position + 1 == total:
                print(
                    f"  {position + 1}/{total}  pack {len(pack) / 1048576:.1f} MiB  "
                    f"{time.time() - started:.0f}s",
                    flush=True,
                )

    category_index = {name: index for index, name in enumerate(categories)}
    source_index = {name: index for index, name in enumerate(sources)}
    items = []
    for row, rel, (offset, length) in zip(ordered, paths, spans):
        try:
            width = int(row["宽"])
            height = int(row["高"])
            size = int(row["字节"])
        except ValueError as error:
            raise SystemExit(f"bad size for {rel}: {error}") from error
        items.append(
            [
                row["名称"].strip(),
                category_index[row["分类"]],
                row["子类"].strip(),
                row["细类"].strip(),
                row["地区"].strip(),
                row["稀有度"].strip(),
                row["游戏ID"].strip(),
                row["望月图标名"].strip(),
                width,
                height,
                size,
                rel,
                source_index[row["来源"]],
                1 if row["底纹"].strip() == "是" else 0,
                offset,
                length,
            ]
        )

    payload = {"thumbSize": SIZE, "categories": categories, "sources": sources, "items": items}
    digest = hashlib.sha1()
    digest.update(pack)
    digest.update(json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
    index = {"rev": digest.hexdigest()[:12], **payload}
    text = json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n"

    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "thumbs.pak"), "wb") as handle:
        handle.write(pack)
    with open(os.path.join(out, "index.json"), "w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)

    print(
        f"wrote {total} icons, {len(shared)} thumbnails ({duplicates} shared), "
        f"thumbs {len(pack) / 1048576:.1f} MiB, index {len(text.encode('utf-8')) / 1048576:.2f} MiB, "
        f"rev {index['rev']}",
        flush=True,
    )


if __name__ == "__main__":
    main()
