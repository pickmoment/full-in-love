import { checkUserPath, type Project } from './model.ts'
import { luaValue } from './kit-utils.ts'

export type Widget = {
  id: string
  type: 'bar' | 'button' | 'panel' | 'text' | 'icon'
  label: string
  x: number
  y: number
  w: number
  h: number
  color: string
  ink: string
  size: number
  value: number
  max: number
  image: string
  border?: number
}
export type Ui = { kind: 'ui'; font: string; widgets: Widget[] }
export type Page = {
  id: string
  speaker: string
  text: string
  portrait: string
  background: string
  sound: string
  duration: number
  motion: 'none' | 'fade' | 'pan'
  next: string
  choices: { label: string; target: string }[]
}
export type Story = { kind: 'story'; font: string; pages: Page[] }
export const categories = {
  character: ['캐릭터', '공격력', '체력', '이동 속도'],
  monster: ['몬스터', '공격력', '체력', '이동 속도'],
  item: ['아이템', '회복량', '가격', '최대 소지량'],
  skill: ['스킬', '위력', '마나 소비', '재사용 시간(초)'],
  quest: ['퀘스트', '목표 수', '보상 금화', '보상 경험치'],
}
export type Category = keyof typeof categories
export type Row = {
  id: string
  name: string
  description: string
  power: number
  cost: number
  amount: number
  image: string
  sound: string
}
export type GameData = { kind: 'data'; category: Category; rows: Row[] }
export type Content = Ui | Story | GameData

export function newWidget(type: Widget['type'], id: string, x = 32, y = 32): Widget {
  return {
    id,
    type,
    x,
    y,
    w: type === 'icon' ? 56 : 176,
    h: type === 'icon' ? 56 : 40,
    color: type === 'bar' ? '#ad4268' : '#364562',
    ink: '#ffffff',
    size: 16,
    label: type === 'icon' || type === 'panel' ? '' : id,
    value: 75,
    max: 100,
    image: '',
  }
}
// The centre of a nine-slice sprite must retain at least one pixel on both axes.
export function widgetSlices(w: Widget, width: number, height: number) {
  const edge = Math.min(w.border ?? 0, Math.floor((Math.min(width, height, w.w, w.h) - 1) / 2))
  if (edge < 1) return []
  const axis = (src: number, dest: number) => [
    { s: 0, size: edge, d: 0, length: edge },
    { s: edge, size: src - 2 * edge, d: edge, length: dest - 2 * edge },
    { s: src - edge, size: edge, d: dest - edge, length: edge },
  ]
  return axis(height, w.h).flatMap((y) =>
    axis(width, w.w).map((x) => ({
      x: x.d,
      y: y.d,
      w: x.length,
      h: y.length,
      viewBox: [x.s, y.s, x.size, y.size].join(' '),
    })),
  )
}
export function newPage(id: string): Page {
  return {
    id,
    speaker: '',
    text: '',
    portrait: '',
    background: '',
    sound: '',
    motion: 'none',
    duration: 0,
    next: '',
    choices: [],
  }
}
export function newRow(id: string): Row {
  return { id, name: id, description: '', power: 1, cost: 0, amount: 1, image: '', sound: '' }
}
export function makeContent(p: Project, kind: Content['kind'], preset?: string): Content {
  const font =
    p.files.find((f) => f.owner !== 'source' && f.path === 'assets/ko.ttf')?.path ??
    p.files.find((f) => f.owner !== 'source' && /\.ttf$/i.test(f.path))?.path ??
    ''
  if (kind === 'ui') {
    const widgets: Widget[] = []
    if (preset === 'menu') {
      widgets.push(
        { ...newWidget('panel', 'card', 188, 56), w: 264, h: 248, color: '#23273a' },
        { ...newWidget('text', 'title', 232, 82), size: 25, label: 'MOONLIGHT' },
        { ...newWidget('button', 'start', 232, 154), label: 'START', color: '#546cbb' },
        { ...newWidget('button', 'options', 232, 210), label: 'OPTIONS' },
      )
    } else if (preset === 'inventory') {
      widgets.push({ ...newWidget('panel', 'bag', 144, 92), w: 352, h: 176, color: '#23273a' })
      for (let i = 0; i < 10; i++)
        widgets.push(newWidget('icon', 'slot' + (i + 1), 164 + 64 * (i % 5), 120 + 64 * Math.floor(i / 5)))
    } else {
      widgets.push(
        { ...newWidget('bar', 'health', 20, 18), label: 'HP', h: 30 },
        { ...newWidget('bar', 'mana', 20, 56), label: 'MP', h: 24, size: 14, color: '#375db6', value: 40 },
        { ...newWidget('text', 'score', 468, 18), label: 'SCORE   0000', w: 152, h: 30, ink: '#ffdf92' },
      )
    }
    return { kind, font, widgets }
  }
  if (kind === 'story') {
    const cut = preset === 'cutscene'
    const pages: Page[] = cut
      ? [
          {
            ...newPage('arrival'),
            text: font ? '마지막 열차가 도착했다.' : 'The last train arrived.',
            motion: 'fade',
            duration: 2.5,
            next: 'dawn',
          },
          {
            ...newPage('dawn'),
            text: font ? '수평선 끝에서 아침이 밝아 온다.' : 'Dawn broke over the horizon.',
            motion: 'pan',
            duration: 3,
          },
        ]
      : [
          {
            ...newPage('start'),
            speaker: font ? '안내원' : 'Guide',
            text: font ? '어디로 갈까요?' : 'Where to?',
            choices: [
              { label: font ? '숲으로' : 'Forest', target: 'forest' },
              { label: font ? '집으로' : 'Home', target: 'home' },
            ],
          },
          { ...newPage('forest'), text: font ? '숲 입구에 도착했다.' : 'At the forest gate.' },
          { ...newPage('home'), text: font ? '집으로 돌아왔다.' : 'Back home.' },
        ]
    return { kind, font, pages }
  }
  const category: Category = preset && Object.hasOwn(categories, preset) ? (preset as Category) : 'monster'
  const samples: Record<Category, [string, string, number, number, number][]> = {
    character: [
      ['knight', '기사', 12, 100, 90],
      ['ranger', '궁수', 16, 70, 120],
    ],
    monster: [
      ['slime', '슬라임', 2, 10, 30],
      ['goblin', '고블린', 8, 30, 60],
    ],
    item: [
      ['potion', '작은 물약', 20, 10, 9],
      ['elixir', '엘릭서', 100, 80, 3],
    ],
    skill: [
      ['spark', '불꽃', 20, 5, 1],
      ['blast', '폭발', 60, 15, 4],
    ],
    quest: [
      ['stars', '별 모으기', 3, 50, 10],
      ['herbs', '약초 찾기', 5, 70, 20],
    ],
  }
  return {
    kind,
    category,
    rows: samples[category].map(([id, name, power, cost, amount]) => ({
      ...newRow(id),
      name,
      power,
      cost,
      amount,
    })),
  }
}

export function contentDependencies(data: Content): string[] {
  const paths =
    data.kind === 'ui'
      ? [data.font, ...data.widgets.map((w) => w.image)]
      : data.kind === 'story'
        ? [data.font, ...data.pages.flatMap((p) => [p.portrait, p.background, p.sound])]
        : data.rows.flatMap((row) => [row.image, row.sound])
  return [...new Set(paths.filter(Boolean))]
}
export const validContentId = (id: string) =>
  typeof id === 'string' && /^[a-zA-Z_][a-zA-Z0-9_-]{0,63}$/.test(id)
function ensure(ok: unknown, label: string): asserts ok {
  if (!ok) throw Error(label + ' 값을 확인하세요.')
}
function range(n: number, min: number, max: number, integer = true) {
  return Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n))
}
function text(s: string, max: number) {
  return typeof s === 'string' && s.length <= max && !s.includes('\0')
}
function link(path: string, type: RegExp) {
  if (path === '') return
  ensure(typeof path === 'string' && type.test(path), '연결한 파일')
  checkUserPath(path)
}
function ids(items: { id: string }[]) {
  ensure(Array.isArray(items) && range(items.length, 1, 512), '항목 수')
  const keys = new Set(items.map((item) => item.id))
  ensure(keys.size === items.length && [...keys].every(validContentId), '중복 또는 잘못된 ID')
  return keys
}
export function validateContent(data: Content): void {
  if (data.kind === 'ui' || data.kind === 'story') link(data.font, /\.ttf$/i)
  switch (data.kind) {
    case 'ui':
      ids(data.widgets)
      for (const w of data.widgets) {
        ensure(['bar', 'button', 'panel', 'text', 'icon'].includes(w.type) && text(w.label, 128), '위젯')
        ensure(
          range(w.x, 0, 639) && range(w.y, 0, 359) && range(w.w, 1, 640 - w.x) && range(w.h, 1, 360 - w.y),
          '위젯 영역',
        )
        ensure(
          [w.color, w.ink].every((v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) &&
            range(w.size, 8, 96),
          '위젯 스타일',
        )
        ensure(range(w.max, 1, 1e9) && range(w.value, 0, w.max, false), '게이지')
        ensure(
          w.border === undefined ||
            (range(w.border, 0, 179) && (!w.border || w.type === 'button' || w.type === 'panel')),
          '9분할 테두리',
        )
        link(w.image, /\.png$/i)
      }
      break
    case 'story': {
      const keys = ids(data.pages)
      const target = (s: string) => s === '' || keys.has(s)
      for (const p of data.pages) {
        ensure(text(p.speaker, 64) && text(p.text, 1024) && target(p.next), '대사와 다음 장면')
        ensure(range(p.duration, 0, 600, false) && ['none', 'fade', 'pan'].includes(p.motion), '연출')
        ensure(
          Array.isArray(p.choices) &&
            p.choices.length <= 4 &&
            p.choices.every((c) => text(c.label, 80) && target(c.target)),
          '선택지',
        )
        link(p.portrait, /\.png$/i)
        link(p.background, /\.png$/i)
        link(p.sound, /\.(wav|ogg)$/i)
      }
      break
    }
    case 'data':
      ensure(typeof data.category === 'string' && Object.hasOwn(categories, data.category), '분류')
      ids(data.rows)
      for (const row of data.rows) {
        ensure(text(row.name, 80) && text(row.description, 1024), '이름과 설명')
        ensure(
          [row.power, row.cost, row.amount].every((v) => range(v, 0, 1e9, false)),
          '능력치',
        )
        link(row.image, /\.png$/i)
        link(row.sound, /\.(wav|ogg)$/i)
      }
      break
    default:
      throw Error('지원하지 않는 콘텐츠입니다.')
  }
}

// Runtime state stays out of the editable data. Reuse decoded files across entries.
const pictures = `
local images = {}
local function image(path)
  if path == "" then return end
  if not images[path] then
    images[path] = love.graphics.newImage(path)
    images[path]:setFilter("nearest", "nearest")
  end
  return images[path]
end
`
const sounds = `
local sounds = {}
local function play(path)
  if path == "" then return end
  if not sounds[path] then
    sounds[path] = love.audio.newSource(path, path:lower():match("%.ogg$") and "stream" or "static")
  end
  local sound = sounds[path]
  sound:stop()
  sound:play()
  return sound
end
`
const fonts = `
local fonts = {}
local function font(size)
  if not fonts[size] then
    fonts[size] = M.font ~= "" and love.graphics.newFont(M.font, size) or love.graphics.newFont(size)
  end
  return fonts[size]
end
`

const uiLua = `
local function tint(hex)
  love.graphics.setColor(tonumber(hex:sub(2,3),16)/255, tonumber(hex:sub(4,5),16)/255, tonumber(hex:sub(6,7),16)/255, 1)
end

local function nineSlice(w,img)
  if not img or not w.border or w.border == 0 then return end
  local sw, sh = img:getWidth(), img:getHeight()
  local edge = math.min(w.border, math.floor((math.min(sw,sh,w.w,w.h)-1)/2))
  if edge < 1 then return end
  local function axis(src,dst)
    return {0,edge,src-edge,src}, {0,edge,dst-edge,dst}
  end
  local sx, dx = axis(sw,w.w)
  local sy, dy = axis(sh,w.h)
  local parts = {}
  for j=1,3 do
    for i=1,3 do
      local width, height = sx[i+1]-sx[i], sy[j+1]-sy[j]
      parts[#parts+1] = {
        quad=love.graphics.newQuad(sx[i],sy[j],width,height,sw,sh),
        x=dx[i], y=dy[j], scaleX=(dx[i+1]-dx[i])/width, scaleY=(dy[j+1]-dy[j])/height
      }
    end
  end
  return parts
end

function M:load()
  self.byId = {}
  for _, w in ipairs(self.widgets) do
    self.byId[w.id] = w
    w.parts = nineSlice(w,image(w.image))
    font(w.size)
  end
end

function M:setValue(id, value)
  local w = self.byId[id]
  if not w then return false end
  if w.type == "bar" then
    w.value = math.max(0, math.min(w.max, value))
  else
    w.label = tostring(value)
  end
  return true
end

function M:hit(x, y)
  for i = #self.widgets, 1, -1 do
    local w = self.widgets[i]
    if (w.type == "button" or w.type == "icon") and
       x >= w.x and x < w.x + w.w and y >= w.y and y < w.y + w.h then return w.id end
  end
end

function M:draw()
  local g = love.graphics
  g.push("all")
  for _, w in ipairs(self.widgets) do
    local x, y, width, height = w.x, w.y, w.w, w.h
    if w.type ~= "text" then
      tint(w.color)
      if w.type == "bar" then
        g.setColor(0.09, 0.1, 0.17, 1)
        g.rectangle("fill", x,y,width,height,5,5)
        tint(w.color)
        width = width * w.value / w.max
      end
      if width > 0 then g.rectangle("fill",x,y,width,height,5,5) end
    end
    local img = image(w.image)
    if img then
      g.setColor(1,1,1,1)
      if w.parts then
        for _, part in ipairs(w.parts) do
          g.draw(img,part.quad,x+part.x,y+part.y,0,part.scaleX,part.scaleY)
        end
      else
        g.draw(img,x,y,0,w.w/img:getWidth(),height/img:getHeight())
      end
    end
    tint(w.ink)
    local f = font(w.size)
    g.setFont(f)
    local label = w.label
    if w.type == "bar" then label = label .. " " .. w.value .. " / " .. w.max end
    local scale = math.min(1, w.w / math.max(1, f:getWidth(label)), height / f:getHeight())
    g.print(label, x+(w.w-f:getWidth(label)*scale)/2, y+(height-f:getHeight()*scale)/2, 0, scale, scale)
  end
  g.pop()
end
`
const storyLua = `
function M:start(id)
  if self.audio then self.audio:stop() end
  self.current = self.byId[id or self.pages[1].id]
  self.time = 0
  self.audio = self.current and play(self.current.sound)
  return self.current
end

function M:load()
  self.byId = {}
  for _, page in ipairs(self.pages) do self.byId[page.id] = page end
  self:start()
end

function M:advance(choice)
  local page = self.current
  if not page then return end
  if #page.choices == 0 then return self:start(page.next) end
  local option = page.choices[choice or 1]
  if option then return self:start(option.target) end
end

function M:update(dt)
  local page = self.current
  if not page then return end
  self.time = self.time + dt
  if #page.choices == 0 and page.duration > 0 and self.time >= page.duration then
    self:advance()
  end
end

function M:draw()
  local page = self.current
  if not page then return end
  local g = love.graphics
  g.push("all")
  local alpha = page.motion == "fade" and math.min(1, self.time/0.45) or 1
  local pan = page.motion == "pan" and math.min(1, self.time/(page.duration>0 and page.duration or 3)) or 0
  local bg = image(page.background)
  if bg then
    g.setColor(1,1,1,alpha)
    local width = page.motion == "pan" and 704 or 640
    g.draw(bg,-64*pan,0,0,width/bg:getWidth(),360/bg:getHeight())
  end
  local portrait = image(page.portrait)
  if portrait then
    g.setColor(1,1,1,alpha)
    local scale = math.min(144/portrait:getWidth(),144/portrait:getHeight())
    g.draw(portrait,24,208-portrait:getHeight()*scale,0,scale,scale)
  end
  local body = font(17)
  local _, lines = body:getWrap(page.text,576)
  local textHeight = math.max(1, #lines * body:getHeight() * body:getLineHeight())
  local bottom = #page.choices > 0 and 292 or 338
  local top = math.max(12, math.min(208, bottom - textHeight - 36))
  local fit = math.min(1, (bottom-top-36)/textHeight)
  local function label(text,x,y,width)
    local scale = math.min(1, width/math.max(1,font(15):getWidth(text)), 22/font(15):getHeight())
    g.setFont(font(15))
    g.print(text,x,y,0,scale,scale)
  end
  g.setColor(0.07,0.08,0.15,0.94*alpha)
  g.rectangle("fill",16,top,608,348-top,10,10)
  g.setColor(0.52,0.89,0.75,alpha)
  label(page.speaker,32,top+10,576)
  g.setColor(1,1,1,alpha)
  g.setFont(body)
  g.printf(page.text,32,top+36,576,"left",0,fit,fit)
  for i, choice in ipairs(page.choices) do
    local x = 32 + ((i-1)%2)*292
    local y = 296 + math.floor((i-1)/2)*23
    g.setColor(1,0.74,0.8,alpha)
    label(i .. ". " .. choice.label,x,y,280)
  end
  g.pop()
end
`
const dataLua = `
function M:load()
  self.byId = {}
  for _, row in ipairs(self.rows) do self.byId[row.id] = row end
end

function M:get(id)
  return self.byId[id]
end

function M:draw(id, x, y)
  local row = self:get(id)
  local img = row and image(row.image)
  if not img then return end
  love.graphics.draw(img, x, y)
end

function M:play(id)
  local row = self:get(id)
  if row then return play(row.sound) end
end
`
export function contentLua(data: Content): string {
  validateContent(data)
  const runtime =
    data.kind === 'ui' ? fonts + uiLua : data.kind === 'story' ? fonts + sounds + storyLua : sounds + dataLua
  return (
    '-- Full in Love · ' +
    data.kind +
    '\nlocal M = ' +
    luaValue(data) +
    '\n' +
    pictures +
    runtime +
    '\nreturn M\n'
  )
}
