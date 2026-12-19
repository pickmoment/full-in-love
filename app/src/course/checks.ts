import type { Step } from './foundation.ts'

// These probes run only in a disposable copy. Do not alter the preview's state,
// RNG, save files, or the Lua the learner downloads.
const flightChecks = [
  'expect("첫 위치",x,80)',
  'expect("배 이름",type(name),"string") expect("새 이름",name ~= "별호",true)',
  'expect("80에서 40만큼 이동",x,120)',
  'expect("boost(0)",boost(0),60) expect("boost(12)",boost(12),72) expect("설정 속도",speed,60)',
  'expect("두 번 가속",speed,120)',
  'expect("속도 120",flying,true)',
  `x=120 flying=false love.update(0.5) expect("엔진 정지",x,120)
   flying=true love.update(0.1) expect("0.1초 뒤",x,132)
   love.update(0.5) expect("0.5초 더 이동",x,192)`,
  `x=519 flying=true love.update(0.1) expect("달을 지나칠 때",x,520) expect("도착 후 엔진",flying,false)
   x=508 flying=true love.update(0.1) expect("정확히 520일 때",flying,false)`,
  `expect("입력 전",flying,false)
   for _,v in ipairs({119,120,150}) do speed=v flying=false love.mousepressed(42,33,1,false,1) expect("속도 "..v,flying,v>=120) end`,
  `local r,g,b=love.graphics.getBackgroundColor()
   expect("배경색 범위",r>=0 and r<=1 and g>=0 and g<=1 and b>=0 and b<=1,true)`,
  `local original=love.graphics.print
   for _,v in ipairs({120,519.5,520}) do
     x=v local shown
     love.graphics.print=function(text,px,py) if px==24 and py==312 then shown=text end end
     love.draw()
     expect("위치 "..v.."의 표시",shown,"달까지 "..math.ceil(520-v))
   end love.graphics.print=original`,
  `x=300 flying=true love.mousepressed(22,60,1,false,1) expect("비행 중 클릭",x,300)
   x=520 flying=false love.mousepressed(40,60,1,false,1)
   expect("도착 후 클릭",x,120) expect("재출발",flying,true)`,
]
const labChecks: Record<string, string> = {
  newRover: 'local car=newRover() expect("시작 위치",car.x,100) expect("속도",car.speed,120)',
  choose: 'for _,v in ipairs({10,313,620}) do expect("클릭 "..v,choose(v),v) end',
  limit:
    'for _,v in ipairs({10,40,325,600,620}) do expect("목표 "..v,limit(v),math.max(40,math.min(600,v))) end',
  direction:
    'rover.x=100 for _,v in ipairs({40,100,300}) do target=v expect("위치 100, 목표 "..v,direction(),v<100 and -1 or v==100 and 0 or 1) end',
  move: `for _,p in ipairs({{103,100,100},{100,300,112},{300,100,288},{100,100,100},{100,103,103}}) do
    rover.x=p[1] target=p[2] move(0.1) expect(p[1].."에서 "..p[2].." 방향으로 0.1초",rover.x,p[3]) end`,
  'love.keypressed': `for _,k in ipairs({"left","a","right","d","space"}) do target=300 love.keypressed(k)
    expect("누른 키 "..k,target,(k=="left" or k=="a") and 40 or (k=="right" or k=="d") and 600 or 300) end`,
  sector:
    'for _,v in ipairs({219,220,419,420,600}) do rover.x=v expect("위치 "..v,sector(),v<220 and "서쪽" or v<420 and "중앙" or "동쪽") end',
  inBase:
    'for _,v in ipairs({39,40,140,141,300}) do rover.x=v expect("위치 "..v,inBase(),v>=40 and v<=140) end',
  signal:
    'rover.x=100 target=100 expect("기지에서 정지",signal(),"충전 중") target=40 expect("기지 안에서 이동",signal(),"진입 중") rover.x=300 expect("기지 밖",signal(),"탐사 중")',
  posts: `local seen={} station.post=function(px) seen[#seen+1]=px end posts()
    expect("표지 수",#seen,6) for i=1,6 do expect(i.."번 표지",seen[i],100*i) end`,
  blocks: distance(false),
  pings: distance(true),
  newSamples:
    'local list=newSamples() expect("광석 수",#list,3) for i,v in ipairs({200,320,480}) do expect(i.."번 위치",list[i],v) end',
  drawSamples: `local seen={} station.crystal=function(px,i) seen[i]=px end
    samples={170,285,458,512} drawSamples() for i,v in ipairs(samples) do expect(i.."번 위치",seen[i],v) end`,
  findSample: `samples={200,320,480} for _,v in ipairs({100,180,220,221,299,300,340,480,510}) do
    rover.x=v local expected for i,s in ipairs(samples) do if math.abs(s-v)<=20 then expected=i break end end
    expect("위치 "..v.." 감지",findSample(),expected) end`,
  collect: `samples={200,320,480} score=5 collect(nil,10) expect("감지 없음",score,5) expect("남은 광석",#samples,3)
    collect(2,10) expect("2번 수집",score,15) expect("수집 뒤 개수",#samples,2) expect("새 2번",samples[2],480)`,
  cleared:
    'samples={} score=0 expect("시작 전",cleared(),false) score=3 expect("모두 수집",cleared(),true) samples={200} expect("광석이 남음",cleared(),false)',
  layout: `local random=math.random
    for _,n in ipairs({280,380}) do math.random=function(a,b) if a==280 and b==380 then return n end return random(a,b) end
      local list=layout() expect("첫 번째",list[1],200) expect("난수 "..n.."일 때 두 번째",list[2],n) expect("세 번째",list[3],480) end`,
  mark: `local g=love.graphics local x,y,r
    g.circle=function(mode,cx,cy,radius) x,y,r=cx,cy,radius end
    target=413 mark() expect("원 중심 x",x,413) expect("원 중심 y",y,222) expect("반지름",r,24)
    local a,b,c=g.getColor() expect("그린 뒤 흰색",a+b+c,3)`,
  caption: `local g=love.graphics local text,x,y
    g.print=function(t,px,py) text,x,y=t,px,py end caption()
    expect("제목",type(text),"string") expect("제목의 중심",x+g.getFont():getWidth(text)/2,320) expect("제목 높이",y,60)`,
  reward: 'expect("rules.lua의 보상",reward(),require("rules").value)',
  report: `local line="" print=function(...) for i=1,select("#",...) do line=line.." "..tostring((select(i,...))) end end
    score=20 samples={100} report() expect("콘솔에 점수 20과 남은 수 1",line:find("20")~=nil and line:find("1")~=nil,true)`,
  record: `best=10 score=20 record() expect("최고점 갱신",best,20)
    expect("moon.txt에 쓴 값",love.filesystem.read("moon.txt"),"20")
    score=5 record() expect("더 낮은 점수 뒤",best,20) expect("이전 기록 보존",love.filesystem.read("moon.txt"),"20")`,
  loadBest: `expect("파일 없음",loadBest(),0)
    for _,text in ipairs({"17","30","?"}) do love.filesystem.write("moon.txt",text)
      expect("moon.txt 내용 "..text,loadBest(),tonumber(text) or 0) end`,
}
function distance(pings: boolean) {
  return `rover.x=100 for _,v in ipairs({0,1,100,101,250,500}) do target=100+v
    expect("남은 거리 "..v,${pings ? 'pings' : 'blocks'}(),math.max(${pings ? 1 : 0}, math.ceil(v/100))) end`
}

export function probe(step: Step) {
  return step.drill?.test ?? (step.fn ? labChecks[step.fn] : flightChecks[step.original!])
}

export const recordReview = `best=10 score=21 record() expect("새 최고점",best,21)
  expect("best.txt 내용",love.filesystem.read("best.txt"),"21")
  score=5 record() expect("낮은 점수 뒤",love.filesystem.read("best.txt"),"21")`
