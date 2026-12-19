-- 탐사차와 달 표면을 그리는 모듈
local station = {}
local g = love.graphics
local small, large

function station.setup()
  small = g.newFont("assets/ko.ttf", 16)
  large = g.newFont("assets/ko.ttf", 24)
  g.setFont(small)
  g.setBackgroundColor(0.055, 0.065, 0.16)
end

function station.sky()
  for i = 1, 94 do
    g.setColor(0.75, 0.83, 1, 0.25 + i % 6 / 10)
    g.circle("fill", i * 151 % 640, 42 + i * i * 17 % 161, 1 + i % 10 / 11)
  end
  g.setColor(0.23, 0.37, 0.75, 0.35)
  g.circle("fill", 510, 115, 58)
  g.setColor(0.43, 0.74, 1)
  g.circle("fill", 510, 115, 49)
  g.setColor(0.13, 0.25, 0.54)
  g.circle("fill", 525, 108, 43)
  g.setColor(0.72, 0.80, 1, 0.8)
  g.setLineWidth(3)
  g.arc("line", "open", 510, 115, 76, 0.68, 2.52)
  g.setLineWidth(1)
  g.setColor(0.22, 0.22, 0.42)
  g.polygon("fill", 0,210, 95,132, 165,183, 320,118, 400,184, 435,158, 640,220, 640,255, 0,255)
  g.setColor(0.32, 0.29, 0.53)
  g.polygon("fill", 0,162, 135,219, 245,169, 366,204, 510,178, 565,194, 640,160, 640,255, 0,255)
  g.setColor(0.14, 0.13, 0.27)
  g.rectangle("fill", 0,245,640,115)
  g.setColor(0.6, 0.57, 0.91)
  g.rectangle("fill", 0,244,640,4)
  for x = 0, 640, 20 do
    g.rectangle("fill", x,252,1,x % 100 == 0 and 9 or 4)
  end
  g.setColor(1,1,1)
end

function station.status(sector, inside, signal, blocks, pings)
  g.setColor(0.84,0.86,1)
  g.print(sector.."  ·  "..signal, 18,52)
  g.print("구간  "..blocks.."     전송  "..pings, 18,76)
  if inside then g.setColor(0.54,1,0.84) else g.setColor(0.6,0.6,0.67) end
  g.rectangle("fill",40,244,100,5)
  g.setColor(1,1,1)
end

function station.post(px)
  g.setColor(0.72,0.73,0.91)
  g.printf(tostring(px),px-30,263,60,"center")
  g.setColor(1,1,1)
end

function station.car(x, target)
  g.setColor(1,0.77,0.42)
  g.rectangle("fill", target-1,165,2,79)
  g.polygon("fill", target,165, target+23,173, target,181)
  g.push()
  g.translate(x, 219)
  g.setColor(0.8,0.87,1)
  g.rectangle("fill", -18,-27,3,22)
  g.setColor(1,0.47,0.65)
  g.circle("fill", -17,-29,5)
  g.rectangle("fill",-31,-7,62,20,6)
  g.setColor(0.84,0.94,1)
  g.rectangle("fill",-9,-24,32,21,7)
  g.setColor(0.09,0.17,0.3)
  g.rectangle("fill",-4,-20,23,12,4)
  g.setColor(0.47,1,0.86)
  g.rectangle("fill",2,-17,3,6)
  g.rectangle("fill",12,-17,3,6)
  for i = -1, 1 do
    g.setColor(0.07,0.08,0.17)
    g.circle("fill",i*22,15,10)
    g.setColor(0.6,0.67,0.9)
    g.circle("fill",i*22,15,5)
  end
  g.pop()
  g.setColor(1,1,1)
end

function station.crystal(x, i)
  g.setColor(0.45,1,0.86,0.16)
  g.circle("fill",x,225,24)
  g.setColor(0.48,1,0.83)
  g.polygon("fill",x,203,x+12,221,x,243,x-12,221)
  g.setColor(0.19,0.72,0.80)
  g.polygon("fill",x,203,x+12,221,x,243)
  g.setColor(1,1,1)
  g.printf(tostring(i),x-15,177,30,"center")
end

function station.panel(rover, target, direction, count, near, score, best)
  g.setColor(0.10,0.11,0.22)
  g.rectangle("fill",0,0,640,42)
  g.setColor(0.70,0.79,1)
  g.print("위치  "..math.floor(rover.x).."     속도  "..rover.speed.."     목표  "..math.floor(target),18,10)
  g.setColor(0.56,0.97,0.84)
  g.printf("점수  "..score.."     최고  "..best,300,10,320,"right")
  for _, left in ipairs({12, 536}) do
    g.setColor(0.24,0.24,0.42)
    g.rectangle("fill",left,292,92,50,12)
    g.setColor(0.82,0.85,1)
    local cx = left + 46
    local dx = left == 12 and -1 or 1
    g.polygon("fill",cx+dx*14,317,cx-dx*6,305,cx-dx*6,329)
    g.rectangle("fill",cx-dx*12-5,313,10,8)
  end
  local way = direction == 1 and "오른쪽" or direction == -1 and "왼쪽" or "정지"
  g.setColor(0.91,0.91,1)
  g.printf("방향  "..way.."     남은 광석  "..count,110,292,420,"center")
  g.setColor(1,0.82,0.48)
  g.printf(near and "감지  "..near.."번 광석" or "감지 없음",110,318,420,"center")
  g.setColor(1,1,1)
end

function station.finish(score)
  g.setColor(0.08,0.09,0.2,0.96)
  g.rectangle("fill",135,94,370,100,16)
  g.setColor(0.58,1,0.84)
  g.setFont(large)
  g.printf("탐사 완료!   "..score.."점",135,108,370,"center")
  g.setFont(small)
  g.setColor(1,1,1)
  g.printf("화면을 눌러 새 탐사 시작",135,153,370,"center")
end

return station
