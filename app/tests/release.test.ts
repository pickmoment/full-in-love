import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { unzipSync } from 'fflate'
import { backup, restore } from '../src/archive/backup.ts'
import { genreProject, genreRelease, releaseDraft } from '../src/course/genre-project.ts'
import { genreCount } from '../src/course/genres.ts'
import { advancedProject } from '../src/course/projects.ts'
import { projectFromResult } from '../src/course/progress.ts'
import { releaseChanges } from '../src/build/release-lua.ts'
import {
  addMedia,
  adoptReleaseId,
  markImport,
  rightsReview,
  setMedia,
  updateDraft,
} from '../src/project/release.ts'
import { change, decode, encode, file, project, template, type Project } from '../src/project/model.ts'
import { blank, png } from '../src/project/png.ts'

test('Windows용 공식 실행기 ZIP을 확인한 뒤에만 패키지를 만든다', async () => {
  const { windowsRelease } = await import('../src/build/windows-release.ts')
  await assert.rejects(windowsRelease(encode('invalid'), encode('test'), 'game', {}), /공식 love-11.5-win64/)
})

const nativeFetch = globalThis.fetch
async function localFetch(path: string) {
  if (path.startsWith('data:')) return nativeFetch(path)
  return new Response(path.includes('runner/') ? encode(path) : readFileSync(path))
}
const store = {
  title: '달 "저편"',
  creator: 'Studio',
  version: '1.0.0',
  description: '달로 출발',
  credits: '직접 제작',
  controls: 'Z 추진 · X 제동',
}
const image = png(blank(64, 32))
function edit(p: Project, path: string, transform: (src: string) => string) {
  const f = p.files.find((f) => f.path === path)!
  return change(p, f.id, { path, data: encode(transform(decode(f.data))) })
}
async function unpack(p: Project, version = '1.0.0') {
  const output = unzipSync((await genreRelease(p, { ...store, version }, true)).bytes)
  const web = unzipSync(output['web.zip'])
  const app = unzipSync(web['game.love'])
  assert.deepEqual(web['game.love'], output[Object.keys(output).find((s) => s.endsWith('.love'))!])
  const conf = decode(app['conf.lua'])
  const id = decode(web['index.html']).match(/data-game="([^"]+)"/)?.[1]
  assert.ok(id)
  assert.ok(conf.includes('full-in-love-' + id))
  return { output, web, app, conf, id }
}

test('breaker update preserves both save keys and custom Lua after restoring a legacy backup', async (t) => {
  t.mock.method(globalThis, 'fetch', localFetch)
  let p: Project = {
    ...(await genreProject('breaker', true)),
    genreCourse: { id: 'breaker', completed: genreCount('breaker'), curriculum: 3 },
  }
  delete p.releaseId
  p = edit(p, 'conf.lua', (text) =>
    text.replace('function love.conf(t)', 'function love.conf(t)\n  t.window.resizable = true'),
  )
  p = edit(
    p,
    'edition.lua',
    (text) =>
      'local function double(x) return x*2 end\n' + text.replace('return {', 'return { custom=double,'),
  )
  const original = await unpack(p)
  const patch = await restore(await backup(p))
  const update = await unpack(patch, '1.0.1')
  assert.notEqual(patch.projectId, p.projectId)
  assert.equal(patch.releaseId, p.projectId)
  assert.equal(original.id, update.id)
  assert.equal(original.conf, update.conf)
  assert.ok(update.conf.includes('t.window.resizable = true'))
  const edition = decode(update.app['edition.lua'])
  assert.ok(edition.includes('custom=double'))
  assert.ok(edition.includes('1.0.1'))
  assert.ok(!decode(patch.files.find((f) => f.path === 'edition.lua')!.data).includes('1.0.1'))
  const result = spawnSync('luajit', ['-'], {
    encoding: 'utf8',
    input: [
      'love={}',
      update.conf,
      'local t={window={}}',
      'love.conf(t)',
      'assert(t.window.resizable and t.window.title==[[달 "저편"]])',
      'assert(t.identity=="full-in-love-' + p.projectId + '")',
      'local game=(function()',
      edition,
      'end)()',
      'assert(game.title==t.window.title and game.version=="1.0.1" and game.custom(7)==14)',
    ].join('\n'),
  })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code !== 'ENOENT')
    assert.equal(result.status, 0, result.stderr)
  const trial = updateDraft(p, { ...releaseDraft(p), ...store, checks: ['retry'] })
  for (const copy of [projectFromResult(trial, '독립 작품'), await advancedProject('release', trial)]) {
    assert.notEqual(copy.releaseId, p.projectId)
    assert.equal(copy.release?.controls, store.controls)
    assert.deepEqual(copy.release?.checks, [])
    assert.equal((await unpack(copy)).id, copy.releaseId)
    const inherited = adoptReleaseId(copy, 'full-in-love-' + original.id)
    assert.equal((await unpack(await restore(await backup(inherited)), '1.0.1')).id, original.id)
  }
})

test('blank project stores private trials, imported rights and store images without hero or course metadata', async (t) => {
  t.mock.method(globalThis, 'fetch', localFetch)
  let p = await template('blank')
  await assert.rejects(genreRelease(p, store), /커버/)
  await assert.rejects(genreRelease(p, { ...store, controls: '' }), /조작법/)
  p = change(p, null, { path: 'NOTICES.txt', data: encode('notice') })
  p = addMedia(p, { ...releaseDraft(p), ...store }, image, 'cover', 'moon.png')
  p = addMedia(p, p.release!, image, 'screenshot')
  const r = rightsReview(p).find((r) => r.entry.imported)!
  assert.equal(r.verified, false)
  const notice = p.files.find((f) => f.path === 'NOTICES.txt')!
  p = updateDraft(p, {
    ...p.release!,
    checks: ['first'],
    trial: 'test',
    issues: [{ version: store.version, inputs: 'private', result: 'record' }],
    rights: [
      {
        fileId: r.entry.id,
        author: '달토끼',
        source: '직접 제작',
        commercial: '허용',
        redistribution: '고지 포함',
        noticeId: notice.id,
        confirmed: true,
      },
    ],
  })
  p = await restore(await backup(p))
  assert.equal(p.release?.issues[0].inputs, 'private')
  assert.equal(updateDraft(p, { ...p.release!, version: '1.0.1' }).release!.checks.length, 0)
  const { app, web, output } = await unpack(p)
  assert.deepEqual(output['cover.png'], image)
  assert.deepEqual(web['cover.png'], image)
  assert.deepEqual(output['screenshots/play-1.png'], image)
  assert.equal(decode(output['NOTICES.txt']), 'notice')
  assert.match(decode(app['CREDITS.txt']), /달토끼/)
  assert.ok(decode(output['PLAY.txt']).includes(store.controls))
  assert.ok(decode(web['index.html']).includes(store.controls))
  assert.ok(!Object.keys(app).some((name) => name.startsWith('.fullinlove/')))
  assert.ok(!decode(output['STORE.txt']).includes('private'))
  assert.equal(
    rightsReview(markImport(p, notice.path)).find((x) => x.entry.id === r.entry.id)?.verified,
    false,
  )
  await assert.rejects(genreRelease(change(p, notice.id), store), /고지 파일/)
  assert.ok(!setMedia(p, p.release!, '', []).files.some((f) => f.path.includes('/release/')))
  assert.throws(() => adoptReleaseId(p, '../invalid'))
  await assert.rejects(restore(await backup({ ...p, releaseId: '../invalid' })), /출시 ID/)
  await assert.rejects(
    restore(await backup({ ...p, release: { ...p.release!, screenshots: ['a', 'b', 'c', 'd'] } })),
    /출시 정보/,
  )
})

test('unsupported metadata stays byte-identical and requires manual review', async () => {
  const p = project('other', [
    file('main.lua', encode('-- game')),
    file('conf.lua', encode('function love.conf(t) t.identity = os.getenv("GAME") end')),
    file('edition.lua', encode('local e={version="0.1.0"} return e')),
  ])
  const plan = releaseChanges(p, store)
  assert.ok(plan.every((c) => c.manual?.includes(c.path) && c.after === c.before))
  await assert.rejects(genreRelease(p, store), /conf.lua.*1행/)
  const bundle = unzipSync((await genreRelease(p, store, false, [image], true)).bytes)
  const app = unzipSync(bundle['game-1.0.0.love'])
  for (const f of p.files) assert.deepEqual(app[f.path], f.data)
  assert.ok(!bundle['web.zip'])
  assert.match(decode(bundle['RELEASE.txt']), /edition.lua/)
  const collision = change(p, null, { path: 'play.txt', data: encode('mine') })
  await assert.rejects(genreRelease(collision, store, false, [image], true), /경로 충돌/)
})
