import lua, { type Node, type Statement, type FunctionDeclaration } from 'luaparse'
import { analyze, callbacks, task, type Callback, type Proposal } from '../analysis/lua.ts'
import { isVorbis, decode, extension, sha, type Entry, type Project } from '../project/model.ts'
import type { Recipe, Variant } from './catalog.ts'

export const parse = (source: string) => lua.parse(source, { ranges: true, scope: true, luaVersion: '5.1' })
export const bounds = (node: Node) => (node as Node & { range: [number, number] }).range
const literalTypes = ['NumericLiteral', 'StringLiteral', 'BooleanLiteral']
type RecipeEdit = Recipe['edits'][number]

export function readEdits(source: string, edits: RecipeEdit[]) {
  const root = parse(source)
  return edits.map((edit) => {
    const statements = root.body.filter(
      (n) => n.type === 'LocalStatement' && n.variables.some((v) => v.name === edit.symbol),
    )
    const node = statements[0]
    if (
      statements.length !== 1 ||
      node.type !== 'LocalStatement' ||
      node.variables.length !== 1 ||
      node.init.length !== 1 ||
      !literalTypes.includes(node.init[0].type)
    )
      throw Error(edit.symbol + ' · 파일 최상위의 리터럴 값을 확인하세요.')
    const [from, to] = bounds(node.init[0])
    const raw = source.slice(from, to)
    const nodeValue = node.init[0]
    const value =
      nodeValue.type === 'NumericLiteral' || nodeValue.type === 'BooleanLiteral'
        ? nodeValue.value
        : /^["'][^\\\r\n]*["']$/.test(raw)
          ? raw.slice(1, -1)
          : undefined
    if (value === undefined) throw Error(edit.symbol + ' · 단순한 문자열, 숫자 또는 불리언을 입력하세요.')
    return { ...edit, from, to, raw, value }
  })
}
export function editedTemplate(template: string, edited: string, edits: RecipeEdit[]) {
  const values = readEdits(edited, edits)
  const original = readEdits(template, edits)
  const selected = values.map((item, i) => {
    if (typeof item.value !== typeof original[i].value)
      throw Error(item.symbol + ' · 예제와 같은 형식의 값을 입력하세요.')
    return item.raw
  })
  return {
    values,
    source: substitute(
      template,
      original.map((item, i) => ({ ...item, insert: selected[i] })),
    ),
  }
}
export type CodeChange = { from: number; to: number; insert: string }
export function substitute(source: string, changes: CodeChange[]) {
  return [...changes]
    .reverse()
    .sort((a, b) => b.from - a.from)
    .reduce((text, { from, to, insert }) => text.slice(0, from) + insert + text.slice(to), source)
}

export function resourceSlots(recipe: Recipe, edited: string) {
  if (recipe.id !== 'R08') return recipe.assets
  const path = readEdits(edited, recipe.edits)[0].value
  if (typeof path !== 'string' || !/\.wav$/i.test(path)) throw Error('soundPath에 WAV 경로를 입력하세요.')
  const resource = recipe.assets.find((asset) => asset.path === path)
  return [resource ?? { path, file: undefined, notice: false, dimensions: undefined }]
}

export function matchesResource(slot: string, path: string) {
  return extension(slot) === extension(path) || (slot === 'assets/walk.wav' && extension(path) === 'ogg')
}

export async function verifyResource(slot: ReturnType<typeof resourceSlots>[number], entry: Entry) {
  if (entry.owner === 'source' || !matchesResource(slot.path, entry.path))
    throw Error('파일 형식 불일치 · ' + entry.path)
  const bytes = entry.data
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (slot.dimensions) {
    const [width, height] = slot.dimensions
    if (
      bytes.length < 24 ||
      view.getUint32(0) !== 0x89504e47 ||
      view.getUint32(16) !== width ||
      view.getUint32(20) !== height
    )
      throw Error(entry.path + ' · ' + width + ' × ' + height + ' PNG가 필요합니다.')
  }
  if (extension(entry.path) === 'ogg' && !isVorbis(bytes))
    throw Error(entry.path + ' · OGG Vorbis가 필요합니다.')
  if (extension(entry.path) === 'wav') {
    const riff = bytes.length >= 12 && view.getUint32(0) === 0x52494646 && view.getUint32(8) === 0x57415645
    let pcm = false
    let samples = false
    for (let offset = 12; riff && offset + 8 <= bytes.length;) {
      const chunk = view.getUint32(offset)
      const size = view.getUint32(offset + 4, true)
      const start = offset + 8
      if (start + size > bytes.length) break
      if (chunk === 0x666d7420 && size >= 16) {
        const channels = view.getUint16(start + 2, true)
        const bits = view.getUint16(start + 14, true)
        pcm = view.getUint16(start, true) === 1 && [1, 2].includes(channels) && [8, 16].includes(bits)
      }
      if (chunk === 0x64617461 && size > 0) samples = true
      offset = start + size + (size % 2)
    }
    if (!pcm || !samples) throw Error(entry.path + ' · PCM WAV가 필요합니다.')
  }
  if (slot.notice && slot.file && (await sha(entry.data)) !== slot.file.sha256)
    throw Error('이 예제 글꼴의 OFL 원문을 선택하세요 · ' + entry.path)
  if (extension(slot.path) === 'ttf' && slot.file && (await sha(entry.data)) !== slot.file.sha256)
    throw Error('이 예제 대사의 글리프와 고지가 확인된 TTF를 선택하세요 · ' + entry.path)
}

export function luaString(value: string) {
  return '"' + value.replaceAll('\\', '\\\\').replaceAll('"', '\\"') + '"'
}

export function callbackName(node: Statement): Callback | undefined {
  if (node.type !== 'FunctionDeclaration' || node.identifier?.type !== 'MemberExpression') return
  const { base, indexer, identifier } = node.identifier
  if (
    indexer === '.' &&
    base.type === 'Identifier' &&
    base.name === 'love' &&
    Object.hasOwn(callbacks, identifier.name)
  )
    return identifier.name as Callback
}

export const indent = (text: string, prefix = '  ') =>
  text
    .split('\n')
    .map((line) => (line ? prefix + line : line))
    .join('\n')
export type Fragment = { target: 'declaration' | Callback | 'selection'; text: string }
export type RecipeProposal = Proposal & { fragments: Fragment[]; changes?: CodeChange[]; notice?: string }

export function hasReturn(body: Statement[]): boolean {
  // A nested return can skip every later statement in this callback.
  return body.some((stmt) => {
    if (stmt.type === 'ReturnStatement') return true
    if (stmt.type === 'FunctionDeclaration') return false
    if (stmt.type === 'IfStatement') return stmt.clauses.some((clause) => hasReturn(clause.body))
    return 'body' in stmt && Array.isArray(stmt.body) && hasReturn(stmt.body)
  })
}
export function safeEnd(n: FunctionDeclaration, source: string) {
  if (hasReturn(n.body)) throw Error('조기 반환 이후 실행 순서를 확인할 수 없습니다.')
  const end = bounds(n)[1] - 3
  const start = source.lastIndexOf('\n', end - 1) + 1
  return /^\s*$/.test(source.slice(start, end)) ? start : end
}
function replaceResources(source: string, entries: ReadonlyMap<string, string>) {
  const changes: CodeChange[] = []
  lua.parse(source, {
    ranges: true,
    luaVersion: '5.1',
    onCreateNode(node) {
      if (node.type !== 'StringLiteral') return
      const [from, to] = bounds(node)
      const raw = source.slice(from, to)
      const path = entries.get(raw.slice(1, -1))
      if (path) changes.push({ from, to, insert: luaString(path) })
    },
  })
  return substitute(source, changes)
}
export function escapedLove(source: string) {
  const direct = new Set<Node>()
  const love: Node[] = []
  lua.parse(source, {
    luaVersion: '5.1',
    scope: true,
    onCreateNode(node) {
      if (node.type === 'Identifier' && node.name === 'love') love.push(node)
      if (node.type === 'MemberExpression') {
        direct.add(node.base)
        direct.add(node.identifier)
      }
      if (node.type === 'TableKeyString') direct.add(node.key)
    },
  })
  return love.some((node) => !direct.has(node))
}

export function proposeRecipe(
  p: Project,
  target: Entry,
  recipe: Recipe,
  variant: Variant,
  template: string,
  edited: string,
  resources: ReadonlyMap<string, string>,
  selectedAt?: number,
): RecipeProposal {
  const t = task(p, target)
  const before = t.source
  const marker = '-- Full in Love ' + recipe.id + ' ' + variant
  const base = { before, id: target.id, revision: p.revision, copy: '', fragments: [] as Fragment[] }
  let loaded = template
  let valueError = ''
  try {
    loaded = editedTemplate(template, edited, recipe.edits).source
  } catch (error) {
    valueError = String(error)
  }
  let slots: ReturnType<typeof resourceSlots> = recipe.assets
  if (!valueError) {
    try {
      slots = resourceSlots(recipe, edited)
    } catch (error) {
      valueError = String(error)
    }
  }
  const bindings = new Map(
    slots
      .filter((slot) => !slot.notice)
      .map((slot) => [slot.path, resources.get(slot.path) ?? '<파일 경로: ' + slot.path + '>']),
  )
  const source = replaceResources(loaded, bindings)
  const names: Callback[] = []
  const replacements: CodeChange[] = []
  for (const stmt of parse(source).body) {
    const name = callbackName(stmt)
    if (!name || stmt.type !== 'FunctionDeclaration' || !stmt.identifier) continue
    const [from, to] = bounds(stmt.identifier)
    names.push(name)
    replacements.push({ from: bounds(stmt)[0], to, insert: 'local function ' + name })
  }
  const implementation = substitute(source, replacements).trimEnd()
  const selectionEvent = selectedAt !== undefined && (recipe.id === 'R07' || recipe.id === 'R08')
  const variableBase = 'recipe' + recipe.id
  const appliedVariable = before.match(
    new RegExp('^' + marker + '\nlocal (' + variableBase + '_*) =', 'm'),
  )?.[1]
  let variable = appliedVariable ?? variableBase
  while (!appliedVariable && new RegExp('\\b' + variable + '\\b').test(before)) variable += '_'
  const makeCall = (name: Callback, args: string) => {
    const call = variable + '.' + name + '(' + args + ')'
    return name === 'draw' ? 'love.graphics.push("all")\n' + call + '\nlove.graphics.pop()' : call
  }
  const declaration =
    marker +
    '\nlocal ' +
    variable +
    ' = (function()\n' +
    indent(implementation) +
    '\n  return { ' +
    names.map((name) => name + ' = ' + name).join(', ') +
    ' }\nend)()'
  const selectionCall = makeCall('keypressed', '"space", nil, false')
  const fragments: Fragment[] = [
    { target: 'declaration', text: declaration },
    ...names
      .filter((name) => !selectionEvent || name !== 'keypressed')
      .map((name) => ({
        target: name,
        text: makeCall(name, callbacks[name]),
      })),
    ...(selectionEvent ? [{ target: 'selection' as const, text: selectionCall }] : []),
  ]
  const proposal = {
    ...base,
    fragments,
    copy: fragments.map((item) => '-- ' + item.target + '\n' + item.text).join('\n\n'),
    notice:
      edited.trimEnd() === loaded.trimEnd()
        ? undefined
        : '안내한 리터럴 값만 반영됩니다. 그 외 예제 편집은 편집한 예제 전체 복사에서 가져올 수 있습니다.',
  }
  const refuse = (reason: string) => ({ ...proposal, reason })
  if (valueError) return refuse(valueError)
  if (target.owner !== 'user' || slots.some((slot) => !resources.get(slot.path)))
    return refuse('편집할 사용자 Lua와 필요한 프로젝트 파일을 선택하세요.')
  const pkg = variant === 'package' ? recipe.package?.spec : undefined
  if (
    pkg &&
    !p.packages.some(
      (lock) =>
        lock.name === pkg.name &&
        lock.version === pkg.version &&
        lock.url === pkg.url &&
        Object.entries(pkg.files).every(
          ([path, data]) =>
            lock.files[path] === data.sha256 && p.files.some((f) => f.path === path && f.owner === 'package'),
        ),
    )
  )
    return refuse(pkg.name + '@' + pkg.version + ' 추가가 필요합니다.')

  try {
    const root = parse(before)
    const info = analyze(t)
    if (info.unsafe.includes('*') || escapedLove(before))
      throw Error('love의 참조 또는 동적 대입이 있습니다.')
    if (root.body.some((stmt) => stmt.type === 'ReturnStatement'))
      throw Error('최상위 반환문이 있습니다. 코드의 실행 순서를 확인하세요.')
    if (before.includes(marker)) {
      if (
        before.includes(declaration) &&
        fragments.slice(1).every((part) => {
          if (part.target === 'selection') return before.includes(selectionCall)
          const found = root.body.filter(
            (stmt): stmt is FunctionDeclaration =>
              stmt.type === 'FunctionDeclaration' && callbackName(stmt) === part.target,
          )
          const callback = found[0]
          if (found.length !== 1 || info.unsafe.includes(part.target)) return false
          const required = part.target === 'update' ? 1 : part.target === 'keypressed' ? 3 : 0
          const actual = Array.from({ length: required }, (_, i) => {
            const arg = callback.parameters[i]
            return arg?.type === 'Identifier' ? arg.name : 'nil'
          }).join(', ')
          const text = makeCall(part.target as Callback, actual).split('\n')
          const body =
            part.target === 'draw' ? callback.body.slice(-text.length) : callback.body.slice(0, text.length)
          return (
            body.length === text.length &&
            body.every((stmt, index) => {
              const [from, to] = bounds(stmt)
              return before.slice(from, to) === text[index]
            })
          )
        })
      )
        return refuse('이미 적용됨')
      throw Error('적용한 조각이 변경되었습니다. 기존 위치를 확인하세요.')
    }
    const changes: CodeChange[] = [{ from: 0, to: 0, insert: declaration + '\n\n' }]
    for (const name of names) {
      if (selectionEvent && name === 'keypressed') continue
      const found = root.body.filter(
        (stmt): stmt is FunctionDeclaration =>
          stmt.type === 'FunctionDeclaration' && callbackName(stmt) === name,
      )
      if (found.length > 1 || info.unsafe.includes(name))
        throw Error('love.' + name + ' 정의가 중복되거나 동적입니다.')
      const n = found[0]
      if (!n) {
        const signature = callbacks[name]
        const text = makeCall(name, signature)
        changes.push({
          from: before.length,
          to: before.length,
          insert: '\n\nfunction love.' + name + '(' + signature + ')\n' + indent(text) + '\nend\n',
        })
        continue
      }
      let args = ''
      if (name === 'update' || name === 'keypressed') {
        const need = name === 'update' ? 1 : 3
        if (
          n.parameters.some((param) => param.type === 'VarargLiteral') ||
          n.parameters.length === 0 ||
          (name === 'update' && n.body.some((stmt) => stmt.type === 'ReturnStatement'))
        )
          throw Error('love.' + name + '의 입력과 실행 순서를 확인하세요.')
        args = Array.from({ length: need }, (_, i) => {
          const param = n.parameters[i]
          return param?.type === 'Identifier' ? param.name : 'nil'
        }).join(', ')
        const fragment = fragments.find((part) => part.target === name)!
        fragment.text = makeCall(name, args)
      }
      const append = name === 'draw'
      const at = append
        ? safeEnd(n, before)
        : bounds(n.body[0] ?? n)[n.body.length ? 0 : 1] - (n.body.length ? 0 : 3)
      const text = makeCall(name, args)
      const insert = append ? '\n' + indent(text) + '\n' : text.replaceAll('\n', '\n  ') + '\n  '
      changes.push({ from: at, to: at, insert })
    }
    if (selectionEvent) {
      const matches = (body: Statement[]): boolean =>
        body.some((stmt) => {
          if (stmt.type === 'ReturnStatement' || stmt.type === 'FunctionDeclaration') return false
          if (bounds(stmt)[0] === selectedAt) return true
          if (stmt.type === 'IfStatement') return stmt.clauses.some((clause) => matches(clause.body))
          return 'body' in stmt && Array.isArray(stmt.body) && matches(stmt.body)
        })
      const containing = root.body.find((stmt) => {
        const name = callbackName(stmt)
        return stmt.type === 'FunctionDeclaration' && name && name !== 'load' && matches(stmt.body)
      })
      if (!containing) throw Error('실행 중인 콜백에서 대상 문장 첫 글자에 커서를 두고 다시 검토하세요.')
      const lineStart = before.lastIndexOf('\n', selectedAt - 1) + 1
      const whitespace = before.slice(lineStart, selectedAt)
      changes.push({
        from: selectedAt,
        to: selectedAt,
        insert: selectionCall + '\n' + (/^\s*$/.test(whitespace) ? whitespace : '  '),
      })
    }
    const after = substitute(before, changes)
    parse(after)
    return {
      ...proposal,
      copy: fragments.map((item) => '-- ' + item.target + '\n' + item.text).join('\n\n'),
      after,
      cursor: after.indexOf(variable),
      changes,
    }
  } catch (error) {
    return refuse('자동 삽입 위치를 확인하세요 · ' + (error instanceof Error ? error.message : String(error)))
  }
}
