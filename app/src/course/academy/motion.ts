import { step, type Lab } from './lesson.ts'

export const motion: Lab = {
  title: '달빛 투석장',
  topic: '게임 수학과 물리',
  controls: '마우스로 조준 · 클릭 발사 · R 초기화',
  goal: '초승달을 향해 구슬을 날려요. 예상 궤적과 실제 궤적을 겹쳐 중력과 반발을 확인해요.',
  reuse: '기본기 4부의 이동에 방향, 가속도와 시간 분할을 더해요.',
  play: [
    '오른쪽 위를 가리켜 점선 궤적을 과녁과 맞추세요.',
    '클릭해 발사하고 바닥에서 튕길 때 높이와 속도도 살펴보세요. R로 다시 준비해요.',
  ],
  challenge: '중력을 두 배로 바꾸세요. 같은 과녁을 맞히려면 속도와 각도 중 무엇을 얼마나 바꿔야 할까요?',
  engines: [
    'Vector2.normalized로 방향을 구하고 FixedUpdate에서 물리를 갱신해요.',
    'Vector2.normalized()와 _physics_process(delta)를 사용해요.',
    'FVector::GetSafeNormal()로 방향을 구해요. 물리 하위 단계와 Tick의 간격은 다를 수 있어요.',
  ],
  lessons: [
    step(
      'unit(x,y)',
      '방향만 남겨요',
      '정규화는 길이를 1로 바꾸면서 방향은 유지하는 계산이에요.',
      [
        '조준을 멀리 하면 더 빨라질까요?',
        '(3,4)의 길이는 √(9+16)=5예요. 두 성분을 5로 나누면 (0.6,0.8)이 돼요.',
        '길이 0은 나눌 수 없어요. 원점은 정지로 다뤄요.',
      ],
      '방향 x,y를 길이로 나누어 두 수로 반환하세요. 길이가 0이면 0,0이에요.',
      'math.sqrt로 제곱근을 구해요.',
      '포인터를 같은 방향으로 옮겨도 조준선 길이가 일정해요.',
      'return x/400,y/400',
      `local n=math.sqrt(x*x+y*y)
if n==0 then return 0,0 end
return x/n,y/n`,
      `local x,y=unit(-3,4) expect("왼쪽",x,-0.6) expect("아래",y,0.8)
x,y=unit(0,0) expect("정지 x",x,0) expect("정지 y",y,0)`,
    ),
    step(
      'launch(angle,speed)',
      '각도를 속도로 바꿔요',
      '화면에서 오른쪽을 0라디안으로 두고 위로 향할수록 음수로 재요.',
      [
        '45도는 몇 라디안일까요?',
        '한 바퀴 360도는 2π예요. 45도는 π/4예요.',
        '가로는 코사인, 세로는 사인에 속력을 곱해요.',
      ],
      'angle은 라디안이에요. 속력 speed의 가로, 세로 성분을 순서대로 돌려주세요.',
      'math.cos와 math.sin을 사용해요.',
      '조준선의 기울기에 맞춰 구슬이 출발해요.',
      'return speed,0',
      'return math.cos(angle)*speed,math.sin(angle)*speed',
      `local x,y=launch(-math.pi/2,300) expect("수직",x,0) expect("위로",y,-300)
x,y=launch(math.pi,12) expect("왼쪽",x,-12)`,
    ),
    step(
      'fall(body,dt)',
      '중력으로 속도를 누적해요',
      '가속도는 1초 동안 속도가 얼마나 바뀌는지 나타내요.',
      [
        '꼭대기에서 움직임이 멈추나요?',
        '세로 속도가 -150이고 아래로 초당 300씩 빨라지면 반 초 뒤 vy는 0이에요.',
        '그때도 가로 속도는 유지돼요. 속도를 먼저 바꾸는 적분 방식을 써요.',
      ],
      'body.vy에 300*dt를 더한 뒤 갱신한 속도로 x와 y를 이동하세요. 가로 속도는 vx예요.',
      '먼저 vy, 다음은 x와 y를 바꿔요.',
      '점선이 곡선으로 휘어요.',
      'body.x=body.x+body.vx*dt\nbody.y=body.y+body.vy*dt',
      `body.vy=body.vy+300*dt
body.x=body.x+body.vx*dt
body.y=body.y+body.vy*dt`,
      `local b={x=2,y=4,vx=10,vy=-150} fall(b,0.5) expect("꼭대기",b.vy,0) expect("가로",b.x,7) expect("갱신 순서",b.y,4)
fall(b,0.1) expect("낙하",b.y,7)`,
    ),
    step(
      'dot(ax,ay,bx,by)',
      '내적으로 접근을 구별해요',
      '두 벡터의 같은 축 성분끼리 곱해서 합하면 내적이에요.',
      [
        '구슬이 바닥에서 멀어지는 중인가요?',
        '바닥에서 위로 향한 단위 법선은 (0,-1)이에요. 낙하 속도 (30,50)과의 내적은 -50이에요.',
        '음수면 접근, 0이면 평행, 양수면 분리 중이에요.',
      ],
      '두 벡터 a와 b의 내적을 돌려주세요.',
      '가로 곱과 세로 곱을 더하세요.',
      '낙하할 때 계기판의 법선 속도가 음수예요.',
      'return 0',
      'return ax*bx+ay*by',
      `expect("두 축",dot(2,3,-4,5),7) expect("수직",dot(2,3,3,-2),0) expect("접근",dot(5,12,0,-1),-12)`,
    ),
    step(
      'bounce(vx,vy,nx,ny,e)',
      '표면에 닿은 속도를 반사해요',
      '반발계수 e는 표면에 수직인 속도를 얼마나 되돌릴지 정해요.',
      [
        '비탈에서도 세로 속도만 뒤집을까요?',
        '단위 법선 n으로 향한 속도 d를 내적으로 구해요. 원래 속도에서 d×n을 빼면 접선만 남아요.',
        '한 번 더 e×d×n을 빼면 수직 성분이 반대로 살아나요.',
      ],
      'd=dot(vx,vy,nx,ny)가 음수면 속도에서 (1+e)×d×법선을 빼세요. 멀어지면 그대로 두세요. 두 성분을 반환하세요.',
      '두 축에 같은 배율을 사용해요.',
      '바닥에 닿으면 높이를 줄여 다시 튀어요.',
      'return vx,0',
      `local d=dot(vx,vy,nx,ny)
if d>=0 then return vx,vy end
local k=(1+e)*d
return vx-k*nx,vy-k*ny`,
      `local x,y=bounce(20,40,0,-1,0.5) expect("미끄러짐",x,20) expect("반발",y,-20)
x,y=bounce(8,-4,0,-1,1) expect("분리",y,-4)
x,y=bounce(-10,0,0.6,0.8,1) expect("경사 x",x,-2.8) expect("경사 y",y,9.6)`,
    ),
    step(
      'drag(v,amount)',
      '마찰로 서서히 멈춰요',
      '마찰은 운동 반대쪽으로 작용해요. 정지 직전에 방향이 바뀌면 떨림이 생겨요.',
      [
        '왼쪽으로 구르던 공은 어떻게 멈출까요?',
        '속도 -3을 5만큼 줄일 때 2까지 넘어가면 반대쪽으로 굴러가요.',
        '0에서 멈추도록 양수와 음수의 계산을 나눠요.',
      ],
      'v의 크기를 amount만큼 줄이고 0에서 멈추세요. 부호는 보존하세요.',
      '양수일 때는 math.max로 하한을 둬요.',
      '매번 튀어 오를 때 가로 속력이 25씩 줄어요.',
      'return v',
      `if v<0 then return math.min(0,v+amount) end
return math.max(0,v-amount)`,
      `expect("정지",drag(-3,5),0) expect("왼쪽",drag(-9,3),-6) expect("오른쪽",drag(8,5),3) expect("감속",drag(2,3),0)`,
    ),
    step(
      'clock(rest,dt)',
      '같은 크기의 물리 단계로 나눠요',
      '렌더링 주기와 무관하게 1/120초씩 시뮬레이션하고 남은 시간은 다음 프레임으로 넘겨요.',
      [
        '프레임이 느려지면 궤적도 바뀔까요?',
        '0.02초에 1/120초가 두 번 들어가고 약 0.00333초가 남아요.',
        '남은 시간을 버리면 느린 컴퓨터에서 게임 시간도 달라져요.',
      ],
      'rest와 dt를 합쳐 1/120초가 들어가는 횟수와 남은 초를 반환하세요.',
      '횟수는 math.floor(총 시간 * 120)으로 구해요.',
      '같은 조준에서 실제 궤적과 점선이 겹쳐요.',
      'return 1,0',
      `local t=rest+dt
local n=math.floor(t*120)
return n,t-n/120`,
      `local n,t=clock(0,0.02) expect("횟수",n,2) expect("잔여",t,0.02-2/120)
n,t=clock(0.003,0.002) expect("대기",n,0) expect("축적",t,0.005)
expect("느린 프레임",clock(0,0.05),6)`,
    ),
    step(
      'lerp(a,b,t)',
      '프레임 사이의 위치를 그려요',
      '물리 결과는 고정하고 표시할 위치만 두 값 사이에서 보간해요.',
      [
        '두 위치의 중간은 어디일까요?',
        '10에서 30까지 이동했을 때 1/4 지점은 10+20×0.25=15예요.',
        '화면에 그린 값을 다시 물리 위치에 쓰면 오차가 쌓여요.',
      ],
      '이전 값 a에서 새 값 b까지 t 비율만큼 간 값을 돌려주세요. t는 0~1이에요.',
      '출발점에 차이의 일부를 더하세요.',
      '점선으로 각도를 고르고 달을 맞히세요. R로 초기화하세요.',
      'return b',
      'return a+(b-a)*t',
      `expect("시작",lerp(2,8,0),2) expect("역방향",lerp(10,-10,0.75),-5)
expect("끝",lerp(-3,6,1),6)
love.mousepressed(460,85,1) love.update(0.05) expect("발사",ball.x>60,true) love.keypressed("r") expect("초기화",ball.x,60)`,
    ),
  ],
}
