"""Pictures for the people: skin without what the clothes hide, eyes, brows, lashes, hair."""
import sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw
from human import ROOT
OUT = sys.argv[1]
def skin(src, dst, spots, q=82):
    im = Image.open(ROOT + f'skins/{src}_2k.webp').convert('RGB'); s = im.width / 640
    soft = im.filter(ImageFilter.GaussianBlur(26)); m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m)
    # chest and groin are always covered: fill them from around
    big = np.asarray(im).copy()
    for x, y, r in spots:
        ring = im.crop([int((x - r * 1.8) * s), int((y - r * 1.8) * s), int((x + r * 1.8) * s), int((y + r * 1.8) * s)]).resize((9, 9), Image.BOX)
        a = np.asarray(ring).astype(float); a[2:7, 2:7] = (a[0].mean(0) + a[-1].mean(0) + a[:, 0].mean(0) + a[:, -1].mean(0)) / 4
        fill = Image.fromarray(a.astype(np.uint8)).resize((int(3.6 * r * s),) * 2, Image.BICUBIC)
        mask = Image.new('L', fill.size, 0); ImageDraw.Draw(mask).ellipse([fill.width * .16, fill.width * .16, fill.width * .84, fill.width * .84], fill=255)
        im.paste(fill, (int((x - r * 1.8) * s), int((y - r * 1.8) * s)), mask.filter(ImageFilter.GaussianBlur(fill.width * .07)))
    d = ImageDraw.Draw(im); d.rectangle([615 * s, 470 * s, 640 * s, 640 * s], fill=im.getpixel((int(608 * s), int(470 * s))))
    im.save(f'{OUT}/{dst}.webp', quality=q, method=6)
F = [(206, 191, 11), (280, 190, 11), (243, 405, 20)]; Ma = [(208, 194, 11), (281, 194, 11), (243, 400, 16)]
Ma2 = [(206, 193, 11), (280, 193, 11), (243, 400, 16)]
skin('young_caucasian_female2', 'skin-her', F); skin('young_caucasian_male', 'skin-him', Ma2)
skin('young_african_female', 'skin-her-dark', F); skin('young_african_male', 'skin-him-dark', Ma2 + [(243, 356, 30), (243, 372, 22)])
def cp(src, dst, size, q=80):
    im = Image.open(ROOT + src); im = im.resize((size, size), Image.LANCZOS) if im.width != size else im
    im.save(f'{OUT}/{dst}.webp', quality=q, alpha_quality=85, method=6)
cp('eyes/brownlight.webp', 'eyes', 512); cp('textures/eyebrows-eyebrow001.webp', 'brows-her', 256, 70); cp('textures/eyebrows-eyebrow007.webp', 'brows-him', 256, 70)
cp('textures/eyelashes-eyelashes01.webp', 'lashes', 256, 70)
cp('textures/hair-short02.webp', 'hair-short', 768, 62)
cp('textures/hair-rehmanpolanski_hair_bun_brown.webp', 'hair-bun', 768, 62); cp('textures/hair-ponytail01.webp', 'hair-long', 768, 62)
cp('textures/teeth-teeth_base.webp', 'teeth', 128, 78)
