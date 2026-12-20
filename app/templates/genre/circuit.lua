local game = {levels=6, goal="스위치를 눌러 켜진 신호를 모두 끄세요.", controls="방향키와 Space 또는 원하는 칸 터치 · R 다시 배치 · H 힌트"}
local function index(row,col) return (row-1)*4+col end
local starts={{1,6,11},{2,4,9,14},{1,4,7,10,13,16},{2,3,7,8,10,16},{1,3,5,8,11,13,15},{2,5,6,9,11,14,16}}

function game.neighbors(cell)
  return {cell}
end

function game.toggle(board, cell)
  return
end

function game.solved(board)
  return false
end

local function layout(level)
  local board={}
  for i=1,16 do board[i]=false end
  for _,cell in ipairs(starts[level]) do
    for _,position in ipairs(game.neighbors(cell)) do board[position]=not board[position] end
  end
  return board
end
function game.undo(s)
  return false
end

function game.cellAt(x,y)
  if x>=220 and x<415 and y>=72 and y<267 then return index(math.floor((y-72)/50)+1,math.floor((x-220)/50)+1) end
end

function game.preview(board,cell)
  return board,0
end

function game.remaining(s)
  return {}
end

function game.suggest(s)
  return nil
end

function game.new(level)
  return {solution=starts[level],board=layout(level), cursor=1, moves=0, history={}, level=level}
end
function game.press(s,key,x,y,ui)
  local cell
  local row,col=math.floor((s.cursor-1)/4)+1,(s.cursor-1)%4+1
  if key=="h" or (x and x>=464 and x<=604 and y>=58 and y<=95) then
    s.cursor=game.suggest(s) or s.cursor
    return
  end
  if key=="z" or (x and x>=464 and x<=604 and y>=164 and y<=201) then
    local last=s.history[#s.history]
    if last and game.undo(s) then
      s.cursor=last
      ui.reward(243+(last-1)%4*50,95+math.floor((last-1)/4)*50)
    end
    return
  end
  if key=="r" then s.board=layout(s.level) s.moves=0 s.history={} return end
  if key=="left" then col=math.max(1,col-1) end
  if key=="right" then col=math.min(4,col+1) end
  if key=="up" then row=math.max(1,row-1) end
  if key=="down" then row=math.min(4,row+1) end
  s.cursor=index(row,col)
  if key=="space" or key=="return" then cell=s.cursor end
  if x then cell=game.cellAt(x,y) or cell end
  if cell then s.cursor=cell
  elseif x and x>=464 and x<=604 and y>=220 and y<=257 then
    s.board=layout(s.level) s.moves=0 s.history={} return
  end
  if cell then
    s.history[#s.history+1]=cell
    game.toggle(s.board,cell)
    s.moves=s.moves+1
    ui.impact(243+(cell-1)%4*50,95+math.floor((cell-1)/4)*50)
    if game.solved(s.board) then s.outcome="win" end
  end
end
function game.update() end
function game.draw(s,ui)
  local g=love.graphics
  g.setColor(0.13,0.26,0.31)
  for i=1,6 do
    local y=56+i*34
    g.line(16,y,120,y,150,y+26,610,y+26)
    g.circle("fill",610,y+26,3)
  end
  ui.box(210,61,215,215,0.10,0.16,0.23)
  local forecast,lit=game.preview(s.board,s.cursor)
  for i=1,16 do
    local x,y=220+((i-1)%4)*50,72+math.floor((i-1)/4)*50
    local selected=i==s.cursor
    if selected then ui.box(x-1,y-1,48,48,0.67,0.81,0.98) end
    ui.box(x+3,y+3,40,40,0.15,s.board[i] and 0.42 or 0.21,0.31)
    if selected then ui.motion(x+23,y+23,48) end
    if s.board[i] then ui.sprite(x+23,y+23,42) else ui.prop(x+23,y+23,34) end
    if forecast[i]~=s.board[i] then
      local value=forecast[i] and 1 or 0.08
      g.setColor(value,value,value)
      g.circle("fill",x+39,y+7,4)
    end
  end
  if forecast~=s.board then ui.text("예상 점등 "..lit,35,213,160) end
  local remaining=#game.remaining(s)
  if remaining>0 then ui.text("남은 경로 "..remaining.."수",35,241,160) end
  ui.box(464,58,140,37,0.23,0.32,0.50)
  ui.text("힌트 H",464,65,140,"center")
  ui.text("입력 "..s.moves.."회",35,105,150)
  ui.text("밝은 신호를\n모두 끄세요",35,155,155)
  ui.box(464,164,140,37,0.19,0.40,0.37)
  ui.text("되돌리기 Z",464,171,140,"center")
  ui.text("목표 "..#starts[s.level].."수",464,107,140,"center")
  ui.box(464,220,140,37,0.26,0.35,0.51)
  ui.text("다시 배치",464,227,140,"center")
end
function game.summary(s) return s.moves.."수  ·  목표 "..#starts[s.level].."수  ·  "..(s.moves<=#starts[s.level] and "완벽한 배선" or "모든 신호 꺼짐") end
return game
