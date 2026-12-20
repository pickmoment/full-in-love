local g=love.graphics
local scene=require("scene")
local rows={
  "#########",
  "#..#....#",
  "#..#.##.#",
  "#.......#",
  "#.#.#.#.#",
  "#...#...#",
  "###...#.#",
  "#...#...#",
  "#########"
}
local door={x=8,z=8}
local walls,player,enemy,state,view,base,canUse
local function box(out,x,y,z,w,h,d,c)
  local pts=scene.box(x,y,z,w,h,d)
  for i,f in ipairs(scene.faces) do
    local t=({1,0.8,0.69,0.61,1,0.48})[i]
    for _,j in ipairs({1,2,3,1,3,4}) do
      out[#out+1]=scene.vertex(pts[f[j]],0,0,{c[1]*t,c[2]*t,c[3]*t})
    end
  end
end
local function reset()
  player,enemy,state,canUse=newRun(),{x=7,y=0,z=4,dir=-1},"play",false
end
function love.load()
  g.setFont(g.newFont("assets/ko.ttf",15))
  view=scene.new()
  walls=decodeMap(rows)
  base={}
  for z=1,9 do for x=1,9 do
    box(base,x,-0.06,z,0.986,0.1,0.986,(x+z)%2==0 and {54,74,102} or {42,60,88})
  end end
  for _,w in ipairs(walls) do
    box(base,w.x,1.1,w.z,1,2.2,1,{54,110,154})
    box(base,w.x,0.2,w.z,1.01,0.04,1.01,{66,238,226})
    box(base,w.x,1.8,w.z,1.01,0.06,1.01,{93,180,231})
  end
  box(base,door.x,0.9,door.z,0.76,1.8,0.19,{184,96,245})
  reset()
end
function love.mousemoved(x,y,dx)
  if state=="play" and love.mouse.isDown(1) then player.yaw=look(player.yaw,dx) end
end
function love.keypressed(k)
  if k=="r" then reset() return end
  if state~="play" then return end
  if k=="space" then player.jumpRequested=true end
  if k=="e" then state=outcome(player.keys,touch(player,enemy,0.43),ray(player.x,player.z,player.yaw,door,walls)) end
end
local function axis(a,b)
  return (love.keyboard.isDown(a) and 1 or 0)-(love.keyboard.isDown(b) and 1 or 0)
end
function love.update(dt)
  if state~="play" then return end
  dt=math.min(dt,0.05)
  local p=player
  p.yaw=look(p.yaw,axis("right","left")*380*dt)
  local dx,dz=move(p.yaw,axis("d","a"),axis("w","s"),dt)
  local x=math.max(1.7,math.min(8.3,p.x+dx))
  local z=math.max(1.7,math.min(8.3,p.z+dz))
  if not blocked(x,p.z,walls) then p.x=x end
  if not blocked(p.x,z,walls) then p.z=z end
  p.y,p.vy=jump(p.y,p.vy,p.jumpRequested or false,dt)
  p.jumpRequested=false
  for i=#p.items,1,-1 do
    if touch(p,p.items[i],0.5) then table.remove(p.items,i) p.keys=p.keys+1 end
  end
  local target=math.abs(p.z-enemy.z)<1 and p.x or nil
  enemy.x,enemy.dir=guard(enemy.x,enemy.dir,target,dt)
  canUse=ray(p.x,p.z,p.yaw,door,walls)
  state=outcome(p.keys,touch(p,enemy,0.43),false)
end
local function marker(p,r)
  g.circle("fill",14+p.x*11,153-p.z*11,r)
end
function love.draw()
  local p=player
  local out={}
  for i,v in ipairs(base) do out[i]=v end
  for _,k in ipairs(p.items) do
    box(out,k.x,0.45,k.z,0.28,0.28,0.28,{255,201,57})
    box(out,k.x,0.25,k.z,0.09,0.38,0.09,{255,201,57})
  end
  box(out,enemy.x,0.25,enemy.z,0.47,0.5,0.47,{255,62,96})
  view.upload(out)
  view.draw(p.x,p.y+0.8,p.z,p.yaw)
  g.setColor(0.045,0.066,0.14,0.95)
  g.rectangle("fill",0,0,640,42) g.rectangle("fill",0,324,640,36)
  g.rectangle("fill",12,46,114,108,6)
  g.setColor(0.75,0.93,1)
  g.print("3D · 03    유리 미궁의 마지막 열쇠",15,11)
  g.printf("열쇠  "..p.keys.." / 2",370,11,250,"right")
  g.printf("WASD 이동   /   ← → 회전   /   Space 점프   /   E 조사   /   R 재시작",0,332,640,"center")
  g.setColor(0.31,0.54,0.76)
  for _,w in ipairs(walls) do g.rectangle("fill",9+w.x*11,148-w.z*11,10,10) end
  g.setColor(1,0.75,0.22)
  for _,k in ipairs(p.items) do marker(k,3) end
  g.setColor(0.83,0.48,1) marker(door,4)
  g.setColor(1,0.29,0.44) marker(enemy,3)
  g.setColor(0.38,1,0.85) marker(p,3)
  g.line(14+p.x*11,153-p.z*11,14+p.x*11+math.sin(p.yaw)*12,153-p.z*11-math.cos(p.yaw)*12)
  if canUse then g.setColor(1,0.8,0.27) end
  g.circle("line",320,180,6)
  if state~="play" or canUse then
    g.setColor(0.06,0.08,0.15,0.95) g.rectangle("fill",140,238,360,46,10)
    g.setColor(1,0.9,0.64)
    g.printf(state=="won" and "탈출 성공!    R 새 판" or state=="lost" and "감시자에게 잡혔어요    R 새 판" or p.keys<2 and "열쇠 두 개를 찾아오세요" or "E로 문 열기",140,250,360,"center")
  end
end
