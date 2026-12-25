// Entry point for the downloadable static site. The game runs in the editor's
// isolated worker. No editor project, backend or CDN is required.
import { unzipSync } from 'fflate'
import { connect } from './link.ts'
import { Output } from './adapters/audio.ts'
import { keys, type Control, type Files } from './protocol.ts'
import { checkEntry, type SaveEntry } from './saves.ts'
import { initialDisplay, windowPoint } from './viewport.ts'

const start = document.querySelector('button')!
const status = document.querySelector('p')!
const canvas = document.querySelector('canvas')!
const audio = new Output()
const run = { projectId: document.body.dataset.game!, revision: 1, runId: 1 }
const storageKey = 'fil-play-' + run.projectId
const entries = new Map<string, SaveEntry>()
let seq = 0,
  ready = false
const link = connect()
function send(control: Control) {
  link.postMessage({ ...run, ...control, seq: ++seq })
}
function fail(message: string) {
  ready = false
  audio.release()
  link.terminate()
  canvas.hidden = true
  document.querySelector('main')!.hidden = false
  status.textContent =
    'v' +
    document.body.dataset.version +
    ' · ' +
    message +
    ' · 오류를 알릴 때 버전과 직전에 한 조작을 함께 적어 주세요.'
  status.hidden = false
  start.hidden = false
  start.textContent = '새로고침'
  start.onclick = () => location.reload()
}
link.onerror = fail
link.onmessage = ({ data }) => {
  switch (data.type) {
    case 'Error':
      fail(data.raw)
      break
    case 'Ready':
      ready = true
      document.querySelector('main')!.hidden = true
      canvas.hidden = false
      canvas.focus()
      break
    case 'Play':
    case 'Silence':
      audio.receive(data)
      break
    case 'Save':
      try {
        for (const path of data.changes.removed) entries.delete(path)
        for (const item of data.changes.entries) {
          checkEntry(item)
          entries.set(item.path, item)
        }
        localStorage.setItem(
          storageKey,
          JSON.stringify([...entries.values()].map((e) => ({ ...e, data: e.data && Array.from(e.data) }))),
        )
      } catch {
        document.querySelector('small')!.hidden = false
      }
      send({ type: 'Saved' })
      break
    case 'SaveError':
      document.querySelector('small')!.hidden = false
      break
  }
}

start.onclick = async () => {
  start.hidden = true
  status.textContent = '게임을 불러오고 있어요…'
  try {
    const unlocking = audio.unlock().catch(() => {
      status.textContent = '소리를 켜지 못했어요.'
    })
    try {
      for (const row of JSON.parse(localStorage.getItem(storageKey) ?? '[]')) {
        const entry = { ...row, data: row.data === null ? null : new Uint8Array(row.data) }
        checkEntry(entry)
        entries.set(entry.path, entry)
      }
    } catch {
      entries.clear()
      document.querySelector('small')!.hidden = false
    }
    const response = await fetch('./game.love')
    if (!response.ok) throw Error('game.love · ' + response.status)
    const files: Files = {}
    for (const [path, data] of Object.entries(unzipSync(new Uint8Array(await response.arrayBuffer()))))
      files[path] = new Uint8Array(data)
    await unlocking
    const view = canvas.transferControlToOffscreen()
    link.postMessage({
      ...run,
      type: 'Start',
      ...initialDisplay,
      canvas: view,
      files,
      saves: [...entries.values()],
    })
  } catch (e) {
    fail('HTTPS 또는 localhost에서 열어 주세요. ' + e)
  }
}
const held = new Set<string>()
function key(e: KeyboardEvent) {
  if (!ready || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return
  const key = Object.keys(keys).find((k) => keys[k][0] === e.code)
  if (!key) return
  e.preventDefault()
  const down = e.type === 'keydown'
  if (held.has(key) === down) return
  if (down) held.add(key)
  else held.delete(key)
  send({ type: 'Input', key, down })
}
window.addEventListener('keydown', key)
window.addEventListener('keyup', key)
window.addEventListener('blur', () => {
  for (const key of held) send({ type: 'Input', key, down: false })
  held.clear()
})
function pointer(e: PointerEvent) {
  if (!ready || !e.isPrimary) return
  const phase =
    e.type === 'pointerdown'
      ? 'down'
      : e.type === 'pointerup'
        ? 'up'
        : e.type === 'pointermove'
          ? 'move'
          : 'cancel'
  if (phase === 'down') {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
  } else if (!canvas.hasPointerCapture(e.pointerId)) return
  const point = windowPoint(canvas.getBoundingClientRect(), initialDisplay, e.clientX, e.clientY)
  if (point) send({ type: 'Pointer', phase, touch: e.pointerType === 'touch', ...point })
}
canvas.onpointerdown = canvas.onpointerup = canvas.onpointermove = canvas.onpointercancel = pointer
window.addEventListener('pagehide', () => {
  audio.close()
  link.terminate()
})
