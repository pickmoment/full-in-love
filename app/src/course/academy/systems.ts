import { step, type Lab } from './lesson.ts'
export const systems: Lab = {
  title: '별빛 발전소',
  topic: '게임 아키텍처',
  controls: '발전기 클릭 · P 일시정지 · R 새 판',
  goal: '발전기 세 대를 충전해 도시의 불을 켜요. 입력, 판정, 효과, 저장을 분리해요.',
  reuse: '앞서 만든 큐를 이벤트 전달에 써요. 객체마다 데이터는 따로 두고 동작은 공유해요.',
  play: [
    '발전기마다 세 번씩 눌러 불빛과 전력량이 바뀌는 시점을 보세요.',
    'P로 일시정지한 뒤 눌러 보세요. R로 초기화해 최고 기록을 확인하세요.',
  ],
  challenge: '새 발전기를 추가하고 기존 이벤트를 받아 화면을 흔드는 효과를 추가하세요. 충전 함수는 유지해요.',
  engines: [
    'GameObject에 MonoBehaviour를 조합하고 C# 이벤트로 UI에 알려요.',
    '노드의 역할을 나누고 signal로 장면 사이 변경을 알려요.',
    'ActorComponent로 기능을 조합하고 Delegate로 상태 변화를 전달해요.',
  ],
  lessons: [
    step(
      'make(id,x)',
      '설계 하나로 여러 객체를 만들어요',
      '생성 함수는 같은 구조에 서로 다른 데이터를 채워 넣어요.',
      [
        '모든 발전기가 함께 차는 이유는?',
        '하나의 내부 테이블을 여러 객체가 공유하면 변경도 공유돼요.',
        '새 테이블 안에 position과 battery도 새로 만들어야 해요.',
      ],
      'id, position={x=x}, battery={value=0, max=3}인 새 객체를 반환하세요.',
      '필드 이름과 같은 매개변수를 값에 넣어도 돼요.',
      '시작할 때 세 발전기의 잔량이 모두 0이에요.',
      'return {id=id,position={x=x},battery={value=0,max=1}}',
      'return {id=id,position={x=x},battery={value=0,max=3}}',
      `local a,b=make(7,9),make(8,10) expect("번호",a.id,7) expect("위치",b.position.x,10) expect("용량",a.battery.max,3) a.battery.value=1 expect("분리",b.battery.value,0)`,
    ),
    step(
      'selectCell(cells,x)',
      '입력을 대상 번호로 바꿔요',
      '입력 장치는 위치를 알려주고 판정은 어떤 대상인지 결정해요.',
      [
        '터치와 클릭을 함께 지원하려면?',
        '두 장치에서 같은 판정 함수를 호출하면 범위를 한 번만 적어요.',
        '중심이 150이고 반폭이 50이면 100부터 200까지 포함해요.',
      ],
      'cells를 순서대로 보고 position.x와 x 차이가 50 이하인 첫 객체를, 없으면 nil을 돌려주세요.',
      'math.abs로 거리의 부호를 없애세요.',
      '발전기 위에 포인터를 올리면 테두리가 켜져요.',
      'return nil',
      `for _,c in ipairs(cells) do
  if math.abs(c.position.x-x)<=50 then return c end
end`,
      `local a,b=make(1,100),make(2,250) expect("끝",selectCell({a,b},200),b) expect("틈",selectCell({a,b},199),nil)`,
    ),
    step(
      'charge(b)',
      '충전 컴포넌트에 책임을 맡겨요',
      '컴포넌트는 한 가지 기능을 담당하는 부분이에요. 충전에는 위치 정보가 필요 없어요.',
      [
        '최대치가 다른 발전기도 쓸 수 있을까요?',
        '항상 3과 비교하면 용량을 바꿀 때 코드도 바꿔야 해요.',
        '대신 b.max를 읽고 한도에 처음 도달하는 순간을 알리세요.',
      ],
      'b.value를 1씩 올리되 가득 차면 그대로 두세요. 처음 가득 찬 호출에만 true, 나머지는 false를 반환하세요.',
      '변경 전에 이미 가득 찼는지 확인해요.',
      '각 발전기에 독립적으로 칸이 차요.',
      'return false',
      `if b.value>=b.max then return false end
b.value=b.value+1
return b.value==b.max`,
      `local b={value=0,max=2} expect("진행",charge(b),false) expect("완충",charge(b),true) expect("중복",charge(b),false) expect("상한",b.value,2)`,
    ),
    step(
      'enqueue(q,c)',
      '완충 이벤트를 발행해요',
      '이벤트는 이미 일어난 일을 담은 메시지예요.',
      [
        '어떤 정보만 보내면 될까요?',
        '화면과 점수는 무엇이 완충됐는지만 알면 돼요.',
        '객체 전체를 보내면 처리 전에 값이 바뀔 수도 있어요.',
      ],
      'charge(c.battery)를 한 번 호출하고 true일 때만 q 끝에 {kind="full", id=c.id}를 넣으세요.',
      '배터리를 바꾸는 함수와 메시지를 보내는 함수를 구분해요.',
      '세 번째 클릭에 메시지가 하나 생겨요.',
      'charge(c.battery)',
      `if charge(c.battery) then
  q[#q+1]={kind="full",id=c.id}
end`,
      `local c,q=make(4,12),{} enqueue(q,c) expect("충전 중",#q,0) for i=1,3 do enqueue(q,c) end expect("한 번",#q,1) expect("유형",q[1].kind,"full") expect("대상",q[1].id,4)`,
    ),
    step(
      'dispatch(q,handlers)',
      '구독자에게 순서대로 알려요',
      '같은 사건을 여러 함수가 받으면 점수와 연출을 따로 고칠 수 있어요.',
      [
        '새 효과가 생길 때 충전 코드도 바꿀까요?',
        '함수도 배열에 넣고 순회하며 호출할 수 있어요.',
        '각 사건을 등록된 모든 함수가 받도록 순서를 정해요.',
      ],
      'q의 앞에서부터 사건을 하나씩 빼고 handlers의 각 함수에 전달하세요. 처리 후 q는 비워요.',
      '작은 큐라 table.remove(q,1)로 꺼내도 돼요.',
      '완충할 때 전력량과 빛이 함께 반응해요.',
      'return',
      `while #q>0 do
  local event=table.remove(q,1)
  for _,handle in ipairs(handlers) do handle(event) end
end`,
      `local q,s={{id=1},{id=2}},"" dispatch(q,{function(e) s=s..e.id end,function() s=s.."!" end}) expect("전달 순서",s,"1!2!") expect("소비",#q,0)`,
    ),
    step(
      'change(mode,event)',
      '상태별로 허용할 입력을 정해요',
      '상태 머신은 현재 상태와 사건으로 다음 상태를 정해요.',
      [
        '결과 화면에서 P를 누르면?',
        '끝난 판은 다시 진행하지 않아요.',
        '상태 표의 빈칸은 현재 상태를 유지하는 규칙이에요.',
      ],
      '"reset"은 언제나 "play", "pause"는 "play"와 "paused"만 전환해요. 진행 중 "full"은 "won"으로 옮기고 나머지는 유지하세요.',
      '입력 우선순위를 리셋, 전환, 완료 순서로 정해요.',
      '멈춘 동안 충전할 수 없고 세 대가 차면 완료돼요.',
      'return mode',
      `if event=="reset" then return "play" end
if event=="pause" then
  if mode=="play" then return "paused" end
  if mode=="paused" then return "play" end
end
if mode=="play" and event=="full" then return "won" end
return mode`,
      `expect("중단",change("play","pause"),"paused") expect("재개",change("paused","pause"),"play") expect("멈춤",change("paused","full"),"paused") expect("결과 유지",change("won","pause"),"won") expect("새 판",change("won","reset"),"play") expect("완료",change("play","full"),"won")`,
    ),
    step(
      'record(store,n)',
      '저장소를 교체하며 검사해요',
      '의존성 주입은 사용할 도구를 바깥에서 전달하는 방법이에요.',
      [
        '실제 기록을 덮어쓰지 않고 시험하려면?',
        '저장소의 read와 write를 작은 테스트 함수로 바꿀 수 있어요.',
        '이전 값은 문자열일 수 있고 첫 실행에서는 nil이에요.',
      ],
      'store.read()를 숫자로 바꾸고 실패하면 0으로 보세요. n이 더 크면 store.write에 새 기록을 문자열로 보내세요. 최고값을 숫자로 반환하세요.',
      'tonumber(값) or 0으로 빈 파일에 대비해요.',
      'R로 다시 시작해도 가장 많이 켠 발전기 수가 남아요.',
      'return 0',
      `local old=tonumber(store.read()) or 0
if n>old then store.write(tostring(n)) end
return math.max(old,n)`,
      `local v,w="?",0 local s={read=function() return v end,write=function(x) v=x w=w+1 end}
expect("첫 기록",record(s,5),5) expect("문자",v,"5") expect("기존",record(s,2),5) expect("기록 횟수",w,1)
love.keypressed("r") love.keypressed("p") love.mousepressed(160,150,1) expect("일시정지",cells[1].battery.value,0) love.keypressed("p")
for i=1,3 do for n=1,3 do love.mousepressed(i*160,150,1) end end expect("도시 점등",mode,"won")`,
    ),
  ],
}
