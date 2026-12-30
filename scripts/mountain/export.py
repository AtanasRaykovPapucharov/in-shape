"""Strips for the app: python3 export.py <folder of the renders> <public/worlds>"""
import sys, pathlib
from PIL import Image, ImageFilter
SRC, OUT = map(pathlib.Path, sys.argv[1:3]); W, H = 400, 3988
sky = Image.open(SRC / 'clouds.png').convert('RGBA')
for name, wide in (('tile', False), ('wide', True)):
    for i in range(6):
        im = Image.open(SRC / f'{name}{i}.png').convert('RGBA'); w = im.width; pre = 'trail-wide-' if wide else 'trail-'
        if i == 0:
            c = sky if wide else sky.crop((round(sky.width * 600 / 1600), 0, round(sky.width * 1000 / 1600), sky.height))
            c = c.resize((w, round(w * c.height / c.width)), Image.LANCZOS); a = c.getchannel('A').point(lambda v: round(v * .94)); c.putalpha(a)
            back = Image.new('RGBA', im.size); back.alpha_composite(c); back.alpha_composite(im); im = back
        else: im = im.convert('RGB')
        f = OUT / f'{pre}{i + 1}.webp'; im.save(f, quality=66 if wide else 70, alpha_quality=80, method=6); print(f.name, im.size, f.stat().st_size // 1024, 'KB')
