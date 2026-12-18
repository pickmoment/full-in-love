import assert from 'node:assert/strict'
import { test } from 'node:test'
import { maxIntervals, PerformanceWindow, unavailable } from '../src/runtime/performance.ts'

const measured = <T>(value: T, source = 'postMainLoop' as const) => ({ status: 'measured', value, source })

function measure(windowMs: number, times: number[]) {
  const metrics = new PerformanceWindow(windowMs)
  metrics.setMetrics({ type: 'SetMetrics', enabled: true, epoch: 1 })
  return times.map((now, i) => metrics.complete(i + 1, now)).filter((report) => report !== undefined)
}

test('M5-01 FPS, even median and nearest-rank p95 use completed-loop intervals', () => {
  assert.deepEqual(measure(100, [0, 10, 30, 60, 100]), [
    {
      type: 'Performance',
      epoch: 1,
      lastFrame: 5,
      intervals: 4,
      elapsedMs: 100,
      fps: measured(40),
      frameMs: measured({ median: 25, p95: 40 }),
      drawCalls: unavailable('unsupported'),
      textureBytes: unavailable('unsupported'),
    },
  ])
  assert.deepEqual(measure(1000, [11, 1011])[0].frameMs, measured({ median: 1000, p95: 1000 }))
  assert.deepEqual(
    measure(39, [...Array.from({ length: 20 }, (_, i) => i), 39])[0].frameMs,
    measured({ median: 1, p95: 1 }),
  )
  assert.deepEqual(measure(1000, [1]), [])
})

test('M5-01 capacity and invalid timing reset without leaking intervals', () => {
  const times = Array.from({ length: maxIntervals + 3 }, (_, i) => i)
  const [atLimit] = measure(maxIntervals, times)
  assert.equal(atLimit.intervals, maxIntervals)
  assert.deepEqual(atLimit.fps, measured(1000))
  const [overflow] = measure(maxIntervals + 1, times)
  assert.equal(overflow.intervals, maxIntervals)
  assert.deepEqual(overflow.fps, unavailable('invalid-sample'))

  for (const bad of [10, 9, Infinity, -Infinity, NaN]) {
    const [invalid, recovered] = measure(100, [0, 10, bad, 50, 150])
    assert.deepEqual(invalid.frameMs, unavailable('invalid-sample'))
    assert.deepEqual(recovered.fps, measured(Number.isFinite(bad) ? 2000 / (150 - bad) : 10))
  }
})

test('M5-01 only newer epochs change collection and every epoch starts empty', () => {
  const metrics = new PerformanceWindow(100)
  assert.equal(metrics.complete(1, 0), undefined)
  metrics.setMetrics({ type: 'SetMetrics', enabled: true, epoch: 1 })
  assert.equal(metrics.complete(2, 20), undefined)
  metrics.setMetrics({ type: 'SetMetrics', enabled: false, epoch: 2 })
  assert.equal(metrics.complete(3, 150), undefined)
  metrics.setMetrics({ type: 'SetMetrics', enabled: true, epoch: 1 })
  assert.equal(metrics.complete(4, 180), undefined)
  metrics.setMetrics({ type: 'SetMetrics', enabled: true, epoch: 3 })
  assert.equal(metrics.complete(5, 200), undefined)
  assert.equal(metrics.complete(6, 220), undefined)
  assert.equal(metrics.complete(7, 320)?.epoch, 3)
})

test('M5-02 graphics probe uses the reported frame and handles independent field failures', () => {
  const frames: number[] = []
  const metrics = new PerformanceWindow(100, (frame) => {
    frames.push(frame)
    if (frame === 3) throw Error('probe')
    return {
      drawCalls: { status: 'measured', value: 0, source: 'love.graphics.getStats' },
      textureBytes: { status: 'measured', value: -1, source: 'love.graphics.getStats' },
    }
  })
  metrics.setMetrics({ type: 'SetMetrics', enabled: true, epoch: 1 })
  assert.equal(metrics.complete(1, 0), undefined)
  const sampled = metrics.complete(2, 100)!
  assert.deepEqual(sampled.drawCalls, { status: 'measured', value: 0, source: 'love.graphics.getStats' })
  assert.deepEqual(sampled.textureBytes, unavailable('invalid-sample'))
  const failed = metrics.complete(3, 200)!
  assert.deepEqual(failed.drawCalls, unavailable('probe-error'))
  assert.deepEqual(failed.textureBytes, unavailable('probe-error'))
  assert.deepEqual(failed.fps, measured(10))
  assert.deepEqual(frames, [2, 3])
})
