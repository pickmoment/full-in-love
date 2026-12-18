import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const files = [
  'index.html',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.ts',
  'vite.runner.ts',
  'runner/index.html',
  'runner/relay.ts',
  'runtime.lock.json',
  'public/heart.svg',
]
for (const dir of ['src', 'scripts', 'tests', 'templates', 'vendor']) {
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files.push(entry.parentPath + '/' + entry.name)
  }
}
const hash = createHash('sha256')
for (const file of files.sort()) {
  const digest = createHash('sha256').update(readFileSync(file)).digest('hex')
  hash.update(digest + '  ' + file + '\n')
}
console.log(hash.digest('hex'))
