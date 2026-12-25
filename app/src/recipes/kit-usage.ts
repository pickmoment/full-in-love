import { analyze, callbacks, moduleName, task } from '../analysis/lua.ts'
import { type Entry, type Project } from '../project/model.ts'
import type { Kit } from '../project/kit.ts'
import {
  bounds,
  callbackName,
  escapedLove,
  hasReturn,
  indent,
  luaString,
  parse,
  safeEnd,
  substitute,
  type CodeChange,
  type Fragment,
  type RecipeProposal,
} from './merge.ts'

export function proposeKitUsage(p: Project, target: Entry, doc: Kit): RecipeProposal {
  const input = task(p, target),
    before = input.source,
    info = analyze(input)
  const d = doc.data
  let v = {
    catalog: 'catalog',
    world: 'world',
    side: 'coast',
    ui: 'hud',
    data: 'records',
    story: 'story',
    cue: 'cue',
    light: 'light',
  }[d.kind]
  while (new RegExp('\\b' + v + '\\b').test(before)) v += '_'
  const linked = info.refs.find((r) => r.target === doc.path)
  if (linked && !info.error) {
    for (const node of parse(before).body) {
      if (node.type !== 'LocalStatement' || node.variables.length !== 1 || node.init.length !== 1) continue
      const init = node.init[0]
      if (
        (init.type === 'CallExpression' || init.type === 'StringCallExpression') &&
        bounds(init)[0] < linked.from &&
        bounds(init)[1] >= linked.to &&
        init.base.type === 'Identifier' &&
        init.base.name === 'require'
      )
        v = node.variables[0].name
    }
  }
  const fragments: Fragment[] = [
    { target: 'declaration', text: 'local ' + v + ' = require(' + luaString(moduleName(doc.path)) + ')' },
    { target: 'load', text: v + ':load()' },
  ]
  if (d.kind === 'side') {
    fragments.push(
      { target: 'keypressed', text: v + ':keypressed(key)' },
      { target: 'mousepressed', text: v + ':mousepressed(x, y, button)' },
    )
  }
  if (d.kind === 'world' || d.kind === 'side') fragments.push({ target: 'update', text: v + ':update(dt)' })
  if (d.kind === 'cue' || d.kind === 'story') {
    fragments.push({ target: 'update', text: v + ':update(dt)' })
    if (d.kind === 'story')
      fragments.push({
        target: 'keypressed',
        text:
          'if key == "return" or key == "space" then\n  ' +
          v +
          ':advance(1)\nelseif key == "1" or key == "2" or key == "3" or key == "4" then\n  ' +
          v +
          ':advance(tonumber(key))\nend',
      })
    else
      fragments.push({
        target: 'keypressed',
        text: 'if ' + v + '.key ~= "manual" and key == ' + v + '.key then ' + v + ':play() end',
      })
  }
  if (d.kind === 'catalog')
    fragments.push({
      target: 'selection',
      text: 'local first = ' + v + ':get(' + v + '.rows[1].id)\nlocal chosen = ' + v + ':pick(0)',
    })
  if (d.kind !== 'data' && d.kind !== 'catalog') fragments.push({ target: 'draw', text: v + ':draw()' })
  if (d.kind === 'cue') fragments.push({ target: 'selection', text: v + ':play(320, 180)' })
  if (d.kind === 'world')
    fragments.push({
      target: 'selection',
      text: 'local blocked = ' + v + ':isBlocked(' + v + '.start.x, ' + v + '.start.y)',
    })
  if (d.kind === 'ui') {
    const bar = d.widgets.find((w) => w.type === 'bar')
    if (bar)
      fragments.push({
        target: 'selection',
        text: v + ':setValue(' + luaString(bar.id) + ', ' + bar.value + ')',
      })
  }
  if (d.kind === 'data')
    fragments.push({
      target: 'selection',
      text: 'local first = ' + v + ':get(' + v + '.rows[1].id)\n' + v + ':draw(first.id, 320, 180)',
    })
  if (d.kind === 'world' && d.world.exits.some((e) => e.destination)) {
    let actor = v + 'Player'
    while (before.includes(actor)) actor += '_'
    fragments[0].text += '\nlocal ' + actor + ' = {}'
    fragments[1].text += '\n' + actor + '.x, ' + actor + '.y = ' + v + '.start.x, ' + v + '.start.y'
    const draw = fragments.find((f) => f.target === 'draw')!
    draw.text += `\ndo
  local px,py = ${v}:toScreen(${actor}.x, ${actor}.y)
  love.graphics.push("all")
  love.graphics.setColor(1,0.8,0.35)
  for _,door in ipairs(${v}.exits) do
    if door.destination then\n      local x,y = ${v}:toScreen(door.x,door.y)\n      love.graphics.circle("line",x,y,8)\n    end
  end
  love.graphics.setColor(0.3,1,0.9)
  love.graphics.circle("fill",px,py,7)
  love.graphics.pop()
end`
    fragments.push({
      target: 'keypressed',
      text: `do
  local actor = ${actor}
  if key == "return" then
    local room,x,y = ${v}:travel(actor.x,actor.y)
    if room then ${v},actor.x,actor.y = room,x,y end
  else
    local dx = key=="right" and 20 or key=="left" and -20 or 0
    local dy = key=="down" and 20 or key=="up" and -20 or 0
    if not ${v}:isBlocked(actor.x+dx,actor.y+dy) then
      actor.x,actor.y = actor.x+dx,actor.y+dy
    end
  end
  ${v}:lookAt(actor.x,actor.y)
end`,
    })
  }
  const proposal = {
    before,
    id: target.id,
    revision: p.revision,
    fragments,
    copy: fragments
      .map(
        (f) =>
          '-- ' +
          (f.target === 'declaration'
            ? '파일 상단'
            : f.target === 'selection'
              ? '사용 예'
              : 'love.' + f.target) +
          '\n' +
          f.text,
      )
      .join('\n\n'),
  }
  try {
    if (target.owner !== 'user' || !input.paths.includes(doc.path)) throw Error('대상 파일을 확인하세요.')
    if (linked) throw Error('이미 연결한 모듈입니다. 기존 변수 이름을 확인하세요.')
    if (info.error || info.unsafe.includes('*') || escapedLove(before))
      throw Error('Lua 구문과 콜백 위치를 확인하세요.')
    const root = parse(before)
    if (hasReturn(root.body)) throw Error('최상위 반환문을 확인하세요.')
    const changes: CodeChange[] = [{ from: 0, to: 0, insert: fragments[0].text + '\n\n' }]
    for (const part of fragments.slice(1)) {
      const key = part.target
      if (key === 'selection' || key === 'declaration') continue
      const found = root.body.filter((n) => callbackName(n) === key)
      if (found.length > 1 || info.unsafe.includes(key)) throw Error('love.' + key + ' 정의를 확인하세요.')
      const fn = found[0]
      if (!fn) {
        if (target.path !== 'main.lua') throw Error('love.' + key + ' 호출 위치를 확인하세요.')
        changes.push({
          from: before.length,
          to: before.length,
          insert: '\nfunction love.' + key + '(' + callbacks[key] + ')\n' + indent(part.text) + '\nend\n',
        })
        continue
      }
      if (fn.type !== 'FunctionDeclaration' || hasReturn(fn.body))
        throw Error('love.' + key + '의 조기 반환을 확인하세요.')
      if (
        key === 'mousepressed' &&
        ['x', 'y', 'button'].some((name, i) => {
          const param = fn.parameters[i]
          return param?.type !== 'Identifier' || param.name !== name
        })
      )
        throw Error('love.mousepressed의 인자 x, y, button을 확인하세요.')
      if (key === 'update' || key === 'keypressed') {
        const param = fn.parameters[0]
        if (param?.type !== 'Identifier' || param.name !== (key === 'update' ? 'dt' : 'key'))
          throw Error('love.' + key + '의 인자 이름을 확인하세요.')
      }
      if (
        key === 'draw' &&
        /\b(translate|scale|rotate|shear|applyTransform|replaceTransform)\s*\(/.test(
          before.slice(...bounds(fn)),
        )
      )
        throw Error('사용 중인 좌표계에 맞춰 그릴 위치를 선택하세요.')
      const first = key === 'draw' && d.kind === 'world' && fn.body[0]
      const at = first ? bounds(first)[0] : safeEnd(fn, before)
      changes.push({ from: at, to: at, insert: first ? part.text + '\n  ' : '\n' + indent(part.text) + '\n' })
    }
    const after = substitute(before, changes)
    parse(after)
    return { ...proposal, changes, after, cursor: after.indexOf(v) }
  } catch (e) {
    return { ...proposal, reason: e instanceof Error ? e.message : String(e) }
  }
}
