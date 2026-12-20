local game = {levels=6, goal="한정된 자원으로 포탑을 설치해 여섯 물결을 막으세요.", controls="좌우와 Space로 설치 · 터치는 포탑 자리 · Enter로 물결 시작"}
local slots={106,191,276,361,446,531}

function game.wave(level)
  return {count=1, gap=1, hp=1, speed=50}
end

function game.place(s, slot)
  return false
end

function game.target(enemies, x, range)
  return nil
end

function game.upgrade(s,slot)
  return false
end

function game.new(level)
  local wave=game.wave(level)
  if level>3 then wave.gap=math.max(1.12,wave.gap) end
  return {wave=wave, selected=1, towers={}, enemies={}, money=12, lives=5, sent=0, destroyed=0, clock=0}
end
function game.press(s,key,x,y,ui)
  if key=="left" then s.selected=math.max(1,s.selected-1) end
  if key=="right" then s.selected=math.min(#slots,s.selected+1) end
  if key=="return" or (x and y>=316 and x>=430) then s.started=true return end
  if key=="space" and (game.place(s,s.selected) or game.upgrade(s,s.selected)) then ui.impact(slots[s.selected],218) end
  if x and y>=187 and y<=253 then
    for i,slot in ipairs(slots) do
      if math.abs(x-slot)<=31 then
        s.selected=i
        if game.place(s,i) or game.upgrade(s,i) then ui.impact(slot,218) end
        break
      end
    end
  end
end
function game.update(s,dt,ui)
  if not s.started then return end
  local w=s.wave
  s.clock=s.clock-dt
  if s.sent<w.count and s.clock<=0 then
    s.enemies[#s.enemies+1]={x=28,hp=w.hp}
    s.sent,s.clock=s.sent+1,s.clock+w.gap
  end
  for i,tower in pairs(s.towers) do
    tower.cool=tower.cool-dt
    tower.flash=math.max(0,tower.flash-dt)
    local target=game.target(s.enemies,slots[i],98)
    if target and tower.cool<=0 then
      target.hp=target.hp-(tower.power or 1)
      tower.cool,tower.flash,tower.aim=0.42,0.12,target.x
    end
  end
  for i=#s.enemies,1,-1 do
    local e=s.enemies[i]
    e.x=e.x+w.speed*dt
    if e.hp<=0 then
      ui.reward(e.x,158,true)
      table.remove(s.enemies,i)
      s.money,s.destroyed=s.money+1,s.destroyed+1
    elseif e.x>=608 then
      table.remove(s.enemies,i)
      s.lives=s.lives-1
    end
  end
  if s.lives<=0 then s.outcome="lose"
  elseif s.sent==w.count and #s.enemies==0 then s.outcome="win" end
end
function game.draw(s,ui)
  local g=love.graphics
  g.setColor(0.12,0.23,0.26)
  for i=1,9 do
    local x=i*62
    g.line(x,54,x,300)
    g.line(x,54,x+58,116)
    g.setColor(0.14,0.32,0.24)
    g.ellipse("fill",x,119,12,6)
    g.setColor(0.12,0.23,0.26)
  end
  ui.text("자원 "..s.money.."   방어 "..s.lives.."   등장 "..s.sent.."/"..s.wave.count,30,64,580)
  ui.box(24,133,592,46,0.19,0.32,0.30)
  for x=40,574,44 do
    g.setColor(0.3,0.52,0.44)
    g.line(x,150,x+6,156,x,162)
  end
  for _,e in ipairs(s.enemies) do
    ui.prop(e.x,158,44)
    ui.text(e.hp,e.x-10,122,20,"center")
  end
  for i,x in ipairs(slots) do
    ui.box(x-31,190,62,56,i==s.selected and 0.38 or 0.20,0.34,0.46)
    local tower=s.towers[i]
    if tower then
      ui.sprite(x,218,58)
      ui.motion(x,200,21)
      if tower.power then ui.text("×2",x-23,227,46,"center") end
      if tower.flash>0 then love.graphics.setColor(1,0.88,0.54) love.graphics.line(x,206,tower.aim,157) end
    else ui.text("4",x-30,204,60,"center") end
  end
  ui.text("설치 4  ·  다시 눌러 강화 3  ·  처치 보상 1",28,268)
end
function game.buttons(ui,s)
  ui.text("좌우 + Space  /  자리를 눌러 설치",16,325,404)
  ui.box(430,315,199,39,0.20,0.4,0.34)
  ui.text(s.started and "방어 중" or "물결 시작",430,323,199,"center")
end
function game.summary(s) return "막아낸 침입자 "..s.destroyed.."  ·  남은 방어 "..math.max(0,s.lives) end
return game
