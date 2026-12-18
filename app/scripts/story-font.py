"""Regenerate the story and dialogue fonts with fontTools from galmuri@2.40.3."""
import hashlib
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

source = Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest() == '2c709890595668f7bdb6df408420fda957dde0288e95b31a1cc17a2ab98b4b4f'
font = TTFont(source, recalcTimestamp=False)
options = subset.Options()
options.name_IDs = ['*']
subsetter = subset.Subsetter(options)
coverage = (
    (0x20, 0xFF),       # Basic Latin and Latin-1 punctuation
    (0x2000, 0x206F),   # General punctuation
    (0x2190, 0x21FF),   # Arrows, including the dialogue controls
    (0x3000, 0x303F),   # CJK punctuation
    (0x3130, 0x318F),   # Hangul compatibility jamo
    (0xAC00, 0xD7A3),   # All 11,172 modern Hangul syllables
)
subsetter.populate(unicodes=[cp for first, last in coverage for cp in range(first, last + 1)])
subsetter.subset(font)
for record in font['name'].names:
    if record.nameID in (1, 3, 4, 6, 16):
        record.string = 'FullInLoveHangul'.encode(record.getEncoding())
output = Path('templates/story/assets/ko.ttf')
font.save(output)
Path('catalog/assets/ko.ttf').write_bytes(output.read_bytes())
