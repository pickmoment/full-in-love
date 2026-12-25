import { groupFor, readStrip, scene, sourceFiles, type Item } from './art.ts'
import { checkUserPath, type Project } from './model.ts'
import { raster, type Point } from './png.ts'
import { luaValue } from './kit-utils.ts'

export const cell = 20
export const view = { width: 640, height: 360 }
export const limits = { minCols: 32, minRows: 18, maxCols: 160, maxRows: 120 }
export type Tile = { path: string; column: number; row: number; size: number }
export type Placement = Pick<Item, 'role' | 'x' | 'y' | 'pivotX' | 'pivotY' | 'scale'> & {
  path: string
  // Older maps store only the frame count for first-cell placements.
  frames: number
  animated?: boolean
}
export type World = {
  cols: number
  rows: number
  seed: number
  preset: 'world' | 'dungeon' | 'blank'
  terrain: string[]
  blocked: string[]
  start: Point
  camera: Point
  tiles: Tile[]
  objects: Placement[]
  exits: (Point & { target: string; destination?: string; arrival?: Point })[]
}
type Stamp = [number, number, number, number, string]
type Swatch = { id: string; name: string; color: string; wall: boolean; marks: Stamp[] }
export const palette: Swatch[] = [
  { id: 'empty', name: '투명', color: '#252535', wall: false, marks: [] },
  {
    id: 'grass',
    name: '풀밭',
    color: '#69aa75',
    wall: false,
    marks: [
      [4, 12, 2, 3, '#539461'],
      [7, 11, 2, 2, '#a4cf81'],
    ],
  },
  {
    id: 'sand',
    name: '흙길',
    color: '#ebc387',
    wall: false,
    marks: [
      [13, 5, 3, 2, '#d9a96e'],
      [5, 14, 3, 1, '#f9dfae'],
    ],
  },
  {
    id: 'water',
    name: '물',
    color: '#4384b4',
    wall: true,
    marks: [
      [2, 6, 7, 2, '#67accd'],
      [9, 4, 3, 2, '#67accd'],
      [12, 15, 5, 1, '#3475a6'],
    ],
  },
  {
    id: 'forest',
    name: '숲',
    color: '#69aa75',
    wall: true,
    marks: [
      [8, 13, 4, 6, '#765344'],
      [2, 8, 16, 7, '#286450'],
      [5, 4, 10, 9, '#35785a'],
      [7, 1, 6, 7, '#459263'],
      [8, 3, 3, 2, '#81b86b'],
    ],
  },
  {
    id: 'rock',
    name: '바위',
    color: '#69aa75',
    wall: true,
    marks: [
      [2, 9, 16, 8, '#4b6364'],
      [4, 5, 12, 9, '#78848a'],
      [6, 4, 7, 3, '#abbcc0'],
    ],
  },
  {
    id: 'floor',
    name: '돌길',
    color: '#77738a',
    wall: false,
    marks: [
      [0, 18, 20, 2, '#656376'],
      [0, 0, 1, 18, '#656376'],
      [3, 2, 11, 1, '#918da4'],
    ],
  },
  {
    id: 'wall',
    name: '벽',
    color: '#312f48',
    wall: true,
    marks: [
      [1, 1, 18, 13, '#534d69'],
      [1, 1, 18, 3, '#696081'],
      [0, 8, 20, 2, '#373148'],
      [8, 1, 2, 7, '#373148'],
    ],
  },
]

export function cameraAt(d: Pick<World, 'cols' | 'rows'>, x: number, y: number): Point {
  return {
    x: Math.max(0, Math.min(Math.round(x - view.width / 2), d.cols * cell - view.width)),
    y: Math.max(0, Math.min(Math.round(y - view.height / 2), d.rows * cell - view.height)),
  }
}

export function terrainFor(cols: number, rows: number, seed: number, preset: string) {
  let state = seed
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const midX = Math.floor(cols / 2),
    midY = Math.floor(rows / 2)
  const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0))
  let spawn = { x: midX, y: midY }
  if (preset === 'dungeon') {
    grid.forEach((row) => row.fill(7))
    // Each new chamber is linked to the previous one using an L-shaped corridor.
    let last = spawn
    for (let i = 0; i < Math.ceil((cols * rows) / 110); i++) {
      const x = 4 + Math.floor(random() * (cols - 8)),
        y = 4 + Math.floor(random() * (rows - 8))
      if (!i) spawn = { x, y }
      const w = 2 + Math.floor(random() * 2),
        h = 1 + Math.floor(random() * 3)
      for (let j = y - h; j <= y + h; j++) grid[j].fill(6, x - w, x + w + 1)
      if (i) {
        grid[last.y].fill(6, Math.min(last.x, x), Math.max(last.x, x) + 1)
        for (let j = Math.min(last.y, y); j <= Math.max(last.y, y); j++) grid[j][x] = 6
      }
      last = { x, y }
    }
  } else if (preset === 'world') {
    const phase = random() * Math.PI * 2
    for (let y = 0; y < rows; y++) {
      const river = Math.floor(cols * 0.28 + Math.sin(y * 0.38 + phase) * cols * 0.07)
      for (let x = 0; x < cols; x++) {
        const dist = Math.hypot((x - midX) / (cols * 0.49), (y - midY) / (rows * 0.49)) + random() * 0.08
        const roll = random()
        grid[y][x] =
          dist > 1
            ? 3
            : dist > 0.91
              ? 2
              : Math.abs(y - midY) <= 1 || x === midX
                ? 2
                : Math.abs(x - river) < 2
                  ? 3
                  : roll < 0.19
                    ? 4
                    : roll < 0.25
                      ? 5
                      : 1
      }
    }
  }
  const start = { x: spawn.x * cell + cell / 2, y: spawn.y * cell + cell / 2 }
  return {
    cols,
    rows,
    seed,
    preset: (preset === 'world' || preset === 'dungeon' ? preset : 'blank') as World['preset'],
    start,
    camera: cameraAt({ cols, rows }, start.x, start.y),
    terrain: grid.map((row) => row.join('')),
    blocked: grid.map((row) => row.map((t) => Number(palette[t].wall)).join('')),
  }
}

export function spriteInfo(p: Project, path: string) {
  const group = groupFor(p, path)
  if (group) {
    const d = readStrip(group, sourceFiles(p, group), false)
    return { width: d.w, height: d.h, frames: d.frames.length, animated: d.kind === 'animation' }
  }
  const f = p.files.find((f) => f.path === path && f.owner !== 'source')
  if (!f) return
  const { width, height } = raster(f.data)
  return { width, height, frames: 1, animated: false }
}

export function makeWorld(p: Project, preset = 'world'): World {
  const legacy = preset === 'scene'
  const objects: Placement[] = legacy
    ? scene(p).items.map(({ assetId, lastPath, role, x, y, pivotX, pivotY, scale }) => {
        const path = p.files.find((f) => f.id === assetId)?.path ?? lastPath
        const info = groupFor(p, path) ? spriteInfo(p, path) : undefined
        return {
          path,
          role,
          x,
          y,
          pivotX,
          pivotY,
          scale,
          frames: info?.frames ?? 1,
          animated: info?.animated ?? false,
        }
      })
    : []
  return {
    ...terrainFor(legacy ? 32 : 48, legacy ? 18 : 27, 42, preset),
    objects,
    exits: [],
    tiles: palette.map(() => ({ path: '', column: 0, row: 0, size: 16 })),
  }
}

export function validateWorld(d: World) {
  const int = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
  const point = (p: Point) => int(p.x, 0, d.cols * cell - 1) && int(p.y, 0, d.rows * cell - 1)
  const png = (s: string) => {
    if (typeof s !== 'string' || !s.toLowerCase().endsWith('.png')) return false
    checkUserPath(s)
    return true
  }
  const rows = (r: string[], pattern: RegExp) =>
    Array.isArray(r) &&
    r.length === d.rows &&
    r.every((s) => typeof s === 'string' && s.length === d.cols && pattern.test(s))
  if (
    !int(d.cols, limits.minCols, limits.maxCols) ||
    !int(d.rows, limits.minRows, limits.maxRows) ||
    !int(d.seed, 0, 999999) ||
    !['world', 'dungeon', 'blank'].includes(d.preset) ||
    !rows(d.terrain, /^[0-7]+$/) ||
    !rows(d.blocked, /^[01]+$/) ||
    !point(d.start) ||
    !point(d.camera) ||
    d.camera.x > d.cols * cell - view.width ||
    d.camera.y > d.rows * cell - view.height ||
    !Array.isArray(d.tiles) ||
    d.tiles.length !== palette.length ||
    !d.tiles.every(
      (t) =>
        (t.path === '' || png(t.path)) &&
        int(t.column, 0, 8191) &&
        int(t.row, 0, 8191) &&
        int(t.size, 1, 8192),
    ) ||
    !Array.isArray(d.objects) ||
    !d.objects.every(
      (o) =>
        png(o.path) &&
        ['background', 'character'].includes(o.role) &&
        [o.x, o.y, o.pivotX, o.pivotY, o.scale].every(Number.isFinite) &&
        o.scale > 0 &&
        int(o.frames, 1, 8192) &&
        (o.animated === undefined || typeof o.animated === 'boolean') &&
        (!o.animated || !o.path.slice(0, -4).includes('.')),
    ) ||
    !Array.isArray(d.exits) ||
    !d.exits.every((e) => {
      if (!point(e) || typeof e.target !== 'string' || e.target.length > 128) return false
      if (e.destination === undefined) return e.arrival === undefined
      if (typeof e.destination !== 'string' || !/^[^.]+\.lua$/.test(e.destination)) return false
      checkUserPath(e.destination)
      return (
        e.arrival === undefined ||
        (!!e.arrival &&
          int(e.arrival.x, 0, limits.maxCols * cell - 1) &&
          int(e.arrival.y, 0, limits.maxRows * cell - 1))
      )
    })
  )
    throw Error('월드 크기, 지형, 충돌 또는 배치 데이터를 확인하세요.')
}

export type Brush = 'paint' | 'fill' | 'block' | 'clear'
export function paintWorld(d: World, mode: Brush, id: number, x: number, y: number, from = { x, y }): World {
  if (x < 0 || x >= d.cols || y < 0 || y >= d.rows) return d
  const terrain = d.terrain.slice(),
    blocked = d.blocked.slice()
  const tile = String(id),
    setTile = mode === 'paint' || mode === 'fill'
  const wall = setTile ? String(Number(palette[id].wall)) : mode === 'block' ? '1' : '0'
  let changed = false
  function put(i: number, j: number) {
    if (setTile && terrain[j][i] !== tile) {
      terrain[j] = terrain[j].slice(0, i) + tile + terrain[j].slice(i + 1)
      changed = true
    }
    if (blocked[j][i] !== wall) {
      blocked[j] = blocked[j].slice(0, i) + wall + blocked[j].slice(i + 1)
      changed = true
    }
  }
  if (mode === 'fill') {
    const target = terrain[y][x]
    if (tile === target) return d
    const queue = [y * d.cols + x]
    while (queue.length) {
      const k = queue.pop()!,
        i = k % d.cols,
        j = Math.floor(k / d.cols)
      if (terrain[j]?.[i] !== target) continue
      put(i, j)
      if (i > 0) queue.push(k - 1)
      if (i < d.cols - 1) queue.push(k + 1)
      queue.push(k - d.cols, k + d.cols)
    }
  } else {
    const steps = Math.max(Math.abs(x - from.x), Math.abs(y - from.y), 1)
    for (let k = 0; k <= steps; k++)
      put(Math.round(from.x + ((x - from.x) * k) / steps), Math.round(from.y + ((y - from.y) * k) / steps))
  }
  return changed ? { ...d, terrain, blocked } : d
}

function rgba(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
}
function framePath(path: string) {
  return path.slice(0, -4) + '_frames.lua'
}
export function worldLua(data: World): string {
  validateWorld(data)
  const colors = palette.map((p) => ({
    id: p.id,
    color: rgba(p.color),
    marks: p.marks.map(([x, y, w, h, c]) => [x, y, w, h, rgba(c)]),
  }))
  const animations = [...new Set(data.objects.filter((o) => o.animated).map((o) => o.path))]
    .map(
      (path) =>
        '    [' +
        luaValue(path) +
        '] = require(' +
        luaValue(framePath(path).slice(0, -4).replaceAll('/', '.')) +
        '),',
    )
    .join('\n')
  return `-- Coordinates are world pixels. Terrain and collision each use one byte per cell.
local world = ${luaValue(data)}
local palette = ${luaValue(colors)}
local cell, width, height = ${cell}, ${view.width}, ${view.height}

function world:load()
  local cache = {}
  local function image(path)
    if path == "" or not love.filesystem.getInfo(path) then return end
    if not cache[path] then
      cache[path] = love.graphics.newImage(path)
      cache[path]:setFilter("nearest", "nearest")
    end
    return cache[path]
  end
  for _, tile in ipairs(self.tiles) do
    tile.image = image(tile.path)
    if tile.image then
      local w, h = tile.image:getDimensions()
      local x, y = tile.column * tile.size, tile.row * tile.size
      if x + tile.size <= w and y + tile.size <= h then
        tile.quad = love.graphics.newQuad(x, y, tile.size, tile.size, w, h)
      else
        tile.image = nil
      end
    end
  end
  local strips = {
${animations}
  }
  self.elapsed = 0
  self.animations = {}
  for path, strip in pairs(strips) do
    local sheet = image(path)
    if sheet then
      local quads = {}
      for i, f in ipairs(strip.frames) do
        quads[i] = love.graphics.newQuad(f.x, f.y, f.w, f.h, sheet:getDimensions())
      end
      self.animations[path] = { quads = quads, frames = strip.frames, clip = strip.clips.walk, sample = strip.sample }
    end
  end
  for _, obj in ipairs(self.objects) do
    obj.image = image(obj.path)
    obj.animation = obj.animated and self.animations[obj.path]
    if obj.image and not obj.animation then
      local w, h = obj.image:getDimensions()
      obj.quad = love.graphics.newQuad(0, 0, w / obj.frames, h, w, h)
    end
  end
  self:update(0)
end

function world:update(dt)
  self.elapsed = self.elapsed + dt
  for _, animation in pairs(self.animations) do
    local clip = animation.clip
    local n, tick = #clip.frames, math.floor(self.elapsed * clip.fps)
    local index = (clip.loop and tick % n or math.min(tick, n - 1)) + 1
    local id = animation.sample and animation.sample(clip, self.elapsed) or clip.frames[index].frame
    animation.frame, animation.quad = animation.frames[id], animation.quads[id]
  end
end

local function pivot(obj)
  if obj.animation and obj.role == "character" then
    return obj.animation.frame.pivotX, obj.animation.frame.pivotY
  end
  return obj.pivotX, obj.pivotY
end

function world:hitbox(index, attack)
  local obj = self.objects[index]
  local box = obj and obj.animation and obj.animation.frame[attack and "attackBox" or "hitbox"]
  if not box then return end
  local px, py = pivot(obj)
  return {x = obj.x + (box.x - px) * obj.scale, y = obj.y + (box.y - py) * obj.scale,
    w = box.w * obj.scale, h = box.h * obj.scale}
end

local function at(rows, x, y)
  local column, row = math.floor(x / cell) + 1, math.floor(y / cell) + 1
  if row < 1 or row > #rows or column < 1 or column > #rows[row] then return nil end
  return rows[row]:sub(column, column)
end

function world:isBlocked(x, y)
  return at(self.blocked, x, y) ~= "0"
end

function world:terrainAt(x, y)
  local id = at(self.terrain, x, y)
  if id then return palette[tonumber(id) + 1].id end
end

function world:exitAt(x, y)
  for _, exit in ipairs(self.exits) do
    if math.floor(x / cell) == math.floor(exit.x / cell)
      and math.floor(y / cell) == math.floor(exit.y / cell) then return exit.target end
  end
end

function world:travel(x, y)
  for _, door in ipairs(self.exits) do
    if door.destination and math.floor(x / cell) == math.floor(door.x / cell)
      and math.floor(y / cell) == math.floor(door.y / cell) then
      local room = require((door.destination:sub(1,-5):gsub("/", ".")))
      local spawn = door.arrival or room.start
      if self:isBlocked(x,y) or room:isBlocked(spawn.x, spawn.y) then return nil end
      if not room.animations then room:load() end
      room:lookAt(spawn.x,spawn.y)
      return room, spawn.x, spawn.y
    end
  end
end

function world:lookAt(x, y)
  self.camera.x = math.max(0, math.min(math.floor(x - width / 2 + 0.5), self.cols * cell - width))
  self.camera.y = math.max(0, math.min(math.floor(y - height / 2 + 0.5), self.rows * cell - height))
end

function world:toScreen(x, y)
  return x - self.camera.x, y - self.camera.y
end

function world:draw()
  local g = love.graphics
  local cx, cy = self.camera.x, self.camera.y
  g.push("all")
  local x0, y0 = g.transformPoint(0, 0)
  local x1, y1 = g.transformPoint(width, height)
  g.intersectScissor(math.min(x0, x1), math.min(y0, y1), math.abs(x1 - x0), math.abs(y1 - y0))
  g.translate(-cx, -cy)
  local function drawObjects(role)
    g.setColor(1, 1, 1, 1)
    for _, obj in ipairs(self.objects) do
      if obj.role == role and obj.image then
        local quad = obj.animation and obj.animation.quad or obj.quad
        g.draw(obj.image, quad, obj.x, obj.y, 0, obj.scale, obj.scale, pivot(obj))
      end
    end
  end
  drawObjects("background")
  for j = math.floor(cy / cell), math.ceil((cy + height) / cell) - 1 do
    for i = math.floor(cx / cell), math.ceil((cx + width) / cell) - 1 do
      local id = tonumber(self.terrain[j + 1]:sub(i + 1, i + 1)) + 1
      local tile, swatch = self.tiles[id], palette[id]
      local x, y = i * cell, j * cell
      if tile.image then
        g.setColor(1, 1, 1, 1)
        g.draw(tile.image, tile.quad, x, y, 0, cell / tile.size, cell / tile.size)
      elseif id > 1 then
        g.setColor(swatch.color)
        g.rectangle("fill", x, y, cell, cell)
        for _, mark in ipairs(swatch.marks) do
          g.setColor(mark[5])
          g.rectangle("fill", x + mark[1], y + mark[2], mark[3], mark[4])
        end
      end
    end
  end
  drawObjects("character")
  g.pop()
end

return world
`
}

export function worldDependencies(data: World): string[] {
  const paths = new Set([...data.tiles, ...data.objects].map((entry) => entry.path).filter(Boolean))
  for (const obj of data.objects) if (obj.animated) paths.add(framePath(obj.path))
  for (const e of data.exits) if (e.destination) paths.add(e.destination)
  return [...paths]
}
