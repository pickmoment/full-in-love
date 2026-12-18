import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import 'fake-indexeddb/auto'
import { test } from 'node:test'
import { backup, restore, zip } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { installPackage, planPackage, type CatalogPackage } from '../src/packages/install.ts'
import { change, decode, encode, file, project, recoverPackageFile } from '../src/project/model.ts'
import { read, write } from '../src/storage/database.ts'
import { Session } from '../src/storage/session.ts'
import { anim8, recipes, type StaticFile } from '../src/recipes/catalog.ts'
import { proposeRecipe, verifyResource } from '../src/recipes/merge.ts'

const load = async (f: StaticFile) => new Uint8Array(await readFile('catalog/' + f.source))
const content = async (f: StaticFile) => decode(await load(f))
const recipe = recipes.find((item) => item.id === 'R05')!
const installed = async () => {
  const p = project('산책', [
    file(
      'main.lua',
      encode((await readFile('templates/walk/main.lua', 'utf8')).replace('speed = 120', 'speed = 240')),
    ),
    file('game/move.lua', new Uint8Array(await readFile('templates/walk/game/move.lua'))),
    ...(await Promise.all(
      ['hero.png', 'dusk.png', 'ko.ttf', 'tone.wav'].map(async (name) =>
        file('assets/' + name, new Uint8Array(await readFile('templates/walk/assets/' + name))),
      ),
    )),
    file('assets/selected.png', await load(recipe.assets[0].file)),
  ])
  return installPackage(planPackage(p, [anim8], anim8), p, load)
}
test('pinned anim8 persists across backup and install is idempotent', async () => {
  const p = await installed()
  const plan = planPackage(p, [anim8], anim8)
  assert.strictEqual(await installPackage(plan, p, load), p)
  const copy = await restore(await backup(p))
  assert.notEqual(copy.projectId, p.projectId)
  assert.deepEqual(copy.packages, p.packages)
  assert.deepEqual(zip(await game(copy)), zip(await game(p)))
  const missing = { ...p, files: p.files.filter((f) => f.path !== anim8.license) }
  const recovered = await restore(await backup(missing))
  await assert.rejects(game(recovered), /복구 필요.*licenses\/anim8.txt/)
  await assert.rejects(recoverPackageFile(recovered, anim8.license, encode('different')), /고정 해시/)
  assert.deepEqual(
    zip(
      await game(await recoverPackageFile(recovered, anim8.license, await load(anim8.files[anim8.license]))),
    ),
    zip(await game(p)),
  )
})

test('diamond dependencies install once; graph or byte errors leave the project untouched', async () => {
  const make = (name: string, dependencies: CatalogPackage[] = []): CatalogPackage => {
    const module = 'libs.' + name
    const license = 'licenses/' + name + '.txt'
    return {
      ...anim8,
      name,
      module,
      license,
      dependencies,
      files: {
        ['libs/' + name + '.lua']: anim8.files['libs/anim8.lua'],
        [license]: anim8.files[anim8.license],
      },
    }
  }
  const d = make('d'),
    b = make('b', [d]),
    c = make('c', [d]),
    a = make('a', [b, c])
  const p = project('빈 프로젝트', [file('main.lua', encode(''))])
  const base = await installPackage(planPackage(p, [d], d), p, load)
  const plan = planPackage(base, [a, b, c, d], a)
  assert.deepEqual(
    plan.packages.map(({ spec }) => spec.name),
    ['d', 'b', 'c', 'a'],
  )
  assert.throws(() => planPackage(base, [a, b, c], a), /a@.*b@.*d@/)
  assert.throws(() => planPackage(base, [{ ...d, dependencies: [a] }, a, b, c], a), /순환|설치 정보 충돌/)
  assert.throws(
    () => planPackage(p, [{ ...a, dependencies: [b, { ...d, version: '9' }] }, b, d], a),
    /버전 충돌/,
  )
  await assert.rejects(
    installPackage(plan, base, async (f) => (f.source.endsWith('MIT.txt') ? encode('bad') : load(f))),
    /해시 불일치/,
  )
  assert.equal(base.files.length, 3)
  const next = await installPackage(plan, base, load)
  assert.equal(next.revision, base.revision + 1)
  assert.strictEqual(next.files[1], base.files[1])
  assert.equal(next.packages.length, 4)
  await assert.rejects(installPackage(plan, next, load), /다시 확인/)
})

test('module aliases and case-folded paths are rejected before committing', () => {
  for (const path of ['LIBS/Anim8.lua', 'libs/anim8/init.lua', 'libs/anim8/INIT.LUA']) {
    const p = project('collision', [file(path, encode('return {}'))])
    assert.throws(() => planPackage(p, [anim8], anim8), /경로.*(충돌|중복)/)
  }
})

test('walking merge uses real asset path, preserves callbacks, and is idempotent', async () => {
  const p = await installed()
  const target = p.files[0]
  const template = await content(recipe.package!.main)
  const edited = template.replace('fps = 4', 'fps = 8') + '\n-- independent edit\n'
  const resources = new Map([['assets/walk.png', 'assets/selected.png']])
  await verifyResource(
    recipe.assets[0],
    p.files.find((f) => f.path === 'assets/selected.png')!,
  )
  await assert.rejects(
    verifyResource(
      recipe.assets[0],
      p.files.find((f) => f.path === 'assets/hero.png')!,
    ),
    /128 × 32/,
  )
  const proposal = proposeRecipe(p, target, recipe, 'package', template, edited, resources)
  assert.ok(proposal.after, proposal.reason)
  assert.match(proposal.after, /newImage\("assets\/selected.png"\)/)
  assert.match(proposal.after, /1 \/ fps/)
  assert.match(proposal.after, /fps = 8/)
  assert.match(proposal.after, /speed = 240/)
  assert.match(proposal.after, /function love.update\(dt\)/)
  assert.match(proposal.after, /recipeR05.update\(dt\)/)
  assert.doesNotMatch(proposal.after, /independent edit/)
  assert.equal(proposal.after.match(/function love.draw\(/g)?.length, 1)
  assert.ok(proposal.after.indexOf('draw(sky') < proposal.after.indexOf('recipeR05.draw()'))
  const applied = change(p, target.id, { path: target.path, data: encode(proposal.after) })
  assert.equal(
    proposeRecipe(applied, applied.files[0], recipe, 'package', template, edited, resources).reason,
    '이미 적용됨',
  )
  for (const before of [
    'love["load"] = function() end',
    'local game = love\ngame.draw = function() end',
    'function love.draw() if true then return end end',
    'function love.load() end\nfunction love.load() end',
    'function love.draw(',
  ]) {
    const broken = change(p, target.id, { path: target.path, data: encode(before) })
    assert.equal(
      proposeRecipe(broken, broken.files[0], recipe, 'package', template, edited, resources).after,
      undefined,
      before,
    )
  }
  const renamed = change(p, target.id, { path: target.path, data: encode('function love.update(delta) end') })
  assert.match(
    proposeRecipe(renamed, renamed.files[0], recipe, 'package', template, edited, resources).after!,
    /recipeR05.update\(delta\)/,
  )
})

test('install remains a complete recoverable backup on quota failure or another tab save', async () => {
  for (const mode of ['quota', 'conflict']) {
    const initial = project('산책', [file('main.lua', encode('-- original'))])
    const head = await write(initial)
    const session = new Session(
      initial,
      head,
      mode === 'quota'
        ? async () => {
            throw new DOMException('storage full', 'QuotaExceededError')
          }
        : write,
    )
    if (mode === 'conflict')
      await write(
        change(initial, initial.files[0].id, {
          path: 'main.lua',
          data: encode('-- other tab'),
        }),
        head.headId,
      )
    session.update(await installPackage(planPackage(initial, [anim8], anim8), initial, load))
    assert.equal(await session.flush(), false)
    const latest = await read(initial.projectId)
    assert.equal(latest.project.packages.length, 0)
    assert.equal(decode(latest.project.files[0].data), mode === 'quota' ? '-- original' : '-- other tab')
    const snapshot = await restore(await backup(session.project))
    assert.equal(snapshot.packages[0].version, anim8.version)
    assert.equal(snapshot.files.filter((f) => f.owner === 'package').length, 2)
    assert.equal(decode(snapshot.files.find((f) => f.path === 'main.lua')!.data), '-- original')
  }
})
