import { checkEntry, type SaveEntry } from '../saves.ts'
import type { Report } from '../protocol.ts'

export interface MemFS {
  mkdir(path: string, mode?: number): unknown
  readdir(path: string): string[]
  lstat(path: string): { mode: number; mtime: Date }
  isFile(mode: number): boolean
  isDir(mode: number): boolean
  readFile(path: string): Uint8Array<ArrayBuffer>
  writeFile(path: string, bytes: Uint8Array): void
  utime(path: string, atime: number, mtime: number): void
  trackingDelegate: {
    onWriteToFile?: (path: string) => void
    onOpenFile?: (path: string, flags: number) => void
    onMovePath?: (from: string, to: string) => void
    onDeletePath?: (path: string) => void
  }
}

// Each worker owns a fresh MEMFS. Only the identity directories beneath HOME/love
// cross the message port. Game sources and the editor's storage stay separate.
export function watchSaves(fs: MemFS, home: string, entries: SaveEntry[], send: (report: Report) => void) {
  const prefix = home + '/love/'
  const known = new Set<string>()
  for (const entry of entries) {
    checkEntry(entry)
    const path = prefix + entry.path
    if (entry.data === null) fs.mkdir(path)
    else fs.writeFile(path, entry.data)
    known.add(entry.path)
  }
  for (const { path, mtime } of entries) fs.utime(prefix + path, mtime, mtime)
  const dirty = new Set<string>()
  let scheduled = false
  let pending = false
  let failed = false
  let moved = false
  function changed(path: string) {
    if (failed || typeof path !== 'string' || !path.startsWith(prefix)) return
    const name = path.slice(prefix.length)
    if (!name) return
    dirty.add(name)
    if (!scheduled && !pending) {
      scheduled = true
      queueMicrotask(() => flush())
    }
  }
  // Emscripten's tracking delegate has no mkdir event. Track empty directories too.
  const mkdir = fs.mkdir
  fs.mkdir = (path, mode) => {
    const result = mkdir(path, mode)
    changed(path)
    return result
  }
  fs.trackingDelegate.onOpenFile = (path, flags) => {
    if (flags & 2) changed(path)
  }
  fs.trackingDelegate.onWriteToFile = changed
  fs.trackingDelegate.onDeletePath = changed
  fs.trackingDelegate.onMovePath = (from, to) => {
    moved = true
    changed(from)
    changed(to)
  }

  function flush(final = false) {
    scheduled = false
    if (failed || (!final && pending) || !dirty.size) return
    try {
      const entries: SaveEntry[] = []
      const removed: string[] = []
      if (moved) {
        // A directory rename implicitly moves all descendants.
        for (const name of known) dirty.add(name)
        for (const name of fs.readdir(prefix)) if (name !== '.' && name !== '..') dirty.add(name)
      }
      for (const name of dirty) {
        const path = prefix + name
        let stat
        try {
          stat = fs.lstat(path)
        } catch (e) {
          // ENOENT in the pinned Emscripten ABI. Never turn an I/O failure into deletion.
          if ((e as { errno?: number }).errno !== 44) throw e
          if (known.delete(name)) removed.push(name)
          continue
        }
        const mtime = stat.mtime.getTime()
        if (fs.isDir(stat.mode)) {
          entries.push({ path: name, mtime, data: null })
          if (moved)
            for (const leaf of fs.readdir(path))
              if (leaf !== '.' && leaf !== '..') dirty.add(name + '/' + leaf)
        } else if (fs.isFile(stat.mode)) entries.push({ path: name, mtime, data: fs.readFile(path) })
        else continue
        known.add(name)
      }
      moved = false
      dirty.clear()
      if (!entries.length && !removed.length) return
      pending = true
      send({ type: 'Save', changes: { entries, removed } })
    } catch (e) {
      failed = true
      send({ type: 'SaveError', message: String(e) })
    }
  }
  return {
    flush,
    saved() {
      pending = false
      flush()
    },
  }
}
