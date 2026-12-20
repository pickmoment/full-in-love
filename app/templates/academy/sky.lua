-- 모든 예제는 640 × 360 화면에서 실행해요.
local function sky(title,help)
  local g=love.graphics
  g.clear(0.038,0.064,0.14)
  g.setColor(0.49,0.67,1,0.5)
  for i=1,96 do g.circle("fill",(i*223)%640,43+(i*i*17)%268,0.65+i%3*0.3) end
  g.setColor(0.09,0.13,0.24)
  g.rectangle("fill",0,0,640,45)
  g.rectangle("fill",0,324,640,36)
  g.setColor(0.62,0.9,1)
  g.print(title,18,13)
  g.setColor(0.88,0.91,1)
  g.printf(help,0,332,640,"center")
end
return sky
