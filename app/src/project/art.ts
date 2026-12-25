import {
  checkUserPath,
  decode,
  encode,
  file,
  scenePath,
  type Project,
  type Asset,
  type Bytes,
  type Files,
  type Entry,
} from './model.ts'
import { luaValue } from './kit-utils.ts'
import { blank, dimensions, png, raster, type Point } from './png.ts'
import { checkDesign, type Design } from './illustration.ts'
import { assetSourceRoot as base, putGroup, sourceFiles } from './asset.ts'
export { sourceFiles } from './asset.ts'
export { buildGroup, built, publish } from './generation.ts'
export const version = 'fullinlove-rgba-1/fast-png-8.0.0'
export { scenePath }
export const actions = { idle: '대기', attack: '공격', hurt: '피격', jump: '점프', move: '이동' }
export type Action = keyof typeof actions
type Box = Point & { w: number; h: number }
export type FrameInfo = {
  pivot?: Point
  hitbox?: Box
  attackBox?: Box
  durationMs?: number
  action?: Action
  sound?: string
}
export type Frame = FrameInfo & { id: string; bytes: Bytes }
export type Strip = {
  id: string
  kind: 'pixel' | 'animation'
  path: string
  w: number
  h: number
  fps: number
  loop: boolean
  frames: Frame[]
  design?: Design
}
export type Item = {
  id: string
  assetId: string
  lastPath: string
  role: 'background' | 'character'
  x: number
  y: number
  pivotX: number
  pivotY: number
  scale: number
}
export type Scene = { kind: 'scene'; items: Item[] }
export type Art = Strip | Scene
export const frame = (bytes: Bytes): Frame => ({ id: crypto.randomUUID(), bytes })
const validId = (s: string) => typeof s === 'string' && /^[a-zA-Z0-9_-]+$/.test(s)
const unique = (ids: string[]) => ids.every(validId) && new Set(ids).size === ids.length
export function strip(kind: Strip['kind'], path: string, bytes = png(blank())): Strip {
  const { width: w, height: h } = raster(bytes)
  return { id: crypto.randomUUID(), kind, path, w, h, fps: 12, loop: true, frames: [frame(bytes)] }
}
export function outputs(d: Strip) {
  checkUserPath(d.path)
  if (!/\.png$/i.test(d.path)) throw Error('출력 경로는 .png로 끝나야 합니다.')
  if (d.kind === 'pixel') return [d.path]
  const stem = d.path.slice(0, -4)
  if (stem.includes('.')) throw Error('Lua 모듈 경로에는 확장자 외에 점을 쓸 수 없습니다.')
  return [d.path, stem + '_frames.lua']
}
export const durationOf = (d: Strip, i: number) =>
  d.frames[i].durationMs === undefined ? 1 / d.fps : d.frames[i].durationMs! / 1000
export function timeline(d: Strip, action?: Action) {
  const frames = d.frames.flatMap((f, i) => (!action || f.action === action ? [i] : []))
  const length = frames.reduce((s, i) => s + durationOf(d, i), 0)
  return { frames, length }
}
export function indexAt(d: Strip, seconds: number, action?: Action) {
  if (!action && !d.frames.some((f) => f.durationMs)) {
    const i = Math.floor(seconds * d.fps)
    return d.loop ? i % d.frames.length : Math.min(d.frames.length - 1, i)
  }
  const { frames, length } = timeline(d, action)
  let t = d.loop ? (seconds + 1e-10) % length : seconds + 1e-10
  for (const i of frames) {
    t -= durationOf(d, i)
    if (t < 0) return i
  }
  return frames.at(-1) ?? 0
}
export function reorder(d: Strip, id: string, to: number) {
  const frames = d.frames.slice(),
    from = frames.findIndex((f) => f.id === id)
  if (from < 0 || from === to || to < 0 || to >= frames.length) return d
  frames.splice(to, 0, frames.splice(from, 1)[0])
  return { ...d, frames }
}
// Source buffers are immutable. A stroke only invalidates its own frame.
const validated = new WeakMap<Bytes, { width: number; height: number }>()
export function validateStrip(d: Strip) {
  dimensions(d.w, d.h, d.frames.length)
  if (
    !validId(d.id) ||
    !unique(d.frames.map((f) => f.id)) ||
    !Number.isFinite(d.fps) ||
    !(d.fps > 0) ||
    !Number.isFinite(1 / d.fps) ||
    typeof d.loop !== 'boolean' ||
    (d.kind === 'pixel' && d.frames.length !== 1)
  )
    throw Error('프레임 ID 또는 FPS 오류 · FPS는 유한한 양수여야 합니다.')
  if (d.design !== undefined) checkDesign(d.design)
  for (const f of d.frames) {
    const { pivot, durationMs, action, sound } = f
    if (durationMs !== undefined && (!Number.isInteger(durationMs) || durationMs < 1 || durationMs > 60000))
      throw Error('프레임 시간은 1~60000ms 정수로 지정하세요.')
    if (action !== undefined && (typeof action !== 'string' || !Object.hasOwn(actions, action)))
      throw Error('동작 이름 오류')
    if (sound !== undefined) {
      if (typeof sound !== 'string' || !/\.(wav|ogg)$/i.test(sound)) throw Error('프레임 소리 오류')
      checkUserPath(sound)
    }
    const inside = (p: Point) =>
      p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.y >= 0 && p.x <= d.w && p.y <= d.h
    if (pivot !== undefined && !inside(pivot)) throw Error('기준점을 프레임 안에 지정하세요.')
    for (const hitbox of [f.hitbox, f.attackBox])
      if (
        hitbox !== undefined &&
        (!inside(hitbox) ||
          !Number.isFinite(hitbox.w) ||
          !Number.isFinite(hitbox.h) ||
          hitbox.w <= 0 ||
          hitbox.h <= 0 ||
          hitbox.x + hitbox.w > d.w + 1e-8 ||
          hitbox.y + hitbox.h > d.h + 1e-8)
      )
        throw Error('판정 영역이 프레임을 벗어났습니다.')
    const { width, height } = validated.get(f.bytes) ?? raster(f.bytes)
    validated.set(f.bytes, { width, height })
    if (width !== d.w || height !== d.h) throw Error(`필요한 크기 ${d.w}×${d.h} · 실제 ${width}×${height}`)
  }
}
export function scene(p: Project): Scene {
  const entry = p.files.find((f) => f.path === scenePath)
  if (!entry) return { kind: 'scene', items: [] }
  try {
    const { schemaVersion, logicalW, logicalH, items } = JSON.parse(decode(entry.data))
    if (
      entry.owner !== 'source' ||
      schemaVersion !== 1 ||
      logicalW !== 640 ||
      logicalH !== 360 ||
      !Array.isArray(items) ||
      !unique(items.map((i) => i.id))
    )
      throw Error()
    for (const i of items) {
      if (
        !validId(i.assetId) ||
        typeof i.lastPath !== 'string' ||
        !/\.png$/i.test(i.lastPath) ||
        !['background', 'character'].includes(i.role) ||
        ![i.x, i.y, i.pivotX, i.pivotY, i.scale].every(Number.isFinite) ||
        i.scale <= 0
      )
        throw Error()
    }
    return { kind: 'scene', items }
  } catch {
    throw Error(scenePath + ' · 장면 원본 오류')
  }
}
export function bounds(i: Item, w: number, h: number) {
  return {
    left: i.x - i.pivotX * i.scale,
    top: i.y - i.pivotY * i.scale,
    width: w * i.scale,
    height: h * i.scale,
  }
}
function sources(d: Strip): Files {
  const root = base + d.id + '/'
  if (d.kind === 'pixel') {
    const rgbaPath = root + 'rgba.png'
    return {
      [root + 'pixel.json']: encode(
        JSON.stringify({ schemaVersion: 1, width: d.w, height: d.h, rgbaPath, design: d.design }),
      ),
      [rgbaPath]: d.frames[0].bytes,
    }
  }
  const frames = d.frames.map((f) => ({
    id: f.id,
    pngPath: root + f.id + '.png',
    pivot: f.pivot,
    hitbox: f.hitbox,
    attackBox: f.attackBox,
    durationMs: f.durationMs,
    action: f.action,
    sound: f.sound,
  }))
  return {
    [root + 'animation.json']: encode(
      JSON.stringify({
        schemaVersion: 1,
        cellW: d.w,
        cellH: d.h,
        pivotX: d.w / 2,
        pivotY: d.h,
        frames,
        fps: d.fps,
        loop: d.loop,
      }),
    ),
    ...Object.fromEntries(frames.map((f, i) => [f.pngPath, d.frames[i].bytes])),
  }
}
export function readStrip(a: Asset, files: Files, verify = true): Strip {
  const source = a.sourcePaths[0]
  try {
    const id = source.split('/')[2],
      j = JSON.parse(decode(files[source])),
      pixel = source.endsWith('/pixel.json')
    const d: Strip = {
      id,
      kind: pixel ? 'pixel' : 'animation',
      path: a.outputPaths[0],
      w: pixel ? j.width : j.cellW,
      h: pixel ? j.height : j.cellH,
      fps: pixel ? 12 : j.fps,
      loop: pixel ? true : j.loop,
      ...(pixel && j.design !== undefined ? { design: j.design } : {}),
      frames: pixel
        ? [{ id: 'rgba', bytes: files[j.rgbaPath] }]
        : j.frames.map((f: FrameInfo & { id: string; pngPath: string }) => ({
            id: f.id,
            bytes: files[f.pngPath],
            ...(f.pivot !== undefined ? { pivot: f.pivot } : {}),
            ...(f.hitbox !== undefined ? { hitbox: f.hitbox } : {}),
            ...(f.attackBox !== undefined ? { attackBox: f.attackBox } : {}),
            ...(f.durationMs !== undefined ? { durationMs: f.durationMs } : {}),
            ...(f.action !== undefined ? { action: f.action } : {}),
            ...(f.sound !== undefined ? { sound: f.sound } : {}),
          })),
    }
    if (verify) {
      if (
        j.schemaVersion !== 1 ||
        a.generatorVersion !== version ||
        JSON.stringify(outputs(d)) !== JSON.stringify(a.outputPaths) ||
        (!pixel && (j.pivotX !== d.w / 2 || j.pivotY !== d.h))
      )
        throw Error('버전·경로·기준점 오류')
      validateStrip(d)
      const expected = Object.keys(sources(d))
      if (
        expected.length !== a.sourcePaths.length ||
        expected.some(
          (s, i) => s !== a.sourcePaths[i] || (i > 0 && s !== (pixel ? j.rgbaPath : j.frames[i - 1].pngPath)),
        )
      )
        throw Error('원본 경로 불일치')
    }
    return d
  } catch (e) {
    throw Error(source + ' · ' + String(e))
  }
}
export function groupFor(p: Project, path: string) {
  return p.assets.find((a) => a.generatorVersion === version && a.outputPaths[0] === path)
}
export function artEntry(p: Project, a: Asset) {
  return p.files.find((f) => f.path === a.sourcePaths[0])!
}
export function readArt(p: Project, f: Entry): Art {
  if (f.path === scenePath) return scene(p)
  const a = p.assets.find((a) => a.sourcePaths[0] === f.path)!
  return readStrip(a, sourceFiles(p, a), false)
}
export function putArt(p: Project, d: Art, convert?: Entry): Project {
  const changed = (path: string, data: Bytes) => {
    const old = p.files.find((f) => f.path === path && f.owner === 'source')
    return old
      ? old.data === data
        ? old
        : { ...old, data, version: old.version + 1 }
      : file(path, data, 'source')
  }
  if (d.kind === 'scene') {
    const items = d.items.map((i) => ({
      ...i,
      lastPath: p.files.find((f) => f.id === i.assetId)?.path ?? i.lastPath,
    }))
    const data = encode(JSON.stringify({ schemaVersion: 1, logicalW: 640, logicalH: 360, items }))
    const next = {
      ...p,
      revision: p.revision + 1,
      pathsVersion: p.pathsVersion + Number(!p.files.some((f) => f.path === scenePath)),
      files: [...p.files.filter((f) => f.path !== scenePath), changed(scenePath, data)],
    }
    scene(next)
    return next
  }
  validateStrip(d)
  if (
    convert &&
    (!p.files.includes(convert) ||
      convert.path !== d.path ||
      convert.owner !== 'user' ||
      d.kind !== 'pixel' ||
      d.frames[0].bytes !== convert.data)
  )
    throw Error('전환할 PNG를 다시 선택하세요.')
  return putGroup(p, version, sources(d), outputs(d), convert)
}
export function tableLua(d: Strip) {
  const { w, h } = d
  const extended = d.frames.some((f) => f.action || f.durationMs || f.attackBox || f.sound)
  const clip = (action?: Action) => {
    const { frames, length } = timeline(d, action)
    if (!frames.length) return ''
    return `${action ?? 'walk'} = { loop = ${d.loop}, fps = ${d.fps}, ${extended ? 'length = ' + length + ', ' : ''}frames = {
${frames.map((i) => `    { frame = ${i + 1}, duration = ${durationOf(d, i)} },`).join('\n')}
  } }`
  }
  const extra = extended
    ? `  sample = function(clip, elapsed)
    local t = elapsed + 1e-10
    if clip.loop then t = t % clip.length end
    for i, entry in ipairs(clip.frames) do
      t = t - entry.duration
      if t < 0 or i == #clip.frames then return entry.frame end
    end
  end,
  events = function(clip, before, elapsed, emit)
    before, elapsed = before + 1e-10, elapsed + 1e-10
    local first = clip.loop and math.max(0, math.floor(before/clip.length)) or 0
    local last = clip.loop and math.floor(elapsed/clip.length) or 0
    for cycle=first,last do
      local at = cycle * clip.length
      for _, entry in ipairs(clip.frames) do
        if before < at and at <= elapsed then emit(entry.frame) end
        at = at + entry.duration
      end
    end
  end,
`
    : ''
  return `return {
  pages = { ${JSON.stringify(d.path)} },
  frames = {
${d.frames.map((frame, i) => `    { page = 1, x = ${i * w}, y = 0, w = ${w}, h = ${h}, originalW = ${w}, originalH = ${h}, trimX = 0, trimY = 0, pivotX = ${frame.pivot?.x ?? w / 2}, pivotY = ${frame.pivot?.y ?? h}${frame.hitbox ? `, hitbox = { x = ${frame.hitbox.x}, y = ${frame.hitbox.y}, w = ${frame.hitbox.w}, h = ${frame.hitbox.h} }` : ''}${frame.attackBox ? ', attackBox = ' + luaValue(frame.attackBox) : ''}${frame.sound ? ', sound = ' + luaValue(frame.sound) : ''} },`).join('\n')}
  },
${extra}  clips = { ${[clip(), ...(Object.keys(actions) as Action[]).map(clip)].filter(Boolean).join(', ')} }
}
`
}
export async function generateArt(a: Asset, files: Files): Promise<Files> {
  const d = readStrip(a, files)
  if (d.kind === 'pixel') return { [d.path]: png(raster(d.frames[0].bytes)) }
  const sheet = blank(d.w * d.frames.length, d.h)
  d.frames.forEach((f, i) => {
    const r = raster(f.bytes)
    for (let y = 0; y < d.h; y++)
      sheet.data.set(r.data.subarray(4 * y * d.w, 4 * (y + 1) * d.w), 4 * (y * sheet.width + i * d.w))
  })
  return { [d.path]: png(sheet), [a.outputPaths[1]]: encode(tableLua(d)) }
}

// Recolor a whole strip as one undoable edit. Preserve per-pixel alpha and untouched frames.
export function recolor(doc: Strip, selected: number, all: boolean, from: number[], rgb: number[]) {
  const frames = doc.frames.map((frame, i) => {
    if (!all && i !== selected) return frame
    const image = raster(frame.bytes)
    const { data } = image
    let changed = false
    for (let k = 0; k < data.length; k += 4) {
      if (
        !data[k + 3] ||
        data[k] !== from[0] ||
        data[k + 1] !== from[1] ||
        data[k + 2] !== from[2] ||
        data[k + 3] !== from[3]
      )
        continue
      data[k] = rgb[0]
      data[k + 1] = rgb[1]
      data[k + 2] = rgb[2]
      changed = true
    }
    return changed ? { ...frame, bytes: png(image) } : frame
  })
  return { ...doc, frames }
}

// Frame metadata uses pixel edges, so flipping a point is w - x (not w - 1 - x).
export function mapFrameInfo(f: FrameInfo, map: (x: number, y: number) => Point) {
  const result: FrameInfo = {}
  if (f.pivot) result.pivot = map(f.pivot.x, f.pivot.y)
  for (const key of ['hitbox', 'attackBox'] as const)
    if (f[key]) {
      const { x, y, w, h } = f[key]
      const a = map(x, y),
        b = map(x + w, y + h)
      result[key] = {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        w: Math.abs(a.x - b.x),
        h: Math.abs(a.y - b.y),
      }
    }
  return result
}
export const transforms = {
  left: '왼쪽 1px',
  right: '오른쪽 1px',
  up: '위 1px',
  down: '아래 1px',
  flipX: '좌우 반전',
  flipY: '상하 반전',
  rotate: '오른쪽 90°',
}
export function transformStrip(
  doc: Strip,
  selected: number,
  all: boolean,
  operation: keyof typeof transforms,
): Strip {
  const { w, h } = doc
  const rotate = operation === 'rotate'
  const width = rotate ? h : w,
    height = rotate ? w : h
  dimensions(width, height, doc.frames.length)
  const frames = doc.frames.map((f, i) => {
    if (i !== selected && !all && width === w) return f
    const src = raster(f.bytes)
    const dest = blank(width, height)
    const from = new Uint32Array(src.data.buffer, src.data.byteOffset, w * h)
    const to = new Uint32Array(dest.data.buffer)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = rotate
          ? h - 1 - y
          : operation === 'flipX'
            ? w - 1 - x
            : x + Number(operation === 'right') - Number(operation === 'left')
        const dy = rotate
          ? x
          : operation === 'flipY'
            ? h - 1 - y
            : y + Number(operation === 'down') - Number(operation === 'up')
        if (dx < 0 || dx >= width || dy < 0 || dy >= height) {
          if (src.data[(y * w + x) * 4 + 3]) throw Error('그림이 잘려요. 가장자리 픽셀을 비우고 이동하세요.')
          continue
        }
        to[dy * width + dx] = from[y * w + x]
      }
    const info = mapFrameInfo(f, (x, y) => ({
      x: rotate
        ? h - y
        : operation === 'flipX'
          ? w - x
          : x + Number(operation === 'right') - Number(operation === 'left'),
      y: rotate
        ? x
        : operation === 'flipY'
          ? h - y
          : y + Number(operation === 'down') - Number(operation === 'up'),
    }))
    return { ...f, ...info, bytes: png(dest) }
  })
  return { ...doc, w: width, h: height, frames }
}
