import type { Metric, MetricReason, PerformanceReport, SetMetrics } from './protocol.ts'

export const maxIntervals = 2048

export function unavailable(reason: MetricReason): Metric<never> {
  return { status: 'unavailable', reason }
}

export type GraphicsStatsProbe = (
  completedFrame: number,
) => Pick<PerformanceReport, 'drawCalls' | 'textureBytes'>

export class PerformanceWindow {
  private epoch = 0
  private enabled = false
  private previous?: number
  private elapsedMs = 0
  private intervals: number[] = []
  private windowMs: number
  private graphics?: GraphicsStatsProbe

  constructor(windowMs = 1000, graphics?: GraphicsStatsProbe) {
    this.windowMs = windowMs
    this.graphics = graphics
  }

  setMetrics({ enabled, epoch }: SetMetrics) {
    if (!Number.isSafeInteger(epoch) || epoch <= this.epoch) return
    this.enabled = enabled
    this.epoch = epoch
    this.reset()
  }

  private reset(baseline?: number) {
    this.previous = baseline
    this.elapsedMs = 0
    this.intervals = []
  }

  complete(lastFrame: number, now: number): PerformanceReport | undefined {
    if (!this.enabled) return
    const previous = this.previous
    this.previous = Number.isFinite(now) ? now : undefined
    if (previous === undefined && this.previous !== undefined) return

    const interval = now - (previous ?? NaN)
    const sum = this.elapsedMs + interval
    const valid = Number.isFinite(sum) && interval > 0 && this.intervals.length < maxIntervals
    if (valid) {
      this.intervals.push(interval)
      this.elapsedMs = sum
      if (sum < this.windowMs) return
    }

    const { length: intervals } = this.intervals
    const { elapsedMs } = this
    const fps = (intervals * 1000) / elapsedMs
    const report: PerformanceReport = {
      type: 'Performance',
      epoch: this.epoch,
      lastFrame,
      intervals,
      elapsedMs,
      fps: unavailable('invalid-sample'),
      frameMs: unavailable('invalid-sample'),
      drawCalls: unavailable('unsupported'),
      textureBytes: unavailable('unsupported'),
    }
    if (valid && Number.isFinite(fps)) {
      const sorted = this.intervals.sort((a, b) => a - b)
      const low = sorted[Math.floor((intervals - 1) / 2)]
      const high = sorted[Math.floor(intervals / 2)]
      const median = low + (high - low) / 2
      const p95 = sorted[Math.ceil(intervals * 0.95) - 1]
      report.fps = { status: 'measured', value: fps, source: 'postMainLoop' }
      report.frameMs = { status: 'measured', value: { median, p95 }, source: 'postMainLoop' }
    }
    this.reset(this.previous)
    if (this.graphics) {
      try {
        const { drawCalls, textureBytes } = this.graphics(lastFrame)
        report.drawCalls = validatedMetric(drawCalls, 'love.graphics.getStats', nonnegativeInteger)
        report.textureBytes = validatedMetric(textureBytes, 'love.graphics.getStats', nonnegativeInteger)
      } catch {
        report.drawCalls = report.textureBytes = unavailable('probe-error')
      }
    }
    return report
  }
}

const positive = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0
const nonnegativeInteger = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0

function validatedMetric<T>(
  metric: Metric<T> | undefined,
  source: 'postMainLoop' | 'love.graphics.getStats',
  valid: (value: T) => boolean,
): Metric<T> {
  if (
    metric?.status === 'unavailable' &&
    ['unsupported', 'invalid-sample', 'probe-error'].includes(metric.reason)
  )
    return metric
  if (metric?.status === 'measured' && metric.source === source && valid(metric.value)) return metric
  return unavailable('invalid-sample')
}

export function validatePerformance(report: PerformanceReport): PerformanceReport | undefined {
  if (
    !Number.isSafeInteger(report.lastFrame) ||
    report.lastFrame < 1 ||
    !nonnegativeInteger(report.intervals) ||
    report.intervals > maxIntervals ||
    !Number.isFinite(report.elapsedMs) ||
    report.elapsedMs < 0
  )
    return
  const hasTiming = report.intervals > 0 && report.elapsedMs > 0
  return {
    ...report,
    fps: validatedMetric(report.fps, 'postMainLoop', (value) => hasTiming && positive(value)),
    frameMs: validatedMetric(
      report.frameMs,
      'postMainLoop',
      (value) => hasTiming && positive(value?.median) && positive(value?.p95) && value.p95 >= value.median,
    ),
    drawCalls: validatedMetric(report.drawCalls, 'love.graphics.getStats', nonnegativeInteger),
    textureBytes: validatedMetric(report.textureBytes, 'love.graphics.getStats', nonnegativeInteger),
  }
}
