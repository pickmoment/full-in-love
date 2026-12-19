import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { zipSync } from 'fflate'

const files = {}
for (const entry of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = join(entry.parentPath, entry.name)
  files[relative('dist', path).split(sep).join('/')] = readFileSync(path)
}
for (const path of [
  'index.html',
  'runner/index.html',
  'runner/runtime/love.js',
  'runner/runtime/love.wasm',
]) {
  if (!files[path]) throw Error('Missing static file: ' + path)
}
writeFileSync('full-in-love-static.zip', zipSync(files))
console.log('Packaged dist/ as full-in-love-static.zip')
