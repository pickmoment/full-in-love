type Help = { args: string; result: string; text: string; example: string; asset?: string; url?: string }
const draw = (line: string) => 'function love.draw()\n  ' + line + '\nend'
const hero = 'assets/hero.png',
  font = 'assets/ko.ttf',
  tone = 'assets/tone.wav'
const image =
  'local hero\nfunction love.load()\n  hero = love.graphics.newImage("' +
  hero +
  '")\nend\n' +
  draw('love.graphics.draw(hero, 24, 24)')
const type =
  'local font\nfunction love.load()\n  font = love.graphics.newFont("' +
  font +
  '", 24)\nend\n' +
  draw('love.graphics.setFont(font)\n  love.graphics.print("별을 모아요", 24, 24)')
const audio =
  'local tone\nfunction love.load()\n  tone = love.audio.newSource("' +
  tone +
  '", "static")\nend\nfunction love.keypressed(key)\n  if key == "space" then\n    tone:stop()\n    tone:play()\n  end\nend'
const api: Record<string, Help> = {}
function help(key: string, args: string, text: string, example: string, result = '없음', asset?: string) {
  api[key] = { args, result, text, example, asset }
}
help(
  'love.conf',
  't',
  '시작 전 conf.lua에서 창과 모듈을 설정합니다.',
  'function love.conf(t)\n  t.window.width = 640\n  t.window.height = 360\nend',
)
help(
  'love.load',
  '',
  '게임 시작 시 한 번 실행됩니다. 이미지와 소리를 여기서 불러오세요.',
  'function love.load()\n  print("Ready")\nend',
)
help(
  'love.update',
  'dt',
  '프레임마다 지난 시간(초)을 받아 위치나 상태를 갱신합니다.',
  'local x = 0\nfunction love.update(dt)\n  x = x + 120 * dt\nend\n' +
    draw('love.graphics.print("Star", x, 30)'),
)
help('love.draw', '', '화면을 그릴 때마다 호출됩니다.', draw('love.graphics.print("Hello!", 30, 30)'))
help(
  'love.keypressed',
  'key, scancode, isrepeat',
  '키를 누른 순간 키 이름, 물리 키와 반복 여부를 받습니다.',
  'function love.keypressed(key)\n  print(key)\nend',
)
help(
  'love.graphics.setDefaultFilter',
  'min, mag, anisotropy',
  '새 이미지의 축소와 확대 필터를 정합니다. 픽셀 그림에는 nearest를 사용하세요.',
  'function love.load()\n  love.graphics.setDefaultFilter("nearest", "nearest")\nend',
)
help(
  'love.graphics.newImage',
  'filename, settings',
  '프로젝트의 PNG 파일을 불러옵니다.',
  image,
  'Image',
  hero,
)
help(
  'love.graphics.draw',
  'drawable, x, y, r, sx, sy',
  '이미지를 지정한 좌표에 그립니다. 회전은 라디안, 크기는 배율입니다.',
  image,
  '없음',
  hero,
)
help('love.graphics.newFont', 'filename, size', '글꼴 파일과 크기로 새 글꼴을 만듭니다.', type, 'Font', font)
help('love.graphics.setFont', 'font', '이후에 그릴 글자의 글꼴을 선택합니다.', type, '없음', font)
help(
  'love.graphics.print',
  'text, x, y',
  '화면 왼쪽 위를 기준으로 글자를 그립니다.',
  draw('love.graphics.print("Hello!", 24, 24)'),
)
help(
  'love.graphics.setColor',
  'r, g, b, a',
  '그리기에 쓸 색과 불투명도를 0부터 1 사이로 정합니다.',
  draw('love.graphics.setColor(1, 0.5, 0.7)\n  love.graphics.print("Pink", 30, 30)'),
)
help(
  'love.graphics.rectangle',
  'mode, x, y, width, height',
  'fill은 채운 사각형, line은 테두리를 그립니다.',
  draw('love.graphics.rectangle("fill", 32, 32, 80, 24)'),
)
help(
  'love.keyboard.isDown',
  'key, ...',
  '지금 키를 누르고 있는지 확인합니다.',
  draw('if love.keyboard.isDown("right") then\n    love.graphics.print("Right", 40, 40)\n  end'),
  'boolean',
)
help(
  'love.audio.newSource',
  'filename, type',
  '소리를 불러옵니다. 효과음은 static으로 읽고, 배경음악은 stream으로 재생할 수 있습니다.',
  audio,
  'Source',
  tone,
)
help('Source:play', '', '소리를 재생하고 재생 성공 여부를 반환합니다.', audio, 'boolean', tone)
help('Source:stop', '', '재생을 멈추고 시작 지점으로 돌아갑니다.', audio, '없음', tone)
export { api }

help(
  'love.graphics.newQuad',
  'x, y, width, height, imageWidth, imageHeight',
  '이미지에서 그릴 사각 영역을 지정합니다. 시트의 전체 크기도 넘깁니다.',
  'local frame = love.graphics.newQuad(0, 0, 32, 32, 128, 32)\n' +
    draw('love.graphics.draw(sheet, frame, 24, 24)'),
  'Quad',
  'assets/walk.png',
)
help(
  'Texture:getDimensions',
  '',
  '이미지의 가로·세로 픽셀 수를 돌려줍니다.',
  'local w, h = sheet:getDimensions()',
  'number, number',
  'assets/walk.png',
)
help(
  'Texture:setFilter',
  'min, mag, anisotropy',
  '이 텍스처에만 확대·축소 필터를 적용합니다.',
  'sheet:setFilter("nearest", "nearest")',
  '없음',
  'assets/walk.png',
)
help(
  'love.graphics.push',
  'stack',
  '변환을 저장합니다. "all"은 색과 글꼴 등 그래픽 상태도 저장합니다.',
  draw('love.graphics.push("all")\n  love.graphics.translate(12, 8)\n  love.graphics.pop()'),
)
help(
  'love.graphics.pop',
  '',
  'push로 저장한 그래픽 상태를 복원합니다.',
  draw('love.graphics.push()\n  love.graphics.scale(2)\n  love.graphics.pop()'),
)
help(
  'love.graphics.translate',
  'dx, dy',
  '다음 그리기의 원점을 옮깁니다.',
  draw('love.graphics.translate(12, 8)\n  love.graphics.rectangle("fill", 0, 0, 32, 32)'),
)
help(
  'love.graphics.scale',
  'sx, sy',
  '다음 그리기의 축 배율을 바꿉니다. sy를 생략하면 sx와 같은 값을 사용합니다.',
  draw('love.graphics.scale(2)\n  love.graphics.rectangle("fill", 0, 0, 32, 32)'),
)
const spark = 'assets/particle.png'
const particle =
  'local particles\nfunction love.load()\n  local pixel = love.graphics.newImage("' +
  spark +
  '")\n  particles = love.graphics.newParticleSystem(pixel, 128)\n  particles:setParticleLifetime(0.5)\n  particles:emit(8)\nend\n'
help(
  'love.graphics.newParticleSystem',
  'texture, bufferSize',
  '텍스처와 최대 입자 수로 입자 시스템을 만듭니다.',
  particle,
  'ParticleSystem',
  spark,
)
help(
  'ParticleSystem:setParticleLifetime',
  'min, max',
  '개별 입자의 수명 범위를 초 단위로 정합니다.',
  particle,
  '없음',
  spark,
)
help(
  'ParticleSystem:setEmissionArea',
  'distribution, dx, dy, angle, directionRelativeToCenter',
  '입자가 처음 나타날 위치를 분포와 중심에서의 거리로 지정합니다.',
  'particles:setEmissionArea("uniform", 24, 14)',
  '없음',
  spark,
)
help(
  'ParticleSystem:setLinearAcceleration',
  'xmin, ymin, xmax, ymax',
  '입자에 적용할 가속도 범위를 설정합니다.',
  'particles:setLinearAcceleration(0, 45)',
  '없음',
  spark,
)
help('ParticleSystem:emit', 'count', '입력 순간에 지정한 수의 입자를 방출합니다.', particle, '없음', spark)
help(
  'ParticleSystem:setPosition',
  'x, y',
  '다음 입자가 나올 위치를 지정합니다. 이미 방출된 입자는 그대로 유지합니다.',
  'particles:setPosition(star.x, star.y)\nparticles:emit(cfg.count)',
  '없음',
  spark,
)
help(
  'ParticleSystem:reset',
  '',
  '기존 입자를 비우고 입자 시스템의 상태를 초기화합니다.',
  'particles:reset()',
  '없음',
  spark,
)
help(
  'ParticleSystem:update',
  'dt',
  '지난 시간만큼 입자의 위치와 수명을 갱신합니다.',
  'function love.update(dt)\n  particles:update(dt)\nend',
  '없음',
  spark,
)
const stream =
  'local music\nfunction love.load()\n  music = love.audio.newSource("assets/walk.wav", "stream")\n  music:setLooping(true)\n  music:play()\nend'
help(
  'Source:setLooping',
  'loop',
  '음원의 끝에서 다시 재생할지 설정합니다.',
  stream,
  '없음',
  'assets/walk.wav',
)
help(
  'Source:isPlaying',
  '',
  '현재 음원이 재생 중인지 돌려줍니다.',
  stream + '\n' + draw('love.graphics.print(tostring(music:isPlaying()), 24, 24)'),
  'boolean',
  'assets/walk.wav',
)

const animDoc = 'https://github.com/kikito/anim8/tree/539cc26fee6517a37448ee70ee830e56921137be'
const animExample =
  'local anim8 = require("libs.anim8")\nlocal grid = anim8.newGrid(32, 32, sheet:getDimensions())\nlocal animation = anim8.newAnimation(grid("1-4", 1), 0.25)'
help(
  'anim8.newGrid',
  'frameWidth, frameHeight, imageWidth, imageHeight',
  '같은 크기의 시트 프레임을 선택할 격자를 만듭니다.',
  animExample,
  'Grid',
  'assets/walk.png',
)
help(
  'anim8.newAnimation',
  'frames, durations, onLoop',
  '프레임 묶음과 각 프레임의 재생 시간으로 애니메이션을 만듭니다.',
  animExample,
  'Animation',
  'assets/walk.png',
)
help(
  'Animation:update',
  'dt',
  '시간을 진행하여 표시할 프레임을 갱신합니다.',
  'animation:update(dt)',
  '없음',
  'assets/walk.png',
)
help(
  'Animation:draw',
  'image, x, y, r, sx, sy',
  '시트에서 현재 프레임을 골라 그립니다.',
  'animation:draw(sheet, 220, 212)',
  '없음',
  'assets/walk.png',
)
for (const key of ['anim8.newGrid', 'anim8.newAnimation', 'Animation:update', 'Animation:draw'])
  api[key].url = animDoc

for (const event of ['pressed', 'released']) {
  const action = event === 'pressed' ? '누른' : '뗀'
  help(
    'love.mouse' + event,
    'x, y, button, istouch, presses',
    '마우스 버튼을 ' + action + ' 창 좌표입니다. 터치도 처리한다면 istouch가 참인 합성 이벤트는 건너뛰세요.',
    'function love.mouse' +
      event +
      '(x, y, button, istouch)\n  if not istouch then print(x, y, button) end\nend',
  )
  help(
    'love.touch' + event,
    'id, x, y, dx, dy, pressure',
    '화면을 ' + action + ' 터치의 ID와 창 좌표입니다. 같은 손가락인지 ID로 확인하세요.',
    'function love.touch' + event + '(id, x, y)\n  print(id, x, y)\nend',
  )
}
help(
  'love.focus',
  'active',
  '창이 포커스를 잃을 때 진행 중인 선택을 취소합니다.',
  'function love.focus(active)\n  if not active then pressed = nil end\nend',
)
help(
  'love.graphics.getWidth',
  '',
  '현재 게임 창의 너비를 좌표 단위로 반환합니다.',
  draw('print(love.graphics.getWidth())'),
  'number',
)
help(
  'love.graphics.getHeight',
  '',
  '현재 게임 창의 높이를 좌표 단위로 반환합니다.',
  draw('print(love.graphics.getHeight())'),
  'number',
)
help(
  'love.graphics.setScissor',
  'x, y, width, height',
  '창 좌표의 사각형 안에만 그립니다. 인수를 생략하면 제한을 해제합니다.',
  draw(
    'love.graphics.setScissor(10, 10, 50, 50)\n  love.graphics.rectangle("fill", 0, 0, 100, 100)\n  love.graphics.setScissor()',
  ),
)
help(
  'love.graphics.printf',
  'text, x, y, limit, align',
  '지정한 너비 안에서 문자열을 정렬합니다.',
  draw('love.graphics.printf("Hello", 0, 0, 640, "center")'),
)
help(
  'love.graphics.polygon',
  'mode, ...',
  '정점을 차례대로 연결해 다각형을 그립니다.',
  draw('love.graphics.polygon("fill", 32, 8, 8, 56, 56, 56)'),
)
help(
  'love.window.setMode',
  'width, height, flags',
  '창 크기와 표시 옵션을 설정합니다. 실제 크기는 love.graphics.getDimensions()로 확인하세요.',
  'function love.load()\n  love.window.setMode(1024, 768, {resizable = true})\nend',
  'boolean',
)
help(
  'love.graphics.getDimensions',
  '',
  '현재 게임 창의 너비와 높이를 좌표 단위로 반환합니다.',
  draw('local width, height = love.graphics.getDimensions()'),
  'number, number',
)
help(
  'love.system.getOS',
  '',
  '실행 중인 운영체제의 이름을 확인합니다.',
  'function love.load()\n  print(love.system.getOS())\nend',
  'string',
)
