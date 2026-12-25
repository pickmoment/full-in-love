import { encode, file, template } from '../project/model.ts'
import { gameSettings, normalized, type Design } from './settings.ts'

const rules = {
  jump: `
-- u는 점프를 시작하면 0, 땅에 닿으면 1이 됩니다.
local target, height, distance = 350, first, second
local function launch()
  if active then return end
  active,done,t = true,false,0
end
local function change(n)
  if not active then distance=math.max(120,math.min(500,distance+n*10)) end
end
function love.update(dt)
  if not active then return end
  t=math.min(1,t+dt/1.3)
  if t>=1 then
    active,done=false,true
    if math.abs(distance-target)<=15 then score=score+1; message="착지 성공!" else message="골대와 "..math.abs(target-distance).."px 차이" end
  end
end
local function scene()
  g.printf("점프 거리 "..distance.."px    목표 "..target.."px",0,63,617,"right")
  g.printf("높이 "..height.."px",0,86,617,"right")
  local function point(u) return 65+distance*u,271-4*height*u*(1-u) end
  g.setColor(.27,.39,.54)
  g.rectangle("fill",24,283,592,4)
  g.setColor(1,.82,.35)
  g.rectangle("fill",50+target,281,30,9)
  for i=0,20 do local x,y=point(i/20); g.circle("fill",x,y,2) end
  local x,y=point(t)
  g.setColor(.46,1,.8)
  g.circle("fill",x,y,12)
end
local function action(side)
  if side==0 then
    if done then done,t,message=false,0,"새 목표에 맞춰 보세요"; target=love.math.random(16,48)*10 else launch() end
  elseif not done then change(side) end
end
local buttons={"−10 px","점프 / 다음 판","+10 px"}
`,
  brake: `
-- 반응 시간 이후에만 감속합니다. 거리는 m, 시간은 초입니다.
local speed, reaction, decel, line, x = first,second,2,15,0
function love.update(dt)
  if not active then return end
  t=t+dt
  local braking=math.min(speed/decel,math.max(0,t-reaction))
  x=speed*math.min(t,reaction)+speed*braking-decel*braking^2/2
  if t>=reaction+speed/decel then
    active,done=false,true
    if x>line then message="정지선 초과"
    elseif x+(reaction+(2*speed+1)/(2*decel))<=line and speed<10 then message="한 단계 더 빠르게 도전!"
    else score=score+1; message="최고 속력으로 성공!" end
  end
end
local function scene()
  text("속력 "..speed.."m/s    반응 "..reaction.."초    정지선 "..line.."m",92)
  local k=550/math.max(22,line,speed*reaction+speed^2/(2*decel))
  local px=45+x*k
  g.setColor(.35,.5,.64); g.rectangle("fill",45,226,550,4)
  g.setColor(1,.76,.38); g.rectangle("fill",45+line*k,145,4,86)
  g.rectangle("fill",45,233,math.min(x,speed*reaction)*k,6)
  g.setColor(.48,.96,.84); g.rectangle("fill",45+speed*reaction*k,233,math.max(0,x-speed*reaction)*k,6)
  g.rectangle("fill",px-23,194,30,19,5)
  g.circle("fill",px,217,8); g.circle("fill",px-19,217,8)
  text(string.format("이동 %.2fm    노랑 · 반응    민트 · 제동",x),255)
end
local function action(side)
  if active then return end
  if done then
    done,t,x,message=false,0,0,"새로운 정지선"
    line=love.math.random(10,26)
  elseif side==0 then active=true else speed=math.max(2,math.min(10,speed+side)) end
end
local buttons={"감속","출발 / 다음 판","가속"}
`,
  cards: `
-- 같은 판에서 안전한 카드와 무작위 카드를 비교합니다.
local count,limit,hits,last=0,10,0,0
local function action(side)
  if done or side==0 then
    score,count,hits,last,done,message=0,0,0,0,false,"두 카드 중 하나를 선택하세요"
    return
  end
  count=count+1
  if side<0 then last=5 else
    last=love.math.random(100)<=first and second or 0
    if last>0 then hits=hits+1 end
  end
  score=score+last
  message="이번 보상 +"..last.."    당첨 "..hits.."회"
  if count==limit then
    done=true
    message=(score>limit*5 and "확정보다 많이 모았어요!" or "확정만 골랐다면 "..(limit*5).."개").."   다시 도전!"
  end
end
function love.update(dt) t=t+dt end
local function scene()
  text("선택 "..count.." / "..limit.."    무작위 카드 기대 보상 "..first*second/100,83)
  for i=1,2 do
    local x=i==1 and 86 or 348
    g.setColor(.18,.24,.37); g.rectangle("fill",x,122,206,145,12)
    g.setColor(1,.84,.46)
    local y=163+4*math.sin(t*3+i)
    g.polygon("fill",x+103,y-19,x+122,y,x+103,y+19,x+84,y)
    g.printf(i==1 and "확정 5개" or first.."%로 "..second.."개",x,210,206,"center")
  end
end
local buttons={"확정 카드","새 게임","무작위 카드"}
`,
}
export function gameSource(design: Design) {
  const { kind, first, second } = normalized(design.kind, design.first, design.second)
  return `-- 두 숫자를 바꿔 같은 규칙으로 다시 실험하세요.
local first, second = ${first}, ${second}
local g=love.graphics
local active,done,t,score,message=false,false,0,0,"←  Space  → 또는 아래 버튼을 누르세요"
local function text(s,y)
  g.setColor(.91,.95,1)
  g.printf(s,0,y,640,"center")
end
function love.load()
  g.setFont(g.newFont("assets/ko.ttf",17))
end
${rules[kind]}
function love.draw()
  g.clear(.055,.08,.15)
  text("${gameSettings[kind].title}    점수 "..score,10)
  text(message,37)
  scene()
  for i,label in ipairs(buttons) do
    local x=(i-1)*200+25
    g.setColor(.23,.38,.48)
    g.rectangle("fill",x,295,190,50,10)
    g.setColor(.93,1,.98)
    g.printf(label,x,307,190,"center")
  end
end
function love.keypressed(k)
  if k=="left" then action(-1) elseif k=="right" then action(1) elseif k=="space" then action(0) end
end
local function press(x,y)
  if y>=295 and y<=345 and x>=25 and x<625 and (x-25)%200<190 then action(math.floor((x-25)/200)-1) end
end
function love.mousepressed(x,y,b,touch) if b==1 and not touch then press(x,y) end end
function love.touchpressed(_,x,y) press(x,y) end
`
}
export async function gameProject(d: Design) {
  const p = await template('blank')
  p.name = gameSettings[d.kind].title
  p.files = p.files.map((f) => (f.path === 'main.lua' ? { ...f, data: encode(gameSource(d)) } : f))
  p.files.push(
    file(
      'conf.lua',
      encode(`function love.conf(t)
  t.window.width, t.window.height = 640, 360
  t.window.title = "${p.name}"
  t.identity = "full-in-love-${p.projectId}"
end
`),
    ),
  )
  return p
}
