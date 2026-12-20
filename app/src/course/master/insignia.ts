import { blank, png } from '../../project/png.ts'

// A 4 × 3 sheet. Each 16 px tile stays individually editable in the pixel studio.
// Letters mark the enamel colours, with a navy keyline added around every shape.
const palette: Record<string, number> = {
  k: 0x111932,
  w: 0xfff8d9,
  y: 0xffd65c,
  o: 0xea853d,
  r: 0xde4550,
  p: 0xff94aa,
  a: 0x96fff2,
  t: 0x29cdbd,
  c: 0x91dcff,
  b: 0x478be6,
  n: 0x39448b,
  v: 0xba8afa,
  g: 0xb6f574,
  l: 0x4cbf78,
  d: 0x883457,
}
const marks = [
  [
    '.......wwwwww',
    '........wwwwc',
    '.........wccc',
    '........wccbc',
    '.......wccc.c',
    '......wccb..c',
    '..y..wccb....',
    '..oywccb.....',
    '...oyyb......',
    '...yyoy......',
    '..yy..o......',
    '.oo..........',
    'oo...........',
  ],
  [
    '.....ww......',
    '...wwwyyy....',
    '.wwyyaayyyyo.',
    'wyyaaaaaccyyo',
    'wyabcccccbbyo',
    'wyabccyybbbyo',
    'wyaabboybbbyo',
    '.yaabbbbbbyo.',
    '.yyaabbbbyyo.',
    '..oyaabbbyo..',
    '...oyabbbo...',
    '....oybbo....',
    '.....oyo.....',
  ],
  [
    '....wwwww....',
    '....wwwww....',
    '....wwwww....',
    'wwwwwwwwwwwww',
    'wwwwwrrrwwwww',
    'wwwwrrrrrwwww',
    'wwwwwrrrwwwww',
    'ccwwwrrrwwwcc',
    'ccccwwwwwcccc',
    '....ccccc....',
    '....ccccc....',
  ],
  [
    '.ww....aa....',
    '.wwv...aat...',
    '..wwv...aat..',
    '...wwv...aat.',
    '....wvv...att',
    '....vnn...tbb',
    '...vvn...ttb.',
    '..vvn...ttb..',
    '.vvn...ttb...',
    '.vn....tb....',
  ],
  [
    '....wwggg....',
    '..wwggggggg..',
    '.wwggggggggl.',
    'wwgggggggggll',
    'wggggggggggll',
    'ggkkkgggkkkll',
    'glkkkgggkkkll',
    '.lggggkggggl.',
    '..llggkggll..',
    '...lglllgll..',
    '...gg.lg.ll..',
    '...ll.ll.ll..',
  ],
  [
    '....wwyyy....',
    '..wwyyyyyyo..',
    '.wyyoooooyyo.',
    'wyyoyyyyyooyy',
    'wyooywwyyyoyo',
    'wyooywwyyyoyo',
    'yyoyywwyyyoyo',
    'yyoyywwyyooyo',
    'oyoyywwyyooyo',
    'oyyoyyyyooyyo',
    '.oyyoooooyyo.',
    '..oyyyyyyyo..',
    '....ooooo....',
  ],
  [
    '......wwyyy..',
    '.....wwyyy...',
    '....wwyyy....',
    '...wwyyy.....',
    '..wwyyy......',
    '.wwwwyyyyyyyo',
    'wwwwyyyyyyyo.',
    '....oyyyyyo..',
    '....oyyyyo...',
    '....yyyy.....',
    '...oyyy......',
    '...oyy.......',
    '...oy........',
  ],
  [
    '......w......',
    '.....wwc.....',
    '....wwwcc....',
    '....wwccc....',
    '...wwwwccc...',
    '..wwywwccbc..',
    '.wwy.yyyc.bc.',
    'wy...oyo...bc',
    '.....oyo.....',
    '.....oyo.....',
    '..wwyyyyyyo..',
    '.....rrr.....',
    '.....ddd.....',
  ],
  [
    '......w......',
    '.....awa.....',
    '.c..cawa..c..',
    '..wc..w..cw..',
    '..cwccwccwc..',
    '.a..cawac..a.',
    'wwwwwwwwwwwww',
    '.c..cawac..c.',
    '..cwccwccwc..',
    '..wc..w..cw..',
    '.c..cawa..c..',
    '.....awa.....',
    '......c......',
  ],
  [
    '......w......',
    '.....wwy.....',
    '.....wwy.....',
    '....wwyyy....',
    '...wwypyyy...',
    '.wwwypppyyyy.',
    'wwwyppwppyyyo',
    '.yyoypppyyyo.',
    '...oyypyyo...',
    '....oyyyo....',
    '.....oyo.....',
    '.....oyo.....',
    '......o......',
  ],
  [
    '..wwwwww.....',
    '.wwcccccbb...',
    'wwccbbbbbbb..',
    'wccbbbbb.bbb.',
    'ccbbbyyy..bb.',
    'bbbbbyyy..bb.',
    '.bbbbooo..bb.',
    '....oyyo..b..',
    '...oyyo......',
    '..oyyo.......',
    '.oyyo........',
    'oyyo.........',
    'oo...........',
  ],
  [
    '......w......',
    '.....wwp.....',
    '....wwppp....',
    '....wpppr....',
    '...wppprrr...',
    '..wwpprrrrr..',
    '.wwpprrrrrrd.',
    '.wppprrrrrrd.',
    '.ppprrrryrrd.',
    '.prrrrryyrrd.',
    '..rrrrryyrd..',
    '...rrrdddd...',
    '....ddddd....',
  ],
]
export function insignia() {
  const sheet = blank(64, 48)
  marks.forEach((mark, i) => {
    const offsetX = (i % 4) * 16 + 1
    const offsetY = Math.floor(i / 4) * 16 + Math.floor((16 - mark.length) / 2)
    const put = (x: number, y: number, key: string) => {
      const c = palette[key]
      sheet.data.set([c >> 16, (c >> 8) & 255, c & 255, 255], 4 * ((offsetY + y) * sheet.width + offsetX + x))
    }
    for (const trace of [true, false]) {
      mark.forEach((row, y) =>
        [...row].forEach((key, x) => {
          if (key === '.') return
          if (trace) {
            put(x - 1, y, 'k')
            put(x + 1, y, 'k')
            put(x, y - 1, 'k')
            put(x, y + 1, 'k')
          } else put(x, y, key)
        }),
      )
    }
  })
  return png(sheet)
}
