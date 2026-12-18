import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { project, file } from '../../src/project/model.ts'
import { backup } from '../../src/archive/backup.ts'
export async function m0() {
  const dir = '../spikes/m0/fixture/'
  return backup(
    project(
      'M0 regression',
      readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => {
          const path = join(f.parentPath, f.name)
          return file(path.slice(dir.length), new Uint8Array(readFileSync(path)))
        }),
    ),
  )
}
