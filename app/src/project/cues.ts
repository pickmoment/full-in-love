import { checkUserPath } from './model.ts'
import { luaValue } from './kit-utils.ts'

export type Cue = {
  kind: 'cue'
  key: string
  text: string
  sound: string
  effect: string
  x: number
  y: number
}
export type Light = { kind: 'light'; x: number; y: number; radius: number; strength: number; color: string }
export const triggerKeys = {
  space: '스페이스',
  return: 'Enter',
  z: 'Z',
  x: 'X',
  manual: '게임 코드에서 호출',
}
function position(d: Light | Cue) {
  if (![d.x, d.y].every(Number.isFinite) || d.x < 0 || d.y < 0 || d.x > 640 || d.y > 360)
    throw Error('위치를 640×360 화면 안에 지정하세요.')
}
export function validateCue(d: Cue) {
  position(d)
  if (
    typeof d.key !== 'string' ||
    !Object.hasOwn(triggerKeys, d.key) ||
    typeof d.text !== 'string' ||
    d.text.length > 100 ||
    typeof d.sound !== 'string' ||
    typeof d.effect !== 'string'
  )
    throw Error('이벤트 설정 오류')
  if (d.sound) {
    checkUserPath(d.sound)
    if (!/\.(wav|ogg)$/i.test(d.sound)) throw Error('잘못된 이벤트 음원')
  }
  if (d.effect) {
    checkUserPath(d.effect)
    if (!/^[^.]+\.lua$/.test(d.effect)) throw Error('잘못된 효과 모듈')
  }
}
export function validateLight(d: Light) {
  position(d)
  if (
    typeof d.color !== 'string' ||
    !/^#[a-f0-9]{6}$/i.test(d.color) ||
    !Number.isFinite(d.radius) ||
    d.radius < 1 ||
    d.radius > 800 ||
    !Number.isFinite(d.strength) ||
    d.strength < 0 ||
    d.strength > 100
  )
    throw Error('조명 설정 오류')
}
export function cueLua(d: Cue) {
  const fx = d.effect
    .slice(0, -4)
    .replace(/\/init$/, '')
    .replaceAll('/', '.')
  return `local cue = {text=${luaValue(d.text)}, key=${luaValue(d.key)}, x=${d.x}, y=${d.y}, age=1}
function cue:load()
  ${d.sound ? 'self.sound = love.audio.newSource(' + luaValue(d.sound) + ', "static")' : ''}
  ${d.effect ? 'self.fx = require(' + luaValue(fx) + ')\n  self.fx:load()' : ''}
end
function cue:play(x,y)
  self.px,self.py,self.age = x or self.x,y or self.y,0
  if self.sound then self.sound:stop() self.sound:play() end
  if self.fx then self.fx:play(self.px,self.py) end
end
function cue:update(dt)
  self.age = self.age + dt
  if self.fx then self.fx:update(dt) end
end
function cue:draw()
  if self.fx then self.fx:draw() end
  if self.age >= 1 then return end
  love.graphics.push("all")
  love.graphics.setColor(1,0.92,0.54,1-self.age)
  love.graphics.printf(self.text,self.px-160,self.py-35*self.age,320,"center")
  love.graphics.pop()
end
return cue
`
}

export function lightLua(d: Light) {
  const rgb = [1, 3, 5].map((i) => parseInt(d.color.slice(i, i + 2), 16) / 255)
  return `local light = { x=${d.x}, y=${d.y}, radius=${d.radius}, strength=${d.strength / 100} }
function light:load()
  local ok, shader = pcall(love.graphics.newShader, [[
    extern vec2 center;
    extern float radius;
    vec4 effect(vec4 color, Image tex, vec2 uv, vec2 pos) {
      return vec4(color.rgb, color.a * smoothstep(0.0, radius, distance(pos,center)));
    }
  ]])
  if ok then self.shader = shader end
end
function light:draw()
  local g = love.graphics
  g.push("all")
  local w,h = g.getDimensions()
  if self.shader then
    self.shader:send("center",{self.x,self.y})
    self.shader:send("radius",self.radius)
    g.setShader(self.shader)
  end
  g.setColor(${rgb.join(',')}, self.shader and self.strength or self.strength*0.35)
  g.rectangle("fill",0,0,w,h)
  g.pop()
end
return light
`
}
