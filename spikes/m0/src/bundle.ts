import { zipSync } from 'fflate'
import type { Files, Mode, Run } from './protocol.ts'

const encoder = new TextEncoder()
export const paths = [
  'main.lua',
  'conf.lua',
  'game/move.lua',
  'mode.lua',
  'assets/hero.png',
  'assets/dusk.png',
  'assets/tone.wav',
  'assets/ko.ttf',
  'licenses/Galmuri.txt',
]

export async function fixture(): Promise<Files> {
  return Object.fromEntries(
    await Promise.all(
      paths.map(async (path) => {
        const response = await fetch('./fixture/' + path)
        if (!response.ok) throw Error(`${path} HTTP ${response.status}`)
        return [path, new Uint8Array(await response.arrayBuffer())]
      }),
    ),
  )
}

export function snapshot(base: Files, source: string, mode: Mode): Files {
  const files: Files = {}
  for (const path of paths) files[path] = base[path].slice()
  files['main.lua'] = encoder.encode(source)
  files['mode.lua'] = encoder.encode(`return "${mode}"\n`)
  return files
}

export async function sha256(data: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export type Request = Run & { files: Files; started: number; saveScope: string }
export type Bundle = Request & {
  hashes: Record<string, string>
  archive: Uint8Array<ArrayBuffer>
  digest: string
}

export async function build(request: Request): Promise<Bundle> {
  const hashes = Object.fromEntries(
    await Promise.all(
      Object.entries(request.files).map(async ([path, bytes]) => [path, await sha256(bytes)]),
    ),
  )
  // Fixed local time makes the same byte snapshot reproducible across time zones.
  const archive = new Uint8Array(zipSync(request.files, { level: 0, mtime: new Date(2000, 0, 1) }))
  return { ...request, hashes, archive, digest: await sha256(archive) }
}
