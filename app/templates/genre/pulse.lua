local score=require("score")
local stage=require("platform")
local game={levels=#score.stops,keepTime=true,musicBeats=#score.stops*32,
  goal="네 박을 듣고 여섯 역에서 정확도 70%를 넘기세요.",
  controls="D F J K · 긴 음은 누른 채로 · 연결된 두 음은 함께"}
game.cues={tone="assets/hold-tone.wav",clear="assets/hold-clear.wav",damp="assets/hold-damp.wav"}
local keys={d=1,f=2,j=3,k=4,left=2,right=3}
local calibration=0

local function makeNote(mark,lane,at,beat)
  local pair=score.lanes[mark]
  return {lane=lane,at=at,hold=("DFJK"):find(mark,1,true) and beat*1.5 or 0,
          pair=#pair==2 and pair or nil}
end
local function miss(s,message)
  s.misses,s.combo=s.misses+1,0
  s.message,s.lastError,s.feedback=message,nil,0.45
end

function game.chart(level,beat)
  return {}
end

function game.grade(offset)
  return 0
end

function game.cleared(earned,count)
  return false
end

function game.streak(best,combo)
  return 0
end

function game.noteY(at,elapsed)
  return 246-(at-elapsed)*100
end

function game.adjust(delay,direction)
  return delay
end

function game.offset(s,note)
  return s.elapsed-note.at
end

function game.pick(s,lane)
  local n=s.notes[s.index]
  if n and n.lane==lane and math.abs(game.offset(s,n))<=0.16 then return n end
end

function game.expire(s)
  if s.notes[s.index] and game.offset(s,s.notes[s.index])>0.16 then s.index=s.index+1 end
end

function game.sustain(s,note,released)
  return "hit"
end

function game.accent(offset,points,px,ui,held)
  return "좋아요"
end

function game.advice(s)
  return "박자 유지"
end

function game.new(level,beat)
  local notes=game.chart(level,beat)
  local last=notes[#notes]
  local bars=last and math.ceil((last.at+last.hold+0.16)/(4*beat)) or 8
  return {level=level,stop=score.stops[level],beat=beat,musicStart=(level-1)*32*beat,
    notes=notes,bars=bars,elapsed=0,delay=calibration,index=1,points=0,
    hits=0,perfect=0,misses=0,strays=0,combo=0,best=0,errorSum=0,
    message="준비",feedback=0,flash={0,0,0,0},holding={}}
end

local function award(s,note,offset,ui)
  local points=game.grade(offset)
  s.points,s.combo=s.points+points,s.combo+1
  s.best=game.streak(s.best,s.combo)
  s.hits,s.errorSum=s.hits+1,s.errorSum+offset
  if points==2 then s.perfect=s.perfect+1 end
  s.message=game.accent(offset,points,stage.x(note.lane),ui,note.hold>0)
  s.lastError,s.feedback=math.floor(offset*1000+0.5),0.42
  s.flash[note.lane]=0.16
end

local function finishHold(s,key,released,ui)
  local n=s.holding[key]
  if not n then return end
  local result=game.sustain(s,n,released)
  if not result then
    -- 반 박마다 잔향을 살짝 보태요. 느린 프레임에 지난 음을 몰아치지 않아요.
    local pulse=math.floor(game.offset(s,n)*2/s.beat)
    if pulse>n.pulse and pulse<3 then
      n.pulse=pulse
      ui.cue("tone",n.pitch,pulse==1 and 0.11 or 0.14)
    end
    return
  end
  s.holding[key]=nil
  if result=="hit" then
    ui.cue("clear",n.pitch,0.21)
    award(s,n,n.offset,ui)
  else
    ui.cue("damp",1,0.18)
    miss(s,"일찍 놓음")
  end
end

function game.release(s,key,ui)
  finishHold(s,key,true,ui)
end

local function playNote(s,note,key,ui)
  local offset=game.offset(s,note)
  if game.grade(offset)==0 then return end
  note.used=true
  if note.hold>0 then
    -- E4 기준의 건반 소리를 악보 멜로디보다 한 옥타브 낮춰 연주해요.
    local step=math.floor(note.at*2/s.beat+0.5)
    local midi=s.stop.tones[step] or 76
    note.pitch=2^((midi-12-64)/12)
    note.offset,note.pulse=offset,0
    s.holding[key]=note
    ui.cue("tone",note.pitch,0.18)
    s.message,s.lastError,s.feedback="유지",nil,note.hold
  else award(s,note,offset,ui) end
  while s.notes[s.index] and s.notes[s.index].used do s.index=s.index+1 end
end

function game.press(s,key,x,y,ui)
  local direction=stage.adjustment(key,x,y)
  if direction then
    s.delay=game.adjust(s.delay,direction)
    calibration=s.delay
    return
  end
  local lane=keys[key] or stage.pad(x,y)
  if not lane then return end
  game.expire(s)
  s.flash[lane]=0.10
  local note=game.pick(s,lane)
  if not note then
    if s.notes[s.index] and s.elapsed-s.delay/1000>=s.notes[1].at-0.16 then
      s.strays,s.combo=s.strays+1,0
      local upcoming=s.notes[s.index]
      s.message=game.offset(s,upcoming)<-0.16 and "너무 빠름" or "다른 패드"
      s.lastError,s.feedback=nil,0.35
    end
    return
  end
  playNote(s,note,key or "pointer",ui)
  -- 마우스나 한 손 터치는 연결된 화음을 한 번에 연주해요.
  if x and note.pair then
    for _,other in ipairs(note.pair) do
      local partner=game.pick(s,other)
      if partner and partner.at==note.at then playNote(s,partner,"pointer",ui) end
    end
  end
end

local function earned(s) return math.max(0,s.points-s.strays) end

function game.update(s,dt,ui)
  s.elapsed=s.elapsed+dt
  s.feedback=math.max(0,s.feedback-dt)
  for lane=1,4 do s.flash[lane]=math.max(0,s.flash[lane]-dt) end
  for key in pairs(s.holding) do finishHold(s,key,false,ui) end
  game.expire(s)
  if #s.notes>0 and not s.notes[s.index] and not next(s.holding) and s.elapsed>=(s.bars*4-0.1)*s.beat then
    s.outcome=game.cleared(earned(s),#s.notes) and "win" or "lose"
  end
end

game.practiceAt=stage.practiceAt
game.header=stage.header
game.buttons=stage.buttons
game.titleScreen=stage.titleScreen
function game.draw(s,ui)
  stage.draw(s,ui,game.noteY,earned(s))
end

function game.summary(s)
  local accuracy=math.floor(100*earned(s)/math.max(1,2*#s.notes))
  local rank=accuracy==100 and "S+" or accuracy>=95 and "S" or accuracy>=85 and "A" or accuracy>=70 and "B" or "C"
  return rank.."  ·  정확도 "..accuracy.."%  ·  최고 연속 "..s.best.."  ·  "..game.advice(s)..
    "\n정확 "..s.perfect.."   빠름·느림 "..(s.hits-s.perfect).."   놓침 "..s.misses.."   오입력 "..s.strays
end
return game
