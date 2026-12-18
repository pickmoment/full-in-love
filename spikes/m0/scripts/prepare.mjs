import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, cpSync, writeFileSync } from 'node:fs'
import { adapt } from '../src/adapters/prepare-love.mjs'

const lock = JSON.parse(readFileSync('runtime.lock.json', 'utf8'))
for (const [path, expected] of Object.entries(lock.sha256)) {
  const actual = createHash('sha256').update(readFileSync(path)).digest('hex')
  if (actual !== expected) throw new Error(`SHA-256 mismatch: ${path} (${actual})`)
}
const loader = adapt(readFileSync('vendor/love.js', 'utf8'))
if (createHash('sha256').update(loader).digest('hex') !== lock.preparedLoaderSha256) {
  throw new Error('SHA-256 mismatch: adapted loader')
}
mkdirSync('public/runtime', { recursive: true })
writeFileSync('public/runtime/love.js', loader)
for (const name of ['love.wasm', 'love.js.LICENSE', 'love.LICENSE']) {
  cpSync('vendor/' + name, 'public/runtime/' + name)
}
cpSync('fixture', 'public/fixture', { recursive: true })
console.log('Verified love.js compat, WASM, font and licenses. Static assets ready.')
