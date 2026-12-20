local g=love.graphics
local cells,queue,mode,power,best,lights
local store={
  read=function()
    if not love.filesystem.getInfo("power.txt") then return nil end
    local text=love.filesystem.read("power.txt")
    return text
  end,
  write=function(text) love.filesystem.write("power.txt",text) end
}
local function reset()
  cells,queue,mode,power,lights={},{},"play",0,{}
  for i=1,3 do cells[i]=make(i,i*160) end
  best=record(store,0)
end
function love.load() g.setFont(g.newFont("assets/ko.ttf",16)) reset() end
function love.keypressed(k)
  if k=="p" then mode=change(mode,"pause") elseif k=="r" then reset() end
end
local function score(e)
  if e.kind=="full" then power=power+1 best=record(store,power) end
end
local function illuminate(e) lights[e.id]=true end
function love.mousepressed(x,y,b)
  if mode~="play" or b~=1 or y<90 or y>270 then return end
  local c=selectCell(cells,x)
  if not c then return end
  enqueue(queue,c)
  dispatch(queue,{score,illuminate})
  if power==#cells then mode=change(mode,"full") end
end
function love.draw()
  sky("03    별빛 발전소","발전기 클릭   /   P 일시정지   /   R 새 판")
  g.printf("전력 "..power.."/3     최고 "..best,320,12,300,"right")
  for i=1,40 do
    local h=20+(i*43)%100
    g.setColor(0.085,0.16,0.25) g.rectangle("fill",i*17-20,323-h,15,h)
    if mode=="won" then
      g.setColor(1,0.72,0.32)
      for j=1,h/12 do g.rectangle("fill",i*17-15,323-12*j,5,6) end
    end
  end
  for _,c in ipairs(cells) do
    local x=c.position.x
    g.setColor(0.14,0.21,0.36) g.rectangle("fill",x-50,90,100,180,12)
    if lights[c.id] then g.setColor(1,0.76,0.35) else g.setColor(0.39,0.95,0.83) end
    if selectCell(cells,love.mouse.getX())==c then g.rectangle("line",x-50,90,100,180,12) end
    for j=1,c.battery.max do g.rectangle(j<=c.battery.value and "fill" or "line",x-37,254-j*46,74,37,6) end
    g.printf("0"..c.id,x-50,65,100,"center")
  end
  g.setColor(1,1,1)
  g.printf(mode=="won" and "도시 점등 완료!" or mode=="paused" and "일시정지" or "발전기 세 대를 충전하세요",0,288,640,"center")
end
