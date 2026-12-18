"""Subset a pinned Noto Sans KR 2.004 static Regular instance (fontTools 4.60.2).

Usage: python3 scripts/story-font.py /path/to/NotoSansKR-regular.ttf
See README.md for source provenance, the input SHA-256, and coverage.
"""
import hashlib
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

source = Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest() == 'ed3edaacf95d794876bf4773d58a2dde0731b61b2107207f22fa51b8f882a4ea'
font = TTFont(source, recalcTimestamp=False)
options = subset.Options()
options.name_IDs = ['*']
subsetter = subset.Subsetter(options)
coverage = (
    (0x20, 0xFF),       # Basic Latin and Latin-1
    (0x1100, 0x11FF),   # Hangul jamo
    (0x2000, 0x206F),   # General punctuation
    (0x2190, 0x21FF),   # Arrows
    (0x3000, 0x303F),   # CJK punctuation
    (0x3130, 0x318F),   # Hangul compatibility jamo
    (0xAC00, 0xD7A3),   # All 11,172 modern Hangul syllables
)
subsetter.populate(unicodes=[cp for first, last in coverage for cp in range(first, last + 1)])
subsetter.subset(font)
# The pinned static instance retains the variable source's Thin names despite
# its 400 weight. Give the derivative an unambiguous family and style.
names = {1: 'FullInLove Noto Sans KR', 2: 'Regular', 3: 'FullInLove Noto Sans KR 2.004',
         4: 'FullInLove Noto Sans KR Regular', 6: 'FullInLoveNotoSansKR-Regular',
         16: 'FullInLove Noto Sans KR', 17: 'Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
output = Path('templates/story/assets/ko.ttf')
font.save(output)
Path('catalog/assets/ko.ttf').write_bytes(output.read_bytes())
