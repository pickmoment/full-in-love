import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { Controller, type Host } from '../src/runtime/controller.ts'
import {
  metricsCapability,
  type Command,
  type PerformanceReport,
  type Report,
  type Signal,
  type Start,
} from '../src/runtime/protocol.ts'

import { file, project, encode } from '../src/project/model.ts'
import type { Link } from '../src/runtime/link.ts'
class Port {
  messages: Command[] = []
  onmessage: ((event: { data: Signal }) => void) | null = null
  terminated = false
  postMessage(data: Command) {
    this.messages.push(data)
  }
  terminate() {
    this.terminated = true
  }
  signal(report: Report) {
    const { projectId, runId, revision } = this.messages[0] as Start
    this.onmessage?.({ data: { projectId, runId, revision, ...report } })
  }
}
const ready = { type: 'Ready', frame: 1, capabilities: [] } as const
function harness(overrides: Partial<Host> = {}) {
  const ports: Port[] = []
  const events: string[] = []
  const ctrl = new Controller({
    connect() {
      const port = new Port()
      ports.push(port)
      return port as unknown as Link
    },
    mount() {
      return {} as OffscreenCanvas
    },
    release() {
      events.push('release')
    },
    audio() {
      events.push('audio')
    },
    log(_run, text) {
      events.push(text)
    },
    render() {
      events.push(ctrl.state)
    },
    ...overrides,
  })
  function request(revision: number, projectId = 'one') {
    ctrl.request({
      ...project('test', [file('main.lua', encode('return ' + revision))]),
      revision,
      projectId,
    })
  }
  async function port(index: number) {
    for (let i = 0; i < 100 && !ports[index]; i++) await delay(2)
    assert.ok(ports[index])
    return ports[index]
  }
  return { ctrl, ports, port, request, events }
}
test('cancel in Building and replace a pending build', async () => {
  const { ctrl, request, port, ports } = harness()
  request(1)
  assert.equal(ctrl.state, 'Building')
  ctrl.stop()
  request(2)
  request(3)
  const worker = await port(0)
  assert.equal(ports.length, 1)
  assert.equal(worker.messages[0].revision, 3)
  assert.equal(ctrl.last?.runId, 3)
  ctrl.stop()
  worker.signal({ type: 'Stopped', released: true })
  assert.equal(ctrl.state as string, 'Idle')
  assert.ok(worker.terminated)
})

test('coalesce requests, release input and output, discard stale events', async () => {
  const { ctrl, request, port, events } = harness()
  request(1)
  const first = await port(0)
  const stale = first.onmessage!
  const play = {
    type: 'Play' as const,
    id: 1,
    channels: [new Float32Array(3000)],
    rate: 48000,
    loop: false,
    offset: 0,
    gain: 1,
    startsAt: performance.timeOrigin + performance.now(),
    playbackRate: 1,
  }
  first.signal({ ...ready, capabilities: [] })
  ctrl.input('space', true)
  ctrl.input('space', true)
  ctrl.blur()
  request(2)
  request(3)
  assert.deepEqual(
    first.messages.slice(1).map((m) => 'seq' in m && m.seq),
    [1, 2, 3],
  )
  assert.ok(events.includes('release'))
  first.signal({ type: 'Log', text: 'old' })
  first.signal({ type: 'Silence', id: 1 })
  first.signal(play)
  first.signal({ type: 'Stopped', released: true })
  assert.ok(first.terminated)
  const second = await port(1)
  assert.equal(second.messages[0].runId, 3)
  stale({ data: { projectId: 'one', type: 'Error', raw: 'old', runId: 1, revision: 1 } })
  stale({ data: { projectId: 'one', type: 'Log', text: 'old', runId: 3, revision: 1 } })
  stale({ data: { projectId: 'one', runId: 1, revision: 1, ...play } })
  assert.equal(ctrl.state, 'Starting')
  assert.ok(!events.includes('old') && !events.includes('audio'))
  request(4)
  ctrl.stop()
  second.signal({ type: 'Stopped', released: true })
  assert.equal(ctrl.state, 'Idle')
  assert.equal(ctrl.pending, undefined)
})

test('only an advancing frame counts, hidden time and loader logs do not trigger false progress', async () => {
  const { ctrl, request, port } = harness()
  request(1)
  const worker = await port(0)
  worker.signal({ ...ready, capabilities: [] })
  const future = performance.now() + 2010
  assert.ok(ctrl.stalled(false, future))
  assert.ok(!ctrl.stalled(true, future))
  worker.signal({ type: 'Heartbeat', frame: 0, phase: 'draw' })
  assert.equal(ctrl.frame, 1)
  worker.signal({ type: 'Heartbeat', frame: 5, phase: 'draw' })
  assert.equal(ctrl.frame, 5)
  ctrl.observe()
  assert.ok(!ctrl.stalled(false))
})

test('creation, transfer and runtime failures return to Idle with the original error', async () => {
  const a = harness({
    connect() {
      throw Error('create')
    },
  })
  a.request(1)
  await delay(20)
  assert.equal(a.ctrl.state, 'Idle')
  assert.ok(a.events.includes('Error: create'))
  const b = harness({
    mount() {
      throw Error('transfer')
    },
  })
  b.request(1)
  const w = await b.port(0)
  assert.equal(b.ctrl.state, 'Stopping')
  assert.ok(b.events.includes('Error: transfer'))
  await delay(1100)
  assert.ok(b.events.some((text) => text.includes('종료 미확인')))
  assert.ok(w.terminated)
  assert.equal(b.ctrl.state as string, 'Idle')
  const c = harness()
  c.request(1)
  const worker = await c.port(0)
  worker.signal({ type: 'Error', raw: 'trace' })
  worker.signal({ type: 'Stopped', released: true })
  assert.ok(c.events.includes('trace') && c.events.includes('Failed'))
  assert.equal(c.ctrl.state, 'Idle')
})

test('discard the queued run if the previous worker release is unconfirmed', async () => {
  const { ctrl, request, port, ports, events } = harness()
  request(1)
  const first = await port(0)
  first.signal({ ...ready, capabilities: [] })
  request(2)
  first.signal({ type: 'Stopped', released: false })
  assert.equal(ctrl.state, 'Idle')
  assert.equal(ctrl.pending, undefined)
  assert.equal(ports.length, 1)
  assert.ok(events.some((event) => event.includes('종료 미확인')))
  request(3)
  assert.equal((await port(1)).messages[0].runId, 3)
})

test('M3-11,12 pinned size, single pointer, cancellation and release across runs', async () => {
  const { ctrl, request, port } = harness()
  ctrl.display = { width: 1024, height: 768, integer: true }
  request(1)
  ctrl.display = { width: 360, height: 800, integer: false }
  const worker = await port(0)
  const start = worker.messages[0] as Start
  assert.deepEqual([start.width, start.height, start.integer], [1024, 768, true])
  worker.signal({ ...ready, capabilities: [] })
  assert.ok(!ctrl.pointer(3, 'down', 5, 5))
  worker.signal({ type: 'Size', width: 1024, height: 768 })
  assert.ok(ctrl.pointer(3, 'down', 200, 300, true))
  assert.ok(!ctrl.pointer(4, 'down', 200, 300))
  assert.ok(!ctrl.pointer(4, 'up', 200, 300))
  ctrl.blur()
  assert.ok(!ctrl.pointer(3, 'up', 200, 300))
  const signals = worker.messages.filter((m) => m.type === 'Pointer')
  assert.deepEqual(
    signals.map((m) => [m.seq, m.phase, m.touch, m.runId]),
    [
      [1, 'down', true, 1],
      [2, 'cancel', true, 1],
    ],
  )
  request(2)
  worker.signal({ type: 'Stopped', released: true })
  const next = await port(1)
  assert.equal((next.messages[0] as Start).width, 360)
  assert.equal(ctrl.actual, undefined)
})

test('a failure with a captured pointer releases it for the next run', async () => {
  const { ctrl, request, port } = harness()
  request(1)
  const first = await port(0)
  first.signal({ type: 'Size', width: 640, height: 360 })
  first.signal({ ...ready, capabilities: [] })
  assert.equal(ctrl.pointer(3, 'down', 200, 250), true)
  ctrl.input('space', true)
  first.signal({ type: 'Error', raw: 'Lua callback threw' })
  first.signal({ type: 'Stopped', released: true })
  request(1)
  const next = await port(1)
  next.signal({ type: 'Size', width: 640, height: 360 })
  next.signal({ ...ready, capabilities: [] })
  assert.equal(ctrl.pointer(3, 'move', 210, 250), undefined)
  assert.equal(ctrl.pointer(4, 'down', 200, 250), true)
  assert.equal(ctrl.pointer(4, 'up', 200, 250), true)
  assert.deepEqual(
    next.messages.filter((command) => command.type === 'Pointer').map(({ phase }) => phase),
    ['down', 'up'],
  )
  ctrl.input('space', true)
  assert.ok(next.messages.some((command) => command.type === 'Input' && command.down))
  ctrl.stop()
  next.signal({ type: 'Stopped', released: true })
})

const metricsReady = { ...ready, capabilities: [metricsCapability] }
const newestMetrics = (port: Port) => port.messages.findLast((command) => command.type === 'SetMetrics')!
function metricReport(epoch: number, lastFrame: number): PerformanceReport {
  return {
    type: 'Performance',
    epoch,
    lastFrame,
    elapsedMs: 1000,
    intervals: 50,
    fps: { status: 'measured', value: 50, source: 'postMainLoop' },
    frameMs: { status: 'measured', value: { median: 20, p95: 21 }, source: 'postMainLoop' },
    drawCalls: { status: 'measured', value: 0, source: 'love.graphics.getStats' },
    textureBytes: { status: 'unavailable', reason: 'unsupported' },
  }
}

test('M5-01 only active epoch and increasing completed frames affect metrics, independent of progress', async () => {
  const { ctrl, request, port, events } = harness()
  request(7)
  const worker = await port(0)
  worker.signal(metricReport(1, 50))
  assert.equal(ctrl.metrics, undefined)
  worker.signal({ type: 'Size', width: 1280, height: 720 })
  worker.signal(metricsReady)
  const start = newestMetrics(worker)
  assert.equal(start.enabled, true)
  assert.equal(ctrl.metricsStatus, 'pending')
  const progress = ctrl.progress
  const report = metricReport(start.epoch, 52)
  worker.signal(report)
  assert.deepEqual(ctrl.metrics, { ...report, projectId: 'one', revision: 7, runId: 1 })
  assert.equal(ctrl.progress, progress)
  assert.equal(ctrl.frame, 1)
  const rendered = events.length
  worker.signal(metricReport(start.epoch, 52))
  worker.signal(metricReport(start.epoch, 51))
  worker.signal(metricReport(start.epoch - 1, 75))
  for (const changes of [{ projectId: 'other' }, { revision: 8 }, { runId: 2 }]) {
    worker.onmessage!({ data: { ...ctrl.current!, ...metricReport(start.epoch, 90), ...changes } })
  }
  assert.equal(events.length, rendered)
  worker.signal({ type: 'Size', width: 1280, height: 720 })
  assert.equal(newestMetrics(worker), start)
  worker.signal({ type: 'Size', width: 800, height: 600 })
  const resized = newestMetrics(worker)
  assert.ok(resized.epoch > start.epoch)
  assert.equal(ctrl.metrics, undefined)

  ctrl.setVisibility(true)
  const hidden = newestMetrics(worker)
  assert.equal(hidden.enabled, false)
  assert.equal(ctrl.metricsStatus, 'hidden')
  worker.signal(metricReport(hidden.epoch, 80))
  assert.equal(ctrl.metrics, undefined)
  ctrl.setVisibility(false)
  const visible = newestMetrics(worker)
  assert.equal(visible.enabled, true)
  assert.ok(visible.epoch > hidden.epoch)
  worker.signal(metricReport(visible.epoch, 100))
  assert.equal((ctrl.metrics as PerformanceReport | undefined)?.lastFrame, 100)
  ctrl.setMetricsEnabled(false)
  assert.equal(ctrl.metricsStatus, 'disabled')
  assert.equal(ctrl.metrics, undefined)
  ctrl.setMetricsEnabled(true)
  const enabled = newestMetrics(worker)
  assert.equal(enabled.enabled, true)
  assert.ok(enabled.epoch > visible.epoch)

  request(7)
  assert.equal(ctrl.metrics, undefined)
  worker.signal(metricReport(enabled.epoch, 120))
  const replay = worker.onmessage!
  worker.signal({ type: 'Stopped', released: true })
  const next = await port(1)
  next.signal(metricsReady)
  const restarted = newestMetrics(next)
  assert.ok(restarted.epoch > enabled.epoch)
  replay({ data: { ...restarted, ...metricReport(restarted.epoch, 149), runId: 1 } })
  assert.equal(ctrl.metrics, undefined)
  next.signal(metricReport(restarted.epoch, 50))
  request(1, 'different-project')
  assert.equal(ctrl.metrics, undefined)
  next.signal({ type: 'Stopped', released: true })
  const different = await port(2)
  different.signal(metricsReady)
  different.signal(metricReport(newestMetrics(different).epoch, 50))
  different.signal({ type: 'Error', raw: 'failed' })
  assert.equal(ctrl.metrics, undefined)
  different.signal({ type: 'Stopped', released: true, forced: true })
  assert.equal(ctrl.metricsStatus, 'idle')
})

test('M5-02 reports unsupported capability and rejects invalid graphics values per field', async () => {
  const { ctrl, request, port } = harness()
  ctrl.setVisibility(true)
  request(1)
  const worker = await port(0)
  worker.signal({ ...ready, capabilities: [] })
  assert.equal(ctrl.metricsStatus, 'unsupported')
  assert.equal(worker.messages.length, 1)
  request(2)
  worker.signal({ type: 'Stopped', released: true })
  const next = await port(1)
  next.signal(metricsReady)
  assert.equal(newestMetrics(next).enabled, false)
  ctrl.setVisibility(false)
  const { epoch } = newestMetrics(next)
  let frame = 10
  for (const value of [-1, 2.1, Infinity, NaN]) {
    next.signal({
      ...metricReport(epoch, frame++),
      textureBytes: { status: 'measured', value, source: 'love.graphics.getStats' },
    })
    assert.deepEqual(ctrl.metrics?.drawCalls, {
      status: 'measured',
      value: 0,
      source: 'love.graphics.getStats',
    })
    assert.deepEqual(ctrl.metrics?.textureBytes, { status: 'unavailable', reason: 'invalid-sample' })
  }
  ctrl.stop()
  next.signal({ type: 'Stopped', released: true })
})

test('save deltas finish in order before a queued restart reads the next snapshot', async () => {
  const pending: (() => void)[] = []
  const history: string[] = []
  const { ctrl, request, port, ports } = harness({
    async loadSaves() {
      history.push('read')
      return {
        entries: [],
        async commit(changes) {
          await new Promise<void>((resolve) => pending.push(resolve))
          history.push(changes.removed[0])
        },
      }
    },
  })
  request(1)
  const first = await port(0)
  first.signal({ ...ready, capabilities: [] })
  first.signal({ type: 'Save', changes: { entries: [], removed: ['a'] } })
  request(2)
  first.signal({ type: 'Save', changes: { entries: [], removed: ['b'] } })
  first.signal({ type: 'Stopped', released: true })
  await delay(5)
  assert.ok(ctrl.saving && first.terminated)
  assert.equal(ports.length, 1)
  pending.shift()!()
  await delay(5)
  assert.deepEqual(history, ['read', 'a'])
  pending.shift()!()
  const second = await port(1)
  assert.deepEqual(history, ['read', 'a', 'b', 'read'])
  assert.equal(ctrl.saving, false)
  const stopped = ctrl.stopAndWait()
  second.signal({ type: 'Stopped', released: true })
  await stopped
  assert.equal(ctrl.state, 'Idle')
})

test('quota failures warn without crashing the game or claiming a durable save', async () => {
  const { ctrl, request, port } = harness({
    async loadSaves() {
      return {
        entries: [],
        async commit() {
          throw new DOMException('full', 'QuotaExceededError')
        },
      }
    },
  })
  request(1)
  const first = await port(0)
  first.signal({ ...ready, capabilities: [] })
  first.signal({ type: 'Save', changes: { entries: [], removed: ['x'] } })
  await delay(5)
  assert.match(ctrl.saveError!, /QuotaExceededError/)
  assert.equal(ctrl.state, 'Running')
  assert.equal(
    first.messages.some((m) => m.type === 'Saved'),
    false,
  )
  ctrl.stop()
  first.signal({ type: 'Stopped', released: true })
})
