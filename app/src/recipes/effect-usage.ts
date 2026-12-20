import { effectGroupFor, readEffect } from '../project/effects.ts'
import type { FunctionDeclaration } from 'luaparse'
import { analyze, callbacks, moduleName, task, type Callback } from '../analysis/lua.ts'
import type { EffectKind } from '../project/effects.ts'
import { extension, type Entry, type Project } from '../project/model.ts'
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

function layeredFragments(v: string, config: string): Fragment[] {
  return [
    { target: 'declaration', text: 'local ' + v },
    {
      target: 'load',
      text: `do
  ${v} = require(${luaString(moduleName(config))})
  ${v}:load()
end`,
    },
    { target: 'update', text: `dt = ${v}:update(dt)` },
    {
      target: 'draw',
      text: `${v}:beginScene()
-- 이 사이에 게임 장면을 그리면 화면 효과도 함께 적용돼요.
${v}:draw()`,
    },
    {
      target: 'selection',
      text: `-- 이벤트가 발생한 위치로 좌표를 바꿔 주세요. 반복을 끝낼 때는 ${v}:stop()을 호출하세요.
${v}:play(320, 180)`,
    },
  ]
}

function sparkFragments(variable: string, image: string, config: string): Fragment[] {
  const system = variable + '.particles'
  return [
    { target: 'declaration', text: 'local ' + variable + ' = {}' },
    {
      target: 'load',
      text: `do
  local cfg = require(${luaString(moduleName(config))})
  local texture = love.graphics.newImage(${luaString(image)})
  local particles = love.graphics.newParticleSystem(texture, cfg.count * 4)
  particles:setEmissionRate(0)
  particles:setParticleLifetime(cfg.lifetimeSec)
  particles:setSpeed(cfg.speedPxPerSec)
  particles:setSpread(2 * math.pi)
  local r, g, b, a = unpack(cfg.colorRGBA)
  particles:setColors(r, g, b, a, r, g, b, 0)
  ${variable}.particles, ${variable}.count = particles, cfg.count
end`,
    },
    { target: 'update', text: system + ':update(dt)' },
    {
      target: 'draw',
      text: `love.graphics.push("all")
love.graphics.setColor(1, 1, 1)
love.graphics.draw(${system})
love.graphics.pop()`,
    },
    {
      target: 'selection',
      text: `-- 별을 처음 획득한 분기에서 상태와 점수를 확정한 뒤 실행하세요.
${system}:setPosition(star.x, star.y)
${system}:emit(${variable}.count)`,
    },
  ]
}

function soundFragments(kind: 'sfx' | 'music', variable: string, path: string, intro?: string): Fragment[] {
  const music = kind === 'music'
  const source =
    variable + ' = love.audio.newSource(' + luaString(path) + ', "' + (music ? 'stream' : 'static') + '")'
  if (music && intro) {
    const first = variable + 'Intro'
    return [
      { target: 'declaration', text: 'local ' + variable + ', ' + first },
      {
        target: 'load',
        text: `${source}
${variable}:setLooping(true)
do
  local path = ${luaString(intro)}
  if love.filesystem.getInfo(path) then
    ${first} = love.audio.newSource(path, "stream")
    ${first}:play()
  else
    ${variable}:play()
  end
end`,
      },
      {
        target: 'update',
        text: `if ${first} and not ${first}:isPlaying() then
  ${first} = nil
  ${variable}:play()
end`,
      },
    ]
  }
  return [
    { target: 'declaration', text: 'local ' + variable },
    { target: 'load', text: music ? `${source}\n${variable}:setLooping(true)\n${variable}:play()` : source },
    ...(music
      ? []
      : [
          {
            target: 'selection' as const,
            text: `-- 별을 처음 획득한 분기에서 상태와 점수를 확정한 뒤 실행하세요.
${variable}:stop()
${variable}:play()`,
          },
        ]),
  ]
}

function linkedFragments(
  source: string,
  createFragments: (variable: string) => Fragment[],
  baseVariable: string,
): Fragment[] | undefined {
  const body = parse(source).body
  const callbacks = body.filter(
    (node): node is FunctionDeclaration =>
      node.type === 'FunctionDeclaration' && callbackName(node) === 'load',
  )
  if (callbacks.length !== 1) return
  const normalized = (text: string) =>
    text
      .split('\n')
      .map((line) => line.trim())
      .join('\n')
  const candidates: Fragment[][] = []
  const variableName = new RegExp('^' + baseVariable + '_*$')
  for (const node of body) {
    if (node.type !== 'LocalStatement' || node.variables.length !== 1) continue
    const variable = node.variables[0].name
    if (!variableName.test(variable)) continue
    const declaration = source.slice(...bounds(node))
    const fragments = createFragments(variable)
    if (declaration !== fragments[0].text) continue
    const initialization = normalized(fragments[1].text)
    if (callbacks[0].body.some((stmt) => normalized(source.slice(...bounds(stmt))) === initialization))
      candidates.push(fragments)
  }
  if (candidates.length === 1) return candidates[0]
}

export function proposeEffectUsage(
  project: Project,
  target: Entry,
  kind: EffectKind,
  outputPaths: readonly string[],
): RecipeProposal {
  const input = task(project, target)
  const before = input.source
  const image = outputPaths.find((path) => extension(path) === 'png')
  const config = outputPaths.find((path) => extension(path) === 'lua')
  const sound = outputPaths.find(
    (path) => extension(path) === 'wav' || (kind === 'music' && extension(path) === 'ogg'),
  )
  const path = kind === 'spark' ? image : sound
  const base = { before, revision: project.revision, id: target.id }
  if (!path || (kind === 'spark' && !config))
    return { ...base, copy: '', fragments: [], reason: '생성 파일 경로를 확인하세요.' }

  const group = kind === 'spark' && effectGroupFor(project, path)
  const entry = group && project.files.find((f) => f.path === group.sourcePaths[0])
  const doc = entry && readEffect(project, entry)
  const layered = doc && doc.kind === 'spark' && doc.layers
  const variableBase = kind === 'spark' ? 'spark' : kind === 'sfx' ? 'coinSound' : 'music'
  const makeFragments = (variable: string) =>
    kind === 'spark'
      ? layered
        ? layeredFragments(variable, config!)
        : sparkFragments(variable, path, config!)
      : soundFragments(kind, variable, path, outputPaths[1])
  let variable = variableBase
  while (new RegExp('\\b' + variable + '(?:Intro)?\\b').test(before)) variable += '_'
  let fragments = makeFragments(variable)
  const copy = () => fragments.map(({ target, text }) => '-- ' + target + '\n' + text).join('\n\n')
  const refuse = (reason: string) => ({ ...base, fragments, copy: copy(), reason })
  const info = analyze(input)
  if (info.refs.some((ref) => ref.state === 'found' && [path, config].includes(ref.target))) {
    if (kind !== 'music') {
      const linked =
        !info.unsafe.includes('*') && !info.unsafe.includes('load') && !escapedLove(before)
          ? linkedFragments(before, makeFragments, variableBase)
          : undefined
      if (layered && !linked)
        return refuse(
          '이 경로는 이미 연결돼요. 기존 연결을 아래 레이어용 코드와 비교하고 이벤트 호출까지 함께 확인하세요.',
        )
      fragments = linked ?? fragments.filter((part) => part.target !== 'selection')
    }
    return refuse('이 Lua 파일에 이미 생성 경로가 연결되어 있습니다.')
  }

  try {
    if (
      target.owner !== 'user' ||
      extension(target.path) !== 'lua' ||
      !outputPaths.every((path) => input.paths.includes(path))
    )
      throw Error('편집할 Lua 파일과 생성 출력을 확인하세요.')
    if (info.unsafe.includes('*') || escapedLove(before))
      throw Error('love의 참조 또는 동적 대입이 있습니다.')
    const root = parse(before)
    if (hasReturn(root.body)) throw Error('최상위 코드에 반환문이 있습니다.')
    const changes: CodeChange[] = [{ from: 0, to: 0, insert: fragments[0].text + '\n\n' }]
    for (const fragment of fragments.slice(1)) {
      if (fragment.target === 'selection') continue
      const name = fragment.target as Callback
      const found = root.body.filter(
        (node): node is FunctionDeclaration =>
          node.type === 'FunctionDeclaration' && callbackName(node) === name,
      )
      if (info.unsafe.includes(name) || found.length > 1)
        throw Error('love.' + name + ' 정의가 중복되거나 동적입니다.')
      const callback = found[0]
      if (!callback) {
        if (target.path !== 'main.lua') throw Error('love.' + name + ' 실행 위치를 확인하세요.')
        const insert = `\n\nfunction love.${name}(${callbacks[name]})\n${indent(fragment.text)}\nend\n`
        changes.push({ from: before.length, to: before.length, insert })
        continue
      }
      if (hasReturn(callback.body)) throw Error('love.' + name + '에 조기 반환이 있습니다.')
      if (name === 'update') {
        const dt = callback.parameters[0]
        if (dt?.type !== 'Identifier' || callback.parameters.some((arg) => arg.type === 'VarargLiteral'))
          throw Error('love.update의 시간 인자를 확인하세요.')
        if (layered) fragment.text = dt.name + ' = ' + variable + ':update(' + dt.name + ')'
        else if (kind === 'spark') fragment.text = variable + '.particles:update(' + dt.name + ')'
        // Update before user code can change the frame's elapsed time.
        if (callback.body.length) {
          const at = bounds(callback.body[0])[0]
          const whitespace = before.slice(before.lastIndexOf('\n', at - 1) + 1, at)
          const insert = fragment.text + '\n' + (/^\s*$/.test(whitespace) ? whitespace : '  ')
          changes.push({ from: at, to: at, insert })
          continue
        }
      }
      if (name === 'draw') {
        const [first, last] = bounds(callback)
        if (
          /\b(translate|scale|rotate|shear|origin|applyTransform|replaceTransform)\s*\(/.test(
            before.slice(first, last),
          )
        )
          throw Error('게임 좌표계 안에서 그릴 위치를 선택하세요.')
      }
      if (layered && name === 'draw' && callback.body.length) {
        const at = bounds(callback.body[0])[0]
        changes.push({ from: at, to: at, insert: variable + ':beginScene()\n  ' })
        const end = safeEnd(callback, before)
        changes.push({ from: end, to: end, insert: '\n  ' + variable + ':draw()\n' })
        continue
      }
      const at = safeEnd(callback, before)
      changes.push({ from: at, to: at, insert: '\n' + indent(fragment.text) + '\n' })
    }
    const after = substitute(before, changes)
    parse(after)
    return { ...base, fragments, copy: copy(), changes, after, cursor: after.indexOf(variable) }
  } catch (e) {
    return refuse('자동 삽입 위치를 확인하세요 · ' + (e instanceof Error ? e.message : String(e)))
  }
}
