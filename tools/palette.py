"""Sample brand colours and list embedded images from the Canva export."""
from PIL import Image
import pymupdf, collections
def px(p, pts):
    im = Image.open(f"pages/{p:03d}.jpg").convert("RGB"); w, h = im.size
    return [f"({x},{y})#%02x%02x%02x" % im.getpixel((int(x*w), int(y*h))) for x, y in pts]
print("size", Image.open("pages/001.jpg").size)
print("login btn", px(1, [(.56,.82),(.7,.82),(.8,.82),(.9,.82),(.95,.82)]))
print("logo", px(1, [(.1,.33),(.13,.42),(.18,.6),(.27,.36),(.33,.33),(.42,.45),(.42,.68)]))
print("hero", px(2, [(.01,.3),(.1,.4),(.2,.3),(.4,.5),(.7,.4),(.98,.4)]))
print("bg", px(4, [(.5,.17),(.98,.5),(.98,.75),(.3,.95),(.05,.95)]))
print("lesson bar", px(4, [(.06,.24),(.15,.24),(.3,.24)]))
print("sheet", px(12, [(.2,.5)]), "card", px(29, [(.3,.8)]))
print("table", px(7, [(.7,.24)]), "pill", px(21, [(.06,.075)]), "purple", px(111, [(.6,.75)]))
print("game node", px(22, [(.343,.198)]))
doc = pymupdf.open("vgraphiq.pdf")
seen = collections.OrderedDict()
for i, p in enumerate(doc, 1):
    for im in p.get_images(full=True):
        seen.setdefault(im[0], (i, im[2], im[3], im[1]))
print(len(seen), "images")
for x, v in seen.items():
    if v[1] > 150 and v[2] > 150: print(x, v)
