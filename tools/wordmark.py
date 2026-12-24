"""Outline the VGRAPHIQ wordmark from the deck's PDF into one SVG path (shapes only, no font shipped).
usage: PYTHONPATH=<fonttools dir> python tools/wordmark.py > assets/wordmark.txt"""
import io, sys, pymupdf
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
doc = pymupdf.open("reference/vgraphiq.pdf")
page = doc[1]
for f in page.get_fonts(full=True):
    if "IntroRust" not in f[3]: continue
    buf = doc.extract_font(f[0])[3]
    font = TTFont(io.BytesIO(buf)); gs = font.getGlyphSet(); order = font.getGlyphOrder()
    print("glyphs", [(i, g, gs[g].width) for i, g in enumerate(order) if gs[g].width][:20], font["head"].unitsPerEm, file=sys.stderr)
    # PDF text trace gives glyph ids in reading order
    for t in page.get_texttrace():
        if "IntroRust" in t["font"]:
            chars = "".join(chr(c[0]) for c in t["chars"]); print(repr(chars), t["size"], file=sys.stderr)
            if chars.strip().upper() == "VGRAPHIQ":
                s = 1000 / font["head"].unitsPerEm; x0 = t["chars"][0][2][0]; k = 1000 / t["size"]
                out = []
                for code, gid, org, _ in t["chars"]:
                    pen = SVGPathPen(gs, ntos=lambda v: f"{v:.0f}")
                    gs[order[gid]].draw(TransformPen(pen, (s, 0, 0, -s, (org[0] - x0) * k, 750)))
                    out.append(pen.getCommands())
                print("\n".join(out)); sys.exit()
