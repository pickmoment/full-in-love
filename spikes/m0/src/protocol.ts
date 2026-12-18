export const keys = {
  left: ['ArrowLeft', 37],
  right: ['ArrowRight', 39],
  up: ['ArrowUp', 38],
  down: ['ArrowDown', 40],
  space: ['Space', 32],
  f: ['KeyF', 70],
  s: ['KeyS', 83],
  l: ['KeyL', 76],
} as const
export type Key = keyof typeof keys
export type Mode = 'normal' | 'error' | 'hang-load' | 'hang-update' | 'hang-draw'
export type Run = { runId: number; revision: number }
export type Files = Record<string, Uint8Array<ArrayBuffer>>
export type Start = Run & {
  type: 'Start'
  files: Files
  canvas: OffscreenCanvas
  width: number
  height: number
  saveScope: string
  runtimeURL: string
}
export type Control =
  | { type: 'Input'; key: Key; down: boolean }
  | { type: 'Resize'; width: number; height: number }
  | { type: 'Stop' }
export type Command = Start | (Run & { seq: number } & Control)
export type Sound =
  | {
      type: 'Play'
      id: number
      channels: Float32Array[]
      rate: number
      loop: boolean
      offset: number
      gain: number
    }
  | { type: 'Silence'; id: number }
export type Report =
  | { type: 'Ready'; frame: number; capabilities: string[] }
  | { type: 'Heartbeat'; frame: number; phase: string }
  | { type: 'Log'; text: string }
  | { type: 'Error'; raw: string; path?: string; line?: number }
  | { type: 'Stopped'; released: boolean }
  | Sound
export type Signal = Run & Report

export function failure(raw: string): Report {
  const match = raw.match(/(?:^|\s)([\w./-]+\.lua):(\d+):/m)
  return match && Number(match[2]) > 0
    ? { type: 'Error', raw, path: match[1], line: +match[2] }
    : { type: 'Error', raw }
}
