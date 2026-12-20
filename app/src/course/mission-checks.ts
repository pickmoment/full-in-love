import { recordReview } from './checks.ts'
import { orbit } from './orbit.ts'
import { academy, cumulative } from './academy/index.ts'
import type { MissionId } from './missions.ts'

const starLocation = `local drawnX,drawnY
  sky.star=function(px,py) drawnX,drawnY=px,py end love.draw()
  expect("별이 그려진 가로 위치",drawnX,x) expect("별이 그려진 세로 위치",drawnY,y)`

const star = [
  starLocation,
  `${starLocation} expect("별이 시작 위치보다 오른쪽에 있음",x>160,true)
    expect("그림 전체가 화면 안에 있음",x>=32 and x<=608 and y>=32 and y<=328,true)`,
  `local shown sky.text=function(value) shown=tostring(value) end
    score=3 love.draw() expect("현재 점수 3이 화면에 표시됨",shown and shown:find("3",1,true)~=nil,true)`,
  `love.mousepressed(x,y,1,true) expect("터치에서 생긴 중복 클릭",score,0)
    love.mousepressed(x,y,1,false) expect("클릭 한 번",score,1)
    love.draw() love.draw() expect("그리기는 점수를 바꾸지 않음",score,1)`,
  `for _,case in ipairs({{32,32,1},{-32,0,1},{33,0,0},{0,-33,0}}) do
    x,y,score=320,180,0 love.mousepressed(x+case[1],y+case[2],1,false)
    expect("별 중심에서 "..case[1]..", "..case[2],score,case[3]) end`,
  `x,y=320,180 math.random=function(low,high) return high end
    love.mousepressed(20,80,1,false) expect("빈 곳을 누른 뒤 별 위치",x,320)
    love.mousepressed(x,y,1,false) expect("별을 누른 뒤 가로",x,600) expect("별을 누른 뒤 세로",y,320)`,
  `local wins=0 sky.win=function() wins=wins+1 end
    score=4 love.draw() expect("4점에서 성공 횟수",wins,0)
    score=5 love.draw() expect("5점에서 성공 횟수",wins,1)
    score=6 love.draw() expect("6점에서 성공 횟수",wins,2)`,
  `for _,kind in ipairs({"클릭","터치"}) do
    score=6
    if kind=="클릭" then love.mousepressed(x,y,1,false) else love.touchpressed(1,x,y) end
    expect(kind.."으로 새 판을 열었을 때 점수",score,0) end`,
  `local startX,startY=x,y
    math.random=function(low,high) return high end
    love.mousepressed(16,16,1,false) expect("빈 곳을 누른 뒤 점수",score,0)
    love.touchpressed(1,x,y) local gain=score
    expect("한 번에 받는 점수는 2 또는 3",gain==2 or gain==3,true)
    for i=2,math.ceil(5/gain) do love.mousepressed(x,y,1,false) end
    local won=false sky.win=function() won=true end love.draw()
    expect("목표를 넘긴 뒤 성공 화면",won,true)
    love.mousepressed(16,16,1,false) expect("새 판 시작 점수",score,0)
    expect("새 판에서 돌아온 가로 위치",x,startX) expect("새 판에서 돌아온 세로 위치",y,startY)
    love.mousepressed(x,y,1,false) expect("두 번째 판에서도 같은 보상",score,gain)`,
]

const rain = [
  undefined,
  'expect("그림이 이미지로 로드됨",gem and gem:typeOf("Image"),true)',
  undefined,
  `local sheet=require("assets.slime_frames")
    expect("그림 프레임 수",hero and #hero.frames,#sheet.frames)
    expect("편집기에서 정한 FPS",hero.fps,sheet.clips.walk.fps)`,
  `local start=y love.update(0.1) expect("0.1초 뒤 높이",y,start+speed*0.1)
    love.update(0.2) expect("0.3초 뒤 높이",y,start+speed*0.3)`,
  `for _,case in ipairs({{-37,0},{-36,1},{36,1},{37,0}}) do
    x,y,player,score=320+case[1],284,320,0 love.update(0)
    expect("중심에서 "..case[1].."픽셀 차이일 때 점수",score,case[2])
    expect("다음 보석의 시작 높이",y,64) end`,
  undefined,
  `local played=0
    expect("효과음 로드",sound and sound:typeOf("Source"),true)
    sound={play=function() played=played+1 end,stop=function() end}
    x,y,player=400,284,320 love.update(0) expect("놓쳤을 때",played,0)
    x,y=player,284 love.update(0) expect("받았을 때",played,1)
    love.update(0) expect("다음 프레임에서 효과음 반복",played,1)`,
  `sound={play=function() end,stop=function() end}
    for i=1,5 do
      math.random=function(low,high) return i%2==0 and low or high end
      local before=speed
      x,y,player=400,284,320 love.update(0) expect("놓친 뒤 속도",speed,before)
      x,y=player,284 love.update(0) expect(i.."번째 보석을 받은 뒤 점수",score,i)
      expect("속도 증가가 5~30 사이",speed-before>=5 and speed-before<=30,true)
    end
    local finishSpeed=speed x,y=player,284 love.update(0)
    expect("종료 뒤 점수",score,5) expect("종료 뒤 속도",speed,finishSpeed)
    love.keypressed("space") expect("새 판 점수",score,0) expect("새 판 속도",speed,105)`,
]

const survival = [
  `reset() combo=2 miss() expect("보석을 놓친 뒤 목숨",lives,2) expect("연속 횟수",combo,0)
   miss() miss() expect("목숨 0일 때 한 판 종료",over(),true)
   press() expect("다음 판 목숨",lives,3)`,
  `reset() kind,x,player,combo="bomb",300,100,2 land()
    expect("폭탄을 피했을 때 목숨",lives,3) expect("폭탄을 피했을 때 연속 횟수",combo,2)
    kind,player="bomb",x land() expect("폭탄에 닿았을 때 목숨",lives,2)
    expect("폭탄에 닿았을 때 점수",score,0) expect("폭탄에 닿았을 때 연속 횟수",combo,0)`,
  `kind="gem" expect("일반 보석",reward(),1) kind="gold" expect("황금 보석",reward(),3)
    expect("보상 함수는 실제 점수를 바꾸지 않음",score,0)`,
  `for i=1,6 do
    local points=i%2+1
    expect(i.."번째 연속 획득 보상",streak(points),points+(i%3==0 and 2 or 0))
    expect("연속 횟수",combo,i) end`,
  `tick(1) local rise=speed-150
    expect("남은 시간",seconds,29) expect("초당 속도 증가폭은 4~12",rise>=4 and rise<=12,true)
    reset() tick(0.25) tick(0.75) expect("프레임을 나눠도 속도 증가폭은 동일",speed,150+rise)
    tick(29) expect("30초가 지나면 한 판 종료",over(),true)
    seconds=100 tick(60) local cap=speed tick(1)
    expect("속도 상한은 240~360",cap>=240 and cap<=360,true) expect("상한 이후 속도 유지",speed,cap)`,
  `${recordReview}
    press() love.load() expect("게임을 다시 켜면 읽은 최고점",best,21) expect("재실행한 판의 점수",score,0)`,
]

const forest = [
  `expect("왼쪽 빈터의 가로 위치",x>=40 and x<=160,true)
    expect("왼쪽 빈터의 세로 위치",y>=100 and y<=300,true)
    local sx,sy=start() expect("실행할 때 사용한 가로 위치",x,sx) expect("실행할 때 사용한 세로 위치",y,sy)`,
  `for _,dir in ipairs({-1,0,1}) do expect("방향 "..dir,move(180,dir,0.125),180+20*dir) end`,
  `for _,c in ipairs({{260,150,true},{330,255,true},{259,200,false},{290,149,false},{331,200,false},{300,256,false}}) do
    expect("벽 경계 "..c[1]..", "..c[2],blocked(c[1],c[2]),c[3]) end`,
  `x,y=150,220 collect() expect("멀리 있을 때",count,0)
    for i,s in ipairs(stars) do x,y=s.x+20,s.y collect() collect()
      expect("같은 별에 두 번 닿은 뒤",count,i) expect("주운 표시",s.taken,true) end`,
  `for _,c in ipairs({{130,0},{500,180},{930,320}}) do x=c[1] expect("숲의 위치 "..x,follow(),c[2]) end
    camera=180 point(250,200) expect("스크롤한 화면을 눌렀을 때 월드의 x",targetX,430)
    expect("세로 위치는 그대로",targetY,200)`,
  `x,y,count=916,198,3 portal() expect("별이 부족한 상태",map,1)
    x,count=891,4 portal() expect("별은 충분하지만 너무 멂",map,1)
    x,y=940,238 portal() expect("포탈에 도착",map,2)
    point() expect("새 판의 별 개수",count,0) expect("새 판의 지도",map,1)`,
]

const post = [
  `for _,name in ipairs({"별이","온새미"}) do
    local greeting=letter.greet(name)
    expect("인사말에 "..name.." 포함",type(greeting)=="string" and greeting:find(name,1,true)~=nil,true) end`,
  `local sample="안녕! 🌙"
    expect("대사 시작 순간",letter.reveal(sample,0),"")
    expect("첫 한글",letter.reveal(sample,1/16),"안")
    expect("마지막 글자까지",letter.reveal(sample,2),sample)`,
  `local yes,no=letter.choose(1),letter.choose(2)
    expect("수락 대사",type(yes)=="string" and #yes>0,true)
    expect("거절 대사",type(no)=="string" and #no>0,true)
    expect("두 선택에 대한 대사가 다름",yes~=no,true)`,
  `local empty={ticket=1} letter.pack(empty) expect("편지가 들어감",empty.mail,true)
    expect("다른 물건은 유지",empty.ticket,1)`,
  `local parcel={mail=true,ticket=1} expect("첫 배달",letter.deliver(parcel),true)
    expect("가방에서 편지가 사라짐",parcel.mail,nil) expect("다른 물건은 유지",parcel.ticket,1)
    expect("이미 배달했을 때",letter.deliver(parcel),false)`,
  `local function choose(i) love.update(10) selectOption(i) end
    local function story(first,second)
      reset() choose(1) choose(first) if first==1 then choose(second) end
      local sent=delivered local kept=bag.mail==true
      choose(1) local result=text choose(1)
      expect("재시작 후 가방",bag.mail,nil)
      return result,sent,kept
    end
    local sent,arrived,consumed=story(1,1) local returned,_,kept=story(1,2) local declined=story(2)
    expect("배달 경로",arrived and not consumed,true) expect("돌아가는 경로는 편지를 보유",kept,true)
    expect("배달 결말의 글자",type(sent)=="string" and #sent>0,true)
    expect("돌아감 결말의 글자",type(returned)=="string" and #returned>0,true)
    expect("거절 결말의 글자",type(declined)=="string" and #declined>0,true)
    expect("세 경로의 결말이 모두 다름",sent~=returned and sent~=declined and returned~=declined,true)`,
]

const magic = [
  `flight(0.01) expect("발사 전 구슬 없음",bolt,nil)
    local first=enemy time=0.35 flight(0.01) expect("적의 위치가 시간에 따라 바뀜",first~=enemy,true)
    cast() local launch=bolt flight(0.03) expect("발사 후 오른쪽으로 진행",bolt>launch,true)
    local after=bolt flight(0.06) expect("시간이 두 배면 이동 거리도 두 배",bolt-after,(after-launch)*2)`,
  `for _,near in ipairs({402,538}) do
    local px,py,count
    spark={setPosition=function(_,a,b) px,py=a,b end,emit=function(_,n) count=n end}
    enemy=near burst() expect("명중 위치 x",px,near) expect("명중 높이",py,200) expect("입자 수",count,cfg.count) end`,
  `impact() expect("흔들림 시간은 0.2초 이하",shake>0 and shake<=0.2,true)
    for i=1,8 do love.update(0.04) end expect("효과가 끝난 뒤 흔들림",shake,0)`,
  `for _,n in ipairs({5,3,1,0}) do
    local width=0 g.rectangle=function(mode,px,py,w,h) if mode=="fill" then width=w end end
    hp=n health() expect(n.."칸일 때 체력 막대 폭",width,40*n) end`,
  `local bg=false local hits=0
    music={play=function() bg=true end,stop=function() bg=false end}
    sound={play=function() hits=hits+1 end,stop=function() end}
    audio("start") expect("시작할 때 음악",bg,true) expect("시작할 때 타격음",hits,0)
    audio("hit") audio("hit") expect("명중 두 번의 타격음",hits,2) expect("명중 후 음악은 계속",bg,true)
    audio("end") expect("종료 시 음악 정지",bg,false) expect("종료 시 별도 타격음 없음",hits,2)`,
  `hp=0 transition(0.25) expect("0.25초 뒤 불투명도",fade,0.425)
    transition(0.25) transition(0.25) expect("최대 불투명도",fade,0.85)
    cast() expect("새 판의 불투명도",fade,0) expect("새 판의 체력",hp,5)`,
]

export const missionChecks: Partial<Record<MissionId, (string | undefined)[]>> = {
  ...Object.fromEntries(Object.entries(academy).map(([id, lab]) => [id, cumulative(lab)])),
  orbit: orbit.lessons.map((_, i) =>
    orbit.lessons
      .slice(0, i + 1)
      .map(({ test }) => 'do\n' + test + '\nend')
      .join('\n'),
  ),
  star,
  rain,
  survival,
  forest,
  post,
  magic,
}
