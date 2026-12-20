import { layer, settings, type Shape, type Layer } from './vfx.ts'

const cast = (
  shape: Shape,
  name: string,
  color: string,
  endColor: string,
  count: number,
  speed: number,
  size: number,
  life: number,
  extra: Partial<Layer> = {},
) =>
  layer(shape, name, {
    color,
    endColor,
    count,
    speed,
    size,
    life,
    spread: 360,
    variation: 0.38,
    add: true,
    ...extra,
  })
const single = (
  shape: Shape,
  name: string,
  color: string,
  size: number,
  endSize: number,
  life: number,
  extra: Partial<Layer> = {},
) => layer(shape, name, { color, endColor: color, size, endSize, life, add: true, ...extra })
const ring = (color: string, size = 160, start = 0) =>
  single('ring', '파동', color, 12, size, 0.48, { start })
const light = (color: string, size = 148, life = 0.38) => single('glow', '중심광', color, size, 0, life)
const screen = (shape: Shape, life: number, strength: number, start = 0) =>
  layer(shape, undefined, { life, strength, start })
const sound = (sound: string, life: number, strength = 0.42) =>
  layer('sound', '효과음', { sound, life, strength })
const smoke = (
  name: string,
  color: string,
  count: number,
  size: number,
  life: number,
  props: Partial<Layer> = {},
) =>
  cast('smoke', name, color, '#827783', count, 65, size, life, {
    add: false,
    opacity: 0.52,
    angle: -90,
    spread: 110,
    endSize: size * 2.4,
    spin: 38,
    ...props,
  })
const hot = '#ff892e',
  ice = '#77e9ff',
  gold = '#ffcf56',
  pink = '#ff82c3',
  mint = '#68ffbf',
  violet = '#b381ff',
  white = '#fffce3'
const spray = (color: string, count = 22, speed = 230) =>
  cast('ray', '불꽃 파편', white, color, count, speed, 24, 0.48, { gravity: 160, trail: 2, variation: 0.65 })
const stars = (color: string, count = 14) =>
  cast('star', '별빛', white, color, count, 130, 19, 0.78, { spin: 160, gravity: 55 })
const lift = (color: string) =>
  cast('diamond', '떠오르는 빛', color, white, 18, 110, 13, 1.1, {
    angle: -90,
    spread: 28,
    width: 120,
    emit: 0.58,
    y: 28,
  })
const circle = (color: string, spin: number) =>
  single('glyph', '회전 문양', color, 90, 156, 1.2, { spin, endOpacity: 0.08 })
const rain = (
  shape: Shape,
  name: string,
  color: string,
  count: number,
  speed: number,
  size: number,
  angle: number,
  life: number,
  extra: Partial<Layer> = {},
) =>
  cast(shape, name, color, color, count, speed, size, life, {
    width: 820,
    angle,
    spread: 2,
    y: -205,
    emit: life,
    endSize: size,
    opacity: 0.84,
    endOpacity: 0.55,
    variation: 0.15,
    ...extra,
  })
const effect = (id: string, name: string, layers: Layer[], loop = false) => ({
  id,
  name,
  settings: settings(layers, loop),
})
const flash = (color: string, life = 0.16, opacity = 0.32) =>
  single('flash', '섬광', color, 1, 1, life, { opacity, add: false })
const burst = effect('explosion', '전투 · 폭발', [
  smoke('화약 연기', '#9a776a', 12, 42, 1.5, { start: 0.15, spread: 300 }),
  light(hot, 240, 0.5),
  cast('dot', '화염', '#ffac38', '#ec2611', 18, 227, 62, 0.45, {
    variation: 0.54,
    add: false,
    opacity: 0.92,
  }),
  { ...spray(hot, 32, 470), size: 38 },
  ring(gold, 324, 0.05),
  flash('#fff5d2', 0.08, 0.24),
  screen('shake', 0.25, 0.46),
  sound('boom', 0.72),
])
export const vfxPresets = [
  burst,
  effect('impact', '전투 · 피격 불꽃', [
    spray('#ff522a'),
    light(hot),
    screen('shake', 0.13, 0.24),
    sound('hit', 0.16),
  ]),
  effect('slash', '전투 · 초승달 참격', [
    single('arc', '검기', ice, 142, 196, 0.32, { angle: -55, spin: 320, trail: 4 }),
    cast('ray', '금속 가루', white, ice, 12, 280, 32, 0.25, { angle: -25, spread: 64 }),
    sound('slash', 0.24),
  ]),
  effect('crosscut', '전투 · 교차 베기', [
    single('ray', '사선', white, 240, 120, 0.3, { angle: 43 }),
    single('ray', '되치기', pink, 250, 145, 0.26, { angle: -43, start: 0.09 }),
    spray(pink),
    screen('slow', 0.16, 0.85),
  ]),
  effect('muzzle', '전투 · 총구 화염', [
    cast('ray', '전방 섬광', white, hot, 11, 360, 80, 0.1, { spread: 48 }),
    light(gold, 92, 0.14),
    smoke('총연', '#d6c4a2', 5, 12, 0.55, { x: 32, start: 0.07 }),
    sound('hit', 0.1),
  ]),
  effect('guard', '전투 · 방패 막기', [
    single('arc', '방어막', ice, 100, 158, 0.48, { angle: 180 }),
    spray(ice, 18, 160),
    screen('shake', 0.18, 0.2),
  ]),
  effect('shockwave', '전투 · 지면 충격', [
    ring(gold, 316),
    ring(hot, 252, 0.12),
    cast('square', '돌조각', '#b2997b', '#54444c', 28, 240, 13, 0.88, {
      gravity: 590,
      spin: 240,
      angle: -90,
      spread: 150,
      add: false,
    }),
    screen('shake', 0.36, 0.67),
  ]),
  effect('critical', '전투 · 치명타', [
    light(pink, 220),
    spray(pink, 36, 420),
    single('star', '별 폭발', white, 110, 10, 0.42, { spin: 95 }),
    screen('zoom', 0.35, 0.65),
    screen('slow', 0.18, 0.95),
    sound('hit', 0.23),
  ]),
  effect('magic', '마법 · 별빛 소환', [
    circle(violet, 60),
    stars(violet),
    light(violet),
    ring(ice, 180, 0.22),
  ]),
  effect('fireball', '마법 · 화염구', [
    cast('dot', '불꼬리', hot, '#e03716', 28, 185, 36, 0.64, { angle: 180, spread: 38, emit: 0.65 }),
    single('glow', '불덩이', hot, 130, 96, 1),
    single('dot', '고온 중심', white, 46, 22, 0.92),
  ]),
  effect('frost', '마법 · 얼음 파편', [
    cast('diamond', '얼음 결정', white, ice, 24, 200, 37, 0.83, { gravity: 240, spin: 95 }),
    ring(ice),
    light(ice),
  ]),
  effect('lightning', '마법 · 낙뢰', [
    single('bolt', '전격', ice, 190, 164, 0.33),
    single('bolt', '갈래', violet, 165, 130, 0.28, { angle: 16, start: 0.04 }),
    light(ice, 170),
    spray(ice),
    flash(ice, 0.13, 0.2),
  ]),
  effect('portal', '마법 · 차원문', [
    circle(violet, 110),
    circle(ice, -65),
    cast('spark', '회오리', white, violet, 32, 105, 14, 1.2, { orbit: 205, trail: 4 }),
    light(violet, 225, 1.2),
  ]),
  effect('ward', '마법 · 보호막', [
    single('ring', '보호막', mint, 130, 155, 1.6),
    single('glyph', '봉인', ice, 120, 142, 1.6, { spin: 68 }),
    stars(mint, 8),
  ]),
  effect('heal', '마법 · 치유', [
    lift(mint),
    single('spark', '회복 십자', mint, 72, 30, 0.95, { angle: 0 }),
    ring(mint),
    sound('ping', 0.6, 0.24),
  ]),
  effect('vortex', '마법 · 흡수', [
    cast('ray', '소용돌이', violet, pink, 28, 280, 18, 1, { orbit: 255, accel: -560, trail: 6 }),
    single('glow', '잔광', pink, 40, 160, 0.36, { start: 0.8 }),
  ]),
  effect(
    'rain',
    '환경 · 소나기',
    [
      rain('ray', '먼 빗줄기', '#6687ba', 95, 460, 14, 103, 1.12),
      rain('ray', '가까운 비', ice, 52, 660, 28, 103, 0.8),
    ],
    true,
  ),
  effect(
    'snow',
    '환경 · 함박눈',
    [
      rain('dot', '먼 눈', white, 87, 90, 4, 92, 5.8),
      rain('spark', '눈꽃', ice, 40, 118, 13, 102, 4.5, { spin: 85 }),
    ],
    true,
  ),
  effect(
    'leaves',
    '환경 · 단풍',
    [
      rain('diamond', '단풍잎', hot, 32, 120, 19, 62, 5.1, { spin: 195, add: false, endColor: gold }),
      rain('square', '낙엽', gold, 20, 92, 8, 76, 5.8, { spin: -135 }),
    ],
    true,
  ),
  effect(
    'fog',
    '환경 · 안개',
    [
      smoke('지면 안개', '#9bb5dc', 32, 158, 5, {
        emit: 5,
        width: 970,
        angle: 0,
        spread: 16,
        y: 78,
        opacity: 0.2,
        endSize: 236,
      }),
      smoke('뒷안개', '#abcbd6', 20, 120, 6, {
        emit: 6,
        width: 920,
        angle: 180,
        spread: 20,
        y: 34,
        opacity: 0.14,
      }),
    ],
    true,
  ),
  effect(
    'fireflies',
    '환경 · 반딧불이',
    [
      cast('glow', '연둣빛', gold, mint, 54, 44, 24, 4, {
        width: 650,
        angle: -90,
        spread: 130,
        emit: 4,
        y: 120,
        orbit: 15,
      }),
      cast('dot', '작은 빛', white, gold, 54, 44, 5, 4, {
        width: 650,
        angle: -90,
        spread: 130,
        emit: 4,
        y: 120,
        orbit: 15,
      }),
    ],
    true,
  ),
  effect(
    'bonfire',
    '환경 · 모닥불',
    [
      smoke('연기', '#a69399', 15, 28, 2, { emit: 2, spread: 32, y: -45, opacity: 0.24 }),
      cast('dot', '불길', gold, '#fa3214', 34, 99, 32, 0.78, {
        angle: -90,
        width: 42,
        spread: 34,
        emit: 0.78,
      }),
      cast('spark', '불티', hot, gold, 18, 132, 8, 1.25, { angle: -90, spread: 55, emit: 1.25 }),
    ],
    true,
  ),
  effect(
    'bubbles',
    '환경 · 물거품',
    [
      cast('ring', '기포', ice, white, 38, 95, 6, 5.4, {
        width: 620,
        y: 200,
        emit: 5.4,
        angle: -90,
        spread: 19,
        endSize: 24,
      }),
    ],
    true,
  ),
  effect('dust', '이동 · 착지 먼지', [
    smoke('바닥 먼지', '#d6bfa0', 18, 19, 0.55, { spread: 155, speed: 98, gravity: 205, y: 12 }),
    cast('square', '모래', '#f2d4a3', '#b2916b', 10, 108, 6, 0.42, {
      gravity: 420,
      angle: -90,
      spread: 145,
      add: false,
    }),
  ]),
  effect('dash', '이동 · 대시 잔상', [
    cast('ray', '속도선', ice, violet, 12, 440, 102, 0.42, { angle: 180, spread: 28, trail: 4 }),
    single('arc', '돌파', white, 84, 160, 0.28, { angle: 180, x: -48 }),
  ]),
  effect('jump', '이동 · 점프 바람', [
    cast('ray', '도약', white, mint, 9, 135, 45, 0.36, { angle: 90, spread: 68, width: 64 }),
    ring(mint, 115),
  ]),
  effect(
    'rocket',
    '이동 · 추진 불꽃',
    [
      cast('ray', '분사', white, hot, 26, 260, 46, 0.52, { emit: 0.52, angle: 90, spread: 27 }),
      cast('dot', '엔진 열기', gold, hot, 22, 155, 38, 0.42, { emit: 0.42, angle: 90, spread: 30 }),
    ],
    true,
  ),
  effect('splash', '이동 · 물보라', [
    cast('dot', '물방울', white, ice, 30, 258, 13, 0.92, { gravity: 560, angle: -90, spread: 154, trail: 2 }),
    ring(ice, 120),
  ]),
  effect('footstep', '이동 · 발자국', [
    single('square', '뒤꿈치', '#b7a799', 12, 10, 1.4, { add: false, y: 7 }),
    single('dot', '앞꿈치', '#d3bd9a', 16, 14, 1.4, { add: false, y: -6 }),
    smoke('흙먼지', '#d7c5a7', 6, 8, 0.44),
  ]),
  effect('spark', '보상 · 획득 반짝임', [stars(gold, 12), light(gold), ring(white, 96)]),
  effect('coin', '보상 · 코인 획득', [
    cast('dot', '금화', gold, hot, 10, 206, 24, 0.85, { gravity: 405, angle: -90, spread: 106, spin: 90 }),
    stars(gold, 9),
    sound('ping', 0.41),
  ]),
  effect('levelup', '보상 · 레벨업', [
    lift(gold),
    ring(white, 240),
    stars(gold),
    single('star', '승급 별', white, 90, 20, 1, { speed: 80, angle: -90 }),
    sound('ping', 0.7),
  ]),
  effect('fireworks', '보상 · 불꽃놀이', [
    cast('dot', '붉은 불꽃', pink, hot, 44, 210, 10, 1.32, { trail: 5, gravity: 132 }),
    cast('star', '두 번째 불꽃', ice, white, 28, 152, 13, 1.15, {
      trail: 3,
      x: 106,
      y: -32,
      start: 0.35,
      gravity: 105,
    }),
  ]),
  effect('chest', '보상 · 보물상자', [
    cast('ray', '황금빛', gold, white, 16, 111, 150, 1.12, { angle: -90, spread: 124 }),
    stars(gold),
    lift(gold),
    light(white),
  ]),
  effect(
    'confetti',
    '보상 · 축하 색종이',
    [pink, mint, gold, ice].map((c, i) =>
      cast('square', '색종이 ' + (i + 1), c, c, 22, 324, 12, 1.7, {
        angle: -90 + i * 8,
        spread: 127,
        spin: 284 + i * 61,
        gravity: 396,
        add: false,
        x: (i - 1.5) * 42,
        endSize: 7,
      }),
    ),
  ),
  effect('hurt', '화면 · 피해 경고', [flash('#ff2547', 0.37, 0.42), screen('shake', 0.24, 0.48)]),
  effect('focus', '화면 · 결정적 순간', [screen('zoom', 0.6, 0.8), screen('slow', 0.58, 0.83), ring(white)]),
  effect('quake', '화면 · 지진', [
    screen('shake', 1.3, 0.82),
    smoke('먼지 구름', '#d3af8e', 30, 50, 1.3, { width: 690, y: 148, emit: 0.5 }),
  ]),
  effect(
    'fade',
    '화면 · 암전 전환',
    [flash('#090916', 0.42, 0), { ...flash('#090916', 0.55, 1), start: 0.42 }].map((l, i) => ({
      ...l,
      endOpacity: i ? 0 : 1,
    })),
  ),
  effect('whiteout', '화면 · 백색 전환', [
    { ...flash(white, 0.54, 0), endOpacity: 1 },
    { ...flash(white, 0.62, 1), start: 0.54 },
  ]),
  effect('tap', 'UI · 버튼 클릭', [
    ring(mint, 82),
    single('dot', '누름', mint, 12, 65, 0.28, { opacity: 0.46 }),
    sound('ping', 0.12, 0.18),
  ]),
  effect('alert', 'UI · 알림', [
    ring(pink, 96),
    ring(pink, 104, 0.2),
    single('diamond', '표식', white, 28, 12, 0.64),
  ]),
  effect('like', 'UI · 좋아요', [
    single('heart', '하트', pink, 62, 32, 0.94, { speed: 92, angle: -90, add: false }),
    stars(pink, 8),
  ]),
  effect('shine', 'UI · 강조 빛', [
    single('star', '빛나는 별', white, 22, 65, 0.75, { spin: 126 }),
    light(gold, 140, 0.75),
    ring(gold, 102, 0.16),
  ]),
  effect('breaker-impact', '반사대 · 반사 스파크', [
    light(ice, 42, 0.14),
    cast('ray', '위로 튀는 빛', white, ice, 7, 112, 9, 0.21, { angle: -90, spread: 132, trail: 1 }),
    single('arc', '반사 호', ice, 12, 48, 0.2, { angle: -90 }),
  ]),
  effect('breaker-reward', '반사대 · 장애물 파괴', [
    light(gold, 62, 0.17),
    ring(gold, 56),
    cast('square', '블록 파편', gold, hot, 9, 104, 7, 0.39, { gravity: 260, spin: 232 }),
    screen('shake', 0.09, 0.065),
  ]),
  effect('circuit-impact', '배선소 · 접점 점등', [
    light(mint, 44, 0.18),
    single('ring', '접점', mint, 10, 44, 0.21),
    cast('square', '전류', white, mint, 4, 76, 5, 0.24, { variation: 0 }),
  ]),
  effect('circuit-reward', '배선소 · 신호 복원', [
    single('ring', '되감기', violet, 46, 8, 0.35),
    single('arc', '역회전', pink, 44, 20, 0.32, { spin: -520 }),
    light(violet, 36, 0.28),
  ]),
  effect('courier-impact', '바람 우편 · 도약 돌풍', [
    smoke('발밑 먼지', '#a8d5db', 7, 8, 0.31, { angle: -90, spread: 172, width: 22, gravity: 200 }),
    single('ring', '발판의 바람', ice, 9, 43, 0.22),
    cast('ray', '상승 기류', white, ice, 5, 95, 10, 0.24, { angle: -90, spread: 40, width: 20 }),
  ]),
  effect('courier-reward', '바람 우편 · 봉투 획득', [
    light(gold, 64, 0.32),
    ring(white, 51, 0.05),
    cast('star', '우표 별빛', gold, pink, 7, 86, 12, 0.48, {
      angle: -90,
      spread: 146,
      gravity: 120,
      spin: 160,
    }),
  ]),
  effect('coast-impact', '해안선 · 노면 이탈', [
    smoke('모래 먼지', '#f6c598', 9, 10, 0.42, { angle: 90, width: 23, spread: 54 }),
    cast('square', '자갈', gold, hot, 7, 103, 5, 0.28, { angle: 90, spread: 80, spin: 255 }),
    single('arc', '경고등', hot, 36, 69, 0.31),
  ]),
  effect('coast-reward', '해안선 · 표시선 통과', [
    single('ring', '통과 신호', mint, 30, 97, 0.29),
    cast('ray', '질주 잔상', white, ice, 14, 212, 20, 0.3, { width: 127, angle: 90, spread: 12, trail: 2 }),
    cast('diamond', '기록 조각', gold, mint, 8, 81, 9, 0.42, { angle: -90, spread: 160, width: 100 }),
  ]),
  effect('greenhouse-impact', '온실 · 포탑 가동', [
    single('glyph', '충전 회로', mint, 28, 62, 0.48, { spin: 120 }),
    cast('diamond', '동력 결정', ice, mint, 8, 72, 7, 0.38, { angle: -90, width: 38, spread: 32, y: 12 }),
    light(mint, 48, 0.22),
  ]),
  effect('greenhouse-reward', '온실 · 침입자 제거', [
    light(hot, 50, 0.19),
    cast('square', '갑각 파편', gold, hot, 8, 66, 7, 0.42, { spin: 260, gravity: 175 }),
    smoke('잔연기', '#bccfcc', 4, 9, 0.39, { start: 0.08 }),
  ]),
  effect('pulse-impact', '정거장 · 패드 입력', [
    light(ice, 48, 0.12),
    single('ring', '박자 고리', ice, 20, 68, 0.18),
    cast('ray', '박자선', white, ice, 7, 113, 10, 0.16, { angle: -90, spread: 80, width: 58 }),
  ]),
  effect('pulse-reward', '정거장 · 정확 판정', [
    single('star', '정확한 박자', gold, 32, 8, 0.21, { spin: 158 }),
    cast('diamond', '금빛 음표', white, gold, 9, 136, 9, 0.26, { angle: -90, spread: 145, gravity: 110 }),
    single('ring', '두 번째 고리', gold, 24, 93, 0.23, { start: 0.035 }),
  ]),
  effect('lighthouse-impact', '등대 · 새 단서', [
    single('ring', '조사 지점', gold, 8, 35, 0.38),
    light(gold, 39, 0.24),
    cast('spark', '기록의 빛', white, gold, 4, 48, 8, 0.4, { angle: -112, spread: 75 }),
  ]),
  effect('lighthouse-reward', '등대 · 추리 시작', [
    single('glyph', '추리 나침반', ice, 15, 64, 0.63, { spin: 80 }),
    light(ice, 59, 0.44),
    cast('diamond', '모인 증거', ice, white, 6, 52, 7, 0.58, { orbit: 130 }),
  ]),
]
