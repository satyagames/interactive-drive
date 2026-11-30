"""
python composites.py  -> ../../../../../../_reference/lookdev-V8/*.jpg   (OUTSIDE the repo, CLAUDE.md rule 1)

Three-up boards for the owner to look at locally: the 2019 reference frame | our V0 frame | our V8 frame, same moment.
The reference frames are the reference's art and never enter the repo; neither do these composites. The in-repo
board (../README.md) shows V0 | V8 only.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
LOOKDEV = os.path.normpath(os.path.join(HERE, '..', '..'))
REPO = os.path.normpath(os.path.join(LOOKDEV, '..', '..', '..'))
REF = os.path.normpath(os.path.join(REPO, '..', '_reference', 'lookdev-V0'))
OUT = os.path.normpath(os.path.join(REPO, '..', '_reference', 'lookdev-V8'))
V0 = os.path.join(LOOKDEV, 'V0', 'ours')
V8 = os.path.join(LOOKDEV, 'V8', 'frames')

# board name: (reference frame, V0 frame, V8 frame)
PAIRS = {
    'intro-loading': ('ref-intro-0-loading.png', 'intro-0-ready-high.jpg', 'intro-0-ready-high.jpg'),
    'intro-start': ('ref-intro-0.5s.png', 'intro-0.4s-high.jpg', 'intro-0.4s-high.jpg'),
    'intro-letters': ('ref-intro-1.5s.png', 'intro-2.0s-high.jpg', 'intro-2.0s-high.jpg'),
    'intro-control': ('ref-intro-3.0s.png', 'intro-3.5s-high.jpg', 'intro-3.5s-high.jpg'),
    'intro-settled': ('ref-intro-6.0s.png', 'intro-6.0s-high.jpg', 'intro-6.0s-high.jpg'),
    'floor-controls': ('ref-floor-controls-tiles.png', 'intro-3.5s-high.jpg', 'intro-3.5s-high.jpg'),
    'signs': ('ref-crossroads-signs.png', 'toolkit-props-high.jpg', 'toolkit-props-high.jpg'),
    'driving': ('ref-intro-drive.png', 'rfp_gate-high.jpg', 'rfp_gate-high.jpg'),
}
W = 640


def tile(path, label):
    if not os.path.exists(path):
        img = Image.new('RGB', (W, 360), (40, 40, 40))
        ImageDraw.Draw(img).text((12, 170), f'missing: {os.path.basename(path)}', fill=(255, 255, 255))
    else:
        img = Image.open(path).convert('RGB')
        img = img.resize((W, round(img.height * W / img.width)))
    bar = Image.new('RGB', (W, 28), (26, 26, 26))
    try:
        font = ImageFont.truetype('arial.ttf', 16)
    except OSError:
        font = ImageFont.load_default()
    ImageDraw.Draw(bar).text((10, 5), label, fill=(255, 255, 255), font=font)
    out = Image.new('RGB', (W, img.height + 28), (0, 0, 0))
    out.paste(bar, (0, 0))
    out.paste(img, (0, 28))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    made = []
    for name, (ref, v0, v8) in PAIRS.items():
        tiles = [tile(os.path.join(REF, ref), f'2019 reference  ({ref})'), tile(os.path.join(V0, v0), f'V0, 2026-11-28  ({v0})'), tile(os.path.join(V8, v8), f'V8, 2026-11-30  ({v8})')]
        h = max(t.height for t in tiles)
        board = Image.new('RGB', (W * 3 + 16, h), (0, 0, 0))
        for i, t in enumerate(tiles):
            board.paste(t, (i * (W + 8), 0))
        path = os.path.join(OUT, f'{name}.jpg')
        board.save(path, quality=88)
        made.append(path)
    print('\n'.join(made))


if __name__ == '__main__':
    sys.exit(main())
