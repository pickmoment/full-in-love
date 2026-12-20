import { connect } from '../runtime/link.ts'
import { encode, type Files, type Project } from '../project/model.ts'
import { parse } from '../recipes/merge.ts'

export type Verdict = { ok: boolean; message: string; output?: string }
const prefix = 'FIL_CHECK:'

// No saved files are passed to this second runner. Loading the game before
// probing retains the module locals, graphics state and LÖVE 11.5 semantics.
export function program(source: string, test: string, scratch: boolean) {
  const game = scratch ? '' : source
  const exercise = scratch ? source : 'if init then init() end'
  // A probe that restarts the game must call the original loader.
  return `${game}
do
  local init, emit = love.load, print
  function love.load()
    ${scratch ? '' : 'love.load = init'}
    local checks, output = 0, {}
    local function expect(label, actual, wanted)
      if actual ~= wanted and not (type(actual)=="number" and type(wanted)=="number" and math.abs(actual-wanted)<0.00001) then
        error(label.." · 예상 "..tostring(wanted).." / 실제 "..tostring(actual), 0)
      end
      checks = checks+1
    end
    local ok, reason = pcall(function()
      ${
        scratch
          ? `local function print(...)
        local values = {}
        for i=1,select("#",...) do values[i]=tostring((select(i,...))) end
        if #output<6 then output[#output+1]=string.sub(table.concat(values,"  "),1,120) end
      end`
          : ''
      }
      -- learner
${exercise}
      ${test}
    end)
    for _,line in ipairs(output) do emit("${prefix}out "..line) end
    if ok and checks>0 then emit("${prefix}ok "..checks)
    else emit("${prefix}err "..tostring(reason or "검사를 마치지 못했어요.")) end
    love.update, love.draw = nil, nil
  end
end`
}

export function verify(
  source: string,
  test: string,
  project: Project | undefined,
  done: (v: Verdict) => void,
) {
  const fail = (message: string) => done({ ok: false, message })
  if (!project) {
    try {
      parse(source)
    } catch (e) {
      const line = (e as { line?: number }).line ?? 1
      fail('문법 오류 · ' + line + '행 근처의 괄호, 따옴표와 end를 확인하세요. ' + String(e))
      return
    }
  }
  const code = program(source, test, !project)
  const offset = code.split('-- learner\n')[0].split('\n').length
  const files: Files = {}
  for (const f of project?.files ?? []) if (f.owner !== 'source') files[f.path] = f.data
  files['main.lua'] = encode(code)
  const output: string[] = []
  const runner = connect({ headless: true })
  let active = true
  const cancel = () => {
    if (!active) return
    active = false
    clearTimeout(timer)
    runner.terminate()
  }
  const finish = (ok: boolean, message: string) => {
    if (!active) return
    cancel()
    done({ ok, message: message.slice(0, 500), output: output.join('\n') })
  }
  const timer = setTimeout(
    () =>
      finish(
        false,
        '시간 안에 검사가 끝나지 않았어요. 반복문의 종료 조건과 실행기 연결을 확인하고 다시 시도하세요.',
      ),
    8000,
  )
  runner.onerror = (message) => finish(false, message)
  runner.onmessage = ({ data }) => {
    if (data.type === 'Error') return finish(false, data.raw)
    if (data.type !== 'Log' || !data.text.startsWith(prefix)) return
    const line = data.text.slice(prefix.length)
    if (line.startsWith('out ')) output.push(line.slice(4))
    if (line.startsWith('ok ')) finish(true, '결과 ' + line.slice(3) + '개가 예상과 일치해요.')
    if (line.startsWith('err ')) {
      let message = line.slice(4)
      if (!project)
        message = message.replace(/^.*?main\.lua:(\d+):\s*/, (_, n) => {
          const row = Number(n) - offset
          return row > source.split('\n').length
            ? '검사 중 오류 · 변수와 함수 이름을 확인하세요. '
            : '실행 오류 · ' + row + '행 · '
        })
      finish(false, message)
    }
  }
  try {
    const canvas = new OffscreenCanvas(640, 360)
    runner.postMessage({
      type: 'Start',
      projectId: crypto.randomUUID(),
      revision: 1,
      runId: 1,
      files,
      canvas,
      width: 640,
      height: 360,
      integer: false,
    })
  } catch (e) {
    finish(false, String(e))
  }
  return cancel
}
