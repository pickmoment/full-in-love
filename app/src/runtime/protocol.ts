import type { SaveEntry, SaveChanges } from './saves.ts'
export const keys: Record<string, readonly [string, number]> = {
  ...Object.fromEntries(
    Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', (char) => [
      char.toLowerCase(),
      [(char < 'A' ? 'Digit' : 'Key') + char, char.charCodeAt(0)] as const,
    ]),
  ),
  left: ['ArrowLeft', 37],
  right: ['ArrowRight', 39],
  up: ['ArrowUp', 38],
  down: ['ArrowDown', 40],
  space: ['Space', 32],
  return: ['Enter', 13],
  backspace: ['Backspace', 8],
  lshift: ['ShiftLeft', 16],
  rshift: ['ShiftRight', 16],
} as const
export type Key = keyof typeof keys
export type Run = { projectId: string; runId: number; revision: number }
export type Files = Record<string, Uint8Array<ArrayBuffer>>
export type Start = Run & {
  type: 'Start'
  files: Files
  canvas: OffscreenCanvas
  frames?: MessagePort
  width: number
  height: number
  integer: boolean
  saves?: SaveEntry[]
}
export type Pointer = {
  type: 'Pointer'
  phase: 'down' | 'move' | 'up' | 'cancel'
  touch: boolean
  x: number
  y: number
}
export const metricsCapability = 'metrics-v1'
export type SetMetrics = { type: 'SetMetrics'; enabled: boolean; epoch: number }
export type MetricReason = 'unsupported' | 'invalid-sample' | 'probe-error'
export type Metric<T> =
  | { status: 'measured'; value: T; source: 'postMainLoop' | 'love.graphics.getStats' }
  | { status: 'unavailable'; reason: MetricReason }
export type PerformanceReport = {
  type: 'Performance'
  epoch: number
  lastFrame: number
  intervals: number
  elapsedMs: number
  fps: Metric<number>
  frameMs: Metric<{ median: number; p95: number }>
  drawCalls: Metric<number>
  textureBytes: Metric<number>
}
export type Control =
  | Pointer
  | { type: 'Saved' }
  | SetMetrics
  | { type: 'Input'; key: Key; down: boolean }
  | { type: 'Resize'; width: number; height: number }
  | { type: 'Stop' | 'Terminate' }
export type Command = Start | (Run & { seq: number } & Control)
export type RuntimeFiles = { loader: Blob; wasm: ArrayBuffer }
export type RunnerCommand = (Start & { runtime: RuntimeFiles }) | Exclude<Command, Start>
export type Sound =
  | {
      type: 'Play'
      id: number
      channels: Float32Array[]
      rate: number
      loop: boolean
      offset: number
      gain: number
      startsAt: number
      playbackRate: number
      loopStart?: number
      loopEnd?: number
    }
  | { type: 'Silence'; id: number }
export type Report =
  | { type: 'Size'; width: number; height: number }
  | { type: 'Ready'; frame: number; capabilities: string[] }
  | { type: 'Heartbeat'; frame: number; phase: string }
  | PerformanceReport
  | { type: 'Save'; changes: SaveChanges }
  | { type: 'SaveError'; message: string }
  | { type: 'Log'; text: string }
  | { type: 'Error'; raw: string; path?: string; line?: number }
  | { type: 'Stopped'; released: boolean; forced?: boolean }
  | Sound
export type Signal = Run & Report

export function failure(raw: string): Report {
  return { type: 'Error', raw }
}
