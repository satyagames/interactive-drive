"""
Build the project's typeface files from Inter (doc 16 V5).

    python tools/make-fonts.py [--source <Inter.woff2>]

Source: Inter Variable 4.001, SIL Open Font License 1.1, as bundled with Blender 5.x
(<Blender>/<version>/datafiles/fonts/Inter.woff2; nothing is downloaded). Writes:

  src/assets/fonts/inter-latin.woff2   the web font: Basic Latin, Latin-1 and common punctuation, both axes
                                       (wght 100-900, opsz) kept; Vite hashes it from src/styles.css
  blender/fonts/Inter-ExtraBold.ttf    a static wght 800 instance for the extruded 3D titles: Blender reads only a
                                       variable font's default (400) weight
  OFL.txt beside each                  the licence travels with the font (OFL 1.1 section 2)

Needs fontTools with brotli (pip install fonttools brotli); dev-only, like the Blender scripts.
"""

import argparse
import glob
import os
import shutil

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, 'src', 'assets', 'fonts', 'inter-latin.woff2')
BLENDER_OUT = os.path.join(ROOT, 'blender', 'fonts', 'Inter-ExtraBold.ttf')
# Basic Latin, Latin-1 Supplement, general punctuation, currency, arrows used on signs.
UNICODES = '0020-007E,00A0-00FF,2010-2027,2030-203A,20AC,2190-2193,21B5,2122'


def find_source():
    for pattern in ('C:/Program Files/Blender Foundation/Blender 5.*/5.*/datafiles/fonts/Inter.woff2',
                    '/Applications/Blender.app/Contents/Resources/5.*/datafiles/fonts/Inter.woff2',
                    '/usr/share/blender/5.*/datafiles/fonts/Inter.woff2'):
        hits = sorted(glob.glob(pattern))
        if hits:
            return hits[-1]
    raise SystemExit('Inter.woff2 not found: pass --source <path to Blender\'s datafiles/fonts/Inter.woff2>')


def find_licence(source):
    # <Blender>/<version>/datafiles/fonts/Inter.woff2 -> <Blender>/license/spdx/OFL-1.1.txt
    base = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(source))))
    path = os.path.join(base, 'license', 'spdx', 'OFL-1.1.txt')
    if not os.path.exists(path):
        raise SystemExit(f'OFL-1.1.txt not found next to the Blender install ({path})')
    return path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source')
    args = parser.parse_args()
    source = args.source or find_source()
    licence = find_licence(source)
    print(f'[fonts] source {source}')

    # Web font: subset, keep the variation axes.
    font = TTFont(source)
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['kern', 'liga', 'calt', 'tnum', 'case']
    options.name_IDs = ['*']
    options.notdef_outline = True
    sub = subset.Subsetter(options)
    sub.populate(unicodes=subset.parse_unicodes(UNICODES))
    sub.subset(font)
    os.makedirs(os.path.dirname(WEB), exist_ok=True)
    font.flavor = 'woff2'
    font.save(WEB)
    print(f'[fonts] {WEB} ({os.path.getsize(WEB)} bytes)')

    # Blender: a static ExtraBold instance (TTF), same subset.
    font = TTFont(source)
    static = instancer.instantiateVariableFont(font, {'wght': 800, 'opsz': 32})
    sub = subset.Subsetter(subset.Options())
    sub.populate(unicodes=subset.parse_unicodes(UNICODES))
    sub.subset(static)
    static.flavor = None
    os.makedirs(os.path.dirname(BLENDER_OUT), exist_ok=True)
    static.save(BLENDER_OUT)
    print(f'[fonts] {BLENDER_OUT} ({os.path.getsize(BLENDER_OUT)} bytes)')

    for folder in (os.path.dirname(WEB), os.path.dirname(BLENDER_OUT)):
        shutil.copyfile(licence, os.path.join(folder, 'OFL.txt'))


main()
