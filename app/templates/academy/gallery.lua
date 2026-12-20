local g=love.graphics
local scene=require("scene")
local model=[[
# 광물 · 삼각형 OBJ
v 0 1.5 0
v -1 0 0
v 0 0 -1
v 1 0 0
v 0 0 1
v 0 -1.25 0
f 1 3 2
f 1 4 3
f 1 5 4
f 1 2 5
f 6 2 3
f 6 3 4
f 6 4 5
f 6 5 2
]]
local box,gem,view,texture,angle,choice,distance
local function reset()
  angle,choice,distance=0.47,1,4
end
function love.load()
  g.setFont(g.newFont("assets/ko.ttf",15))
  reset()
  box={points=scene.box(0,0,0,2,2,2),order=indices(scene.faces)}
  local v,f=readModel(model)
  gem={points=v,order=f}
  local data=love.image.newImageData(8,8)
  data:mapPixel(function(x,y)
    local t=(x+y)%2==0 and 0.72 or 1
    return t,t,t,1
  end)
  texture=g.newImage(data)
  texture:setFilter("nearest","nearest")
  view=scene.new(scene.source(projectX()))
end
function love.keypressed(k)
  if k=="space" then choice=3-choice elseif k=="r" then reset() end
end
function love.update(dt)
  if love.keyboard.isDown("left") then angle=angle-dt end
  if love.keyboard.isDown("right") then angle=angle+dt end
  if love.keyboard.isDown("up") then distance=math.max(3,distance-2*dt) end
  if love.keyboard.isDown("down") then distance=math.min(8,distance+2*dt) end
end
local function render()
  local item=exhibit(choice,box,gem)
  local points,out={},{}
  for i,p in ipairs(item.points) do
    local r=transform(p,angle,1,0)
    -- 위에서 내려다보는 각도를 고정해 윗면도 보여요.
    r.y,r.z=r.y*0.94+r.z*0.342,-r.y*0.342+r.z*0.94
    points[i]=r
  end
  for i=1,#item.order,3 do
    local a,b,c=points[item.order[i]],points[item.order[i+1]],points[item.order[i+2]]
    local f=shade(normal(a,b,c))
    local tint=item==gem and {255*f,156*f,74*f} or {94*f,238*f,255*f}
    for j=0,2 do
      local u,v=uv((i+j-1)%6+1)
      out[#out+1]=scene.vertex(points[item.order[i+j]],u,v,tint)
    end
  end
  view.upload(out,texture)
  view.draw(0,0,-distance,0,depthMode())
  return #out
end
function love.draw()
  local n=render()
  g.setColor(0.09,0.13,0.24)
  g.rectangle("fill",0,0,640,44) g.rectangle("fill",0,324,640,36)
  g.setColor(0.69,0.94,1)
  g.print("3D · 02    빛의 광물관",16,13)
  g.printf("삼각형 "..(n/3).."개     거리 "..string.format("%.1f",distance),280,13,340,"right")
  g.printf("← → 회전    /    ↑ ↓ 거리    /    Space 전시물 변경    /    R 초기화",0,332,640,"center")
end
