import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  write,
  read,
  recent,
  removeProject,
  gameSaves,
  clearGameSaves,
  Conflict,
  DeletedProject,
} from '../src/storage/database.ts'
import { project, file, encode } from '../src/project/model.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { api } from '../src/editor/api.ts'
import { signatures } from '../src/editor/love-signatures.ts'
import { EditorState } from '@codemirror/state'
import { CompletionContext } from '@codemirror/autocomplete'
import { completion } from '../src/editor/code.ts'

const make = () => project('게임', [file('main.lua', encode('function love.load() end'))])
const entries = [
  { path: 'game', mtime: 100, data: null },
  { path: 'game/파일.txt', mtime: 120, data: new Uint8Array([0, 10, 255]) },
  { path: 'game/empty', mtime: 125, data: new Uint8Array(0) },
]
test('v1 projects survive the upgrade and game saves never enter the project or its archives', async () => {
  const old = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('full-in-love', 1)
    req.onupgradeneeded = () => {
      req.result
        .createObjectStore('projects', { keyPath: 'projectId' })
        .put({ projectId: 'before', name: '이전 게임' })
      req.result.createObjectStore('versions', { keyPath: ['projectId', 'headId'] })
      req.result.createObjectStore('blobs')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  old.close()
  assert.ok((await recent()).some((h) => h.name === '이전 게임'))
  const p = make()
  const head = await write(p)
  const before = await backup(p)
  const saves = await gameSaves(p.projectId)
  await saves.commit({ entries, removed: [] })
  assert.deepEqual((await read(p.projectId)).head, head)
  assert.deepEqual(await backup((await read(p.projectId)).project), before)
  assert.deepEqual(Object.keys(await game(p)), ['main.lua'])
  const copy = await restore(before)
  assert.deepEqual((await gameSaves(copy.projectId)).entries, [])
  const next = await gameSaves(p.projectId)
  assert.deepEqual(next.entries, [entries[0], entries[2], entries[1]])
  await saves.commit({ entries: [], removed: ['game/empty'] })
  await assert.rejects(next.commit({ entries, removed: [] }), Conflict)
  assert.deepEqual((await gameSaves(p.projectId)).entries, entries.slice(0, 2))
  await clearGameSaves(p.projectId)
  await assert.rejects(saves.commit({ entries, removed: [] }), Conflict)
  assert.deepEqual((await gameSaves(p.projectId)).entries, [])
  const latest = await gameSaves(p.projectId)
  await latest.commit({ entries, removed: [] })
  await removeProject(head)
  await assert.rejects(latest.commit({ entries, removed: [] }), DeletedProject)
  assert.deepEqual((await gameSaves(p.projectId)).entries, [])
})
test('save path validation rejects traversal and malformed entries before committing any changes', async () => {
  const p = make()
  await write(p)
  const session = await gameSaves(p.projectId)
  for (const path of ['', '..', 'a/./b', 'a/../b', '/game', 'a//b', 'x\0bad']) {
    await assert.rejects(session.commit({ entries, removed: [path] }), /경로/)
  }
  await assert.rejects(
    session.commit({ entries: [...entries, { path: 'game/file', data: null, mtime: NaN }], removed: [] }),
    /파일/,
  )
  assert.deepEqual((await gameSaves(p.projectId)).entries, [])
})
test('LÖVE 11.5 completion covers the public signatures, modules, paths and inherited methods', () => {
  const suggest = (doc: string) => {
    const state = EditorState.create({ doc })
    return completion(new CompletionContext(state, doc.length, false), [
      'main.lua',
      'assets/hero.png',
    ])!.options.map((o) => o.label)
  }
  const keys = signatures.split('\n').map((line) => line.split(' ')[0])
  assert.equal(new Set(keys).size, 965)
  for (const key of keys) assert.ok(api[key], key)
  const root = suggest('love.')
  for (const key of [
    'love.filesystem',
    'love.timer',
    'love.keyboard',
    'love.keyreleased',
    'love.resize',
    'love.mousemoved',
    'love.touchmoved',
  ])
    assert.ok(root.includes(key), key)
  const modules = Object.keys(api).filter((k) => api[k].module)
  assert.equal(modules.length, 19)
  const visible = new Set(root)
  for (const mod of modules) {
    assert.ok(root.includes(mod), mod)
    const list = suggest(mod + '.')
    assert.ok(list.length > 0 && list.every((k) => k.startsWith(mod + '.')))
    for (const key of list) visible.add(key)
  }
  const methods = suggest('unknown:')
  for (const key of keys)
    assert.ok(key.includes(':') ? methods.includes(key.split(':')[1]) : visible.has(key), key)
  assert.ok(suggest('love.filesystem.').includes('love.filesystem.append'))
  assert.deepEqual(suggest('love.filesystem.read("a'), ['assets/hero.png'])
  const fileMethods = suggest('local file = love.filesystem.newFile("main.lua")\nfile:')
  assert.ok(
    fileMethods.includes('write') &&
      fileMethods.includes('flush') &&
      fileMethods.includes('typeOf') &&
      !fileMethods.includes('play'),
  )
  assert.ok(suggest('local img = love.graphics.newImage("test.png")\nimg:').includes('getWidth'))
  const alias = 'local fs = love.filesystem\n'
  assert.ok(suggest(alias + 'fs.').includes('fs.write'))
  assert.deepEqual(suggest(alias + 'fs.read("a'), ['assets/hero.png'])
  const data = suggest(alias + 'local data = assert(fs.newFileData("bytes", "test.bin"))\ndata:')
  assert.ok(data.includes('getString') && data.includes('typeOf') && !data.includes('play'))
  for (const doc of ['-- ' + alias + 'fs.', alias + 'fs = {}\nfs.']) {
    assert.equal(completion(new CompletionContext(EditorState.create({ doc }), doc.length, false), []), null)
  }
})
