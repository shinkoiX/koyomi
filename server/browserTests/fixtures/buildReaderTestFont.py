# Synthetic ASCII glyphs for deterministic font-loading tests. Requires fonttools and brotli.
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
fb = FontBuilder(1000, isTTF=True)
chars = list(range(32, 127))
names = ['.notdef'] + [f'uni{c:04X}' for c in chars]
fb.setupGlyphOrder(names)
fb.setupCharacterMap({c: f'uni{c:04X}' for c in chars})
glyphs = {}
for name in names:
    pen = TTGlyphPen(None)
    if name != 'uni0020':
        pen.moveTo((100, 0)); pen.lineTo((900, 0)); pen.lineTo((900, 700)); pen.lineTo((100, 700)); pen.closePath()
    glyphs[name] = pen.glyph()
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({name: (1000, 0) for name in names})
fb.setupHorizontalHeader(ascent=800, descent=-200)
fb.setupNameTable({'familyName': 'Reader Test Wide', 'styleName': 'Regular', 'uniqueFontIdentifier': 'ReaderTestWide', 'fullName': 'Reader Test Wide', 'psName': 'ReaderTestWide'})
fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
fb.setupPost()
fb.font['head'].created = fb.font['head'].modified = 2082844800
fb.font.recalcTimestamp = False
fb.font.flavor = 'woff2'
fb.save(Path(__file__).with_name('reader-test-wide.woff2'))
