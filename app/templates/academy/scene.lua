-- +Y 위, +Z 전방. 두 3D 실습이 같은 카메라와 깊이 버퍼를 사용해요.
local g=love.graphics
local scene={}
local format={{"VertexPosition","float",3},{"VertexTexCoord","float",2},{"VertexColor","byte",4}}
local vertex=[[
extern vec3 eye;
extern vec2 turn;
vec4 position(mat4 transform_projection, vec4 vertex_position) {
  vec3 d=vertex_position.xyz-eye;
  vec3 p=vec3(turn.x*d.x-turn.y*d.z,d.y,turn.y*d.x+turn.x*d.z);
  // 화면 중앙을 원점으로 삼고 깊이를 동차 좌표 w에 넣어요.
  vec4 clip=transform_projection*vec4(320.0*p.z+260.0*p.x,180.0*p.z-260.0*p.y,0.0,p.z);
  clip.z=(60.1*p.z-12.0)/59.9;
  return clip;
}
]]
function scene.vertex(p,u,v,c)
  -- LÖVE 11의 byte 속성도 Lua에서는 0~1 범위로 전달해요.
  return {p.x,p.y,p.z,u,v,c[1]/255,c[2]/255,c[3]/255,1}
end
function scene.new(source)
  local canvas=g.newCanvas(640,360)
  local shader=g.newShader(source or vertex)
  local mesh
  local function upload(vertices,image)
    if #vertices<3 then mesh=nil return end
    if not mesh or mesh:getVertexCount()~=#vertices then
      mesh=g.newMesh(format,vertices,"triangles","dynamic")
    else mesh:setVertices(vertices) end
    mesh:setTexture(image)
  end
  local function draw(x,y,z,yaw,mode)
    g.push("all")
    g.setCanvas({canvas,depth=true})
    g.clear(0.045,0.074,0.16,1,0,1)
    g.setColor(1,1,1)
    g.setDepthMode(mode or "less",true)
    shader:send("eye",{x,y,z})
    shader:send("turn",{math.cos(yaw),math.sin(yaw)})
    g.setShader(shader)
    if mesh then g.draw(mesh) end
    g.pop()
    g.setColor(1,1,1)
    g.draw(canvas)
  end
  return {upload=upload,draw=draw,canvas=canvas}
end
function scene.source(expression)
  return (vertex:gsub("260%.0%*p%.x",function() return "("..expression..")" end))
end
function scene.box(x,y,z,w,h,d)
  local a={}
  for i=0,7 do
    a[i+1]={x=x+(i%2-0.5)*w,y=y+(math.floor(i/2)%2-0.5)*h,z=z+(math.floor(i/4)-0.5)*d}
  end
  return a
end
scene.faces={{1,3,4,2},{5,6,8,7},{1,5,7,3},{2,4,8,6},{3,7,8,4},{1,2,6,5}}
return scene
