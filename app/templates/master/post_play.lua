-- 심해 우체국 · 입력, 회전과 연쇄 발동. 연출 중 저장해도 같은 순서로 이어집니다.
local fx=require("post_fx")
local function inside(x,y,l,t,w,h)
  return x and x>=l and x<l+w and y>=t and y<t+h
end
local function lane(x,width,margin,size,count)
  local n=math.floor(x/width)
  if n>=0 and n<count and x-width*n>=margin and x-width*n<margin+size then return n+1 end
end
local function tap(s,x,y)
  if s.lesson and inside(x,y,546,6,86,32) then return "g" end
  if s.lesson==6 then
    if inside(x,y,144,270,352,49) then return "return" end
    return
  end
  if s.phase=="kit" then
    for i=1,3 do
      if inside(x,y,21+(i-1)*201,82,196,190) then return tostring(i) end
    end
    if inside(x,y,65,297,240,45) then return "g" end
    if inside(x,y,335,297,240,45) then return "i" end
  elseif s.phase=="fight" then
    local i=lane(x,160,6,148,4)
    if i and y>=105 and y<233 then
      if y<133 then return "up",i end
      if y>=201 then return "down",i end
      return tostring(i)
    end
    if inside(x,y,8,300,196,52) then return "r" end
    if inside(x,y,213,300,155,52) then return "i" end
    if inside(x,y,377,300,255,52) then return "space" end
  else
    if inside(x,y,545,6,86,32) then return "i" end
    if y>=47 and y<81 then return "select",lane(x,160,6,148,4) end
    if y>=86 and y<124 then return "slot",lane(x,640/6,5,97,6) end
    if y>=131 and y<194 then
      local i=lane(x,640/3,6,201,3)
      if i then return tostring(i) end
    end
    if inside(x,y,6,200,302,45) then return "a" end
    if inside(x,y,315,200,155,45) then return "h" end
    if inside(x,y,477,200,157,45) then return "r" end
    if inside(x,y,6,293,402,59) then return "v" end
    if inside(x,y,415,293,219,59) then return "return" end
  end
end

local function spin(s,ui,all)
  s.rolling={}
  local count=0
  for i=1,4 do
    if all or not s.lock[i] and s.seal~=i then
      count=count+1
      s.rolling[i]=.22+.105*count
    end
  end
  fx.trigger(s,ui,"spin")
end
local function stop(s,ui,dt)
  local rolling=s.rolling
  if not rolling then return end
  for i=1,4 do
    if rolling[i] then
      rolling[i]=rolling[i]-dt
      if rolling[i]<=0 then
        rolling[i]=nil
        fx.trigger(s,ui,"stop",1,i)
      end
    end
  end
  if not next(rolling) then s.rolling=nil end
end

return function(game,enemies,actions,relics,colors,effects,icon)
  local view=require("post_view")(game,enemies,actions,relics,colors,effects,icon)
  local demo,clock,canResume
  -- 고정 예시는 저장된 릴과 상점 난수를 사용하지 않습니다.
  local function practice()
    local s=game.new(101)
    s.kit,s.relic[3],s.phase,s.lesson,s.time=1,true,"fight",1,0
    s.hp,s.maxHp,s.enemy,s.maximum,s.gold=68,68,69,69,10
    s.seal,s.armor,s.venom,s.toxin=0,0,0,0
    s.lock,s.spins,s.shifts={},2,1
    local blade={id="blade",name="작살",tag="blade",power=6,cost=4,weight=12}
    local ward={id="ward",name="갑판",tag="ward",power=7,cost=4,weight=12}
    local coin={id="coin",name="동전",tag="coin",power=2,cost=3,weight=8}
    local heal={id="heal",name="붕대",tag="heal",power=4,cost=5,weight=7}
    for i=1,4 do s.reels[i]={blade,ward,coin,heal,blade,ward} end
    s.pos={1,3,4,2}
    return s
  end

  local function openFight(s,ui)
    s.selected=1
    s.notice=nil
    if s.floor%3==0 then fx.trigger(s,ui,"boss") end
    spin(s,ui,true)
  end
  local function activate(s,ui)
    s.rolling=nil
    s.cascade={elapsed=0,count=0}
    s.notice=nil
  end
  local function settle(s,ui,p)
    s.cascade=nil
    if s.lesson then
      s.lesson,s.phase,s.selected,s.slot=5,"shop",2,1
      s.stock={s.reels[1][1],s.reels[1][2],s.reels[1][4]}
      s.artifact=1
      s.note="작살 두 개의 위력이 합쳐집니다."
      fx.trigger(s,ui,"win")
      return
    end
    game.resolve(s,ui)
    if s.outcome=="lose" then fx.trigger(s,ui,"loss")
    elseif s.phase=="shop" or s.outcome=="win" then fx.trigger(s,ui,"win")
    else
      if p.taken>0 then fx.trigger(s,ui,"hurt",p.taken)
      elseif p.hit>0 then fx.trigger(s,ui,"block",p.hit) end
      s.notice=1.4
      spin(s,ui,true)
    end
  end
  local function advance(s,dt,ui)
    s.time=(s.time or 0)+dt
    if s.notice then s.notice=s.notice-dt if s.notice<=0 then s.notice=nil end end
    if s.guide then return end
    stop(s,ui,dt)
    local c=s.cascade
    if not c then return end
    local p=view.forecast(s)
    c.elapsed=c.elapsed+dt
    while c.count<4 and c.elapsed>=c.count*.135 do
      c.count=c.count+1
      local value=s.lesson and c.count or p.line[c.count].mult
      fx.trigger(s,ui,"pulse",value,c.count)
    end
    if c.elapsed>=.51 and not c.struck then
      c.struck=true
      if p.links==3 or s.lesson then fx.trigger(s,ui,"jackpot",4) end
      if p.dealt>0 then fx.trigger(s,ui,"strike",p.dealt) end
    end
    if c.elapsed>=.88 then settle(s,ui,p) end
  end
  function game.update(s,dt,ui)
    if s.demo then advance(s.demo,dt,ui) else advance(s,dt,ui) end
  end
  local function practiceKey(s,key,x,y,ui)
    local col
    if x then key,col=tap(s,x,y) end
    if key=="g" or key=="t" or key=="escape" then return nil end
    if not key then return s end
    local step=s.lesson
    if s.cascade then
      if key=="space" or key=="return" then advance(s,1,ui) end
    elseif step==1 and key=="1" then
      s.lock[1],s.lesson=true,2
      fx.trigger(s,ui,"lock",1,1)
    elseif step==2 and key=="r" then
      s.pos,s.selected,s.spins,s.lesson={1,5,2,5},3,1,3
      spin(s,ui,false)
    elseif step==3 and key=="up" and (not col or col==3) then
      s.rolling=nil
      s.pos[3],s.lesson,s.shifts=1,4,0
      fx.trigger(s,ui,"shift",1,3)
    elseif step==4 and (key=="space" or key=="return") then activate(s,ui)
    elseif step==5 and key=="1" then
      s.reels[2][1]={id="blade",tag="blade",name="작살",power=12,level=1}
      s.gold,s.lesson=6,6
      fx.trigger(s,ui,"fuse",12,2)
    elseif step==6 and (key=="space" or key=="return") then return nil end
    return s
  end

  function game.practiceActive() return demo~=nil end
  function game.titlePress(key,x,y,ui)
    if demo then demo=practiceKey(demo,key,x,y,ui) return true end
    if key=="g" or inside(x,y,72,193,496,50) then demo=practice() clock=nil return true end
    if canResume and x then return not (inside(x,y,72,257,239,47) or inside(x,y,330,257,238,47)) end
    return x and not inside(x,y,72,257,496,47)
  end
  function game.title(ui,edition,time,best,muted,resume,warning)
    canResume=resume~=nil
    if demo then
      advance(demo,math.min(.1,time-(clock or time)),ui)
      clock=time
      view.draw(demo,ui)
    else view.title(ui,edition,time,best,muted,resume,warning) end
  end
  game.result=view.result
  local function book(s,key,x,y)
    if key=="i" or key=="escape" or inside(x,y,530,9,100,36) then s.guide=nil return end
    if key=="left" or inside(x,y,10,305,130,43) then s.guide=(s.guide-2)%3+1
    elseif key=="right" or inside(x,y,500,305,130,43) then s.guide=s.guide%3+1
    elseif key=="g" or inside(x,y,178,305,284,43) then s.demo=practice() end
  end
  function game.press(s,key,x,y,ui)
    if s.outcome then return end
    s.time=s.time or 0
    if s.demo then s.demo=practiceKey(s.demo,key,x,y,ui) return end
    if s.guide then
      if s.guide==true then s.guide=1 end
      book(s,key,x,y)
      return
    end
    local col
    if x then key,col=tap(s,x,y) end
    if not key then return end
    if s.cascade then
      if key=="space" or key=="return" then advance(s,1,ui) end
      return
    end
    if key=="i" then s.guide=1 return end
    if key=="g" then s.demo=practice() return end
    local n=tonumber(key)
    if s.phase=="kit" then
      if key=="return" then n=1 end
      if n and n>=1 and n<=3 then game.equip(s,n) openFight(s,ui) end
      return
    end
    if s.phase=="shop" then
      if key=="select" or key=="slot" then
        if col then
          if key=="select" then s.selected=col else s.slot=col end
        end
        return
      end
      local row=n and s.stock[n]
      local fuse=row and row.id==s.reels[s.selected][s.slot].id
      local before=s.gold
      game.shop(s,key,ui)
      if s.phase=="fight" then openFight(s,ui)
      elseif (row and not s.stock[n]) or s.gold<before then
        fx.trigger(s,ui,fuse and "fuse" or "buy",row and row.power or 1,s.selected)
      end
      return
    end
    if col then s.selected=col end
    if n and n>=1 and n<=4 then
      s.selected=n
      if n==s.seal then s.note,s.notice="봉인된 릴은 다음 턴까지 움직일 수 없어요.",1.8 return end
      if s.rolling then s.rolling[n]=nil end
      s.lock[n]=not s.lock[n]
      fx.trigger(s,ui,"lock",s.lock[n] and 1 or 0,n)
    elseif key=="left" or key=="right" or key=="tab" then
      s.selected=game.wrap(s.selected+(key=="left" and -1 or 1),4)
    elseif key=="up" or key=="down" then
      if game.nudge(s,s.selected,key=="up" and -1 or 1) then
        if s.rolling then s.rolling[s.selected]=nil end
        fx.trigger(s,ui,"shift",1,s.selected)
        s.notice=nil
      else
        s.note=s.shifts==0 and "조정 기회를 다 썼어요." or s.selected==s.seal and "이번 턴에 봉인된 릴이에요." or "가운데 인장을 눌러 고정을 먼저 풀어 주세요."
        s.notice=1.8
      end
    elseif key=="r" then
      if game.spin(s,false) then spin(s,ui,false) s.notice=nil
      else s.note,s.notice=s.spins==0 and "재회전 기회를 다 썼어요." or "모두 고정됐어요. 한 칸 이상 풀어 주세요.",1.8 end
    elseif key=="space" or key=="return" then activate(s,ui) end
  end
  function game.draw(s,ui)
    local current=s.demo or s
    current.time=current.time or 0
    view.draw(current,ui)
  end
end
