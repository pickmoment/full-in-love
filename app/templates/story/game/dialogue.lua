-- 필요한 별 수와 대사를 바꾼 다음 다시 실행해 보세요.
local required = 3

return function(stars, choice, place)
  if choice == "hint" then return "별 " .. required .. "개로 숲 문 열기" end
  if place == "forest" then
    if choice == "stay" then return "숲에 남자.", "forest" end
    return "초원으로 가자!", "meadow"
  end
  if choice == "stay" then return "초원에 남자.", "meadow" end
  if stars >= required then return "숲으로 가자!", "forest" end
  return "조금 더 걸어 볼까?", "meadow"
end
