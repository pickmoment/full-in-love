-- 조종 모듈은 위치를 직접 기억하지 않고 다음 좌표만 계산해요.
local pilot = {}
function pilot.move(x, dir, dt)
  return math.max(20, math.min(620, x + dir * 300 * dt))
end
return pilot
