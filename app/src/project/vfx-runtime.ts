import { duration, layer, rgb, tones, type Layer } from './vfx.ts'
import type { Spark } from './effects.ts'

// A single normalized outline for each shape in both Canvas and LÖVE.
function points(count: number, fn: (i: number) => number[]) {
  return Array.from({ length: count }, (_, i) => fn(i))
    .flat()
    .map((n) => Number(n.toFixed(5)))
}
function radial(count: number, inner: number) {
  return points(count * 2, (i) => {
    const a = (Math.PI * i) / count - Math.PI / 2,
      r = i % 2 ? inner : 0.5
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
}
export const outlines: Record<string, number[]> = {
  spark: radial(4, 0.15),
  star: radial(5, 0.235),
  diamond: [0, -0.5, 0.29, 0, 0, 0.5, -0.29, 0],
  square: [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5],
  ray: [-0.5, 0, 0.22, -0.064, 0.5, 0, 0.22, 0.064],
  heart: points(28, (i) => {
    const a = (i * Math.PI) / 14
    return [
      Math.sin(a) ** 3 / 2,
      -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 33,
    ]
  }),
  arc: points(34, (i) => {
    const a = ((i <= 16 ? i : 33 - i) - 8) * 0.17
    return [0.5 * Math.cos(a) - (i <= 16 ? 0 : 0.095 * Math.cos(a)), 0.5 * Math.sin(a)]
  }),
  bolt: [
    0, 0, -0.09, -0.29, -0.025, -0.25, -0.15, -0.72, -0.035, -0.63, -0.03, -1, 0.04, -0.55, -0.066, -0.63,
    0.05, -0.19, -0.03, -0.23,
  ],
  glyph: radial(6, 0.29),
}
function table(v: unknown): string {
  if (Array.isArray(v)) return '{' + v.map(table).join(',') + '}'
  if (v && typeof v === 'object')
    return (
      '{' +
      Object.entries(v)
        .map(([k, x]) => '[' + JSON.stringify(k) + ']=' + table(x))
        .join(',') +
      '}'
    )
  return JSON.stringify(v)
}
export function vfxLua(doc: Spark, layers: Layer[]) {
  const fields = Object.keys(layer('dot')) as (keyof Layer)[]
  const active = layers.filter((l) => l.enabled)
  // Literal file references let the editor find missing assets and navigate to a dependency.
  const loaders = active
    .map((l, i) => {
      const target = 'fx.layers[' + (i + 1) + '].loadAsset = function() return '
      if (l.shape === 'sound' && !Object.hasOwn(tones, l.sound))
        return target + 'love.audio.newSource(' + table(l.sound) + ',"static") end'
      if (l.shape === 'sprite' && l.sprite) {
        const data = l.animation
          ? ', require(' + table(l.sprite.slice(0, -4).replaceAll('/', '.') + '_frames') + ')'
          : ''
        return target + 'love.graphics.newImage(' + table(l.sprite) + ')' + data + ' end'
      }
      return ''
    })
    .filter(Boolean)
    .join('\n')
  const config = active.map((l) => ({
    ...Object.fromEntries(fields.filter((k) => k !== 'name').map((k) => [k, l[k]])),
    c: rgb(l.color),
    finish: rgb(l.endColor),
  }))
  return (
    `-- Full in Love · layered effects
local fx = {
  colorRGBA = { ${doc.colorRGBA.join(', ')} },
  count = ${doc.count}, speedPxPerSec = ${doc.speedPxPerSec}, lifetimeSec = ${doc.lifetimeSec},
  texturePath = ${JSON.stringify(doc.path)},
  layers = ${table(config)}, loop = ${!!doc.loop}, duration = ${duration(layers)},
  bursts = {}, motion = 1
}
${loaders}
local shapes = ${table(outlines)}
` + runtime
  )
}
const runtime = `
local g,cos,sin,pi = love.graphics,math.cos,math.sin,math.pi
local triangles={}
for name,points in pairs(shapes) do
  if name~="glyph" then triangles[name]=love.math.triangulate(points) end
end
local function source(l)
  if l.loadAsset then return l.loadAsset() end
  local n=math.floor(22050*l.life)
  local data=love.sound.newSoundData(n,22050,16,1)
  for i=0,n-1 do
    local t,u=i/22050,i/n
    local noise=2*((i*7919+i*i*17)%65521)/65521-1
    local v
    if l.sound=="ping" then v=.64*sin(2*pi*880*t)+.26*sin(2*pi*1320*t)
    elseif l.sound=="slash" then v=noise*sin(pi*u)
    elseif l.sound=="hit" then v=.5*noise+.48*sin(2*pi*t*(240-110*u))
    else v=.42*noise+.56*sin(2*pi*t*(103-47*u)) end
    data:setSample(i,v*(1-u)^2*math.min(1,t*400))
  end
  local audio=love.audio
  return audio.newSource(data)
end
local function prepare(l)
  if l.shape=="sprite" and l.sprite~="" then
    local anim
    l.image,anim=l.loadAsset()
    l.w,l.h=l.image:getDimensions()
    if l.animation then
      l.clip=anim.clips.walk
      l.sample=anim.sample
      l.quads={}
      for i,f in ipairs(anim.frames) do
        l.quads[i]=g.newQuad(f.x,f.y,f.w,f.h,l.w,l.h)
      end
      l.w,l.h=anim.frames[1].w,anim.frames[1].h
    end
  elseif l.shape=="sound" then
    l.source=source(l)
    l.source:setVolume(l.strength)
  end
end
function fx:load()
  if self.loaded then return end
  for _,l in ipairs(self.layers) do prepare(l) end
  self.loaded=true
end
function fx:stop()
  self.bursts={}
  for _,l in ipairs(self.layers) do if l.source then l.source:stop() end end
end
fx.reset=fx.stop
local function cues(f,b,prev)
  for _,l in ipairs(f.layers) do
    if l.source then
      if prev<l.start and b.age>=l.start then
        l.source:stop()
        if b.age<l.start+l.life then l.source:play() l.owner=b end
      end
      if l.owner==b and b.age>=l.start+l.life then l.source:stop() l.owner=nil end
    end
  end
end
function fx:play(x,y)
  self:load()
  if self.loop then self:stop() end
  if #self.bursts>=4 then
    local removed=table.remove(self.bursts,1)
    for _,l in ipairs(self.layers) do if l.owner==removed then l.source:stop() l.owner=nil end end
  end
  local b={x=x or 320,y=y or 180,age=0,elapsed=0}
  table.insert(self.bursts,b)
  cues(self,b,-1)
end
function fx:update(dt)
  local speed=1
  for i=#self.bursts,1,-1 do
    local b=self.bursts[i]
    local prev=b.age
    b.elapsed=b.elapsed+dt
    b.age=b.age+dt
    if self.loop and b.age>=self.duration then b.age=b.age%self.duration prev=-1 end
    cues(self,b,prev)
    for _,l in ipairs(self.layers) do
      if l.shape=="slow" and b.age>=l.start and b.age<l.start+l.life then speed=math.min(speed,1-l.strength) end
    end
    if b.age>=self.duration then table.remove(self.bursts,i) end
  end
  return dt*speed
end
function fx:beginScene(width,height)
  g.push("all")
  self.inside=true
  local x,y,z=0,0,1
  for _,b in ipairs(self.bursts) do
    for _,l in ipairs(self.layers) do
      local t=b.age-l.start
      if t>=0 and t<l.life then
        local a=l.strength*(1-t/l.life)*self.motion
        if l.shape=="shake" then x=x+sin(123*t)*a*18 y=y+sin(173*t)*a*14
        elseif l.shape=="zoom" then z=z+a*.42 end
      end
    end
  end
  local w,h=g.getDimensions()
  w,h=width or w,height or h
  self.w,self.h=w,h
  g.translate(x+w*(1-z)/2,y+h*(1-z)/2)
  g.scale(z,z)
end
local function picture(l,t,u,s,alpha)
  local shape=l.shape
  local r=l.c[1]+(l.finish[1]-l.c[1])*u
  local green=l.c[2]+(l.finish[2]-l.c[2])*u
  local blue=l.c[3]+(l.finish[3]-l.c[3])*u
  if shape=="sprite" then r,green,blue=1,1,1 end
  g.setColor(r,green,blue,alpha)
  if shape=="glow" or shape=="smoke" then
    local n=shape=="glow" and 10 or 4
    for j=n,1,-1 do
      g.setColor(r,green,blue,alpha*(1-j/(n+1))*.42)
      g.circle("fill",0,0,s*.5*j/n,20)
    end
  elseif shape=="dot" then g.circle("fill",0,0,s*.5,16)
  elseif shape=="ring" or shape=="glyph" then
    g.setLineWidth(math.max(1,s*.018))
    g.circle("line",0,0,s*.5,48)
    if shape=="glyph" then
      g.circle("line",0,0,s*.42,48)
      g.scale(s,s)
      g.setLineWidth(.012)
      g.polygon("line",shapes.glyph)
    end
  elseif shape=="sprite" and l.image then
    local scale=s/math.max(l.w,l.h)
    if l.clip then
      local frame=math.floor(t*l.clip.fps)
      local i=l.sample and l.sample(l.clip,t) or (l.clip.loop and frame%#l.quads+1 or math.min(frame+1,#l.quads))
      g.draw(l.image,l.quads[i],0,0,0,scale,scale,l.w/2,l.h/2)
    else g.draw(l.image,0,0,0,scale,scale,l.w/2,l.h/2) end
  elseif triangles[shape] then
    g.scale(s,s)
    for _,tri in ipairs(triangles[shape]) do g.polygon("fill",tri) end
  end
end
local function paint(f,b,l)
  local age=(f.loop and l.emit>0 and b.elapsed or b.age)-l.start
  if age<0 or l.shape=="sound" or l.shape=="zoom" or l.shape=="shake" or l.shape=="slow" then return end
  if l.shape=="flash" then
    if age<l.life then
      local u=age/l.life
      local function c(i) return l.c[i]+(l.finish[i]-l.c[i])*u end
      g.setBlendMode("alpha")
      g.setColor(c(1),c(2),c(3),(l.opacity+(l.endOpacity-l.opacity)*u)*f.motion)
      g.rectangle("fill",0,0,f.w,f.h)
    end
    return
  end
  g.setBlendMode(l.add and "add" or "alpha")
  for i=0,l.count-1 do
    local k=1-l.variation*((i*73+17)%101)/101
    for j=l.trail,0,-1 do
      local time=age-j*.022
      local t=time-l.emit*i/l.count
      if f.loop and l.emit>0 then t=t%l.emit end
      if time>=0 and t>=0 and t<l.life then
        local u=t/l.life
        local a=math.rad(l.angle+l.spread*((i+.5)/l.count-.5)+l.orbit*t)
        local d=(l.speed*k+.5*l.accel*t)*t
        local x=b.x+l.x+l.width*(((i*137+41)%521)/521-.5)+cos(a)*d
        local y=b.y+l.y+sin(a)*d+.5*l.gravity*t*t
        local s=(l.size+(l.endSize-l.size)*u)*k
        if s>.01 then
          g.push()
          g.translate(x,y)
          g.rotate(a+math.rad(l.spin*t))
          picture(l,t,u,s,(l.opacity+(l.endOpacity-l.opacity)*u)*(.54^j))
          g.pop()
        end
      end
    end
  end
end
function fx:draw()
  if not self.inside then self:beginScene() end
  for _,b in ipairs(self.bursts) do
    for _,l in ipairs(self.layers) do if l.shape~="flash" then paint(self,b,l) end end
  end
  g.pop()
  self.inside=false
  g.push("all")
  for _,b in ipairs(self.bursts) do
    for _,l in ipairs(self.layers) do if l.shape=="flash" then paint(self,b,l) end end
  end
  g.pop()
end
return fx
`
