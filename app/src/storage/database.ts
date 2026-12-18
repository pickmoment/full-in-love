import { describe, hydrate, type Manifest } from '../project/manifest.ts'
import type { Project, Bytes, Files, CourseProgress } from '../project/model.ts'

export type Head = CourseProgress & {
  projectId: string
  headId: string
  savedAt: number
  revision: number
  name: string
}
export class Conflict extends Error {
  constructor(
    message = '다른 탭에서 먼저 저장했습니다. 현재 작업을 백업한 뒤 최신 저장본을 열 수 있습니다.',
  ) {
    super(message)
  }
}
export class DeletedProject extends Conflict {
  constructor() {
    super('다른 탭에서 이 프로젝트를 삭제했습니다. 현재 편집본은 백업할 수 있습니다.')
  }
}
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('full-in-love', 1)
    req.onupgradeneeded = () => {
      const db = req.result
      db.createObjectStore('projects', { keyPath: 'projectId' })
      db.createObjectStore('versions', { keyPath: ['projectId', 'headId'] })
      db.createObjectStore('blobs')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
function result<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function recent(): Promise<Head[]> {
  const db = await open()
  try {
    const all: Head[] = await result(db.transaction('projects').objectStore('projects').getAll())
    return all.sort((a, b) => b.savedAt - a.savedAt)
  } finally {
    db.close()
  }
}
const stores = ['projects', 'versions', 'blobs']
function collectReferences(manifest: Manifest | undefined, references: Set<string>) {
  if (
    typeof manifest?.packageLockHash !== 'string' ||
    !Array.isArray(manifest.files) ||
    manifest.files.some((file) => typeof file?.hash !== 'string')
  ) {
    return false
  }
  references.add(manifest.packageLockHash)
  for (const file of manifest.files) references.add(file.hash)
  return true
}

export async function removeProject(head: Head): Promise<void> {
  const db = await open()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(stores, 'readwrite')
      const projects = tx.objectStore('projects')
      const versions = tx.objectStore('versions')
      const blobs = tx.objectStore('blobs')
      let conflict: Conflict | undefined
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(conflict ?? tx.error ?? Error('프로젝트 삭제가 취소됐습니다.'))

      const check = projects.get(head.projectId)
      check.onsuccess = () => {
        const current: Head | undefined = check.result
        if (!current) return
        if (current.headId !== head.headId) {
          conflict = new Conflict('다른 탭에서 프로젝트를 변경했습니다. 갱신된 목록에서 다시 선택하세요.')
          tx.abort()
          return
        }

        projects.delete(head.projectId)
        const removed = new Set<string>()
        const retained = new Set<string>()
        let allReferencesKnown = true
        const request = versions.openCursor()
        request.onsuccess = () => {
          const cursor = request.result
          if (!cursor) {
            if (allReferencesKnown) {
              for (const hash of removed) {
                if (!retained.has(hash)) blobs.delete(hash)
              }
            }
            return
          }
          const { projectId, manifest } = cursor.value as { projectId: string; manifest?: Manifest }
          if (projectId === head.projectId) {
            collectReferences(manifest, removed)
            cursor.delete()
          } else if (!collectReferences(manifest, retained)) {
            // A damaged version may still reference a shared blob.
            allReferencesKnown = false
          }
          cursor.continue()
        }
      }
    })
  } finally {
    db.close()
  }
}

export async function read(id: string) {
  const db = await open()
  try {
    const tx = db.transaction(stores)
    const head: Head = await result(tx.objectStore('projects').get(id))
    if (!head) throw Error('프로젝트를 찾을 수 없습니다.')
    const row = await result(tx.objectStore('versions').get([id, head.headId]))
    const m: Manifest = row?.manifest
    if (!m || m.projectId !== id || m.revision !== head.revision || m.name !== head.name)
      throw Error('저장 목록이 손상되었습니다.')
    const get = (hash: string): Promise<Bytes> => result(tx.objectStore('blobs').get(hash))
    const [lock, entries] = await Promise.all([
      get(m.packageLockHash),
      Promise.all(m.files.map(async (f) => [f.path, await get(f.hash)])),
    ])
    const bytes: Files = Object.fromEntries(entries)
    return { head, project: await hydrate(m, lock, bytes) }
  } finally {
    db.close()
  }
}
export async function write(p: Project, baseHead?: string): Promise<Head> {
  const { manifest, lock, bytes } = await describe(p)
  const db = await open()
  try {
    return await new Promise<Head>((resolve, reject) => {
      const tx = db.transaction(stores, 'readwrite')
      const projects = tx.objectStore('projects'),
        blobs = tx.objectStore('blobs')
      const check = projects.get(p.projectId)
      let failure: unknown
      let head: Head
      tx.onabort = () => reject(failure ?? tx.error ?? Error('저장이 취소됐습니다.'))
      tx.oncomplete = () => resolve(head)
      check.onsuccess = () => {
        try {
          const current: Head | undefined = check.result
          if (!current && baseHead !== undefined) throw new DeletedProject()
          if (current?.headId !== baseHead) throw new Conflict()
          head = {
            ...(p.rainCourse !== undefined ? { rainCourse: p.rainCourse } : {}),
            ...(p.starCourse !== undefined ? { starCourse: p.starCourse } : {}),
            projectId: p.projectId,
            name: p.name,
            revision: p.revision,
            headId: crypto.randomUUID(),
            savedAt: Date.now(),
          }
          const contents = new Map(manifest.files.map((f) => [f.hash, bytes[f.path]]))
          contents.set(manifest.packageLockHash, lock)
          for (const [key, data] of contents) {
            const existing = blobs.getKey(key)
            existing.onsuccess = () => {
              if (existing.result === undefined) {
                try {
                  blobs.add(data, key)
                } catch (error) {
                  failure = error
                  tx.abort()
                }
              }
            }
          }
          tx.objectStore('versions').add({ projectId: p.projectId, headId: head.headId, manifest })
          projects.put(head)
        } catch (error) {
          failure = error
          tx.abort()
        }
      }
    })
  } finally {
    db.close()
  }
}
