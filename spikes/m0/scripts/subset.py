"""Regenerate the small M0 font with fontTools from galmuri@2.40.3."""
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
subsetter.populate(unicodes=list(range(32, 127)) + list(map(ord, '별을 모아요속도위치정상오류모드저장완료실패반전켜짐꺼짐')))
subsetter.subset(font)
for record in font['name'].names:
    if record.nameID in (1, 3, 4, 6, 16):
        record.string = 'FullInLoveM0'.encode(record.getEncoding())
font.save('fixture/assets/ko.ttf')
