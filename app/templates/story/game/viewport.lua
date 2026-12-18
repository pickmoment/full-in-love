local viewport = {}

function viewport.fit(w, h, integer)
  local s = math.min(w / 640, h / 360)
  if integer and s >= 1 then s = math.floor(s) end
  return s, (w - 640 * s) / 2, (h - 360 * s) / 2
end

function viewport.logical(x, y, w, h, integer)
  local s, left, top = viewport.fit(w, h, integer)
  if s <= 0 or x < left or y < top or x >= left + 640*s or y >= top + 360*s then return end
  return (x - left) / s, (y - top) / s
end

return viewport
