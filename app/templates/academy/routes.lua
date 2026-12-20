local g=love.graphics
local w,h=11,6
local path,prev,blocked,history,t
local function point(i) return 85+(i-1)%w*47,76+math.floor((i-1)/w)*41 end
local function plan()
  prev=search(1,w,h,blocked)
  path=route(prev,w*h)
  t=0
end
local function reset()
  blocked,history={},{}
  for _,i in ipairs({4,15,26,37,20,30,31,36,41,46,52,54,63}) do blocked[i]=true end
  plan()
end
function love.load() g.setFont(g.newFont("assets/ko.ttf",15)) reset() end
function love.keypressed(k)
  if k=="r" then reset() elseif k=="z" then undo(history,blocked) plan() end
end
function love.mousepressed(x,y,b)
  local col,row=math.floor((x-61.5)/47)+1,math.floor((y-55.5)/41)+1
  if col<1 or row<1 or col>w or row>h or b~=1 then return end
  local i=cell(col,row,w)
  if i==1 or i==w*h then return end
  blocked[i]=not blocked[i]
  history[#history+1]=i
  plan()
end
function love.update(dt) t=t+dt*4 end
function love.draw()
  sky("02    안개섬 우편 항로","칸을 눌러 암초 변경   /   Z 되돌리기   /   R 복원")
  g.printf(#path>0 and ("최단 항로   "..(#path-1).."칸") or "항로 없음",310,14,310,"right")
  for i=1,w*h do
    local x,y=point(i)
    g.setColor(0.08,0.21,0.32) g.rectangle("fill",x-22,y-19,44,38,6)
    if blocked[i] then
      g.setColor(0.47,0.53,0.7) g.polygon("fill",x-16,y+11,x-3,y-13,x+3,y,x+9,y-5,x+16,y+11)
    elseif prev[i] then g.setColor(0.25,0.75,0.86) g.circle("fill",x,y,2) end
  end
  g.setColor(1,0.77,0.33) g.setLineWidth(3)
  for i=2,#path do
    local x,y=point(path[i-1])
    g.line(x,y,point(path[i]))
  end
  for _,i in ipairs({1,w*h}) do local x,y=point(i) g.circle("line",x,y,13) end
  local x,y=point(path[1+math.floor(t)%(#path+3)] or path[#path] or 1)
  g.setColor(1,1,1) g.polygon("fill",x-14,y+2,x+14,y+2,x+7,y+10,x-7,y+10)
  g.polygon("fill",x-2,y-14,x-2,y,x+10,y)
end
