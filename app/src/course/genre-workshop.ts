import type { GenreId } from '../project/model.ts'

type Workshop = {
  intro: string
  starter: [string, string, string]
  why: [string, string, string, string]
  assets: [string, string, string, string, string, string, string]
  checkEffects: string
  trial: string
  extra: {
    title: string
    fn: string
    initial: string
    task: string
    check: string
    code: string
    test: string
  }
}

export const workshops: Record<GenreId, Workshop> = {
  breaker: {
    intro:
      '공 아래로 반사대를 옮겨 보세요. 연습판은 장애물이 하나뿐이고 어디에 맞아도 공이 같은 방향으로 가요.',
    starter: [
      'return {{x=401,y=83,hp=1}}',
      'return 90, -170',
      'brick.hp=0\ns.score=s.score+1\nif s.score==#s.bricks then s.outcome="win" end',
    ],
    why: [
      '장애물 하나로는 금방 끝나요. 줄과 칸을 따로 세면 같은 간격으로 판을 넓힐 수 있어요.',
      '공의 방향을 골라야 구석에 남은 장애물을 노릴 수 있어요. 중심에서 떨어진 거리를 속도로 바꿔요.',
      '강화 블록도 한 번에 사라지네요. 충돌 횟수와 부순 개수를 나눠 세어야 해요.',
      '마지막 블록까지 공을 지킨 플레이어에게 여분의 공으로 보너스를 줘요.',
    ],
    assets: [
      '반사대의 중앙 표식',
      '강화 줄과 구분되는 장애물',
      '공 중심을 따라 도는 밝은 띠',
      '공이 튕기는 순간',
      '반사대에 닿을 때 위로 튀는 빛',
      '마지막 내구도가 사라질 때 터지는 파편',
      '반사를 방해하지 않는 짧은 리듬',
    ],
    checkEffects: '강화 블록을 두 번 맞혀 반사와 파괴가 구분되는지 확인했어요.',
    trial: '공을 전부 놓쳐 재도전하고, 강화 블록을 두 번 맞혀 점수와 남은 공 보너스를 확인했어요.',
    extra: {
      title: '남은 공을 결산 점수에 더해요',
      fn: 'game.total',
      initial: 'return s.score',
      task: '부순 장애물 하나당 100점, 승리한 판에서만 남은 공 하나당 50점을 더하세요.',
      check: '7개를 깨고 공 3개를 남기면 850점, 실패하면 700점이에요.',
      code: 'return s.score*100 + (s.outcome=="win" and s.lives*50 or 0)',
      test: 'for _,v in ipairs({{"win",850},{"lose",700}}) do expect("결산 "..v[1],rules.total({score=7,lives=3,outcome=v[1]}),v[2]) end',
    },
  },
  circuit: {
    intro:
      '밝은 칸을 눌러 하나씩 꺼 보세요. 지금은 선택한 칸만 바뀌어요. 이웃까지 연결하면 어떻게 달라질까요?',
    starter: [
      'return {cell}',
      'board[cell]=not board[cell]',
      'for i=1,16 do if board[i] then return false end end\nreturn true',
    ],
    why: [
      '칸 번호는 한 줄로 이어져요. 4번의 오른쪽을 5번으로 잘못 연결하지 않도록 열을 먼저 구해요.',
      '판을 만들 때 쓴 십자 모양을 입력에도 쓰면, 같은 수를 역순으로 눌러 언제나 풀 수 있어요.',
      '지금은 판을 16칸으로 고정해 검사해요. 다른 크기의 배열에도 통하는 종료 조건으로 바꿔요.',
      '실험한 수가 틀려도 처음부터 다시 풀 필요가 없도록 직전 입력을 기억해요.',
    ],
    assets: [
      '켜진 신호의 밝은 심지',
      '꺼진 신호의 빈 고리',
      '방향키를 따라 이동하는 전류 테두리',
      '스위치 한 번의 짧은 클릭',
      '누른 칸 한가운데서 번지는 민트색 접점',
      'Z로 되돌린 칸으로 모이는 보라색 고리',
      '생각할 시간을 주는 저음 반주',
    ],
    checkEffects: '한 칸을 누른 뒤 커서를 옮겨 Z를 눌러도 원래 칸에서 복원 효과가 보여요.',
    trial: '한 수를 되돌리고 다시 배치한 뒤 여섯 판에서 마지막 불을 끌 때만 완료되는지 봤어요.',
    extra: {
      title: '한 수 되돌리기를 붙여요',
      fn: 'game.undo',
      initial: 'return false',
      task: 'history 끝에서 칸 번호를 꺼내 다시 뒤집고 입력 수를 하나 줄이세요. 기록이 없으면 false를 돌려주세요.',
      check: 'Z 또는 되돌리기로 직전 배치와 입력 수를 복원해요. 첫 수 이전으로는 갈 수 없어요.',
      code: 'local cell=table.remove(s.history)\nif not cell then return false end\ngame.toggle(s.board,cell)\ns.moves=s.moves-1\nreturn true',
      test: 'local s=rules.new(1) local on=s.board[1] rules.press(s,"space",nil,nil,ui) expect("한 수 복원",rules.undo(s),true) expect("신호",s.board[1],on) expect("횟수",s.moves,0) expect("빈 기록",rules.undo(s),false)',
    },
  },
  courier: {
    intro:
      '오른쪽으로 걷다가 Space를 두 번 눌러 보세요. 공중에서도 계속 뛰고 봉투 없이도 도착할 수 있는 연습판이에요.',
    starter: [
      's.vy=-340\ns.ground=false\nreturn true',
      'return oldY<=platform[2] and newY>=platform[2] and x>=platform[1]-6 and x<=platform[1]+platform[3]+6',
      'return s.x>=560 and s.ground',
    ],
    why: [
      '점프 기회를 땅에서 한 번만 써야 발판 사이 거리가 의미 있어요.',
      '발판 끝의 투명한 여유 공간을 없애요. 발이 이번 프레임에 윗면을 통과하는 순간만 잡으세요.',
      '길을 다 건넜으니 이제 배달물을 확인해요. 높이도 검사해야 아래쪽에서 잘못 도착하지 않아요.',
      '두 번째 틈에서 떨어져도 주운 봉투를 지키는 구조 기회를 한 번 줘요.',
    ],
    assets: [
      '진행 방향이 보이는 우편 배달부',
      '발판 위에서 눈에 띄는 봉투',
      '방향을 바꾸면 뒤로 날리는 목도리',
      '땅을 박차는 순간',
      'Space로 땅을 박찰 때 발밑의 돌풍',
      '봉투가 사라지는 자리에 남는 별빛',
      '걸음에 맞는 경쾌한 반주',
    ],
    checkEffects: '점프할 때 발밑에서 먼지가 일고 봉투를 집은 위치에 별이 떠요.',
    trial: '봉투를 주운 뒤 떨어져 한 번만 구조되는지, 봉투가 없으면 배달이 안 되는지 봤어요.',
    extra: {
      title: '마지막 봉투에서 한 번 구조해요',
      fn: 'game.rescue',
      initial: 'return false',
      task: '마지막으로 봉투를 주운 발판 번호가 있고 아직 구조받지 않았다면, 그 발판 중앙으로 옮겨 이동과 낙하를 멈추세요.',
      check: '첫 봉투 전에는 추락해요. 주운 뒤 한 번만 발판으로 돌아오며 두 번째 추락은 실패예요.',
      code: 'if not s.last or s.saved then return false end\nlocal p=s.platforms[s.last]\ns.x,s.y=p[1]+p[3]/2,p[2]\ns.vy,s.dir,s.ground,s.saved=0,0,true,true\nreturn true',
      test: 'local s=rules.new(2) expect("수집 전",rules.rescue(s),false) s.last=2 s.vy=100 expect("구조",rules.rescue(s),true) expect("발판",s.y,s.platforms[2][2]) expect("낙하 정지",s.vy,0) expect("두 번째",rules.rescue(s),false)',
    },
  },
  coast: {
    intro: '차를 움직여 표시선을 지나세요. 연습 도로는 곧고, 차가 밖에 있어도 통과로 처리돼요.',
    starter: [
      'return 320',
      'return 85',
      'if checkpoints[s.next] and s.distance>=checkpoints[s.next] then s.next=s.next+1 return true end\nreturn false',
    ],
    why: [
      '시간 대신 거리를 쓰면 감속해도 커브와 표시선이 함께 움직여요.',
      '곧은 길과 굽은 길을 같은 속도로 통과하기 어려워요. 도로 안에서만 제동을 조절해요.',
      '속도가 빨라지면 한 프레임에 선을 뛰어넘어요. 두 거리 사이에 선이 있는지 검사해요.',
      '결승까지 걸린 시간에 이탈 벌점을 더하면 빠르면서 정확한 주행이 유리해요.',
    ],
    assets: [
      '차체의 앞뒤를 구분하는 헤드라이트',
      '도로 밖 체크포인트 깃발',
      '차 뒤에서 길이가 달라지는 배기 불꽃',
      '통과를 알리는 상승음',
      '도로 밖으로 나서는 순간 튀는 모래',
      '표시선을 지날 때 뒤로 흐르는 빛줄기',
      '가속감을 주는 베이스',
    ],
    checkEffects: '갓길에 계속 머물러도 모래가 반복되지 않고 통과 신호와 구별돼요.',
    trial: '표시선을 놓쳐 실패하고, 재도전에서 세 곳을 통과해 이탈 벌점과 기록을 비교했어요.',
    extra: {
      title: '도로 이탈을 기록에 반영해요',
      fn: 'game.record',
      initial: 'return elapsed',
      task: '주행 시간에 도로 밖에서 보낸 시간의 절반을 벌점으로 더하세요. 단위는 초예요.',
      check: '12초를 달리며 3초 이탈했다면 결산은 13.5초예요.',
      code: 'return elapsed + outside*0.5',
      test: 'expect("무이탈",rules.record(12,0),12) expect("이탈 벌점",rules.record(12,3),13.5)',
    },
  },
  greenhouse: {
    intro: '빈 자리에 포탑을 놓고 물결을 시작하세요. 지금은 무료로 설치하고 침입자 한 마리만 상대해요.',
    starter: [
      'return {count=1, gap=1, hp=1, speed=50}',
      's.towers[slot]={cool=0,flash=0}\nreturn true',
      'for _,e in ipairs(enemies) do if math.abs(e.x-x)<range then return e end end',
    ],
    why: [
      '한 마리를 막았다면 다음 고민은 적이 얼마나 자주 오는지예요. 간격과 체력으로 압박을 조절해요.',
      '무제한 설치로는 고민할 이유가 없어요. 자원 12로 시작해 세 자리부터 골라요.',
      '포탑이 적은 만큼 출구에 가까운 침입자를 먼저 막아야 해요. 배열 순서와 실제 위치는 다를 수 있어요.',
      '처치 보상으로 새 포탑을 살지, 길목의 포탑을 강화할지 고르게 해요.',
    ],
    assets: [
      '사격 위치를 보여 주는 포탑',
      '길 위를 지나는 침입자',
      '설치한 포탑 위에서 충전되는 결정',
      '설치 성공을 알려 주는 타격음',
      '포탑을 짓거나 강화할 때 켜지는 회로',
      '체력이 다한 침입자 위치의 파편과 연기',
      '물결 간격을 느끼는 낮은 반복음',
    ],
    checkEffects: '포탑을 설치하고 물결을 시작해 가동과 처치 효과가 각각 제자리에 뜨는지 봤어요.',
    trial: '방어선이 뚫린 뒤 재도전하고, 추가 설치와 강화에 자원이 한 번씩만 드는지 봤어요.',
    extra: {
      title: '기존 포탑을 한 번 강화해요',
      fn: 'game.upgrade',
      initial: 'return false',
      task: '이미 지은 포탑을 다시 고르면 자원 3으로 공격력을 2로 만드세요. 빈 자리, 이미 강화한 자리, 자원 부족은 건너뛰세요.',
      check: '기본 공격은 1, 강화 후 2예요. 같은 포탑을 또 눌러도 돈을 쓰지 않아요.',
      code: 'local tower=s.towers[slot]\nif not tower or tower.power or s.money<3 then return false end\ns.money=s.money-3\ntower.power=2\nreturn true',
      test: 'local s=rules.new(1) expect("빈 자리 강화",rules.upgrade(s,1),false) rules.place(s,1) expect("강화",rules.upgrade(s,1),true) expect("공격력",s.towers[1].power,2) expect("중복 강화",rules.upgrade(s,1),false) expect("잔액",s.money,5)',
    },
  },
  pulse: {
    intro: '두 박을 세고 왼쪽 패드를 눌러 보세요. 연습판은 왼쪽만 사용하고 빠른 입력에도 같은 점수를 줘요.',
    starter: [
      'return {{lane=1,at=beat*2},{lane=1,at=beat*3},{lane=1,at=beat*4}}',
      'return 2',
      'return earned>0',
    ],
    why: [
      '화면 픽셀보다 먼저 박자를 정해요. 한 박의 초 수를 곱하면 편집한 BPM에 맞춰 노트가 와요.',
      '이제 양손을 쓰니 너무 빠른 입력을 걸러야 해요. 시간 차이의 부호와 관계없이 같은 허용 폭을 사용해요.',
      '한 노트만 맞혀도 통과하는 연습판을 졸업해요. 곡 길이가 다를 때는 점수의 비율을 비교해요.',
      '총점이 같아도 끊기지 않고 연주한 길이가 다를 수 있어요. 최고 연속 기록을 따로 남겨요.',
    ],
    assets: [
      '왼쪽과 오른쪽 패드 표식',
      '판정선으로 내려오는 노트',
      '한 박마다 다시 차오르는 중앙 표시등',
      '반주를 가리지 않는 짧은 판정음',
      '맞힌 패드의 판정선에서 번지는 고리',
      '정확 판정에만 더해지는 금빛 별',
      '첫 두 박을 셀 수 있는 4박 루프',
    ],
    checkEffects: '좋아요와 정확 판정을 비교하고 다음 노트를 가리지 않는지 봤어요.',
    trial: '놓침 뒤 연속 수가 초기화되고 최고 기록은 남는지, 70% 경계에서 통과하는지 봤어요.',
    extra: {
      title: '최고 연속 기록을 남겨요',
      fn: 'game.streak',
      initial: 'return 0',
      task: '현재 연속 수가 이전 최고 기록보다 높을 때만 새 기록을 돌려주세요.',
      check: '연속 5회 뒤에 한 번 놓치고 다시 1회가 되어도 최고 기록은 5회예요.',
      code: 'return math.max(best,combo)',
      test: 'expect("기록 경신",rules.streak(2,5),5) expect("놓친 뒤",rules.streak(5,1),5)',
    },
  },
  lighthouse: {
    intro:
      '단서 하나를 읽고 곧바로 결론을 고르세요. 아직 읽은 카드가 표시되지 않고 증거가 없어도 답을 고를 수 있어요.',
    starter: ['return true', 'return true', 'return answer==s.case.answer'],
    why: [
      '다시 펼친 카드에도 소리가 나면 새 단서를 구분하기 어려워요. 조사한 번호를 기억해요.',
      '단서의 개수만 세면 주변 정보로도 추리가 끝나요. 사건별로 필요한 번호를 찾아요.',
      '버튼을 막는 것과 실제 결론을 검증하는 일은 달라요. 정답을 누른 시점에도 근거를 확인해요.',
      '막힌 플레이어에게 답을 알려 주지 않고 아직 읽지 않은 핵심 단서로 안내해요.',
    ],
    assets: [
      '사건을 비추는 등대 랜턴',
      '조사할 기록 카드',
      '랜턴 옆에서 천천히 움직이는 빛줄기',
      '새 단서에서만 울리는 발견음',
      '처음 읽는 기록 카드 옆의 반짝임',
      '근거를 모으고 결론을 열 때 랜턴에 뜨는 나침반',
      '글을 읽기 좋은 느린 화음',
    ],
    checkEffects: '같은 기록을 다시 읽으면 빛나지 않고 결론을 열면 나침반이 보여요.',
    trial: '근거 부족 안내와 오답 재도전을 거쳐 여섯 사건의 정답과 해설을 확인했어요.',
    extra: {
      title: '답을 숨긴 조사 힌트를 만들어요',
      fn: 'game.hint',
      initial: 'return nil',
      task: 'keys 순서대로 아직 읽지 않은 첫 핵심 단서 번호를 반환하세요. 모두 읽었다면 nil을 돌려주세요.',
      check: '결론을 너무 일찍 열면 다음에 볼 카드 번호가 나와요. 이미 읽은 카드는 추천하지 않아요.',
      code: 'for _,i in ipairs(s.case.keys) do\n  if not s.seen[i] then return i end\nend\nreturn nil',
      test: 'local s=rules.new(1) expect("첫 힌트",rules.hint(s),1) rules.inspect(s,1) expect("다음 힌트",rules.hint(s),2) rules.inspect(s,2) expect("조사 완료",rules.hint(s),nil)',
    },
  },
}

export const introTest = `
expect("제목 화면",phase,"title")
love.keypressed("return")
expect("플레이 시작",phase,"play")
love.update(1/60) love.draw()
love.keypressed("p") expect("일시정지",phase,"pause")
love.keypressed("p") expect("이어하기",phase,"play")
`

// Run the same input, update and draw functions as the game in an isolated runner.
const simulations: Record<GenreId, string> = {
  breaker: `
    s.bx,s.by,s.vx,s.vy=s.x,271,0,200
    rules.update(s,0.01,ui)
    expect("반사대에서 반사",s.vy<0,true)
    for _,brick in ipairs(s.bricks) do
      for hit=1,brick.hp do
        s.bx,s.by,s.vx,s.vy=brick.x,brick.y+13.1,0,-200
        rules.update(s,0.01,ui)
      end
    end
    expect("파괴 수",s.score,#s.bricks)`,
  circuit: `
    rules.press(s,"space",nil,nil,ui)
    rules.press(s,"z",nil,nil,ui)
    for _,cell in ipairs(s.solution) do
      s.cursor=cell
      rules.press(s,"space",nil,nil,ui)
    end`,
  courier: `
    for i=2,4 do
      local p,previous=s.platforms[i],s.platforms[i-1]
      local destination=i==4 and 582 or p[1]+p[3]/2
      -- Walk to the edge, then jump and stop above the next platform.
      s.x=previous[1]+previous[3]-3
      rules.press(s,"space",nil,nil,ui)
      for frame=1,100 do
        s.dir=s.x<math.min(destination,p[1]+p[3]/2) and 1 or 0
        rules.update(s,1/60,ui)
        if s.outcome or s.ground then break end
      end
      expect("발판 "..i.." 착지",s.y,p[2])
      if i==4 then
        s.dir=1
        for frame=1,60 do
          rules.update(s,1/60,ui)
          if s.outcome then break end
        end
      end
    end
    expect("배달 수",s.carried,2)`,
  coast: `
    s.x=28
    rules.update(s,1/60,ui)
    for i=1,1400 do
      s.x=rules.center(s.distance,level)
      rules.update(s,1/60,ui)
      if s.outcome then break end
    end
    expect("표시선 세 곳",s.next,4)`,
  greenhouse: `
    for _,slot in ipairs({1,3,5}) do s.selected=slot rules.press(s,"space",nil,nil,ui) end
    rules.press(s,"return",nil,nil,ui)
    for i=1,2000 do
      if s.money>=3 then for _,slot in ipairs({1,3,5}) do rules.upgrade(s,slot) end end
      rules.update(s,1/60,ui)
      if s.outcome then break end
    end`,
  pulse: `
    for _,note in ipairs(s.notes) do
      rules.update(s,note.at-s.elapsed,ui)
      rules.press(s,note.lane==1 and "f" or "j",nil,nil,ui)
    end
    rules.update(s,0,ui)
    expect("완벽한 연주",s.points,#s.notes*2)`,
  lighthouse: `
    for i=1,3 do rules.press(s,tostring(i),nil,nil,ui) end
    rules.press(s,"return",nil,nil,ui)
    rules.press(s,tostring(s.case.answer),nil,nil,ui)`,
}
export function simulateRounds(id: GenreId) {
  return `
  love.keypressed("p") love.keypressed("t") expect("제목으로",phase,"title")
  love.keypressed("c") expect("저장한 지점부터",round,2)
  love.keypressed("m") expect("음소거",muted,true)
  love.keypressed("m") expect("음소거 해제",muted,false)
  expect("기본 및 도전 라운드",rules.levels,6)
  love.keypressed("m")
  for level=1,rules.levels do
    begin(level)
    local s=state
    rules.draw(s,ui)
    ${simulations[id]}
    expect(level.."라운드 승리",s.outcome,"win")
    for i,fx in ipairs(effects) do
      local b=fx.bursts[1]
      expect("효과 "..i.." 재생",b~=nil,true)
      expect("효과 "..i.." 위치",b.x>=12 and b.x<=628 and b.y>=48 and b.y<=310,true)
      fx:update(0.04)
    end
    love.draw()
    love.keypressed("p")
    local frozen=clock
    love.update(0.1)
    expect("애니메이션 일시정지",clock,frozen)
    love.keypressed("p")
    expect("결과 문구",type(rules.summary(s)),"string")
  end
  `
}
