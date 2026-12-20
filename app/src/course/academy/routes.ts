import { step, type Lab } from './lesson.ts'
export const routes: Lab = {
  title: '안개섬 우편 항로',
  topic: '자료구조와 알고리즘',
  controls: '칸 클릭으로 암초 전환 · Z 되돌리기 · R 복원',
  goal: '암초를 피해 우편선을 항구까지 안내하고 최단 경로를 표시해요.',
  reuse: '칸 번호를 정점으로, 통과할 수 있는 이웃 관계를 간선으로 보는 그래프를 만들어요.',
  play: [
    '노란 항로 위를 눌러 우회로를 찾아보세요.',
    '출발점 옆을 막아 배를 가둔 뒤 Z로 마지막 암초부터 되돌려요.',
  ],
  challenge: '물살을 거스르면 두 칸의 비용이 들게 바꿔 보세요. 이동 횟수와 이동 비용이 언제 달라질까요?',
  engines: [
    'Queue<int>와 Dictionary<int,int>로 방문 순서와 이전 칸을 보관해요.',
    'TileMapLayer의 셀 좌표를 Vector2i로 다루고 AStarGrid2D 경로와 비교해요.',
    '격자를 TArray로 표현하거나 내비게이션 메시 위에서 경로를 질의해요.',
  ],
  lessons: [
    step(
      'cell(x,y,w)',
      '좌표를 칸 번호로 바꿔요',
      '가로 w칸인 지도를 한 줄 목록에 넣어요. 좌표는 1부터 시작해요.',
      ['다음 행 첫 칸의 번호는?', '앞선 행 수에 너비를 곱해 건너뛰어요.', '너비 8의 (2,3)은 16+2=18이에요.'],
      '열 x와 행 y를 받아 한 줄로 펼친 칸 번호를 반환하세요.',
      '이미 지난 행은 y-1개예요.',
      '클릭한 칸에 암초가 나타나요.',
      'return x',
      'return (y-1)*w+x',
      `expect("시작",cell(1,1,9),1) expect("셋째 행",cell(2,3,8),18) expect("끝",cell(3,4,3),12)`,
    ),
    step(
      'adjacent(i,w,h)',
      '지도 위에서 이웃을 찾아요',
      '칸 번호는 연속이지만 줄 끝과 다음 줄 처음은 이어지지 않아요.',
      [
        '줄 끝은 어떻게 구분할까요?',
        '(i-1)%w가 0이면 첫 열이에요. 마지막 열은 w-1이에요.',
        '위와 아래는 번호 차이가 w예요. 지도 바깥은 제외해요.',
      ],
      '왼쪽, 오른쪽, 위, 아래 순서로 유효한 이웃 번호만 배열에 담아 반환하세요.',
      '가로는 나머지로, 세로는 첫 줄과 마지막 줄 번호로 나눠요.',
      '모서리에 이웃이 두 개만 있어요.',
      'return {}',
      `local a={}
local x=(i-1)%w
if x>0 then a[#a+1]=i-1 end
if x<w-1 then a[#a+1]=i+1 end
if i>w then a[#a+1]=i-w end
if i<=w*(h-1) then a[#a+1]=i+w end
return a`,
      `expect("오른쪽 위",table.concat(adjacent(4,4,3),","),"3,8") expect("중앙",table.concat(adjacent(5,3,3),","),"4,6,2,8") expect("한 칸",#adjacent(1,1,1),0)`,
    ),
    step(
      'undo(history,blocked)',
      '스택으로 편집을 되돌려요',
      '스택은 마지막에 넣은 항목을 먼저 꺼내요.',
      [
        '한 칸을 두 번 고쳤다면?',
        '클릭할 때마다 칸 번호를 끝에 넣어 두었어요.',
        '마지막 번호 하나를 빼고 그 칸의 참과 거짓을 뒤집으면 한 번만 복구돼요.',
      ],
      'history에서 마지막 번호를 제거하고 blocked의 해당 값을 뒤집으세요. 기록이 없으면 그대로 두세요.',
      'table.remove(history)는 마지막 값을 돌려줘요.',
      'Z로 암초가 마지막 변경부터 복구돼요.',
      'return',
      `local i=table.remove(history)
if i then blocked[i]=not blocked[i] end`,
      `local a,b={2,5},{[5]=true} undo(a,b) expect("기록",#a,1) expect("복원",b[5],false) undo(a,b) undo(a,b) expect("먼저 한 편집",b[2],true)`,
    ),
    step(
      'take(q)',
      '큐에서 먼저 온 칸을 꺼내요',
      '큐는 들어온 순서대로 처리해요. 첫 칸을 지우는 대신 읽을 번호 head를 옮겨요.',
      [
        '앞 항목을 매번 삭제하면?',
        '뒤에 남은 값들이 한 칸씩 당겨져요.',
        'head가 2면 두 번째 값을 읽은 뒤 3으로 옮기면 돼요.',
      ],
      'q.head 위치의 값을 반환하고 head를 1 올리세요. 값이 없으면 head를 유지하고 nil을 반환해요.',
      '먼저 값을 지역 변수에 보관하세요.',
      '먼저 발견한 칸이 먼저 탐색돼요.',
      'return nil',
      `local v=q[q.head]
if v then q.head=q.head+1 end
return v`,
      `local q={9,3,head=1} expect("첫 칸",take(q),9) expect("두 번째",take(q),3) expect("빈 큐",take(q),nil) expect("대기",q.head,3)`,
    ),
    step(
      'visit(q,prev,blocked,a,b)',
      '방문과 이전 칸을 함께 기록해요',
      'prev[b]에 b로 오기 직전의 칸을 기록하면 방문 여부도 알 수 있어요.',
      [
        '같은 칸을 두 번 예약해도 될까요?',
        '처음 발견한 경로를 덮어쓰면 되짚는 길에 고리가 생길 수 있어요.',
        '큐에 넣는 순간에 방문을 표시하면 중복 예약을 피할 수 있어요.',
      ],
      'b가 암초도 아니고 prev에 없을 때만 prev[b]에 a를 적고 큐 끝에 b를 추가하세요.',
      '방문하지 않은 칸의 값은 nil이에요.',
      '암초와 이미 본 칸을 건너뛰어요.',
      'return',
      `if not blocked[b] and prev[b]==nil then
  prev[b]=a
  q[#q+1]=b
end`,
      `local q,p,b={},{},{[4]=true} visit(q,p,b,3,4) visit(q,p,b,3,2) visit(q,p,b,1,2) expect("예약 수",#q,1) expect("이전 칸",p[2],3) expect("암초",p[4],nil)`,
    ),
    step(
      'search(first,w,h,blocked)',
      '너비 우선 탐색으로 길을 열어요',
      '이동 비용이 같은 지도에서 너비 우선 탐색은 가까운 칸부터 방문해요.',
      [
        '왜 첫 방문이 최단 거리일까요?',
        '출발점에서 한 칸 떨어진 이웃을 모두 큐에 넣은 뒤 두 칸 거리의 이웃을 추가해요.',
        '큐가 빌 때까지 계속하면 갈 수 있는 모든 칸의 이전 위치가 남아요.',
      ],
      'prev[first]=0, 큐에 first 한 개와 head=1을 준비하세요. take로 꺼낸 칸마다 adjacent의 각 이웃을 visit하고 큐가 비면 prev를 돌려주세요.',
      'while 반복 안에서 꺼낸 값이 nil이면 break로 끝내요.',
      '방문한 칸에 점이 나타나고 막힌 영역은 비어요.',
      'return {}',
      `local prev={[first]=0}
local q={first,head=1}
while true do
  local a=take(q)
  if not a then break end
  for _,b in ipairs(adjacent(a,w,h)) do visit(q,prev,blocked,a,b) end
end
return prev`,
      `local p=search(1,3,2,{[2]=true}) expect("출발",p[1],0) expect("우회",p[3],6) expect("암초",p[2],nil) expect("고립",search(1,3,2,{[2]=true,[4]=true})[6],nil)`,
    ),
    step(
      'route(prev,goal)',
      '항구에서 출발점까지 거슬러 가요',
      '부모 칸을 따라가면 도착부터 출발까지의 역순 경로가 나와요.',
      [
        '도착하지 못한 항구는 어떻게 표시할까요?',
        'prev에 없는 목표는 탐색하지 못한 칸이에요. 빈 배열로 표현해요.',
        '출발점의 이전 번호 0은 Lua에서 참이에요. 반드시 0과 비교해요.',
      ],
      '갈 수 없으면 빈 배열, 가능하면 출발과 도착을 모두 포함한 순방향 배열을 반환하세요.',
      'table.insert(path,1,번호)로 앞에 넣거나 뒤집으세요.',
      '암초를 바꿀 때마다 새 경로와 이동 횟수가 보여요.',
      'return {}',
      `local path={}
if not prev[goal] then return path end
while goal~=0 do
  table.insert(path,1,goal)
  goal=prev[goal]
end
return path`,
      `expect("우회",table.concat(route(search(1,3,2,{[2]=true}),3),","),"1,4,5,6,3")
expect("제자리",#route({[1]=0},1),1) expect("불통",#route({},2),0)
expect("최단 거리",#route(search(1,6,4,{}),24),9)
love.keypressed("r") expect("항로",#path>0,true) love.mousepressed(140,82,1) love.keypressed("z") expect("복구",#history,0)`,
    ),
  ],
}
