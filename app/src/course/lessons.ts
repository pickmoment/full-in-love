export const lessons = [
  {
    title: '별콩을 화면에 띄워요',
    concept:
      'Lua는 게임 규칙을 적는 언어예요. LÖVE는 그 규칙으로 게임을 실행해요. main.lua가 게임의 시작 파일이에요.',
    task: '실행을 눌러 작은 별을 찾아보세요. 아직은 별을 눌러도 움직이지 않아요.',
    hint: 'function부터 end까지가 한 가지 일을 하는 함수예요. LÖVE가 매번 화면을 그릴 때 love.draw를 불러요. sky는 이 게임을 위해 준비한 그림 도구예요.',
    feedback: 'love.draw 안에 sky.star(x, y)가 있는지 확인하세요.',
    check: '밤하늘 왼쪽에 노란 별콩이 보이나요?',
  },
  {
    title: '숫자로 위치를 바꿔요',
    concept:
      '변수는 값에 붙인 이름이에요. local x = 160은 x라는 변수를 만들고 160을 넣어요. sky.star(x, y)는 그 위치에 별을 그려요.',
    task: '160을 320으로 바꾸고 다시 실행하세요. 이번엔 400처럼 더 큰 수도 넣어 보세요.',
    hint: '왼쪽 위가 (0, 0)이에요. x가 커지면 오른쪽으로, y가 커지면 아래로 가요. 이 화면의 가로는 640, 세로는 360이에요.',
    code: '320',
    feedback: '별이 화면 안에 있도록 x에 161부터 608 사이의 숫자를 넣어 보세요.',
    check: 'x를 늘린 만큼 별콩이 오른쪽으로 갔나요?',
  },
  {
    title: '점수를 글자로 보여 줘요',
    concept: 'score는 현재 점수예요. 큰따옴표로 글자를 감싸고, 점 두 개(..)로 글자와 숫자를 이을 수 있어요.',
    task: 'love.draw 안에서 sky.star 바로 위에 이 줄을 추가하세요. 글자는 마음대로 바꿔도 돼요.',
    hint: 'sky.text는 괄호 안에 받은 내용을 왼쪽 위에 그려요. score까지 따옴표 안에 넣으면 숫자 대신 이름이 그대로 보여요.',
    code: 'sky.text("점수 " .. score)',
    feedback: 'sky.text 안에서 따옴표 바깥에 점 두 개와 score를 적어 보세요.',
    check: '별콩과 함께 점수 0이 보이나요?',
  },
  {
    title: '누를 때마다 1점씩 더해요',
    concept:
      '화면을 누르면 LÖVE가 love.mousepressed 함수를 불러요. = 오른쪽에서 먼저 계산하고, 그 결과를 왼쪽 변수에 다시 넣어요.',
    task: '파일 맨 끝에 새 함수를 추가하세요. 다시 실행하고 빈 곳도 눌러 보세요.',
    hint: 'mx, my는 누른 위치이고 button은 누른 버튼이에요. sky.lua가 터치도 클릭으로 보내 줘요. if touch then return end는 중복 입력을 건너뛰어요.',
    code: 'function love.mousepressed(mx, my, button, touch)\n  if touch then return end\n  score = score + 1\nend',
    feedback: 'love.mousepressed 안에 score = score + 1이 필요해요.',
    check: '별과 빈 곳 중 어디를 눌러도 1점씩 오르나요?',
  },
  {
    title: '별을 맞혔을 때만 더해요',
    concept:
      'if와 then 사이의 조건이 참일 때만 end까지 실행해요. sky.hit은 누른 곳과 별의 위치를 비교해 맞았는지 알려 줘요.',
    task: '점수를 더하는 한 줄을 아래 세 줄로 바꾸세요. 함수와 조건을 닫는 end가 각각 필요해요.',
    hint: 'mx, my는 누른 곳이고 x, y는 별의 중심이에요. 가로와 세로 거리가 각각 32 이하면 맞은 것으로 정했어요. 빈 곳도 눌러 비교해 보세요.',
    code: 'if sky.hit(mx, my, x, y) then\n  score = score + 1\nend',
    feedback: 'sky.hit을 검사하는 if와 end 사이에 점수를 더하는 줄을 넣으세요.',
    check: '빈 곳을 누르면 점수가 그대로이고 별을 누르면 오르나요?',
  },
  {
    title: '잡은 별을 다른 곳으로 보내요',
    concept:
      'math.random(a, b)는 a부터 b까지의 정수 중 하나를 뽑아요. x와 y를 바꾸면 다음에 그릴 때 새 위치가 쓰여요.',
    task: '별을 맞힌 조건 안에서 점수를 더한 다음, x는 40~600, y는 90~320 사이에서 뽑아 보세요.',
    hint: '테두리와 점수 글자를 피하려면 x는 40~600, y는 90~320 사이가 좋아요. love.draw 안에서 바꾸면 매 순간 이동해 버려요.',
    code: 'x = math.random(40, 600)\ny = math.random(90, 320)',
    feedback: 'sky.hit 조건 안에서 x와 y에 각각 math.random의 결과를 넣으세요.',
    check: '별을 잡을 때마다 위치가 바뀌고 빈 곳에서는 멈춰 있나요?',
  },
  {
    title: '다섯 점에 성공 화면을 띄워요',
    concept: '>=는 “크거나 같다”라는 뜻이에요. return을 만나면 그 자리에서 함수를 끝내요.',
    task: 'love.draw에서 별을 그리기 직전, 5점 이상이면 sky.win()을 부르고 함수를 끝내세요.',
    hint: '점수는 먼저 그려야 해요. sky.win() 다음에 return을 넣어야 성공 화면 위에 원래 별이 또 그려지지 않아요.',
    code: 'if score >= 5 then\n  sky.win()\n  return\nend',
    feedback: 'sky.star 앞에 score >= 5 조건과 sky.win(), return이 필요해요.',
    check: '다섯 번 잡으면 별 하나와 성공 문구가 나오나요?',
  },
  {
    title: '한 번 더 놀 수 있게 해요',
    concept:
      '같은 클릭도 게임 상태에 따라 의미가 달라져요. 성공한 뒤에는 어디를 누르든 새 판을 시작하게 해 봐요.',
    task: 'love.mousepressed 안에서 sky.hit을 검사하기 전에, 5점 이상이면 점수를 0으로 돌리고 함수를 끝내세요.',
    hint: '성공 조건은 그릴 때와 똑같이 써요. 이번에는 sky.win() 대신 score에 0을 넣어요. return으로 이번 클릭의 득점도 막아요.',
    code: 'if score >= 5 then\n  score = 0\n  return\nend',
    feedback: 'sky.hit 앞에서 score >= 5를 확인하고 0을 넣은 뒤 return 하세요.',
    check: '성공한 다음 화면을 누르면 0점으로 다시 시작하나요?',
  },
  {
    title: '내 규칙으로 한 판 만들어요',
    concept:
      '한 판의 길이는 목표 점수와 한 번에 받는 점수로 정해져요. 5점을 넘겨도 성공하도록 만든 이유를 떠올려 보세요.',
    task: '별 하나의 보상을 2점 또는 3점으로 직접 정하세요. 몇 번 만에 끝날지 예상하고, 빈 곳 누르기와 새 판까지 시험해 보세요.',
    hint: 'score에 더하는 숫자만 바꿔 보세요. 한 번에 2점이라면 2, 4, 6점이 되므로 세 번째에 성공해요. 정확히 5점일 때만 성공한다면 어떻게 될까요?',
    feedback: 'sky.hit을 만족할 때 score에 2 또는 3을 더해 보세요.',
    check: '예상한 횟수에 성공하고, 다시 시작해도 새 규칙이 적용되나요?',
  },
]
