import { unzipSync, zipSync } from 'fflate'
import { checkPaths, decode, type Bytes, type Files, type Project } from '../project/model.ts'
import {
  describe,
  hydrate,
  metadata,
  metaPath,
  lockPath,
  type Manifest,
  type Generator,
} from '../project/manifest.ts'
export function zip(files: Files): Bytes {
  checkPaths(Object.keys(files))
  return new Uint8Array(zipSync(files, { level: 0, mtime: new Date(2000, 0, 1) }))
}
export async function backup(p: Project) {
  const { bytes, manifest, lock } = await describe(p)
  return zip({ ...bytes, [lockPath]: lock, [metaPath]: metadata(manifest) })
}
export async function restore(data: Bytes, generate?: Generator) {
  const paths: string[] = []
  // Inspect every central directory entry before a path-keyed object can hide duplicates.
  try {
    unzipSync(data, {
      filter: (entry) => {
        paths.push(entry.name)
        return false
      },
    })
  } catch {
    throw Error('ZIP을 읽을 수 없습니다. 편집용 백업을 선택하세요.')
  }
  checkPaths(paths)
  if (!paths.includes(metaPath)) throw Error('편집용 백업(.backup.zip)이 필요합니다.')
  const bytes = Object.create(null) as Files
  for (const [path, b] of Object.entries(unzipSync(data, { filter: (e) => !e.name.endsWith('/') })))
    bytes[path] = new Uint8Array(b)
  let m: Manifest
  try {
    m = JSON.parse(decode(bytes[metaPath]))
  } catch {
    throw Error(metaPath + ' · 목록 손상')
  }
  if (m?.schemaVersion !== 1) throw Error('지원하지 않는 백업 버전입니다.')
  return hydrate(m, bytes[lockPath], bytes, true, generate)
}
