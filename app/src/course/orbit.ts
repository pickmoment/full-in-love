import type { Exercise } from './advanced.ts'

type Chapter = Exercise & { fn: string; initial: string; code: string; test: string }

export const orbit = {
  title: '푸른 궤도 수비대',
  topic: '기본기 4부 · 게임 구조와 알고리즘',
  controls: 'Space로 시작·발사·재시작 · ← → 이동 · 화면을 눌러 이동과 발사',
  challenge:
    '새 프로젝트로 등록하고 두 번째 편대를 설계하세요. 운석 속도와 줄 수 중 하나만 바꾸고 두 판의 방어 시간을 비교하세요.',
  lessons: [
    {
      title: '운석마다 새 테이블을 만들어요',
      concept:
        '탐사차 한 대를 표현했던 테이블을 여러 개 만들어요. 한 운석의 내구도가 줄어도 옆 운석은 그대로여야 해요.',
      why: [
        '내구도를 어디에 기억할까요?',
        'rock(90, 60, 2)는 위치와 내구도가 한 묶음인 운석을 만들어요. hp는 버틸 수 있는 타격 수예요.',
        '운석마다 중괄호를 새로 열어요. 같은 테이블을 돌려 쓰면 하나를 고칠 때 모두 함께 움직여요.',
      ],
      task: 'rock에서 받은 x, y, hp를 같은 이름의 필드에 담으세요. 아래로 초당 10픽셀씩 가도록 vx는 0, vy는 10으로 설정하세요.',
      hint: 'x=x에서 왼쪽은 필드 이름, 오른쪽은 매개변수예요. LÖVE 화면에서 아래쪽은 y가 커져요.',
      check:
        '가운데 운석 하나가 보여요. 검사에서는 내구도가 서로 다른 두 운석을 만들어요. 이동은 4장에서 연결해요.',
      fn: 'rock',
      initial: 'return {x=x, y=y, hp=1}',
      code: 'return {x=x, y=y, hp=hp, vx=0, vy=10}',
      test: `local a,b=rock(90,60,2),rock(400,30,1)
expect("첫 운석 x",a.x,90) expect("첫 운석 y",a.y,60) expect("강화 운석",a.hp,2)
expect("가로 속도",a.vx,0) expect("낙하 속도",a.vy,10)
a.hp=0 expect("옆 운석",b.hp,1) expect("옆 운석 위치",b.x,400)`,
    },
    {
      title: '한 줄을 여러 줄로 늘려요',
      concept:
        '바깥 for가 줄을 고르면 안쪽 for가 그 줄의 칸을 모두 채워요. 각 칸의 테이블을 한 목록에 이어 붙여요.',
      why: [
        '첫 칸에서 왜 1을 뺄까요?',
        '첫 칸의 번호는 1이지만 옆으로 이동한 횟수는 0이에요. 120 + (col-1)*100은 120, 220, 320 순서로 커져요.',
        '먼저 한 줄만 만들어 보세요. 목록 길이가 2일 때 list[#list+1]은 새 운석을 넣을 3번 자리예요. 바깥 반복으로 줄을 늘려요.',
      ],
      task: 'grid에서 rows줄, 한 줄에 cols개를 왼쪽부터 놓으세요. 첫 중심은 (120,60), 가로 간격 100, 세로 간격 40이에요. rock으로 첫 줄은 내구도 2, 나머지는 1로 만드세요.',
      hint: '줄마다 hp를 정하고, 안쪽 반복에서 좌표를 구해 목록에 추가하세요. return은 두 반복이 모두 끝난 뒤에 둬요.',
      check: '윗줄에는 주황 운석 5개, 아랫줄에는 푸른 운석 5개가 보여요.',
      fn: 'grid',
      initial: 'return {rock(320, 64, 1)}',
      code: `local list = {}
for row = 1, rows do
  local hp = 1
  if row == 1 then hp = 2 end
  for col = 1, cols do
    local x = 120 + (col-1)*100
    local y = 60 + (row-1)*40
    list[#list+1] = rock(x, y, hp)
  end
end
return list`,
      test: `for _,size in ipairs({{1,3},{3,2},{2,5},{0,4}}) do
  local rows,cols=size[1],size[2] local list=grid(rows,cols)
  expect(rows.."줄의 운석 수",#list,rows*cols)
  for i,r in ipairs(list) do
    local row=math.floor((i-1)/cols)
    expect(i.."번 x",r.x,120+(i-1)%cols*100) expect(i.."번 y",r.y,60+row*40)
    expect(i.."번 내구도",r.hp,row==0 and 2 or 1) expect(i.."번 낙하 속도",r.vy,10)
  end
end`,
    },
    {
      title: '입력할 때마다 탄환을 추가해요',
      concept:
        '눌렀을 때만 탄환 하나를 만들어요. 화면 위로 벗어나는 탄환은 love.update가 목록 뒤에서부터 지워요.',
      why: [
        '누른 횟수만큼 탄환이 남으려면?',
        'shots={}를 발사할 때마다 만들면 직전 탄환이 사라져요. 전달받은 목록의 마지막에 새 항목을 붙이세요.',
        '위쪽은 y가 작아지는 방향이에요. 초당 300픽셀로 올라가려면 vy는 음수예요.',
      ],
      task: 'fire에서 shots 끝에 현재 x, 높이 305, vx 0, vy -300인 새 탄환을 하나 넣으세요.',
      hint: 'table.insert(shots, 값)도 마지막 자리에 추가해요. 위치와 속도를 하나의 테이블로 묶으세요.',
      check: '시작 후 다른 두 지점을 누르면 노란 점과 탄환 수가 늘어요. 아직 탄환은 멈춰 있어요.',
      fn: 'fire',
      initial: 'return',
      code: 'shots[#shots+1] = {x=x, y=305, vx=0, vy=-300}',
      test: `local s={} fire(s,40) fire(s,500)
expect("두 발",#s,2) expect("첫 탄환",s[1].x,40) expect("두 번째",s[2].x,500)
expect("발사 높이",s[1].y,305) expect("직진",s[2].vx,0) expect("위로 발사",s[1].vy,-300)`,
    },
    {
      title: '속도 벡터로 두 방향을 계산해요',
      concept:
        '가로와 세로 속도를 쌍으로 묶으면 속도 벡터가 돼요. 같은 함수로 운석은 아래로, 탄환은 위로 움직여요.',
      why: [
        '대각선 이동은 어떻게 만들까요?',
        'vx=20, vy=-10이라면 반 초에 오른쪽으로 10, 위로 5만큼 가요.',
        '새 위치를 p에 직접 써야 다음 프레임에 이어서 움직여요.',
      ],
      task: 'travel에서 p.x와 p.y에 각 방향의 속도와 dt를 곱한 거리를 더하세요.',
      hint: 'p.x에는 p.vx, p.y에는 p.vy를 사용하세요. 속도의 부호는 이미 정해져 있어요.',
      check: '탄환이 화면 밖으로 사라지면 탄환 수가 줄어요. 아직 운석을 통과해요.',
      fn: 'travel',
      initial: 'return',
      code: 'p.x = p.x + p.vx * dt\np.y = p.y + p.vy * dt',
      test: `local p={x=8,y=40,vx=20,vy=-10} travel(p,0.5)
expect("오른쪽",p.x,18) expect("위",p.y,35) travel(p,0) travel(p,0.25)
expect("누적 가로",p.x,23) expect("누적 세로",p.y,32.5)
local r=rock(80,20,1) travel(r,0.2) expect("낙하",r.y,22)`,
    },
    {
      title: '탄환의 반지름까지 보정해요',
      concept: '중심 사이의 거리가 두 반지름의 합 이하이면 원끼리 닿아요. 두 좌표의 차이로 거리를 구해요.',
      why: [
        '모서리에 닿은 것처럼 보이면 명중일까요?',
        '가로로 15, 세로로 8 떨어지면 거리의 제곱은 225+64=289예요. 17의 제곱과 같아 딱 닿아요.',
        '두 방향 모두 15 떨어지면 450이라서 빗나가요. 사각형 검사와 결과가 달라요.',
      ],
      task: 'hit에서 탄환 b와 운석 r 중심 사이의 거리가 17 이하인지 돌려주세요. 탄환 반지름은 3, 운석은 14예요.',
      hint: '두 중심의 가로 차이를 dx, 세로 차이를 dy로 두고 dx*dx + dy*dy와 17*17을 비교해요.',
      check: '검사에서 접촉과 빗나감을 구별해요. 실제 파괴는 마지막 장에서 연결해요.',
      fn: 'hit',
      initial: 'return false',
      code: 'local dx, dy = b.x-r.x, b.y-r.y\nreturn dx*dx + dy*dy <= 17*17',
      test: `local r={x=100,y=60}
for _,v in ipairs({{0,0,true},{15,-8,true},{-17,0,true},{15,15,false},{0,17.1,false}}) do
expect("거리 차이 "..v[1]..", "..v[2],hit({x=100+v[1],y=60+v[2]},r),v[3]) end`,
    },
    {
      title: '2초마다 운석을 보내요',
      concept: '누적 시간에서 완성된 주기를 세고 남는 시간을 다음 프레임으로 넘겨요.',
      why: [
        '매번 0초로 돌리면 어떻게 될까요?',
        '1.9초에서 0.3초가 지나면 2.2초예요. 운석 하나를 보내고 0.2초를 보관해야 간격이 늘어나지 않아요.',
        'math.floor는 소수점 아래를 버려요. 5초 동안 2초짜리 주기 두 번이 끝나고 1초가 남아요.',
      ],
      task: 'tick에서 elapsed와 dt를 더하세요. 2초 주기로 남은 시간과 새로 보낼 운석 수를 이 순서로 반환하세요.',
      hint: '나머지 %와 math.floor를 써 보세요. return 뒤에서 쉼표로 두 값을 나눠요.',
      check: '시작 후 2초, 4초, 6초에 위쪽에서 한 개씩 보충돼요. 최대 세 번만 보내는 코드는 준비돼 있어요.',
      fn: 'tick',
      initial: 'return 0, 0',
      code: 'local t = elapsed + dt\nreturn t % 2, math.floor(t / 2)',
      test: `for _,v in ipairs({{0,1,1,0},{1.5,0.5,0,1},{1.9,0.3,0.2,1},{1,4,1,2}}) do
local rest,n=tick(v[1],v[2]) expect("남은 시간",rest,v[3]) expect("추가 운석 수",n,v[4]) end`,
    },
    {
      title: '승리와 실패를 나눠요',
      concept:
        '제목에서 시작하면 play가 돼요. 매 프레임 마지막에 상태를 갱신하고, 결과 화면에서는 입력이 올 때까지 이동을 멈춰요.',
      why: [
        '결과 화면에서 왜 시간이 멈출까요?',
        'love.update 첫 줄에서 play가 아니면 바로 돌아가요. 그리기는 계속하므로 결과가 남아요.',
        'press는 상태가 play가 아니면 reset을 호출해요. 점수와 운석이 처음으로 돌아가요.',
      ],
      task: 'phase에서 운석이 하나도 없으면 "win", 남아 있으면서 수비선을 넘었으면 "lose", 나머지는 "play"를 돌려주세요.',
      hint: '남은 개수 left를 먼저 확인하세요. breached는 수비선에 닿았는지 나타내는 참·거짓 값이에요.',
      check: '가만히 기다리면 약 19초 뒤 실패해요. Space로 다시 시작하면 운석 10개로 돌아와요.',
      fn: 'phase',
      initial: 'return "play"',
      code: 'if left == 0 then return "win" end\nif breached then return "lose" end\nreturn "play"',
      test: `expect("진행",phase(3,false),"play") expect("수비선",phase(1,true),"lose")
expect("모두 제거",phase(0,false),"win") expect("마지막 제거 우선",phase(0,true),"win")`,
    },
    {
      title: '조종 규칙을 별도 파일에서 읽어요',
      concept:
        'pilot.lua는 move 함수가 든 테이블을 돌려줘요. main.lua는 입력을 받고 조종 모듈에 위치 계산을 맡겨요.',
      why: [
        '다른 파일의 함수를 어떻게 부를까요?',
        '파일 목록에서 pilot.lua의 마지막 return pilot을 보세요. require("pilot")의 결과가 그 테이블이에요.',
        'require는 처음 읽은 모듈을 기억해요. 두 번째 호출에서도 같은 테이블의 move를 사용할 수 있어요.',
      ],
      task: 'steer에서 pilot 모듈을 불러와 move에 x, dir, dt를 전달하세요. 계산한 위치를 돌려주세요.',
      hint: '파일 이름에서 .lua를 빼고 따옴표로 감싸요. 불러온 테이블의 move는 점으로 호출해요.',
      check:
        '방향키로 움직이면 중심이 20과 620 사이에 머물러요. 검사에서는 조종 모듈을 바꿔 연결도 확인해요.',
      fn: 'steer',
      initial: 'return x',
      code: 'local pilot = require("pilot")\nreturn pilot.move(x, dir, dt)',
      test: `expect("왼쪽 경계",steer(40,-1,1),20) expect("오른쪽 경계",steer(600,1,1),620)
expect("방향 이동",steer(150,1,0.2),210)
local pilot=require("pilot") local move=pilot.move
pilot.move=function(x,d,t) return x+d*t end
expect("pilot.move 연결",steer(80,-1,0.5),79.5) pilot.move=move`,
    },
    {
      title: '명중과 파괴의 점수를 다르게 정해요',
      concept: '같은 발사라도 결과에 따라 보상이 달라져요. 남은 내구도로 이번 점수를 결정해요.',
      why: [
        '강화 운석 한 개는 몇 점일까요?',
        '첫 명중 뒤에는 내구도가 1이라 10점, 다음에는 0이라 30점을 더해요. 두 발로 총 40점이에요.',
        '한 발로 부서지는 운석은 30점이에요. 강화 운석을 늘리면 필요한 탄환 수와 최고점이 함께 달라져요.',
      ],
      task: 'reward에서 타격 직후 hp가 0 이하면 score에 30을, 남아 있으면 10을 더한 결과를 돌려주세요.',
      hint: '기존 점수를 유지하세요. 예시의 if를 익힌 뒤에는 조건 and 30 or 10으로도 같은 보너스를 고를 수 있어요. Lua에서 30은 참으로 취급돼요.',
      check: '첫 명중 10점, 두 번째로 파괴하면 누적 40점인지 검사해요.',
      fn: 'reward',
      initial: 'return score',
      code: 'if hp <= 0 then return score + 30 end\nreturn score + 10',
      test: `expect("명중",reward(0,1),10) expect("파괴",reward(10,0),40)
expect("누적",reward(90,2),100) expect("초과 피해",reward(80,-1),110)`,
    },
    {
      title: '한 발에 한 번만 명중시켜요',
      concept: '이제 hit, reward, 목록 삭제를 이어 한 판을 완성해요. 가장 나중에 발사한 탄환부터 처리해요.',
      why: [
        '한 발이 운석 두 개에 닿으면 어떻게 할까요?',
        '두 목록을 뒤에서부터 순회해요. 탄환을 지운 뒤 안쪽 반복에서 break로 나오면 같은 탄환을 다시 쓰지 않아요.',
        '내구도를 먼저 1 줄이고 점수를 얻어요. 내구도가 남아 있으면 운석은 다음 발을 기다려요.',
      ],
      task: 'strike에서 shots와 rocks를 각각 뒤에서부터 검사하세요. hit이면 탄환을 지우고 운석 hp를 1 줄여 reward로 득점하세요. hp가 0 이하면 운석도 지우세요. 한 발당 첫 명중만 처리한 뒤 최종 점수를 반환하세요.',
      hint: 'for i = #shots, 1, -1 do 안에 운석 반복을 넣으세요. table.remove(목록, 번호)는 뒤 항목을 앞으로 당겨요.',
      check: '탄환이 사라지고 점수가 올라요. 좌우로 조준해 수비선을 지키고 결과 화면에서 새 판을 시작하세요.',
      fn: 'strike',
      initial: 'return score',
      code: `for i = #shots, 1, -1 do
  for j = #rocks, 1, -1 do
    local r = rocks[j]
    if hit(shots[i], r) then
      table.remove(shots, i)
      r.hp = r.hp - 1
      score = reward(score, r.hp)
      if r.hp <= 0 then table.remove(rocks, j) end
      break
    end
  end
end
return score`,
      test: `local s={{x=0,y=0},{x=80,y=50}} local list={rock(80,50,1),rock(80,50,2)}
expect("첫 타격",strike(s,list,5),15) expect("탄환 하나 소비",#s,1)
expect("빗나간 탄환",s[1].x,0) expect("강화 운석",list[2].hp,1)
s[2]={x=80,y=50} s[3]={x=80,y=50}
expect("연속 파괴",strike(s,list,15),75) expect("남은 운석",#list,0)
expect("빈 목록",strike(s,list,75),75)
reset() rocks={rock(320,290,1)} love.keypressed("space") love.update(0.01)
expect("마지막 발",state,"win") expect("실제 점수",score,30)
love.keypressed("space") expect("새 판",state,"play") expect("점수 초기화",score,0)
expect("새 편대",#rocks,10) rocks[1].y=290 love.update(0.01) expect("방어 실패",state,"lose")`,
    },
  ] satisfies Chapter[],
}
