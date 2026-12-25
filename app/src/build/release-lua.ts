import lua, { type Expression, type Node } from 'luaparse'
import { decode, type Project, type ReleaseInfo } from '../project/model.ts'
import { luaValue } from '../project/kit-utils.ts'
import { bounds, substitute, type CodeChange } from '../recipes/merge.ts'

export type LuaPreview = { path: string; before: string; after: string; manual?: string }

function replace(node: Expression, value: string): CodeChange {
  if (node.type !== 'StringLiteral') throw Error((node.loc?.start.line ?? 1) + '행의 계산식')
  const [from, to] = bounds(node)
  return { from, to, insert: luaValue(value) }
}
function member(n: Expression): string {
  if (n.type === 'Identifier') return n.name
  if (n.type === 'MemberExpression' && n.indexer === '.') return member(n.base) + '.' + n.identifier.name
  if (n.type === 'IndexExpression') return member(n.base) + '.*'
  return ''
}
function patchConf(source: string, identity: string, title: string) {
  if (!source)
    return (
      'function love.conf(t)\n  t.identity = ' +
      luaValue(identity) +
      '\n  t.window.title = ' +
      luaValue(title) +
      '\nend\n'
    )
  const nodes: Node[] = []
  const root = lua.parse(source, { ranges: true, locations: true, onCreateNode: (n) => nodes.push(n) })
  const defs = nodes.filter(
    (n) => n.type === 'FunctionDeclaration' && n.identifier && member(n.identifier) === 'love.conf',
  )
  const fn = defs[0]
  if (
    defs.length !== 1 ||
    fn.type !== 'FunctionDeclaration' ||
    !root.body.includes(fn) ||
    fn.parameters[0]?.type !== 'Identifier'
  )
    throw Error('최상위 function love.conf(t) 선언')
  const arg = fn.parameters[0].name
  const pending = new Map([
    [arg + '.identity', identity],
    [arg + '.window.title', title],
  ])
  const edits: CodeChange[] = []
  for (const stmt of nodes) {
    if (stmt.type !== 'AssignmentStatement') continue
    for (const v of stmt.variables) {
      const key = member(v)
      if (key === 'love.conf' || key === 'love.*') throw Error(stmt.loc!.start.line + '행의 콜백 대입')
      if (bounds(stmt)[0] < bounds(fn)[0] || bounds(stmt)[1] > bounds(fn)[1]) continue
      if ([arg, arg + '.*', arg + '.window', arg + '.window.*'].includes(key))
        throw Error(stmt.loc!.start.line + '행의 창 설정 대입')
      if (key !== arg + '.identity' && key !== arg + '.window.title') continue
      if (
        !fn.body.includes(stmt) ||
        !pending.has(key) ||
        stmt.variables.length !== 1 ||
        stmt.init.length !== 1
      )
        throw Error(stmt.loc!.start.line + '행의 ' + key + ' 대입')
      edits.push(replace(stmt.init[0], pending.get(key)!))
      pending.delete(key)
    }
  }
  if (pending.size) {
    if (fn.body.some((s) => s.type === 'ReturnStatement')) throw Error('love.conf의 return')
    const at = bounds(fn)[1] - 3
    edits.push({
      from: at,
      to: at,
      insert: '\n' + [...pending].map(([k, v]) => '  ' + k + ' = ' + luaValue(v) + '\n').join(''),
    })
  }
  return substitute(source, edits)
}

function patchEdition(source: string, details: ReleaseInfo) {
  const ret = lua.parse(source, { ranges: true, locations: true }).body.at(-1)
  if (
    ret?.type !== 'ReturnStatement' ||
    ret.arguments.length !== 1 ||
    ret.arguments[0].type !== 'TableConstructorExpression'
  )
    throw Error('파일 끝의 return { ... }')
  const table = ret.arguments[0]
  const pending = new Map([
    ['title', details.title],
    ['creator', details.creator],
    ['version', details.version],
  ])
  const edits: CodeChange[] = []
  for (const f of table.fields) {
    if (f.type === 'TableValue') continue
    const key =
      f.type === 'TableKeyString'
        ? f.key.name
        : f.key.type === 'StringLiteral' && /^["'][^\\]*["']$/.test(f.key.raw)
          ? f.key.raw.slice(1, -1)
          : undefined
    if (key === undefined) throw Error(f.loc!.start.line + '행의 동적 키')
    if (!['title', 'creator', 'version'].includes(key)) continue
    if (!pending.has(key)) throw Error(f.loc!.start.line + '행의 중복 키 ' + key)
    edits.push(replace(f.value, pending.get(key)!))
    pending.delete(key)
  }
  const at = bounds(table)[0] + 1
  edits.push({
    from: at,
    to: at,
    insert: [...pending].map(([key, value]) => key + ' = ' + luaValue(value) + ', ').join(''),
  })
  return substitute(source, edits)
}

// Both the preview and the packager use this immutable edit plan. Never evaluate user code here.
export function releaseChanges(p: Project, details: ReleaseInfo): LuaPreview[] {
  const identity = 'full-in-love-' + (p.releaseId ?? p.projectId)
  const changes: LuaPreview[] = []
  for (const path of ['conf.lua', 'edition.lua']) {
    const file = p.files.find((f) => f.path === path)
    if (!file && path === 'edition.lua') continue
    const before = file ? decode(file.data) : ''
    const config = path === 'conf.lua'
    try {
      if (file && file.owner !== 'user') throw Error('생성 파일 또는 패키지 원본')
      const after = config ? patchConf(before, identity, details.title) : patchEdition(before, details)
      lua.parse(after)
      changes.push({ path, before, after })
    } catch (error) {
      const hint = config
        ? 'love.conf 안의 t.identity = ' +
          luaValue(identity) +
          ', t.window.title = ' +
          luaValue(details.title)
        : '반환 표의 title = ' +
          luaValue(details.title) +
          ', creator = ' +
          luaValue(details.creator) +
          ', version = ' +
          luaValue(details.version)
      changes.push({
        path,
        before,
        after: before,
        manual:
          path + ' · ' + String(error) + ' 확인 필요. 원본을 유지합니다. ' + hint + ' 값을 직접 확인하세요.',
      })
    }
  }
  return changes
}
