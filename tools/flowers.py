"""Draws the meadow flower clump into cell 8 of the plant atlas (own artwork). Usage: python3 -I tools/flowers.py assets/<dir>/flora_a.webp"""
import math, random, sys
from PIL import Image, ImageDraw, ImageFilter
path, C, S = sys.argv[1], 512, 4
R = random.Random(12); N = C * S; img = Image.new('RGBA', (N, N), (60, 84, 34, 0)); d = ImageDraw.Draw(img)
def mix(a, b, t): return tuple(int(x + (y - x) * t) for x, y in zip(a, b))
def curve(x0, y0, x1, y1, bend, n=24):
    return [(x0 + (x1 - x0) * t + bend * math.sin(t * 1.57) * (1 - t) * 2, y0 + (y1 - y0) * t) for t in (i / n for i in range(n + 1))]
def blade(p, w, a, b):
    for i in range(len(p) - 1):
        t = i / len(p); k = w * (max(0, math.sin(min(1, t * 1.15 + .25) * 3.1416)) * .8 + .2) * (1 - t * .6); (x0, y0), (x1, y1) = p[i], p[i + 1]; l = math.hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / l * k, (x1 - x0) / l * k
        d.polygon([(x0 + nx, y0 + ny), (x0, y0), (x1, y1), (x1 + nx, y1 + ny)], fill=mix(a, b, t) + (255,)); d.polygon([(x0 - nx, y0 - ny), (x0, y0), (x1, y1), (x1 - nx, y1 - ny)], fill=mix(mix(a, b, t), (0, 0, 0), .16) + (255,))
def petal(x, y, a, l, w, c):
    q = []; ca, sa = math.cos(a), math.sin(a)
    for i in range(13): t = i / 12; r = w * max(0, math.sin(t * 3.1416)) ** .7; q.append((t * l, r))
    pts = q + [(u, -v) for u, v in reversed(q)]; d.polygon([(x + u * ca - v * sa, y + u * sa + v * ca) for u, v in pts], fill=c + (255,)); d.line([(x, y), (x + l * .8 * ca, y + l * .8 * sa)], fill=mix(c, (60, 0, 60), .3) + (255,), width=4)
def daisy(x, y, r, sq):
    n = R.randint(9, 12); o = R.random() * 6
    for ring, k in ((1, 0), (.74, .5)):
        for i in range(n): a = o + (i + k) / n * 6.283; e = math.atan2(math.sin(a) * sq, math.cos(a)); petal(x, y, e, r * ring * math.hypot(math.cos(a), math.sin(a) * sq), r * .17, mix((214, 62, 176), (244, 150, 222), R.random() * .8 + (0 if ring == 1 else .2)))
    d.ellipse([x - r * .27, y - r * .27 * sq, x + r * .27, y + r * .27 * sq], fill=(226, 172, 44, 255)); d.ellipse([x - r * .15, y - r * .2 * sq, x + r * .12, y + r * .05], fill=(246, 206, 92, 255))
def spike(x, y, h, w):
    m = 15
    for j in range(m):
        t = j / m; yy = y + h * (1 - t); ww = w * (1 - t * .72)
        for i in range(5): xx = x + (i / 2 - 1) * ww * .8 + R.uniform(-6, 6); petal(xx, yy + abs(i - 2) * 5, (i / 2 - 1) * -.9 + 1.57, ww * .72, ww * .26, mix((170, 46, 168), (238, 134, 226), R.random() * .7 + .3 * t))
G0, G1 = (46, 70, 26), (104, 136, 52)
for i in range(46): x = N * (.5 + R.gauss(0, .13)); blade(curve(x, N, x + R.gauss(0, .17) * N, N * (1 - R.uniform(.25, .62)), R.uniform(-90, 90)), R.uniform(9, 19), G0, mix(G1, (150, 160, 70), R.random() * .5))
heads = []
for i in range(15): x = N * (.5 + R.gauss(0, .10)); tx = N * (.08 + .84 * (i + R.random()) / 15); ty = N * (.10 + .42 * R.random()); p = curve(x, N, tx, ty, (tx - x) * .2); [d.line([p[j], p[j + 1]], fill=mix(G0, G1, j / 24) + (255,), width=13) for j in range(24)]; heads.append((ty, tx, i))
for ty, tx, i in sorted(heads, reverse=True):
    tx = min(max(tx, N * .09), N * .91)
    if i % 3 == 1: spike(tx, ty, N * .19, N * .036)
    else: daisy(tx, ty, N * R.uniform(.062, .085), R.uniform(.55, .95))
small = img.resize((C, C), Image.LANCZOS); a = small.getchannel('A'); base = small.copy()
for r in (2, 4, 8, 16): b = small.filter(ImageFilter.GaussianBlur(r)); b.putalpha(b.getchannel('A').point(lambda v: 255 if v > 6 else 0)); base = Image.composite(base, b, base.getchannel('A').point(lambda v: 255 if v > 40 else 0))   # colour bleed under the edge
rgb = base.convert('RGB'); rgb.putalpha(a); at = Image.open(path).convert('RGBA'); at.paste(rgb, (at.width - C, at.height - C)); at.save(path, 'WEBP', quality=88, method=6, exact=True); at.crop((at.width - C, at.height - C, at.width, at.height)).save('/dev/stdout' if len(sys.argv) < 3 else sys.argv[2], 'PNG')
