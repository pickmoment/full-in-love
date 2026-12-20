import type { GenreId } from '../project/model.ts'

type Workshop = {
  intro: string
  starter: [string, string, string]
  why: [string, string, string, string]
  trial: string
  extra: {
    title: string
    fn: string
    initial: string
    task: string
    check: string
    code: string
    hint: string
    test: string
  }
}

export const workshops: Record<GenreId, Workshop> = {
  breaker: {
    intro: '공을 반사대 가운데와 끝에 각각 맞혀 보세요. 맞은 자리에 따라 공이 튀는 방향도 바뀌나요?',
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
    trial: '공을 놓치거나 반사대로 받은 뒤 연속 수가 0으로 돌아가는지, 누적 보너스는 남는지 확인하세요.',
    extra: {
      title: '남은 공을 결산 점수에 더해요',
      fn: 'game.total',
      hint: 's.score는 부순 개수예요. 먼저 이 값을 점수로 바꾸고, s.outcome이 "win"일 때만 s.lives를 쓰세요.',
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
    trial: '아무 칸이나 누른 뒤 Z로 되돌려 보세요. 복구된 판에서 H로 추천받은 수를 끝까지 따라가 보세요.',
    extra: {
      title: '한 수 되돌리기를 붙여요',
      fn: 'game.undo',
      hint: 'table.remove에 위치를 주지 않으면 맨 끝 값을 꺼내요. 기록이 비어 있을 때는 입력 수도 그대로여야 해요.',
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
    trial:
      '발판에서 걸어 나가자마자 점프해 보세요. 다음 발판에 닿기 직전에 다시 눌러 곧바로 뛸 수 있는지도 확인하세요.',
    extra: {
      title: '마지막 봉투에서 한 번 구조해요',
      fn: 'game.rescue',
      hint: '발판 중앙은 왼쪽 끝에 폭의 절반을 더한 곳이에요. 옮긴 뒤 s.saved에 구조받았다는 표시를 남기세요.',
      initial: 'return false',
      task: '마지막 봉투를 주운 발판 번호 s.last가 있고 아직 구조받지 않았다면 그 발판 중앙에 세우세요. s.dir과 s.vy를 0으로 바꾸고 구조 여부를 기록하세요. 구조에 성공했을 때만 true를 돌려주세요.',
      check: '첫 봉투 전에는 추락해요. 주운 뒤 한 번만 발판으로 돌아오며 두 번째 추락은 실패예요.',
      code: 'if not s.last or s.saved then return false end\nlocal p=s.platforms[s.last]\ns.x,s.y=p[1]+p[3]/2,p[2]\ns.vy,s.dir,s.ground,s.saved=0,0,true,true\nreturn true',
      test: 'local s=rules.new(2) expect("수집 전",rules.rescue(s),false) s.last=2 s.vy=100 expect("구조",rules.rescue(s),true) expect("발판",s.y,s.platforms[2][2]) expect("낙하 정지",s.vy,0) expect("두 번째",rules.rescue(s),false)',
    },
  },
  coast: {
    intro:
      '첫 코너에서 도로가 꺾이는 모양을 살펴보세요. 도로 밖으로 돌아서 게이트를 지나도 통과로 인정되나요?',
    starter: [
      'return a+(c-a)*t',
      'return 110',
      'if s.distance>=s.route.length*s.next/4 then s.next=s.next+1 return true end\nreturn false',
    ],
    why: [
      '직선으로만 이으면 모서리에서 진행 방향이 갑자기 바뀌어요. 꼭짓점을 조절점으로 삼아 부드러운 코너를 만들어요.',
      '긴 직선에서는 가속하고 헤어핀에서는 감속해야 빠르게 돌아 나올 수 있어요.',
      '출발선이 결승선이기도 해요. 올바른 방향과 순서를 검사해야 거꾸로 선을 넘거나 게이트를 건너뛰어도 기록이 올라가지 않아요.',
      '한 바퀴를 돈 시간에 코스 이탈 벌점을 더하면 빠르면서 정확한 주행이 유리해요.',
    ],
    trial: '헤어핀 직전에 감속해 보세요. 도전 코스에서 두 바퀴를 달리며 구간 기록과 최고 랩을 비교하세요.',
    extra: {
      title: '도로 이탈을 기록에 반영해요',
      fn: 'game.record',
      hint: '도로 밖에서 보낸 시간도 이미 elapsed에 들어 있어요. outside가 4초면 추가할 시간은 2초예요.',
      initial: 'return elapsed',
      task: '주행 시간에 도로 밖에서 보낸 시간의 절반을 벌점으로 더하세요. 단위는 초예요.',
      check: '12초를 달리며 3초 이탈했다면 결산은 13.5초예요.',
      code: 'return elapsed + outside*0.5',
      test: 'expect("무이탈",rules.record(12,0),12) expect("이탈 벌점",rules.record(12,3),13.5)',
    },
  },
  greenhouse: {
    intro:
      '숫자 자리를 고르고 1~3과 Space로 무료 포탑을 세워 보세요. Enter를 누르면 일반 적 한 마리가 길을 따라 움직여요.',
    starter: [
      'return {order="N",count=1,gap=1,hp=6}',
      's.towers[slot]=makeTower(s,slot)\nreturn true',
      'for _,e in ipairs(enemies) do if math.abs(e.x-tower.x)<tower.range then return e end end',
    ],
    why: [
      '미리 본 적에 맞춰 돈을 써야 해요. 예고 화면과 실제 출현에 같은 편성표를 사용해요.',
      '시작 자원 20으로 연사와 포격을 살 수도, 냉각부터 지어 다음 물결에 대비할 수도 있어요.',
      '굽은 길에서는 화면 오른쪽의 적보다 왼쪽으로 되돌아가는 적이 핵에 더 가까울 수 있어요.',
      '같은 길을 여러 번 공격할 수 있는 자리는 비싸게 강화할 가치가 있어요. 나중에 팔 때를 위해 투자액도 기록해요.',
    ],
    trial:
      '냉각탑 뒤에 포격탑을 두고 돌진 무리가 뭉치는지 보세요. 여왕이 오면 연사탑에서 F를 눌러 표적을 바꿔 보세요.',
    extra: {
      title: '세 단계까지 사거리와 위력을 키워요',
      fn: 'game.upgrade',
      hint: '빈 자리라면 t.rank를 읽을 수 없어요. 포탑이 있는지 먼저 확인한 뒤 다음 단계의 가격을 찾아보세요.',
      initial: 'return false',
      task: '포탑의 현재 rank로 prices에서 비용을 찾으세요. 빈 자리, 최고 단계, 잔액 부족이면 false예요. 성공하면 비용을 빼고 spent에 더한 뒤 rank를 1, range를 8, power를 포탑별 gain만큼 올리세요.',
      check: '강화 두 번에 6과 10을 사용해요. 최고 단계에서는 돈과 능력치가 그대로예요.',
      code: `local t=s.towers[slot]
local cost=t and prices[t.rank]
if not cost or s.money<cost then return false end
s.money,t.spent=s.money-cost,t.spent+cost
t.rank,t.range,t.power=t.rank+1,t.range+8,t.power+t.gain
return true`,
      test: `local s=rules.new(1) expect("빈 자리",rules.upgrade(s,1),false)
s.kind=3 rules.place(s,1) local t=s.towers[1] local r,p=t.range,t.power
expect("첫 강화",rules.upgrade(s,1),true) expect("잔액 부족",rules.upgrade(s,1),false)
s.money=20 expect("두 번째 강화",rules.upgrade(s,1),true)
expect("최대 단계",rules.upgrade(s,1),false) expect("잔액",s.money,10)
expect("단계",t.rank,3) expect("투자액",t.spent,28)
expect("사거리",t.range,r+16) expect("위력",t.power,p+2*t.gain)`,
    },
  },
  pulse: {
    intro:
      '네 박을 듣고 F 패드를 세 번 눌러 보세요. 연습판은 한 패드로 시작해요. 완성 예제에서 여섯 역의 연주법을 확인하세요.',
    starter: [
      'return {makeNote("2",2,beat*4,beat),makeNote("2",2,beat*5,beat),makeNote("2",2,beat*6,beat)}',
      'return 2',
      'return earned>0',
    ],
    why: [
      '같은 속도로 내려오는 노트도 쉬는 칸과 엇박에 따라 전혀 다르게 들려요. 음악과 같은 여덟 칸짜리 마디를 읽어 보세요.',
      '이제 양손을 쓰니 너무 빠른 입력을 걸러야 해요. 시간 차이의 부호와 관계없이 같은 허용 폭을 사용해요.',
      '한 노트만 맞혀도 통과하는 연습판을 졸업해요. 곡 길이가 다를 때는 점수의 비율을 비교해요.',
      '총점이 같아도 끊기지 않고 연주한 길이가 다를 수 있어요. 최고 연속 기록을 따로 남겨요.',
    ],
    trial:
      '네 번째 역에서 긴 음을 일찍 놓아 보고 다섯 번째 역에서 연결된 두 키를 반대 순서로 눌러 보세요. 연주가 계속 늦게 나오면 +10으로 보정해 보세요.',
    extra: {
      title: '최고 연속 기록을 남겨요',
      fn: 'game.streak',
      hint: '새 연주가 끝나 연속 수가 0이 돼도 최고 기록은 남아요. math.max는 두 값 중 큰 쪽을 골라 줘요.',
      initial: 'return 0',
      task: '현재 연속 수가 이전 최고 기록보다 높을 때만 새 기록을 돌려주세요.',
      check: '연속 5회 뒤에 한 번 놓치고 다시 1회가 되어도 최고 기록은 5회예요.',
      code: 'return math.max(best,combo)',
      test: 'expect("기록 경신",rules.streak(2,5),5) expect("놓친 뒤",rules.streak(5,1),5)',
    },
  },
  lighthouse: {
    intro:
      '첫 무전을 읽고 Enter로 조사하세요. 책상 위 기름통을 두 번 눌러 보고 Enter로 장치를 여세요. 연습판은 수첩이 비어 있고 아무 순서로 세 번 눌러도 등불이 켜져요.',
    starter: ['return true', 'return true', 'return #input==#pattern'],
    why: [
      '처음 발견한 물건과 다시 살펴본 물건을 구분해야 수첩과 발견 효과가 같은 조사 상태를 보여 줘요.',
      '등불을 수리할 때와 암호에 답할 때 꼭 읽어야 하는 기록이 달라요. 일지는 선택해서 모을 수 있어요.',
      '장치를 누른 횟수만 비교하면 덮개를 닫은 뒤에도 급유할 수 있어요. 각 조작의 순서를 확인해요.',
      '퍼즐을 풀기 전에는 아직 못 본 물건을, 조사 후에는 장치의 사용법을 안내해요.',
    ],
    trial:
      '제목에서 4를 누르고 무전을 읽은 뒤 조사 화면에서 B로 어선의 경로를 확인해요. 6장에서는 반사경 두 틈의 방향에 따라 빛이 어디서 멈추는지 관찰하고 일지 여섯 장을 모아 결말을 비교하세요.',
    extra: {
      title: '조사 진도에 따라 도움말을 바꿔요',
      fn: 'game.hint',
      hint: '앞에서는 빠진 단서가 있으면 false였어요. 이번에는 같은 자리에서 빠진 단서의 번호를 알려 주세요.',
      initial: 'return nil',
      task: 'keys 순서대로 아직 읽지 않은 첫 핵심 단서 번호를 반환하세요. 모두 읽었다면 nil을 돌려 장치 도움말이 나오게 하세요.',
      check: 'H를 누르면 먼저 조사할 물건이 나와요. 두 기록을 다 읽은 뒤에는 정비 순서를 알려 줘요.',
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
    local track=require("track")
    local drift=rules.new(level)
    for i=1,24 do rules.drive(drift,1/60,ui,-1,false) end
    local angle,x,y=drift.angle,drift.x,drift.y
    for i=1,30 do rules.drive(drift,1/60,ui,0,false) end
    expect("키를 놓으면 방향 유지",drift.angle,angle)
    expect("왼쪽 대각선으로 전진",drift.x<x and drift.y<y,true)
    expect("코스 이탈",drift.offRoad,true)
    local time=drift.time
    rules.press(drift,"r") expect("도로 복귀",drift.offset,0)
    expect("복귀 벌점",math.abs(time-drift.time-2)<0.001,true)
    local back=rules.new(level) back.angle=math.pi
    rules.drive(back,0.05,ui,0,false)
    expect("역주행 감지",back.reverse,true)
    expect("역주행으로 결승 통과 금지",back.distance<0 and back.next==1,true)
    local missed=rules.new(level)
    missed.distance=s.route.length/4+50
    rules.press(missed,"r")
    expect("놓친 게이트 앞으로 복귀",missed.distance<s.route.length/4,true)
    expect("코스별 랩 수",s.route.laps,level<=3 and 1 or 2)
    -- Drive through the actual bends with the same steering inputs as the player.
    for i=1,math.ceil(s.time*30)+1 do
      local tx,ty=track.at(s.route,s.distance+72)
      local desired=math.atan2(tx-s.x,s.y-ty)
      local delta=(desired-s.angle+math.pi)%(2*math.pi)-math.pi
      local axis=math.abs(delta)<0.05 and 0 or (delta>0 and 1 or -1)
      rules.drive(s,1/30,ui,axis,false)
      if s.outcome then break end
    end
    expect("완주한 랩",s.laps,s.route.laps)
    expect("구간 기록 수",#s.splits,4*s.laps)
    expect("최고 랩",s.bestLap~=nil and s.bestLap>0,true)`,
  greenhouse: `
    local field=require("field")
    local probe=rules.new(level)
    for slot=1,#probe.map.slots do
      probe.money=8
      rules.place(probe,slot)
      local reachable=false
      for _,path in ipairs(probe.map.paths) do
        for d=0,path.length,10 do
          local x,y=field.at(path,d)
          local enemy={x=x,y=y,hp=1,shield=0,left=path.length-d}
          if rules.target({enemy},probe.towers[slot]) then reachable=true break end
        end
        if reachable then break end
      end
      expect(level.."번 온실 "..slot.."번 연사탑의 사거리",reachable,true)
    end
    local previous=probe.selected
    rules.press(probe,nil,600,162,ui)
    expect("다음 설치 지점",probe.selected,previous+1)
    rules.press(probe,nil,480,162,ui)
    expect("이전 설치 지점",probe.selected,previous)
    rules.press(probe,"f",nil,nil,ui)
    expect("강적 우선 전환",probe.towers[probe.selected].strong,true)
    rules.press(probe,nil,520,250,ui)
    expect("터치로 선두 복귀",probe.towers[probe.selected].strong,false)
    rules.press(probe,nil,520,285,ui)
    expect("터치로 판매",probe.towers[probe.selected],nil)
    probe.money=8
    rules.press(probe,nil,400,335,ui)
    expect("선택한 자리에 설치",probe.towers[probe.selected].kind,1)
    local empty=rules.new(level)
    rules.press(empty,"return",nil,nil,ui)
    for frame=1,1200 do
      rules.update(empty,1/30,ui)
      if empty.outcome then break end
    end
    expect("무방비 상태의 핵",empty.outcome,"lose")
    -- 각 온실에서 선두를 줄일 연사, 합류 지점을 덮는 포격, 냉각 순으로 설치해요.
    local slots=({{2,3,6,1},{2,4,5,1},{2,6,5,1},{3,5,6,2},{2,5,6,1},{3,5,6,1}})[level]
    local plan={{1,1},{2,3},{2},{1},{3,2},{2},{1},{3},{4,1}}
    local cursor=1
    local function invest()
      local step=plan[cursor]
      if not step then return end
      local slot=slots[step[1]]
      local p=s.map.slots[slot]
      if step[2] then rules.press(s,tostring(step[2]),nil,nil,ui) end
      rules.press(s,nil,p[1],p[2],ui)
      local money=s.money
      rules.press(s,"space",nil,nil,ui)
      if s.money<money then cursor=cursor+1 end
    end
    invest() invest()
    expect("초기 비용",s.money,0)
    local first=s.towers[slots[1]]
    for index=1,3 do
      expect("물결 번호",s.index,index)
      expect("준비 상태",s.started,false)
      expect("기존 포탑 유지",s.towers[slots[1]],first)
      rules.press(s,"return",nil,nil,ui)
      if index==1 then
        rules.press(s,nil,550,335,ui)
        expect("배속",s.speed,2)
      end
      for frame=1,1200 do
        if frame%15==1 then invest() end
        rules.update(s,1/60,ui)
        if frame==90 then rules.draw(s,ui) end
        if s.outcome or not s.started then break end
      end
      expect(level.."번 온실 "..index.."차 방어",s.lives>0,true)
    end`,
  pulse: `
    if level==1 then
      love.keypressed("p") love.keypressed("t") love.keypressed("6")
      expect("종착역 자유 연습",round,6) expect("연습 모드",state.practice,true)
      finish("win") expect("연습은 진행 기록 유지",best,1)
      love.keypressed("return") expect("같은 역 다시 연습",round,6)
      love.keypressed("p") love.keypressed("t") love.touchpressed(1,169,227)
      expect("터치로 긴 음 연습",round,4)
      state.elapsed=state.notes[1].at love.keypressed("f") love.keyreleased("f")
      expect("키 해제 전달",state.misses,1)
      begin(level) s=state
    end
    local keys={"d","f","j","k"}
    expect("역별 시작 위치",s.musicStart,(level-1)*32*s.beat)
    local silent=rules.new(level,s.beat)
    rules.update(silent,32*s.beat,ui)
    expect("연주 없이 통과 금지",silent.outcome,"lose")
    expect("놓친 음 수",silent.misses,#s.notes)
    local single=rules.new(level,s.beat)
    for i,n in ipairs(s.notes) do
      rules.update(s,n.at-s.elapsed,ui)
      local key=keys[n.lane]
      rules.press(s,key,nil,nil,ui)
      if n.hold>0 then
        rules.update(s,n.hold,ui)
        rules.draw(s,ui)
      end
      rules.release(s,key,ui)
      local tap=single.notes[i]
      if not tap.used then
        rules.update(single,tap.at-single.elapsed,ui)
        rules.press(single,nil,require("platform").x(tap.lane),335,ui)
        rules.update(single,tap.hold,ui)
        rules.release(single,"pointer",ui)
      end
    end
    rules.update(s,32*s.beat-s.elapsed,ui)
    rules.update(single,32*s.beat-single.elapsed,ui)
    expect("한 손 터치 연주",single.points,#single.notes*2)
    expect("완벽한 연주",s.points,#s.notes*2)
    expect("최고 연속",s.best,#s.notes)
    expect("오입력",s.strays,0)`,
  lighthouse: `
    local paths={{2,1,3},{2,1,2,2,1},{2,2,2,2,2,3},{2,2,4,4,2,4,4},{2,1},{1,2,2,2,3,3}}
    local alternate={[3]={2,2,2,2,3},[4]={4,4,2,4,4,2,2},[5]={3,2}}
    local function playScene(a,touch,choice)
      local level=a.level
      local function press(key)
        if not touch then rules.press(a,key,nil,nil,ui) return end
        local x,y
        if key=="return" then x,y=120,335
        elseif a.decision then x,y=320,155+(tonumber(key)-1)*83
        elseif not a.working then x,y=74+(tonumber(key)-1)*120,178
        elseif level==5 then x,y=180,125+(tonumber(key)-1)*52
        else x,y=22+(tonumber(key)-0.5)*(level==4 and 87 or 116),240 end
        rules.press(a,nil,x,y,ui)
      end
      expect("장별 무전",a.callOpen,true)
      expect("대화 세 줄",#a.case.call,3)
      rules.draw(a,ui)
      rules.press(a,"l",nil,nil,ui)
      rules.draw(a,ui)
      press("return") expect("일지를 닫으면 무전으로",a.callOpen and not a.logOpen,true)
      press("return") expect("교신에서 조사로",a.callOpen,false)
      press("return") expect("기록 없이 조작 금지",not a.working,true)
      for i=1,3 do press(tostring(i)) end
      press("return") expect("장치 열기",a.working,true)
      rules.press(a,"j",nil,nil,ui)
      expect("무전 다시 보기",a.callOpen,true)
      press("1") expect("무전 중 조작 차단",#a.input,0)
      press("return") expect("장치로 복귀",a.working,true)
      rules.draw(a,ui)
      local moves=a.crew==2 and alternate[level] or paths[level]
      for _,i in ipairs(moves) do press(tostring(i)) rules.draw(a,ui) end
      if level==6 and a.rescue==2 then
        expect("수색대 지원 중 남쪽 배 비추기",a.outcome,nil)
        press("3")
      end
      if level==2 or level==5 then
        expect("결정 대기",a.outcome,nil)
        press("return") press("3")
        expect("잘못된 선택 무시",a.decision~=nil,true)
        press(tostring(choice))
      end
      expect("구조 단계 "..level,a.outcome,"win")
    end
    playScene(s,false,1)
    local replay=rules.new(level,nil,true)
    expect("일지 저장",replay.journal[level],true)
    if level>=3 then
      rules.press(replay,"return",nil,nil,ui)
      rules.press(replay,"b",nil,nil,ui)
      expect("변경한 경로의 무전",replay.callOpen,true)
    end
    playScene(replay,true,2)
    expect("중복 일지 방지",replay.pages,s.pages)
    expect("연습은 선택 저장 안 함",love.filesystem.read("rescue.txt"),"11")
    if level==6 then
      expect("여섯 장 수집",s.pages,6)
      expect("일지 대사",rules.summary(s):find("아버지")~=nil,true)
      local endings={}
      for crew=1,2 do
        for rescue=1,2 do
          for chapter=2,6 do
            local part=rules.new(chapter)
            if chapter>=3 then expect("지원 요청 복원",part.crew,crew) end
            if chapter==6 then expect("구조 방식 복원",part.rescue,rescue) end
            playScene(part,crew==2,chapter==2 and crew or rescue)
            if chapter==6 then
              local story=rules.summary(part)
              expect("경로마다 다른 뒷이야기",endings[story],nil)
              endings[story]=true
              part.pages=5
              expect("수집 전에는 일지 후일담 숨김",rules.summary(part):find("아버지"),nil)
            end
          end
        end
      end
    end`,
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
