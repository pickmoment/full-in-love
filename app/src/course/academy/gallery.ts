import { step, type Lab } from './lesson.ts'
export const gallery: Lab = {
  title: '빛의 광물관',
  topic: '3D 기본기 2부 · 렌더링',
  controls: '← → 회전 · ↑ ↓ 거리 · Space 전시물 교체 · R 초기화',
  goal: '삼각형으로 큐브를 만들고 GPU에서 깊이와 무늬를 처리해요. 마지막에는 텍스트로 만든 광물 모델을 전시해요.',
  reuse:
    '앞에서 배운 투영을 정점 셰이더로 옮겨요. 파일에서 scene.lua를 열면 행렬, 정점 형식과 깊이 버퍼를 볼 수 있어요.',
  play: [
    '방향키로 전시물의 모양과 빛을 관찰하세요.',
    'Space로 큐브와 광물을 바꾸고 같은 조명에서 면의 밝기를 비교하세요.',
  ],
  challenge: '광물 꼭짓점 하나를 옮겨 보세요. 같은 좌표를 참조하는 면의 모양과 밝기가 어떻게 달라질까요?',
  engines: [
    'Mesh의 vertices, triangles, uv와 normals가 같은 역할을 해요. Unity의 앞면은 시계 방향 기준이에요.',
    'ArrayMesh로 삼각형 데이터를 올리고 ShaderMaterial로 빛을 계산해요.',
    'ProceduralMeshComponent에 정점과 인덱스를 넘겨요. 좌표축, 감기는 방향과 단위를 먼저 맞추세요.',
  ],
  lessons: [
    step(
      'split(a,b,c,d)',
      '사각형을 두 삼각형으로 나눠요',
      'GPU는 세 정점을 한 면으로 연결해요.',
      [
        '왜 꼭짓점 네 개에 번호 여섯 개가 필요할까요?',
        '대각선의 두 점을 두 삼각형이 공유해요.',
        '순서를 뒤집으면 면의 앞뒤도 바뀌므로 두 삼각형의 진행 방향을 맞춰요.',
      ],
      '순서대로 놓인 네 번호에서 a와 c를 잇는 대각선을 기준으로 {a,b,c,a,c,d}를 반환하세요.',
      '번호 자체를 보존하세요.',
      '반쪽 면이 사각형으로 채워져요.',
      'return {a,b,c}',
      'return {a,b,c,a,c,d}',
      `expect("두 면",table.concat(split(4,5,8,1),","),"4,5,8,4,8,1")`,
    ),
    step(
      'indices(faces)',
      '여섯 면을 하나의 메시로 묶어요',
      '면마다 다른 네 번호를 정점 순서로 펼쳐 긴 목록을 만들어요.',
      [
        '상자 하나에 정점이 몇 번 쓰일까요?',
        '한 면에 삼각형 2개, 한 삼각형에 3개로 총 36번 사용해요.',
        '이 예제는 면별 색과 UV를 달리하기 위해 꼭짓점을 복제해요.',
      ],
      'faces의 각 사각형을 split으로 나눠 번호를 한 배열에 순서대로 이어 반환하세요.',
      '두 겹의 ipairs를 쓰세요.',
      '옆면이 생겨요. 뒤쪽 면이 비치는 문제는 깊이 검사에서 고쳐요.',
      'return split(unpack(faces[1]))',
      `local out={}
for _,f in ipairs(faces) do
  for _,i in ipairs(split(f[1],f[2],f[3],f[4])) do out[#out+1]=i end
end
return out`,
      `expect("면 6개",#indices(scene.faces),36) expect("빈 목록",#indices({}),0) expect("이어 붙이기",indices({{4,2,1,3},{8,7,5,6}})[10],8)`,
    ),
    step(
      'transform(p,a,s,tx)',
      '모델 행렬의 순서를 확인해요',
      '로컬 좌표를 크기 조절, Y축 회전, 평행 이동 순으로 계산해요.',
      [
        '먼저 이동하면 어떤 차이가 생기나요?',
        '먼저 옮긴 위치까지 회전하면 물체가 중심 주위를 공전해요.',
        '회전 행렬의 첫 행은 (cos,0,sin), 셋째 행은 (-sin,0,cos)예요.',
      ],
      'p의 모든 축에 s를 곱하고 a만큼 회전한 뒤 가로로 tx만큼 옮긴 새 {x,y,z}를 반환하세요.',
      'x와 z로 새 좌표를 계산할 때 원본을 유지하세요.',
      '방향키로 중심을 유지한 채 회전해요.',
      'return p',
      `local c,t=math.cos(a),math.sin(a)
return {x=s*(c*p.x+t*p.z)+tx,y=s*p.y,z=s*(-t*p.x+c*p.z)}`,
      `local p=transform({x=1,y=2,z=3},math.pi/2,2,5) expect("이동 순서",p.x,11) expect("높이",p.y,4) expect("회전",p.z,-2)`,
    ),
    step(
      'projectX()',
      '정점 셰이더에 초점 거리를 넣어요',
      'Lua가 GLSL 식을 문자열로 전달해요. GPU가 각 정점을 계산하고 마지막에 w로 나눠요.',
      [
        '여기에서는 왜 깊이로 나누지 않을까요?',
        'scene.lua가 w에 p.z를 넣어요. GPU가 나중에 x와 y를 같은 w로 나눠요.',
        '가로와 세로 모두 260픽셀 초점 거리를 써야 같은 비율로 보여요.',
      ],
      '가로 오프셋을 구하는 GLSL 식을 문자열로 반환하세요. 실수 260.0과 p.x를 곱하세요.',
      '따옴표 안에 수식을 쓰세요. scene.lua의 scene.source가 셰이더에 넣어요.',
      '가로로 눌렸던 상자의 비율이 돌아와요.',
      'return "100.0*p.x"',
      'return "260.0*p.x"',
      `local function verifyProjection()
  local vertices={}
  for _,p in ipairs({{-1,-1},{1,-1},{0,1}}) do
    vertices[#vertices+1]=scene.vertex({x=p[1],y=p[2],z=2},0,0,{0,255,0})
  end
  view.upload(vertices)
  view.draw(0,0,0,0,"always")
  local data=view.canvas:newImageData()
  local width=0
  for i=0,639 do
    local _,green=data:getPixel(i,180)
    if green>0.9 then width=width+1 end
  end
  return math.abs(width-130)<=2
end
expect("중앙 단면의 너비가 약 130픽셀",verifyProjection(),true)`,
    ),
    step(
      'depthMode()',
      '가까운 면만 남겨요',
      '깊이 버퍼는 픽셀별로 현재까지 가장 가까운 깊이를 기록해요.',
      [
        '그리는 순서만 바꾸면 될까요?',
        '물체가 돌아가면 가까운 면이 계속 달라져요.',
        '장면은 깊이를 1로 지우고 통과한 픽셀만 다시 기록해요. 작은 깊이가 더 가까워요.',
      ],
      'love.graphics.setDepthMode에 전달할 비교 방식 중 더 작을 때만 통과하는 이름을 반환하세요.',
      '영어로 작다는 뜻의 less를 문자열로 반환하세요.',
      '앞에 그린 가까운 면이 나중에 그린 먼 면에 가려지지 않아요.',
      'return "always"',
      'return "less"',
      `local function verifyDepth()
  local points={}
  for z=2,4,2 do
    local c=z==2 and {0,255,0} or {255,0,0}
    for _,p in ipairs({{-1,-1},{1,-1},{0,1}}) do
      points[#points+1]=scene.vertex({x=p[1],y=p[2],z=z},0,0,c)
    end
  end
  view.upload(points)
  view.draw(0,0,0,0,depthMode())
  local data=view.canvas:newImageData()
  local red,green=data:getPixel(320,180)
  return green>0.9 and red<0.1
end
expect("깊이 비교",depthMode(),"less") expect("앞 삼각형 유지",verifyDepth(),true)`,
    ),
    step(
      'uv(i)',
      '이미지를 면 위에 펼쳐요',
      'UV는 이미지의 왼쪽 위 (0,0)부터 오른쪽 아래 (1,1)까지의 좌표예요.',
      [
        '같은 점이 두 번 나오면?',
        '첫째와 넷째, 셋째와 다섯째는 각각 같은 위치를 가리켜요.',
        '여기서는 왼쪽 아래, 왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 위, 오른쪽 아래 순이에요.',
      ],
      '한 면의 순번 i=1~6에 대응하는 u,v를 두 숫자로 반환하세요.',
      '좌표 쌍 여섯 개를 표에 저장하고 i로 읽어 보세요.',
      '각 면에 바둑판 무늬가 고르게 보여요.',
      'return 0,0',
      `local t={{0,1},{0,0},{1,0},{0,1},{1,0},{1,1}}
return t[i][1],t[i][2]`,
      `for i,p in ipairs({{0,1},{0,0},{1,0},{0,1},{1,0},{1,1}}) do local u,v=uv(i) expect("U "..i,u,p[1]) expect("V "..i,v,p[2]) end`,
    ),
    step(
      'normal(a,b,c)',
      '외적으로 면의 법선을 구해요',
      '두 변의 외적은 면에 수직인 방향을 가리켜요. 길이를 1로 만들어 조명에 사용해요.',
      [
        '찌그러진 삼각형은 어떻게 처리할까요?',
        '변 u=b-a와 v=c-a의 외적 첫 성분은 uy×vz−uz×vy예요. 나머지는 x,y,z 순서를 한 칸씩 바꿔요.',
        '일직선인 세 점의 외적은 0이라 나누지 않아요.',
      ],
      '두 변의 외적을 정규화한 x,y,z를 반환하세요. 길이 0이면 세 값 모두 0이에요.',
      '순서를 반대로 하면 빛이 반대쪽에 비쳐요.',
      '꼭짓점의 순서에 따라 앞면과 뒷면의 법선이 반대예요.',
      'return 0,0,-1',
      `local i,j,k=b.x-a.x,b.y-a.y,b.z-a.z
local u,v,w=c.x-a.x,c.y-a.y,c.z-a.z
local x,y,z=j*w-k*v,k*u-i*w,i*v-j*u
local n=math.sqrt(x*x+y*y+z*z)
if n==0 then return 0,0,0 end
return x/n,y/n,z/n`,
      `local a,b,c={x=2,y=1,z=0},{x=2,y=4,z=0},{x=2,y=1,z=2}
local x,y,z=normal(a,b,c) expect("수직",x,1) expect("나머지",y*y+z*z,0) expect("뒤집기",normal(a,c,b),-1) x,y,z=normal(a,b,b) expect("퇴화",x+y+z,0)`,
    ),
    step(
      'shade(x,y,z)',
      '법선과 빛의 내적을 밝기로 바꿔요',
      '방향광을 정면으로 받는 면이 가장 밝아요.',
      [
        '등진 면도 보이게 하려면?',
        '단위 광원 방향 (0,0.6,-0.8)과 내적이 음수면 직접광은 0이에요.',
        '간접광을 흉내 낸 기본 밝기 0.25를 남겨요.',
      ],
      '밝기 0.25에 음수를 제거한 내적의 0.75배를 더해 반환하세요.',
      'math.max로 직접광의 최솟값을 정해요.',
      '상자를 돌릴 때 면별 명암이 달라져요.',
      'return 1',
      'return 0.25+0.75*math.max(0,0.6*y-0.8*z)',
      `expect("정면",shade(0,0.6,-0.8),1) expect("후면",shade(0,-1,0),0.25) expect("위",shade(0,1,0),0.7)`,
    ),
    step(
      'readModel(text)',
      'OBJ의 정점과 면을 읽어요',
      'OBJ는 v 행에 위치, f 행에 정점 번호를 기록하는 텍스트 형식이에요.',
      [
        '모든 OBJ 파일을 읽을 수 있을까요?',
        '여기서는 양수 번호 세 개로 된 삼각형 면과 위치 세 값만 읽어요.',
        '슬래시로 구분한 UV, 음수 번호, 사각형 면은 이 실습의 범위 밖이에요.',
      ],
      '각 행을 공백으로 나누세요. v는 숫자 x,y,z 필드가 있는 점 배열에, f는 번호 세 개를 순서대로 한 배열에 넣어 두 배열을 반환하세요. 빈 행과 주석은 무시해요.',
      'text:gmatch("[^%c]+")로 줄을 읽고 line:match로 네 항목을 구분해요.',
      '전시할 광물의 정점 여섯 개와 삼각형 여덟 개를 읽어요.',
      'return {},{}',
      `local v,f={},{}
for line in text:gmatch("[^%c]+") do
  local tag,x,y,z=line:match("^%s*(%S+)%s+(%S+)%s+(%S+)%s+(%S+)")
  if tag=="v" then
    v[#v+1]={x=tonumber(x),y=tonumber(y),z=tonumber(z)}
  elseif tag=="f" then
    for _,i in ipairs({x,y,z}) do f[#f+1]=tonumber(i) end
  end
end
return v,f`,
      `local v,f=readModel("# demo\\nv -1.5 0 2\\nv 0 1 2\\nv 1 2 3\\nf 2 1 3") expect("위치 수",#v,3) expect("음수",v[1].x,-1.5) expect("면 순서",table.concat(f,","),"2,1,3") local a,b=readModel(model) expect("광물",#a,6) expect("면",#b,24)`,
    ),
    step(
      'exhibit(choice,box,gem)',
      '전시물을 교체해요',
      '입력과 그리기를 분리하면 같은 카메라로 여러 모델을 비교할 수 있어요.',
      [
        '빈 모델을 선택하면?',
        '광물의 정점이나 면이 없으면 상자로 돌아가요.',
        '정점과 면 번호 목록은 함께 교체해야 해요.',
      ],
      'choice가 2이고 gem.points와 gem.order가 모두 비어 있지 않으면 gem을, 아니라면 box를 돌려주세요.',
      '두 목록 길이와 전시 번호를 함께 확인하세요.',
      'Space를 누르면 큐브와 광물이 번갈아 나타나요.',
      'return box',
      `if choice==2 and #gem.points>0 and #gem.order>0 then return gem end
return box`,
      `local a,b={},{points={},order={1}} expect("빈 파일",exhibit(2,a,b),a) b.points={1} expect("선택",exhibit(2,a,b),b) expect("원래",exhibit(1,a,b),a)
love.keypressed("r") love.keypressed("space") expect("광물 정점",render(),24) love.keypressed("space") expect("큐브 정점",render(),36)`,
    ),
  ],
}
