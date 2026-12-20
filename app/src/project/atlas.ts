import { blank, dimensions, png, raster, maxEdge, maxPixels } from './png.ts'
import { encode, type Entry, type Files } from './model.ts'
import { luaValue } from './kit-utils.ts'

// Pack source images as whole rectangles. Preserve their game paths as the lookup keys.
export function packAtlas(entries: Entry[]): Files {
  if (!entries.length) throw Error('PNG를 한 장 이상 선택하세요.')
  let total = 0
  const images = entries
    .map((entry) => {
      const rasterImage = raster(entry.data)
      total += rasterImage.width * rasterImage.height
      if (total > maxPixels) throw Error('선택한 이미지의 총 픽셀 수가 한도를 넘습니다.')
      return { path: entry.path, ...rasterImage }
    })
    .sort((a, b) => b.height - a.height || b.width - a.width)
  const min = Math.max(...images.map((i) => i.width))
  let best: { area: number; w: number; h: number; coords: { x: number; y: number }[] } | undefined
  for (let width = min; ; width = Math.min(maxEdge, Math.ceil(width * 1.25))) {
    let x = 0,
      y = 0,
      row = 0,
      w = 0
    const coords = images.map((image) => {
      if (x + image.width > width) {
        x = 0
        y += row
        row = 0
      }
      const point = { x, y }
      x += image.width
      row = Math.max(row, image.height)
      w = Math.max(w, x)
      return point
    })
    const h = y + row,
      area = w * h
    if (h <= maxEdge && area <= maxPixels && (!best || area < best.area)) best = { area, w, h, coords }
    if (width === maxEdge || best?.area === total) break
  }
  if (!best) throw Error('한 장에 배치할 수 없습니다. 이미지를 나눠 내보내세요.')
  const { w, h, coords } = best
  dimensions(w, h)
  const sheet = blank(w, h)
  const rects = Object.fromEntries(
    images.map(({ path, width, height, data }, i) => {
      const { x, y } = coords[i]
      for (let j = 0; j < height; j++)
        sheet.data.set(data.subarray(j * width * 4, (j + 1) * width * 4), ((j + y) * w + x) * 4)
      return [path, { x, y, w: width, h: height }]
    }),
  )
  const code = `local atlas = { frames = ${luaValue(rects)} }
function atlas:load()
  self.image = love.graphics.newImage("assets/atlas.png")
  self.image:setFilter("nearest", "nearest")
  for _, f in pairs(self.frames) do
    f.quad = love.graphics.newQuad(f.x, f.y, f.w, f.h, self.image:getDimensions())
  end
end
function atlas:draw(path,x,y)
  love.graphics.draw(self.image,self.frames[path].quad,x,y)
end
return atlas
`
  return { 'assets/atlas.png': png(sheet), 'assets/atlas.lua': encode(code) }
}
