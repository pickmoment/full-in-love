import { blank, png } from '../../project/png.ts'

// The two instruments share the same midnight enamel, brass and glass.
const palette: Record<string, number> = {
  '#': 0x11152e,
  n: 0x20234a,
  m: 0x353469,
  l: 0x615aa4,
  v: 0xa291e0,
  b: 0x1c4388,
  d: 0x1760ad,
  t: 0x178cbe,
  c: 0x2ccbd1,
  i: 0x90fbee,
  o: 0x94443a,
  a: 0xd56a32,
  g: 0xf1a437,
  y: 0xffde72,
  w: 0xfff9d6,
}

function plate() {
  const image = blank(48, 48)
  function dot(x: number, y: number, key: string) {
    if (key === '.') return
    const color = palette[key]
    if (color === undefined || x < 0 || y < 0 || x >= 48 || y >= 48) throw Error('천문대 그림 좌표 오류')
    image.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], 4 * (y * 48 + x))
  }
  function draw(x: number, y: number, rows: string[]) {
    rows.forEach((row, j) => [...row].forEach((c, i) => dot(x + i, y + j, c)))
  }
  function star(x: number, y: number) {
    draw(x - 2, y - 2, ['..y..', '..w..', 'ywwwy', '..w..', '..y..'])
  }
  function finish() {
    const mask = image.data.slice()
    const filled = (x: number, y: number) => x >= 0 && x < 48 && mask[4 * (y * 48 + x) + 3]
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 48; x++) {
        if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)))
          dot(x, y, '#')
      }
    return png(image)
  }
  return { dot, draw, star, finish }
}

export function observatory() {
  const { draw, star, finish } = plate()
  star(9, 9)
  star(41, 21)
  draw(4, 18, ['.i.', 'iwi', '.i.'])
  // Floating foundation, ring balcony and lanterns.
  draw(5, 28, [
    '...ymmmmmmmmmmnnnnnnnnnnnnnnnnnng...',
    '...gvlmmiimmlvmmmnngnnmmmiimnmnna...',
    '...gvllmiwimllmmnggyggnmmiwmnmnna...',
    '...gvlmmiwimllmng#ttt#gnmiwmnmnna...',
    '...gllmmiiimllmg#ciict#gmiimnmnno...',
    '.yagllmmnnmmllmg#tccct#gmnmmnmnngo..',
    '.g#ggyyyyyyyyyyggggggggggggggggoga..',
    '.g#mvvmlmmmlmmmnnbdddbnnmmmmnmmnon..',
    'wyyyyyyyyyyyyyyggggggggggggggaaaaaag',
    'gggggggggggggggaaaaaaaaaaaaaaooooooo',
    '..llvvlmmmlmmmnnbddddbnnnmmnnnnnnn..',
    '....mmlmlmmmnnbttccccttbnnmnnnnn....',
    '.......nnnnnnbttiiiiitttbnnnn.......',
    '..........nnnnnntccctnnnnn..........',
    '.............mnnbdtdbnnmm...........',
    '.................bcb................',
    '..................i.................',
  ])
  // Ribbed copper dome with a slit opening to the night sky.
  draw(5, 10, [
    '...............yyyyyy...............',
    '............ygggggggggga............',
    '..........giiiccgyctttdgga..........',
    '........giiicttgytcttttddbg.........',
    '.......giiccttgytccccg#n#dbg........',
    '......giictttgytcccctg#n##dbg.......',
    '.....giictctgytccccttg#n##nbbg......',
    '....gccttttgytcccccttg##n##nbbg.....',
    '....ycttttgytccccttttg##n##nbbg.....',
    '...gyttttgytcccctttttg##n###nbba....',
    '...gttttgytccctttttddg##nn##nbba....',
    '..gyttttgtcttttttddddg##nn##nbbba...',
    '..gttttgytttttddddddbg##nn##nbbba...',
    '..gdddggddddddbbbbbbbg##nn##nbbba...',
    '.wyyyyyyyyyyyyyyyygggggggggggggggaa.',
    '.gggggggggggggggggaaaaaaaaaaaaaaaoo.',
    '..mnmllvllmlmlmlmlmmnmnmnmnmmmnmnm..',
    '..gyyyyyyyyyyygggggggggggaaaaaaaao..',
  ])
  draw(19, 2, [
    '....w....',
    '...ywy...',
    '..ywwwy..',
    '...ywy...',
    '....g....',
    '....g....',
    '..gyygg..',
    '.gyyyygg.',
  ])
  draw(25, 5, [
    '............ygy..',
    '...........ywgyi.',
    '.........ggyygyi.',
    '.......ggyyllgytc',
    '.....gyyvlmlmagy.',
    '....gygvlmmaggo..',
    '..gyvlymnggo.....',
    '.gyvllggo........',
    'aytmngo..........',
    '.ango............',
  ])
  return finish()
}

export function telescope() {
  const { dot, draw, star, finish } = plate()
  star(6, 13)
  star(21, 5)
  star(41, 31)
  draw(12, 6, ['.c.', 'cic', '.c.'])
  draw(34, 38, ['.c.', 'cic', '.c.'])
  // Three tapered brass feet and a toothed focusing wheel.
  for (let j = 0; j < 19; j++) {
    const d = Math.floor(j * 0.61)
    const band = j < 3 || j === 11 || j > 16
    draw(22, 24 + j, [band ? 'yggo' : 'lmnn'])
    for (const x of [20 - d, 25 + d]) draw(x, 25 + j, [band ? 'wyga' : 'vlmn'])
  }
  draw(17, 18, [
    '....yyyyy....',
    '..ygggaaagg..',
    '.ygmmmnnnnag.',
    '.gmlvllmmnna.',
    'ygmvgyygnnnao',
    'ygmlgwiglnnao',
    'ggnngccgnnnao',
    '.gnnnmmnnnao.',
    '.agnnnnnnngo.',
    '..aggggggga..',
    '....aaaoo....',
  ])
  // Draw in barrel coordinates. Each string is a cross-section of the tube.
  const sections: [number, string][] = [
    [-19, 'wgggo'],
    [-17, 'vlm'],
    [-13, 'gggag'],
    [-12, 'vllmmnn'],
    [-7, 'wyyygggao'],
    [-5, 'vvllmmnnn'],
    [-1, 'wygggggaaoo'],
    [1, 'vvlllmmmnnn'],
    [8, 'wyyyggggaaaao'],
    [10, 'vvllmmmnnnn'],
    [13, 'yyygggggaaaao'],
    [16, 'wwwyygggggaaaoo'],
    [18, 'ggaaaaaoooo'],
  ]
  for (let y = 1; y < 37; y++)
    for (let x = 1; x < 47; x++) {
      const along = Math.round((x - 22) * 0.875 - (y - 18) * 0.484)
      const across = Math.round((x - 22) * 0.484 + (y - 18) * 0.875)
      const ramp = sections.find(([end]) => along <= end)?.[1]
      if (!ramp || along < -21) continue
      const color = ramp[across + Math.floor(ramp.length / 2)]
      if (color) dot(x, y, color)
    }
  draw(33, 3, [
    '..yyggg....',
    '.ywiiccga..',
    '.giiiccctg.',
    '.gicwtcttg.',
    '.gcttcttdba',
    '..gtttdddbb',
    '..gdtdddbba',
    '...gddbbbao',
    '....gabbao.',
    '.....ago...',
  ])
  return finish()
}
