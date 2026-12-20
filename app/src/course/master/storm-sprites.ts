import { blank, png } from '../../project/png.ts'

// Each costume uses a five-colour ramp from the shadow to the sunlit edge.
// Letters are shared across the little storm crew and the eye of the storm.
const ink: Record<string, number> = {
  '#': 0x11132e,
  n: 0x252452,
  b: 0x3b4284,
  s: 0x7888ce,
  c: 0x73faff,
  w: 0xfff9da,
  g: 0xffcf43,
  o: 0xf47a30,
  a: 0xa6443d,
  r: 0xe73454,
  p: 0xff7490,
  v: 0x871e4c,
  m: 0x4c1847,
}
const sun = [0x8b3638, 0xd65c25, 0xffa41c, 0xffdc40, 0xfff496]
const rain = [0x1e3766, 0x166897, 0x18abb9, 0x4ee7d4, 0xc3ffed]
const dusk = [0x43245d, 0x7543a5, 0xa571e8, 0xd5a0ff, 0xffddff]

function sprite(ramp: number[], width = 32, height = 32) {
  const pixels = blank(width, height)
  const layer = (x: number, y: number, rows: string[]) => {
    for (const [dy, row] of rows.entries()) {
      for (const [dx, mark] of [...row].entries()) {
        if (mark === '.') continue
        const colour = ink[mark] ?? ramp[Number(mark) - 1]
        if (colour === undefined || x + dx >= width || y + dy >= height) throw Error('폭풍 도트 좌표 오류')
        pixels.data.set(
          [colour >> 16, (colour >> 8) & 255, colour & 255, 255],
          ((y + dy) * width + x + dx) * 4,
        )
      }
    }
  }
  // Leave the transparent corners open, even on single-pixel diagonal strokes.
  const finish = () => {
    const data = pixels.data
    const mask = data.slice()
    for (let i = 0; i < width * height; i++) {
      if (mask[i * 4 + 3]) continue
      if (
        [i - width, i + width, i % width ? i - 1 : -1, i % width < width - 1 ? i + 1 : -1].some(
          (j) => mask[j * 4 + 3],
        )
      )
        data.set([17, 19, 46, 255], i * 4)
    }
    return png(pixels)
  }
  return { layer, finish }
}

export function stormHero(index: number) {
  const { layer, finish } = sprite(index === 1 ? sun : index === 2 ? rain : dusk)
  // Wind-blown scarf, split coat with brass toggles and two boots.
  layer(1, 18, [
    '.ppprr.........',
    '..rrrprrrrvv...',
    '....vrrrprrrv..',
    '...vrrvvrrvvv..',
    '.rrvv..vvv.....',
    'vv.......v.....',
  ])
  layer(6, 19, [
    '....11111111.....',
    '...3422222111....',
    '..54124w5543331..',
    '.5411344g44221331',
    '.41#3344o44221#22',
    '.an#4422222321#nn',
    '.ng#gggagggooo#ag',
    '..#3211###11112..',
    '...nnnn...nnnn...',
    '..sbbbn...bbsbbn.',
    '..nnnnn...nnnnnn.',
  ])
  if (index === 1) {
    layer(3, 1, [
      '..5...............5.',
      '..55.............54.',
      '..545..........5544.',
      '..54443.55555544443.',
      '...543455444444432..',
      '...3455444444444432.',
      '...4544444544444443.',
      '..454444455444444432',
      '..544444554455544432',
      '.4544444555555444432',
      '.5444444555544444332',
      '.54443n3554433nn3332',
      '.5433nnn33n3nnnnn332',
      '.543nnnnn3nnnnnnn132',
      '.543n##ww####ww##132',
      '.443n##ww####ww##132',
      '.3431##gc####gc##132',
      '..332#b########b#12.',
      '...3211nnnnnnnn112..',
      '....3ppprrrrrrrrv...',
      '.....vrrrppprrvv....',
      '.....vvvrrrrvv......',
    ])
    layer(22, 6, [
      '......w..',
      '.....wg..',
      '....wgo..',
      '...wgg...',
      '..wwggggg',
      '.wgggggw.',
      '....ogw..',
      '...ogw...',
      '..ogw....',
      '.ow..c...',
      '..g..gc..',
      '...wg....',
      '...oo....',
      '...ga....',
      '...ga....',
      '..#ga....',
      '.bnga....',
      '.nnga....',
      '.#oga....',
      '...oa....',
      '...g.....',
      '...a.....',
    ])
  } else if (index === 2) {
    layer(2, 1, [
      '...ppppprrrr.........',
      '..prrrrrppprrv.......',
      '.prrvvvvvrrpprv......',
      '.rv......vrrrpv......',
      'v........vrrrrv......',
      '.........agggoa......',
      '.......5544g44433....',
      '.....554443g3444433..',
      '....5444333g33334432.',
      '.w..5433333g33333332w',
      '.wg5432222ogo222233go',
      '.wggggoooogwgoooogggo',
      '..wggggggwgogwgggggo.',
      '...223nnnnngnnnnn32..',
      '...532n#ww#g#ww##32..',
      '...5321#cc#g#cc##32..',
      '...4321#bb#g#bb##22..',
      '....4322nn121nn1232..',
      '....3323#3#3#3#332...',
      '.....22#2#2#2#222....',
      '......gggggggggo.....',
      '......vooooooov......',
    ])
    layer(19, 13, [
      '.......55...',
      '.....554....',
      '....5442....',
      '....5431..55',
      '5...#221.543',
      '54..#gg#5432',
      '544#gwwg432.',
      '.432gggo#1..',
      '...1#oo#....',
      '..n#1443....',
      '..nn#343....',
      '...#..44....',
      '.......55...',
    ])
  } else {
    layer(1, 1, [
      '.......55555555.........',
      '.....55444444333........',
      '....5443333333433.......',
      '...54331..23333433......',
      '...431...3333333433.....',
      '...g....343333435332....',
      '..gwg..5433333353332....',
      '...g..543333333333222...',
      '.....53322222g2222222...',
      '....322ooooogwgoooooo2..',
      '...3gggggggggwgggggggo2.',
      '..5544444444444444444443',
      '.44333333333333333333332',
      '222211111111111111111111',
      '....343nnn##nnnnn##32...',
      '....343n##ww####ww#32...',
      '....344n##ww####ww#32...',
      '...3432n##cp####cp#232..',
      '...43211#b########1132..',
      '..432.11ppprrrrrrrv.132.',
      '..32...vvrrppprrvv...12.',
      '..2.....vvvrrrvv......1.',
    ])
    layer(22, 15, [
      '....g....',
      '...gwg...',
      '..ggwgg..',
      '.gwwcwwgo',
      '..ggwgg..',
      '...gwg...',
      '....g....',
      '...go....',
      '.bnso....',
      '.nnso....',
      '.##s.....',
      '...b.....',
      '..sb.....',
      '..s......',
    ])
  }
  return finish()
}

export function stormBoss() {
  const { layer, finish } = sprite(dusk)
  layer(2, 18, [
    '...2.2222211.........1122...',
    '..31233332111....11112223...',
    '.43.1212112233333332211.33..',
    '.3..g.1211233333321111.g..3.',
    '...wg..11122222221111.wg....',
    '..wggg..g.11111111.g.wggg...',
    '.wwggg.wg....111..wg.wwgo...',
    '...go.wggg.......wgg..go....',
    '..go.wggg........gggg.o.....',
    '..o....go..........go.......',
    '......go...........o........',
    '......o.....................',
  ])
  layer(1, 7, [
    '............555555............',
    '........55444444444455........',
    '......544333333333334445......',
    '.....54333222222222233345.....',
    '...554432211111111112233455...',
    '..5443322111mmmmmm1111223345..',
    '..54332221mmvvvvvvmm11222345..',
    '.55443211mvrrrrrrrrvm11234455.',
    '.4432211mvrrrpppprrrvm1122344.',
    '5432111mvrppooggoopprvm1112345',
    '43221##mrrpwwg##gggprrm##12234',
    '3221#11mrpgwww##mgogprm11#1223',
    '322#123mrpggw###moggprm321#223',
    '2211233mrrpggm##mwgprrm3321122',
    '.11233#1vrppgo##ogpprv1#33211.',
    '...13#111vrrpooooprrv111#31...',
    '.....11#11mvrrrrrrvm11#11.....',
    '.......#2211mmmmmm1122#.......',
    '........12221111112221........',
    '..........1122222211..........',
    '............111111............',
  ])
  layer(4, 1, [
    '...........ww...........',
    '..........wggw..........',
    '..........wggg..........',
    'w........wggg..........w',
    'wg......wggggg........wg',
    'wggg....ggggggg.....gggw',
    '.ggggg.....ggg....ggggg.',
    '.ogggggg..ggg...ggggggo.',
    '..oggoooggggggggooogggo.',
    '..ogogoooooggooooogogo..',
    '...ogggggggrrgggggggo...',
    '....oooooogppgoooooo....',
    '..........oggo..........',
    '...........oo...........',
  ])
  return finish()
}

// One 16px cell for each ordinary wave type in the order used by rules.lua.
export function stormFoes() {
  const { layer, finish } = sprite([0x4053b7, 0x398eed, 0x66caff, 0xb345e9, 0xf399ff], 96, 16)
  // Drift · cherry cloud
  layer(1, 2, [
    '.....pppp.....',
    '....pwwppr....',
    '..pppppprrrr..',
    '.pwpprrrrrrpr.',
    '.pprrrrrrrrrr.',
    'prr###rr###rrr',
    'prr#ww##ww#rrv',
    'rrv#gg##gg#vrv',
    '.rrv######vrv.',
    '..vrrrvvrrrv..',
    '...vvrrrrvv...',
    '.....vvvv.....',
  ])
  // Swift · orange bat
  layer(17, 2, [
    '.g..........g.',
    'ggo........ogg',
    'gooog....gooog',
    'goaogg..ggoaog',
    'oaaooggggooaao',
    'a.a#oooooo#a.a',
    '...#ww##ww#...',
    '...#gg##gg#...',
    '....a#ww#a....',
    '.....aooa.....',
    '......aa......',
  ])
  // Heavy · ice golem
  layer(33, 1, [
    '.....ccc3.....',
    '...ccww3332...',
    '..c333332222..',
    '..3333222211..',
    '..21######12..',
    'c31#gg##gg#13c',
    '332#oo##oo#233',
    '22122####22122',
    '21#233cc332#12',
    '11#123ww321#11',
    '...11233211...',
    '...33....33...',
    '..321....123..',
  ])
  // Rush · lightning horns
  layer(49, 2, [
    'w............w',
    'wg....ww....gw',
    'wgg..wggg..ggw',
    '.ggowgggggogg.',
    '..oggggggggo..',
    '..gg##gg##gg..',
    '..go#w##w#og..',
    '..go#p##p#og..',
    '...ogoooogo...',
    '...aw#oo#wa...',
    '....aooooa....',
    '...oa....ao...',
  ])
  // Shoot · violet witch
  layer(65, 1, [
    '........555...',
    '......5544.5..',
    '.....5444..g..',
    '....544444....',
    '...5444g44b...',
    '..bboogwgoob..',
    '.55444444444b.',
    'bbbbbbbbbbbbbb',
    '..4#ww##ww#4..',
    '..b#cc##cc#b..',
    '...b##55##b...',
    '..54b4gg4b45..',
    '.4b44455444bb.',
    '...bb....bb...',
  ])
  // Split · sugar twins
  layer(81, 2, [
    '..5........5..',
    '..p5......5p..',
    '.5ww55..55ww5.',
    '5ppppp55ppppp5',
    '5p####pp####p5',
    'pp#w#w##w#w#pp',
    'pp#c#c##c#c#pp',
    '.pr###rr###rp.',
    '..prrp55prrp..',
    '...vvppppvv...',
    '.....vppv.....',
    '......vv......',
  ])
  return finish()
}
