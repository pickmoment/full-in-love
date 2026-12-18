import './style.css'
import { fixture, snapshot } from './bundle.ts'
import { Controller } from './controller.ts'
import { setupEditor } from './editor.ts'
import { keys, type Files, type Mode, type Key, type Run } from './protocol.ts'
import { Output } from './adapters/audio.ts'

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const source = byId<HTMLTextAreaElement>('source')
const mode = byId<HTMLSelectElement>('mode')
const run = byId<HTMLButtonElement>('run')
const stop = byId<HTMLButtonElement>('stop')
const restart = byId<HTMLButtonElement>('restart')
const download = byId<HTMLButtonElement>('download')
const cover = byId<HTMLButtonElement>('cover')
const state = byId('state')
const message = byId('message')
const screen = byId('screen')
const logs = byId('logs')
const filter = byId<HTMLSelectElement>('filter')
const output = new Output()
let canvas: HTMLCanvasElement | undefined
let base: Files | undefined
let revision = 1
let lastError = ''
let activator: Element | null
const saveScope = new URLSearchParams(location.search).get('saveScope') || 'm0'
const labels = {
  Idle: '대기 중',
  Building: '실행본 준비 중',
  Starting: '시작 중',
  Running: '실행 중',
  Failed: '실행 오류',
  Stopping: '정지 중',
}

function showLogs() {
  let count = 0
  for (const node of logs.children as HTMLCollectionOf<HTMLElement>) {
    node.hidden = !!filter.value && node.dataset.run !== filter.value
    if (!node.hidden) count++
  }
  byId('count').textContent = String(count)
  logs.scrollTop = logs.scrollHeight
}
filter.onchange = showLogs
const log = ({ runId, revision }: Run, text: string, kind?: 'error' | 'ready' | 'stop', ms?: number) => {
  const id = String(runId)
  if (runId && !filter.querySelector(`option[value="${id}"]`)) {
    filter.add(new Option(`#${runId} · v${revision}`, id), 1)
    if (filter.value) {
      filter.value = id
      showLogs()
    }
  }
  const row = document.createElement('div')
  row.className = 'row'
  row.dataset.run = id
  row.dataset.kind = kind ?? 'log'
  if (ms !== undefined) row.dataset.ms = String(ms)
  const time = document.createElement('time')
  time.textContent = new Date().toTimeString().slice(0, 8)
  const tag = document.createElement('b')
  tag.textContent = runId ? `#${id} v${revision}` : 'SYSTEM'
  const body = document.createElement('span')
  body.textContent = text
  row.append(time, tag, body)
  logs.append(row)
  if (kind === 'error') {
    lastError = text.split('\n').find((line) => /\.lua:\d+:/.test(line)) ?? text.split('\n')[0]
    collapse(false)
  }
  row.hidden = !!filter.value && filter.value !== id
  if (!row.hidden) {
    const count = byId('count')
    count.textContent = String(Number(count.textContent) + 1)
    logs.scrollTop = logs.scrollHeight
  }
  return body
}

const controller = new Controller({
  runtimeURL: new URL('./runtime/', location.href).href,
  createWorker() {
    return new Worker(new URL('./runner.worker.ts', import.meta.url))
  },
  mount() {
    canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', '게임 화면 · Esc로 편집기 복귀')
    canvas.onblur = () => {
      controller.blur()
      renderFocus()
    }
    canvas.onfocus = renderFocus
    canvas.onkeydown = canvas.onkeyup = (event) => {
      if (event.type === 'keydown' && (event.isComposing || event.metaKey || event.ctrlKey || event.altKey))
        return
      if (event.code === 'Escape') {
        source.focus()
        return
      }
      const key = (Object.keys(keys) as Key[]).find((k) => keys[k][0] === event.code)
      if (!key) return
      event.preventDefault()
      if (!event.repeat) controller.input(key, event.type === 'keydown')
    }
    screen.append(canvas)
    if (document.activeElement === activator || document.activeElement === document.body)
      canvas.focus({ preventScroll: true })
    return canvas.transferControlToOffscreen()
  },
  audio(message) {
    output.receive(message)
  },
  release() {
    output.release()
    canvas?.remove()
    canvas = undefined
    renderFocus()
  },
  log,
  render,
})

function renderFocus() {
  byId('focus').textContent =
    canvas && document.activeElement === canvas
      ? '게임 입력 중 · Esc로 편집기 복귀'
      : canvas
        ? '편집 중 · 화면을 클릭하면 게임 입력'
        : '편집 중'
}
function render() {
  const { state: status, current, last, pending } = controller
  run.disabled = cover.disabled = !base || status !== 'Idle'
  restart.disabled = !base || (!last && !current && !lastError)
  stop.disabled = !current || (status === 'Stopping' && !pending)
  download.disabled = !last
  cover.hidden = !!current
  byId('modified').hidden = revision === (last?.revision ?? 1)
  byId('version').textContent = last ? `#${last.runId} v${last.revision}` : ''
  if (last) download.title = `#${last.runId} v${last.revision} · SHA-256 ${last.digest}`
  state.dataset.state = status
  state.toggleAttribute('data-error', !!lastError)
  state.textContent = lastError && status === 'Idle' ? '실행 오류' : labels[status]
  state.title = current ? `#${current.runId} · v${current.revision} · ${controller.frame} 프레임` : lastError
  const problem = byId('problem')
  problem.hidden = !lastError
  problem.textContent = lastError
  tick()
}
function tick() {
  const { current, state: status } = controller
  let hint = ''
  if (status === 'Starting' && current) {
    hint = `${controller.phase} · ${((performance.now() - current.started) / 1000).toFixed(1)}초`
  }
  if (controller.stalled(document.hidden)) hint = '응답이 없습니다. 정지를 누르세요.'
  if (status === 'Stopping') hint = '정지 중…'
  message.hidden = !hint
  message.textContent = hint
}
function execute() {
  if (!base) return
  const started = performance.now()
  activator = document.activeElement
  lastError = ''
  try {
    void output.unlock().catch((error) => log({ runId: 0, revision }, String(error), 'error'))
  } catch (error) {
    log({ runId: 0, revision }, String(error), 'error')
  }
  controller.request(snapshot(base, source.value, mode.value as Mode), revision, saveScope, started)
}
function edit() {
  revision++
  render()
}
function collapse(fold: boolean) {
  document.querySelector('main')!.classList.toggle('fold', fold)
  byId('collapse').setAttribute('aria-expanded', String(!fold))
  byId('collapse').setAttribute('aria-label', fold ? '로그 펼치기' : '로그 접기')
}
byId('collapse').onclick = () => collapse(byId('collapse').getAttribute('aria-expanded') === 'true')
byId('fullscreen').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.querySelector('.preview')!.requestFullscreen()
  canvas?.focus()
}
run.onclick = cover.onclick = restart.onclick = execute
stop.onclick = () => controller.stop()
mode.onchange = edit
window.onblur = () => controller.blur()
document.onvisibilitychange = () => {
  if (document.hidden) controller.blur()
  controller.observe()
}
window.onpagehide = () => controller.stop()
download.onclick = () => {
  const last = controller.last
  if (!last) return
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([last.archive], { type: 'application/zip' }))
  link.download = 'm0.love'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  const entry = log(last, 'm0.love 다운로드 · SHA-256 ' + last.digest)
  const manifest = document.createElement('details')
  const title = document.createElement('summary')
  title.textContent = '파일별 SHA-256'
  const list = document.createElement('pre')
  list.textContent = Object.entries(last.hashes)
    .map(([name, digest]) => digest + '  ' + name)
    .join('\n')
  manifest.append(title, list)
  entry.append(manifest)
  logs.scrollTop = logs.scrollHeight
}

async function init() {
  const system = { runId: 0, revision }
  try {
    if (!window.Worker || !HTMLCanvasElement.prototype.transferControlToOffscreen || !crypto.subtle) {
      throw Error('Worker, OffscreenCanvas와 보안 컨텍스트(HTTPS 또는 localhost)가 필요합니다.')
    }
    base = await fixture()
    source.value = new TextDecoder().decode(base['main.lua'])
    source.setSelectionRange(0, 0)
    source.disabled = mode.disabled = false
    setupEditor(source, edit)
    render()
    performance.mark('m0-enabled')
    setInterval(tick, 150)
    log(system, '실행 준비 완료 · main.lua와 게임 리소스를 불러왔습니다.', 'ready')
    log(system, '실행 후 게임 화면에서 방향키로 움직여 보세요.')
  } catch (error) {
    log(system, String(error), 'error')
    state.textContent = '준비 실패'
  }
}
void init()
