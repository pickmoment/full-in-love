import { step, type Lab } from './lesson.ts'
export const tunnel: Lab = {
  title: '성운을 지나는 여덟 문',
  topic: '3D 기본기 1부 · 공간과 좌표',
  controls: '방향키 이동 · Space 출발 · R 재시작',
  goal: '입체 공간의 점과 선으로 비행 통로를 그리고 여덟 문을 통과해요.',
  reuse:
    '화면 중앙은 (320,180), 월드의 +Y는 위, 카메라는 +Z를 봐요. 왼쪽 위 작은 지도에서 가로 위치와 깊이를 함께 확인하세요.',
  play: [
    'Space로 출발해 방향키로 화면 중앙의 조준점을 문 중심에 맞추세요.',
    '지도의 청록색 점이 카메라예요. 문을 놓치면 R로 다시 준비해요.',
  ],
  challenge: '초점 거리를 260에서 400으로 바꾸세요. 지도 속 거리와 화면에서 느끼는 속도를 비교하세요.',
  engines: [
    'Camera.WorldToScreenPoint는 화면 원점이 왼쪽 아래예요. Unity의 카메라 앞은 로컬 +Z예요.',
    'Camera3D.unproject_position으로 화면 위치를 구하고 is_position_behind로 뒤쪽을 걸러요. 앞은 로컬 -Z예요.',
    'ProjectWorldLocationToScreen으로 투영해요. 기본 축은 +X 전방, +Y 오른쪽, +Z 위예요.',
  ],
  lessons: [
    step(
      'relative(p,c)',
      '카메라를 기준으로 점을 옮겨요',
      '3D에서는 좌우 x와 높이 y에 깊이 z가 더해져요.',
      [
        '카메라가 앞으로 가면?',
        '카메라 z가 2이고 문이 10이면 남은 거리는 8이에요.',
        '회전하지 않는 카메라의 위치를 각 축에서 빼면 돼요.',
      ],
      'p에서 카메라 c를 뺀 새 {x,y,z} 좌표를 반환하세요. 이름이 있는 필드를 사용해요.',
      '원래 문 좌표를 고치지 마세요.',
      '카메라를 움직이면 문이 반대쪽으로 움직여요.',
      'return p',
      'return {x=p.x-c.x,y=p.y-c.y,z=p.z-c.z}',
      `local p={x=6,y=1,z=9} local b=relative(p,{x=2,y=3,z=4}) expect("가로",b.x,4) expect("높이",b.y,-2) expect("깊이",b.z,5) expect("원본",p.z,9)`,
    ),
    step(
      'project(p,f)',
      '거리에 따라 작아지게 그려요',
      '원근 투영에서 같은 크기의 물체는 깊이가 두 배면 절반 크기로 보여요.',
      [
        '높이의 부호를 왜 바꿀까요?',
        '화면 아래로 갈수록 픽셀 y는 커지고 공간에서는 위로 갈수록 y가 커져요.',
        '(1,1,2)를 초점 거리 100으로 투영하면 중심보다 오른쪽 50, 위 50이에요.',
      ],
      '양의 깊이에서 320+f*x/z, 180-f*y/z를 반환하세요. z가 0 이하면 nil을 반환해요.',
      '먼저 z를 확인해야 0으로 나누지 않아요.',
      '먼 문일수록 작게 보여요.',
      'return 320+p.x*28,180-p.y*28',
      `if p.z<=0 then return nil end
return 320+f*p.x/p.z,180-f*p.y/p.z`,
      `local x,y=project({x=1,y=1,z=2},100) expect("가로",x,370) expect("위",y,130) expect("뒤",project({z=-1},100),nil) expect("렌즈",project({z=0},100),nil)`,
    ),
    step(
      'corners(w,z)',
      '네 모서리로 입구를 만들어요',
      '정점 두 개를 연결하면 모서리가 돼요. 사각형 두 개를 이어 상자의 뼈대를 만들어요.',
      [
        '정점 순서가 다르면?',
        '앞과 뒤에서 같은 번호를 연결하므로 순서가 다르면 통로가 꼬여요.',
        '왼쪽 위에서 오른쪽 위로 진행한 뒤 아래 두 점으로 이어져요.',
      ],
      '중심이 (0,0,z)이고 반폭과 반높이가 w인 네 점을 왼쪽 위부터 시계 방향으로 반환하세요. 각 점은 x,y,z 필드를 가져요.',
      '왼쪽 위는 x=-w, y=w예요.',
      '문 앞뒤가 네 선으로 이어져요.',
      'return {}',
      `return {{x=-w,y=w,z=z},{x=w,y=w,z=z},
  {x=w,y=-w,z=z},{x=-w,y=-w,z=z}}`,
      `local a=corners(2,4) expect("점 수",#a,4) for i,v in ipairs({{-2,2},{2,2},{2,-2},{-2,-2}}) do expect("가로 "..i,a[i].x,v[1]) expect("높이 "..i,a[i].y,v[2]) expect("깊이",a[i].z,4) end`,
    ),
    step(
      'roll(p,a)',
      '회전 행렬로 문을 돌려요',
      'Z축 회전은 XY 평면의 길이를 유지해요. 두 행과 좌표를 각각 내적해요.',
      [
        '90도 돌리면 오른쪽 점은?',
        '첫 행은 cos, -sin이고 둘째 행은 sin, cos예요.',
        'π/2에서 cos는 0, sin은 1이므로 (1,0)은 (0,1)이 돼요.',
      ],
      'p를 각도 a 라디안만큼 Z축 주위로 회전시킨 새 점을 반환하세요. z는 유지해요.',
      '회전 중심을 옮기기 전에 로컬 좌표를 돌려요.',
      '문이 중심을 기준으로 천천히 돌아요.',
      'return p',
      `local c,s=math.cos(a),math.sin(a)
return {x=p.x*c-p.y*s,y=p.x*s+p.y*c,z=p.z}`,
      `local p=roll({x=2,y=3,z=9},math.pi/2) expect("회전 x",p.x,-3) expect("회전 y",p.y,2) expect("회전 z",p.z,9)`,
    ),
    step(
      'velocity(x,y,speed)',
      '대각선 속도를 맞춰요',
      '방향키 두 개를 함께 누르면 입력 벡터 길이가 √2가 돼요.',
      [
        '대각선이 더 빠르면?',
        '초당 3씩 두 축을 움직이면 속력은 약 4.24예요.',
        '입력을 단위 벡터로 바꾼 뒤 원하는 속력을 곱해요.',
      ],
      'x,y 방향으로 speed만큼 이동할 가로, 세로 속도를 돌려주세요. 입력이 없으면 0,0이에요.',
      '길이로 나누기 전에 정지 여부를 보세요.',
      '대각선과 가로 이동 속력이 같아져요.',
      'return x*speed,y*speed',
      `local n=math.sqrt(x*x+y*y)
if n==0 then return 0,0 end
return x*speed/n,y*speed/n`,
      `local x,y=velocity(3,-4,10) expect("가로",x,6) expect("세로",y,-8) x,y=velocity(0,0,10) expect("정지",x+y,0)`,
    ),
    step(
      'fly(c,vx,vy,dt)',
      '카메라를 앞으로 보내요',
      '카메라가 움직이면 정지한 문도 다가오는 것처럼 보여요.',
      [
        '맵과 화면의 속도가 달라 보이는 까닭은?',
        '실제 전진 속도는 일정하지만 화면에 보이는 크기는 깊이에 반비례해요.',
        '1초에 4를 이동하면 8 거리는 2초 뒤 통과해요.',
      ],
      'c의 x,y에 속도 vx,vy와 dt의 곱을 더하고 z는 초당 4씩 늘리세요.',
      '세계 좌표를 유지하고 카메라만 움직여요.',
      'Space를 누르면 지도와 눈앞의 문이 동시에 갱신돼요.',
      'c.x=c.x+vx*dt\nc.y=c.y+vy*dt',
      `c.x,c.y=c.x+vx*dt,c.y+vy*dt
c.z=c.z+4*dt`,
      `local c={x=1,y=5,z=2} fly(c,-2,4,0.5) expect("위치",c.x,0) expect("상승",c.y,7) expect("전진",c.z,4)`,
    ),
    step(
      'clip(a,b,n)',
      '카메라를 가로지르는 선을 잘라요',
      '가까운 평면 z=n 앞에 남은 부분만 투영하면 화면을 가로지르는 긴 선이 줄어요.',
      [
        '한 끝점만 뒤에 있으면?',
        '가려진 끝점에서 보이는 끝점까지 t=(n-a.z)/(b.z-a.z) 비율로 이동해요.',
        '두 끝이 모두 뒤면 그리지 않아요. 이 수업은 선 방향을 바꿔도 돼요.',
      ],
      'z<n인 두 점은 nil, 모두 보이면 두 점을 반환하세요. 하나만 가려지면 교점과 보이는 점을 반환하세요.',
      'b만 가려졌다면 a,b=b,a로 바꾸고 보간하세요.',
      '문을 지날 때 뒤쪽 모서리가 남아 있어요.',
      'if a.z<n or b.z<n then return nil end\nreturn a,b',
      `if a.z<n and b.z<n then return nil end
if a.z>=n and b.z>=n then return a,b end
if b.z<n then a,b=b,a end
local t=(n-a.z)/(b.z-a.z)
return {x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,z=n},b`,
      `local a,b={x=2,y=4,z=0},{x=6,y=0,z=2} local p,q=clip(b,a,0.5) expect("교점",p.x,3) expect("높이",p.y,3) expect("앞쪽",q.z,2) expect("뒤",clip(a,a,1),nil) expect("경계",clip(b,b,2),b)`,
    ),
    step(
      'gate(c,p,a)',
      '회전한 문을 통과해요',
      '월드 좌표에서 문의 중심을 빼고 반대 방향으로 돌리면 회전 전의 작은 사각형으로 판정할 수 있어요.',
      [
        '왜 반대 각도로 돌릴까요?',
        '그릴 때는 회전한 뒤 위치를 더했어요. 되돌릴 때는 위치를 빼고 회전을 풀어요.',
        '로컬 가로와 세로가 모두 ±1.2 안이면 성공이에요.',
      ],
      '카메라 c를 문 p 기준으로 옮기고 -a로 돌려서 두 축의 절댓값이 각각 1.2 이하인지 반환하세요.',
      'relative와 roll을 차례대로 사용해요.',
      '여덟 문을 통과하거나 놓치면 결과가 나타나요.',
      'return true',
      `local q=roll(relative(c,p),-a)
return math.abs(q.x)<=1.2 and math.abs(q.y)<=1.2`,
      `local p={x=2,y=1,z=0} local c={x=3.5,y=1,z=0} expect("너비 밖",gate(c,p,0),false) expect("회전 통과",gate(c,p,math.pi/4),true)
love.keypressed("r") love.keypressed("space") for i=1,8 do local m=doors[i] cam.x,cam.y,cam.z=m.x,m.y,m.z-0.01 love.update(0.02) end expect("완주",state,"win") love.keypressed("r") expect("처음",passed,0)`,
    ),
  ],
}
