import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { Controller, type Host } from '../src/controller.ts'
import type { Command, Report, Signal, Start } from '../src/protocol.ts'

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
    const { runId, revision } = this.messages[0] as Start
    this.onmessage?.({ data: { runId, revision, ...report } })
  }
}
const ready = { type: 'Ready', frame: 1, capabilities: [] } as const
function harness(overrides: Partial<Host> = {}) {
  const ports: Port[] = []
  const events: string[] = []
  const ctrl = new Controller({
    runtimeURL: 'test/',
    createWorker() {
      const port = new Port()
      ports.push(port)
      return port as unknown as Worker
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
  function request(revision: number) {
    ctrl.request({ 'main.lua': new Uint8Array([revision]) }, revision, 'test')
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
  first.signal({ type: 'Stopped', released: false })
  assert.ok(first.terminated)
  const second = await port(1)
  assert.equal(second.messages[0].runId, 3)
  stale({ data: { type: 'Error', raw: 'old', runId: 1, revision: 1 } })
  stale({ data: { type: 'Log', text: 'old', runId: 3, revision: 1 } })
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
    createWorker() {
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
  await delay(550)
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
