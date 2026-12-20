import { step, type Lab } from './lesson.ts'
export const vault: Lab = {
  title: '유리 미궁의 마지막 열쇠',
  topic: '3D 기본기 3부 · 1인칭 게임',
  controls: 'WASD 이동 · 드래그 또는 ← → 회전 · Space 점프 · E 조사 · R 재시작',
  goal: '미로에서 황금 열쇠 두 개를 모으고 보라색 출구를 바라보며 E를 누르세요. 붉은 감시자의 이동선을 피하세요.',
  reuse:
    '광물관의 scene.lua가 3D 장면을 그려요. 이번에는 XZ 평면을 바닥으로 쓰고 Y는 높이예요. 지도 위쪽이 +Z예요.',
  play: [
    '지도의 노란 점을 향해 움직이세요. 왼쪽 버튼을 누른 채 좌우로 움직이면 시선이 돌아가요.',
    '붉은 감시자를 피해 열쇠를 모으세요. 보라색 문 가까이에서 조준점을 맞추고 E를 눌러요.',
    'R로 다시 시작하세요.',
  ],
  challenge: '문과 열쇠 위치를 바꾸고 둘 모두 출구에서 도달 가능한지 너비 우선 탐색으로 검사해 보세요.',
  engines: [
    'CharacterController.Move에 프레임 변위를 주고 Physics.Raycast로 상호작용을 검사해요.',
    'CharacterBody3D의 velocity를 정하고 move_and_slide()를 불러요. RayCast3D로 문을 찾아요.',
    'CharacterMovement로 걷고 점프해요. Line Trace로 첫 충돌 대상을 확인해요.',
  ],
  lessons: [
    step(
      'look(yaw,dx)',
      '시선을 좌우로 돌려요',
      '수평 회전각 yaw의 단위는 라디안이에요. 드래그는 이미 누적된 거리라 dt를 다시 곱하지 않아요.',
      [
        '키보드와 마우스의 차이는?',
        '키 입력은 누른 시간을 이동량으로 바꿔요. 마우스는 이벤트가 거리 차이를 줘요.',
        '100픽셀 오른쪽은 0.5라디안이에요.',
      ],
      'yaw에 dx 픽셀당 0.005라디안을 더한 값을 반환하세요.',
      '음수 dx는 왼쪽 회전이에요.',
      '화면과 지도 속 시선이 같이 돌아요.',
      'return yaw',
      'return yaw+dx*0.005',
      `expect("왼쪽",look(1,-100),0.5) expect("오른쪽",look(0,60),0.3)`,
    ),
    step(
      'move(yaw,side,front,dt)',
      '시선 기준으로 걸어요',
      '정면의 XZ는 (sin,cos), 오른쪽은 (cos,-sin)이에요.',
      [
        '오른쪽으로 돌고 전진하면?',
        'π/2에서는 정면이 +X예요. 같은 W 입력이 이제 X를 바꿔요.',
        '정규화해서 대각선도 초당 세 칸으로 제한해요.',
      ],
      '입력 side,front를 길이 1 이하로 제한하고 두 방향 벡터를 합쳐 초당 3칸 기준 x,z 변위를 반환하세요.',
      '배율은 3*dt/math.max(1,입력 길이)예요.',
      'W를 누르면 시선 방향, D는 그 오른쪽으로 가요.',
      'return 0,0',
      `local s,c=math.sin(yaw),math.cos(yaw)
local k=3*dt/math.max(1,math.sqrt(side*side+front*front))
return (side*c+front*s)*k,(front*c-side*s)*k`,
      `local x,z=move(math.pi/2,0,1,0.5) expect("앞 x",x,1.5) expect("앞 z",z,0)
x,z=move(0,1,1,1) expect("대각선",x*x+z*z,9) x,z=move(0,0,0,1) expect("정지",x+z,0)`,
    ),
    step(
      'jump(y,v,pressed,dt)',
      '점프와 착지를 계산해요',
      '바닥 높이는 0, 위쪽은 양수예요. 공중에서 다시 뛰지 않도록 바닥을 확인해요.',
      [
        '착지 뒤에도 속도가 쌓이면?',
        '다음 점프가 약해질 수 있어요. 바닥에 닿으면 위치와 속도를 모두 0으로 맞춰요.',
        '점프 속도 4에서 초당 10씩 빼면 0.4초 뒤 꼭대기예요.',
      ],
      '바닥에서 pressed면 v=4로 설정하고 v에서 10*dt를 뺀 뒤 y를 이동하세요. y가 0 이하면 0,0, 아니면 y,v를 반환하세요.',
      '점프 시작, 중력, 이동, 바닥 순서예요.',
      'Space로 뛰고 바닥에 다시 서요.',
      'return 0,0',
      `if y==0 and pressed then v=4 end
v=v-10*dt
y=y+v*dt
if y<=0 then return 0,0 end
return y,v`,
      `local y,v=jump(0,0,true,0.1) expect("상승",y,0.3) y,v=jump(y,v,true,0.1) expect("공중",v,2) y,v=jump(0.1,-3,false,0.1) expect("착지",y,0) expect("초기화",v,0)`,
    ),
    step(
      'blocked(x,z,walls)',
      '상자 충돌로 벽을 막아요',
      '축 정렬 경계 상자(AABB)를 바닥에 투영해요. 벽은 점프보다 높으므로 XZ만 비교해요.',
      [
        '벽에 붙어 미끄러지려면?',
        '이동할 x와 z를 따로 검사하면 막히지 않은 축으로는 이동할 수 있어요.',
        '반폭 0.5인 벽과 반폭 0.2인 캐릭터의 중심 간격은 0.7 이상이어야 해요.',
      ],
      'walls 중 x와 z의 차이가 모두 절댓값 0.7 미만인 벽이 있으면 true, 없으면 false를 반환하세요.',
      '두 축이 동시에 겹쳐야 해요.',
      '모서리를 향해 대각선으로 걸어도 벽을 통과하지 않아요.',
      'return false',
      `for _,w in ipairs(walls) do
  if math.abs(x-w.x)<0.7 and math.abs(z-w.z)<0.7 then return true end
end
return false`,
      `local w={{x=0,z=0},{x=5,z=4}} expect("접촉",blocked(0.7,0,w),false) expect("겹침",blocked(5.6,4.6,w),true) expect("한 축 분리",blocked(0,1,w),false)`,
    ),
    step(
      'touch(a,b,r)',
      '구체로 수집 범위를 정해요',
      '두 중심 사이의 거리 제곱은 세 축의 차이를 제곱해 더한 값이에요.',
      [
        '높이 차이도 필요할까요?',
        '점프하면 바닥에서 멀어져요. 바닥의 감시자를 뛰어넘는 동작에도 사용해요.',
        '제곱근을 생략하려면 반경의 합 r도 제곱하세요.',
      ],
      'a,b의 x,y,z 거리 제곱이 r의 제곱 이하인지 반환하세요.',
      '두 점에서 같은 축끼리 빼세요.',
      '노란 물체에 닿으면 열쇠 수가 늘어요.',
      'return false',
      'return (a.x-b.x)^2+(a.y-b.y)^2+(a.z-b.z)^2<=r*r',
      `local a={x=0,y=0,z=0} expect("구 경계",touch(a,{x=1,y=2,z=2},3),true) expect("높이",touch(a,{x=0,y=1,z=0},0.5),false) expect("대각",touch(a,{x=1,y=0,z=1},1),false)`,
    ),
    step(
      'ray(x,z,yaw,door,walls)',
      '시선에 닿는 문을 찾아요',
      '카메라에서 앞으로 짧게 여러 번 이동하며 처음 닿은 대상을 찾는 근사 레이캐스팅이에요.',
      [
        '벽 너머 문도 열릴까요?',
        '매번 벽을 먼저 확인하면 가려진 문에서는 멈춰요.',
        '이 실습은 이전의 blocked를 써서 벽 가장자리에 여유를 둬요. 가는 물체에는 더 작은 간격이 필요해요.',
      ],
      '시작점부터 시선 방향으로 0.05씩 1.5칸까지 검사하세요. 벽이면 false, 문 중심과 수평 거리 0.4 이하면 true, 끝까지 없으면 false예요.',
      '정수 0~30을 반복하고 거리로 바꿔요.',
      '문 가까이에서 바라볼 때 조준점이 노랗게 바뀌어요.',
      'return false',
      `for i=0,30 do
  local a=x+math.sin(yaw)*i*0.05
  local b=z+math.cos(yaw)*i*0.05
  if blocked(a,b,walls) then return false end
  if (a-door.x)^2+(b-door.z)^2<=0.16 then return true end
end
return false`,
      `local d={x=0,z=1.5} expect("정면",ray(0,0,0,d,{}),true) expect("등짐",ray(0,0,math.pi,d,{}),false) expect("벽",ray(0,0,0,d,{{x=0,z=1}}),false) expect("거리",ray(0,-2,0,d,{}),false)`,
    ),
    step(
      'decodeMap(rows)',
      '문자 지도로 공간을 만들어요',
      '지도는 한 줄이 한 행이에요. 각 칸은 한 변이 1인 정육면체에 대응해요.',
      [
        '파일의 첫 줄이 어디일까요?',
        '이 지도는 첫 줄이 z=1이고 다음 줄로 갈 때 +Z로 가요.',
        '행 번호는 z, 문자열 안의 위치는 x예요.',
      ],
      'rows에서 #인 칸을 행 순서로 수집해 {x=열,z=행} 배열을 반환하세요.',
      'row:sub(x,x)로 아스키 문자 한 개를 읽어요.',
      '처음 연습방 대신 벽과 복도가 생겨요.',
      'return {{x=1,z=1},{x=3,z=3}}',
      `local out={}
for z,row in ipairs(rows) do
  for x=1,#row do
    if row:sub(x,x)=="#" then out[#out+1]={x=x,z=z} end
  end
end
return out`,
      `local a=decodeMap({"#..","..#"}) expect("벽 수",#a,2) expect("열",a[2].x,3) expect("행",a[2].z,2) expect("빈 지도",#decodeMap({}),0)`,
    ),
    step(
      'guard(x,dir,target,dt)',
      '감시자를 순찰시켜요',
      '감시자는 중앙 복도의 x=2~8 범위를 순찰하고 플레이어가 가까이 오면 추적해요.',
      [
        '추적 중에 목표를 지나치면?',
        '남은 거리보다 많이 가면 방향이 반복해서 바뀌어요.',
        '목표가 없으면 순찰 방향을 따라가다 양 끝에서 방향을 바꿔요.',
      ],
      'target이 숫자면 초당 1.5칸씩 그 x까지 접근하고, nil이면 dir 방향으로 초당 1칸 순찰하세요. 범위 끝에선 안쪽으로 방향을 돌리세요. x와 dir을 반환하세요.',
      '추적 중 이동량을 ±1.5*dt로 제한하세요. 양 끝이 아니면 dir은 유지해요.',
      '붉은 감시자가 복도를 오가요.',
      'return x,dir',
      `if target then
  x=x+math.max(-1.5*dt,math.min(1.5*dt,target-x))
else x=x+dir*dt end
if x>=8 then return 8,-1 end
if x<=2 then return 2,1 end
return x,dir`,
      `local x,d=guard(7.9,1,nil,1) expect("오른쪽",x,8) expect("반전",d,-1) expect("추적",guard(5,1,2,1),3.5) expect("멈춤",guard(5,1,5.2,1),5.2) expect("순찰",guard(4,-1,nil,1),3)`,
    ),
    step(
      'outcome(keys,caught,used)',
      '성공과 실패를 구분해요',
      '센서로 측정한 조건과 결과를 결정하는 규칙을 분리해요.',
      [
        '문 열기와 접촉이 동시에 생기면?',
        '감시자 접촉을 우선 처리하기로 정해요.',
        '열쇠를 모두 모아도 E로 조사하기 전에는 계속 탐험할 수 있어요.',
      ],
      'caught가 참이면 "lost", 아니라면 keys가 2 이상이고 used가 참이면 "won", 나머지는 "play"예요.',
      '사용하지 않은 문은 결과를 바꾸지 않아요.',
      '감시자에 닿거나 열쇠를 모아 문을 열면 한 판이 끝나요.',
      'return "play"',
      `if caught then return "lost" end
if keys>=2 and used then return "won" end
return "play"`,
      `expect("접촉 먼저",outcome(2,true,true),"lost") expect("키 부족",outcome(1,false,true),"play") expect("미사용",outcome(2,false,false),"play") expect("문",outcome(2,false,true),"won")`,
    ),
    step(
      'newRun()',
      '새 판의 데이터를 독립시켜요',
      '변하지 않는 지도와 매 판 새로 만드는 데이터를 구분하세요.',
      [
        '수집한 열쇠가 다음 판에도 없나요?',
        '남은 열쇠 배열은 재시작 때 새로 만들어야 해요.',
        '시작 위치는 (2,0,2)이고 출구는 (8,8)이에요.',
      ],
      '상태에 x=2,y=0,z=2,yaw=0,vy=0,keys=0을 넣고 items에는 (2,0,5), (6,0,7)의 새 좌표 두 개를 담아 반환하세요.',
      '두 열쇠는 각각 x,y,z 필드가 있는 테이블이에요.',
      '두 열쇠를 모아 문을 조사하세요. R로 새 판을 시작하면 두 열쇠가 돌아와요.',
      'return {x=2,y=0,z=2,yaw=0,vy=0,keys=0,items={{x=2,y=0,z=5}}}',
      `return {x=2,y=0,z=2,yaw=0,vy=0,keys=0,
  items={{x=2,y=0,z=5},{x=6,y=0,z=7}}}`,
      `local a,b=newRun(),newRun() a.items[1].x=0 expect("분리",b.items[1].x,2) expect("높이",b.y,0) expect("각도",b.yaw,0) expect("시작",b.z,2)
love.keypressed("r") love.keypressed("space") love.update(1/30) expect("Space 점프",player.y>0,true)
for i=1,30 do love.update(1/30) end expect("점프 뒤 착지",player.y,0)
love.keypressed("r")
local old=love.keyboard.isDown
local function walk(key,steps)
  love.keyboard.isDown=function(k) return k==key end
  for i=1,steps*10 do love.update(1/30) end
end
walk("w",4) walk("d",2) walk("w",1) walk("d",2) walk("w",1) walk("d",1)
love.keyboard.isDown=old
expect("두 열쇠",player.keys,2)
player.yaw=math.pi/2 love.keypressed("e") expect("탈출",state,"won")
love.keypressed("r") expect("초기화",#player.items,2) player.x,player.z=enemy.x,enemy.z love.update(0) expect("실패",state,"lost")`,
    ),
  ],
}
