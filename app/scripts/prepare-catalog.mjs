import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { recipes, anim8, staticURL } from '../src/recipes/catalog.ts'
import { api } from '../src/editor/api.ts'
import { readEdits } from '../src/recipes/merge.ts'
import { planPackage } from '../src/packages/install.ts'
import { checkPaths, project } from '../src/project/model.ts'

const bySource = new Map()
const digest = (data) => createHash('sha256').update(data).digest('hex')
function verify(f) {
  const bytes = readFileSync('catalog/' + f.source)
  assert.equal(bytes.byteLength, f.size, f.source)
  assert.equal(digest(bytes), f.sha256, f.source)
  bySource.set(f.source, f)
  return bytes.toString('utf8')
}

assert.deepEqual(
  recipes.map((r) => r.id),
  Array.from({ length: 9 }, (_, i) => 'R0' + (i + 1)),
)
for (const recipe of recipes) {
  const paths = [...Object.keys(recipe.files), ...recipe.assets.map((a) => a.path)]
  checkPaths(paths)
  for (const file of Object.values(recipe.files)) verify(file)
  for (const asset of recipe.assets) verify(asset.file)
  for (const key of recipe.help) assert.ok(api[key], '누락된 도움말 · ' + key)
  const variants = [recipe.files['main.lua']]
  if (recipe.package) {
    variants.push(recipe.package.main)
    checkPaths([...paths, ...Object.keys(recipe.package.spec.files)])
  }
  for (const descriptor of variants) {
    const values = readEdits(verify(descriptor), recipe.edits)
    assert.deepEqual(
      values.map((e) => e.raw),
      recipe.edits.map((e) => e.initial),
    )
  }
}
planPackage(project('검증', []), [anim8], anim8)
for (const f of Object.values(anim8.files)) verify(f)
assert.match(verify(anim8.files[anim8.license]), /MIT LICENSE\s+Copyright.*Enrique García Cota/)
assert.match(readFileSync('catalog/assets/NotoSansKR.txt', 'utf8'), /SIL OPEN FONT LICENSE/)
rmSync('public/catalog', { recursive: true, force: true })
for (const [source, descriptor] of bySource) {
  const url = staticURL(descriptor)
  if (url.startsWith('./templates/')) {
    // prepare:runtime already ships this asset. Check it against the recipe's pinned bytes too.
    assert.equal(digest(readFileSync(url)), descriptor.sha256, source)
    continue
  }
  const output = join('public/catalog', source)
  mkdirSync(dirname(output), { recursive: true })
  copyFileSync(join('catalog', source), output)
}
console.log('Verified nine recipes, pinned anim8, media, and notices. Static catalog ready.')
