import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EffectAudio, type PreviewStatus } from '../src/workspace/effect-audio.ts'

function audioHarness() {
  const statuses: PreviewStatus[] = []
  const buffers: { rate: number; data: Float32Array }[] = []
  const sources: {
    loop: boolean
    started: boolean
    stopped: boolean
    connected: boolean
    onended: (() => void) | null
  }[] = []
  const context = {
    state: 'suspended',
    destination: {},
    async resume() {
      context.state = 'running'
    },
    async close() {
      context.state = 'closed'
    },
    createBuffer(channels: number, count: number, rate: number) {
      assert.equal(channels, 1)
      const data = new Float32Array(count)
      buffers.push({ rate, data })
      return { getChannelData: () => data }
    },
    createBufferSource() {
      const source = {
        loop: false,
        started: false,
        stopped: false,
        connected: false,
        onended: null,
        connect() {
          source.connected = true
        },
        disconnect() {
          source.connected = false
        },
        start() {
          source.started = true
        },
        stop() {
          source.stopped = true
        },
      }
      sources.push(source)
      return source
    },
  }
  const audio = new EffectAudio(
    (status) => statuses.push(status),
    () => context as unknown as AudioContext,
  )
  return { audio, context, statuses, sources, buffers }
}

const pcm = { sampleRateHz: 44100, samples: Int16Array.of(0, -16384, 8192, 0) } as const
const loadPCM = async () => pcm

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

test('audition uses the exact mono PCM values and restarts with one connected source', async () => {
  const { audio, context, statuses, sources, buffers } = audioHarness()
  const first = audio.play(loadPCM, true)
  assert.equal(context.state, 'running', 'resume runs synchronously in the user event')
  await first
  assert.deepEqual(buffers[0], { rate: 44100, data: Float32Array.of(0, -0.5, 0.25, 0) })
  assert.equal(sources[0].loop, true)
  assert.equal(sources[0].started, true)
  assert.equal(statuses.at(-1)?.phase, 'playing')

  await audio.play(loadPCM, false)
  assert.equal(sources[0].stopped, true)
  assert.equal(sources[0].connected, false)
  assert.equal(sources[1].loop, false)
  sources[1].onended?.()
  assert.equal(sources[1].connected, false)
  assert.equal(statuses.at(-1)?.phase, 'idle')
  audio.close()
  assert.equal(context.state, 'closed')
})

test('restarting and stopping invalidate pending PCM and permission responses', async () => {
  const { audio, context, statuses, sources } = audioHarness()
  const permission = deferred<void>()
  const delayed = deferred<typeof pcm>()
  const ready = deferred<AbortSignal>()
  context.resume = () => permission.promise
  const old = audio.play((signal) => {
    ready.resolve(signal)
    return delayed.promise
  }, true)
  const oldSignal = await ready.promise

  const latest = audio.play(loadPCM, true)
  assert.equal(oldSignal.aborted, true)
  audio.stop()
  context.state = 'running'
  permission.resolve()
  delayed.resolve(pcm)
  await Promise.all([old, latest])
  assert.equal(sources.length, 0)
  assert.deepEqual(statuses.at(-1), { phase: 'idle' })

  await audio.play(loadPCM, true)
  assert.equal(sources.length, 1)
  audio.close()
  assert.equal(sources[0].connected, false)
})

test('a blocked preview displays the permission error and can retry after activation', async () => {
  const { audio, context, statuses, sources } = audioHarness()
  context.resume = async () => {
    throw new DOMException('Blocked', 'NotAllowedError')
  }
  await audio.play(loadPCM, false)
  assert.match(statuses.at(-1)?.error ?? '', /권한/)
  assert.equal(sources.length, 0)
  context.resume = async () => {
    context.state = 'running'
  }
  await audio.play(loadPCM, false)
  assert.deepEqual(statuses.at(-1), { phase: 'playing' })
  assert.equal(sources.length, 1)
  audio.close()
})
