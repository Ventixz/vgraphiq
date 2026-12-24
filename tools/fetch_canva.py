"""Download the Canva export (page JPGs + PDF) and build contact sheets + per-page text.

usage: python fetch_canva.py <export-result.txt> <pdf-url-file> <out-dir>
"""
import json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw

result, pdf_url, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
pages, sheets = out / "pages", out / "sheets"
pages.mkdir(parents=True, exist_ok=True)
sheets.mkdir(exist_ok=True)

urls = re.findall(r'https://export-download\.canva\.com/[^"\s]+', result.read_text(encoding="utf8"))


def grab(job):
    url, dest = job
    if not dest.exists():
        dest.write_bytes(urllib.request.urlopen(url, timeout=120).read())
    return dest


jobs = [(u, pages / f"{i:03d}.jpg") for i, u in enumerate(urls, 1)]
jobs.append((pdf_url.read_text().strip(), out / "vgraphiq.pdf"))
with ThreadPoolExecutor(8) as pool:
    files = list(pool.map(grab, jobs))

# 3 x 4 contact sheets, numbered
imgs = files[:-1]
W, H = 640, 360
for s in range(0, len(imgs), 12):
    sheet = Image.new("RGB", (W * 3, (H + 22) * 4), "#222")
    draw = ImageDraw.Draw(sheet)
    for k, f in enumerate(imgs[s:s + 12]):
        x, y = (k % 3) * W, (k // 3) * (H + 22)
        draw.text((x + 6, y + 5), f.stem, fill="white")
        sheet.paste(Image.open(f).convert("RGB").resize((W - 4, H)), (x, y + 22))
    sheet.save(sheets / f"sheet-{s // 12 + 1:02d}.jpg", quality=88)

doc = pymupdf.open(out / "vgraphiq.pdf")
text = {i + 1: p.get_text().strip() for i, p in enumerate(doc)}
(out / "text.json").write_text(json.dumps(text, indent=1, ensure_ascii=False), encoding="utf8")
fonts = sorted({f[3] for p in doc for f in p.get_fonts()})
links = [(i + 1, l.get("uri") or l.get("page")) for i, p in enumerate(doc) for l in p.get_links()]
print(len(imgs), "pages;", len(doc), "pdf pages")
print("fonts:", fonts)
print("links:", len(links), links[:80])
