import type { Expression, Statement } from 'luaparse'
import { artEntry, readArt, version } from '../project/art.ts'
import { artPresets, artPresetFrames } from '../project/asset-presets.ts'
import { audible, soundVoices, isEffectAsset, readEffect, sfxPresets } from '../project/effects.ts'
import type { Project, Bytes, Entry } from '../project/model.ts'
import { raster } from '../project/png.ts'
import { parse, bounds, type CodeChange } from '../recipes/merge.ts'
import { materials, rainLessons, type Material } from './rain-lessons.ts'

const same = (a: Bytes, b: Bytes) => a.length === b.length && a.every((v, i) => v === b[i])
const visible = (data: Bytes) => data.some((v, i) => i % 4 === 3 && v > 0)

export function materialState(
  p: Project,
  key: Material,
): { ready: boolean; entry?: Entry; conflict?: boolean; message: string } {
  const target = materials[key]
  const group = p.assets.find((a) => a.outputPaths[0] === target.path)
  if (!group) {
    const conflict = p.files.some((f) => f.path === target.path)
    return {
      ready: false,
      conflict,
      message: conflict
        ? '이 경로에 다른 파일이 있어요. 파일에서 이름을 바꾼 뒤 다시 만드세요.'
        : '만들기에서 출력 경로를 확인하세요.',
    }
  }
  const entry = artEntry(p, group)
  const pending = (message: string) => ({ entry, ready: false, message })
  const ready = { entry, ready: true, message: '생성 완료 · ' + target.path }
  if (group.status !== 'ready')
    return pending(
      group.status === 'failed'
        ? '생성 실패 · 위쪽에서 다시 생성을 눌러 주세요.'
        : '게임 파일을 만드는 중이에요.',
    )
  if (isEffectAsset(group)) {
    const sound = readEffect(p, entry)
    if (sound.kind === 'sfx' && key === 'sound') {
      const preset = sfxPresets[sound.preset]
      if (!soundVoices(sound).some(audible)) return pending('소리가 나도록 음소거를 풀고 음량을 올려 주세요.')
      return sound.pitchHz !== preset.pitchHz || sound.durationSec !== preset.durationSec
        ? ready
        : pending('음높이나 길이를 바꾸고 Enter를 누르세요.')
    }
  } else if (group.generatorVersion === version) {
    const art = readArt(p, entry)
    if (art.kind === 'pixel' && key === 'gem') {
      const image = raster(art.frames[0].bytes)
      if (!visible(image.data)) return pending('투명한 그림이에요. 연필로 보석을 그려 보세요.')
      const base = artPresets.pixel.find((p) => p.id === 'gem')!
      if (art.w === 16 && art.h === 16 && same(image.data, raster(artPresetFrames(base)[0]).data))
        return pending('기본 보석에서 색이나 모양을 바꿔 보세요.')
      return ready
    }
    if (art.kind === 'animation' && key === 'hero') {
      if (!art.loop || art.fps === 8) return pending('반복을 켜고 8과 다른 FPS를 입력하세요.')
      const first = raster(art.frames[0].bytes).data
      if (
        !visible(first) ||
        !art.frames.slice(1).some((f) => {
          const data = raster(f.bytes).data
          return visible(data) && !same(first, data)
        })
      )
        return pending('첫 그림을 그리고 복제한 다음 두 번째 그림을 바꿔 보세요.')
      return ready
    }
  }
  return pending('같은 이름의 다른 종류의 에셋이에요. 수업용 출력 경로를 확인하세요.')
}

export type Result = { ready: boolean; edit?: CodeChange; error?: string; tip?: string; snippet?: string }

const isSpeed = (node: Expression) => node.type === 'Identifier' && node.name === 'speed'

function validIncrease(amount: Expression) {
  if (amount.type === 'NumericLiteral') return amount.value >= 5 && amount.value <= 30
  if (amount.type !== 'CallExpression' || amount.arguments.length !== 2) return false
  const fn = amount.base
  const [low, high] = amount.arguments
  return (
    fn.type === 'MemberExpression' &&
    fn.indexer === '.' &&
    fn.base.type === 'Identifier' &&
    fn.base.name === 'math' &&
    fn.identifier.name === 'random' &&
    low.type === 'NumericLiteral' &&
    high.type === 'NumericLiteral' &&
    Number.isInteger(low.value) &&
    Number.isInteger(high.value) &&
    5 <= low.value &&
    low.value <= high.value &&
    high.value <= 30
  )
}

function checkSpeed(caught: Statement[]): Result {
  const changes = caught.filter(
    (row) =>
      (row.type === 'AssignmentStatement' || row.type === 'LocalStatement') && row.variables.some(isSpeed),
  )
  if (!changes.length) return { ready: false }
  if (changes.length > 1) return { ready: false, tip: '보석 하나를 받을 때 speed를 한 번만 바꾸세요.' }
  const [change] = changes
  if (change.type === 'LocalStatement')
    return { ready: false, tip: 'local을 빼고 게임에서 쓰는 speed를 바꿔 보세요.' }
  if (change.type !== 'AssignmentStatement' || change.variables.length !== 1 || change.init.length !== 1)
    return { ready: false, tip: 'speed를 바꾸는 식을 한 줄로 따로 써 보세요.' }
  const sum = change.init[0]
  if (sum.type !== 'BinaryExpression' || sum.operator !== '+' || !(isSpeed(sum.left) || isSpeed(sum.right)))
    return { ready: false, tip: '지금 속도에 더해야 해요. 등호 오른쪽에도 speed와 +를 써 보세요.' }
  const amount = isSpeed(sum.left) ? sum.right : sum.left
  if (validIncrease(amount)) return { ready: true }
  return {
    ready: false,
    tip: '5~30 사이의 숫자를 더하세요. math.random을 쓸 때는 이 범위 안에서 최솟값과 최댓값을 정수로 차례대로 쓰세요.',
  }
}

export function rainPractice(source: string, index: number): Result {
  let root: ReturnType<typeof parse>
  try {
    root = parse(source)
  } catch (e) {
    const line = (e as { line?: number }).line
    return { ready: false, error: (line ? line + '행 근처의 ' : '') + '괄호와 따옴표, end를 확인하세요.' }
  }
  const text = (n: Statement) =>
    source
      .slice(...bounds(n))
      .replace(/\s+/g, '')
      .replaceAll("'", '"')
  function one(rows: Statement[], match: (s: string) => boolean) {
    const found = rows.filter((n) => match(text(n)))
    return found.length === 1 ? found[0] : undefined
  }
  function body(fn: string) {
    const node = one(root.body, (s) => s.startsWith('functionlove.' + fn + '('))
    return node?.type === 'FunctionDeclaration' ? node.body : []
  }
  function inside(rows: Statement[], condition: string) {
    const node = one(rows, (s) => s.startsWith('if' + condition + 'then'))
    return node?.type === 'IfStatement' ? node.clauses[0].body : []
  }
  const load = body('load'),
    update = body('update')
  const land = inside(update, 'y>=284')
  const forward = inside(land, 'math.abs(x-player)<=36')
  const caught = forward.length ? forward : inside(land, 'math.abs(player-x)<=36')
  const code = rainLessons[index]?.code
  function add(after: Statement | undefined, snippet = code): Result {
    if (!after || !snippet) return { ready: false }
    const [from, to] = bounds(after)
    const indent = source.slice(source.lastIndexOf('\n', from - 1) + 1, from).match(/^\s*/)?.[0] ?? ''
    const insert = '\n' + indent + snippet.replaceAll('\n', '\n' + indent)
    return { ready: false, edit: { from: to, to, insert }, snippet }
  }
  function exact(rows: Statement[], statement: string) {
    return one(rows, (s) => s === statement.replace(/\s+/g, ''))
  }
  const score = exact(caught, 'score=score+1')
  if (index === 1 || index === 3 || index === 7) {
    const variable = code!.split(' ')[0]
    if (!exact(load, code!)) {
      if (load.some((n) => text(n).startsWith(variable + '='))) return { ready: false }
      const anchor = index === 1 ? 'rain.setup()' : rainLessons[index === 3 ? 1 : 3].code!
      return add(exact(load, anchor))
    }
    if (index !== 7) return { ready: true }
    if (exact(caught, 'sound:play()')) return { ready: !!score }
    return {
      ...add(score, 'sound:play()'),
      tip: '소리를 불러왔어요. 이번엔 score를 더한 줄 아래에 sound:play()를 넣으세요.',
    }
  }
  if (index === 4) {
    if (exact(update, code!) || exact(update, 'y=y+dt*speed')) return { ready: true }
    return update.some((n) => text(n).startsWith('y='))
      ? { ready: false }
      : add(exact(update, 'player=rain.move(player,dt)'))
  }
  if (index === 5) {
    const collision = one(land, (s) => s.startsWith('ifmath.abs('))
    if (collision)
      return { ready: !!score && land.indexOf(collision) < land.findIndex((n) => text(n).startsWith('x=')) }
    const reset = one(land, (s) => s.startsWith('x=math.random('))
    if (!reset) return { ready: false }
    const [from] = bounds(reset)
    const indent = source.slice(source.lastIndexOf('\n', from - 1) + 1, from).match(/^\s*/)?.[0] ?? ''
    return { ready: false, edit: { from, to: from, insert: (code + '\n').replaceAll('\n', '\n' + indent) } }
  }
  if (index === 8 && score) return checkSpeed(caught)
  return { ready: false }
}
