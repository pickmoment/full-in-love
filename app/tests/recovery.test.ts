import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, unzipSync } from 'fflate'
import { change, decode, encode, sha, target, type Bytes, type Project } from '../src/project/model.ts'
import { describe, hydrate, metaPath, lockPath } from '../src/project/manifest.ts'
import { game } from '../src/build/game.ts'
import { backup, restore, zip } from '../src/archive/backup.ts'
import { write, read, recent, removeProject, Conflict, DeletedProject } from '../src/storage/database.ts'
import { Session } from '../src/storage/session.ts'
import { fixture, generate, src, output, walk } from './fixtures/project.ts'
function edit(p: Project, text: string, path = 'main.lua') {
  return change(p, p.files.find((f) => f.path === path)!.id, { path, data: encode(text) })
}
test('M1-10 delayed save of v5, next write only v6, immutable bytes', async () => {
  const p = { ...walk(), revision: 5 }
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const seen: number[] = []
  const s = new Session(p, undefined, async (p, h) => {
    seen.push(p.revision)
    if (p.revision === 5) await gate
    return write(p, h)
  })
  const states: string[] = []
  s.notify = () => states.push(s.head?.revision + ' ' + s.status)
  const done = s.flush()
  s.update(edit(p, 'return 6'))
  release()
  assert.ok(await done)
  assert.deepEqual(seen, [5, 6])
  assert.ok(states.includes('5 저장 중') && !states.includes('5 로컬 저장됨'))
  assert.equal((await read(p.projectId)).project.revision, 6)
  s.dispose()
})
test('M1-11 equal revisions cannot overwrite a different head; backup uses memory', async () => {
  const p = await fixture()
  const base = await write(p)
  const a = edit(p, 'return "A"'),
    b = edit(p, 'return "B"')
  await write(a, base.headId)
  await assert.rejects(write(b, base.headId), Conflict)
  const s = new Session(b, base)
  assert.equal(await s.flush(), false)
  assert.ok(s.conflict)
  assert.equal(decode((await game((await read(p.projectId)).project))['main.lua']), 'return "A"')
  assert.equal(decode(unzipSync(await backup(s.project))['main.lua'] as Bytes), 'return "B"')
})
test('project deletion removes its history, preserves shared blobs, and rejects stale saves', async () => {
  const shared = 'return "shared deletion-test history"'
  const first = edit(walk(), shared)
  const retained = edit(walk(), shared)
  const initialHead = await write(first)
  const retainedHead = await write(retained)
  const second = edit(first, 'return "only in the deleted project"')
  const finalHead = await write(second, initialHead.headId)
  const retainedLatest = edit(retained, 'return "latest retained project"')
  await write(retainedLatest, retainedHead.headId)

  await assert.rejects(removeProject(initialHead), Conflict)
  assert.deepEqual((await read(first.projectId)).head, finalHead)
  await removeProject(finalHead)
  await removeProject(finalHead)
  assert.ok(!(await recent()).some(({ projectId }) => projectId === first.projectId))
  await assert.rejects(read(first.projectId), /프로젝트를 찾을 수 없습니다/)
  assert.deepEqual(await game((await read(retained.projectId)).project), await game(retainedLatest))

  const readRequest = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const db = await readRequest(indexedDB.open('full-in-love'))
  try {
    const tx = db.transaction(['versions', 'blobs'])
    const [versions, blobs] = await Promise.all([
      readRequest(tx.objectStore('versions').getAllKeys()),
      readRequest(tx.objectStore('blobs').getAllKeys()),
    ])
    assert.ok(!versions.some((key) => Array.isArray(key) && key[0] === first.projectId))
    assert.ok(versions.some((key) => Array.isArray(key) && key[1] === retainedHead.headId))
    assert.ok(!blobs.includes(await sha(encode('return "only in the deleted project"'))))
    assert.ok(blobs.includes(await sha(encode(shared))))
  } finally {
    db.close()
  }

  const stale = new Session(second, finalHead)
  stale.update(edit(second, 'return "unsaved after deletion"'))
  assert.equal(await stale.flush(), false)
  assert.ok(stale.error instanceof DeletedProject)
  assert.equal(decode(unzipSync(await backup(stale.project))['main.lua'] as Bytes), 'return "unsaved after deletion"')
  await assert.rejects(read(first.projectId), /프로젝트를 찾을 수 없습니다/)
  stale.dispose()
})
test('M1-12 initial quota failure, retry, abort after blob write does not advance head', async () => {
  const p = walk()
  let full = true
  const s = new Session(p, undefined, async (p, h) => {
    if (full) throw new DOMException('full', 'QuotaExceededError')
    return write(p, h)
  })
  assert.equal(await s.flush(), false)
  assert.ok(!(await recent()).some((h) => h.projectId === p.projectId))
  assert.ok(await restore(await backup(s.project)))
  full = false
  s.update(edit(p, 'return 2'))
  assert.ok(await s.flush())
  const original = IDBObjectStore.prototype.add
  IDBObjectStore.prototype.add = function (value, key?) {
    const req = original.call(this, value, key)
    if (this.name === 'blobs') req.onsuccess = () => this.transaction.abort()
    return req
  }
  try {
    s.update(edit(s.project, 'return 3'))
    assert.equal(await s.flush(), false)
    assert.equal((await read(p.projectId)).project.revision, 2)
  } finally {
    IDBObjectStore.prototype.add = original
  }
  assert.ok(await s.flush())
  assert.equal((await read(p.projectId)).project.revision, 3)
})
test('M1-13 simultaneous storage and generator failure, exclude stale output and recover from sources', async () => {
  let p = edit(edit(await fixture(), 'return 42'), 'return 10', 'game/move.lua')
  p = { ...p, files: p.files.map((f) => (f.path === src ? { ...f, data: encode('return 43') } : f)) }
  await assert.rejects(game(p), /생성 필요/)
  const broken = await restore(await backup(p), async () => {
    throw Error('generator failed')
  })
  const s = new Session(broken, undefined, async () => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  assert.equal(await s.flush(), false)
  const exported = await backup(s.project)
  const entries = unzipSync(exported)
  assert.equal(entries[output], undefined)
  assert.equal(JSON.parse(decode(entries[metaPath] as Bytes)).assets[0].status, 'failed')
  const recovered = await restore(exported, generate)
  const files = await game(recovered)
  assert.equal(decode(files[output]), 'return 43')
  assert.equal(decode(files['game/move.lua']), 'return 10')
  assert.equal(decode(files['main.lua']), 'return 42')
  assert.equal(files[src], undefined)
})
test('M1-14 reject unsafe, duplicate, unsupported and damaged backups before registration', async () => {
  const exported = await backup(await fixture())
  const files = unzipSync(exported)
  const packed = () => new Uint8Array(zipSync(files))
  const meta = JSON.parse(decode(files[metaPath] as Bytes))
  await assert.rejects(restore(zip({ 'main.lua': encode('') })), /편집용/)
  for (const path of ['../bad', '/bad', 'main.lua/a', 'MAIN.lua', 'assets/../bad']) {
    await assert.rejects(restore(new Uint8Array(zipSync({ ...files, [path]: encode('') }))), /경로/)
  }
  const dup = new Uint8Array(zipSync({ 'x.lua': encode(''), 'y.lua': encode('') }))
  for (let i = 0; i < dup.length; i++) if (dup[i] === 121 && dup[i + 1] === 46) dup[i] = 120
  await assert.rejects(restore(dup), /충돌/)
  for (const key of [src, 'main.lua', lockPath, metaPath]) {
    const old = files[key]
    delete files[key]
    await assert.rejects(restore(packed()))
    files[key] = encode('broken')
    await assert.rejects(restore(packed()))
    files[key] = old
  }
  files[metaPath] = encode(JSON.stringify({ ...meta, schemaVersion: 2 }))
  await assert.rejects(restore(packed()), /버전/)
})
test('M1-15 independent copies; missing generated, pinned and previously unreferenced resources', async () => {
  const p = await fixture()
  const bytes = await backup(p)
  const a = await restore(bytes),
    b = await restore(bytes)
  assert.equal(new Set([p, a, b].map((project) => project.projectId)).size, 3)
  const entries = unzipSync(bytes)
  entries[output] = encode('corrupt')
  const repaired = await restore(new Uint8Array(zipSync(entries)), generate)
  assert.equal(decode((await game(repaired))[output]), 'return 20')
  delete entries['libs/demo.lua']
  const incomplete = await restore(new Uint8Array(zipSync(entries)), generate)
  await assert.rejects(game(incomplete), /demo 1.0.0/)
  assert.deepEqual(incomplete.packages, p.packages)
  const missing = await restore(await backup(edit(p, 'require("not_here")')))
  await assert.rejects(game(missing), /main.lua:1:/)
})
test('11.5 reopens a local 11.4 project and imports only current-target backups', async () => {
  const project = edit(walk(), 'return "내 저장본"')
  const { manifest, lock, bytes } = await describe(project)
  const previous = { ...manifest, target: { loveVersion: '11.4', webRuntimeId: 'love.js-11.4.1-compat' } }
  const reopened = await hydrate(previous, lock, bytes)
  assert.equal(reopened.projectId, project.projectId)
  assert.deepEqual(await game(reopened), await game(project))

  const previousBackup = zip({ ...bytes, [lockPath]: lock, [metaPath]: encode(JSON.stringify(previous)) })
  await assert.rejects(restore(previousBackup), /LÖVE 11\.5 대상의 편집용 백업/)
  const currentBackup = await backup(reopened)
  assert.deepEqual(JSON.parse(decode(unzipSync(currentBackup)[metaPath] as Bytes)).target, target)
  assert.deepEqual(await game(await restore(currentBackup)), await game(project))
})
test('M1-16 game and backup are captured independently of later edits', async () => {
  const p = await fixture()
  const files = await game(p)
  const archive = unzipSync(zip(files))
  for (const [key, data] of Object.entries(files))
    assert.equal(await sha(data), await sha(archive[key] as Bytes))
  assert.equal(archive[metaPath], undefined)
  assert.deepEqual(await game(await restore(await backup(p))), files)
})
test('M1-15 missing package paths stay reserved until the matching pinned bytes are supplied', async () => {
  const { recoverPackageFile } = await import('../src/project/model.ts')
  const p = await fixture()
  const key = 'libs/demo.lua'
  const files = unzipSync(await backup(p))
  const locked = files[key]
  delete files[key]
  const incomplete = await restore(new Uint8Array(zipSync(files)))
  assert.throws(() => change(incomplete, null, { path: key, data: encode('override') }), /충돌/)
  await assert.rejects(recoverPackageFile(incomplete, key, encode('newer')), /고정 해시/)
  const recovered = await recoverPackageFile(incomplete, key, new Uint8Array(locked))
  assert.equal(await sha((await game(recovered))[key]), p.packages[0].files[key])
})
