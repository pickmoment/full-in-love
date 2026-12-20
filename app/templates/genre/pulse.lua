local game = {levels=6, keepTime=true, goal="박자에 맞춰 두 패드를 눌러 정확도 70% 이상을 기록하세요.", controls="F / 왼쪽, J / 오른쪽 · 화면 아래 패드 두 개"}
local sequence={{1,2,1,2,1,1,2,2},{1,1,2,1,2,2,1,2,1,2,2,1},{1,2,2,1,2,1,1,2,2,1,2,1,1,2,1,2},
  {1,2,1,2,2,1,2,1,1,2,1,2,1,2,2,1,2,1,2,1},
  {1,1,2,2,1,2,2,1,1,1,2,1,2,1,2,2,1,2,1,2,1,2,2,1},
  {1,2,1,1,2,1,2,2,1,2,1,2,1,1,2,1,2,2,1,2,1,2,1,1,2,1,2,2,1,2,1,2}
}

function game.chart(level, beat)
  return {}
end

function game.grade(offset)
  return 0
end

function game.cleared(earned, count)
  return false
end

function game.streak(best,combo)
  return 0
end

function game.new(level,beat)
  return {beat=beat,notes=game.chart(level,beat),elapsed=0,index=1,points=0,misses=0,combo=0,best=0,message="준비"}
end
function game.press(s,key,x,y,ui)
  local lane
  if key=="f" or key=="left" then lane=1 end
  if key=="j" or key=="right" then lane=2 end
  if x and y>=245 then lane=x<320 and 1 or 2 end
  local note=s.notes[s.index]
  if not (lane and note) then return end
  local points=game.grade(s.elapsed-note.at)
  if lane~=note.lane or points==0 then return end
  s.points,s.index,s.combo=s.points+points,s.index+1,s.combo+1
  s.best=game.streak(s.best,s.combo)
  s.message=points==2 and "정확" or "좋아요"
  local px=216+(lane-1)*206
  ui.impact(px,246)
  if points==2 then ui.reward(px,246,true) end
end
function game.update(s,dt)
  s.elapsed=s.elapsed+dt
  local note=s.notes[s.index]
  while note and s.elapsed>note.at+0.16 do
    note=s.notes[s.index+1]
    s.index,s.misses,s.combo=s.index+1,s.misses+1,0
    s.message="놓침"
  end
  if #s.notes>0 and not s.notes[s.index] then s.outcome=game.cleared(s.points,#s.notes) and "win" or "lose" end
end
function game.draw(s,ui)
  for lane=1,2 do
    local x=146+(lane-1)*206
    ui.box(x,58,140,237,0.16,0.21,0.32)
    for i=0,6 do
      local y=246-(i-s.elapsed/s.beat%1)*s.beat*165
      if y>60 and y<290 then ui.box(x+3,y,134,2,0.25,0.31,0.46) end
    end
    ui.box(x,245,140,5,0.46,0.87,0.83)
  end
  for i=s.index,#s.notes do
    local note=s.notes[i]
    local y=246-(note.at-s.elapsed)*165
    if y>61 and y<=274 then ui.prop(216+(note.lane-1)*206,y,48) end
  end
  ui.box(145,301,347,5,0.21,0.24,0.32)
  ui.box(145,301,347*(s.index-1)/math.max(1,#s.notes),5,0.63,0.48,0.94)
  ui.motion(320,246,42,s.elapsed/s.beat)
  ui.text(s.message,26,76,110)
  ui.text("연속 "..s.combo,26,106,110)
  ui.text("최고 "..s.best,26,136,110)
  ui.text("점수 "..s.points,505,76,115)
end
function game.buttons(ui)
  ui.box(6,315,308,39,0.31,0.28,0.55)
  ui.box(326,315,308,39,0.22,0.43,0.54)
  ui.text("F  왼쪽 패드",6,324,308,"center")
  ui.text("J  오른쪽 패드",326,324,308,"center")
  ui.sprite(45,335,32)
  ui.sprite(363,335,32)
end
function game.summary(s)
  return "정확도 "..math.floor(100*s.points/math.max(1,2*#s.notes)).."%  ·  놓친 노트 "..s.misses.."  ·  최고 연속 "..s.best
end
return game
