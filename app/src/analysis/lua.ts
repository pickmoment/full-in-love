import lua, { type Node, type Expression } from 'luaparse'
import { outlineOf, partialOutline, type OutlineItem } from './outline.ts'
import { decode, luaFiles, paths, type Project, type Entry } from '../project/model.ts'

export const callbacks = {
  load: '',
  update: 'dt',
  draw: '',
  keypressed: 'key, scancode, isrepeat',
  mousepressed: 'x, y, button, istouch, presses',
}
export type Callback = keyof typeof callbacks
export const loaders: Record<string, string[]> = {
  'love.graphics.newImage': ['png'],
  'love.graphics.newFont': ['ttf'],
  'love.audio.newSource': ['wav', 'ogg'],
  require: ['lua'],
}
export type Reference = {
  line: number
  from: number
  to: number
  path: string
  value: string
  target?: string
  state: 'missing' | 'unknown' | 'found'
}
export type Analysis = {
  outline?: OutlineItem[]
  refs: Reference[]
  definitions: Partial<Record<Callback, number[]>>
  unsafe: string[]
  error?: string
}
export type Task = {
  projectId: string
  fileId: string
  version: number
  pathsVersion: number
  source: string
  path: string
  paths: string[]
}
export function task(p: Project, f: Entry): Task {
  return {
    projectId: p.projectId,
    fileId: f.id,
    version: f.version,
    pathsVersion: p.pathsVersion,
    source: decode(f.data).replace(/\r\n?/g, '\n'),
    path: f.path,
    paths: paths(p),
  }
}
export function matches(p: Project, t: Omit<Task, 'paths' | 'source'>) {
  return (
    t.projectId === p.projectId &&
    t.pathsVersion === p.pathsVersion &&
    p.files.some((f) => f.id === t.fileId && f.version === t.version && f.path === t.path)
  )
}
export const moduleName = (path: string) =>
  path
    .replace(/\.lua$/, '')
    .replace(/\/init$/, '')
    .replaceAll('/', '.')
function range(n: Node) {
  return (n as Node & { range: [number, number] }).range
}
function qualified(n: Expression): string {
  if (n.type === 'Identifier') return (n as { isLocal?: boolean }).isLocal ? '' : n.name
  if (n.type === 'MemberExpression' && n.indexer === '.') return qualified(n.base) + '.' + n.identifier.name
  return ''
}
export function analyze(t: Pick<Task, 'source' | 'path' | 'paths'>, withOutline = false): Analysis {
  const result: Analysis = { refs: [], definitions: {}, unsafe: [] }
  const { source, path, paths } = t
  const nodes: Node[] = []
  try {
    const root = lua.parse(source, {
      locations: true,
      ranges: true,
      scope: true,
      luaVersion: '5.1',
      comments: false,
      onCreateNode: (n) => nodes.push(n),
    })
    if (withOutline) result.outline = outlineOf(root, source)
    for (const n of nodes) {
      if (n.type === 'AssignmentStatement') {
        for (const v of n.variables) {
          const name = qualified(v)
          if (name.startsWith('love.')) result.unsafe.push(name.slice(5))
          if (name === 'love' || (v.type === 'IndexExpression' && qualified(v.base) === 'love'))
            result.unsafe.push('*')
        }
      }
      if (n.type === 'LocalStatement' && n.variables.some((v) => v.name === 'love')) result.unsafe.push('*')
      if (n.type === 'FunctionDeclaration' && n.identifier) {
        if (
          n.identifier.type === 'MemberExpression' &&
          n.identifier.indexer === ':' &&
          qualified(n.identifier.base) === 'love'
        ) {
          result.unsafe.push(n.identifier.identifier.name)
        }
        const name = qualified(n.identifier)
        const key = name.slice(5) as Callback
        if (name.startsWith('love.') && Object.hasOwn(callbacks, key)) {
          if (!root.body.includes(n)) result.unsafe.push(key)
          const pos = n.body.length ? range(n.body[0])[0] : range(n)[1] - 3
          ;(result.definitions[key] ??= []).push(pos)
        }
      }
      if (n.type !== 'CallExpression' && n.type !== 'StringCallExpression') continue
      const name = qualified(n.base)
      if (!Object.hasOwn(loaders, name)) continue
      const arg = n.type === 'CallExpression' ? n.arguments[0] : n.argument
      if (!arg || (name === 'love.graphics.newFont' && arg.type === 'NumericLiteral')) continue
      const [from, to] = range(arg)
      const raw = source.slice(from, to)
      const ref: Reference = { path, line: arg.loc!.start.line, from, to, value: raw, state: 'unknown' }
      result.refs.push(ref)
      if (arg.type !== 'StringLiteral' || raw.includes('\\')) continue
      const value = raw[0] === '[' ? raw.replace(/^\[=*\[\n?|\]=*\]$/g, '') : raw.slice(1, -1)
      ref.value = value
      const base = value.replaceAll('.', '/')
      const possible = name === 'require' ? [base + '.lua', base + '/init.lua'] : [value]
      const found = possible.filter((s) => paths.includes(s))
      if (found.length === 1) {
        ref.target = found[0]
        ref.state = 'found'
      }
      // LÖVE ships its own UTF-8 module. A local module still gets a file link.
      if (!found.length && name === 'require' && value === 'utf8') {
        result.refs.pop()
        continue
      }
      if (!found.length) {
        ref.target = possible[0]
        ref.state = 'missing'
      }
    }
  } catch (e) {
    if (withOutline) result.outline = partialOutline(source)
    result.error = String(e)
    result.unsafe.push('*')
    result.refs.push({
      path,
      line: Number((e as { line?: number }).line) || 1,
      from: 0,
      to: 0,
      state: 'unknown',
      value: '구문 분석 실패 · ' + e,
    })
  }
  return result
}
export function references(p: Project) {
  return luaFiles(p).flatMap((f) => analyze(task(p, f)).refs)
}
export type Proposal = {
  before: string
  after?: string
  copy: string
  reason?: string
  revision: number
  id: string
  cursor?: number
}
export function propose(p: Project, f: Entry, kind: Callback, asset?: Entry): Proposal {
  const t = task(p, f)
  const info = analyze(t)
  const before = t.source
  const edits: { at: number; text: string }[] = []
  let declaration = ''
  const code = new Map<Callback, string>()
  const animation =
    asset &&
    p.assets.find(
      (a) =>
        a.outputPaths[0] === asset.path &&
        a.outputPaths.length === 2 &&
        a.status === 'ready' &&
        a.outputPaths[1].endsWith('_frames.lua'),
    )
  if (animation) {
    const module = moduleName(animation.outputPaths[1])
    let v = 'walkSprite'
    while (new RegExp('\\b' + v + '\\b').test(before)) v += '_'
    declaration = 'local ' + v + ' = { time = 0, quads = {} }\n'
    code.set(
      'load',
      `do
    local a = ${v}
    a.data = require(${JSON.stringify(module)})
    a.clip = a.data.clips.walk
    a.sounds = {}
    for _, f in ipairs(a.data.frames) do
      if f.sound and not a.sounds[f.sound] then a.sounds[f.sound] = love.audio.newSource(f.sound, "static") end
    end
    a.image = love.graphics.newImage(a.data.pages[1])
    a.image:setFilter("nearest", "nearest")
    for i, f in ipairs(a.data.frames) do
      a.quads[i] = love.graphics.newQuad(f.x, f.y, f.w, f.h, a.image:getDimensions())
    end
  end`,
    )
    code.set(
      'update',
      `do
    local a = ${v}
    local before = a.time
    a.time = a.time + dt
    if a.data.events then
      a.data.events(a.clip, a.started and before or -1e-8, a.time, function(id)
        local sound = a.sounds[a.data.frames[id].sound]
        if sound then sound:stop(); sound:play() end
      end)
      a.started = true
    end
  end`,
    )
    code.set(
      'draw',
      `do
    local a = ${v}
    local clip = a.clip
    local n, k = #clip.frames, math.floor(a.time * clip.fps)
    local id = a.data.sample and a.data.sample(clip, a.time) or clip.frames[(clip.loop and k % n or math.min(k, n - 1)) + 1].frame
    local f = a.data.frames[id]
    love.graphics.draw(a.image, a.quads[id], 320, 180, 0, 1, 1, f.pivotX, f.pivotY)
  end`,
    )
  } else if (asset) {
    const ext = asset.path.split('.').pop()!.toLowerCase()
    let variable = 'resource'
    while (new RegExp('\\b' + variable + '\\b').test(before)) variable += '_'
    declaration = 'local ' + variable + '\n'
    const path = JSON.stringify(asset.path)
    if (ext === 'ogg') {
      code.set(
        'load',
        variable +
          ' = love.audio.newSource(' +
          path +
          ', "stream")\n  ' +
          variable +
          ':setLooping(true)\n  ' +
          variable +
          ':play()',
      )
    } else if (ext === 'wav') {
      code.set('load', variable + ' = love.audio.newSource(' + path + ', "static")')
      code.set('keypressed', 'if key == "space" then ' + variable + ':play() end')
    } else if (ext === 'png') {
      code.set(
        'load',
        variable +
          ' = love.graphics.newImage(' +
          path +
          ')\n  ' +
          variable +
          ':setFilter("nearest", "nearest")',
      )
      code.set('draw', 'love.graphics.draw(' + variable + ', 0, 0)')
    } else {
      code.set('load', variable + ' = love.graphics.newFont(' + path + ', 24)')
      code.set('draw', 'love.graphics.setFont(' + variable + ')')
    }
  } else code.set(kind, '-- 여기에 코드를 작성하세요.')
  const block = (key: Callback, line: string) =>
    'function love.' + key + '(' + callbacks[key] + ')\n  ' + line + '\nend\n'
  const proposal: Proposal = {
    before,
    copy: declaration + Array.from(code, ([k, line]) => block(k, line)).join('\n'),
    revision: p.revision,
    id: f.id,
  }
  const unsafe = () => ({
    ...proposal,
    reason: '위치를 확정할 수 없습니다. 콜백 정의와 구문을 확인하고 필요한 코드를 복사하세요.',
  })
  if (declaration) edits.push({ at: 0, text: declaration })
  for (const [key, line] of code) {
    const locations = info.definitions[key] ?? []
    if (info.unsafe.includes('*') || info.unsafe.includes(key) || locations.length > 1) return unsafe()
    if (locations.length) {
      const at = locations[0]
      if (animation && key === 'update' && !/function\s+love\.update\s*\(\s*dt\b/.test(before))
        return unsafe()
      if (asset && key === 'keypressed' && !/function\s+love\.keypressed\s*\(\s*key\b/.test(before))
        return unsafe()
      edits.push({ at, text: line + '\n  ' })
    } else edits.push({ at: before.length, text: '\n' + block(key, line) })
  }
  let after = before
  for (const e of edits.reverse().sort((a, b) => b.at - a.at))
    after = after.slice(0, e.at) + e.text + after.slice(e.at)
  if (analyze({ ...t, source: after }).error) return unsafe()
  return {
    ...proposal,
    after,
    cursor: asset ? 0 : after.indexOf(code.get(kind)!, info.definitions[kind]?.[0] ?? before.length),
  }
}
